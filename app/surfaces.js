// The glass widgets as things you can touch. Each one keeps its page element and its slab of glass moving together.
import { Spring, calm } from "./motion.js";

// edge and bend: how wide the rounded rim is and how strongly it bends the landscape. clear: how sharp the middle is.
// light and dark: how much colour lies over it. grow: how it swells under a finger. lift: how it rises under the pointer.
const KINDS = {
  card: { edge: 13, bend: 30, clear: 0.10, light: 0.60, dark: 0.70, drop: 14, blur: 38, grow: 0, rest: 0.62 },
  widget: { edge: 11, bend: 26, clear: 0.10, light: 0.58, dark: 0.70, drop: 10, blur: 28, grow: 0.022, lift: 1.012, rest: 0.62 },
  tile: { edge: 13, bend: 30, clear: 0.12, light: 0.48, dark: 0.66, drop: 7, blur: 20, grow: 0.08, lift: 1.045, rest: 0.46 },
  bar: { edge: 11, bend: 26, clear: 0.10, light: 0.54, dark: 0.68, drop: 9, blur: 26, grow: 0.014, rest: 0.55 },
  lens: { edge: 15, bend: 44, clear: 0.86, light: 0.10, dark: 0.16, drop: 5, blur: 14, grow: 0, rest: 1, bright: true },
};
// People who ask their computer for less transparency or more contrast get nearly solid glass.
const solid = [matchMedia("(prefers-reduced-transparency: reduce)"), matchMedia("(prefers-contrast: more)")];
const rubber = (pull, room) => (pull * room) / (Math.abs(pull) + room * 2.2);

class Surface {
  constructor(element) {
    this.element = element;
    this.kind = KINDS[element.dataset.kind] ?? KINDS.card;
    Object.assign(this, { x: 0, y: 0, w: 0, h: 0, radius: 0, touch: [0, 0], shown: true, now: [1, 1, 0, 0] });
    this.scaleX = new Spring(1, 0.34, 0.62);
    this.scaleY = new Spring(1, 0.34, 0.62);
    this.shiftX = new Spring(0, 0.38, 0.62);
    this.shiftY = new Spring(0, 0.38, 0.62);
    this.alpha = new Spring(1, 0.36, 1);
    this.press = new Spring(0, 0.30, 0.9);
    this.hover = new Spring(0, 0.45, 1);
  }
  measure() {
    if (this.kind.bright) return; // the lens is placed by the control it belongs to
    const box = this.element.getBoundingClientRect();
    const [sx, sy, dx, dy] = this.now; // how the element stands on the page at this moment
    this.w = box.width / sx;
    this.h = box.height / sy;
    this.x = box.x + box.width / 2 - dx - this.w / 2;
    this.y = box.y + box.height / 2 - dy - this.h / 2;
    this.radius = parseFloat(getComputedStyle(this.element).borderTopLeftRadius) || 0;
    this.shown = box.width > 0;
  }
  apply() {
    const [sx, sy, dx, dy, a] = [this.scaleX.value, this.scaleY.value, this.shiftX.value, this.shiftY.value, Math.min(1, Math.max(0, this.alpha.value))];
    const move = sx !== 1 || sy !== 1 || dx || dy ? `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})` : "";
    if (move !== this.move) { this.move = move; this.element.style.transform = move; this.now = [sx, sy, dx, dy]; }
    if (a !== this.seen) { this.seen = a; this.element.style.opacity = a === 1 ? "" : a.toFixed(3); this.element.style.visibility = a < 0.01 ? "hidden" : ""; }
  }
  // Resting the pointer on a tile brings it a little closer.
  raise(up) {
    this.up = up && Boolean(this.kind.lift);
    this.hover.to(up ? 1 : 0);
    if (!this.kind.lift || this.start || this.element.classList.contains("lifted")) return;
    for (const scale of [this.scaleX, this.scaleY]) scale.to(this.up ? this.kind.lift : 1, { response: 0.32, damping: 0.62 });
  }
  // Press: the glass rises to the finger, lights up under it, and leans after it.
  pressed(event) {
    this.touch = [event.clientX, event.clientY];
    this.start = [event.clientX, event.clientY];
    this.press.to(1, { response: 0.18, damping: 1 });
    if (!this.element.hasAttribute("data-press")) return;
    for (const scale of [this.scaleX, this.scaleY]) scale.to(1 + this.kind.grow, { response: 0.26, damping: 0.68 });
  }
  dragged(event) {
    this.touch = [event.clientX, event.clientY];
    if (!this.element.hasAttribute("data-press") || !this.start) return;
    const dx = event.clientX - this.start[0];
    const dy = event.clientY - this.start[1];
    const room = Math.min(10, 5 + Math.min(this.w, this.h) * 0.06); // never far enough to cover a neighbour
    const lean = [rubber(dx, room), rubber(dy, room)];
    this.shiftX.to(lean[0], { response: 0.2, damping: 0.86 });
    this.shiftY.to(lean[1], { response: 0.2, damping: 0.86 });
    const stretch = (Math.abs(lean[0]) - Math.abs(lean[1])) / Math.max(90, Math.min(this.w, this.h) * 1.2);
    this.scaleX.to(1 + this.kind.grow + stretch, { response: 0.2, damping: 0.86 });
    this.scaleY.to(1 + this.kind.grow - stretch, { response: 0.2, damping: 0.86 });
  }
  released() {
    this.start = null;
    this.press.to(0, { response: 0.55, damping: 1 });
    const size = this.up ? this.kind.lift : 1;
    for (const scale of [this.scaleX, this.scaleY]) scale.to(size, { response: 0.4, damping: this.kind.rest });
    for (const shift of [this.shiftX, this.shiftY]) shift.to(0, { response: 0.4, damping: 0.62 });
  }
}

