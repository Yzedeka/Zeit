use serde::{Deserialize, Serialize};
use std::time::{SystemTime, UNIX_EPOCH};

/// A place whose weather is shown. `label` is the compact, human-readable
/// name shown in the UI (for example "Charleville, QLD").
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Location {
    pub label: String,
    pub name: String,
    pub admin1: Option<String>,
    pub country: Option<String>,
    pub country_code: Option<String>,
    pub latitude: f64,
    pub longitude: f64,
}

impl Location {
    pub fn default_charleville() -> Self {
        Self {
            label: "Charleville, QLD".into(),
            name: "Charleville".into(),
            admin1: Some("Queensland".into()),
            country: Some("Australia".into()),
            country_code: Some("AU".into()),
            latitude: -26.4024,
            longitude: 146.2426,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    pub theme: String,
    pub accent: String,
    pub ui_scale: String,
    pub corner_style: String,
    pub temp_unit: String,
    pub wind_unit: String,
    pub clock_format: String,
    pub clock_weight: String,
    pub date_order: String,
    pub show_seconds: bool,
    pub show_world_clocks: bool,
    pub week_starts_monday: bool,
    pub start_view: String,
    pub refresh_minutes: String,
    pub home_clock_size: String,
    pub weather_icon_size: String,
    pub show_weather_meta: bool,
    pub show_weather_status: bool,
    pub zoom: String,
    pub onboarded: bool,
    pub always_on_top: bool,
    pub location: Location,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: "dark".into(),
            accent: "#E7B877".into(),
            ui_scale: "default".into(),
            corner_style: "rounded".into(),
            temp_unit: "c".into(),
            wind_unit: "kmh".into(),
            clock_format: "24".into(),
            clock_weight: "200".into(),
            date_order: "mdy".into(),
            show_seconds: true,
            show_world_clocks: true,
            week_starts_monday: true,
            start_view: "weather".into(),
            refresh_minutes: "30".into(),
            home_clock_size: "medium".into(),
            weather_icon_size: "medium".into(),
            show_weather_meta: true,
            show_weather_status: false,
            zoom: "100".into(),
            onboarded: false,
            always_on_top: false,
            location: Location::default_charleville(),
        }
    }
}

