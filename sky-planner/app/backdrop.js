// Runs the picture and the glass: what to draw, how often, and in which light.
import { Stage } from "../scene/stage.js";
import { Glass } from "../scene/glass.js";
import { Wildlife } from "../scene/wildlife.js";
import { Visitors } from "../scene/visitors.js";
import { drawBolt } from "../scene/lightning.js";
import { PLACES, place, usePlace, cover, sunPlace, GROW } from "../scene/place.js";
import { sunHeight, sunTimes, moonState } from "../lib/sun.js";
import { Spring, stepSprings, anyMoving, onWake, calm } from "./motion.js";
import { Outside } from "./outside.js";

const MINUTE = 60000;
const NO_LIGHT = { deckC: [0, 0, 0], amb: [0, 0, 0], sun: [0, 0, 0], night: 0, town: 0 };

const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// The windows of a town or a fortress: the first ones light up a little before sunset, most are dark by two in the morning, and some are lit again before sunrise.
const EARLY = { city: 2.5, valley: 3.5 }; // degrees of the sun above the horizon
function lamps(now, height, scene, look) {
  const sunAlt = height - (EARLY[scene] ?? 0);
  const date = new Date(now);
  const since = (date.getHours() + date.getMinutes() / 60 + 12) % 24; // hours since noon
  // On a dark day some are lit at noon.
  const gloom = look ? Math.max(0.34 * look.deck * ease(0.3, 0.9, look.heavy), 0.22 * look.fog, 0.2 * ease(0.4, 1, look.smog)) : 0;
  return { on: Math.max(gloom, 0.84 * ease(1.4, -7.5, sunAlt)), bed: 0.74 * ease(10.4, 14.4, since) * (1 - 0.8 * ease(17, 18.8, since)) };
}

export class Backdrop {
  constructor(canvas, surfaces, { onTheme, onPlayed, onStep, onFrame, onSize }) {
    Object.assign(this, { canvas, surfaces, onTheme, onPlayed, onStep, onFrame, onSize, lean: 0, crest: 150 });
    this.city = { lat: 35.69, lng: 51.39 };
    this.theme = "dark";
    this.scene = "lake"; // set by begin(), then changed by travel()
    this.moving = true;
    this.showing = false; // the planner is hidden
    this.covered = false; // a large sheet stands over the picture, and would be blurred anew with every ripple
    this.playing = null; // { now, until, speed } while a whole day is played
    this.ahead = new Spring(0, 1.1, 1); // minutes from now: the sun dragged along its line, or another hour chosen while the planner is hidden
    this.top = new Spring(1, 0.6, 1); // the shade behind the clock and search
    this.fade = new Spring(1, 1.2, 1); // from the picture of one place to the next
    this.wind = new Spring(0, 3, 1); // over the grass of a near hill, while someone can see it
    this.flow = new Spring(1, 4, 1); // the pace of the water: when nobody is there, the lake goes calm and the computer rests
    this.dark = null;
    this.quality = 1;
    this.slow = 0;
    this.time = Math.random() * 300;
    this.rolling = this.time; // the same seconds, but quicker in the wind: for water, mist, smoke and grass
    this.outside = new Outside();
    this.at = this.fullAt = this.bandAt = this.actedAt = 0;
    this.actors = { sky: false, any: false };
    this.live = false;
    this.eyes = new Spring(1, 5, 1); // with everything hidden at night, the picture slowly brightens, as eyes do in the dark
    surfaces.changed = () => this.request();
    onWake(() => this.request());
    document.addEventListener("visibilitychange", () => this.visibility());
    addEventListener("pagehide", () => this.savePoster());
  }

