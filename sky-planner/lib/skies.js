// What the weather outside does to the picture. Every part goes from 0 (nothing) to 1 (as much as there can be).
//   cloud  loose clouds on a blue sky     deck   the sky closed by one grey cover     heavy  how dark that cover is
//   rain, snow   what is falling          wet, white   rain and snow on the ground    fog, wind
//   storm  thunder and lightning          smog   dirty air, which only a city shows
export const PARTS = ["cloud", "deck", "heavy", "rain", "snow", "wet", "white", "fog", "wind", "storm", "smog"];
export const NOTHING = Object.fromEntries(PARTS.map((part) => [part, 0]));

// WMO weather codes: [deck, heavy, rain, snow, fog, storm]
const CODES = {
  0: [0, 0, 0, 0, 0, 0], 1: [0, 0, 0, 0, 0, 0], 2: [0, 0, 0, 0, 0, 0], 3: [1, 0.14, 0, 0, 0, 0],
  45: [1, 0.1, 0, 0, 0.9, 0], 48: [1, 0.1, 0, 0, 1, 0],
  51: [1, 0.26, 0.2, 0, 0.14, 0], 53: [1, 0.3, 0.3, 0, 0.17, 0], 55: [1, 0.36, 0.42, 0, 0.2, 0],
  56: [1, 0.3, 0.26, 0, 0.16, 0], 57: [1, 0.38, 0.42, 0, 0.2, 0],
  61: [1, 0.4, 0.42, 0, 0.16, 0], 63: [1, 0.54, 0.66, 0, 0.22, 0], 65: [1, 0.72, 1, 0, 0.32, 0],
  66: [1, 0.44, 0.42, 0, 0.18, 0], 67: [1, 0.66, 0.8, 0, 0.28, 0],
  71: [1, 0.2, 0, 0.36, 0.14, 0], 73: [1, 0.26, 0, 0.66, 0.2, 0], 75: [1, 0.34, 0, 1, 0.32, 0], 77: [1, 0.24, 0, 0.42, 0.18, 0],
  80: [0.88, 0.46, 0.46, 0, 0.12, 0], 81: [0.94, 0.58, 0.7, 0, 0.18, 0], 82: [1, 0.78, 1, 0, 0.3, 0],
  85: [0.92, 0.28, 0, 0.5, 0.2, 0], 86: [1, 0.36, 0, 0.92, 0.34, 0],
  95: [1, 0.9, 0.78, 0, 0.2, 1], 96: [1, 0.95, 0.92, 0, 0.24, 1], 97: [1, 1, 1, 0, 0.28, 1], 99: [1, 1, 1, 0, 0.28, 1],
};
const LOOSE = { 0: 0.1, 1: 0.5, 2: 1 };

const ramp = (from, to, value) => { const t = Math.min(1, Math.max(0, (value - from) / (to - from))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// One reading of the weather as a look. Readings saved by an earlier version have only a code and a temperature.
const known = (value) => typeof value === "number" && Number.isFinite(value);
function lookOf({ code = 3, wind = 0, gust = 0, cover, seen, lying, temp = 10 }) {
  const [deck, heavy, rain, snow, fog, storm] = CODES[code] ?? CODES[3];
  const look = { ...NOTHING, cloud: LOOSE[code] ?? 1, deck, heavy, rain, snow, fog, storm };
  // How much of the sky is covered says more than "partly cloudy" does.
  if (known(cover) && code <= 3) Object.assign(look, { cloud: mix(0.06, 1, ramp(2, 60, cover)), deck: code === 3 ? ramp(68, 92, cover) : 0.4 * ramp(74, 100, cover) });
  if (known(seen) && !rain && !snow) look.fog = Math.max(look.fog, 0.85 * (1 - ramp(400, 6000, seen)));
  look.wind = ramp(12, 62, Math.max(wind, gust * 0.62));
  look.white = Math.max(known(lying) ? ramp(0.004, 0.07, lying) : 0, temp < 2.5 ? snow * 0.62 : snow * 0.3);
  look.wet = Math.min(1, rain * 2.4);
  return look;
}

// Dirty air by the US index: clean up to 50, a brown veil at 150, the far towers gone at 300.
export const smogOf = (aqi) => (known(aqi) ? mix(0, 0.34, ramp(45, 110, aqi)) + mix(0, 0.40, ramp(95, 210, aqi)) + mix(0, 0.26, ramp(190, 330, aqi)) : 0);

// The look of a moment: the reading of now, or what is forecast for another hour, melting from one hour into the next.
// Null when nothing is known of that moment, as when the computer has been without a connection for days.
export function lookAt(weather, moment, now = Date.now()) {
  if (!weather?.now) return null;
  const smog = smogOf(weather.air);
  const fresh = now - weather.at < 3 * 3600000;
  if (fresh && Math.abs(moment - now) < 40 * 60000) return settle(lookOf(weather.now), weather, moment, smog);
  const hours = weather.hours ?? [];
  const after = hours.findIndex((hour) => hour.at > moment);
  if (after <= 0) return fresh ? settle(lookOf(weather.now), weather, moment, smog) : null;
  const [a, b] = [hours[after - 1], hours[after]];
  const [from, to] = [lookOf(a), lookOf(b)];
  const t = (moment - a.at) / (b.at - a.at);
  return settle(Object.fromEntries(PARTS.map((part) => [part, mix(from[part], to[part], t)])), weather, moment, smog);
}
// The ground remembers: it is wet for two hours after rain, and white for a while after snow.
function settle(look, weather, moment, smog) {
  for (const hour of weather.hours ?? []) {
    const ago = (moment - hour.at) / 3600000;
    if (ago < 0 || ago > 14) continue;
    const past = lookOf(hour);
    if (ago < 2.5) look.wet = Math.max(look.wet, past.wet * (1 - ago / 2.5) * 0.8);
    if (past.snow && (hour.temp ?? 0) < 3) look.white = Math.max(look.white, past.white * (1 - ago / 14));
  }
  // Rain and wind clean the air.
  look.smog = smog * (1 - 0.7 * look.rain) * (1 - 0.6 * look.snow) * (1 - 0.45 * look.wind);
  return look;
}

// The same skies to look at on any day, while the planner is hidden.
const made = (code, more) => ({ ...lookOf({ code, temp: 0 }), ...more });
export const SAMPLES = {
  sunny: made(0, { cloud: 0.12 }),
  clouds: made(3, { deck: 1, heavy: 0.2 }),
  fog: made(45),
  rain: made(63, { wind: 0.22 }),
  snow: made(73, { white: 1, wind: 0.1 }),
  wind: made(2, { wind: 0.86, cloud: 1 }),
  storm: made(95, { wind: 0.78 }),
  smog: made(1, { cloud: 0.2, smog: 0.82 }),
};
