// Who is out there. Before sunrise a wolf comes and howls, where there are wolves. With the planner hidden, others pass by:
// only ones that belong to that place and that hour, never the same one twice in a row.
import { place } from "./place.js";
const MINUTE = 60000;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const between = (a, b) => a + Math.random() * (b - a);
const side = () => (Math.random() < 0.5 ? -1 : 1);

// An animal on the ground: walks to places, turns, and changes smoothly from one movement to the next.
class Walker {
  constructor(kind, wild, { x, y, yaw, size = 1, grass, coat, pace = 1, lean = 0 }) {
    Object.assign(this, { kind, wild, x, y, yaw, size, grass, coat, pace, lean, clip: null, t: 0, from: null, fromT: 0, blend: 1, steps: [], alpha: 1 });
  }
  play(clip, rate = 1) {
    if (this.clip === clip) { this.rate = rate; return; }
    if (this.clip) Object.assign(this, { from: this.clip, fromT: this.t, blend: 0 });
    Object.assign(this, { clip, t: clip === "howl" ? 0 : Math.random(), rate });
  }
  then(...steps) { this.steps.push(...steps); return this; }
  // metre: screen widths per metre at this spot
  step(dt, metre) {
    this.t += dt * (this.rate ?? 1);
    if (this.from) { this.fromT += dt; this.blend = Math.min(1, this.blend + dt / 0.45); if (this.blend >= 1) this.from = null; }
    const now = this.steps[0];
    if (!now) return false;
    if (now.to !== undefined) {
      const way = Math.sign(now.to - this.x) || 1;
      const face = way * (now.turn ?? 84);
      const off = face - this.yaw;
      this.yaw += Math.sign(off) * Math.min(Math.abs(off), dt * 105);
      this.play(now.clip ?? "walk", this.pace);
      const speed = (this.wild.meta?.[this.kind]?.clips[now.clip ?? "walk"]?.speed ?? 0.7) * this.pace * this.size;
      this.x += way * speed * metre * dt * Math.max(0, Math.cos(((this.yaw - face) * Math.PI) / 180)) * Math.abs(Math.sin((face * Math.PI) / 180));
      if ((now.to - this.x) * way <= 0) this.steps.shift();
    } else {
      this.play(now.clip);
      now.left ??= now.for;
      now.left -= dt;
      if (now.left <= 0) this.steps.shift();
    }
    return true;
  }
  draw(out) {
    const jaw = this.clip === "howl" ? this.wild.meta?.[this.kind]?.clips.howl.jaw : null;
    const open = jaw ? jaw[Math.min(jaw.length - 1, Math.floor(this.t * 15))] ?? 0 : 0;
    if (place.floor) this.y = place.floor(this.x, this.lean);
    out.animals.push({ kind: this.kind, x: this.x, y: this.y, yaw: this.yaw, size: this.size, grass: this.grass, coat: this.coat, alpha: this.alpha, clip: this.clip ?? "idle", t: this.t, from: this.from, fromT: this.fromT, blend: this.blend, jaw: open });
    return open;
  }
}

const HOWL = 11;