  begin(scene) { this.scene = PLACES[scene] ? scene : "lake"; usePlace(this.scene); }
  async start() {
    this.density = Math.min(devicePixelRatio || 1, 2);
    try {
      const forced = localStorage.getItem("sky:gl");
      this.stage = new Stage(this.canvas);
      this.canvas.addEventListener("webglcontextlost", () => {
        this.live = false;
        document.documentElement.dataset.glass = "css";
        // The graphics driver restarted, or too many tabs are open: take a fresh start.
        if (!this.asleep && (this.revived = (this.revived ?? 0) + 1) < 4) setTimeout(() => this.revive(), 900 * this.revived);
      });
      // Without a graphics chip the picture is drawn once a minute and the browser makes the glass.
      this.simple = this.stage.software && !forced;
      await this.stage.load(this.scene);
      while (this.stage.view.name !== this.scene) await this.stage.go(this.scene); // another place was chosen meanwhile
      this.glass = new Glass(this.stage);
      this.wild = new Wildlife(this.stage);
      this.visitors ??= new Visitors(this.wild);
      this.visitors.wild = this.wild;
      this.live = true;
      this.size = null; // the picture takes the window's size on its first frame
      document.documentElement.dataset.glass = this.simple ? "css" : "gl";
      this.surfaces.scan();
      this.full = true;
      this.request();
    } catch (error) {
      console.info("Sky Planner: showing a still picture.", error.message);
      document.documentElement.dataset.glass = "css";
      document.documentElement.classList.add("flat");
      this.applySky(this.sky(this.now()));
    }
  }

  now() { return this.playing?.now ?? Date.now() + this.ahead.value * MINUTE; }
  get elsewhere() { return Boolean(this.playing) || Math.abs(this.ahead.value) > 0.02; }
  get travelling() { return Boolean(this.playing) || this.ahead.value !== this.ahead.target; }
  resize() {
    this.size = `${innerWidth}x${innerHeight}`;
    // The top of the sun's arc stays just under the clock and search.
    const [scale, , horizon, aspect] = cover(innerWidth, innerHeight, this.lean);
    const row = scale / aspect; // pixels per photo height
    this.rise = Math.max(0.05, (horizon + (place.ridge - place.horizon) * row - this.crest) / row);
    if (this.stage?.picture) {
      Object.assign(this.stage, { lean: this.lean, rise: this.rise });
      this.stage.resize(innerWidth, innerHeight, this.density, this.quality * (this.simple ? 0.5 : 1));
    }
    this.onSize?.();
  }
  // The sun's arc in window pixels, for a part of the day: 0 sunrise, 1 sunset. The picture's own drift is added by drift().
  arc(part) {
    const [scale, centre, horizon, aspect] = cover(innerWidth, innerHeight, this.lean);
    const day = Math.min(1, Math.max(0, part));
    const [x, y] = sunPlace(0, day, this.rise);
    const middle = [innerWidth / 2, innerHeight / 2];
    return [((x + (place.sun[1] - place.sun[0]) * (part - day) - centre) * scale) * GROW + middle[0], (horizon + (y - place.horizon) * (scale / aspect) - middle[1]) * GROW + middle[1]];
  }
  // How far the picture has leaned away from the pointer, in window pixels.
  drift() {
    if (!this.live || this.simple) return [0, 0];
    const [x, y] = this.surfaces.drift();
    return [-x * GROW * innerWidth, y * GROW * innerHeight];
  }
  repaint() { this.full = true; if (!this.live) this.applySky(this.sky(this.now())); this.request(); }
  request() { if (this.raf || document.hidden) return; clearTimeout(this.timer); this.raf = requestAnimationFrame(this.live ? this.frame : this.plain); }
  plain = (at) => {
    this.raf = 0;
    if (this.live) return this.request();
    const seconds = Math.min(0.12, Math.max(0, at - this.at) / 1000);
    this.at = at;
    if (this.size !== `${innerWidth}x${innerHeight}`) this.resize();
    if (this.playing) this.advance(seconds);
    if (this.elsewhere) { if (at - this.fullAt > 200) { this.fullAt = at; this.applySky(this.sky(this.now())); } }
    stepSprings(seconds);
    this.onStep?.();
    if (this.surfaces.stale || this.surfaces.sizing) this.surfaces.measure();
    this.surfaces.apply();
    this.onFrame?.(at);
    if (anyMoving() || this.playing || this.surfaces.sizing) this.request();
  };

