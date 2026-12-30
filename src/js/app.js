/* ==========================================================================
   Zeit — application logic
   Vanilla JS, no bundler. Rust owns settings, calendar storage, and weather
   requests when running inside Tauri. A small browser fallback (and ?demo=1)
   keeps the UI previewable with `npm run dev`.
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------ Constants ----------------------------- */

  const APP_VERSION_FALLBACK = "0.1.0";
  const VIEWS = ["welcome", "weather", "clock", "calendar", "settings"];
  const FORECAST_DAYS = 5;
  const ISO_OPTIONS = { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" };

  const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const WEEKDAYS_SHORT_MONDAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const WEEKDAYS_SHORT_SUNDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS_LONG = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const DEFAULT_LOCATION = Object.freeze({
    label: "Charleville, QLD",
    name: "Charleville",
    admin1: "Queensland",
    country: "Australia",
    countryCode: "AU",
    latitude: -26.4024,
    longitude: 146.2426,
  });

  const DEFAULT_SETTINGS = Object.freeze({
    theme: "dark",
    accent: "#E7B877",
    uiScale: "default",
    cornerStyle: "rounded",
    tempUnit: "c",
    windUnit: "kmh",
    clockFormat: "24",
    clockWeight: "200",
    dateOrder: "mdy",
    showSeconds: true,
    showWorldClocks: true,
    weekStartsMonday: true,
    startView: "weather",
    refreshMinutes: "30",
    homeClockSize: "medium",
    weatherIconSize: "medium",
    showWeatherMeta: true,
    showWeatherStatus: false,
    zoom: "100",
    onboarded: false,
    alwaysOnTop: false,
    location: DEFAULT_LOCATION,
  });

  const ZOOM_LEVELS = [75, 100, 125, 150, 175, 200];
  const LEGACY_ACCENTS = {
    mono: "#E7B877",
    amber: "#E7B877",
    sage: "#86AD86",
    sky: "#7CA9D4",
    rose: "#D58F98",
  };
  const UI_SCALES = ["compact", "default", "large"];
  const CORNER_STYLES = ["rounded", "soft", "square"];
  const CLOCK_WEIGHTS = ["200", "300", "400"];
  const DATE_ORDERS = ["mdy", "dmy"];
  const START_VIEWS = ["weather", "clock", "calendar"];
  const REFRESH_MINUTES = ["off", "15", "30", "60"];
  const SIZES = ["small", "medium", "large"];

  // Sixteen cities covering sixteen distinct offsets: the concept's first row
  // (London, New York, Tokyo, Sydney) plus twelve more zones across the globe.
  const WORLD_CLOCKS = [
    { city: "London", country: "United Kingdom", code: "UK", zone: "Europe/London" },
    { city: "New York", country: "United States", code: "USA", zone: "America/New_York" },
    { city: "Tokyo", country: "Japan", code: "JPN", zone: "Asia/Tokyo" },
    { city: "Sydney", country: "Australia", code: "AUS", zone: "Australia/Sydney" },
    { city: "Los Angeles", country: "United States", code: "USA", zone: "America/Los_Angeles" },
    { city: "Mexico City", country: "Mexico", code: "MEX", zone: "America/Mexico_City" },
    { city: "São Paulo", country: "Brazil", code: "BRA", zone: "America/Sao_Paulo" },
    { city: "Paris", country: "France", code: "FRA", zone: "Europe/Paris" },
    { city: "Cairo", country: "Egypt", code: "EGY", zone: "Africa/Cairo" },
    { city: "Nairobi", country: "Kenya", code: "KEN", zone: "Africa/Nairobi" },
    { city: "Dubai", country: "United Arab Emirates", code: "UAE", zone: "Asia/Dubai" },
    { city: "Mumbai", country: "India", code: "IND", zone: "Asia/Kolkata" },
    { city: "Dhaka", country: "Bangladesh", code: "BGD", zone: "Asia/Dhaka" },
    { city: "Bangkok", country: "Thailand", code: "THA", zone: "Asia/Bangkok" },
    { city: "Singapore", country: "Singapore", code: "SGP", zone: "Asia/Singapore" },
    { city: "Auckland", country: "New Zealand", code: "NZL", zone: "Pacific/Auckland" },
  ];

  const WMO_LABELS = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Rime fog",
    51: "Light drizzle",
    53: "Drizzle",
    55: "Dense drizzle",
    56: "Light freezing drizzle",
    57: "Freezing drizzle",
    61: "Light rain",
    63: "Rain",
    65: "Heavy rain",
    66: "Light freezing rain",
    67: "Freezing rain",
    71: "Light snow",
    73: "Snow",
    75: "Heavy snow",
    77: "Snow grains",
    80: "Light rain showers",
    81: "Rain showers",
    82: "Violent rain showers",
    85: "Light snow showers",
    86: "Snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with hail",
    99: "Severe thunderstorm with hail",
  };

  const DEMO_LOCATIONS = [
    { label: "Charleville, QLD", name: "Charleville", admin1: "Queensland", country: "Australia", countryCode: "AU", latitude: -26.4024, longitude: 146.2426 },
    { label: "Brisbane, QLD", name: "Brisbane", admin1: "Queensland", country: "Australia", countryCode: "AU", latitude: -27.4698, longitude: 153.0251 },
    { label: "Sydney, NSW", name: "Sydney", admin1: "New South Wales", country: "Australia", countryCode: "AU", latitude: -33.8688, longitude: 151.2093 },
    { label: "Melbourne, VIC", name: "Melbourne", admin1: "Victoria", country: "Australia", countryCode: "AU", latitude: -37.8136, longitude: 144.9631 },
    { label: "London, UK", name: "London", admin1: "England", country: "United Kingdom", countryCode: "GB", latitude: 51.5072, longitude: -0.1276 },
    { label: "New York, NY", name: "New York", admin1: "New York", country: "United States", countryCode: "US", latitude: 40.7128, longitude: -74.006 },
    { label: "San Francisco, CA", name: "San Francisco", admin1: "California", country: "United States", countryCode: "US", latitude: 37.7749, longitude: -122.4194 },
    { label: "Toronto, ON", name: "Toronto", admin1: "Ontario", country: "Canada", countryCode: "CA", latitude: 43.6532, longitude: -79.3832 },
    { label: "Berlin, Germany", name: "Berlin", admin1: "Berlin", country: "Germany", countryCode: "DE", latitude: 52.52, longitude: 13.405 },
    { label: "Paris, France", name: "Paris", admin1: "Île-de-France", country: "France", countryCode: "FR", latitude: 48.8566, longitude: 2.3522 },
    { label: "Tokyo, Japan", name: "Tokyo", admin1: "Tokyo", country: "Japan", countryCode: "JP", latitude: 35.6762, longitude: 139.6503 },
    { label: "Singapore, Singapore", name: "Singapore", admin1: "Singapore", country: "Singapore", countryCode: "SG", latitude: 1.3521, longitude: 103.8198 },
  ];

  const REGION_ABBREVIATIONS = {
    AU: { "New South Wales": "NSW", Victoria: "VIC", Queensland: "QLD", "South Australia": "SA", "Western Australia": "WA", Tasmania: "TAS", "Northern Territory": "NT", "Australian Capital Territory": "ACT" },
    US: { Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT", Delaware: "DE", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA", Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Mississippi: "MS", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT", Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY", "District of Columbia": "DC" },
    CA: { Alberta: "AB", "British Columbia": "BC", Manitoba: "MB", "New Brunswick": "NB", "Newfoundland and Labrador": "NL", "Northwest Territories": "NT", "Nova Scotia": "NS", Nunavut: "NU", Ontario: "ON", "Prince Edward Island": "PE", Quebec: "QC", Saskatchewan: "SK", Yukon: "YT" },
  };

  const IS_TAURI = Boolean(window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === "function");
  const QUERY = new URLSearchParams(window.location.search);
  const DEMO_MODE = QUERY.get("demo") === "1" ? true : QUERY.get("demo") === "0" ? false : !IS_TAURI && QUERY.has("preview");
  const LOCAL_ZONE = (function () {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch (_error) {
      return "UTC";
    }
  })();

  const STORAGE_KEYS = {
    settings: "zeit.preview.settings.v1",
    events: "zeit.preview.events.v1",
    weather: "zeit.weather.cache.v1",
  };

  /* ------------------------------- Helpers ------------------------------ */

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (character) => {
      switch (character) {
        case "&": return "&amp;";
        case "<": return "&lt;";
        case ">": return "&gt;";
        case '"': return "&quot;";
        default: return "&#39;";
      }
    });
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  /* ---------------------------- Colour helpers -------------------------- */

  function normalizeHexColor(value) {
    let text = String(value == null ? "" : value).trim();
    if (!text) return null;
    if (!text.startsWith("#")) text = `#${text}`;
    if (/^#[0-9a-fA-F]{3}$/.test(text)) {
      text = `#${text.slice(1).split("").map((character) => character + character).join("")}`;
    }
    return /^#[0-9a-fA-F]{6}$/.test(text) ? text.toUpperCase() : null;
  }

  function hexToRgb(hex) {
    const clean = normalizeHexColor(hex) || "#E7B877";
    return {
      r: parseInt(clean.slice(1, 3), 16),
      g: parseInt(clean.slice(3, 5), 16),
      b: parseInt(clean.slice(5, 7), 16),
    };
  }

  function rgbToHex(r, g, b) {
    return `#${[r, g, b].map((channel) => Math.round(Math.max(0, Math.min(255, channel))).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  }

  function relativeLuminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    const linear = [r, g, b].map((channel) => {
      const value = channel / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  }

  function contrastRatio(lumA, lumB) {
    const lighter = Math.max(lumA, lumB);
    const darker = Math.min(lumA, lumB);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function mixHex(hex, target, amount) {
    const { r, g, b } = hexToRgb(hex);
    return rgbToHex(
      r + (target[0] - r) * amount,
      g + (target[1] - g) * amount,
      b + (target[2] - b) * amount,
    );
  }

  /// Keeps a thin line / accent text legible on the active theme background
  /// while the raw hex remains the fill colour.
  function accentTextColor(hex, theme) {
    const background = theme === "light" ? "#F2EFE9" : "#252525";
    const backgroundLum = relativeLuminance(background);
    if (contrastRatio(relativeLuminance(hex), backgroundLum) >= 4.5) return hex;
    const target = theme === "light" ? [0, 0, 0] : [255, 255, 255];
    let result = hex;
    for (let step = 1; step <= 20; step += 1) {
      result = mixHex(hex, target, step / 20);
      if (contrastRatio(relativeLuminance(result), backgroundLum) >= 4.5) return result;
    }
    return theme === "light" ? "#000000" : "#FFFFFF";
  }

  function errorText(error) {
    if (!error) return "Something went wrong.";
    if (typeof error === "string") return error;
    if (typeof error.message === "string") return error.message;
    return String(error);
  }

  function delay(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  function uiIcon(name, extraClass) {
    const body = window.ZeitIcons.ui[name] || "";
    return `<span class="icon${extraClass ? " " + extraClass : ""}" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" focusable="false">${body}</svg></span>`;
  }

  function weatherIconMarkup(name, extraClass) {
    const key = window.ZeitIcons.weather[name] ? name : "cloud";
    const body = window.ZeitIcons.weather[key];
    return `<span class="weather-icon${extraClass ? " " + extraClass : ""}" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" focusable="false">${body}</svg></span>`;
  }

  function setIcon(element, name) {
    if (!element) return;
    const body = window.ZeitIcons.ui[name] || "";
    element.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  }

  function hydrateIcons(root) {
    $$("[data-icon]", root || document).forEach((element) => {
      if (element.dataset.hydrated === "1") return;
      const name = element.dataset.icon;
      setIcon(element, name);
      element.dataset.hydrated = "1";
    });
  }

  /* ----------------------------- Date plumbing -------------------------- */

  function toISODate(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function parseISODate(iso) {
    const parts = String(iso).split("-").map(Number);
    return { year: parts[0], month: parts[1], day: parts[2] };
  }

  function isoToUtcDate(iso) {
    const parts = parseISODate(iso);
    return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  }

  function addDaysISO(iso, days) {
    const date = isoToUtcDate(iso);
    date.setUTCDate(date.getUTCDate() + days);
    return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function weekdayFromISO(iso) {
    return isoToUtcDate(iso).getUTCDay();
  }

  function weekdayNameFromISO(iso) {
    return WEEKDAYS_LONG[weekdayFromISO(iso)];
  }

  function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  function formatDayMonth(day, monthIndex) {
    return state.settings.dateOrder === "dmy"
      ? `${day} ${MONTHS_LONG[monthIndex]}`
      : `${MONTHS_LONG[monthIndex]} ${day}`;
  }

  function formatDateLongFromISO(iso) {
    const parts = parseISODate(iso);
    return state.settings.dateOrder === "dmy"
      ? `${parts.day} ${MONTHS_LONG[parts.month - 1]} ${parts.year}`
      : `${MONTHS_LONG[parts.month - 1]} ${parts.day}, ${parts.year}`;
  }

  function formatDateShortFromISO(iso) {
    const parts = parseISODate(iso);
    return `${MONTHS_SHORT[parts.month - 1]} ${parts.day}`;
  }

  function formatTimeFromHHMM(hhmm, hour12) {
    const match = /^(\d{2}):(\d{2})/.exec(String(hhmm || ""));
    if (!match) return "—";
    const hour = Number(match[1]);
    const minute = match[2];
    if (!hour12) return `${pad2(hour)}:${minute}`;
    const period = hour >= 12 ? "PM" : "AM";
    const twelve = hour % 12 === 0 ? 12 : hour % 12;
    return `${twelve}:${minute} ${period}`;
  }

  function formatIsoLocalTime(isoLocal, hour12) {
    const match = /T(\d{2}:\d{2})/.exec(String(isoLocal || ""));
    return match ? formatTimeFromHHMM(match[1], hour12) : "—";
  }

  /* ----------------------------- Zoned clocks --------------------------- */

  const zonedFormatterCache = new Map();

  function zonedFormatter(zone) {
    let formatter = zonedFormatterCache.get(zone);
    if (!formatter) {
      try {
        formatter = new Intl.DateTimeFormat("en-GB", {
          timeZone: zone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hourCycle: "h23",
        });
      } catch (_error) {
        formatter = new Intl.DateTimeFormat("en-GB", {
          timeZone: "UTC",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hourCycle: "h23",
        });
      }
      zonedFormatterCache.set(zone, formatter);
    }
    return formatter;
  }

  function zonedParts(date, zone) {
    const values = {};
    zonedFormatter(zone).formatToParts(date).forEach((part) => {
      if (part.type !== "literal") values[part.type] = part.value;
    });
    return {
      year: Number(values.year),
      month: Number(values.month),
      day: Number(values.day),
      hour: Number(values.hour),
      minute: Number(values.minute),
      second: Number(values.second),
    };
  }

  function partsDateKey(parts) {
    return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
  }

  function formatClock(parts, options) {
    const hour12 = Boolean(options.hour12);
    const seconds = Boolean(options.seconds);
    const separator = options.separator || ":";
    let hour = parts.hour;
    let period = "";

    if (hour12) {
      period = hour >= 12 ? "PM" : "AM";
      hour = hour % 12;
      if (hour === 0) hour = 12;
    }

    const hh = pad2(hour);
    const mm = pad2(parts.minute);
    const ss = pad2(parts.second);
    let text;

    if (separator === " ") {
      text = seconds ? `${hh} ${mm} ${ss}` : `${hh} ${mm}`;
    } else {
      text = seconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
    }

    return { text, period, hour: hh, minute: mm, second: ss };
  }

  function offsetLabel(date, zone) {
    try {
      const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" }).formatToParts(date);
      const namePart = parts.find((part) => part.type === "timeZoneName");
      const value = namePart ? namePart.value : "";
      if (!value) return "UTC+00:00";
      if (value === "GMT" || value === "UTC") return "UTC+00:00";
      return value.replace("GMT", "UTC");
    } catch (_error) {
      return "UTC";
    }
  }

  /* ----------------------------- App state ------------------------------ */

  const state = {
    settings: clone(DEFAULT_SETTINGS),
    events: [],
    view: "weather",
    returnView: "weather",
    onboarding: false,
    currentDay: todayISO(),
    calendarMonth: (function () {
      const date = new Date();
      return new Date(date.getFullYear(), date.getMonth(), 1);
    })(),
    selectedDate: todayISO(),
    weather: null,
    weatherRequestId: 0,
    appVersion: APP_VERSION_FALLBACK,
    selectedWeatherDay: 0,
    welcomeResults: [],
    welcomeQuery: "",
    worldClocksBuilt: false,
    locationResults: [],
    locationQuery: "",
    locationSearching: false,
    settingsTab: "appearance",
    settingsSaveChain: Promise.resolve(),
    lastWeatherAttemptAt: 0,
    lastMainDateKey: "",
    lastHeroDateKey: "",
    lastZoneKey: "",
  };

  const els = {};

  function collectElements() {
    const ids = [
      "app", "titlebar", "brandLogo", "titlebarDrag", "winMin", "winMax", "winMaxIcon", "winClose", "stage",
      "view-welcome", "welcomeLogo", "welcomeForm", "welcomeSearch", "welcomeSearchBtn", "welcomeMessage", "welcomeResults",
      "view-weather", "mainClock", "mainClockDigits", "mainClockPeriod", "mainDateLine", "mainYear", "forecast",
      "locationBtn", "locationLabel", "weatherDetail", "weatherDetailHeading", "weatherMeta", "weatherStatus", "weatherRefresh",
      "view-clock", "analogClock", "analogTicks", "analogHour", "analogMinute", "analogSecond",
      "clockHeroTime", "clockHeroDate", "clockHeroZone", "focusTime", "focusTimeDisplay", "focusTimeInput",
      "focusProgress", "focusToggle", "focusToggleIcon", "focusToggleLabel", "focusReset", "worldClocks",
      "view-calendar", "calendarTitle", "calPrev", "calToday", "calNext", "calendarWeekdays", "calendarGrid",
      "agendaEyebrow", "agendaDate", "agendaSub", "eventList", "eventForm", "eventTime", "eventTitle",
      "eventSubmit", "eventHint", "btnSettings", "toastRegion",
      "view-settings", "settingsDone", "settingsSearch", "settingsEmpty", "alwaysOnTopSwitch", "showSecondsSwitch", "showWorldClocksSwitch",
      "showWeatherMetaSwitch", "showWeatherStatusSwitch", "accentPicker", "accentHex", "zoomOut", "zoomIn", "zoomReset",
      "zoomValue", "locationCurrentLabel",
      "locationCurrentSub", "locationReset", "locationForm", "locationSearch", "locationSearchBtn",
      "locationMessage", "locationResults", "aboutLogo", "aboutVersion",
    ];
    ids.forEach((id) => {
      els[id] = document.getElementById(id);
    });
    els.settingsRoot = document.getElementById("view-settings");
    els.settingsTabs = $$(".settings-tab", els.settingsRoot);
    els.settingsGroups = $$(".settings-group", els.settingsRoot);
    els.dockButtons = $$(".dock-btn[data-view-target]");
    els.views = $$(".view");
    els.dock = $(".dock");
  }

  /* --------------------------- Browser fallback ------------------------- */

  function browserRead(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_error) {
      return fallback;
    }
  }

  function browserWrite(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_error) {
      /* Storage can be unavailable in private file previews; ignore. */
    }
  }

  function makeId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    } catch (_error) { /* ignore */ }
    return `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function sortEventsList(events) {
    return events.sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      const aTime = a.time || "";
      const bTime = b.time || "";
      if (aTime !== bTime) return aTime < bTime ? -1 : 1;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
  }

  function normalizeSettings(raw) {
    const base = clone(DEFAULT_SETTINGS);
    if (!raw || typeof raw !== "object") return base;
    const allowed = (value, list, fallback) => (list.indexOf(value) >= 0 ? value : fallback);
    const rawAccent = typeof raw.accent === "string" ? raw.accent.trim() : "";
    const accent = normalizeHexColor(rawAccent) || normalizeHexColor(LEGACY_ACCENTS[rawAccent.toLowerCase()]) || base.accent;
    const clean = {
      theme: allowed(raw.theme, ["dark", "light", "system"], base.theme),
      accent,
      uiScale: allowed(raw.uiScale, UI_SCALES, base.uiScale),
      cornerStyle: allowed(raw.cornerStyle, CORNER_STYLES, base.cornerStyle),
      tempUnit: allowed(raw.tempUnit, ["c", "f"], base.tempUnit),
      windUnit: allowed(raw.windUnit, ["kmh", "mph"], base.windUnit),
      clockFormat: allowed(raw.clockFormat, ["12", "24"], base.clockFormat),
      clockWeight: allowed(raw.clockWeight, CLOCK_WEIGHTS, base.clockWeight),
      dateOrder: allowed(raw.dateOrder, DATE_ORDERS, base.dateOrder),
      showSeconds: typeof raw.showSeconds === "boolean" ? raw.showSeconds : base.showSeconds,
      showWorldClocks: typeof raw.showWorldClocks === "boolean" ? raw.showWorldClocks : base.showWorldClocks,
      weekStartsMonday: typeof raw.weekStartsMonday === "boolean" ? raw.weekStartsMonday : base.weekStartsMonday,
      startView: allowed(raw.startView, START_VIEWS, base.startView),
      refreshMinutes: allowed(raw.refreshMinutes, REFRESH_MINUTES, base.refreshMinutes),
      homeClockSize: allowed(raw.homeClockSize, SIZES, base.homeClockSize),
      weatherIconSize: allowed(raw.weatherIconSize, SIZES, base.weatherIconSize),
      showWeatherMeta: typeof raw.showWeatherMeta === "boolean" ? raw.showWeatherMeta : base.showWeatherMeta,
      showWeatherStatus: typeof raw.showWeatherStatus === "boolean" ? raw.showWeatherStatus : base.showWeatherStatus,
      zoom: allowed(String(raw.zoom == null ? "" : raw.zoom), ZOOM_LEVELS.map(String), base.zoom),
      onboarded: typeof raw.onboarded === "boolean" ? raw.onboarded : base.onboarded,
      alwaysOnTop: typeof raw.alwaysOnTop === "boolean" ? raw.alwaysOnTop : base.alwaysOnTop,
      location: base.location,
    };
    const place = raw.location;
    if (place && typeof place === "object") {
      const latitude = Number(place.latitude);
      const longitude = Number(place.longitude);
      if (
        typeof place.name === "string" && place.name.trim() &&
        typeof place.label === "string" && place.label.trim() &&
        Number.isFinite(latitude) && Number.isFinite(longitude) &&
        Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
      ) {
        clean.location = sanitizeLocation(place);
      }
    }
    return clean;
  }

  function sanitizeLocation(place) {
    const optional = (value) => (typeof value === "string" && value.trim() ? value.trim() : null);
    return {
      label: String(place.label).trim().slice(0, 120),
      name: String(place.name).trim().slice(0, 120),
      admin1: optional(place.admin1),
      country: optional(place.country),
      countryCode: optional(place.countryCode || place.country_code),
      latitude: Number(place.latitude),
      longitude: Number(place.longitude),
    };
  }

  function abbreviateRegionBrowser(admin1, countryCode) {
    const table = REGION_ABBREVIATIONS[(countryCode || "").toUpperCase()];
    if (!table) return admin1;
    const found = Object.keys(table).find((key) => key.toLowerCase() === admin1.toLowerCase());
    return found ? table[found] : admin1;
  }

  function formatLocationLabelBrowser(name, admin1, countryCode, country) {
    const cleanName = String(name || "").trim();
    let region = admin1 && admin1.trim() ? abbreviateRegionBrowser(admin1.trim(), countryCode) : "";
    if (region && isRedundantRegion(cleanName, region)) region = "";
    if (!region && country && country.trim() && country.trim().toLowerCase() !== cleanName.toLowerCase()) {
      region = country.trim();
    }
    return region ? `${cleanName}, ${region}` : cleanName;
  }

  function isRedundantRegion(name, region) {
    const cleanName = name.toLowerCase();
    const cleanRegion = region.toLowerCase();
    return (
      cleanRegion === cleanName ||
      cleanRegion === `state of ${cleanName}` ||
      cleanRegion === `city of ${cleanName}` ||
      cleanRegion === `${cleanName} city`
    );
  }

  function normalizeBrowserForecast(raw, latitude, longitude) {
    if (!raw || !raw.current || !raw.daily || !Array.isArray(raw.daily.time)) {
      throw new Error("The weather service returned an incomplete forecast.");
    }
    const current = raw.current;
    const daily = raw.daily;
    const days = [];
    for (let index = 0; index < Math.min(FORECAST_DAYS, daily.time.length); index += 1) {
      const code = daily.weather_code ? daily.weather_code[index] : null;
      const high = daily.temperature_2m_max ? daily.temperature_2m_max[index] : null;
      const low = daily.temperature_2m_min ? daily.temperature_2m_min[index] : null;
      if (code == null || high == null || low == null) continue;
      days.push({
        date: daily.time[index],
        weatherCode: Number(code),
        tempMax: Number(high),
        tempMin: Number(low),
        sunrise: (daily.sunrise && daily.sunrise[index]) || "",
        sunset: (daily.sunset && daily.sunset[index]) || "",
        precipitationProbability: daily.precipitation_probability_max && daily.precipitation_probability_max[index] != null ? Number(daily.precipitation_probability_max[index]) : null,
        uvIndex: daily.uv_index_max && daily.uv_index_max[index] != null ? Number(daily.uv_index_max[index]) : null,
      });
    }
    if (!days.length) throw new Error("The weather service returned an incomplete forecast.");

    return {
      latitude: raw.latitude != null ? Number(raw.latitude) : latitude,
      longitude: raw.longitude != null ? Number(raw.longitude) : longitude,
      timezone: raw.timezone || "auto",
      timezoneAbbreviation: raw.timezone_abbreviation || null,
      utcOffsetSeconds: raw.utc_offset_seconds != null ? Number(raw.utc_offset_seconds) : 0,
      fetchedAt: Math.floor(Date.now() / 1000),
      current: {
        temperature: Number(current.temperature_2m != null ? current.temperature_2m : 0),
        apparentTemperature: Number(current.apparent_temperature != null ? current.apparent_temperature : (current.temperature_2m != null ? current.temperature_2m : 0)),
        humidity: Number(current.relative_humidity_2m != null ? current.relative_humidity_2m : 0),
        precipitation: Number(current.precipitation != null ? current.precipitation : 0),
        weatherCode: Number(current.weather_code != null ? current.weather_code : 0),
        isDay: Number(current.is_day != null ? current.is_day : 1) >= 0.5,
        cloudCover: Number(current.cloud_cover != null ? current.cloud_cover : 0),
        windSpeed: Number(current.wind_speed_10m != null ? current.wind_speed_10m : 0),
        windDirection: Number(current.wind_direction_10m != null ? current.wind_direction_10m : 0),
        pressure: Number(current.surface_pressure != null ? current.surface_pressure : 0),
      },
      daily: days,
    };
  }

  async function requestJson(url) {
    let response;
    try {
      response = await fetch(url, { headers: { Accept: "application/json" } });
    } catch (_error) {
      throw new Error("Could not reach the weather service. Check your internet connection and try again.");
    }
    const body = await response.text();
    let parsed = null;
    try {
      parsed = JSON.parse(body);
    } catch (_error) {
      throw new Error("The weather service returned an unreadable response.");
    }
    if (!response.ok) {
      throw new Error(parsed && parsed.reason ? `Weather service error: ${parsed.reason}` : `Weather service error (HTTP ${response.status}).`);
    }
    return parsed;
  }

  async function fetchWeatherBrowser(latitude, longitude) {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      throw new Error("That location has invalid coordinates.");
    }
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    const params = {
      latitude: String(latitude),
      longitude: String(longitude),
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,surface_pressure",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max",
      timezone: "auto",
      forecast_days: String(FORECAST_DAYS),
      temperature_unit: "celsius",
      wind_speed_unit: "kmh",
      precipitation_unit: "mm",
    };
    Object.keys(params).forEach((key) => url.searchParams.set(key, params[key]));
    const raw = await requestJson(url.toString());
    return normalizeBrowserForecast(raw, latitude, longitude);
  }

  async function searchLocationsBrowser(query) {
    const trimmed = String(query || "").trim();
    if (trimmed.length < 2) throw new Error("Type at least two characters to search for a place.");
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.searchParams.set("name", trimmed);
    url.searchParams.set("count", "6");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");
    const raw = await requestJson(url.toString());
    const results = [];
    (raw.results || []).forEach((place) => {
      if (!place || !Number.isFinite(Number(place.latitude)) || !Number.isFinite(Number(place.longitude))) return;
      const countryCode = place.country_code ? String(place.country_code).toUpperCase() : null;
      const admin1 = place.admin1 ? String(place.admin1).trim() : null;
      const label = formatLocationLabelBrowser(place.name, admin1, countryCode, place.country);
      if (results.some((existing) => existing.label === label && Math.abs(existing.latitude - Number(place.latitude)) < 0.001)) return;
      results.push({
        label,
        name: place.name,
        admin1,
        country: place.country || null,
        countryCode,
        latitude: Number(place.latitude),
        longitude: Number(place.longitude),
      });
    });
    return results;
  }

  function searchDemoLocations(query) {
    const needle = String(query || "").trim().toLowerCase();
    return DEMO_LOCATIONS.filter((place) => {
      const haystack = [place.label, place.name, place.admin1, place.country].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(needle);
    }).slice(0, 6);
  }

  function buildDemoWeather() {
    const today = todayISO();
    const codes = [95, 2, 61, 3, 2];
    const highs = [17, 15, 9, 13, 17];
    const lows = [12, 6, 1, 8, 13];
    const rain = [80, 20, 70, 35, 15];
    const uv = [9.4, 8.1, 5.2, 6.4, 9.1];
    const daily = [];
    for (let index = 0; index < FORECAST_DAYS; index += 1) {
      const date = addDaysISO(today, index);
      daily.push({
        date,
        weatherCode: codes[index],
        tempMax: highs[index],
        tempMin: lows[index],
        sunrise: `${date}T05:23`,
        sunset: `${date}T19:10`,
        precipitationProbability: rain[index],
        uvIndex: uv[index],
      });
    }
    return {
      latitude: DEFAULT_LOCATION.latitude,
      longitude: DEFAULT_LOCATION.longitude,
      timezone: "Australia/Brisbane",
      timezoneAbbreviation: "AEST",
      utcOffsetSeconds: 36000,
      fetchedAt: Math.floor(Date.now() / 1000),
      current: {
        temperature: 17,
        apparentTemperature: 16,
        humidity: 71,
        precipitation: 4.2,
        weatherCode: 95,
        isDay: true,
        cloudCover: 86,
        windSpeed: 18,
        windDirection: 40,
        pressure: 1009,
      },
      daily,
    };
  }

  function browserInvoke(command, args) {
    const input = args || {};
    switch (command) {
      case "get_settings":
        return Promise.resolve(normalizeSettings(browserRead(STORAGE_KEYS.settings, null)));
      case "save_settings": {
        const clean = normalizeSettings(input.settings);
        browserWrite(STORAGE_KEYS.settings, clean);
        return Promise.resolve(clean);
      }
      case "list_events": {
        const events = browserRead(STORAGE_KEYS.events, []);
        return Promise.resolve(Array.isArray(events) ? sortEventsList(events.filter((event) => event && event.id && event.date && event.title)) : []);
      }
      case "add_event": {
        const eventInput = input.input || {};
        const title = String(eventInput.title || "").trim();
        if (!title) return Promise.reject(new Error("Give the event a title first."));
        const events = browserRead(STORAGE_KEYS.events, []);
        const event = {
          id: makeId(),
          date: eventInput.date,
          time: eventInput.time || null,
          title,
          createdAt: Math.floor(Date.now() / 1000),
        };
        const next = sortEventsList((Array.isArray(events) ? events : []).concat([event]));
        browserWrite(STORAGE_KEYS.events, next);
        return Promise.resolve(event);
      }
      case "delete_event": {
        const events = browserRead(STORAGE_KEYS.events, []);
        const existing = Array.isArray(events) ? events : [];
        const next = existing.filter((event) => event.id !== input.id);
        browserWrite(STORAGE_KEYS.events, next);
        return Promise.resolve(next.length !== existing.length);
      }
      case "fetch_weather":
        return DEMO_MODE ? Promise.resolve(buildDemoWeather()) : fetchWeatherBrowser(input.latitude, input.longitude);
      case "search_locations":
        return DEMO_MODE ? Promise.resolve(searchDemoLocations(input.query)) : searchLocationsBrowser(input.query);
      case "app_version":
        return Promise.resolve(APP_VERSION_FALLBACK);
      case "window_toggle_maximize":
      case "window_is_maximized":
        return Promise.resolve(false);
      case "window_minimize":
      case "window_close":
      case "window_start_dragging":
      case "window_set_always_on_top":
      case "window_set_zoom":
      case "open_external_url":
        return Promise.resolve(null);
      default:
        return Promise.reject(new Error(`Unknown command: ${command}`));
    }
  }

  function invoke(command, args) {
    if (IS_TAURI) return window.__TAURI__.core.invoke(command, args || {});
    return browserInvoke(command, args || {});
  }

  /* ---------------------------- Theme & settings ------------------------ */

  const darkSchemeQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function resolvedTheme() {
    if (state.settings.theme === "system") {
      return darkSchemeQuery && !darkSchemeQuery.matches ? "light" : "dark";
    }
    return state.settings.theme === "light" ? "light" : "dark";
  }

  function applyTheme() {
    const theme = resolvedTheme();
    document.documentElement.dataset.theme = theme;
    // Title bar keeps the supplied wordmark; window/app marks use the plain clock logos.
    if (els.brandLogo) {
      els.brandLogo.src = theme === "dark" ? "assets/brand/zeitlight.png" : "assets/brand/zeit.png";
    }
    const clockMark = theme === "dark" ? "assets/brand/zeitclocklight.png" : "assets/brand/zeitclockdark.png";
    const aboutLogo = document.getElementById("aboutLogo");
    if (aboutLogo) aboutLogo.src = clockMark;
    if (els.welcomeLogo) els.welcomeLogo.src = clockMark;
    const favicon = document.getElementById("favicon");
    if (favicon) favicon.href = clockMark;
    applyAccentColor();
  }

  /// Pushes the picked hex accent into CSS variables, deriving a readable ink,
  /// soft tint and an accessible line/text colour for the active theme.
  function applyAccentColor() {
    const root = document.documentElement;
    const hex = normalizeHexColor(state.settings.accent) || DEFAULT_SETTINGS.accent;
    const theme = resolvedTheme();
    const { r, g, b } = hexToRgb(hex);
    const ink = relativeLuminance(hex) > 0.18 ? "#1B1A18" : "#FFFFFF";
    root.style.setProperty("--accent", hex);
    root.style.setProperty("--accent-ink", ink);
    root.style.setProperty("--accent-soft", `rgba(${r}, ${g}, ${b}, ${theme === "dark" ? 0.16 : 0.14})`);
    root.style.setProperty("--accent-line", `rgba(${r}, ${g}, ${b}, ${theme === "dark" ? 0.5 : 0.45})`);
    root.style.setProperty("--accent-text", accentTextColor(hex, theme));
    root.dataset.accent = hex;
  }

  /// Applies every non-theme display preference to the root element so CSS can
  /// handle accent, scale, corners, home density and section visibility.
  function applyDisplaySettings() {
    const root = document.documentElement;
    const settings = state.settings;
    applyAccentColor();
    root.dataset.clockWeight = settings.clockWeight;
    root.dataset.uiScale = settings.uiScale;
    root.dataset.corner = settings.cornerStyle;
    root.dataset.homeClock = settings.homeClockSize;
    root.dataset.weatherIcon = settings.weatherIconSize;
    root.dataset.showMeta = String(settings.showWeatherMeta);
    root.dataset.showStatus = String(settings.showWeatherStatus);
    root.dataset.showWorldClocks = String(settings.showWorldClocks);
    root.dataset.showSeconds = String(settings.showSeconds);
  }

  function persistSettings() {
    const snapshot = clone(state.settings);
    state.settingsSaveChain = state.settingsSaveChain.then(async () => {
      try {
        await invoke("save_settings", { settings: snapshot });
      } catch (error) {
        showToast(`Couldn't save settings: ${errorText(error)}`, "error", 5200);
      }
    });
    return state.settingsSaveChain;
  }

  function isDefaultLocation() {
    const location = state.settings.location;
    return (
      Math.abs(location.latitude - DEFAULT_LOCATION.latitude) < 0.001 &&
      Math.abs(location.longitude - DEFAULT_LOCATION.longitude) < 0.001
    );
  }

  function syncSettingsControls() {
    if (!els.settingsRoot) return;
    const settings = state.settings;

    $$(".segmented[data-setting]", els.settingsRoot).forEach((group) => {
      const setting = group.dataset.setting;
      let currentValue = "";
      if (setting === "theme") currentValue = settings.theme;
      else if (setting === "uiScale") currentValue = settings.uiScale;
      else if (setting === "cornerStyle") currentValue = settings.cornerStyle;
      else if (setting === "clockFormat") currentValue = settings.clockFormat;
      else if (setting === "clockWeight") currentValue = settings.clockWeight;
      else if (setting === "dateOrder") currentValue = settings.dateOrder;
      else if (setting === "startView") currentValue = settings.startView;
      else if (setting === "refreshMinutes") currentValue = settings.refreshMinutes;
      else if (setting === "homeClockSize") currentValue = settings.homeClockSize;
      else if (setting === "weatherIconSize") currentValue = settings.weatherIconSize;
      else if (setting === "tempUnit") currentValue = settings.tempUnit;
      else if (setting === "windUnit") currentValue = settings.windUnit;
      else if (setting === "weekStart") currentValue = settings.weekStartsMonday ? "monday" : "sunday";
      $$(".segment", group).forEach((button) => {
        button.setAttribute("aria-checked", button.dataset.value === currentValue ? "true" : "false");
      });
    });

    syncAccentControls();
    syncZoomControls();

    const checks = [
      [els.showSecondsSwitch, settings.showSeconds],
      [els.showWorldClocksSwitch, settings.showWorldClocks],
      [els.showWeatherMetaSwitch, settings.showWeatherMeta],
      [els.showWeatherStatusSwitch, settings.showWeatherStatus],
      [els.alwaysOnTopSwitch, settings.alwaysOnTop],
    ];
    checks.forEach(([element, value]) => {
      if (element) element.setAttribute("aria-checked", value ? "true" : "false");
    });

    const location = settings.location;
    els.locationCurrentLabel.textContent = location.label;
    els.locationLabel.textContent = location.label;
    const detail = [location.admin1, location.country].filter(Boolean).join(", ");
    els.locationCurrentSub.textContent = isDefaultLocation()
      ? "Default location" + (detail ? " · " + detail : "")
      : detail || "Custom location";
    els.locationReset.hidden = isDefaultLocation();
    els.aboutVersion.textContent = `Version ${state.appVersion}`;
  }

  function syncAccentControls() {
    const hex = normalizeHexColor(state.settings.accent) || DEFAULT_SETTINGS.accent;
    if (els.accentPicker && els.accentPicker.value.toUpperCase() !== hex) {
      els.accentPicker.value = hex.toLowerCase();
    }
    if (els.accentHex && (document.activeElement !== els.accentHex || normalizeHexColor(els.accentHex.value) === hex)) {
      els.accentHex.value = hex;
    }
  }

  function syncZoomControls() {
    const index = ZOOM_LEVELS.indexOf(Number(state.settings.zoom));
    els.zoomValue.textContent = `${state.settings.zoom}%`;
    els.zoomOut.disabled = index <= 0;
    els.zoomIn.disabled = index < 0 || index >= ZOOM_LEVELS.length - 1;
  }

  function filterSettings() {
    if (!els.settingsRoot) return;
    const query = els.settingsSearch ? els.settingsSearch.value.trim().toLowerCase() : "";
    let anyVisible = false;
    els.settingsGroups.forEach((group) => {
      const activeTab = group.dataset.settingsGroup === state.settingsTab;
      let groupHasMatch = false;
      $$("[data-row]", group).forEach((row) => {
        if (!query) {
          row.hidden = !activeTab;
          if (activeTab) groupHasMatch = true;
          return;
        }
        const haystack = `${row.textContent} ${row.dataset.keywords || ""}`.toLowerCase();
        const match = haystack.includes(query);
        row.hidden = !match;
        if (match) groupHasMatch = true;
      });
      group.hidden = !groupHasMatch;
      if (groupHasMatch) anyVisible = true;
    });
    if (els.settingsEmpty) els.settingsEmpty.hidden = anyVisible;
  }

  function activateSettingsTab(tab, options) {
    if (!els.settingsTabs || !els.settingsTabs.length) return;
    if (!els.settingsTabs.some((button) => button.dataset.settingsTab === tab)) return;
    const clearSearch = !options || options.clearSearch !== false;
    state.settingsTab = tab;
    els.settingsTabs.forEach((button) => {
      const active = button.dataset.settingsTab === tab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
      button.tabIndex = active ? 0 : -1;
    });
    if (clearSearch && els.settingsSearch && els.settingsSearch.value) {
      els.settingsSearch.value = "";
    }
    filterSettings();
  }

  function handleSegmentChoice(group, button) {
    const setting = group.dataset.setting;
    const value = button.dataset.value;
    const settings = state.settings;

    if (setting === "theme") {
      settings.theme = value;
      applyTheme();
    } else if (setting === "uiScale") {
      settings.uiScale = value;
      applyDisplaySettings();
    } else if (setting === "cornerStyle") {
      settings.cornerStyle = value;
      applyDisplaySettings();
    } else if (setting === "homeClockSize") {
      settings.homeClockSize = value;
      applyDisplaySettings();
    } else if (setting === "weatherIconSize") {
      settings.weatherIconSize = value;
      applyDisplaySettings();
    } else if (setting === "clockFormat") {
      settings.clockFormat = value;
      updateClocks();
      renderAgenda();
    } else if (setting === "clockWeight") {
      settings.clockWeight = value;
      applyDisplaySettings();
    } else if (setting === "dateOrder") {
      settings.dateOrder = value;
      updateClocks();
      renderAgenda();
    } else if (setting === "startView") {
      settings.startView = value;
    } else if (setting === "refreshMinutes") {
      settings.refreshMinutes = value;
    } else if (setting === "tempUnit") {
      settings.tempUnit = value;
      renderWeather();
    } else if (setting === "windUnit") {
      settings.windUnit = value;
      renderWeather();
    } else if (setting === "weekStart") {
      settings.weekStartsMonday = value === "monday";
      renderCalendar();
    }

    syncSettingsControls();
    persistSettings();
  }

  async function updateAlwaysOnTop(enabled) {
    const previous = state.settings.alwaysOnTop;
    state.settings.alwaysOnTop = enabled;
    syncSettingsControls();
    persistSettings();
    if (!IS_TAURI) return;
    try {
      await invoke("window_set_always_on_top", { enabled });
    } catch (error) {
      state.settings.alwaysOnTop = previous;
      syncSettingsControls();
      persistSettings();
      showToast(errorText(error), "error");
    }
  }

  /* --------------------------- Accent & zoom ---------------------------- */

  function setAccentHex(hex, options) {
    const clean = normalizeHexColor(hex);
    if (!clean) return false;
    const settings = options || {};
    if (state.settings.accent === clean) {
      syncAccentControls();
      return true;
    }
    state.settings.accent = clean;
    applyAccentColor();
    syncAccentControls();
    persistSettings();
    return true;
  }

  function updateZoomButtons() {
    syncZoomControls();
  }

  async function applyZoom(announce) {
    const percent = Number(state.settings.zoom) || 100;
    const scale = Math.max(0.5, Math.min(3, percent / 100));
    if (IS_TAURI) {
      try {
        await invoke("window_set_zoom", { scale });
      } catch (error) {
        if (announce) showToast(errorText(error), "error");
      }
    } else {
      // Browser preview: CSS zoom is enough to exercise the layout changes.
      document.documentElement.style.zoom = String(scale);
    }
    updateZoomButtons();
    if (announce) showToast(`Zoom ${percent}%`, "info", 1600);
  }

  function setZoomPercent(percent, announce) {
    const next = String(percent);
    if (!ZOOM_LEVELS.includes(Number(next))) return;
    const changed = state.settings.zoom !== next;
    state.settings.zoom = next;
    applyZoom(announce !== false);
    if (changed) persistSettings();
  }

  function zoomStep(direction) {
    const current = ZOOM_LEVELS.indexOf(Number(state.settings.zoom));
    const index = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, (current < 0 ? 1 : current) + direction));
    setZoomPercent(ZOOM_LEVELS[index], true);
  }

  function resetZoom() {
    setZoomPercent(100, true);
  }

  async function openExternalUrl(url) {
    if (IS_TAURI) {
      try {
        await invoke("open_external_url", { url });
      } catch (error) {
        showToast(errorText(error), "error");
      }
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  /* ----------------------------- Weather logic -------------------------- */

  function roundTempNumber(celsius) {
    const value = state.settings.tempUnit === "f" ? (celsius * 9) / 5 + 32 : celsius;
    const rounded = Math.round(Number(value));
    return Object.is(rounded, -0) ? 0 : rounded;
  }

  function tempValue(celsius) {
    return String(roundTempNumber(celsius));
  }

  function tempUnitSymbol() {
    return state.settings.tempUnit === "f" ? "F" : "C";
  }

  function tempDisplay(celsius) {
    return `${tempValue(celsius)}°${tempUnitSymbol()}`;
  }

  function windSpeedValue(kmh) {
    const value = state.settings.windUnit === "mph" ? kmh * 0.621371 : kmh;
    return Math.round(Number(value));
  }

  function windUnitLabel() {
    return state.settings.windUnit === "mph" ? "mph" : "km/h";
  }

  function windDirectionLabel(degrees) {
    const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    const index = Math.round((((Number(degrees) % 360) + 360) % 360) / 45) % 8;
    return directions[index];
  }

  function conditionLabel(code) {
    return WMO_LABELS[Number(code)] || "Mixed conditions";
  }

  function iconForWeather(code, isDay) {
    const value = Number(code);
    const daytime = isDay !== false;
    if (value === 0) return daytime ? "clearDay" : "clearNight";
    if (value === 1 || value === 2) return daytime ? "partlyCloudyDay" : "partlyCloudyNight";
    if (value === 3) return "overcast";
    if (value === 45 || value === 48) return daytime ? "fog" : "fogNight";
    if (value === 51 || value === 53 || value === 55) return "drizzle";
    if (value === 56 || value === 57 || value === 66 || value === 67) return "sleet";
    if (value === 61 || value === 63) return "rain";
    if (value === 65) return "rainHeavy";
    if (value === 71 || value === 73 || value === 75 || value === 77) return "snow";
    if (value === 80 || value === 81) return "rain";
    if (value === 82) return "rainHeavy";
    if (value === 85 || value === 86) return "snow";
    if (value === 95) return "thunder";
    if (value === 96 || value === 99) return "hail";
    return "cloud";
  }

  function cacheKeyFor(location) {
    return `${Number(location.latitude).toFixed(3)},${Number(location.longitude).toFixed(3)}`;
  }

  function readWeatherCache(cacheKey) {
    const cache = browserRead(STORAGE_KEYS.weather, null);
    if (!cache || typeof cache !== "object") return null;
    const entry = cache[cacheKey];
    if (!entry || !entry.bundle || !entry.bundle.current || !Array.isArray(entry.bundle.daily)) return null;
    return entry;
  }

  function writeWeatherCache(cacheKey, bundle) {
    const cache = browserRead(STORAGE_KEYS.weather, {}) || {};
    cache[cacheKey] = { savedAt: Math.floor(Date.now() / 1000), bundle };
    const keys = Object.keys(cache).sort((a, b) => (cache[b].savedAt || 0) - (cache[a].savedAt || 0));
    keys.slice(5).forEach((key) => {
      delete cache[key];
    });
    browserWrite(STORAGE_KEYS.weather, cache);
  }

  function formatFetchedTime(unixSeconds) {
    const date = new Date(Number(unixSeconds) * 1000);
    if (Number.isNaN(date.getTime())) return "just now";
    const parts = zonedParts(date, LOCAL_ZONE);
    const clock = formatClock(parts, { hour12: state.settings.clockFormat === "12", seconds: false, separator: ":" });
    return clock.period ? `${clock.text} ${clock.period}` : clock.text;
  }

  async function loadWeather() {
    const requestId = (state.weatherRequestId += 1);
    state.lastWeatherAttemptAt = Date.now();
    const location = state.settings.location;
    const cacheKey = cacheKeyFor(location);
    const previous = state.weather;
    const samePlace = Boolean(previous && previous.cacheKey === cacheKey);
    const existing = samePlace ? previous.bundle : null;
    if (!samePlace) state.selectedWeatherDay = 0;
    const cached = readWeatherCache(cacheKey);
    const baseBundle = existing || (cached ? cached.bundle : null);

    state.weather = {
      bundle: baseBundle,
      loading: true,
      error: null,
      stale: !existing && Boolean(baseBundle),
      source: existing ? previous.source : baseBundle ? "cache" : null,
      cacheKey,
    };
    renderWeather();

    if (DEMO_MODE) {
      await delay(260);
      if (requestId !== state.weatherRequestId) return;
      state.weather = {
        bundle: buildDemoWeather(),
        loading: false,
        error: null,
        stale: false,
        source: "demo",
        cacheKey,
      };
      renderWeather();
      return;
    }

    try {
      const bundle = await invoke("fetch_weather", {
        latitude: location.latitude,
        longitude: location.longitude,
      });
      if (requestId !== state.weatherRequestId) return;
      state.weather = {
        bundle,
        loading: false,
        error: null,
        stale: false,
        source: "live",
        cacheKey,
      };
      writeWeatherCache(cacheKey, bundle);
    } catch (error) {
      if (requestId !== state.weatherRequestId) return;
      const fallbackCache = readWeatherCache(cacheKey);
      const fallback = existing || (fallbackCache ? fallbackCache.bundle : null);
      state.weather = {
        bundle: fallback,
        loading: false,
        error: errorText(error),
        stale: Boolean(fallback),
        source: fallback ? "cache" : null,
        cacheKey,
      };
    }
    renderWeather();
  }

  function renderWeather() {
    const weather = state.weather;
    if (!weather || (!weather.bundle && weather.loading)) {
      renderForecastSkeleton();
      clearWeatherDetail();
      setWeatherStatus(weather && weather.loading ? "Fetching forecast…" : "Starting up…", Boolean(weather && weather.loading));
      return;
    }

    if (!weather.bundle) {
      renderWeatherError(weather.error || "The forecast could not be loaded right now.");
      clearWeatherDetail();
      setWeatherStatus("Weather unavailable", false, weather.error || "");
      return;
    }

    renderForecast(weather.bundle);
    renderWeatherDetail(weather.bundle);

    if (weather.loading) {
      setWeatherStatus(weather.source === "cache" ? "Updating saved forecast…" : "Updating forecast…", true);
    } else if (weather.error) {
      setWeatherStatus(`Offline · last reading at ${formatFetchedTime(weather.bundle.fetchedAt)}`, false, weather.error);
    } else if (weather.source === "demo") {
      setWeatherStatus("Preview data · not a live forecast", false, "Remove ?demo=1 from the address for live weather.");
    } else {
      setWeatherStatus(`Updated ${formatFetchedTime(weather.bundle.fetchedAt)} · Open-Meteo`, false, "Weather data by Open-Meteo");
    }
  }

  function setWeatherStatus(text, spinning, tooltip) {
    if (!els.weatherStatus) return;
    els.weatherStatus.textContent = text;
    els.weatherStatus.title = tooltip || "";
    els.weatherRefresh.classList.toggle("is-spinning", Boolean(spinning));
    els.weatherRefresh.disabled = Boolean(spinning);
    els.weatherRefresh.setAttribute("aria-busy", spinning ? "true" : "false");
  }

  function renderForecastSkeleton() {
    els.forecast.className = "forecast forecast--loading";
    els.forecast.removeAttribute("role");
    els.forecast.style.gridTemplateColumns = "";
    let markup = "";
    for (let index = 0; index < FORECAST_DAYS; index += 1) {
      markup += '<div class="forecast-skeleton" aria-hidden="true"><span class="sk sk-circle"></span><span class="sk sk-line sk-line--temps"></span><span class="sk sk-line sk-line--label"></span></div>';
    }
    els.forecast.innerHTML = markup;
  }

  function selectedWeatherIndex(bundle) {
    const daily = bundle && bundle.daily ? bundle.daily : [];
    const maxIndex = Math.max(0, daily.length - 1);
    return Math.max(0, Math.min(Number(state.selectedWeatherDay) || 0, maxIndex));
  }

  function clearWeatherDetail() {
    if (els.weatherDetailHeading) {
      els.weatherDetailHeading.hidden = true;
      els.weatherDetailHeading.innerHTML = "";
    }
    if (els.weatherMeta) els.weatherMeta.innerHTML = "";
  }

  function renderForecast(bundle) {
    const current = bundle.current;
    const daily = bundle.daily || [];
    const selectedIndex = selectedWeatherIndex(bundle);
    const items = [];

    daily.forEach((day, index) => {
      if (index === 0) {
        items.push({
          isCurrent: true,
          icon: iconForWeather(current.weatherCode, current.isDay),
          high: tempValue(current.temperature),
          low: null,
          label: "now",
          aria: `Now: ${conditionLabel(current.weatherCode)}, ${tempDisplay(current.temperature)}`,
        });
      } else {
        items.push({
          isCurrent: false,
          icon: iconForWeather(day.weatherCode, true),
          high: tempValue(day.tempMax),
          low: tempValue(day.tempMin),
          label: weekdayNameFromISO(day.date).toLowerCase(),
          aria: `${weekdayNameFromISO(day.date)}: ${conditionLabel(day.weatherCode)}, high ${tempDisplay(day.tempMax)}, low ${tempDisplay(day.tempMin)}`,
        });
      }
    });

    els.forecast.className = "forecast";
    els.forecast.setAttribute("role", "list");
    els.forecast.style.gridTemplateColumns = `repeat(${Math.max(items.length, 1)}, minmax(0, 1fr))`;
    els.forecast.innerHTML = items.map((item, index) => {
      const selected = index === selectedIndex;
      return `
      <button class="forecast-day${item.isCurrent ? " is-current" : ""}${selected ? " is-selected" : ""}" type="button" role="listitem" data-day-index="${index}" aria-pressed="${selected ? "true" : "false"}" aria-label="${escapeHtml(item.aria)}. Show details under the location." title="Show details">
        <span class="forecast-icon">${weatherIconMarkup(item.icon)}</span>
        <span class="forecast-temps">
          <span class="forecast-high">${escapeHtml(item.high)}</span>
          ${item.low != null ? `<span class="forecast-low">${escapeHtml(item.low)}</span>` : ""}
        </span>
        <span class="forecast-label">${escapeHtml(item.label)}</span>
      </button>
    `;
    }).join("");
  }

  function metaItem(icon, label, value) {
    const text = label ? `${escapeHtml(label)} <strong>${escapeHtml(value)}</strong>` : `<strong>${escapeHtml(value)}</strong>`;
    return `<span class="meta-item">${uiIcon(icon)}<span>${text}</span></span>`;
  }

  /// The weather details always live under the location. Selecting "now" shows
  /// live conditions; selecting another day shows that day's summary and stats.
  function renderWeatherDetail(bundle) {
    const current = bundle.current;
    const daily = bundle.daily || [];
    const index = selectedWeatherIndex(bundle);
    state.selectedWeatherDay = index;
    const day = daily[index] || daily[0];
    const heading = els.weatherDetailHeading;
    let items = [];

    if (index === 0) {
      heading.hidden = true;
      heading.innerHTML = "";
      items = [
        metaItem("thermometer", "Feels like", `${tempValue(current.apparentTemperature)}°`),
        metaItem("droplets", "Humidity", `${Math.round(Number(current.humidity))}%`),
        metaItem("wind", "Wind", `${windSpeedValue(current.windSpeed)} ${windUnitLabel()} ${windDirectionLabel(current.windDirection)}`),
      ];
      if (day && day.precipitationProbability != null) {
        items.push(metaItem("cloud-rain", "Rain", `${Math.round(Number(day.precipitationProbability))}%`));
      }
    } else if (day) {
      const hour12 = state.settings.clockFormat === "12";
      heading.hidden = false;
      heading.innerHTML = `<strong>${escapeHtml(weekdayNameFromISO(day.date))}</strong><span aria-hidden="true">·</span><span>${escapeHtml(conditionLabel(day.weatherCode))}</span>`;
      items = [
        metaItem("arrow-up", "High", tempDisplay(day.tempMax)),
        metaItem("arrow-down", "Low", tempDisplay(day.tempMin)),
      ];
      if (day.precipitationProbability != null) {
        items.push(metaItem("cloud-rain", "Rain", `${Math.round(Number(day.precipitationProbability))}%`));
      }
      if (day.uvIndex != null) {
        items.push(metaItem("sun", "UV", Number(day.uvIndex).toFixed(1)));
      }
      items.push(metaItem("sunrise", "Sunrise", formatIsoLocalTime(day.sunrise, hour12)));
      items.push(metaItem("sunset", "Sunset", formatIsoLocalTime(day.sunset, hour12)));
    }
    els.weatherMeta.innerHTML = items.join("");
  }

  function selectWeatherDay(index) {
    const bundle = state.weather && state.weather.bundle;
    if (!bundle) return;
    const daily = bundle.daily || [];
    state.selectedWeatherDay = Math.max(0, Math.min(Number(index) || 0, Math.max(0, daily.length - 1)));
    $$(".forecast-day", els.forecast).forEach((button) => {
      const selected = Number(button.dataset.dayIndex) === state.selectedWeatherDay;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", selected ? "true" : "false");
    });
    renderWeatherDetail(bundle);
  }

  function renderWeatherError(message) {
    els.forecast.className = "forecast forecast--message";
    els.forecast.removeAttribute("role");
    els.forecast.style.gridTemplateColumns = "";
    els.forecast.innerHTML = `
      <div class="weather-message" role="alert">
        <span class="weather-message__icon">${uiIcon("cloud-off")}</span>
        <p class="weather-message__title">Weather unavailable</p>
        <p class="weather-message__text">${escapeHtml(message)}</p>
        <button class="btn btn--ghost btn--small" type="button" data-action="retry-weather">
          ${uiIcon("refresh-cw")}
          <span>Try again</span>
        </button>
      </div>
    `;
  }

  /* ----------------------------- World clocks --------------------------- */

  function ensureWorldClocks() {
    if (state.worldClocksBuilt) return;
    buildWorldClocks();
    state.worldClocksBuilt = true;
  }

  function buildWorldClocks() {
    els.worldClocks.innerHTML = WORLD_CLOCKS.map((clock, index) => `
      <article class="world-card" data-world-index="${index}">
        <div class="world-top">
          <span class="world-city">${escapeHtml(clock.city)}</span>
          <span class="world-country" title="${escapeHtml(clock.country)}">${escapeHtml(clock.code)}</span>
        </div>
        <div class="world-time" data-world-time>--:--</div>
        <div class="world-date" data-world-date></div>
      </article>
    `).join("");
  }

  function buildClockFace() {
    let markup = "";
    for (let minute = 0; minute < 60; minute += 1) {
      if (minute % 5 === 0) continue;
      markup += `<line x1="120" y1="15" x2="120" y2="19" class="tick-minute" transform="rotate(${minute * 6} 120 120)"></line>`;
    }
    for (let hour = 0; hour < 12; hour += 1) {
      markup += `<line x1="120" y1="14" x2="120" y2="24" class="tick-hour" transform="rotate(${hour * 30} 120 120)"></line>`;
    }
    els.analogTicks.innerHTML = markup;
  }

  function updateWorldClocks(now, localParts, hour12, showSeconds) {
    const localDayNumber = Date.UTC(localParts.year, localParts.month - 1, localParts.day);
    $$("[data-world-index]", els.worldClocks).forEach((card) => {
      const index = Number(card.dataset.worldIndex);
      const clock = WORLD_CLOCKS[index];
      if (!clock) return;
      const parts = zonedParts(now, clock.zone);
      const formatted = formatClock(parts, { hour12, seconds: showSeconds, separator: ":" });
      const timeElement = $("[data-world-time]", card);
      const dateElement = $("[data-world-date]", card);
      timeElement.innerHTML = `${escapeHtml(formatted.text)}${formatted.period ? `<span class="period">${formatted.period}</span>` : ""}`;

      const zoneDayNumber = Date.UTC(parts.year, parts.month - 1, parts.day);
      const difference = Math.round((zoneDayNumber - localDayNumber) / 86400000);
      let dayWord;
      if (difference === 0) dayWord = "Today";
      else if (difference === 1) dayWord = "Tomorrow";
      else if (difference === -1) dayWord = "Yesterday";
      else {
        const weekday = WEEKDAYS_SHORT_SUNDAY[new Date(zoneDayNumber).getUTCDay()];
        dayWord = weekday;
      }
      dateElement.textContent = `${dayWord} · ${MONTHS_SHORT[parts.month - 1]} ${parts.day}`;
    });
  }

  /* ------------------------------ Clock tick ---------------------------- */

  /// Only the visible screen's clocks are touched on each tick. When Calendar,
  /// Settings or onboarding are showing, the tick does no DOM work at all.
  function updateClocks(now) {
    if (state.onboarding || document.hidden) return;
    const date = now instanceof Date ? now : new Date();
    const settings = state.settings;
    const hour12 = settings.clockFormat === "12";
    const parts = zonedParts(date, LOCAL_ZONE);
    const dateKey = partsDateKey(parts);

    if (dateKey !== state.currentDay) {
      state.currentDay = dateKey;
      if (state.selectedDate === addDaysISO(dateKey, -1)) {
        state.selectedDate = dateKey;
        state.calendarMonth = new Date(parts.year, parts.month - 1, 1);
      }
      renderCalendar();
      renderAgenda();
    }

    const showWeather = state.view === "weather";
    const showClock = state.view === "clock";
    if (!showWeather && !showClock) return;

    const dateRenderKey = `${dateKey}|${settings.dateOrder}`;
    const weekdayIndex = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();

    if (showWeather) {
      const mainTime = formatClock(parts, { hour12, seconds: settings.showSeconds, separator: " " });
      els.mainClockDigits.textContent = mainTime.text;
      els.mainClockPeriod.textContent = mainTime.period;
      els.mainClockPeriod.hidden = !mainTime.period;
      els.mainClock.setAttribute("aria-label", `Local time ${mainTime.hour}:${mainTime.minute}${mainTime.period ? " " + mainTime.period : ""}`);
      if (dateRenderKey !== state.lastMainDateKey) {
        state.lastMainDateKey = dateRenderKey;
        els.mainDateLine.textContent = `${WEEKDAYS_LONG[weekdayIndex]}, ${formatDayMonth(parts.day, parts.month - 1)}`;
        els.mainYear.textContent = String(parts.year);
      }
    }

    if (showClock) {
      // Spaced groups (05 30 00), matching the concept.
      const heroTime = formatClock(parts, { hour12, seconds: settings.showSeconds, separator: " " });
      els.clockHeroTime.innerHTML = `${escapeHtml(heroTime.text)}${heroTime.period ? `<span class="period">${heroTime.period}</span>` : ""}`;
      if (dateRenderKey !== state.lastHeroDateKey) {
        state.lastHeroDateKey = dateRenderKey;
        els.clockHeroDate.textContent = `${WEEKDAYS_LONG[weekdayIndex]}, ${formatDayMonth(parts.day, parts.month - 1)} ${parts.year}`;
      }
      const zoneKey = `${LOCAL_ZONE}|${dateKey}`;
      if (zoneKey !== state.lastZoneKey) {
        state.lastZoneKey = zoneKey;
        els.clockHeroZone.innerHTML = `${uiIcon("globe")}<span>${escapeHtml(LOCAL_ZONE)}</span><span aria-hidden="true">·</span><span>${escapeHtml(offsetLabel(date, LOCAL_ZONE))}</span>`;
      }

      const hourAngle = ((parts.hour % 12) + parts.minute / 60 + parts.second / 3600) * 30;
      const minuteAngle = (parts.minute + parts.second / 60) * 6;
      const secondAngle = parts.second * 6;
      els.analogHour.setAttribute("transform", `rotate(${hourAngle.toFixed(2)} 120 120)`);
      els.analogMinute.setAttribute("transform", `rotate(${minuteAngle.toFixed(2)} 120 120)`);
      els.analogSecond.setAttribute("transform", `rotate(${secondAngle.toFixed(2)} 120 120)`);

      if (state.worldClocksBuilt && settings.showWorldClocks) {
        updateWorldClocks(date, parts, hour12, settings.showSeconds);
      }
    }
  }

  /* ------------------------------ Focus timer --------------------------- */

  const focusTimer = {
    durationSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    running: false,
    endAt: 0,
    intervalId: 0,
    editing: false,
  };

  function focusRemaining() {
    if (!focusTimer.running) return focusTimer.remainingSeconds;
    return Math.max(0, (focusTimer.endAt - Date.now()) / 1000);
  }

  function formatFocusDuration(totalSeconds) {
    const shown = Math.max(0, Math.ceil(totalSeconds));
    const hours = Math.floor(shown / 3600);
    const minutes = Math.floor((shown % 3600) / 60);
    const seconds = shown % 60;
    return focusTimer.durationSeconds >= 3600
      ? `${hours}:${pad2(minutes)}:${pad2(seconds)}`
      : `${pad2(minutes)}:${pad2(seconds)}`;
  }

  function formatFocusInputValue(totalSeconds) {
    const shown = Math.max(1, Math.round(totalSeconds));
    const hours = Math.floor(shown / 3600);
    const minutes = Math.floor((shown % 3600) / 60);
    const seconds = shown % 60;
    return hours > 0 ? `${hours}:${pad2(minutes)}:${pad2(seconds)}` : `${pad2(minutes)}:${pad2(seconds)}`;
  }

  /// Accepts `45` (minutes), `45:30` (minutes:seconds) or `1:30:00` (h:m:s).
  function parseFocusDurationInput(raw) {
    const text = String(raw == null ? "" : raw).trim().replace(/\s+/g, "");
    if (!/^\d{1,2}(:\d{1,2}){0,2}$/.test(text) && !/^\d+$/.test(text)) return null;
    const parts = text.split(":").map(Number);
    let hours = 0;
    let minutes = 0;
    let seconds = 0;
    if (parts.length === 1) {
      minutes = parts[0];
    } else if (parts.length === 2) {
      [minutes, seconds] = parts;
      if (seconds > 59) return null;
    } else if (parts.length === 3) {
      [hours, minutes, seconds] = parts;
      if (hours > 24 || minutes > 59 || seconds > 59) return null;
    } else {
      return null;
    }
    const total = hours * 3600 + minutes * 60 + seconds;
    return total >= 1 && total <= 24 * 3600 ? total : null;
  }

  function resizeFocusInput() {
    const length = els.focusTimeInput.value.length;
    els.focusTimeInput.style.width = `${length >= 7 ? 7.4 : length >= 5 ? 6 : 4.8}ch`;
  }

  function updateFocusUI() {
    const remaining = Math.max(0, focusRemaining());
    const total = Math.max(1, focusTimer.durationSeconds);
    const display = formatFocusDuration(remaining);
    els.focusTimeDisplay.textContent = display;
    els.focusTimeDisplay.setAttribute("aria-label", `Focus timer ${display}. Click to type a custom length.`);
    els.focusProgress.style.width = `${Math.min(100, Math.max(0, ((total - remaining) / total) * 100))}%`;

    const running = focusTimer.running;
    const midSession = !running && remaining > 0.01 && remaining < total - 0.01;
    els.focusProgress.parentElement.classList.toggle("is-idle", !running && !midSession);
    els.focusToggleLabel.textContent = running ? "Pause" : midSession ? "Resume" : "Start";
    els.focusToggle.setAttribute("aria-label", running ? "Pause focus timer" : midSession ? "Resume focus timer" : "Start focus timer");
    const iconName = running ? "pause" : "play";
    if (els.focusToggleIcon.dataset.state !== iconName) {
      setIcon(els.focusToggleIcon, iconName);
      els.focusToggleIcon.dataset.state = iconName;
    }

  }

  function closeFocusEditor() {
    if (!focusTimer.editing) return;
    focusTimer.editing = false;
    els.focusTimeInput.hidden = true;
    els.focusTimeDisplay.hidden = false;
  }

  function beginFocusEdit() {
    if (focusTimer.editing) return;
    if (focusTimer.running) {
      focusTimer.remainingSeconds = Math.max(0, (focusTimer.endAt - Date.now()) / 1000);
      focusTimer.running = false;
      stopFocusInterval();
    }
    focusTimer.editing = true;
    els.focusTimeDisplay.hidden = true;
    els.focusTimeInput.hidden = false;
    const startValue = focusTimer.remainingSeconds >= 1 ? focusTimer.remainingSeconds : focusTimer.durationSeconds;
    els.focusTimeInput.value = formatFocusInputValue(startValue);
    resizeFocusInput();
    updateFocusUI();
    els.focusTimeInput.focus({ preventScroll: true });
    els.focusTimeInput.select();
  }

  function finishFocusEdit(options) {
    if (!focusTimer.editing) return;
    const settings = options || {};
    if (settings.cancel) {
      closeFocusEditor();
      updateFocusUI();
      if (settings.refocus) els.focusTimeDisplay.focus({ preventScroll: true });
      return;
    }
    const seconds = parseFocusDurationInput(els.focusTimeInput.value);
    if (seconds == null) {
      if (settings.silentInvalid) {
        closeFocusEditor();
        updateFocusUI();
        return;
      }
      showToast("Enter a length like 45:00, 1:30:00 or 45.", "error", 3600);
      els.focusTimeInput.focus({ preventScroll: true });
      els.focusTimeInput.select();
      return;
    }
    closeFocusEditor();
    focusTimer.running = false;
    stopFocusInterval();
    focusTimer.durationSeconds = seconds;
    focusTimer.remainingSeconds = seconds;
    updateFocusUI();
    if (settings.refocus) els.focusTimeDisplay.focus({ preventScroll: true });
  }

  function stopFocusInterval() {
    if (focusTimer.intervalId) {
      window.clearInterval(focusTimer.intervalId);
      focusTimer.intervalId = 0;
    }
  }

  function finishFocus() {
    focusTimer.running = false;
    focusTimer.remainingSeconds = 0;
    stopFocusInterval();
    updateFocusUI();
    playChime();
    showToast("Focus session complete. Take a breath.", "success", 5200);
  }

  function startFocusInterval() {
    stopFocusInterval();
    focusTimer.intervalId = window.setInterval(() => {
      if (!focusTimer.running) return;
      const remaining = (focusTimer.endAt - Date.now()) / 1000;
      if (remaining <= 0) {
        finishFocus();
      } else {
        focusTimer.remainingSeconds = remaining;
        updateFocusUI();
      }
    }, 200);
  }

  function toggleFocusTimer() {
    if (focusTimer.running) {
      focusTimer.remainingSeconds = Math.max(0, (focusTimer.endAt - Date.now()) / 1000);
      focusTimer.running = false;
      stopFocusInterval();
      updateFocusUI();
      return;
    }

    if (focusTimer.remainingSeconds <= 0.05) {
      focusTimer.remainingSeconds = focusTimer.durationSeconds;
    }
    focusTimer.running = true;
    focusTimer.endAt = Date.now() + focusTimer.remainingSeconds * 1000;
    startFocusInterval();
    updateFocusUI();
  }

  function resetFocusTimer() {
    closeFocusEditor();
    focusTimer.running = false;
    stopFocusInterval();
    focusTimer.remainingSeconds = focusTimer.durationSeconds;
    updateFocusUI();
  }

  function playChime() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const start = context.currentTime + 0.03;
      [523.25, 659.25, 783.99].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const at = start + index * 0.17;
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.11, at + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.65);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(at);
        oscillator.stop(at + 0.7);
      });
      window.setTimeout(() => {
        context.close().catch(() => {});
      }, 1800);
    } catch (_error) {
      /* Audio is a nice-to-have; never let it break the timer. */
    }
  }

  /* ------------------------------- Calendar ----------------------------- */

  function eventsByDateMap() {
    const map = new Map();
    state.events.forEach((event) => {
      if (!map.has(event.date)) map.set(event.date, []);
      map.get(event.date).push(event);
    });
    return map;
  }

  function relativeDayWord(iso) {
    const today = todayISO();
    if (iso === today) return "Today";
    if (iso === addDaysISO(today, 1)) return "Tomorrow";
    if (iso === addDaysISO(today, -1)) return "Yesterday";
    return "Selected day";
  }

  function renderCalendar() {
    if (!els.calendarGrid) return;
    const monthDate = state.calendarMonth;
    const year = monthDate.getFullYear();
    const monthIndex = monthDate.getMonth();
    const today = todayISO();
    const mondayFirst = state.settings.weekStartsMonday;
    const dayNames = mondayFirst ? WEEKDAYS_SHORT_MONDAY : WEEKDAYS_SHORT_SUNDAY;
    const startOffset = mondayFirst ? (new Date(year, monthIndex, 1).getDay() + 6) % 7 : new Date(year, monthIndex, 1).getDay();
    const byDate = eventsByDateMap();

    els.calendarTitle.textContent = `${MONTHS_LONG[monthIndex]} ${year}`;
    els.calendarGrid.setAttribute("aria-label", `${MONTHS_LONG[monthIndex]} ${year}`);
    els.calendarWeekdays.innerHTML = dayNames.map((name) => `<span class="weekday">${escapeHtml(name)}</span>`).join("");

    let markup = "";
    for (let index = 0; index < 42; index += 1) {
      const dayDate = new Date(year, monthIndex, 1 - startOffset + index);
      const iso = toISODate(dayDate);
      const inMonth = dayDate.getMonth() === monthIndex && dayDate.getFullYear() === year;
      const isToday = iso === today;
      const isSelected = iso === state.selectedDate;
      const dayEvents = byDate.get(iso) || [];
      const dots = dayEvents.slice(0, 3).map(() => '<span class="cal-dot"></span>').join("");
      const weekday = WEEKDAYS_LONG[dayDate.getDay()];
      const classes = ["cal-day"];
      if (!inMonth) classes.push("is-outside");
      if (isToday) classes.push("is-today");
      if (isSelected) classes.push("is-selected");

      const labelParts = [`${weekday}, ${MONTHS_LONG[dayDate.getMonth()]} ${dayDate.getDate()}, ${dayDate.getFullYear()}`];
      if (isToday) labelParts.push("today");
      if (dayEvents.length) labelParts.push(`${dayEvents.length} ${dayEvents.length === 1 ? "event" : "events"}`);
      if (isSelected) labelParts.push("selected");

      markup += `
        <button class="${classes.join(" ")}" type="button" data-date="${iso}" tabindex="${isSelected ? "0" : "-1"}" aria-pressed="${isSelected ? "true" : "false"}"${isToday ? ' aria-current="date"' : ""} aria-label="${escapeHtml(labelParts.join(", "))}">
          <span class="cal-day__num">${dayDate.getDate()}</span>
          <span class="cal-day__dots" aria-hidden="true">${dots}</span>
        </button>
      `;
    }
    els.calendarGrid.innerHTML = markup;
  }

  function renderAgenda() {
    if (!els.eventList) return;
    const iso = state.selectedDate;
    const parts = parseISODate(iso);
    const weekday = weekdayNameFromISO(iso);
    const events = state.events.filter((event) => event.date === iso);
    const hour12 = state.settings.clockFormat === "12";

    els.agendaEyebrow.textContent = relativeDayWord(iso);
    els.agendaDate.textContent = `${weekday}, ${formatDayMonth(parts.day, parts.month - 1)}`;
    els.agendaSub.textContent = "";
    els.agendaSub.hidden = true;

    if (!events.length) {
      els.eventList.innerHTML = "";
      return;
    }

    els.eventList.innerHTML = events.map((event) => `
      <li class="event-item">
        <span class="event-time${event.time ? "" : " is-allday"}"${event.time ? "" : ' title="All day"'}>${event.time ? escapeHtml(formatTimeFromHHMM(event.time, hour12)) : '<span class="sr-only">All day</span>'}</span>
        <span class="event-title">${escapeHtml(event.title)}</span>
        <button class="event-delete" type="button" data-delete-event="${escapeHtml(event.id)}" aria-label="Delete event: ${escapeHtml(event.title)}" title="Delete event">
          ${uiIcon("trash-2")}
        </button>
      </li>
    `).join("");
  }

  function focusSelectedDay() {
    const selected = $(".cal-day.is-selected", els.calendarGrid);
    if (selected) selected.focus({ preventScroll: true });
  }

  function selectDate(iso, options) {
    const settings = options || {};
    const parts = parseISODate(iso);
    state.selectedDate = iso;
    state.calendarMonth = new Date(parts.year, parts.month - 1, 1);
    setEventHint("", "");
    renderCalendar();
    renderAgenda();
    if (settings.focus !== false) focusSelectedDay();
  }

  function navigateMonth(delta, focusGrid) {
    const current = parseISODate(state.selectedDate);
    const targetFirst = new Date(current.year, current.month - 1 + delta, 1);
    const targetDay = Math.min(current.day, daysInMonth(targetFirst.getFullYear(), targetFirst.getMonth()));
    const target = new Date(targetFirst.getFullYear(), targetFirst.getMonth(), targetDay);
    selectDate(toISODate(target), { focus: Boolean(focusGrid) });
  }

  function setEventHint(text, tone) {
    els.eventHint.textContent = text;
    els.eventHint.hidden = !text;
    els.eventHint.classList.toggle("is-error", tone === "error");
    els.eventHint.classList.toggle("is-success", tone === "success");
  }

  async function submitEvent() {
    const title = els.eventTitle.value.trim();
    const timeValue = els.eventTime.value ? els.eventTime.value.slice(0, 5) : null;
    if (!title) {
      setEventHint("Give the event a title first.", "error");
      els.eventTitle.focus();
      return;
    }

    els.eventSubmit.disabled = true;
    els.eventSubmit.textContent = "Adding…";
    try {
      const created = await invoke("add_event", { input: { date: state.selectedDate, time: timeValue, title } });
      if (created && created.id) {
        state.events.push(created);
        sortEventsList(state.events);
      }
      els.eventTitle.value = "";
      els.eventTime.value = "";
      setEventHint("", "");
      renderCalendar();
      renderAgenda();
      els.eventTitle.focus();
    } catch (error) {
      setEventHint(errorText(error), "error");
    } finally {
      els.eventSubmit.disabled = false;
      els.eventSubmit.textContent = "Add event";
    }
  }

  async function deleteEvent(id) {
    try {
      const removed = await invoke("delete_event", { id });
      if (removed !== false) {
        state.events = state.events.filter((event) => event.id !== id);
        renderCalendar();
        renderAgenda();
        showToast("Event deleted.", "info", 2600);
      }
    } catch (error) {
      showToast(errorText(error), "error");
    }
  }

  /* ------------------------ First-run onboarding ------------------------ */

  function setWelcomeMessage(text, tone) {
    els.welcomeMessage.textContent = text;
    els.welcomeMessage.classList.toggle("is-error", tone === "error");
    els.welcomeMessage.classList.toggle("is-success", tone === "success");
  }

  function renderWelcomeResults() {
    if (!state.welcomeResults.length) {
      els.welcomeResults.innerHTML = "";
      return;
    }
    els.welcomeResults.innerHTML = state.welcomeResults.map((place, index) => {
      const meta = [place.admin1 && place.admin1 !== place.name ? place.admin1 : null, place.country].filter(Boolean).join(", ");
      return `
        <li>
          <button class="welcome-result" type="button" data-welcome-index="${index}">
            <span class="welcome-result__name">${escapeHtml(place.label)}</span>
            <span class="welcome-result__meta">${escapeHtml(meta || "Set as my town")}</span>
          </button>
        </li>
      `;
    }).join("");
  }

  async function searchWelcomeTown() {
    const query = els.welcomeSearch.value.trim();
    if (query.length < 2) {
      setWelcomeMessage("Type at least two characters of your town or city.", "error");
      els.welcomeSearch.focus();
      return;
    }
    state.welcomeQuery = query;
    state.welcomeResults = [];
    renderWelcomeResults();
    els.welcomeSearchBtn.disabled = true;
    setWelcomeMessage("Searching…", "");
    try {
      const results = await invoke("search_locations", { query });
      if (state.welcomeQuery !== query) return;
      state.welcomeResults = Array.isArray(results) ? results : [];
      if (state.welcomeResults.length) setWelcomeMessage("", "");
      else setWelcomeMessage("No towns found. Try adding a state or country, like “Springfield, Illinois”.", "error");
      renderWelcomeResults();
    } catch (error) {
      if (state.welcomeQuery !== query) return;
      state.welcomeResults = [];
      renderWelcomeResults();
      setWelcomeMessage(errorText(error), "error");
    } finally {
      if (state.welcomeQuery === query) els.welcomeSearchBtn.disabled = false;
    }
  }

  async function completeOnboarding(place) {
    if (!place) return;
    const clean = sanitizeLocation(place);
    if (!clean.name || !Number.isFinite(clean.latitude) || !Number.isFinite(clean.longitude)) return;
    state.onboarding = false;
    els.app.classList.remove("is-onboarding");
    state.settings.location = clean;
    state.settings.onboarded = true;
    state.selectedWeatherDay = 0;
    els.locationResults.innerHTML = "";
    state.locationResults = [];
    syncSettingsControls();
    await persistSettings();
    setView("weather");
    await loadWeather();
    showToast(`Showing weather for ${clean.label}.`, "success", 3000);
  }

  function openSettings(focusSearch) {
    if (!els.settingsRoot || state.onboarding) return;
    if (focusSearch) state.settingsTab = "location";
    setView("settings");
    if (focusSearch) {
      activateSettingsTab("location");
      window.requestAnimationFrame(() => {
        const group = els.locationSearch.closest(".settings-group");
        if (group) group.scrollIntoView({ block: "nearest" });
        els.locationSearch.focus({ preventScroll: true });
      });
    }
  }

  /* --------------------------------- Toast ------------------------------ */

  function showToast(message, tone, duration) {
    if (!els.toastRegion) return;
    const toast = document.createElement("div");
    const kind = tone || "info";
    toast.className = `toast${kind === "error" ? " is-error" : ""}`;
    toast.setAttribute("role", kind === "error" ? "alert" : "status");
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    els.toastRegion.appendChild(toast);
    while (els.toastRegion.children.length > 3) {
      els.toastRegion.firstElementChild.remove();
    }
    window.setTimeout(() => {
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 260);
    }, typeof duration === "number" ? duration : 3800);
  }

  /* ----------------------------- Location search ------------------------ */

  function setLocationMessage(text, tone) {
    els.locationMessage.textContent = text;
    els.locationMessage.classList.toggle("is-error", tone === "error");
    els.locationMessage.classList.toggle("is-success", tone === "success");
  }

  function isCurrentLocation(place) {
    const location = state.settings.location;
    return Math.abs(place.latitude - location.latitude) < 0.001 && Math.abs(place.longitude - location.longitude) < 0.001;
  }

  function renderLocationResults() {
    const results = state.locationResults;
    if (!results.length) {
      els.locationResults.innerHTML = "";
      return;
    }
    els.locationResults.innerHTML = results.map((place, index) => {
      const current = isCurrentLocation(place);
      const detail = [place.admin1 && place.admin1 !== place.label ? place.admin1 : null, place.country].filter(Boolean).join(", ");
      return `
        <li>
          <button class="location-result${current ? " is-current" : ""}" type="button" data-location-index="${index}">
            <span class="location-result__main">${escapeHtml(place.label)}</span>
            <span class="location-result__sub">${current ? uiIcon("check") : ""}${escapeHtml(detail || "View forecast")}</span>
          </button>
        </li>
      `;
    }).join("");
  }

  async function searchLocations(query) {
    const trimmed = String(query || "").trim();
    if (trimmed.length < 2) {
      state.locationResults = [];
      renderLocationResults();
      setLocationMessage("Type at least two characters to search for a place.", "error");
      els.locationSearch.focus();
      return;
    }

    state.locationQuery = trimmed;
    state.locationSearching = true;
    els.locationSearchBtn.disabled = true;
    state.locationResults = [];
    renderLocationResults();
    setLocationMessage("Searching…", "");

    try {
      const results = await invoke("search_locations", { query: trimmed });
      if (state.locationQuery !== trimmed) return;
      state.locationResults = Array.isArray(results) ? results : [];
      if (state.locationResults.length) {
        setLocationMessage("", "");
      } else {
        setLocationMessage("No places found. Try a city and country, like “Berlin, Germany”.", "error");
      }
      renderLocationResults();
    } catch (error) {
      if (state.locationQuery !== trimmed) return;
      state.locationResults = [];
      renderLocationResults();
      setLocationMessage(errorText(error), "error");
    } finally {
      if (state.locationQuery === trimmed) {
        state.locationSearching = false;
        els.locationSearchBtn.disabled = false;
      }
    }
  }

  async function selectLocation(place) {
    if (!place) return;
    const clean = sanitizeLocation(place);
    if (!Number.isFinite(clean.latitude) || !Number.isFinite(clean.longitude)) return;
    state.settings.location = clean;
    state.locationResults = [];
    els.locationResults.innerHTML = "";
    syncSettingsControls();
    persistSettings();
    await loadWeather();
    setView("weather");
    showToast(`Showing weather for ${clean.label}.`, "success", 3200);
  }

  /* ----------------------------- Window chrome -------------------------- */

  function setMaximizedIcon(maximized) {
    setIcon(els.winMaxIcon, maximized ? "copy" : "square");
    els.winMaxIcon.dataset.hydrated = "1";
    els.winMax.setAttribute("aria-label", maximized ? "Restore window" : "Maximize window");
    els.winMax.title = maximized ? "Restore" : "Maximize";
  }

  async function toggleMaximize() {
    if (!IS_TAURI) {
      showToast("Window controls are available in the Zeit desktop window.", "info", 2800);
      return;
    }
    try {
      const maximized = await invoke("window_toggle_maximize");
      setMaximizedIcon(Boolean(maximized));
    } catch (error) {
      showToast(errorText(error), "error");
    }
  }

  async function syncMaximizedState() {
    if (!IS_TAURI) return;
    try {
      const maximized = await invoke("window_is_maximized");
      setMaximizedIcon(Boolean(maximized));
    } catch (_error) {
      /* Non-critical. */
    }
  }

  /* ------------------------------- Views -------------------------------- */

  function setView(view) {
    if (VIEWS.indexOf(view) < 0) return;
    if (state.onboarding && view !== "welcome") return;
    if (view === "settings") {
      if (state.view !== "settings") state.returnView = state.view;
    } else if (view !== "welcome") {
      state.returnView = view;
    }
    state.view = view;

    els.views.forEach((section) => {
      section.hidden = section.dataset.view !== view;
    });
    els.dockButtons.forEach((button) => {
      const active = button.dataset.viewTarget === view;
      button.classList.toggle("is-active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    if (els.btnSettings) {
      const active = view === "settings";
      els.btnSettings.classList.toggle("is-active", active);
      if (active) els.btnSettings.setAttribute("aria-current", "page");
      else els.btnSettings.removeAttribute("aria-current");
    }

    if (view === "clock") {
      ensureWorldClocks();
      updateClocks();
    }
    if (view === "weather") updateClocks();
    if (view === "welcome") {
      window.requestAnimationFrame(() => els.welcomeSearch.focus({ preventScroll: true }));
    }
    if (view === "calendar") {
      renderCalendar();
      renderAgenda();
    }
    if (view === "settings") {
      state.locationResults = [];
      state.locationQuery = "";
      els.locationResults.innerHTML = "";
      setLocationMessage("", "");
      syncSettingsControls();
      activateSettingsTab(state.settingsTab, { clearSearch: false });
    }
  }

  /* ------------------------------ Event wiring -------------------------- */

  function bindEvents() {
    els.dockButtons.forEach((button) => {
      button.addEventListener("click", () => setView(button.dataset.viewTarget));
    });
    els.btnSettings.addEventListener("click", () => openSettings(false));

    // First-run setup
    els.welcomeForm.addEventListener("submit", (event) => {
      event.preventDefault();
      searchWelcomeTown();
    });
    els.welcomeResults.addEventListener("click", (event) => {
      const button = event.target.closest("[data-welcome-index]");
      if (!button) return;
      const place = state.welcomeResults[Number(button.dataset.welcomeIndex)];
      if (place) completeOnboarding(place);
    });
    els.welcomeSearch.addEventListener("input", () => {
      if (els.welcomeMessage.classList.contains("is-error") && els.welcomeSearch.value.trim().length < 2) {
        setWelcomeMessage("", "");
      }
    });

    // Window chrome
    els.winMin.addEventListener("click", () => {
      if (!IS_TAURI) {
        showToast("Window controls are available in the Zeit desktop window.", "info", 2800);
        return;
      }
      invoke("window_minimize").catch((error) => showToast(errorText(error), "error"));
    });
    els.winMax.addEventListener("click", toggleMaximize);
    els.winClose.addEventListener("click", () => {
      if (!IS_TAURI) {
        showToast("Window controls are available in the Zeit desktop window.", "info", 2800);
        return;
      }
      invoke("window_close").catch((error) => showToast(errorText(error), "error"));
    });
    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(syncMaximizedState, 120);
    });

    // Weather interactions
    els.locationBtn.addEventListener("click", () => openSettings(true));
    els.weatherRefresh.addEventListener("click", () => {
      if (!(state.weather && state.weather.loading)) loadWeather();
    });
    els.forecast.addEventListener("click", (event) => {
      const retry = event.target.closest('[data-action="retry-weather"]');
      if (retry) {
        loadWeather();
        return;
      }
      const dayButton = event.target.closest(".forecast-day");
      if (!dayButton) return;
      selectWeatherDay(Number(dayButton.dataset.dayIndex));
    });

    // Focus timer: click the counter to type any length
    els.focusToggle.addEventListener("click", toggleFocusTimer);
    els.focusReset.addEventListener("click", resetFocusTimer);
    els.focusTimeDisplay.addEventListener("click", beginFocusEdit);
    els.focusTimeDisplay.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        beginFocusEdit();
      }
    });
    els.focusTimeInput.addEventListener("input", resizeFocusInput);
    els.focusTimeInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        finishFocusEdit({ refocus: true });
      } else if (event.key === "Escape") {
        event.preventDefault();
        finishFocusEdit({ cancel: true, refocus: true });
      }
    });
    els.focusTimeInput.addEventListener("blur", () => {
      if (focusTimer.editing) finishFocusEdit({ silentInvalid: true });
    });

    // Calendar navigation and grid
    els.calPrev.addEventListener("click", () => navigateMonth(-1, false));
    els.calNext.addEventListener("click", () => navigateMonth(1, false));
    els.calToday.addEventListener("click", () => {
      selectDate(todayISO(), { focus: true });
    });
    els.calendarGrid.addEventListener("click", (event) => {
      const button = event.target.closest(".cal-day");
      if (!button) return;
      selectDate(button.dataset.date, { focus: true });
    });
    els.calendarGrid.addEventListener("keydown", (event) => {
      const button = event.target.closest(".cal-day");
      if (!button) return;
      let handled = true;
      if (event.key === "ArrowLeft") selectDate(addDaysISO(state.selectedDate, -1), { focus: true });
      else if (event.key === "ArrowRight") selectDate(addDaysISO(state.selectedDate, 1), { focus: true });
      else if (event.key === "ArrowUp") selectDate(addDaysISO(state.selectedDate, -7), { focus: true });
      else if (event.key === "ArrowDown") selectDate(addDaysISO(state.selectedDate, 7), { focus: true });
      else if (event.key === "PageUp" || event.key === "PageDown") navigateMonth(event.key === "PageUp" ? -1 : 1, true);
      else if (event.key === "Home") {
        const day = parseISODate(state.selectedDate);
        const offset = state.settings.weekStartsMonday ? (new Date(day.year, day.month - 1, day.day).getDay() + 6) % 7 : new Date(day.year, day.month - 1, day.day).getDay();
        selectDate(addDaysISO(state.selectedDate, -offset), { focus: true });
      } else if (event.key === "End") {
        const day = parseISODate(state.selectedDate);
        const offset = state.settings.weekStartsMonday ? (new Date(day.year, day.month - 1, day.day).getDay() + 6) % 7 : new Date(day.year, day.month - 1, day.day).getDay();
        selectDate(addDaysISO(state.selectedDate, 6 - offset), { focus: true });
      } else {
        handled = false;
      }
      if (handled) event.preventDefault();
    });

    // Agenda / event form
    els.eventForm.addEventListener("submit", (event) => {
      event.preventDefault();
      submitEvent();
    });
    els.eventTitle.addEventListener("input", () => {
      if (els.eventHint.classList.contains("is-error")) setEventHint("", "");
    });
    els.eventList.addEventListener("click", (event) => {
      const button = event.target.closest("[data-delete-event]");
      if (button) deleteEvent(button.dataset.deleteEvent);
    });

    // Settings page controls
    els.settingsDone.addEventListener("click", () => setView(state.returnView || "weather"));
    els.settingsTabs.forEach((button, index) => {
      button.addEventListener("click", () => activateSettingsTab(button.dataset.settingsTab));
      button.addEventListener("keydown", (event) => {
        let next = -1;
        if (event.key === "ArrowRight") next = (index + 1) % els.settingsTabs.length;
        else if (event.key === "ArrowLeft") next = (index - 1 + els.settingsTabs.length) % els.settingsTabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = els.settingsTabs.length - 1;
        if (next < 0) return;
        event.preventDefault();
        activateSettingsTab(els.settingsTabs[next].dataset.settingsTab);
        els.settingsTabs[next].focus();
      });
    });
    if (els.settingsSearch) {
      els.settingsSearch.addEventListener("input", filterSettings);
      els.settingsSearch.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && els.settingsSearch.value) {
          event.preventDefault();
          els.settingsSearch.value = "";
          filterSettings();
        }
      });
    }
    els.settingsRoot.addEventListener("click", (event) => {
      const external = event.target.closest("[data-external-url]");
      if (external) {
        openExternalUrl(external.dataset.externalUrl);
        return;
      }
      const choice = event.target.closest(".segment");
      if (!choice) return;
      const group = choice.closest("[data-setting]");
      if (group) handleSegmentChoice(group, choice);
    });

    // Accent colour picker + hex field
    els.accentPicker.addEventListener("input", () => {
      const clean = normalizeHexColor(els.accentPicker.value);
      if (!clean) return;
      state.settings.accent = clean;
      applyAccentColor();
      els.accentHex.value = clean;
    });
    els.accentPicker.addEventListener("change", () => {
      setAccentHex(els.accentPicker.value);
    });
    els.accentHex.addEventListener("input", () => {
      const raw = els.accentHex.value.trim();
      const clean = normalizeHexColor(raw);
      if (clean && raw.replace("#", "").length === 6) {
        if (state.settings.accent !== clean) {
          state.settings.accent = clean;
          applyAccentColor();
          persistSettings();
        }
        els.accentPicker.value = clean.toLowerCase();
      }
    });
    const commitAccentHex = () => {
      const clean = normalizeHexColor(els.accentHex.value);
      if (clean) {
        if (state.settings.accent !== clean) setAccentHex(clean);
        else syncAccentControls();
      } else {
        syncAccentControls();
        showToast("Use a hex color like #E7B877.", "error", 3000);
      }
    };
    els.accentHex.addEventListener("blur", commitAccentHex);
    els.accentHex.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commitAccentHex();
        els.accentHex.blur();
      } else if (event.key === "Escape") {
        event.preventDefault();
        els.accentHex.value = state.settings.accent;
        els.accentHex.blur();
      }
    });

    // Zoom controls
    els.zoomOut.addEventListener("click", () => zoomStep(-1));
    els.zoomIn.addEventListener("click", () => zoomStep(1));
    els.zoomReset.addEventListener("click", () => resetZoom());

    const toggleSetting = (key) => {
      state.settings[key] = !state.settings[key];
      applyDisplaySettings();
      syncSettingsControls();
      persistSettings();
    };
    els.showSecondsSwitch.addEventListener("click", () => {
      toggleSetting("showSeconds");
      updateClocks();
    });
    els.showWorldClocksSwitch.addEventListener("click", () => toggleSetting("showWorldClocks"));
    els.showWeatherMetaSwitch.addEventListener("click", () => toggleSetting("showWeatherMeta"));
    els.showWeatherStatusSwitch.addEventListener("click", () => toggleSetting("showWeatherStatus"));
    els.alwaysOnTopSwitch.addEventListener("click", () => {
      updateAlwaysOnTop(!state.settings.alwaysOnTop);
    });

    // Location search
    els.locationForm.addEventListener("submit", (event) => {
      event.preventDefault();
      searchLocations(els.locationSearch.value);
    });
    els.locationSearch.addEventListener("input", () => {
      if (els.locationMessage.classList.contains("is-error") && els.locationSearch.value.trim().length < 2) {
        setLocationMessage("", "");
      }
    });
    els.locationResults.addEventListener("click", (event) => {
      const button = event.target.closest("[data-location-index]");
      if (!button) return;
      const place = state.locationResults[Number(button.dataset.locationIndex)];
      if (place) selectLocation(place);
    });
    els.locationReset.addEventListener("click", () => {
      selectLocation(DEFAULT_LOCATION);
    });

    // Global keyboard handling
    document.addEventListener("keydown", (event) => {
      const target = event.target;
      const typing = target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

      if (event.key === "Escape" && state.view === "settings" && !typing) {
        event.preventDefault();
        setView(state.returnView || "weather");
        return;
      }

      const modifier = event.ctrlKey || event.metaKey;
      if (modifier && event.key === ",") {
        event.preventDefault();
        if (!state.onboarding) openSettings(false);
        return;
      }
      if (modifier && !event.altKey) {
        if (event.key === "=" || event.key === "+" || event.code === "NumpadAdd") {
          event.preventDefault();
          zoomStep(1);
          return;
        }
        if (event.key === "-" || event.key === "_" || event.code === "NumpadSubtract") {
          event.preventDefault();
          zoomStep(-1);
          return;
        }
        if (event.key === "0" || event.code === "Numpad0") {
          event.preventDefault();
          resetZoom();
          return;
        }
      }
      if (modifier || event.altKey || typing) return;

      if (event.key === "1") setView("weather");
      else if (event.key === "2") setView("clock");
      else if (event.key === "3") setView("calendar");
      else if (event.key === "4") openSettings(false);
      else if ((event.key === "r" || event.key === "R") && state.view === "weather" && !(state.weather && state.weather.loading)) {
        loadWeather();
      }
    });

    // System theme changes while "System" is selected
    if (darkSchemeQuery) {
      const handleSchemeChange = () => {
        if (state.settings.theme === "system") applyTheme();
      };
      if (typeof darkSchemeQuery.addEventListener === "function") darkSchemeQuery.addEventListener("change", handleSchemeChange);
      else if (typeof darkSchemeQuery.addListener === "function") darkSchemeQuery.addListener(handleSchemeChange);
    }

    // Recover when the machine comes back online
    window.addEventListener("online", () => {
      if (state.weather && state.weather.error) loadWeather();
    });

    // Refresh the forecast on the interval chosen in Settings while Zeit is visible.
    window.setInterval(() => {
      if (document.hidden) return;
      const setting = state.settings.refreshMinutes;
      if (setting === "off") return;
      const minutes = Number(setting);
      if (!Number.isFinite(minutes) || minutes <= 0) return;
      const lastAttempt = state.lastWeatherAttemptAt || 0;
      if (Date.now() - lastAttempt >= minutes * 60 * 1000 && !(state.weather && state.weather.loading)) {
        loadWeather();
      }
    }, 60 * 1000);
  }

  /* --------------------------------- Init ------------------------------- */

  function startClockTicker() {
    const tick = () => {
      updateClocks();
      // Re-align to the wall-clock second so the display never drifts.
      const wait = 1000 - (Date.now() % 1000) + 20;
      window.setTimeout(tick, wait);
    };
    window.setTimeout(tick, 1000 - (Date.now() % 1000) + 20);
  }

  async function init() {
    collectElements();
    hydrateIcons();
    buildClockFace();
    bindEvents();
    updateFocusUI();
    renderForecastSkeleton();
    renderCalendar();
    renderAgenda();
    startClockTicker();

    try {
      const results = await Promise.all([
        invoke("get_settings"),
        invoke("list_events"),
        invoke("app_version"),
      ]);
      state.settings = normalizeSettings(results[0]);
      state.events = Array.isArray(results[1]) ? results[1].slice() : [];
      sortEventsList(state.events);
      state.appVersion = typeof results[2] === "string" && results[2] ? results[2] : APP_VERSION_FALLBACK;
    } catch (error) {
      console.error("Zeit: could not load local data", error);
      if (IS_TAURI) showToast("Couldn't load saved data. Using defaults for now.", "error", 5000);
    }

    applyTheme();
    applyDisplaySettings();
    syncSettingsControls();
    await applyZoom(false);
    syncMaximizedState();

    if (!state.settings.onboarded) {
      // First run: the app asks for the user's town before showing weather/clock/calendar.
      state.onboarding = true;
      els.app.classList.add("is-onboarding");
      setView("welcome");
      return;
    }

    setView(state.settings.startView);
    renderCalendar();
    renderAgenda();
    await loadWeather();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
