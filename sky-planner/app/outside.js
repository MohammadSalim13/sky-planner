// The weather outside, as the picture needs it: which sky to show and how it melts into the next one, how far the wind has
// carried the clouds, what is falling through the air, and when lightning strikes.
import { PARTS, NOTHING, SAMPLES, lookAt, smogOf } from "../lib/skies.js";
import { place } from "../scene/place.js";
import { Spring } from "./motion.js";

const THICK = 1.15; // loose clouds count this much in the picture
const within = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const between = (a, b) => a + Math.random() * (b - a);
const ease = (a, b, x) => { const t = within((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Two short flashes for one strike and then a long pause: far below what could harm someone sensitive to flashing light.
const pulse = (t, at, strength) => (t < at ? 0 : strength * ease(0, 0.035, t - at) * Math.exp(-(t - at) / 0.12));

export class Outside {
  constructor() {
    this.weather = null; // what the forecast says
    this.open = true; // whether the picture shows it
    this.dirty = true; // whether a city shows its dirty air
    this.sample = null; // a sky picked to look at while the planner is hidden
    this.parts = Object.fromEntries(PARTS.map((part) => [part, new Spring(0, 2.4, 1)]));
    this.rest = new Spring(1, 3, 1); // nothing falls any more when nobody has been here for minutes
    this.blown = [0, 0];
    this.fallen = Math.random() * 300;
    this.pushed = 0;
    this.on = this.begun = false;
    this.bolt = this.wait = null;
  }

  // Turns towards the weather of a moment. `loose`: the clouds of a picture that knows no weather. `quick`: the sun is being dragged.
  aim(moment, loose, quick) {
    const usual = { ...NOTHING, cloud: loose / THICK };
    const seen = this.open ? lookAt(this.weather, moment) : null;
    const smog = this.dirty ? (seen?.smog ?? smogOf(this.weather?.air)) : 0;
    const want = this.sample ? SAMPLES[this.sample] : { ...(seen ?? usual), smog };
    this.on = Boolean(this.sample || seen || smog);
    for (const part of PARTS) {
      const to = want[part];
      const spring = this.parts[part];
      if (!this.begun) spring.set(to); else if (Math.abs(spring.target - to) > 0.003) spring.to(to, { response: quick ? 0.6 : 2.4, damping: 1 });
    }
    this.begun = true;
  }
  get changing() { return PARTS.some((part) => this.parts[part].value !== this.parts[part].target); }
  // The look for this frame, or null: then the picture is exactly what it is without any weather.
  look() { return this.on || this.changing ? Object.fromEntries(PARTS.map((part) => [part, within(this.parts[part].value)])) : null; }
  // How often the clouds have to be drawn again so that they glide, in milliseconds.
  get pace() { return this.on ? within(520 / (565 * this.drift), 62, 1000) : 1000; }
  get drift() { return 0.0026 + 0.0145 * within(this.parts.wind.value); }

  // Lets time pass. `storms`: whether lightning may strike now.
  step(seconds, storms) {
    const wind = within(this.parts.wind.value);
    if (this.on) { this.blown[0] += seconds * this.drift; this.blown[1] += seconds * this.drift * 0.3; }
    this.fallen = (this.fallen + seconds) % 3600;
    this.pushed = (this.pushed + seconds * (0.12 + 1.9 * wind)) % 3600;
    if (!storms || this.parts.storm.value < 0.5) { this.bolt = this.wait = null; return; }
    this.wait ??= between(1.6, 5);
    if (this.bolt) { this.bolt.t += seconds; if (this.bolt.t > 1) { this.bolt = null; this.wait = between(9, 24); } } else if ((this.wait -= seconds) <= 0) this.strike();
  }

  // One stroke of lightning: where in the clouds it lights up, and, more often than not, its way down to the skyline.
  strike(x = Math.random() < 0.5 ? between(0.12, 0.42) : between(0.58, 0.88)) {
    const line = place.skyline;
    const at = within(x) * (line.length - 1);
    const i = Math.min(line.length - 2, Math.floor(at));
    const foot = Math.min(line[i], line[i + 1]) + 0.002;
    const head = Math.min(foot - 0.12, place.clouds[0] + between(0.05, 0.14));
    // A line that breaks again and again, each time by a little less.
    const way = (from, to, rough, depth) => {
      if (!depth) return [[from, to]];
      const k = between(0.36, 0.64);
      const middle = [from[0] + (to[0] - from[0]) * k + between(-1, 1) * rough, from[1] + (to[1] - from[1]) * k + between(-0.25, 0.25) * rough];
      return [...way(from, middle, rough * 0.56, depth - 1), ...way(middle, to, rough * 0.56, depth - 1)];
    };
    const trunk = way([x + between(-0.07, 0.07), head], [x, foot], 0.040, 6).map((part, n) => ({ part, width: 1.5 + 0.5 * Math.sin(n), a: 1 }));
    const arms = Array.from({ length: 4 }, () => {
      const [from] = trunk[Math.floor(between(6, 48))].part;
      const reach = (foot - from[1]) * between(0.22, 0.62);
      const side = Math.random() < 0.5 ? -1 : 1;
      return way(from, [from[0] + side * reach * between(0.25, 0.75), from[1] + reach], 0.020, 4).map((part, n) => ({ part, width: 0.85 - 0.03 * n, a: 0.62 * (1 - n / 17) }));
    });
    this.bolt = { t: 0, x, strength: between(0.7, 1), lines: Math.random() < 0.72 ? [...trunk, ...arms.flat()] : [] };
  }
  get flash() { const { bolt } = this; return bolt ? [bolt.strength * Math.max(pulse(bolt.t, 0, 1), pulse(bolt.t, 0.2, 0.66)), bolt.x] : [0, 0.5]; }

  // What falls through the air, and in which light. Null on most days.
  falling(look, light) {
    if (!look) return null;
    const { wind } = look;
    const open = ease(0.25, 0.7, look.deck) * this.rest.value; // nothing falls out of a blue sky, also not while one weather turns into the next
    const [rain, snow] = [look.rain * open, look.snow * open];
    const leaves = place.leaves ? within(wind * 1.5 - 0.5) * (1 - within(snow * 3)) * (1 - 0.6 * rain) * this.rest.value : 0;
    if (rain < 0.004 && snow < 0.004 && leaves < 0.03) return null;
    const { deckC, amb, sun, night, town } = light;
    const lit = this.flash[0] * 0.16;
    const day = amb.map((v, i) => v + sun[i]);
    const gusty = 1 + wind * (0.16 * Math.sin(this.fallen * 0.37) + 0.10 * Math.sin(this.fallen * 0.83 + 1));
    return {
      rain, snow, leaves, wind, time: this.fallen, push: this.pushed, slant: (0.04 + 0.40 * wind) * gusty,
      drop: deckC.map((v) => v * 1.06 + 0.010 + lit), leaf: day,
      flake: deckC.map((v, i) => Math.min(1, v * 1.18 + 0.10 * day[i] + 0.045 + night * (0.035 + town * [0.20, 0.165, 0.13][i]))), // the lamps of a town light the snow over it
    };
  }
}