class Wolf {
  constructor(wild, arriving, view = [0, 1], lean = 0) {
    this.wild = wild;
    const [spot, y, side] = place.stand(lean); // in the open, away from the planner's cards
    this.exit = side > 0 ? view[1] + 0.06 : view[0] - 0.06;
    const from = side > 0 ? Math.min(spot + 0.2, this.exit) : Math.max(spot - 0.2, this.exit);
    this.walker = new Walker("wolf", wild, { y, lean, x: arriving ? from : spot, yaw: side * (arriving ? -84 : -78), grass: place.floor ? 0 : undefined });
    if (arriving) this.walker.then({ to: spot, turn: 82 });
    this.walker.then({ clip: "idle", for: arriving ? 2.5 : 3 }, { clip: "howl", for: HOWL });
    this.puffs = [];
    this.leaving = false;
  }
  leave() {
    if (this.leaving) return;
    this.leaving = true;
    this.walker.steps = [{ clip: "idle", for: 0.6 }, { to: this.exit }];
  }
  step(dt, metre, out, still) {
    const w = this.walker;
    if (still) { w.play("howl"); w.t = 5.2; w.blend = 1; w.from = null; w.draw(out); return true; }
    if (!w.steps.length) {
      if (this.leaving) return false;
      w.then({ clip: "idle", for: between(12, 22) });
      if (Math.random() < 0.35 && !place.floor) w.then({ clip: "drink", for: 6 }, { clip: "idle", for: 4 });
      w.then({ clip: "howl", for: HOWL });
    }
    w.step(dt, metre);
    const open = w.draw(out);
    // breath in the cold air
    this.since = (this.since ?? 0) + dt;
    if (open > 0.35 && this.since > 0.17) { this.since = 0; const way = Math.sign(w.yaw) || -1; this.puffs.push({ x: w.x + way * 0.31 * metre, y: 1.16, age: 0, seed: Math.random() * 40, way }); }
    this.puffs = this.puffs.filter((puff) => (puff.age += dt) < 1.9);
    for (const p of this.puffs) { const a = p.age / 1.9; out.breath.push({ x: p.x + p.way * 0.10 * a * metre, row: w.y, up: p.y + 0.34 * Math.sqrt(a), r: 0.05 + 0.20 * a, a: 0.34 * (1 - a) * ease(0, 0.12, a) * (w.alpha), seed: p.seed + a * 0.8 }); }
    return true;
  }
}

