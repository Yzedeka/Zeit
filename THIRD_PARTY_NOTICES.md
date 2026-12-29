# Third-party notices

Zeit bundles the following open-source assets so it works fully offline. The original
licence texts are kept next to the assets.

| Asset | Source | Licence | Where |
| --- | --- | --- | --- |
| Inter Variable (opsz, wght 100–900) | [Inter](https://rsms.me/inter/) via `@fontsource-variable/inter` 5.2.6 | SIL Open Font License 1.1 | `src/assets/fonts/inter/` |
| Interface icons (44 selected icons) | [Lucide](https://lucide.dev) via `lucide-static` 0.544.0 | ISC | `src/assets/icons/ui/`, registry in `src/js/icons.js` |
| Weather icons (15 selected fill icons) | [Bootstrap Icons](https://icons.getbootstrap.com) 1.13.1 | MIT | `src/assets/icons/weather/`, registry in `src/js/icons.js` |
| Zeit logo and clock marks | Supplied brand assets in `Branding/` — used as plain marks, without added backgrounds or shading | © Zeax | `src/assets/brand/`, plain transparent app icons in `src-tauri/icons/` |
| Weather data | [Open-Meteo](https://open-meteo.com) | Free for non-commercial use; see their terms | Fetched at runtime by the Rust backend |

## Weather data attribution

Weather data by [Open-Meteo.com](https://open-meteo.com). The app calls the free
forecast and geocoding endpoints directly from the Rust backend; no API key is
required. Please review Open-Meteo's [terms](https://open-meteo.com/en/terms) before
shipping a commercial product.

## Licence texts

- Inter: `src/assets/fonts/inter/OFL.txt`
- Lucide: `src/assets/icons/ui/LICENSE-lucide.txt`
- Bootstrap Icons: `src/assets/icons/weather/LICENSE-bootstrap-icons.txt`