  sky(now) {
    const { lat, lng } = this.city;
    const cloudAmt = 0.82 + 0.18 * Math.sin(now / 3.1e6);
    this.outside.aim(now, cloudAmt, this.travelling);
    const look = this.outside.look();
    const times = sunTimes(now, lat, lng);
    const moon = moonState(now, lat, lng);
    const south = lat >= 0 ? 1 : -1; // where the sun travels across the north, morning is on the right
    return {
      times, lat, still: !this.moving, sidereal: moon.sidereal,
      sunAlt: sunHeight(now, lat, lng), sunPart: south > 0 ? (now - times.sunrise) / (times.sunset - times.sunrise) : 1 - (now - times.sunrise) / (times.sunset - times.sunrise),
      moonAlt: moon.height, moonAcross: moon.across * south, moonLit: moon.lit, moonPhase: moon.phase, moonTilt: moon.tilt,
      evening: now > (times.sunrise + times.sunset) / 2, // mist belongs to the morning
      lamps: lamps(now, sunHeight(now, lat, lng), this.scene, look),
      cloudX: ((now / 1000) * 0.000035) % 1, cloudAmt, look, blown: this.outside.blown,
    };
  }
  applySky(sky) {
    this.last = sky;
    this.surfaces.dusk = Math.min(1, Math.max(0, (-1 - sky.sunAlt) / 7));
    this.adapt();
    const dark = this.theme === "dark" || (this.theme !== "light" && sky.sunAlt < -0.4);
    if (dark === this.dark) return;
    const first = this.dark === null;
    this.dark = dark;
    if (first) this.surfaces.night.set(dark ? 1 : 0); else this.surfaces.night.to(dark ? 1 : 0);
    this.onTheme(dark);
  }

  frame = (at) => {
    this.raf = 0;
    if (!this.live) return;
    const gap = Math.max(0, at - this.at);
    const late = this.due ? at - this.due : 0; // how long this frame had to wait for the one before it
    this.due = 0;
    const seconds = Math.min(0.12, gap / 1000);
    this.at = at;
    if (this.size !== `${innerWidth}x${innerHeight}`) { this.resize(); this.full = true; }
    if (this.playing) this.advance(seconds);
    stepSprings(seconds);
    this.onStep?.(); // things that move by themselves go first, so the glass is drawn where they are now
    if (this.surfaces.stale || this.surfaces.sizing) this.surfaces.measure();

    const night = this.last ? this.last.sunAlt < -7 : false;
    const alone = at - this.surfaces.touched > (this.actors.any ? 300000 : 45000) && !this.showing && !this.elsewhere;
    if (this.flow.target !== (alone ? 0 : 1)) this.flow.to(alone ? 0 : 1, { response: alone ? 4 : 1.2 });
    const calmed = this.flow.value < 0.01 && alone;
    const { outside } = this;
    const blowing = outside.on ? outside.parts.wind.value : 0;
    const windy = place.hill && this.moving && !this.simple && !alone && (this.showing || this.actors.any || blowing > 0.15) ? 1 : 0;
    if (this.wind.target !== windy) this.wind.to(windy);
    // Rain and snow go on for five minutes after the last touch, then they thin out and the computer rests.
    const left = at - this.surfaces.touched > 300000 && !this.showing && !this.elsewhere ? 0 : 1;
    if (outside.rest.target !== left) outside.rest.to(left, { response: left ? 1 : 5 });
    if (this.moving) outside.step(seconds, !this.simple && !this.covered && left === 1);
    const falls = Boolean(this.last && !this.simple && this.moving && outside.falling(this.last.look, this.stage.light ?? NO_LIGHT));
    const fullEvery = this.travelling || this.actors.sky || this.fade.value < 1 || outside.bolt ? 24 : outside.changing ? 40 : !this.moving || this.simple || calmed ? MINUTE : Math.min(night ? 180 : 1000, outside.pace);
    const bandEvery = !this.moving || this.simple || calmed || this.covered ? Infinity : this.actors.any ? 28 : document.hasFocus() ? 40 : 90;
    // What falls is drawn on the way to the screen, so only that has to be quick.
    const fallEvery = !falls || this.covered ? Infinity : this.showing ? 0 : alone ? 60 : document.hasFocus() ? 28 : 50;
    const paint = this.full || at - this.fullAt >= fullEvery ? "full" : at - this.bandAt >= bandEvery ? "band" : null;
    if (paint) {
      if (this.moving) {
        const passed = Math.min(0.2, (at - this.bandAt) / 1000) * Math.max(0, this.flow.value);
        this.time = (this.time + passed) % 3600;
        this.rolling = (this.rolling + passed * (1 + 1.5 * blowing)) % 3600;
      }
      this.paint(paint, at);
    }
    if (!this.simple) {
      this.surfaces.apply();
      this.glass.show(this.surfaces.slabs(), this.look(), this.density);
    } else { this.surfaces.apply(); if (paint) this.glass.show([], this.look(), this.density); }
    if (!this.painted) { this.painted = true; document.body.classList.add("painted"); setTimeout(() => this.savePoster(), 1500); }
    this.watchSpeed(gap, falls ? late : 0);
    this.onFrame?.(at);

    if (anyMoving() || this.playing || this.actors.sky || this.surfaces.sizing || fallEvery === 0) this.request();
    else {
      const rest = Math.max(4, Math.min(fullEvery - (performance.now() - this.fullAt), bandEvery - (performance.now() - this.bandAt), fallEvery - (performance.now() - at), MINUTE));
      this.due = performance.now() + rest;
      this.timer = setTimeout(() => this.request(), rest);
    }
  };

