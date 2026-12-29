mod commands;
mod models;
mod storage;
mod weather;

use models::{sort_events, CalendarEvent, Settings};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::Manager;

/// Shared Rust state for the app. Settings and calendar events live in JSON
/// files inside the platform's application data directory.
pub struct AppState {
    pub data_dir: PathBuf,
    pub settings: Mutex<Settings>,
    pub events: Mutex<Vec<CalendarEvent>>,
    pub client: reqwest::Client,
}

impl AppState {
    fn load(data_dir: PathBuf) -> Self {
        let loaded_settings: Settings = storage::load_or_default(&data_dir.join("settings.json"));
        let settings = match loaded_settings.validated() {
            Ok(clean) => clean,
            Err(error) => {
                eprintln!("Zeit: ignoring invalid settings ({error}); using defaults");
                Settings::default()
            }
        };

        let mut events: Vec<CalendarEvent> =
            storage::load_or_default(&data_dir.join("events.json"));
        events.retain(CalendarEvent::is_valid);
        sort_events(&mut events);

        Self {
            data_dir,
            settings: Mutex::new(settings),
            events: Mutex::new(events),
            client: weather::build_client(),
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            fs::create_dir_all(&data_dir)?;

            let state = AppState::load(data_dir);
            let pin = state
                .settings
                .lock()
                .map(|settings| settings.always_on_top)
                .unwrap_or(false);
            app.manage(state);

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_always_on_top(pin);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_settings,
            commands::save_settings,
            commands::list_events,
            commands::add_event,
            commands::delete_event,
            commands::fetch_weather,
            commands::search_locations,
            commands::app_version,
            commands::window_minimize,
            commands::window_toggle_maximize,
            commands::window_is_maximized,
            commands::window_start_dragging,
            commands::window_close,
            commands::window_set_always_on_top,
            commands::window_set_zoom,
            commands::open_external_url,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Zeit");
}