// ---- visitors while the planner is hidden ----
const GUESTS = {
  owl(wild) {
    const way = side(); const long = between(10, 13); const row = between(...place.air.owl); const wave = Math.random() * 6; let t = 0;
    return { needs: [], sky: true, step(dt, metre, out) {
      t += dt; const u = t / long; const beat = (t + wave) % 3.8; const flying = ease(0, 0.2, beat) * (1 - ease(1.5, 1.9, beat));
      const x = way > 0 ? lerp(-0.09, 1.09, u) : lerp(1.09, -0.09, u);
      out.birds.push({ kind: "owl", x, row: row + 0.016 * Math.sin(t * 0.9 + wave) + 0.05 * (u - 0.5) ** 2, width: 0.044, yaw: way * (74 + 8 * Math.sin(t * 0.5)), roll: way * 7 * Math.sin(t * 0.7 + 1), view: 5, flap: lerp(0.14, 0.18 + 0.66 * Math.sin(t * 17), flying), wrist: flying * -0.24 * Math.cos(t * 17) });
      return u < 1;
    } };
  },
  eagle() {
    const way = side(); const long = 48; const row = between(...place.air.eagle); let t = 0;
    return { needs: [], sky: true, step(dt, metre, out) {
      t += dt; const u = t / long; const turn = (t / 11.5) * 2 * Math.PI * way; const near = Math.sin(turn);
      const beat = t % 13; const flying = ease(0, 0.4, beat) * (1 - ease(1.6, 2.1, beat));
      out.birds.push({ kind: "eagle", x: (way > 0 ? lerp(-0.1, 1.1, u) : lerp(1.1, -0.1, u)) + 0.055 * Math.cos(turn), row: row - 0.014 * near, width: 0.0145 * (1 + 0.10 * near), yaw: (-turn * 180) / Math.PI + (way > 0 ? 0 : 180), roll: way * -26, view: 24, flap: lerp(0.13, 0.15 + 0.5 * Math.sin(t * 11), flying), haze: 0.10 });
      return u < 1;
    } };
  },
  cranes() {
    const way = side(); const long = 36; const row = between(...place.air.cranes); const count = 7 + Math.floor(Math.random() * 4); let t = 0;
    const flock = Array.from({ length: count }, (_, i) => { const arm = i % 2 ? 1 : -1; const place = Math.ceil(i / 2); return { back: place * 0.0125 + Math.random() * 0.003, down: arm * place * 0.0056 + Math.random() * 0.002, lag: place * 0.4 + Math.random() * 0.6 }; });
    return { needs: [], sky: true, step(dt, metre, out) {
      t += dt; const u = t / long; const lead = way > 0 ? lerp(-0.06, 1.2, u) : lerp(1.06, -0.2, u);
      for (const bird of flock) out.birds.push({ kind: "crane", x: lead - way * bird.back, row: row - 0.03 * u + bird.down + 0.0018 * Math.sin(t * 1.3 + bird.lag), width: 0.0082, yaw: way * 80, view: 22, flap: 0.12 + 0.62 * Math.sin(t * 11 - bird.lag), wrist: -0.18 * Math.cos(t * 11 - bird.lag), haze: 0.30 });
      return u < 1;
    } };
  },
  meteor() {
    const streaks = Array.from({ length: 1 + Math.floor(Math.random() * 3) }, (_, i) => { const way = side(); return { at: i * between(1.2, 3.4), life: between(0.55, 0.95), x: between(0.2, 0.8), row: between(...place.air.meteor), dx: way * between(0.08, 0.17), dy: between(0.03, 0.09), bright: between(0.6, 1) }; });
    const end = Math.max(...streaks.map((s) => s.at + s.life)) + 0.4; let t = 0;
    return { needs: [], sky: true, step(dt, metre, out) {
      t += dt;
      for (const s of streaks) { const u = (t - s.at) / s.life; if (u <= 0 || u >= 1.35) continue; const head = Math.min(1, u); const tail = Math.max(0, u - 0.42); out.lines.push({ x0: s.x + s.dx * tail, row0: s.row + s.dy * tail, x1: s.x + s.dx * head, row1: s.row + s.dy * head, width: 1.5, a: s.bright * ease(0, 0.12, u) * (1 - ease(0.8, 1.35, u)) }); }
      return t < end;
    } };
  },
  satellite() {
    const way = side(); const long = 26; const row = between(...place.air.satellite); let t = 0;
    return { needs: [], sky: true, step(dt, metre, out) {
      t += dt; const u = t / long; const x = way > 0 ? lerp(0.05, 0.9, u) : lerp(0.95, 0.1, u); const r = row + 0.09 * u;
      out.lines.push({ x0: x, row0: r, x1: x + 0.0003, row1: r, width: 1.7, a: 0.66 * ease(0, 0.12, u) * (1 - ease(0.82, 1, u)) });
      return u < 1;
    } };
  },
  fox(wild, [l, r], lean) {
    if (place.floor) return onHill("fox", wild, [l, r], lean, [{ clip: "look", for: 3.2 }, { clip: "sniff", for: 4 }, { clip: "look", for: 2.4 }], { pace: 1.6 });
    const way = side(); const stop = lerp(l, r, between(0.42, 0.6)); const [from, to] = way > 0 ? [l - 0.05, r + 0.06] : [r + 0.05, l - 0.06];
    const fox = new Walker("fox", wild, { x: from, y: 0.7, yaw: way * 84, pace: 1.7, grass: 0.9 });
    fox.then({ to: stop }, { clip: "look", for: 3.6 }, { clip: "sniff", for: 4 }, { clip: "look", for: 2 }, { to });
    return { needs: ["fox"], step: (dt, metre, out) => { const on = fox.step(dt, metre(fox.y)); fox.draw(out); return on; } };
  },
  stag(wild, [l, r], lean) {
    if (place.floor) return onHill("stag", wild, [l, r], lean, [{ clip: "look", for: 7 }, { clip: "graze", for: 8 }, { clip: "look", for: 5 }], { pace: 1.1, back: 0.07 });
    const stop = Math.max(0.45, lerp(l, r, between(0.5, 0.62)));
    const stag = new Walker("stag", wild, { x: r + 0.06, y: 0.658, yaw: -84, pace: 1.1, grass: 0.5 });
    stag.then({ to: stop, turn: 78 }, { clip: "look", for: 5 }, { clip: "graze", for: 11 }, { clip: "look", for: 4 }, { to: r + 0.07 });
    return { needs: ["stag"], step: (dt, metre, out) => { const on = stag.step(dt, metre(stag.y)); stag.draw(out); return on; } };
  },
  horses(wild, [l, r]) {
    const way = side(); const count = 4 + Math.floor(Math.random() * 3);
    const coats = [[1, 1, 1], [0.62, 0.52, 0.46], [1.5, 1.35, 1.15], [0.34, 0.30, 0.30], [1.15, 0.86, 0.66], [0.8, 0.8, 0.86]];
    const herd = Array.from({ length: count }, (_, i) => new Walker("horse", wild, { x: (way > 0 ? l - 0.04 : r + 0.04) - way * (i * 0.034 + Math.random() * 0.018), y: 0.5655 + (i % 3) * 0.0016, yaw: way * 86, size: between(0.92, 1.05), pace: between(1.16, 1.24), grass: 0.5, coat: coats[i % coats.length] }).then({ to: way > 0 ? r + 0.06 : l - 0.06, clip: "gallop", turn: 86 }));
    herd.sort((a, b) => a.y - b.y);
    return { needs: ["horse"], step(dt, metre, out) { let on = false; for (const horse of herd) { on = horse.step(dt, metre(horse.y)) || on; horse.draw(out); } return on; } };
  },
  // ---- over the old valley
  crows() {
    const way = side(); const long = 44; const flock = Array.from({ length: 9 + Math.floor(Math.random() * 5) }, () => ({ far: between(0.020, 0.062), high: between(-0.030, 0.022), pace: between(5.2, 8.4), at: Math.random() * 7, beat: between(9, 12) })); let t = 0;
    return { needs: [], sky: true, step(dt, metre, out) {
      t += dt; const here = ease(0, 5, t) * (1 - ease(long - 6, long, t)); const [x, row] = [1890 / 3687, 962 / 2400];
      for (const bird of flock) {
        const turn = (t / bird.pace) * 2 * Math.PI * way + bird.at; const away = 1 + (1 - here) * 9;
        const glide = Math.sin(t * 0.8 + bird.at * 3) > 0.35;
        out.birds.push({ fixed: true, kind: "eagle", x: x + way * (1 - here) * -0.5 + Math.cos(turn) * bird.far * Math.min(away, 1.6), row: row + bird.high - 0.05 * (1 - here) + Math.sin(turn) * 0.010, width: 0.0031, yaw: (-turn * 180) / Math.PI + (way > 0 ? 0 : 180), roll: way * -18, view: 14, dark: 1, flap: glide ? 0.16 : 0.12 + 0.55 * Math.sin(t * bird.beat + bird.at), haze: 0.10 });
      }
      return t < long;
    } };
  },
  // Riders with torches cross the bridge, and the gate takes them in.
  riders() {
    const [[ax, ay], [bx, by]] = place.bridge; const [door, beyond] = place.gate; const long = 34; const count = 5 + Math.floor(Math.random() * 5); let t = 0;
    const riders = Array.from({ length: count }, (_, i) => ({ at: i * between(1.0, 1.5) + (i % 3 === 2 ? 0.9 : 0), seed: Math.random() * 90, r: between(1.1, 1.5) }));
    return { needs: [], sky: true, step(dt, metre, out) {
      t += dt;
      for (const one of riders) { const u = (t - one.at) / long; if (u <= 0 || u >= 1) continue; const flame = 0.8 + 0.2 * Math.sin(t * 13 + one.seed) * Math.sin(t * 7.3 + one.seed * 2); const x = lerp(ax, bx, u); const seen = 1 - ease(door - 2, door + 2, x) * (1 - ease(beyond - 2, beyond + 2, x)); out.glows.push({ fixed: true, x: x / 3687, row: (lerp(ay, by, u) + 0.5 * Math.sin(t * 6 + one.seed)) / 2400, r: one.r, colour: [1, 0.50, 0.16], a: 1.1 * flame * seen * ease(0, 0.03, u) * (1 - ease(0.97, 1, u)) }); }
      return t < long + riders.at(-1).at;
    } };
  },
  // Rare: a signal fire on the keep, answered from peak to peak.
  beacons() {
    const fires = place.beacons.map(([x, y], i) => ({ x: x / 3687, row: y / 2400, at: i * 5.5 + (i ? 3 : 0), size: [1.9, 1, 1.12, 0.72, 0.8][i], seed: i * 17 })); const long = 74; let t = 0;
    return { needs: [], sky: true, step(dt, metre, out) {
      t += dt;
      for (const fire of fires) {
        const on = ease(fire.at, fire.at + 3.2, t) * (1 - ease(long - 14 + fire.at * 0.35, long - 7 + fire.at * 0.35, t)); if (on <= 0) continue;
        const burst = 1 + 0.9 * ease(fire.at + 0.4, fire.at + 1.6, t) * (1 - ease(fire.at + 1.6, fire.at + 5, t));
        const flame = 0.82 + 0.13 * Math.sin(t * 9.1 + fire.seed) + 0.11 * Math.sin(t * 15.7 + fire.seed * 2) + 0.08 * Math.sin(t * 4.3 + fire.seed);
        const size = fire.size * burst; const sway = Math.sin(t * 5.3 + fire.seed);
        const tongue = (r, up, lean, colour, a) => out.glows.push({ fixed: true, x: fire.x + lean * sway, row: fire.row - up * fire.size * flame, r: r * size, colour, a: a * on * flame });
        tongue(2.6, 0, 0, [1, 0.50, 0.16], 1.5); tongue(2.0, 0.0019, 0.00012, [1, 0.42, 0.11], 1.15); tongue(1.3, 0.0040, 0.00022, [1, 0.33, 0.07], 0.8); // a small flame with a tip
        tongue(20, -0.002, 0, [1, 0.36, 0.10], 0.11); // its light on the smoke
      }
      return t < long + 4;
    } };
  },
  // ---- over the city
  plane(wild, view, lean, { dark }) {
    const way = side(); const long = dark ? 46 : 70; const row = between(...place.air.plane); const fall = between(-0.02, 0.03); let t = 0;
    return { needs: [], sky: true, step(dt, metre, out) {
      t += dt; const u = t / long; const at = (k) => (way > 0 ? lerp(0.02, 1.0, k) : lerp(0.98, 0.0, k)); const x = at(u), r = row + fall * u;
      if (dark) {
        const strobe = (t % 1.25 < 0.07 || (t + 1.07) % 1.25 < 0.05) ? 1 : 0; const red = (t + 0.6) % 1.4 < 0.16 ? 1 : 0;
        out.glows.push({ x, row: r, r: 1.9, colour: [1, 0.93, 0.80], a: 0.75 });
        if (strobe) out.glows.push({ x: x - way * 0.0012, row: r, r: 4.6, colour: [0.92, 0.96, 1], a: 1.5 });
        if (red) out.glows.push({ x: x + way * 0.0008, row: r + 0.0006, r: 3.4, colour: [1, 0.12, 0.08], a: 1.1 });
      } else {
        const tail = Math.max(0, u - 0.16);
        out.lines.push({ x0: at(tail), row0: row + fall * tail, x1: at(Math.max(tail, u - 0.004)), row1: row + fall * u, width: 1.7, a: 0.62 * ease(0, 0.1, u), colour: [1, 1, 1] }, { x0: at(Math.max(tail, u - 0.05)), row0: row + fall * u, x1: at(Math.max(tail, u - 0.004)), row1: row + fall * u, width: 1.0, a: 0.5, colour: [1, 1, 1] });
        out.glows.push({ x, row: r, r: 1.5, colour: [1, 1, 1], a: 0.8 });
      }
      return u < 1;
    } };
  },
  ferry() {
    const way = side(); const long = 54; let t = 0;
    return { needs: ["ferry"], step(dt, metre, out) {
      t += dt; const u = t / long;
      out.boats.push({ x: way > 0 ? lerp(-0.07, 1.07, u) : lerp(1.07, -0.07, u), row: place.river + 0.0004 * Math.sin(t * 1.1), metre: 0.00152, way, t });
      return u < 1;
    } };
  },
  gulls() {
    const way = side(); const long = 30; const row = between(...place.air.gulls); let t = 0;
    const flock = Array.from({ length: 5 + Math.floor(Math.random() * 6) }, (_, i) => ({ back: i * between(0.010, 0.022), row: between(-0.022, 0.022), seed: Math.random() * 9, beat: between(6.4, 8.2) }));
    return { needs: [], sky: true, step(dt, metre, out) {
      t += dt; const u = t / long; const lead = way > 0 ? lerp(-0.05, 1.35, u) : lerp(1.05, -0.35, u);
      for (const bird of flock) { const beat = (t * 0.31 + bird.seed) % 3; const flying = ease(0, 0.3, beat) * (1 - ease(1.7, 2.2, beat)); out.birds.push({ kind: "gull", x: lead - way * bird.back, row: row + bird.row + 0.006 * Math.sin(t * 0.7 + bird.seed), width: 0.0125, yaw: way * (78 + 12 * Math.sin(t * 0.4 + bird.seed)), roll: way * 12 * Math.sin(t * 0.6 + bird.seed), view: 10, flap: lerp(0.16, 0.14 + 0.52 * Math.sin(t * bird.beat + bird.seed), flying), wrist: flying * -0.20 * Math.cos(t * bird.beat + bird.seed), haze: 0.06 }); }
      return u < 1;
    } };
  },
  // On the nights that ask for it, and now and then for no reason at all.
  fireworks(wild, view, lean) {
    const HUES = [[1, 0.72, 0.36], [0.55, 0.80, 1], [1, 0.42, 0.34], [0.62, 1, 0.70], [0.86, 0.62, 1], [1, 0.95, 0.86]];
    const middle = 0.5 - 0.02 * lean; const shells = []; let at = 0.4;
    for (let i = 0; i < 15; i++) {
      const big = i > 11 || Math.random() < 0.3; const hue = HUES[Math.floor(Math.random() * HUES.length)]; const second = Math.random() < 0.35 ? HUES[Math.floor(Math.random() * HUES.length)] : hue; const willow = Math.random() < 0.28;
      const rays = Array.from({ length: big ? 120 : 84 }, () => { const z = Math.random() * 2 - 1, a = Math.random() * 2 * Math.PI, k = Math.sqrt(1 - z * z); return { x: k * Math.cos(a), y: k * Math.sin(a) * 0.98, speed: between(0.86, 1.04), hue: Math.random() < 0.5 ? hue : second, tw: Math.random() * 9 }; });
      shells.push({ at, x: middle + side() * between(0.075, 0.25), row: between(...place.air.fireworks) - (big ? 0.03 : 0), from: between(-0.012, 0.012), size: big ? between(0.088, 0.112) : between(0.046, 0.070), life: willow ? 3.3 : between(1.9, 2.4), fall: willow ? 0.050 : 0.022, willow, hue: willow ? [1, 0.74, 0.40] : hue, rays });
      at += i > 11 ? between(0.18, 0.5) : between(0.7, 2.5);
    }
    const end = Math.max(...shells.map((s) => s.at + 1.3 + s.life)) + 0.6; let t = 0;
    return { needs: [], sky: true, step(dt, metre, out) {
      t += dt; const flat = place.aspect * (view[1] - view[0]); const quay = place.horizon;
      const both = (line, mirrored) => { out.lines.push(line); if (!mirrored) return; const deep = (row) => quay + (quay - row) * 0.16 + 0.004; out.lines.push({ ...line, row0: deep(line.row0), row1: deep(line.row1), width: 3.4, a: line.a * 0.34 }); };
      for (const s of shells) {
        const up = (t - s.at) / 1.3;
        if (up > 0 && up < 1) { const k = 1 - (1 - up) ** 2.1, before = 1 - (1 - Math.max(0, up - 0.10)) ** 2.1; out.lines.push({ x0: s.x + s.from * (1 - before), row0: lerp(quay - 0.02, s.row, before), x1: s.x + s.from * (1 - k), row1: lerp(quay - 0.02, s.row, k), width: 1.6, a: 0.8 * (1 - up * 0.6), colour: [1, 0.80, 0.55] }); }
        const age = t - s.at - 1.3; if (age <= 0 || age >= s.life) continue;
        const u = age / s.life; const reach = (v) => 1 - Math.exp(-v * 4.6); const now = reach(u), then = reach(Math.max(0, u - (s.willow ? 0.24 : 0.12)));
        if (age < 0.5) out.glows.push({ x: s.x, row: s.row, r: 150 * s.size / 0.05, colour: s.hue, a: 0.42 * (1 - age / 0.5) ** 2 }, { x: s.x, row: s.row, r: 9, colour: s.hue, a: 1.4 * (1 - age / 0.5) ** 3 });
        const dim = (1 - ease(0.45, 1, u)) * (u < 0.05 ? 1.4 : 1);
        for (const [i, ray] of s.rays.entries()) { const glint = u > 0.55 && !s.willow ? 0.55 + 0.45 * Math.sin(t * 34 + ray.tw * 7) : 1; const spot = (v, k) => [s.x + ray.x * s.size * ray.speed * k, s.row + (ray.y * s.size * ray.speed * k + s.fall * v * v) * flat]; const [x0, row0] = spot(Math.max(0, u - 0.12), then), [x1, row1] = spot(u, now); both({ x0, row0, x1, row1, width: s.willow ? 1.7 : 1.9, a: (s.willow ? 1.05 : 1.45) * dim * glint, colour: s.willow ? [1, 0.74, 0.42] : ray.hue }, i % 3 === 0); }
      }
      return t < end;
    } };
  },
};
// An animal walks along the crest of the near hill, stops for a while beside the rock, and goes back the way it came.
function onHill(kind, wild, [l, r], lean, stay, { pace, back = 0.06 }) {
  const [spot, y, side_] = place.stand(lean); const away = side_ > 0 ? r + back : l - back;
  const stop = lerp(spot, side_ > 0 ? r : l, kind === "stag" ? 0.44 : 0.10);
  const animal = new Walker(kind, wild, { x: away, y, lean, yaw: side_ * -84, pace, grass: kind === "stag" ? 0.62 : 0.5 });
  animal.then({ to: stop, turn: 80 }, ...stay, { to: away });
  return { needs: [kind], step: (dt, metre, out) => { const on = animal.step(dt, metre(y)); animal.draw(out); return on; } };
}
const HOURS = {
  lake: {
    night: { owl: 3, fox: 3, meteor: 3, satellite: 2 },
    edge: { cranes: 3, stag: 3, owl: 2, horses: 2 },
    day: { eagle: 4, cranes: 2, horses: 3, fox: 1, stag: 1 },
  },
  city: {
    night: { ferry: 3, plane: 4, satellite: 2, meteor: 1, fireworks: 0.12 },
    edge: { ferry: 3, gulls: 3, plane: 2, cranes: 1 },
    day: { ferry: 3, gulls: 3, plane: 3, eagle: 1, cranes: 1 },
  },
  valley: {
    night: { owl: 3, riders: 3, meteor: 2, fox: 2, beacons: 0.35 },
    edge: { crows: 3, cranes: 2, stag: 3, owl: 2, riders: 1 },
    day: { eagle: 4, crows: 3, cranes: 2, fox: 2 },
  },
};
// Who stays at home in which weather. Clouds hide the stars and what flies above them, and nothing with wings likes a storm.
function outdoors(names, look) {
  if (!look) return names;
  const { cloud, deck, fog, smog, rain, snow, wind, storm } = look;
  const hidden = deck > 0.35 || cloud > 0.9 || fog > 0.3 || smog > 0.45; // the sky above the clouds
  const blind = fog > 0.45 || smog > 0.75;
  const wet = rain > 0.2 || snow > 0.5;
  const wild = storm > 0.3 || rain > 0.75;
  const away = {
    meteor: hidden, satellite: hidden, plane: deck > 0.35 || fog > 0.3 || snow > 0.2, fireworks: blind || wet || wild, beacons: blind || wet, riders: wild,
    owl: wet || fog > 0.6 || wind > 0.7, eagle: wet || blind || wind > 0.8, cranes: wet || blind || wind > 0.75, crows: wild || blind || rain > 0.4, gulls: wild || blind || rain > 0.5,
    fox: wild, stag: wild, horses: wild || blind,
  };
  return Object.fromEntries(Object.entries(names).filter(([name]) => !away[name]));
}
// The evenings of the new year: 31 December and Nowruz.
function festive(now) {
  const date = new Date(now); const evening = new Date(now - 4 * 60 * MINUTE); // until four in the morning it is still the same night
  const [month, day] = [evening.getMonth() + 1, evening.getDate()];
  return (date.getHours() >= 17 || date.getHours() < 4) && ((month === 12 && day === 31) || (month === 3 && (day === 20 || day === 21)));
}
export const GUEST_NAMES = Object.keys(GUESTS);