  paint(kind, at) {
    const { stage, wild } = this;
    const { width: W, height: H, buffer } = stage.picture;
    if (kind === "full" || !this.last) { this.applySky(this.sky(this.now())); this.fullAt = at; this.full = false; }
    this.bandAt = at;
    const st = this.last;
    const blowing = st.look?.wind ?? 0;
    st.look &&= this.outside.look();
    Object.assign(st, { wind: this.wind.value * (1 + 1.7 * blowing), flow: this.rolling, flash: this.outside.flash });
    const light = stage.draw(st, this.time, kind === "full" ? null : place.moves[blowing > 0.1 ? 2 : this.actors.any || st.wind > 0.01 ? 1 : 0]);
    stage.done();
    const { bolt } = this.outside;
    if (bolt?.lines.length && st.flash[0] > 0.03) drawBolt(stage, bolt.lines.map(({ part, ...line }) => { const [from, to] = part.map(([x, y]) => { const at = stage.spot(x, y); return [at.x, at.y]; }); return { ...line, from, to }; }), st.flash[0] * 1.3);
    // ---- animals
    const cover = stage.cover(W, H);
    const [s, fx] = cover;
    const view = [fx - W / 2 / s, fx + W / 2 / s];
    const since = this.actedAt ? Math.min(0.12, (at - this.actedAt) / 1000) : 0;
    this.actedAt = at;
    this.visitors.scene = stage.view.name;
    const out = this.visitors.update(since, (row) => place.metre?.(row) ?? 1, { now: this.now(), sunrise: st.times.sunrise, sunAlt: st.sunAlt, showing: this.showing, playing: this.elsewhere, still: !this.moving || this.simple, view, lean: this.lean, look: st.look });
    this.actors = { sky: out.sky, any: out.animals.length + out.boats.length > 0 };
    if (out.animals.length || out.birds.length || out.lines.length || out.glows.length || out.boats.length) {
      const around = stage.surroundings(st, light);
      const row = (y) => stage.spot(0.5, y).y;
    const across = (one) => (one.fixed ? (one.x - fx) * s + W / 2 : one.x * W); // `fixed`: it belongs to a spot in the picture
      for (const boat of out.boats) wild.boat({ ...boat, x: across(boat), y: row(boat.row), metre: boat.metre * s }, light, around, Math.min(1, st.lamps.on * 1.4), buffer, W, H);
      for (const animal of out.animals) wild.animal(animal, light, cover, buffer, W, H, around);
      for (const bird of out.birds) wild.fly({ ...bird, px: across(bird), py: row(bird.row), metre: bird.width * s }, light, buffer, W, H, around);
      for (const line of out.lines) wild.streak(line.x0 * W, row(line.row0), line.x1 * W, row(line.row1), line.width * stage.scale, line.colour ?? [0.86, 0.93, 1], line.a, buffer, W, H);
      if (out.glows.length) wild.glows(out.glows.map((lamp) => ({ ...lamp, x: across(lamp), y: row(lamp.row), r: lamp.r * stage.scale })), buffer, W, H);
      if (out.breath.length) wild.breath(out.breath.map((puff) => { const metre = place.metre(puff.row) * s; return [(puff.x - fx) * s + W / 2, row(puff.row) - puff.up * metre, puff.r * metre, puff.a, puff.seed]; }), around.rim.map((v) => v * 1.25), buffer, W, H);
    }
    if (this.fade.value < 1) stage.veil(1 - this.fade.value); else if (stage.before?.width > 1) stage.forget();
    // The frosted copies may be one frame behind the water; nobody can tell, and it halves the work.
    this.turn = !this.turn;
    if (!this.simple && !(this.showing && !anyMoving()) && (kind === "full" || this.actors.any || this.turn)) this.glass.frost();
  }

