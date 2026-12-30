// Azan times, worked out on this computer from how far the sun stands below the horizon. Nothing is looked up online.
import { whenSun, solarNoon } from "./sun.js";
import { IRAN, WORLD } from "./cities.js";
import { setGhamari, toGhamari } from "./ghamari.js";

const RAD = Math.PI / 180;
const MINUTE = 60000;
const DAY = 86400000;
// fajr, maghrib, isha: how many degrees the sun is below the horizon. ishaAfter: minutes after maghrib instead.
// shia: maghrib waits until the red has left the sky, and midnight is halfway to the next fajr.
export const METHODS = {
  tehran: { fajr: 17.7, maghrib: 4.5, isha: 14, shia: true },
  qom: { fajr: 16, maghrib: 4, isha: 14, shia: true },
  mwl: { fajr: 18, isha: 17 },
  makkah: { fajr: 18.5, ishaAfter: 90 },
  egypt: { fajr: 19.5, isha: 17.5 },
  karachi: { fajr: 18, isha: 18, hanafi: true },
  isna: { fajr: 15, isha: 15 },
};

// The time zone of the nearest city on the planner's list says which country's custom to follow.
export function zoneOf({ lat, lng }) {
  const away = (city) => Math.hypot(city.lat - lat, (((city.lng - lng + 540) % 360) - 180) * Math.cos(lat * RAD));
  return [...IRAN, ...WORLD].reduce((near, city) => (away(city) < away(near) ? city : near)).zone;
}
export const inIran = (city) => zoneOf(city) === "Asia/Tehran";
export function methodFor(city) {
  const zone = zoneOf(city);
  if (zone === "Asia/Tehran") return "tehran";
  if (zone === "Africa/Cairo") return "egypt";
  if (zone === "Asia/Qatar") return "makkah";
  if (["Asia/Karachi", "Asia/Kabul", "Asia/Kolkata"].includes(zone)) return "karachi";
  return zone.startsWith("America/") ? "isna" : "mwl";
}

// The times of one day at a place, in the order of the day: { id, at, call }, where `call` marks the ones the azan is called for.
// moment: any time on that day, best around noon.
export function azanTimes(moment, { lat, lng }, name) {
  const { fajr, maghrib, isha, ishaAfter, shia, hanafi } = METHODS[name];
  const n = Math.round(moment / DAY - 0.5 + lng / 360);
  // Beyond the polar circle the sun may not rise or set at all. Then the nearest latitude where it does gives the times.
  const rises = (k) => Number.isFinite(whenSun(k, lat, lng, -0.833, 1));
  while (![n - 1, n, n + 1].every(rises)) lat -= Math.sign(lat) * 0.5;
  const day = (k) => ({ noon: solarNoon(k, lng), sunrise: whenSun(k, lat, lng, -0.833, -1), sunset: whenSun(k, lat, lng, -0.833, 1) });
  const today = day(n);
  // Far from the equator the sun may never sink that low in summer, or only in the middle of the night. Then the wait is
  // the share of the night that the angle is of 60 degrees.
  const wait = (exact, night, angle) => (exact < (night * angle) / 60 || (Number.isFinite(exact) && Math.abs(lat) < 45) ? exact : (night * angle) / 60);
  const dawn = (k) => { const { sunrise } = day(k); return sunrise - wait(sunrise - whenSun(k, lat, lng, -fajr, -1), sunrise - day(k - 1).sunset, fajr); };
  const dusk = (angle) => today.sunset + wait(whenSun(n, lat, lng, -angle, 1) - today.sunset, day(n + 1).sunrise - today.sunset, angle);
  const evening = maghrib ? dusk(maghrib) : today.sunset;
  const list = [
    { id: "fajr", at: dawn(n), call: true },
    { id: "sunrise", at: today.sunrise },
    { id: "dhuhr", at: today.noon, call: true },
  ];
  if (shia) {
    list.push({ id: "sunset", at: today.sunset }, { id: "maghrib", at: evening, call: true }, { id: "midnight", at: (today.sunset + dawn(n + 1)) / 2 });
  } else {
    // Asr: a shadow has grown by the length of the thing that casts it, or by twice that length.
    const low = (dec) => Math.atan(1 / ((hanafi ? 2 : 1) + Math.tan(Math.abs(lat * RAD - dec)))) / RAD;
    const night = ishaAfter ? evening + (toGhamari(n).m === 9 ? ishaAfter + 30 : ishaAfter) * MINUTE : dusk(isha); // half an hour later in Ramadan
    list.push({ id: "asr", at: whenSun(n, lat, lng, low, 1), call: true }, { id: "maghrib", at: evening, call: true }, { id: "isha", at: night, call: true });
  }
  return list.map((entry) => ({ ...entry, at: Math.round(entry.at / MINUTE) * MINUTE }));
}

// The next call after a moment, today's or tomorrow's first.
export function nextAzan(now, city, name) {
  for (const add of [0, 1]) {
    const next = azanTimes(now + add * DAY, city, name).find((entry) => entry.call && entry.at > now);
    if (next) return next;
  }
  return null;
}

// What the settings ask for, or null while the Ghamari calendar is off. The lunar calendar becomes the one of the city's country.
// days: whose religious days to show. method: how the azan times are worked out.
export function ghamariFor({ ghamari, azan = "auto", lunarShift = 0, city }) {
  if (!ghamari) return null;
  const iran = inIran(city);
  setGhamari(iran, lunarShift);
  return { days: iran ? "iran" : "world", method: METHODS[azan] ? azan : methodFor(city), city };
}
