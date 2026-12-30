<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="Branding/zeitlight.png">
    <img src="Branding/zeit.png" alt="Zeit logo" width="150">
  </picture>
</p>

# Zeit

**Clock, calendar, and weather in one quiet desktop window.** Flat, fast, and private, by Zeax.

Zeit pairs a large, thin clock and a five-day forecast with a calm month calendar, a focus timer,
sixteen world clocks, and a full settings page — all in one dark (or paper-light) window. Type your
town on first launch, and Zeit remembers it. No account, no telemetry, no CDN, and no ads. Weather
comes from [Open-Meteo](https://open-meteo.com); everything else stays on your machine.

```
┌─ Weather / home ────────┬─ Clock ──────────────────────┬─ Calendar ───────────────┐
│ clock + date            │ analog + spaced digital time │ month grid + agenda      │
│ 5-day forecast          │ click-to-type focus timer    │ all-day + timed events   │
│ day details inline      │ 16 world clocks (lazy built) │ Rust JSON persistence    │
├─ Settings (full page) ──┴──────────────────────────────┴──────────────────────────┤
│ theme · hex accent · UI size · corners · zoom · clock/date · home screen · units   │
│ weather location · auto-refresh · always-on-top                                    │
└──────────────────────────── Tauri 2 + Rust backend ────────────────────────────────┘
```

## Downloads

[![Latest release](https://img.shields.io/github/v/release/Yzedeka/Zeit?style=for-the-badge&logo=github&label=release)](https://github.com/Yzedeka/Zeit/releases/latest)
[![Total downloads](https://img.shields.io/github/downloads/Yzedeka/Zeit/total?style=for-the-badge&logo=github&label=downloads)](https://github.com/Yzedeka/Zeit/releases)

| Package | Download |
| --- | --- |
| Windows portable EXE | [![Download Windows portable](https://img.shields.io/github/downloads/Yzedeka/Zeit/v0.1.0/Zeit-0.1.0-windows-portable-x64.exe?style=for-the-badge&logo=windows&label=windows%20portable)](https://github.com/Yzedeka/Zeit/releases/download/v0.1.0/Zeit-0.1.0-windows-portable-x64.exe) |
| Windows installer EXE (NSIS) | [![Download Windows installer](https://img.shields.io/github/downloads/Yzedeka/Zeit/v0.1.0/Zeit-0.1.0-windows-setup-x64.exe?style=for-the-badge&logo=windows&label=windows%20installer)](https://github.com/Yzedeka/Zeit/releases/download/v0.1.0/Zeit-0.1.0-windows-setup-x64.exe) |
| Windows MSI | [![Download Windows MSI](https://img.shields.io/github/downloads/Yzedeka/Zeit/v0.1.0/Zeit-0.1.0-windows-x64.msi?style=for-the-badge&logo=windows&label=windows%20msi)](https://github.com/Yzedeka/Zeit/releases/download/v0.1.0/Zeit-0.1.0-windows-x64.msi) |

All three Windows packages are attached to [release v0.1.0](https://github.com/Yzedeka/Zeit/releases/tag/v0.1.0);
SHA-256 checksums are in `SHA256SUMS.txt` on the release page. Linux `.deb` and `.AppImage` bundles
are built by GitHub Actions.

> The portable EXE is the app itself — no installer. It needs Microsoft Edge WebView2, which is
> included with Windows 11 and current Windows 10. The installer and MSI set up shortcuts/uninstall
> entries and fetch WebView2 if it is missing.

## Status

- **Windows x64**: built and tested end to end — onboarding, live Open-Meteo weather through Rust,
  inline day details, click-to-edit timer, 16 world clocks, calendar, full Settings page, hex accent
  picker, native zoom, frameless window controls, portable EXE, NSIS installer and MSI.
- **Linux**: `.deb` and `.AppImage` bundles are built in CI on Ubuntu 22.04 with WebKitGTK 4.1
  (`rustls` is used, so no OpenSSL development package is required). Not run locally on the Windows
  build machine.
- **macOS / mobile**: not implemented.

## How Zeit works

1. On first launch, the app opens a Welcome page and hides the dock and shortcuts. You type a town or
   city; Rust geocodes it through Open-Meteo and shows matching places. Picking one stores your home
   location, marks onboarding complete, and immediately loads that town's weather. Later launches go
   straight to your chosen start screen.
2. Weather is fetched by the Rust backend (`reqwest` + `rustls`) from Open-Meteo's forecast API. Values
   are always normalised to metric in Rust; °C/°F and km/h/mph are display conversions. The last good
   reading per location is cached, so an offline launch can still show it.
3. The home screen shows the system-local clock and date. Clicking any forecast day swaps the
   information under the location: “now” shows feels-like, humidity, wind and rain; other days show
   weekday + condition, high/low, rain chance, UV, sunrise and sunset. There is no popup.
4. The Clock page has an analog dial, a spaced digital readout, and a focus timer. Click the counter
   (`25:00`) and type any length — `45` minutes, `45:30` minutes:seconds, or `1:30:00` hours:minutes:seconds.
   World clocks are built lazily the first time Clock opens and cover 16 distinct offsets.
5. Calendar events and settings are stored as JSON by Rust. Calendar shows a six-week month grid,
   event dots, and an agenda; all-day events leave the time column blank and nothing says “No events”.
6. Settings is a full page, not a popup. Every preference is applied immediately and persisted.
7. About links only open allow-listed destinations: `https://github.com/Yzedeka/Zeit` and
   `https://zeax.org`.

## Quick start (Windows, development)

Prerequisites: Rust stable, Node.js 20+, Visual Studio 2022 C++ Build Tools, WebView2 Runtime.

```powershell
npm install          # downloads the Tauri 2 CLI
npm start            # tauri dev — launches the real desktop app
npm test             # cargo test — 18 unit tests (+2 network tests ignored by default)
npm run check        # JavaScript syntax check + cargo check
```

Browser-only UI preview (no Rust compile):

```powershell
npm run dev
# http://127.0.0.1:1420/?demo=1   reproducible demo weather and demo town search
# http://127.0.0.1:1420/         calls Open-Meteo directly from the browser
```

The browser fallback stores settings/events in `localStorage`; it exists for UI work only. The
desktop app uses the Rust backend for everything.

## Using the app

| Weather / home | Clock & focus | Calendar & agenda | Settings |
| --- | --- | --- | --- |
| ![Weather home](docs/weather.png) | ![Clock page](docs/clock.png) | ![Calendar page](docs/calendar.png) | ![Settings page](docs/settings.png) |

| First-run welcome | Forecast day clicked (inline details) |
| --- | --- |
| ![Welcome](docs/welcome.png) | ![Day details](docs/weather-day.png) |

<p align="center">
  <img src="docs/weather-light.png" alt="Zeit light theme" width="570">
  <img src="docs/settings-light.png" alt="Zeit settings with a hex accent" width="570">
</p>

- **First-run Welcome**: plain clock mark, one town search field, up to six matching places with region
  and country. No dock, no shortcuts until a town is selected. Preferences can be changed later in
  Settings → Location.
- **Weather / home**: large Inter clock with configurable weight/size, two-line date, five-day
  forecast with solid weather glyphs and a day selector, location button, inline details, optional
  update/refresh line (hidden by default). Clicking the location opens Settings focused on the city
  search. Clicking a day underlines it and updates the inline details — no dialogs anywhere.
- **Clock**: borderless, background-free clock block with analog dial, spaced digital time
  (`05 30 00`), date, IANA timezone + UTC offset, and the focus timer. No 5/15/25-min preset
  buttons — click the counter to type a length, Start/Pause, reset icon, progress line while
  active, soft three-note chime and completion toast. Below it, 16 world clocks: London, New York,
  Tokyo, Sydney, Los Angeles, Mexico City, São Paulo, Paris, Cairo, Nairobi, Dubai, Mumbai, Dhaka,
  Bangkok, Singapore and Auckland.
- **Calendar**: month navigation (borderless arrows + plain Today), weekday row, neutral selected
  cell with accent circle, event dots, agenda column and add form, all sitting directly on the dark
  background with no card fills or outlines. Empty days show nothing — no “No events” copy, no
  all-day hint text. All-day events simply have a blank time column.
- **Settings**: full page, reached by the gear, `4`, or `Ctrl+,`, laid out like a compact control
  panel: horizontal category tabs (Appearance, Clock, Home, Weather, Location, About) across the
  top with an accent underline on the active tab, centered title and search field, then flat
  label-and-description rows with controls on the right and no card panels. A Done pill (or `Esc`)
  returns to the previous view. Includes dark/light/system theme, hex accent picker,
  compact/default/large UI scale, rounded/soft/square corners, zoom stepper, keep-on-top,
  clock/date options, home-screen density, units, auto-refresh, location search with reset, and
  About links.
- **Transparent dock**: the bottom bar has no background and overlays the stage (`position: absolute;
  background: transparent`). Pages reserve bottom padding so content scrolls behind the icons.
- **Branding**: the supplied wordmark is used in the title bar; the About panel, Welcome page, favicon
  and app icons use the plain transparent `zeitclocklight.png` / `zeitclockdark.png` clock marks, with
  no added tile, gradient or backdrop.

### Settings reference

| Setting | Options / behaviour |
| --- | --- |
| Theme | Dark, Light, System (follows OS changes live). |
| Accent | Native colour picker + `#RRGGBB` field. 3-digit shorthand expands; invalid input reverts with a hint. A derived accessible `--accent-text` keeps lines and labels readable on light/dark themes. |
| Interface size | Compact (15 px root), Default (16 px), Large (17 px). |
| Corners | Rounded (10/6/5 px), Soft (6/4/3 px), Square (2 px). |
| Zoom | 75 / 100 / 125 / 150 / 175 / 200%; stepper and Reset button in Settings, shortcuts `Ctrl+=` / `Ctrl+-` / `Ctrl+0`. |
| Clock weight | Thin 200, Light 300, Regular 400 — applies to the large home and clock readouts. |
| Clock format | 24-hour or 12-hour with a smaller AM/PM suffix. |
| Date order | Month day (`Wednesday, December 30 2026`) or Day month (`Wednesday, 30 December 2026`). |
| Week starts on | Monday or Sunday. |
| Open on start | Weather, Clock or Calendar. |
| Show seconds | Digital seconds and the analog second hand. |
| Show world clocks | Hides the 16-city strip on the Clock page. |
| Home clock size | Small, Medium or Large. |
| Weather icons | Small, Medium or Large glyphs on the home forecast. |
| Show weather details | Shows/hides the inline details block under the location. |
| Show update status | Shows/hides the “Updated … · Open-Meteo” line and refresh button (hidden by default). |
| Temperature / Wind | °C/°F and km/h/mph. |
| Auto-refresh | Off / 15 / 30 / 60 minutes while Zeit is open and visible. |
| Location | Icon-only city search, result list, Reset to Charleville, QLD. |
| Keep Zeit on top | Pins the window above others. |

### Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `1` / `2` / `3` / `4` | Weather / Clock / Calendar / Settings |
| `Ctrl+,` (or `Cmd+,`) | Open Settings |
| `Ctrl+=` / `Ctrl+-` / `Ctrl+0` | Zoom in / out / reset to 100% |
| `R` | Refresh weather while on the home screen |
| `Esc` | Leave Settings, cancel timer editing or close the compact editor |
| Arrow keys | Move the selected calendar day |
| `Page Up` / `Page Down` | Previous / next month in the calendar |
| `Home` / `End` | Start / end of the selected week |
| `Enter` / `Space` on 25:00 | Open the timer length editor; `Enter` commits, `Esc` cancels |

## Packages and releases

`scripts/package-windows.ps1` builds the three Windows artifacts and writes checksums:

```powershell
# build NSIS + MSI, then copy portable EXE, installer, MSI and SHA256SUMS into dist/
powershell -File scripts\package-windows.ps1 -Version 0.1.0

# or, if src-tauri\target\release already has fresh artifacts:
npm run package
```

| Package | File in `dist/` | Built by |
| --- | --- | --- |
| Windows portable EXE | `Zeit-0.1.0-windows-portable-x64.exe` | Copy of `src-tauri/target/release/zeit.exe` |
| Windows installer EXE | `Zeit-0.1.0-windows-setup-x64.exe` | Tauri NSIS bundler |
| Windows MSI | `Zeit-0.1.0-windows-x64.msi` | Tauri WiX/MSI bundler |
| Checksums | `SHA256SUMS.txt` | `scripts/package-windows.ps1` |

Direct Tauri equivalents:

```powershell
npm run build:app                         # executable only
npx tauri build --bundles nsis,msi        # executable + installer + MSI
```

`.github/workflows/build.yml` runs `npm test` and builds Windows NSIS/MSI and Linux
`.deb`/`.AppImage` bundles on pushes, pull requests and manual dispatch, uploading them as workflow
artifacts. Release `v0.1.0` attaches the three Windows packages listed above.

## Performance and memory

- **Lazy world clocks**: the 16 clock cards are created only when Clock is opened for the first time.
- **Visibility-aware ticker**: the one-second tick updates only the visible screen. On Calendar,
  Settings, onboarding, or while the window is hidden it performs no clock DOM work at all.
- **Trimmed assets**: 33 Lucide interface icons + 15 Bootstrap weather glyphs are bundled inline; the
  removed popup code/CSS and unused icons are gone. No CDN or network font requests are made.
- **WebView2 flags** (Windows, `additionalBrowserArgs`): software compositing (`--disable-gpu`),
  disabled background networking/component updates/sync/default apps/extensions, a 48 MB JS heap cap
  and size-optimised JIT.
- **Measured private working set** (Windows 11, WebView2 159, fresh launch): Zeit ≈ 4.4 MB + WebView2
  ≈ 63.5 MB = **≈ 68 MB total**, versus ≈ 86 MB before the flags. After a long automated E2E session
  it settled around ≈ 101 MB. Shared working-set totals are higher because WebView2 counts shared
  pages across its browser, GPU, renderer and utility processes; actual usage varies with the
  installed WebView2 runtime.

## Architecture

| Layer | Where | Responsibility |
| --- | --- | --- |
| **Rust** | `src-tauri/src/lib.rs`, `commands.rs`, `models.rs`, `weather.rs`, `storage.rs` | Tauri builder and managed state; settings/events CRUD with validation and atomic JSON writes; Open-Meteo forecast + geocoding proxy; window controls, zoom, always-on-top, allow-listed external links. |
| **Tauri config** | `src-tauri/tauri.conf.json`, `capabilities/default.json`, `icons/` | Frameless 1200×760 window (min 880×620), CSP, drag-region permissions, bundle metadata, WebView2 args, generated icons. |
| **JavaScript** | `src/js/app.js`, `src/js/icons.js` | Views, onboarding, clock ticker, editable focus timer, weather rendering/cache, calendar, settings, accent colour math, native zoom, keyboard shortcuts, browser fallback. |
| **HTML/CSS** | `src/index.html`, `src/css/styles.css` | Flat themes and accent tokens, responsive layouts, welcome/weather/clock/calendar/settings views, transparent overlay dock, reduced-motion rules. |
| **Assets** | `src/assets/`, `Branding/` | Inter Variable (`opsz`/`wght` 100–900), Lucide icons, Bootstrap weather glyphs, supplied logo/clock marks, licence texts. |

```text
src/ (index.html, css, js, assets) ──embedded via frontendDist──► Tauri 2 WebView
                                                                       │ IPC
src-tauri/ Rust ── settings.json + events.json (app data dir) ◄────────┤
                 ── Open-Meteo forecast + geocoding (reqwest/rustls) ◄─┘
                 ── window controls, native zoom, external links
```

### Local data

Stored in Tauri's per-user app data directory (`com.zeax.zeit`):

- **Windows:** `%APPDATA%\com.zeax.zeit\settings.json`, `events.json`
- **Linux:** `$XDG_DATA_HOME/com.zeax.zeit/` (usually `~/.local/share/com.zeax.zeit/`)

Settings include `onboarded`, hex `accent`, `uiScale`, `cornerStyle`, `zoom`, clock/date options,
home-screen options, units, auto-refresh, always-on-top and the location. Legacy preset accent names
(`mono`, `amber`, `sage`, `sky`, `rose`) are migrated to hex values. Unreadable JSON is moved aside as
`*.json.bak` and defaults are used instead of failing to start.

## Security and privacy

- No accounts, telemetry, analytics, ads or CDN dependencies. The only outbound requests are
  Open-Meteo forecast/geocoding calls made by the Rust backend.
- Strict CSP (`default-src 'self'`; scripts/styles/fonts/images only from the app; network limited to
  IPC). All UI text from users or remote APIs is HTML-escaped.
- External links are allow-listed to `https://github.com/Yzedeka/Zeit` and `https://zeax.org` before
  the OS opener is invoked.
- The frontend has no filesystem or shell access; every privileged action goes through explicit Rust
  commands with argument validation (settings enums/ranges, hex colour, date/time formats, title
  length, coordinate bounds, page size limits, zoom range).
- Local settings and calendar events stay on the device.

## Tests and CI

```powershell
npm test                                              # 18 Rust unit tests (2 network tests ignored)
cargo test --manifest-path src-tauri/Cargo.toml -- --ignored   # live Open-Meteo tests
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
```

Coverage includes settings validation/serialization, hex colour normalisation and legacy accent
migration, zoom/display enum validation, date/time validation, event sorting, atomic storage
round-trips and corrupt-file recovery, regional label formatting (AU/US/CA + redundant region
fallbacks), coordinate rejection, plus live forecast normalisation and geocoding. Browser and real
Tauri E2E runs cover mandatory onboarding, transparent overlay dock, lazy clocks and idle ticker,
editable timer validation/countdown/reset, inline weather day details (no modal), hex accent math,
native zoom at 125%/150% with responsive reflow, calendar cleanup, persistence through
`settings.json`/`events.json`, and zero console errors.

`.github/workflows/build.yml` runs the Rust tests, JS syntax check, and builds Windows NSIS/MSI and
Linux `.deb`/`.AppImage` bundles on `windows-latest` and `ubuntu-22.04`.

## Repository layout

```
Branding/                 supplied wordmark + clock marks (unchanged sources)
src/                      frontend embedded into the Tauri binary
  index.html              4 main views + welcome onboarding
  css/styles.css          flat dark/light themes, accent tokens, responsive layout
  js/app.js               app logic, Rust bridge, browser fallback
  js/icons.js             inline icon registry (Lucide + Bootstrap Icons)
  assets/                 brand, Inter fonts, icons and licence texts
src-tauri/                Tauri 2 Rust app, icons, capabilities, config
scripts/                  dev-server.mjs, package-windows.ps1
docs/                     README screenshots
.github/workflows/        build.yml (tests + Windows/Linux bundles)
THIRD_PARTY_NOTICES.md    asset sources and licences
```

## License

Source-available under the **ZEAX SOURCE-AVAILABLE LICENSE v1 (ZSAL v1)** — Copyright © 2026
Jet Arndt / Zeax, ORG. See [LICENSE](LICENSE) for the full terms. Third-party notices and licence
locations are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Weather data by Open-Meteo;
interface icons by Lucide (ISC); weather glyphs by Bootstrap Icons (MIT); typeface Inter
(SIL OFL 1.1). Logos and branding are Zeax's own assets.