  look() {
    const st = this.last;
    const [x] = st.sunAlt > -4 ? this.stage.sunAt : st.moonAlt > 0 ? this.stage.moonAt : [0.32];
    const lean = [(x - 0.5) * 2.2 - 0.12, -1];
    const size = Math.hypot(...lean);
    const low = Math.max(0, 1 - Math.abs(st.sunAlt) / 9);
    const cool = st.sunAlt < -8 ? 1 : 0;
    const fall = this.simple || !this.moving ? null : this.outside.falling(st.look, this.stage.light);
    // White words are lost on bright clouds, so the sky darkens a little around the clock.
    const { deckC = [0, 0, 0], shut = 0 } = this.stage.light ?? {};
    const bright = shut * (0.21 * deckC[0] + 0.72 * deckC[1] + 0.07 * deckC[2]);
    const corner = [Math.min(0.7, 1.25 * Math.max(0, 1 - 0.3 / Math.max(bright, 0.01))), this.lean > 0 ? 1 : 0];
    return { fall, corner, gain: this.eyes.value, top: this.top.value, pan: this.simple ? [0, 0] : this.surfaces.drift(), pointer: this.surfaces.light(), light: lean.map((v) => v / size), rim: [1 - 0.10 * cool, 1 - 0.07 * low - 0.04 * cool, 1 - 0.20 * low] };
  }

