// Where things are in each picture, and how the picture covers a window.
// Positions are shares of the picture's width (x) and height (y).
const RAD = Math.PI / 180;
const mix = (a, b, t) => a + (b - a) * t;
const within = (v, a, b) => Math.min(b, Math.max(a, v));

// The picture is shown this much larger than the window, so it can drift a little behind the glass.
export const GROW = 1.016;

// How far above the horizon something at this height in degrees stands, in picture rows.
const climb = ({ f, aspect }, degrees) => (f * aspect * Math.tan(degrees * RAD)) / 0.985;

// Every place has:
//   y0        the row where its land begins, aspect its shape, horizon the row at eye level, f the lens (in picture widths)
//   glow      the row where the sky's colours begin: behind towers or slopes that is higher than the true horizon
//   clouds    the rows the clouds stand between, and how far they are ahead of the lake's, so no two places share a sky
//   cover     [pixels per picture width, the column at the window's centre, the horizon's row in the window, aspect]
//             `lean`: the planner's column stands on the right (-1) or the left (1), so the view moves over to keep the open part in sight
//   ridge     the row where the sun comes up and goes down
//   sun       columns at sunrise and at sunset
//   moon      its lowest and highest place, in degrees
//   moves     the rows that move: [with nobody there, with animals, in the wind]
//   metre     how much of the picture's width one metre takes for something standing on the ground at a row
//   stand     where the wolf stands and howls, and the side it comes from: [column, row, 1 right or -1 left]
//   floor     the row of the ground under a column, where the ground is not flat
//   air       the rows where things fly past
//   skyline   the row where the land begins, at 33 columns from left to right: lightning ends there
const lake = {
  folder: "", y0: 0.4085457271364318, aspect: 1.4992503748125936, horizon: 0.5314842578710645, f: 0.67575, clouds: [0, 0.487256371814093],
  cover(W, H, lean) {
    if (W > H * 1.2) return [Math.max(W * 1.1, 0.95 * this.aspect * H), 0.5 - 0.045 * lean, H * 0.6, this.aspect];
    return [Math.max(W, 0.86 * this.aspect * H), 0.53, H * 0.62, this.aspect];
  },
  sun: [0.3695, 0.7195], moon: [3.2, 19.7], moves: [[0.512, 0.69], [0.505, 0.775], [0.505, 1]],
};
lake.skyline = [0.449, 0.459, 0.466, 0.461, 0.47, 0.456, 0.43, 0.426, 0.428, 0.438, 0.441, 0.452, 0.462, 0.443, 0.438, 0.445, 0.451, 0.442, 0.444, 0.439, 0.429, 0.438, 0.459, 0.467, 0.47, 0.461, 0.439, 0.434, 0.443, 0.453, 0.451, 0.46, 0.465];
lake.glow = lake.horizon;
lake.metre = (row) => (row - lake.horizon) / (lake.aspect * 1.7); // flat land, seen from the height of a person
lake.stand = (lean) => [0.5 - 0.043 * lean, 0.682, 1];
lake.air = { owl: [0.44, 0.475], eagle: [0.23, 0.29], cranes: [0.20, 0.27], meteor: [0.12, 0.26], satellite: [0.12, 0.2] };
lake.ridge = lake.horizon - climb(lake, 4); // where the sun touches the mountains

// The towers stand on the far bank of a river. 5800 columns; the land picture is 2520 rows high, the quay at row 2060 of it.
const city = {
  folder: "city/", aspect: 1.5, f: 0.66,
  cover(W, H) {
    const [spire, quay] = [16, 2060];
    const top = Math.max(96, H * 0.185); // the tip of the tallest tower stands just under the sun's arc
    let one = (H * 0.915 - top) / (quay - spire); // window pixels per picture pixel
    one = Math.max(one, (W * 1.045) / 5800);
    return [one * 5800, 0.5019, within(top + one * (quay - spire), H * 0.86, H * 0.965), this.aspect];
  },
  moon: [9, 27.5],
};
{
  const tall = 5800 / city.aspect;
  const row = (y) => (tall - 2520 + y) / tall;
  Object.assign(city, { y0: row(0), horizon: row(2060), glow: row(1500), ridge: row(1160), clouds: [row(-700), row(1500) - row(-700)], drift: 0.41, sun: [0.374, 0.630], moves: [[row(2056), 1], [row(1950), 1], [row(2056), 1]] });
  city.air = { eagle: [0.33, 0.38], cranes: [0.29, 0.34], gulls: [0.62, 0.70], meteor: [0.27, 0.36], satellite: [0.27, 0.32], plane: [0.28, 0.36], fireworks: [0.40, 0.56] };
  city.river = 0.8985; // where a boat on the river meets the water
  city.skyline = [0.812, 0.838, 0.818, 0.807, 0.81, 0.805, 0.782, 0.789, 0.768, 0.752, 0.601, 0.742, 0.626, 0.629, 0.665, 0.653, 0.425, 0.74, 0.686, 0.591, 0.686, 0.613, 0.766, 0.68, 0.71, 0.705, 0.709, 0.784, 0.786, 0.796, 0.815, 0.831, 0.823];
}