export class Surfaces {
  constructor() {
    this.map = new Map();
    this.pointer = { x: new Spring(-400, 0.16, 1), y: new Spring(-400, 0.16, 1), on: new Spring(0, 0.4, 1) };
    this.pan = { x: new Spring(0, 1.1, 1), y: new Spring(0, 1.1, 1) }; // the landscape leans away from the pointer
    this.night = new Spring(1, 0.7, 1); // 0 light glass, 1 smoke
    this.dusk = 0; // 1 when the sky itself is dark: smoke must then be lighter than what is behind it
    this.amount = 0.5; // 0 clear, 1 tinted
    this.held = null;
    this.over = null;
    this.stale = true;
    this.touched = 0; // when the pointer last moved
    this.sizes = new ResizeObserver(() => { this.stale = true; this.changed?.(); });
    this.sizes.observe(document.documentElement);
    this.listen();
  }
  of(element) { return this.map.get(element); }
  all() { return [...this.map.values()]; }
  scan() {
    const found = new Set(document.querySelectorAll(".glass"));
    for (const element of this.map.keys()) if (!found.has(element)) { this.map.delete(element); this.sizes.unobserve(element); }
    for (const element of found) if (!this.map.has(element)) { this.map.set(element, new Surface(element)); this.sizes.observe(element); }
    this.stale = true;
    this.changed?.();
  }
  listen() {
    const at = (event) => this.map.get(event.target.closest?.(".glass"));
    addEventListener("pointermove", (event) => {
      this.touched = performance.now();
      const quick = calm.on || this.pointer.on.value < 0.05;
      if (quick) { this.pointer.x.set(event.clientX); this.pointer.y.set(event.clientY); } else { this.pointer.x.to(event.clientX); this.pointer.y.to(event.clientY); }
      if (event.pointerType !== "touch") this.pointer.on.to(1);
      if (!calm.on) { this.pan.x.to((event.clientX / innerWidth - 0.5) * 0.0135); this.pan.y.to((0.5 - event.clientY / innerHeight) * 0.0125); }
      const over = at(event);
      if (over !== this.over) { this.over?.raise(false); over?.raise(true); this.over = over; }
      this.held?.dragged(event);
    }, { passive: true });
    addEventListener("pointerdown", (event) => { this.touched = performance.now(); if (event.button) return; this.held = at(event) ?? null; this.held?.pressed(event); }, { passive: true });
    const up = () => { this.held?.released(); this.held = null; };
    for (const name of ["pointerup", "pointercancel", "dragend", "blur"]) addEventListener(name, up);
    document.documentElement.addEventListener("pointerleave", () => { this.pointer.on.to(0); this.over?.raise(false); this.over = null; });
    for (const query of solid) query.addEventListener("change", () => this.changed?.());
    // A widget that grows or shrinks by itself keeps its glass in step, frame by frame.
    const sizing = (event) => event.target.matches?.(".glass, .glass *") && /width|height|inset|left|right|top|bottom/.test(event.propertyName);
    addEventListener("transitionrun", (event) => { if (sizing(event)) { this.sizing = (this.sizing ?? 0) + 1; this.changed?.(); } });
    for (const name of ["transitionend", "transitioncancel"]) addEventListener(name, (event) => { if (sizing(event)) { this.sizing = Math.max(0, (this.sizing ?? 1) - 1); this.stale = true; this.changed?.(); } });
    addEventListener("scroll", () => { this.stale = true; this.changed?.(); }, { passive: true, capture: true });
  }
  measure() { this.stale = false; for (const surface of this.map.values()) surface.measure(); }
  apply() { for (const surface of this.map.values()) surface.apply(); }