  // Draws less finely if this computer can't keep up: with a movement, or with the rain.
  watchSpeed(gap, late) {
    const moving = anyMoving() || this.playing || this.actors.sky;
    if ((!moving && !late) || gap > 400 || gap < 4 || (moving && gap > 200)) { this.slow = 0; return; }
    this.slow = (moving ? gap > 27 : late > 36) ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow > 24 && this.quality > 0.45 && !localStorage.getItem("sky:gl")) { this.quality *= 0.78; if (this.quality < 0.65) this.density = Math.min(this.density, 1.5); this.slow = 0; this.resize(); this.full = true; }
  }

  // ---- a whole day in about 50 seconds: quick through the quiet hours, slow at dawn (and the wolf) and at sunset
  play(on) {
    this.playing = on ? { now: Date.now(), until: Date.now() + 24 * 60 * MINUTE, speed: 0 } : null;
    if (!on) this.visitors && (this.visitors.wolf = null, this.visitors.started = false);
    this.repaint();
  }
  advance(seconds) {
    const p = this.playing;
    const { sunrise, sunset } = sunTimes(p.now, this.city.lat, this.city.lng);
    const pace = p.now > sunrise - 85 * MINUTE && p.now < sunrise + 12 * MINUTE ? (97 * MINUTE) / 16
      : p.now > sunset - 40 * MINUTE && p.now < sunset + 30 * MINUTE ? (70 * MINUTE) / 8 : (1273 * MINUTE) / 26;
    p.speed += (pace - p.speed) * Math.min(1, seconds * 4);
    p.now += seconds * p.speed;
    if (p.now >= p.until) { this.play(false); this.onPlayed(); }
  }

  adapt() {
    const night = Math.min(1, Math.max(0, (-7 - this.last.sunAlt) / 6)) * (1 - 0.55 * this.last.moonLit * (this.last.moonAlt > 0 ? 1 : 0));
    const want = 1 + night * (this.scene === "city" ? 0.05 : this.showing ? 0.95 : 0.22); // a lit town needs no help
    if (Math.abs(want - this.eyes.target) < 0.004) return;
    if (this.painted && !this.elsewhere) this.eyes.to(want, { response: this.showing ? 5 : 0.8 }); else this.eyes.set(want);
  }
  // Runs the sun along its way to another hour (null: back to now).
  lookAt(ms) {
    if (this.playing) this.play(false);
    const minutes = ms === null ? 0 : (ms - Date.now()) / MINUTE;
    const far = Math.min(1, Math.abs(minutes - this.ahead.value) / 720);
    if (this.moving && !this.simple && this.live) this.ahead.to(minutes, { response: 1.2 + far * 0.8, damping: 1 }); else this.ahead.set(minutes);
    this.repaint();
  }
  // Fetches a place before it is chosen: someone points at its small picture.
  prepare(scene) { if (this.live && scene !== this.scene) this.stage.prepare(scene).catch(() => {}); }
  // Moves to another place. The old picture stays until the new one is here, then fades into it.
  // Says false when the place could not be opened, and stays where it was.
  async travel(scene) {
    if (scene === this.scene) return true;
    const from = this.scene;
    this.scene = scene;
    if (!this.live) { if (!this.stage?.view) usePlace(scene); this.repaint(); return true; }
    const { stage } = this;
    let failed = false;
    const moved = await stage.go(scene, () => this.scene === scene && this.live && this.stage === stage, () => { if (this.painted) stage.keep(); }).catch(() => { failed = true; });
    if (failed && this.scene === scene && this.live && this.stage === stage) { this.scene = stage.view?.name ?? from; return false; }
    if (!moved) return true; // another choice came in between
    Object.assign(this, { size: null, full: true });
    if (this.visitors) Object.assign(this.visitors, { wolf: null, guest: null, wait: null });
    if (this.moving && !this.simple) this.fade.set(0).to(1, { response: 1.2, damping: 1 });
    this.request();
    setTimeout(() => this.savePoster(), 2200);
    return true;
  }
  // Follows the sun as it is dragged along its arc; let go and time runs back to now.
  drag(minutes) { this.ahead.to(minutes, minutes === 0 ? { response: 1.3, damping: 1 } : { response: 0.16, damping: 1 }); }
  show(on) { this.showing = on; this.top.to(on || this.noTop ? 0 : 1); if (!on) { this.lookAt(null); this.outside.sample = null; } if (this.last) this.adapt(); if (this.visitors) { this.visitors.wait = null; if (!on) this.visitors.guest = null; } this.repaint(); }

  // A small copy of the picture, shown at once the next time a tab opens.
  savePoster() {
    if (!this.live || !this.last) return;
    try {
      const small = document.createElement("canvas");
      small.width = 640;
      small.height = Math.round((640 * innerHeight) / innerWidth);
      this.glass.show([], { ...this.look(), pan: [0, 0] }, this.density);
      small.getContext("2d").drawImage(this.canvas, 0, 0, small.width, small.height);
      localStorage.setItem("sky:poster", small.toDataURL("image/webp", 0.62));
      if (!this.simple) this.glass.show(this.surfaces.slabs(), this.look(), this.density);
    } catch { /* no room for it: the page opens on a plain colour instead */ }
  }

  // A tab left in the background gives its graphics memory back, and takes it again when it is shown.
  visibility() {
    clearTimeout(this.resting);
    if (document.hidden) {
      this.savePoster();
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      clearTimeout(this.timer);
      this.resting = setTimeout(() => { if (!this.live) return; this.live = false; this.asleep = true; this.stage.gl.getExtension("WEBGL_lose_context")?.loseContext(); }, 45000);
      return;
    }
    if (this.asleep) { this.asleep = false; this.revive(); } else { this.at = performance.now(); this.actedAt = 0; this.repaint(); }
  }

  revive() {
    if (this.live || document.hidden) return;
    const fresh = this.canvas.cloneNode(); // a canvas can't get a second context
    this.canvas.replaceWith(fresh);
    this.canvas = fresh;
    this.size = null;
    this.raf = 0;
    this.start();
  }

  // `lean`: the planner's column stands on the right (-1), the left (1) or nowhere (0), and the landscape makes room.
  // `crest`: how far down the sun's arc begins. `top`: whether words stand on the sky and need it a little deeper.
  frameFor({ lean, crest, top }) {
    if (this.lean === lean && this.crest === crest && this.noTop === !top) return;
    Object.assign(this, { lean, crest, noTop: !top });
    this.top.set(top && !this.showing ? 1 : 0);
    this.resize();
    this.repaint();
  }
  // weather: the forecast, or null. open: whether the picture shows it. dirty: whether a city shows its dirty air.
  outdoors(now) {
    if (Object.keys(now).every((name) => this.outside[name] === now[name])) return;
    Object.assign(this.outside, now);
    this.repaint();
  }
  // Another sky to look at while the planner is hidden (null: back to the weather outside).
  under(sample) { this.outside.sample = sample; this.repaint(); }
  set({ city, theme, motion, amount }) {
    if (city) this.city = city;
    if (theme) this.theme = theme;
    if (amount !== undefined) this.surfaces.amount = amount;
    if (motion !== undefined) { this.moving = motion; calm.on = !motion; }
    this.dark = this.last && !this.live ? null : this.dark;
    if (this.live) this.repaint(); else this.applySky(this.sky(this.now()));
  }
}