// An old valley: a fortress on its rock between two forests, under a mountain of snow. 3687 columns and 2400 rows; the land begins at row 380.
const valley = {
  folder: "valley/", aspect: 3687 / 2400, y0: 380 / 2400, horizon: 1330 / 2400, f: 0.676, glow: 1000 / 2400, clouds: [-0.03, 0.45], drift: 0.73,
  cover(W, H, lean) {
    if (W > H * 1.2) return [Math.max(W * 1.1, 0.95 * this.aspect * H), 0.5 - 0.045 * lean, H * 0.70, this.aspect];
    return [Math.max(W, 0.8 * this.aspect * H), 0.5, H * 0.70, this.aspect];
  },
  ridge: 905 / 2400, sun: [0.3526, 0.7385], moon: [9, 23.5], moves: [[0.375, 0.6], [0.375, 1], [0.375, 1]],
  leaves: true, // a strong wind brings some from its forests
  fort: [1262 / 3687, 888 / 2400, 900 / 3687, 560 / 2400], // the part of the picture with the fortress: left, top, width, height
};
valley.skyline = [0.244, 0.28, 0.32, 0.356, 0.37, 0.345, 0.333, 0.323, 0.349, 0.377, 0.406, 0.392, 0.357, 0.362, 0.358, 0.322, 0.309, 0.298, 0.308, 0.305, 0.349, 0.391, 0.422, 0.396, 0.38, 0.352, 0.32, 0.292, 0.263, 0.233, 0.207, 0.185, 0.163];
{
  // The near hill is its own picture, ten metres wide: at the right, or turned round at the left when the planner's column stands there.
  const wide = 0.5362, tall = 0.5456 * wide * valley.aspect, rock = [0.336, 0.1262];
  const metre = 0.0993 * wide;
  valley.hill = (lean) => {
    const side = lean > 0 ? -1 : 1;
    const x = 0.5 + side * (lean ? 0.189 : 0.06);
    return { side, left: side > 0 ? x - rock[0] * wide : x - (1 - rock[0]) * wide, top: 0.5809 - rock[1] * tall, wide, tall };
  };
  valley.metre = () => metre;
  valley.stand = (lean) => { const { side } = valley.hill(lean); return [0.5 + side * (lean ? 0.189 : 0.06), 0.5809, side]; };
  // Along the crest: the top of the rock, a step down beside it, then the slope that rises towards the edge. Measured in the hill's own picture.
  const crest = [[0, 0.1262], [0.44, 0.1262], [0.50, 0.131], [0.56, 0.185], [0.604, 0.177], [0.653, 0.171], [0.703, 0.150], [0.753, 0.146], [0.852, 0.140], [1.3, 0.136]];
  valley.floor = (x, lean) => {
    const { left, top, side } = valley.hill(lean);
    const u = side > 0 ? (x - left) / wide : 1 - (x - left) / wide;
    const i = Math.max(1, crest.findIndex(([at]) => at >= u));
    const [[a, from], [b, to]] = [crest[i - 1], crest[i]];
    return top + mix(from, to, within((u - a) / (b - a), 0, 1)) * tall;
  };
  // Mist gathers in the last hours of the night, and is gone once the sun is well up.
  valley.mist = (height, evening) => { const ease = (a, b) => { const t = within((height - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; return ease(-16, -8) * (1 - ease(7, 19)) * (evening ? 0.25 : 1); };
  valley.air = { owl: [0.49, 0.53], eagle: [0.15, 0.21], cranes: [0.11, 0.18], meteor: [0.06, 0.17] };
  // The way over the bridge to the gate, and the places where signal fires stand, in photo pixels.
  valley.bridge = [[1386, 1161], [1752, 1132]];
  valley.gate = [1574, 1602]; // the tower on the bridge, which riders pass through
  valley.beacons = [[1886, 951], [762, 773], [2950, 790], [1386, 853], [2560, 1030]];
}

export const PLACES = { lake, city, valley };
export let place = lake;
export function usePlace(name) { place = PLACES[name] ?? lake; return place; }

export const cover = (W, H, lean = 0) => place.cover(W, H, lean);

// Where the sun stands. `part` is how much of the day has passed: 0 sunrise, 1 sunset. `rise` is the height of its arc in picture rows.
// It comes up from behind the ridge or the roofs at the real sunrise, and goes down behind them at the real sunset.
export function sunPlace(height, part, rise) {
  const [from, to] = place.sun;
  const x = mix(from, to, part);
  if (part >= 0 && part <= 1) return [x, place.ridge - rise * Math.sin(Math.PI * part)];
  const beyond = 0.227 * (to - from); // it still moves a little below the ridge
  return [within(x, from - beyond, to + beyond), place.ridge + climb(place, 4) - climb(place, 4 + Math.max(height, -20) * 0.9)];
}
export function moonPlace(height, across) {
  const [low, high] = place.moon;
  const shown = height < 0 ? low + height * 0.7 : low + (high - low) * (1 - Math.exp(-height / 26));
  const x = 0.5 + 0.36 * within(across, -1.15, 1.15);
  return [x, place.horizon - (place.f * place.aspect * Math.tan(shown * RAD)) / Math.cos(Math.atan((x - 0.5) / place.f))];
}