impl Settings {
    /// Validates user-editable values and returns a trimmed copy.
    pub fn validated(mut self) -> Result<Self, String> {
        if !matches!(self.theme.as_str(), "dark" | "light" | "system") {
            return Err("Theme must be dark, light, or system.".into());
        }
        if !matches!(self.temp_unit.as_str(), "c" | "f") {
            return Err("Temperature unit must be Celsius or Fahrenheit.".into());
        }
        if !matches!(self.wind_unit.as_str(), "kmh" | "mph") {
            return Err("Wind unit must be km/h or mph.".into());
        }
        if !matches!(self.clock_format.as_str(), "12" | "24") {
            return Err("Clock format must be 12-hour or 24-hour.".into());
        }
        // The accent is a hex colour now. Older settings files stored preset names;
        // translate them once so upgrades never lose the rest of the preferences.
        let migrated = migrate_legacy_accent(&self.accent);
        self.accent = normalize_hex_color(&migrated)
            .ok_or_else(|| "Accent must be a hex color like #E7B877.".to_string())?;
        if !matches!(self.clock_weight.as_str(), "200" | "300" | "400") {
            return Err("Clock weight must be thin, light, or regular.".into());
        }
        if !matches!(self.date_order.as_str(), "mdy" | "dmy") {
            return Err("Date order must be month-day or day-month.".into());
        }
        if !matches!(self.start_view.as_str(), "weather" | "clock" | "calendar") {
            return Err("Start screen must be weather, clock, or calendar.".into());
        }
        if !matches!(self.refresh_minutes.as_str(), "off" | "15" | "30" | "60") {
            return Err("Auto-refresh must be off, 15, 30, or 60 minutes.".into());
        }
        if !matches!(self.ui_scale.as_str(), "compact" | "default" | "large") {
            return Err("Interface size must be compact, default, or large.".into());
        }
        if !matches!(self.corner_style.as_str(), "rounded" | "soft" | "square") {
            return Err("Corners must be rounded, soft, or square.".into());
        }
        if !matches!(self.home_clock_size.as_str(), "small" | "medium" | "large") {
            return Err("Home clock size must be small, medium, or large.".into());
        }
        if !matches!(
            self.weather_icon_size.as_str(),
            "small" | "medium" | "large"
        ) {
            return Err("Weather icon size must be small, medium, or large.".into());
        }
        if !matches!(
            self.zoom.as_str(),
            "75" | "100" | "125" | "150" | "175" | "200"
        ) {
            return Err("Zoom must be 75, 100, 125, 150, 175, or 200 percent.".into());
        }

        self.location.name = self.location.name.trim().to_string();
        self.location.label = self.location.label.trim().to_string();
        if self.location.name.is_empty() || self.location.label.is_empty() {
            return Err("Location needs a name.".into());
        }
        if self.location.label.chars().count() > 120 || self.location.name.chars().count() > 120 {
            return Err("Location name is too long.".into());
        }
        if !self.location.latitude.is_finite()
            || !self.location.longitude.is_finite()
            || !(-90.0..=90.0).contains(&self.location.latitude)
            || !(-180.0..=180.0).contains(&self.location.longitude)
        {
            return Err("Location coordinates are out of range.".into());
        }

        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewEvent {
    pub date: String,
    pub time: Option<String>,
    pub title: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarEvent {
    pub id: String,
    pub date: String,
    pub time: Option<String>,
    pub title: String,
    pub created_at: i64,
}

impl CalendarEvent {
    pub fn is_valid(&self) -> bool {
        !self.id.trim().is_empty()
            && is_valid_date(&self.date)
            && is_valid_optional_time(self.time.as_deref())
            && !self.title.trim().is_empty()
            && self.title.chars().count() <= 120
    }
}

pub fn sort_events(events: &mut [CalendarEvent]) {
    events.sort_by(|a, b| {
        a.date
            .cmp(&b.date)
            .then_with(|| match (&a.time, &b.time) {
                // All-day events (no time) come first, then timed events by clock time.
                (Some(x), Some(y)) => x.cmp(y),
                (None, Some(_)) => std::cmp::Ordering::Less,
                (Some(_), None) => std::cmp::Ordering::Greater,
                (None, None) => std::cmp::Ordering::Equal,
            })
            .then_with(|| a.created_at.cmp(&b.created_at))
    });
}

/// Accepts `#RRGGBB` (with or without the leading `#`) and returns an
/// uppercase `#RRGGBB` string.
pub fn normalize_hex_color(value: &str) -> Option<String> {
    let trimmed = value.trim();
    let hex = trimmed.strip_prefix('#').unwrap_or(trimmed);
    if hex.len() == 6 && hex.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        Some(format!("#{}", hex.to_ascii_uppercase()))
    } else {
        None
    }
}

fn migrate_legacy_accent(value: &str) -> String {
    match value.trim().to_ascii_lowercase().as_str() {
        "mono" | "amber" => "#E7B877".into(),
        "sage" => "#86AD86".into(),
        "sky" => "#7CA9D4".into(),
        "rose" => "#D58F98".into(),
        _ => value.trim().to_string(),
    }
}

pub fn now_unix() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

pub fn is_valid_optional_time(time: Option<&str>) -> bool {
    match time {
        None => true,
        Some(value) => is_valid_time(value),
    }
}

/// Strict 24-hour `HH:MM` check.
pub fn is_valid_time(value: &str) -> bool {
    let bytes = value.as_bytes();
    if bytes.len() != 5 || bytes[2] != b':' {
        return false;
    }
    let (Some(h1), Some(h2), Some(m1), Some(m2)) = (
        digit(bytes[0]),
        digit(bytes[1]),
        digit(bytes[3]),
        digit(bytes[4]),
    ) else {
        return false;
    };
    let hour = h1 * 10 + h2;
    let minute = m1 * 10 + m2;
    hour <= 23 && minute <= 59
}

/// Strict `YYYY-MM-DD` check, including leap years.
pub fn is_valid_date(value: &str) -> bool {
    let bytes = value.as_bytes();
    if bytes.len() != 10 || bytes[4] != b'-' || bytes[7] != b'-' {
        return false;
    }
    let (Some(y1), Some(y2), Some(y3), Some(y4)) = (
        digit(bytes[0]),
        digit(bytes[1]),
        digit(bytes[2]),
        digit(bytes[3]),
    ) else {
        return false;
    };
    let (Some(m1), Some(m2)) = (digit(bytes[5]), digit(bytes[6])) else {
        return false;
    };
    let (Some(d1), Some(d2)) = (digit(bytes[8]), digit(bytes[9])) else {
        return false;
    };
    let year = y1 * 1000 + y2 * 100 + y3 * 10 + y4;
    let month = m1 * 10 + m2;
    let day = d1 * 10 + d2;
    if !(1900..=2200).contains(&year) || !(1..=12).contains(&month) || day == 0 {
        return false;
    }
    day <= days_in_month(year, month as u32) as i32
}

pub fn days_in_month(year: i32, month: u32) -> u32 {
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if is_leap_year(year) => 29,
        2 => 28,
        _ => 0,
    }
}

pub fn is_leap_year(year: i32) -> bool {
    (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
}

fn digit(byte: u8) -> Option<i32> {
    if byte.is_ascii_digit() {
        Some((byte - b'0') as i32)
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_match_the_product_brief() {
        let settings = Settings::default();
        assert_eq!(settings.theme, "dark");
        assert_eq!(settings.accent, "#E7B877");
        assert_eq!(settings.ui_scale, "default");
        assert_eq!(settings.corner_style, "rounded");
        assert_eq!(settings.temp_unit, "c");
        assert_eq!(settings.clock_format, "24");
        assert_eq!(settings.clock_weight, "200");
        assert_eq!(settings.date_order, "mdy");
        assert_eq!(settings.start_view, "weather");
        assert_eq!(settings.refresh_minutes, "30");
        assert_eq!(settings.home_clock_size, "medium");
        assert_eq!(settings.weather_icon_size, "medium");
        assert!(settings.show_seconds);
        assert!(settings.show_world_clocks);
        assert!(settings.show_weather_meta);
        assert!(!settings.show_weather_status);
        assert_eq!(settings.zoom, "100");
        assert!(!settings.onboarded);
        assert_eq!(settings.location.label, "Charleville, QLD");
        assert!(settings.validated().is_ok());
    }

    #[test]
    fn customisation_values_are_validated() {
        let bad_accent = Settings {
            accent: "neon".into(),
            ..Settings::default()
        };
        assert!(bad_accent.validated().is_err());

        let bad_weight = Settings {
            clock_weight: "900".into(),
            ..Settings::default()
        };
        assert!(bad_weight.validated().is_err());

        let bad_date = Settings {
            date_order: "ymd".into(),
            ..Settings::default()
        };
        assert!(bad_date.validated().is_err());

        let bad_start = Settings {
            start_view: "settings".into(),
            ..Settings::default()
        };
        assert!(bad_start.validated().is_err());

        let bad_refresh = Settings {
            refresh_minutes: "5".into(),
            ..Settings::default()
        };
        assert!(bad_refresh.validated().is_err());

        let bad_scale = Settings {
            ui_scale: "huge".into(),
            ..Settings::default()
        };
        assert!(bad_scale.validated().is_err());

        let bad_corners = Settings {
            corner_style: "round".into(),
            ..Settings::default()
        };
        assert!(bad_corners.validated().is_err());

        let bad_clock_size = Settings {
            home_clock_size: "huge".into(),
            ..Settings::default()
        };
        assert!(bad_clock_size.validated().is_err());

        let bad_icon_size = Settings {
            weather_icon_size: "huge".into(),
            ..Settings::default()
        };
        assert!(bad_icon_size.validated().is_err());

        let bad_zoom = Settings {
            zoom: "110".into(),
            ..Settings::default()
        };
        assert!(bad_zoom.validated().is_err());

        let custom = Settings {
            accent: "#12ab34".into(),
            ui_scale: "large".into(),
            corner_style: "square".into(),
            clock_weight: "300".into(),
            date_order: "dmy".into(),
            start_view: "clock".into(),
            refresh_minutes: "off".into(),
            home_clock_size: "large".into(),
            weather_icon_size: "small".into(),
            show_weather_meta: false,
            show_weather_status: true,
            show_world_clocks: false,
            zoom: "150".into(),
            onboarded: true,
            ..Settings::default()
        };
        let clean = custom.validated().unwrap();
        assert_eq!(clean.accent, "#12AB34");
        assert_eq!(clean.zoom, "150");
        assert!(clean.onboarded);
    }

    #[test]
    fn legacy_accent_names_migrate_to_hex() {
        let legacy = Settings {
            accent: "sage".into(),
            ..Settings::default()
        };
        assert_eq!(legacy.validated().unwrap().accent, "#86AD86");
        assert_eq!(normalize_hex_color("e7b877"), Some("#E7B877".into()));
        assert_eq!(normalize_hex_color("#abcd"), None);
    }

    #[test]
    fn settings_validation_rejects_bad_values() {
        let settings = Settings {
            theme: "neon".into(),
            ..Settings::default()
        };
        assert!(settings.validated().is_err());

        let settings = Settings {
            location: Location {
                latitude: 95.0,
                ..Location::default_charleville()
            },
            ..Settings::default()
        };
        assert!(settings.validated().is_err());

        let settings = Settings {
            location: Location {
                label: "   ".into(),
                ..Location::default_charleville()
            },
            ..Settings::default()
        };
        assert!(settings.validated().is_err());
    }

    #[test]
    fn settings_validation_trims_location() {
        let settings = Settings {
            location: Location {
                label: "  Berlin, DE  ".into(),
                name: "  Berlin ".into(),
                ..Location::default_charleville()
            },
            ..Settings::default()
        };
        let clean = settings.validated().unwrap();
        assert_eq!(clean.location.label, "Berlin, DE");
        assert_eq!(clean.location.name, "Berlin");
    }

    #[test]
    fn settings_serialize_with_camel_case_keys() {
        let json = serde_json::to_string(&Settings::default()).unwrap();
        assert!(json.contains("\"tempUnit\":\"c\""));
        assert!(json.contains("\"clockFormat\":\"24\""));
        assert!(json.contains("\"accent\":\"#E7B877\""));
        assert!(json.contains("\"uiScale\":\"default\""));
        assert!(json.contains("\"cornerStyle\":\"rounded\""));
        assert!(json.contains("\"clockWeight\":\"200\""));
        assert!(json.contains("\"refreshMinutes\":\"30\""));
        assert!(json.contains("\"homeClockSize\":\"medium\""));
        assert!(json.contains("\"showWorldClocks\":true"));
        assert!(json.contains("\"zoom\":\"100\""));
        assert!(json.contains("\"onboarded\":false"));
        assert!(json.contains("\"countryCode\":\"AU\""));
        assert!(json.contains("\"label\":\"Charleville, QLD\""));
    }

    #[test]
    fn date_validation_handles_leap_years() {
        assert!(is_valid_date("2024-02-29"));
        assert!(!is_valid_date("2026-02-29"));
        assert!(is_valid_date("2000-02-29"));
        assert!(!is_valid_date("1900-02-29"));
        assert!(!is_valid_date("2026-13-01"));
        assert!(!is_valid_date("2026-1-01"));
        assert!(!is_valid_date("2026/01/01"));
    }

    #[test]
    fn time_validation_is_strict() {
        assert!(is_valid_time("00:00"));
        assert!(is_valid_time("23:59"));
        assert!(!is_valid_time("24:00"));
        assert!(!is_valid_time("12:60"));
        assert!(!is_valid_time("9:30"));
        assert!(!is_valid_time("09:30:00"));
        assert!(is_valid_optional_time(None));
    }

    #[test]
    fn events_sort_all_day_first_then_by_time() {
        let mut events = vec![
            CalendarEvent {
                id: "3".into(),
                date: "2026-12-30".into(),
                time: Some("14:00".into()),
                title: "Later".into(),
                created_at: 1,
            },
            CalendarEvent {
                id: "1".into(),
                date: "2026-12-30".into(),
                time: None,
                title: "All day".into(),
                created_at: 2,
            },
            CalendarEvent {
                id: "2".into(),
                date: "2026-12-30".into(),
                time: Some("09:00".into()),
                title: "Morning".into(),
                created_at: 3,
            },
        ];
        sort_events(&mut events);
        let ids: Vec<_> = events.iter().map(|e| e.id.as_str()).collect();
        assert_eq!(ids, vec!["1", "2", "3"]);
    }
}
