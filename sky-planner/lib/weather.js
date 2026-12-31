// Weather from Open-Meteo (free, no account or key). Only a position rounded to about 1 km is sent.
import { state, set } from "./store.js";

const FRESH_FOR = 30 * 60000;
const RETRY_AFTER = 2 * 60000;
export const placeOf = ({ lat, lng }) => `${lat.toFixed(2)},${lng.toFixed(2)}`;

let busy = null;
let lastTry = 0;
export let failed = false;

async function getJson(host, path, params) {
  const response = await fetch(`https://${host}/v1/${path}?${new URLSearchParams(params)}`, { credentials: "omit", signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`status ${response.status}`);
  return response.json();
}

// What the picture needs besides the numbers on show: gusts, cloud over the sky (%), how far one sees (m), snow on the ground (m).
const SIGHTS = ["wind_gusts_10m", "cloud_cover", "visibility", "snow_depth"];
const sight = (reading) => ({ gust: reading.wind_gusts_10m ?? null, cover: reading.cloud_cover ?? null, seen: reading.visibility ?? null, lying: reading.snow_depth ?? null });

async function read(place) {
  const [latitude, longitude] = place.split(",");
  const where = { latitude, longitude, timezone: "auto", timeformat: "unixtime" };
  const ask = (more) => getJson("api.open-meteo.com", "forecast", {
    ...where,
    forecast_days: 6,
    current: ["temperature_2m", "apparent_temperature", "relative_humidity_2m", "is_day", "weather_code", "wind_speed_10m", ...more].join(),
    hourly: ["temperature_2m", "precipitation_probability", "precipitation", "weather_code", "is_day", "wind_speed_10m", ...more].join(),
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
  });
  const [forecast, air] = await Promise.allSettled([
    // Should the service ever stop giving one of these, the forecast itself still comes.
    ask(SIGHTS).catch((error) => { if (error.message === "status 400") return ask([]); throw error; }),
    getJson("air-quality-api.open-meteo.com", "air-quality", { ...where, forecast_days: 1, current: "us_aqi" }),
  ]);
  if (forecast.status === "rejected") throw forecast.reason;
  const { current, hourly, daily, utc_offset_seconds: offset } = forecast.value;
  return {
    place,
    at: Date.now(),
    now: {
      temp: current.temperature_2m, feels: current.apparent_temperature, humidity: current.relative_humidity_2m,
      wind: current.wind_speed_10m, code: current.weather_code, day: Boolean(current.is_day), ...sight(current),
    },
    hours: hourly.time.map((time, i) => ({
      at: time * 1000, temp: hourly.temperature_2m[i], code: hourly.weather_code[i], day: Boolean(hourly.is_day[i]),
      chance: hourly.precipitation_probability[i] ?? 0, amount: hourly.precipitation[i] ?? 0, wind: hourly.wind_speed_10m?.[i] ?? 0,
      ...sight(Object.fromEntries(SIGHTS.map((name) => [name, hourly[name]?.[i]]))),
    })),
    days: daily.time.map((time, i) => ({
      // Noon of that day in the city, so the date can't slip across midnight.
      key: new Date((time + offset + 43200) * 1000).toISOString().slice(0, 10),
      high: daily.temperature_2m_max[i], low: daily.temperature_2m_min[i], code: daily.weather_code[i],
    })),
    air: air.status === "fulfilled" ? air.value.current?.us_aqi ?? null : null,
  };
}

// Refreshes when the saved weather is old or for another city. `done` runs after every attempt.
export function refresh(done, force = false) {
  const place = placeOf(state.settings.city);
  const saved = state.weather;
  if (busy === place) return;
  if (!force) {
    if (saved?.place === place && Date.now() - saved.at < FRESH_FOR) return;
    if (failed && Date.now() - lastTry < RETRY_AFTER) return;
  }
  busy = place;
  lastTry = Date.now();
  read(place)
    .then((weather) => {
      failed = false;
      if (placeOf(state.settings.city) === place) return set("weather", weather);
    })
    .catch(() => { failed = true; })
    .finally(() => {
      if (busy === place) busy = null;
      done();
      // The city changed while this was loading.
      if (placeOf(state.settings.city) !== place) { failed = false; refresh(done); }
    });
}

// ---- What the weather codes mean (WMO 4677, as Open-Meteo uses them) ----
const KINDS = [
  [[0], "clear", "clear"], [[1], "mostlyClear", "clear"], [[2], "partly", "part"], [[3], "cloudy", "cloud"],
  [[45, 48], "fog", "fog"], [[51, 53, 55], "drizzle", "rain"], [[56, 57, 66, 67], "freezing", "rain"],
  [[61], "lightRain", "rain"], [[63], "rain", "rain"], [[65], "heavyRain", "rain"],
  [[71], "lightSnow", "snow"], [[73, 77], "snow", "snow"], [[75], "heavySnow", "snow"],
  [[80, 81], "showers", "rain"], [[82], "heavyShowers", "rain"], [[85, 86], "snowShowers", "snow"],
  [[95, 96, 97, 99], "storm", "storm"],
];
export function describe(code, day = true) {
  const [, word, kind] = KINDS.find(([codes]) => codes.includes(code)) ?? [[], "cloudy", "cloud"];
  return { word: code === 0 && day ? "sunny" : word, kind, icon: kind === "clear" || kind === "part" ? `w-${kind}-${day ? "day" : "night"}` : `w-${kind}` };
}

// The bands are the US EPA's: good, moderate, sensitive groups, unhealthy, very unhealthy, hazardous.
export const airLevel = (aqi) => (aqi === null || aqi === undefined ? null : [50, 100, 150, 200, 300, Infinity].findIndex((top) => aqi <= top));

// The next wet spell in the coming 24 hours, if there is one.
export function nextWet(weather, now) {
  const { kind } = describe(weather.now.code);
  if (["rain", "snow", "storm"].includes(kind)) return { already: true };
  const hour = weather.hours.find(({ at, chance, amount }) => at > now && at < now + 86400000 && chance >= 50 && amount >= 0.1);
  return hour ? { at: hour.at, snow: describe(hour.code).kind === "snow" } : null;
}
