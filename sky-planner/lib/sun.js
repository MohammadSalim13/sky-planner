// Real sunrise, sunset and moon phase, worked out on this computer from latitude and longitude.
const RAD = Math.PI / 180;
const DAY = 86400000;
const J1970 = 2440588;
const J2000 = 2451545;
const toDays = (ms) => ms / DAY - 0.5 + J1970 - J2000;
const TILT = RAD * 23.4397;

const meanAnomaly = (d) => RAD * (357.5291 + 0.98560028 * d);
const eclipticLongitude = (M) => {
  const centre = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  return M + centre + RAD * 102.9372 + Math.PI;
};

// Where the sun is, from the Astronomical Almanac's low-precision formulas (good to 0.01°).
function sunPosition(ms) {
  const d = ms / DAY + J1970 - 0.5 - J2000;
  const g = RAD * (357.528 + 0.9856003 * d);
  const L = RAD * (280.46 + 0.9856474 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const tilt = RAD * (23.439 - 0.0000004 * d);
  return {
    ra: Math.atan2(Math.cos(tilt) * Math.sin(L), Math.cos(L)),
    dec: Math.asin(Math.sin(tilt) * Math.sin(L)),
    sidereal: RAD * 15 * (18.697374558 + 24.06570982441908 * d), // Greenwich
  };
}

// Height of the sun above the horizon, in degrees.
export function sunHeight(ms, lat, lng) {
  const { ra, dec, sidereal } = sunPosition(ms);
  const hour = sidereal + RAD * lng - ra;
  return Math.asin(Math.sin(RAD * lat) * Math.sin(dec) + Math.cos(RAD * lat) * Math.cos(dec) * Math.cos(hour)) / RAD;
}

const wrap = (angle) => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

// Sunrise and sunset around local solar noon on UTC day number `n`.
function solarDay(n, lat, lng) {
  const phi = RAD * lat;
  let polar = false;
  const solve = (side) => {
    let ms = (n + 0.5 - lng / 360) * DAY + (side * DAY) / 4;
    for (let i = 0; i < 6; i++) {
      const { ra, dec, sidereal } = sunPosition(ms);
      // -0.833° allows for the sun's size and the bending of light at the horizon.
      let cos = (Math.sin(-0.833 * RAD) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
      if (Math.abs(cos) > 1) polar = true;
      cos = Math.max(-0.995, Math.min(0.995, cos)); // midnight sun and polar night get a sliver of the other
      const hourAngle = sidereal + RAD * lng - ra;
      ms += (wrap(side * Math.acos(cos) - hourAngle) / (2 * Math.PI)) * 0.99727 * DAY;
    }
    return ms;
  };
  return { sunrise: solve(-1), sunset: solve(1), polar };
}

// When the sun stands at a height (degrees, or a function of its declination) before (-1) or after (1) noon of UTC day `n`.
// Not a number if it never does on that day.
export function whenSun(n, lat, lng, height, side) {
  const phi = RAD * lat;
  let ms = (n + 0.5 - lng / 360) * DAY + (side * DAY) / 4;
  for (let i = 0; i < 7; i++) {
    const { ra, dec, sidereal } = sunPosition(ms);
    const h = RAD * (typeof height === "function" ? height(dec) : height);
    const cos = (Math.sin(h) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
    if (Math.abs(cos) > 1) return NaN;
    ms += (wrap(side * Math.acos(cos) - (sidereal + RAD * lng - ra)) / (2 * Math.PI)) * 0.99727 * DAY;
  }
  return ms;
}
// When the sun crosses the meridian of a place on UTC day `n`.
export function solarNoon(n, lng) {
  let ms = (n + 0.5 - lng / 360) * DAY;
  for (let i = 0; i < 4; i++) { const { ra, sidereal } = sunPosition(ms); ms -= (wrap(sidereal + RAD * lng - ra) / (2 * Math.PI)) * 0.99727 * DAY; }
  return ms;
}

export function sunTimes(now, lat, lng) {
  // The solar day whose noon is nearest: after midnight that is already the coming day.
  const n = Math.round(now / DAY - 0.5 + lng / 360);
  const today = solarDay(n, lat, lng);
  return {
    ...today,
    prevSunset: solarDay(n - 1, lat, lng).sunset,
    nextSunrise: solarDay(n + 1, lat, lng).sunrise,
  };
}

// The moon's place among the stars, with the main pulls of the sun on its path (Meeus, shortened).
function moonPlace(now) {
  const d = toDays(now);
  const sin = (degrees) => Math.sin(RAD * degrees);
  const D = 297.85 + 12.190749 * d; // from the sun
  const M = 357.529 + 0.98560028 * d; // the sun's own unevenness
  const A = 134.963 + 13.064993 * d; // from its closest point
  const F = 93.272 + 13.22935 * d; // from its crossing point
  const longitude = 218.316 + 13.176396 * d + 6.289 * sin(A) + 1.274 * sin(2 * D - A) + 0.658 * sin(2 * D) + 0.214 * sin(2 * A)
    - 0.185 * sin(M) - 0.114 * sin(2 * F) + 0.059 * sin(2 * D - 2 * A) + 0.057 * sin(2 * D - M - A) + 0.053 * sin(2 * D + A) + 0.046 * sin(2 * D - M) - 0.041 * sin(M - A);
  const latitude = 5.128 * sin(F) + 0.281 * sin(A + F) + 0.278 * sin(A - F) + 0.173 * sin(2 * D - F) + 0.055 * sin(2 * D - A + F) + 0.046 * sin(2 * D - A - F);
  const l = RAD * longitude;
  const b = RAD * latitude;
  return {
    longitude: l,
    ra: Math.atan2(Math.sin(l) * Math.cos(TILT) - Math.tan(b) * Math.sin(TILT), Math.cos(l)),
    dec: Math.asin(Math.sin(b) * Math.cos(TILT) + Math.cos(b) * Math.sin(TILT) * Math.sin(l)),
  };
}

// 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter.
export function moonPhase(now) {
  const turn = (moonPlace(now).longitude - eclipticLongitude(meanAnomaly(toDays(now)))) / (2 * Math.PI);
  return turn - Math.floor(turn);
}

// Where the moon stands over a place, and how it is lit.
export function moonState(now, lat, lng) {
  const { ra, dec } = moonPlace(now);
  const sun = sunPosition(now);
  const phi = RAD * lat;
  const local = sun.sidereal + RAD * lng;
  const hour = wrap(local - ra);
  const centre = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hour));
  const half = Math.acos(Math.max(-1, Math.min(1, -Math.tan(phi) * Math.tan(dec)))); // hour angle where it sets
  const lean = Math.atan2(Math.sin(hour), Math.tan(phi) * Math.cos(dec) - Math.sin(dec) * Math.cos(hour));
  const limb = Math.atan2(Math.cos(sun.dec) * Math.sin(sun.ra - ra), Math.sin(sun.dec) * Math.cos(dec) - Math.cos(sun.dec) * Math.sin(dec) * Math.cos(sun.ra - ra));
  const phase = moonPhase(now);
  return {
    phase,
    lit: (1 - Math.cos(phase * 2 * Math.PI)) / 2,
    height: centre / RAD - 0.95 * Math.cos(centre), // seen from the ground, not from the Earth's centre
    across: half ? hour / half : 0, // -1 rising, 0 highest, 1 setting
    // How far the lit side is turned from pointing straight right (growing) or straight left (shrinking).
    tilt: wrap(limb - lean + (phase < 0.5 ? Math.PI / 2 : -Math.PI / 2)),
    sidereal: ((local % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI),
  };
}

export function moonName(phase) {
  if (phase < 0.03 || phase > 0.97) return "new";
  if (phase < 0.22) return "waxingCrescent";
  if (phase < 0.28) return "firstQuarter";
  if (phase < 0.47) return "waxingGibbous";
  if (phase < 0.53) return "full";
  if (phase < 0.72) return "waningGibbous";
  if (phase < 0.78) return "lastQuarter";
  return "waningCrescent";
}
