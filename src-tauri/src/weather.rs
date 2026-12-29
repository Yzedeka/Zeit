use crate::models::now_unix;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::time::Duration;

const FORECAST_URL: &str = "https://api.open-meteo.com/v1/forecast";
const GEOCODING_URL: &str = "https://geocoding-api.open-meteo.com/v1/search";
const CURRENT_FIELDS: &str = "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,surface_pressure";
const DAILY_FIELDS: &str = "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max";
const FORECAST_DAYS: usize = 5;

pub fn build_client() -> Client {
    Client::builder()
        .timeout(Duration::from_secs(12))
        .connect_timeout(Duration::from_secs(6))
        .user_agent(concat!(
            "Zeit/",
            env!("CARGO_PKG_VERSION"),
            " (com.zeax.zeit)"
        ))
        .build()
        .expect("failed to build the HTTP client")
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CurrentWeather {
    pub temperature: f64,
    pub apparent_temperature: f64,
    pub humidity: f64,
    /// Millimetres in the preceding 15 minutes, as reported by Open-Meteo.
    pub precipitation: f64,
    pub weather_code: i32,
    pub is_day: bool,
    pub cloud_cover: f64,
    pub wind_speed: f64,
    pub wind_direction: f64,
    pub pressure: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyWeather {
    pub date: String,
    pub weather_code: i32,
    pub temp_max: f64,
    pub temp_min: f64,
    pub sunrise: String,
    pub sunset: String,
    pub precipitation_probability: Option<f64>,
    pub uv_index: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WeatherBundle {
    pub latitude: f64,
    pub longitude: f64,
    pub timezone: String,
    pub timezone_abbreviation: Option<String>,
    pub utc_offset_seconds: i64,
    /// Unix time (seconds) at which the Rust backend received this reading.
    pub fetched_at: i64,
    pub current: CurrentWeather,
    pub daily: Vec<DailyWeather>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocationOption {
    pub label: String,
    pub name: String,
    pub admin1: Option<String>,
    pub country: Option<String>,
    pub country_code: Option<String>,
    pub latitude: f64,
    pub longitude: f64,
}

#[derive(Debug, Deserialize)]
struct RawCurrent {
    #[serde(default)]
    temperature_2m: Option<f64>,
    #[serde(default)]
    relative_humidity_2m: Option<f64>,
    #[serde(default)]
    apparent_temperature: Option<f64>,
    #[serde(default)]
    is_day: Option<f64>,
    #[serde(default)]
    precipitation: Option<f64>,
    #[serde(default)]
    weather_code: Option<i32>,
    #[serde(default)]
    cloud_cover: Option<f64>,
    #[serde(default)]
    wind_speed_10m: Option<f64>,
    #[serde(default)]
    wind_direction_10m: Option<f64>,
    #[serde(default)]
    surface_pressure: Option<f64>,
}

#[derive(Debug, Deserialize)]
struct RawDaily {
    #[serde(default)]
    time: Vec<String>,
    #[serde(default)]
    weather_code: Vec<Option<i32>>,
    #[serde(default)]
    temperature_2m_max: Vec<Option<f64>>,
    #[serde(default)]
    temperature_2m_min: Vec<Option<f64>>,
    #[serde(default)]
    sunrise: Vec<Option<String>>,
    #[serde(default)]
    sunset: Vec<Option<String>>,
    #[serde(default)]
    precipitation_probability_max: Vec<Option<f64>>,
    #[serde(default)]
    uv_index_max: Vec<Option<f64>>,
}

#[derive(Debug, Deserialize)]
struct RawForecast {
    #[serde(default)]
    latitude: Option<f64>,
    #[serde(default)]
    longitude: Option<f64>,
    #[serde(default)]
    timezone: Option<String>,
    #[serde(default)]
    timezone_abbreviation: Option<String>,
    #[serde(default)]
    utc_offset_seconds: Option<i64>,
    #[serde(default)]
    current: Option<RawCurrent>,
    #[serde(default)]
    daily: Option<RawDaily>,
}

#[derive(Debug, Deserialize)]
struct ApiErrorBody {
    #[serde(default)]
    reason: Option<String>,
}

fn api_error_detail(body: &str) -> Option<String> {
    serde_json::from_str::<ApiErrorBody>(body)
        .ok()
        .and_then(|parsed| parsed.reason)
        .filter(|reason| !reason.trim().is_empty())
}

async fn get_json<T: for<'de> Deserialize<'de>>(
    client: &Client,
    url: &str,
    query: &[(&str, String)],
) -> Result<T, String> {
    let response = client
        .get(url)
        .query(query)
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|error| {
            if error.is_timeout() {
                "The weather service took too long to respond. Please try again.".to_string()
            } else {
                "Could not reach the weather service. Check your internet connection and try again."
                    .to_string()
            }
        })?;

    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|_| "The weather service returned an unreadable response.".to_string())?;

    if !status.is_success() {
        let detail = api_error_detail(&body);
        return Err(match detail {
            Some(detail) => format!("Weather service error: {detail}"),
            None => format!("Weather service error (HTTP {}).", status.as_u16()),
        });
    }

    serde_json::from_str::<T>(&body)
        .map_err(|_| "The weather service returned an unexpected response.".to_string())
}

/// Fetches current conditions and a five-day forecast. Values are always
/// requested in metric units and converted for display in the UI.
pub async fn fetch_forecast(
    client: &Client,
    latitude: f64,
    longitude: f64,
) -> Result<WeatherBundle, String> {
    if !latitude.is_finite()
        || !longitude.is_finite()
        || !(-90.0..=90.0).contains(&latitude)
        || !(-180.0..=180.0).contains(&longitude)
    {
        return Err("That location has invalid coordinates.".into());
    }

    let query = vec![
        ("latitude", latitude.to_string()),
        ("longitude", longitude.to_string()),
        ("current", CURRENT_FIELDS.to_string()),
        ("daily", DAILY_FIELDS.to_string()),
        ("timezone", "auto".to_string()),
        ("forecast_days", FORECAST_DAYS.to_string()),
        ("temperature_unit", "celsius".to_string()),
        ("wind_speed_unit", "kmh".to_string()),
        ("precipitation_unit", "mm".to_string()),
    ];

    let raw: RawForecast = get_json(client, FORECAST_URL, &query).await?;
    normalize_forecast(raw, latitude, longitude)
}

fn normalize_forecast(
    raw: RawForecast,
    requested_lat: f64,
    requested_lon: f64,
) -> Result<WeatherBundle, String> {
    let current = raw
        .current
        .ok_or_else(|| "The weather service did not return current conditions.".to_string())?;
    let daily = raw
        .daily
        .ok_or_else(|| "The weather service did not return a forecast.".to_string())?;

    let current = CurrentWeather {
        temperature: current.temperature_2m.unwrap_or(0.0),
        apparent_temperature: current
            .apparent_temperature
            .unwrap_or_else(|| current.temperature_2m.unwrap_or(0.0)),
        humidity: current.relative_humidity_2m.unwrap_or(0.0),
        precipitation: current.precipitation.unwrap_or(0.0),
        weather_code: current.weather_code.unwrap_or(0),
        is_day: current.is_day.unwrap_or(1.0) >= 0.5,
        cloud_cover: current.cloud_cover.unwrap_or(0.0),
        wind_speed: current.wind_speed_10m.unwrap_or(0.0),
        wind_direction: current.wind_direction_10m.unwrap_or(0.0),
        pressure: current.surface_pressure.unwrap_or(0.0),
    };

    let mut days = Vec::with_capacity(FORECAST_DAYS);
    for (index, date) in daily.time.iter().take(FORECAST_DAYS).enumerate() {
        let Some(code) = daily.weather_code.get(index).copied().flatten() else {
            continue;
        };
        let Some(temp_max) = daily.temperature_2m_max.get(index).copied().flatten() else {
            continue;
        };
        let Some(temp_min) = daily.temperature_2m_min.get(index).copied().flatten() else {
            continue;
        };

        days.push(DailyWeather {
            date: date.clone(),
            weather_code: code,
            temp_max,
            temp_min,
            sunrise: daily
                .sunrise
                .get(index)
                .cloned()
                .flatten()
                .unwrap_or_default(),
            sunset: daily
                .sunset
                .get(index)
                .cloned()
                .flatten()
                .unwrap_or_default(),
            precipitation_probability: daily
                .precipitation_probability_max
                .get(index)
                .copied()
                .flatten(),
            uv_index: daily.uv_index_max.get(index).copied().flatten(),
        });
    }

    if days.is_empty() {
        return Err("The weather service returned an incomplete forecast.".into());
    }

    Ok(WeatherBundle {
        latitude: raw.latitude.unwrap_or(requested_lat),
        longitude: raw.longitude.unwrap_or(requested_lon),
        timezone: raw.timezone.unwrap_or_else(|| "auto".into()),
        timezone_abbreviation: raw.timezone_abbreviation,
        utc_offset_seconds: raw.utc_offset_seconds.unwrap_or(0),
        fetched_at: now_unix(),
        current,
        daily: days,
    })
}

#[derive(Debug, Deserialize)]
struct RawGeoResponse {
    #[serde(default)]
    results: Vec<RawGeoResult>,
}

#[derive(Debug, Deserialize)]
struct RawGeoResult {
    name: String,
    latitude: f64,
    longitude: f64,
    #[serde(default)]
    country_code: Option<String>,
    #[serde(default)]
    country: Option<String>,
    #[serde(default)]
    admin1: Option<String>,
}

/// Looks up cities by name through the Open-Meteo geocoding API.
pub async fn search_locations(client: &Client, query: &str) -> Result<Vec<LocationOption>, String> {
    let query = query.trim();
    if query.chars().count() < 2 {
        return Err("Type at least two characters to search for a place.".into());
    }
    if query.chars().count() > 80 {
        return Err("That search is too long. Try a shorter place name.".into());
    }

    let params = vec![
        ("name", query.to_string()),
        ("count", "6".to_string()),
        ("language", "en".to_string()),
        ("format", "json".to_string()),
    ];
    let raw: RawGeoResponse = get_json(client, GEOCODING_URL, &params).await?;

    let mut results: Vec<LocationOption> = Vec::new();
    for place in raw.results {
        if !place.latitude.is_finite() || !place.longitude.is_finite() {
            continue;
        }
        let country_code = place
            .country_code
            .map(|code| code.trim().to_uppercase())
            .filter(|code| !code.is_empty());
        let admin1 = place
            .admin1
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty());
        let label = format_location_label(
            &place.name,
            admin1.as_deref(),
            country_code.as_deref(),
            place.country.as_deref(),
        );
        let option = LocationOption {
            label,
            name: place.name,
            admin1,
            country: place.country,
            country_code,
            latitude: place.latitude,
            longitude: place.longitude,
        };
        if !results.iter().any(|existing| {
            existing.label == option.label && (existing.latitude - option.latitude).abs() < 0.001
        }) {
            results.push(option);
        }
    }

    Ok(results)
}

/// Formats compact place labels. Common regions are abbreviated
/// ("Queensland" -> "QLD", "California" -> "CA"); others are kept as-is.
pub fn format_location_label(
    name: &str,
    admin1: Option<&str>,
    country_code: Option<&str>,
    country: Option<&str>,
) -> String {
    let name = name.trim();
    let region = admin1
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(|value| abbreviate_region(country_code.unwrap_or(""), value))
        .filter(|value| !is_redundant_region(name, value))
        .or_else(|| {
            // If the region just repeats the city name (Tokyo, Tokyo / Berlin,
            // State of Berlin), the country reads better as the second half.
            country
                .map(str::trim)
                .filter(|value| !value.is_empty() && !value.eq_ignore_ascii_case(name))
                .map(str::to_string)
        });

    match region {
        Some(region) => format!("{name}, {region}"),
        None => name.to_string(),
    }
}

/// True when an administrative area simply restates the city name, either
/// directly (Tokyo) or with a generic "State of" / "City of" wrapper.
fn is_redundant_region(name: &str, region: &str) -> bool {
    if region.eq_ignore_ascii_case(name) {
        return true;
    }
    let region = region.to_ascii_lowercase();
    let name = name.to_ascii_lowercase();
    region == format!("state of {name}")
        || region == format!("city of {name}")
        || region == format!("{name} city")
}

fn abbreviate_region(country_code: &str, region: &str) -> String {
    const AU: &[(&str, &str)] = &[
        ("New South Wales", "NSW"),
        ("Victoria", "VIC"),
        ("Queensland", "QLD"),
        ("South Australia", "SA"),
        ("Western Australia", "WA"),
        ("Tasmania", "TAS"),
        ("Northern Territory", "NT"),
        ("Australian Capital Territory", "ACT"),
    ];
    const US: &[(&str, &str)] = &[
        ("Alabama", "AL"),
        ("Alaska", "AK"),
        ("Arizona", "AZ"),
        ("Arkansas", "AR"),
        ("California", "CA"),
        ("Colorado", "CO"),
        ("Connecticut", "CT"),
        ("Delaware", "DE"),
        ("Florida", "FL"),
        ("Georgia", "GA"),
        ("Hawaii", "HI"),
        ("Idaho", "ID"),
        ("Illinois", "IL"),
        ("Indiana", "IN"),
        ("Iowa", "IA"),
        ("Kansas", "KS"),
        ("Kentucky", "KY"),
        ("Louisiana", "LA"),
        ("Maine", "ME"),
        ("Maryland", "MD"),
        ("Massachusetts", "MA"),
        ("Michigan", "MI"),
        ("Minnesota", "MN"),
        ("Mississippi", "MS"),
        ("Missouri", "MO"),
        ("Montana", "MT"),
        ("Nebraska", "NE"),
        ("Nevada", "NV"),
        ("New Hampshire", "NH"),
        ("New Jersey", "NJ"),
        ("New Mexico", "NM"),
        ("New York", "NY"),
        ("North Carolina", "NC"),
        ("North Dakota", "ND"),
        ("Ohio", "OH"),
        ("Oklahoma", "OK"),
        ("Oregon", "OR"),
        ("Pennsylvania", "PA"),
        ("Rhode Island", "RI"),
        ("South Carolina", "SC"),
        ("South Dakota", "SD"),
        ("Tennessee", "TN"),
        ("Texas", "TX"),
        ("Utah", "UT"),
        ("Vermont", "VT"),
        ("Virginia", "VA"),
        ("Washington", "WA"),
        ("West Virginia", "WV"),
        ("Wisconsin", "WI"),
        ("Wyoming", "WY"),
        ("District of Columbia", "DC"),
    ];
    const CA: &[(&str, &str)] = &[
        ("Alberta", "AB"),
        ("British Columbia", "BC"),
        ("Manitoba", "MB"),
        ("New Brunswick", "NB"),
        ("Newfoundland and Labrador", "NL"),
        ("Northwest Territories", "NT"),
        ("Nova Scotia", "NS"),
        ("Nunavut", "NU"),
        ("Ontario", "ON"),
        ("Prince Edward Island", "PE"),
        ("Quebec", "QC"),
        ("Saskatchewan", "SK"),
        ("Yukon", "YT"),
    ];

    let table = match country_code {
        "AU" => AU,
        "US" => US,
        "CA" => CA,
        _ => return region.to_string(),
    };

    table
        .iter()
        .find(|(full, _)| full.eq_ignore_ascii_case(region))
        .map(|(_, compact)| (*compact).to_string())
        .unwrap_or_else(|| region.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_australian_queensland_label() {
        assert_eq!(
            format_location_label(
                "Charleville",
                Some("Queensland"),
                Some("AU"),
                Some("Australia")
            ),
            "Charleville, QLD"
        );
    }

    #[test]
    fn formats_us_and_canadian_labels() {
        assert_eq!(
            format_location_label(
                "San Francisco",
                Some("California"),
                Some("US"),
                Some("United States")
            ),
            "San Francisco, CA"
        );
        assert_eq!(
            format_location_label("Toronto", Some("Ontario"), Some("CA"), Some("Canada")),
            "Toronto, ON"
        );
    }

    #[test]
    fn keeps_unknown_non_redundant_regions() {
        assert_eq!(
            format_location_label("Paris", Some("Île-de-France"), Some("FR"), Some("France")),
            "Paris, Île-de-France"
        );
    }

    #[test]
    fn avoids_redundant_region_names_and_falls_back_to_country() {
        assert_eq!(
            format_location_label(
                "Berlin",
                Some("State of Berlin"),
                Some("DE"),
                Some("Germany")
            ),
            "Berlin, Germany"
        );
        assert_eq!(
            format_location_label("Tokyo", Some("Tokyo"), Some("JP"), Some("Japan")),
            "Tokyo, Japan"
        );
        assert_eq!(
            format_location_label("Lagos", None, Some("NG"), Some("Nigeria")),
            "Lagos, Nigeria"
        );
        assert_eq!(
            format_location_label(
                "Singapore",
                Some("Singapore"),
                Some("SG"),
                Some("Singapore")
            ),
            "Singapore"
        );
        assert_eq!(
            format_location_label("Atlantis", None, None, None),
            "Atlantis"
        );
    }

    #[test]
    fn abbreviations_win_over_redundancy_checks() {
        // The city and state share a name, but "NY" is more useful than "United States".
        assert_eq!(
            format_location_label(
                "New York",
                Some("New York"),
                Some("US"),
                Some("United States")
            ),
            "New York, NY"
        );
    }

    #[test]
    fn rejects_coordinates_outside_the_globe() {
        let runtime = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .unwrap();
        let client = build_client();
        let error = runtime
            .block_on(fetch_forecast(&client, 200.0, 0.0))
            .unwrap_err();
        assert!(error.contains("invalid coordinates"));
    }

    /// Network check against the real services. Run with:
    /// `cargo test --manifest-path src-tauri/Cargo.toml -- --ignored`
    #[test]
    #[ignore = "requires network access"]
    fn live_open_meteo_forecast_is_normalised() {
        let runtime = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .unwrap();
        let client = build_client();
        let bundle = runtime
            .block_on(fetch_forecast(&client, -26.4024, 146.2426))
            .expect("live Open-Meteo forecast should succeed");
        assert_eq!(bundle.daily.len(), FORECAST_DAYS);
        assert!(!bundle.timezone.is_empty());
        assert!(bundle.current.humidity >= 0.0 && bundle.current.humidity <= 100.0);
        assert!(bundle.current.temperature.is_finite());
        assert!(bundle.daily[0].sunrise.contains('T'));
    }

    #[test]
    #[ignore = "requires network access"]
    fn live_geocoding_returns_labeled_places() {
        let runtime = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .unwrap();
        let client = build_client();
        let results = runtime
            .block_on(search_locations(&client, "Berlin"))
            .expect("live Open-Meteo geocoding should succeed");
        assert!(!results.is_empty());
        assert!(results
            .iter()
            .any(|place| place.label.starts_with("Berlin, Germany")));
    }
}
