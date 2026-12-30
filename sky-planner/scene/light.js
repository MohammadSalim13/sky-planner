// From the height of the sun and moon to every colour in the scene.
let T; // physical table: normalised radiance, sunlight through the air, light from the whole sky
let SKY; const half = (h) => { const e = (h >> 10) & 31, f = h & 1023; return (h & 32768 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * (f / 1024)); };
export const setTable = (table, bin) => { T = table; SKY = new Uint16Array(bin); };
// The colour of the sky in one direction, the same table the picture uses.
export function skyColour(elev, daz, h) { const e = Math.round(Math.pow(Math.min(1, Math.max(0, (elev + 2) / 47)), 1 / 1.7) * (T.ne - 1)), a = Math.round(Math.pow(Math.min(1, Math.max(0, daz / 180)), 1 / 1.8) * (T.na - 1)), i = altIndex(h) * (T.alt.length - 1), i0 = Math.floor(i), i1 = Math.min(i0 + 1, T.alt.length - 1), t = i - i0, at3 = (k) => (k * T.ne + e) * T.na * 3 + a * 3; return [0, 1, 2].map((c) => half(SKY[at3(i0) + c]) * (1 - t) + half(SKY[at3(i1) + c]) * t); }
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const at = (xs, ys, x) => {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) { const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return Array.isArray(ys[0]) ? ys[i].map((v, k) => mix(ys[i - 1][k], v, t)) : mix(ys[i - 1], ys[i], t); }
  return ys.at(-1);
};
export const altIndex = (h) => { const a = T.alt; if (h <= a[0]) return 0; for (let i = 1; i < a.length; i++) if (h <= a[i]) return (i - 1 + (h - a[i - 1]) / (a[i] - a[i - 1])) / (a.length - 1); return 1; };
// How bright a photographer would let the sky be, by sun height.
const H = [-18, -15, -12, -10, -8, -6, -4, -2, 0, 2, 5, 9, 15, 25, 40, 75];
const K = [0, 0.0012, 0.0055, 0.0145, 0.034, 0.068, 0.122, 0.190, 0.25, 0.300, 0.335, 0.355, 0.365, 0.370, 0.370, 0.370];
const facing = (h) => 0.6 * Math.max(0, Math.sin((h * Math.PI) / 180)) + 0.35 * step(-0.5, 9, h);
function ground(h, direct = true) {
  const X = at(H, K, h) / Math.max(at(T.alt, T.norm, h), 1e-9);
  const amb = at(T.alt, T.amb, h).map((v) => v * X);
  const sun = at(T.alt, T.sun, h).map((v) => v * X * facing(h));
  return { amb, sun };
}
let REF;
// h: sun altitude; m: moon altitude; lit: share of the moon that is lit
export function lightFor(h, m, lit, evening = false) {
  REF ??= (() => { const g = ground(17); return g.amb.map((v, i) => v + g.sun[i]); })();
  const g = ground(h);
  const night = 1 - step(-13, -5, h);
  const squeeze = (v) => (v > 1 ? 1 + (1 - Math.exp(-(v - 1) * 0.5)) * 0.42 : v ** 0.74);
  let amb = g.amb.map((v, i) => squeeze(v / REF[i]));
  let sun = g.sun.map((v, i) => (squeeze((v + g.amb[i]) / REF[i]) - amb[i]));
  const moonUp = step(-2, 12, m) * (0.12 + 0.88 * lit ** 1.4) * night;
  const starlight = [0.066, 0.108, 0.186];
  const moonlight = [0.060, 0.084, 0.128];
  const between = step(-11.5, -7.5, h) * (1 - step(-5.5, -1.5, h)); // the eye still sees the ground while the sky is much brighter
  amb = amb.map((v, i) => v + night * starlight[i] + moonUp * moonlight[i] + between * [0.048, 0.050, 0.080][i]);
  const tint = at(T.alt, T.sun, Math.max(h, -0.6)); const peak = Math.max(...tint, 1e-6);
  const sunTint = tint.map((v) => (v / peak) ** 0.62);
  const cloudSun = at(T.alt, T.sun, h + 2.6); const cp = Math.max(...cloudSun, 1e-6);
  const cloudOn = step(-6.5, 1.5, h);
  const skyK = at(H, K, h);
  const cloudLit = cloudSun.map((v) => (v / cp) ** 0.72 * cloudOn * mix(0.34, 0.60, step(-1, 14, h)));
  const cloudAmb = at(T.alt, T.amb, h); const ca = Math.max(...cloudAmb, 1e-9);
  const cAmb = cloudAmb.map((v, i) => mix((v / ca) ** 0.55, 1, step(4, 25, h) * 0.55) * skyK * 0.95 + night * [0.0115, 0.0180, 0.0330][i] + moonUp * [0.034, 0.042, 0.060][i]);
  return {
    sunK: skyK, sunIndex: altIndex(h), moonIndex: altIndex(Math.max(m, 2)), moonK: moonUp * 0.030,
    amb, mount: amb.map((v, i) => v * mix(0.95, [0.92, 0.98, 1.08][i], night)), sun,
    flat: 1 - step(5, 21, h) * 0.9,
    sunTint, disc: step(-1.4, -0.1, h) * mix(1, 1.0, 0), cloudLit, cloudAmb: cAmb,
    nightHi: [0.0042, 0.0125, 0.0430].map((v) => v * night), nightLo: [0.0165, 0.0365, 0.0800].map((v) => v * night),
    stars: (1 - step(-14, -6, h)) * mix(1, 0.62, moonUp), dark: 1 - 0.80 * Math.min(1, moonUp * 1.25), moonOn: 1 - step(-4, 10, h) * 0.82,
    mist: step(-9, -1, h) * (1 - step(6, 16, h)) * (evening ? 0.3 : 1), glitter: step(-0.5, 3, h) * (1 - step(16, 30, h)), moonGlitter: moonUp * 0.55,
    haze: [at([-12, -6, -2, 2, 8, 20, 50], [0.62, 0.42, 0.34, 0.36, 0.40, 0.36, 0.33], h), at([-10, -3, 2, 9, 20], [0.8, 0.72, 0.42, 0.34, 0.5], h), at([-6, 0, 10, 25], [0.75, 0.72, 0.85, 1.05], h)],
    moonUp, twilight: 1 - step(-2.5, 5, h), sat: at([-12, -6, 0, 6, 20], [1.05, 1.18, 1.2, 1.12, 1.04], h), night,
  };
}