  // Everything the glass painter needs, in CSS pixels.
  slabs() {
    const n = Math.min(1, Math.max(0, this.night.value));
    const plain = solid.some((query) => query.matches);
    const amount = plain ? 1 : this.amount;
    const more = plain ? 1.7 : 0.62 + amount * 0.76; // tint from the transparency slider
    const mix = (a, b) => a + (b - a) * n;
    const floor = 0.77 + amount * 0.09;
    const roof = 0.27 - amount * 0.08;
    const smoke = [0.060, 0.086, 0.124].map((v, i) => v + ([0.104, 0.142, 0.204][i] - v) * this.dusk);
    const limit = n < 0.5 ? floor * (1 - n * 2) + 0.0001 : -(roof + (1 - n) * 2 * (1 - roof));
    const list = [];
    for (const s of [...this.map.values()].sort((a, b) => Number(Boolean(a.kind.bright)) - Number(Boolean(b.kind.bright)))) {
      if (!s.shown || s.alpha.value < 0.004) continue;
      const w = s.w * s.scaleX.value;
      const h = s.h * s.scaleY.value;
      const k = s.kind;
      list.push({
        x: s.x + (s.w - w) / 2 + s.shiftX.value, y: s.y + (s.h - h) / 2 + s.shiftY.value, w, h, radius: Math.min(s.radius, s.w / 2, s.h / 2) * Math.min(s.scaleX.value, s.scaleY.value),
        alpha: Math.min(1, Math.max(0, s.alpha.value)), fill: 0,
        tint: [...smoke.map((v) => mix(1, v)), Math.min(0.95, mix(k.light, k.dark) * more)],
        edge: k.edge, bend: k.bend * (0.3 + 0.7 * Math.min(1, s.alpha.value)), clear: plain ? 0 : k.clear * (k.bright ? 1 : 1.5 - amount), limit: k.bright ? limit - 0.16 : limit,
        drop: k.drop + s.press.value * 4, blur: k.blur + s.press.value * 6, shade: mix(0.20, 0.36), dark: mix(0.13, 0.20),
        hover: s.hover.value * this.pointer.on.value, press: s.press.value * mix(0.5, 0.55), touch: s.touch, shine: mix(0.85, k.bright ? 0.72 : 0.40),
      });
    }
    return list;
  }
  drift() { return [this.pan.x.value, this.pan.y.value]; }
  light() { return [this.pointer.x.value, this.pointer.y.value, this.pointer.on.value]; }
}
