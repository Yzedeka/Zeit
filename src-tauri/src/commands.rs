use crate::models::{
    is_valid_date, is_valid_time, now_unix, sort_events, CalendarEvent, NewEvent, Settings,
};
use crate::storage;
use crate::weather::{self, LocationOption, WeatherBundle};
use crate::AppState;
use std::sync::{Mutex, MutexGuard};
use tauri::{State, WebviewWindow};
use uuid::Uuid;

fn lock<'a, T>(mutex: &'a Mutex<T>) -> Result<MutexGuard<'a, T>, String> {
    mutex.lock().map_err(|_| {
        "Zeit's local data is temporarily unavailable. Please restart the app.".to_string()
    })
}

fn settings_path(state: &AppState) -> std::path::PathBuf {
    state.data_dir.join("settings.json")
}

fn events_path(state: &AppState) -> std::path::PathBuf {
    state.data_dir.join("events.json")
}

/* ----------------------------- Settings ----------------------------- */

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Settings {
    lock(&state.settings)
        .map(|settings| settings.clone())
        .unwrap_or_default()
}

#[tauri::command]
pub fn save_settings(settings: Settings, state: State<'_, AppState>) -> Result<Settings, String> {
    let clean = settings.validated()?;
    let mut guard = lock(&state.settings)?;
    storage::save_json(&settings_path(&state), &clean)?;
    *guard = clean.clone();
    Ok(clean)
}

/* ------------------------------ Events ------------------------------ */

#[tauri::command]
pub fn list_events(state: State<'_, AppState>) -> Vec<CalendarEvent> {
    lock(&state.events)
        .map(|events| events.clone())
        .unwrap_or_default()
}

#[tauri::command]
pub fn add_event(input: NewEvent, state: State<'_, AppState>) -> Result<CalendarEvent, String> {
    let title = input.title.trim().to_string();
    if title.is_empty() {
        return Err("Give the event a title first.".into());
    }
    if title.chars().count() > 120 {
        return Err("Event titles can be up to 120 characters.".into());
    }
    if !is_valid_date(&input.date) {
        return Err("That event date is not valid.".into());
    }
    let time = match input.time {
        Some(value) if value.trim().is_empty() => None,
        Some(value) => {
            let value = value.trim().to_string();
            if !is_valid_time(&value) {
                return Err("That event time is not valid.".into());
            }
            Some(value)
        }
        None => None,
    };

    let event = CalendarEvent {
        id: Uuid::new_v4().to_string(),
        date: input.date,
        time,
        title,
        created_at: now_unix(),
    };

    let mut guard = lock(&state.events)?;
    let mut next = guard.clone();
    next.push(event.clone());
    sort_events(&mut next);
    storage::save_json(&events_path(&state), &next)?;
    *guard = next;
    Ok(event)
}

#[tauri::command]
pub fn delete_event(id: String, state: State<'_, AppState>) -> Result<bool, String> {
    let mut guard = lock(&state.events)?;
    let Some(position) = guard.iter().position(|event| event.id == id) else {
        return Ok(false);
    };
    let mut next = guard.clone();
    next.remove(position);
    storage::save_json(&events_path(&state), &next)?;
    *guard = next;
    Ok(true)
}

/* ------------------------------ Weather ----------------------------- */

#[tauri::command]
pub async fn fetch_weather(
    latitude: f64,
    longitude: f64,
    state: State<'_, AppState>,
) -> Result<WeatherBundle, String> {
    let client = state.client.clone();
    weather::fetch_forecast(&client, latitude, longitude).await
}

#[tauri::command]
pub async fn search_locations(
    query: String,
    state: State<'_, AppState>,
) -> Result<Vec<LocationOption>, String> {
    let client = state.client.clone();
    weather::search_locations(&client, &query).await
}

#[tauri::command]
pub fn app_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

/* --------------------------- Window chrome -------------------------- */

#[tauri::command]
pub fn window_minimize(window: WebviewWindow) -> Result<(), String> {
    window
        .minimize()
        .map_err(|error| format!("Could not minimize the window: {error}"))
}

#[tauri::command]
pub fn window_toggle_maximize(window: WebviewWindow) -> Result<bool, String> {
    let maximized = window
        .is_maximized()
        .map_err(|error| format!("Could not read the window state: {error}"))?;
    if maximized {
        window
            .unmaximize()
            .map_err(|error| format!("Could not restore the window: {error}"))?;
    } else {
        window
            .maximize()
            .map_err(|error| format!("Could not maximize the window: {error}"))?;
    }
    Ok(!maximized)
}

#[tauri::command]
pub fn window_is_maximized(window: WebviewWindow) -> Result<bool, String> {
    window
        .is_maximized()
        .map_err(|error| format!("Could not read the window state: {error}"))
}

#[tauri::command]
pub fn window_start_dragging(window: WebviewWindow) -> Result<(), String> {
    window
        .start_dragging()
        .map_err(|error| format!("Could not start dragging the window: {error}"))
}

#[tauri::command]
pub fn window_close(window: WebviewWindow) -> Result<(), String> {
    window
        .close()
        .map_err(|error| format!("Could not close the window: {error}"))
}

#[tauri::command]
pub fn window_set_always_on_top(window: WebviewWindow, enabled: bool) -> Result<(), String> {
    window
        .set_always_on_top(enabled)
        .map_err(|error| format!("Could not change the window pin state: {error}"))
}

#[tauri::command]
pub fn window_set_zoom(window: WebviewWindow, scale: f64) -> Result<(), String> {
    if !scale.is_finite() || !(0.5..=3.0).contains(&scale) {
        return Err("Zoom must be between 50% and 300%.".into());
    }
    window
        .set_zoom(scale)
        .map_err(|error| format!("Could not change the app zoom: {error}"))
}

/// Opens one of Zeit's About links in the system browser. Only the two known
/// destinations are accepted so the WebView cannot ask the OS to run anything else.
#[tauri::command]
pub fn open_external_url(url: String) -> Result<(), String> {
    const ALLOWED: [&str; 2] = ["https://github.com/Yzedeka/Zeit", "https://zeax.org"];
    if !ALLOWED.iter().any(|prefix| url.starts_with(prefix)) {
        return Err("That link is not allowed.".into());
    }
    spawn_external_url(&url)
}

#[cfg(target_os = "windows")]
fn spawn_external_url(url: &str) -> Result<(), String> {
    std::process::Command::new("cmd")
        .args(["/C", "start", "", url])
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("Could not open the link: {error}"))
}

#[cfg(target_os = "linux")]
fn spawn_external_url(url: &str) -> Result<(), String> {
    std::process::Command::new("xdg-open")
        .arg(url)
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("Could not open the link: {error}"))
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
fn spawn_external_url(_url: &str) -> Result<(), String> {
    Err("Opening links is not supported on this platform.".into())
}