export class Visitors {
  constructor(wild) {
    this.wild = wild;
    this.scene = "lake";
    this.wolf = null;
    this.guest = null;
    this.last = null;
    this.wait = null;
    this.started = false;
    this.awake = 0; // seconds since the page opened
    this.seen = []; // who came by while the planner was hidden, and when
  }
  ready(names) { return names.every((name) => { if (this.wild.kind[name]) return true; this.wild.load(name).catch(() => {}); return false; }); }

  // Starts the next visitor right away (used when testing).
  call(name, now = Date.now()) { this.guest = { ...GUESTS[name](this.wild, this.view ?? [0, 1], this.lean, { dark: this.dark }), name }; }

  // dt in seconds; metre(row) gives screen widths per metre on the ground at a row of the photo.
  update(dt, metre, { now, sunrise, sunAlt, showing, playing, still, view, lean = 0, look = null }) {
    this.view = view;
    this.lean = lean;
    this.awake += dt;
    this.dark = sunAlt < -7;
    const out = { animals: [], birds: [], lines: [], glows: [], boats: [], breath: [], sky: false };
    // ---- the wolf, from 75 minutes before sunrise until just after it
    const early = now > sunrise - 75 * MINUTE;
    const due = early && now < sunrise + 6 * MINUTE && Boolean(place.stand);
    if (due || this.wolf) {
      if (this.ready(["wolf"])) {
        if (!this.wolf && due) { this.wolf = new Wolf(this.wild, this.awake > 6 && !playing && !still, view, lean); if (playing) this.wolf.walker.steps.shift(); }
        if (this.wolf && !due && !playing) this.wolf.leave();
        if (this.wolf && playing) this.wolf.walker.alpha = ease(sunrise - 75 * MINUTE, sunrise - 66 * MINUTE, now) * (1 - ease(sunrise + 2 * MINUTE, sunrise + 7 * MINUTE, now));
        if (this.wolf && (playing && !due || !this.wolf.step(dt, metre(this.wolf.walker.y), out, still))) this.wolf = null;
      }
    }
    this.started = true;
    // ---- one guest at a time while the planner is hidden
    if (showing && !playing && !still) {
      this.wait ??= between(4, 8);
      if (!this.guest) {
        this.wait -= dt;
        if (this.wait <= 0) {
          const hours = outdoors(HOURS[this.scene][sunAlt < -7 ? "night" : sunAlt < 3 ? "edge" : "day"], look && this.scene !== "city" ? { ...look, smog: 0 } : look);
          if (hours.fireworks && festive(now)) hours.fireworks = 14;
          delete hours[this.last];
          if (this.wolf) { delete hours.fox; delete hours.stag; }
          const names = Object.keys(hours);
          let left = Math.random() * Object.values(hours).reduce((a, b) => a + b, 0);
          if (names.length) {
            this.last = names.find((name) => (left -= hours[name]) <= 0) ?? names[0];
            this.guest = { ...GUESTS[this.last](this.wild, view, lean, { dark: this.dark }), name: this.last };
          } else { this.last = null; this.wait = between(20, 40); } // nobody goes out in this: look again later
        }
      }
    } else if (!this.guest) this.wait = null;
    if (this.guest && this.ready(this.guest.needs)) {
      out.sky = Boolean(this.guest.sky);
      if (!this.guest.step(dt, metre, out)) { this.seen.push({ name: this.guest.name, at: now }); this.guest = null; this.wait = between(50, 140); }
    }
    return out;
  }
}
