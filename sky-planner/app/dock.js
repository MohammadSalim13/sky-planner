// Shortcuts on a shelf of glass. The icons swell towards the pointer, and can be dragged into a new order.
import { Spring, calm } from "./motion.js";

const ICON = 46;
const STEP = 56; // from one icon to the next
const PAD = 11;
const ROWS = 3; // a taller shelf would stand in front of the landscape
const ONE = { most: 0.40, reach: 130 }; // how much icons swell on a single row, and how far from the pointer
const MANY = { most: 0.34, reach: 112 };
const TOUCH = { response: 0.17, damping: 0.9 };
const HOME = { response: 0.4, damping: 0.72 };

// How much of the swelling lies between the pointer and a point `d` away: that much further out it has to move.
const push = (d, reach) => (d >= reach ? reach / 2 : d / 2 + (reach / (2 * Math.PI)) * Math.sin((Math.PI * d) / reach));
const swell = (d, reach) => (d >= reach ? 0 : (1 + Math.cos((Math.PI * d) / reach)) / 2);

export class Dock {
  // changed(): the shelf needs another frame. order(ids): the person dropped an icon in a new place.
  constructor(room, box, list, name, { changed, resized, order }) {
    Object.assign(this, { room, box, list, name, changed, resized, order, every: [], more: null, items: [], pointer: null, drag: null, size: [0, 0], shown: "" });
    this.tag = new Spring(0, 0.22, 0.86);
    new ResizeObserver(() => this.lay(false)).observe(room);
    this.listen();
  }

  // nodes: [{ id, node }], in order. Icons that were here before keep their place and slide to the new one.
  // more: the icon that opens the whole list, shown when there is no room for all of them.
  fill(nodes, more, glide = false) {
    const old = new Map([...this.every, this.more].filter(Boolean).map((item) => [item.id, item]));
    const make = ({ id, node }) => {
      const kept = old.get(id);
      if (kept) { kept.node = node; return kept; }
      return { id, node, x: new Spring(0, 0.4, 0.72), y: new Spring(0, 0.4, 0.72), size: new Spring(1, 0.3, 0.72), fresh: true };
    };
    this.every = nodes.map(make);
    this.more = make(more);
    this.items = [];
    this.lay(glide);
  }

  // Every icon's home: rows of equal length, the last one started from the reading side.
  lay(glide = true) {
    const width = this.room.clientWidth;
    if (!this.every.length || !width) return;
    const most = Math.max(3, Math.floor((width - 2 * PAD - 30) / STEP));
    const items = this.every.length <= most * ROWS ? this.every.slice() : [...this.every.slice(0, most * ROWS - 1), this.more];
    if (!this.drag && (items.length !== this.items.length || items.some((item, i) => item !== this.items[i]))) this.list.replaceChildren(...items.map((item) => item.node));
    this.items = items;
    const count = items.length;
    this.rows = Math.ceil(count / most);
    this.cols = Math.ceil(count / this.rows);
    this.wide = this.cols * STEP - (STEP - ICON) + 2 * PAD;
    this.high = this.rows * STEP - (STEP - ICON) + 2 * PAD;
    // In the middle of the window, under the search field and the sun's line, or as near to it as the cards allow.
    this.axis = Math.min(width - this.wide / 2, Math.max(this.wide / 2, innerWidth / 2 - this.room.getBoundingClientRect().left));
    const side = document.documentElement.dir === "rtl" ? -1 : 1;
    items.forEach((item, i) => {
      item.home = [side * ((i % this.cols) - (this.cols - 1) / 2) * STEP, (Math.floor(i / this.cols) - (this.rows - 1) / 2) * STEP];
      if (item.fresh) { item.fresh = false; item.x.set(item.home[0]); item.y.set(item.home[1]); if (glide && !calm.on) item.size.set(0.3); }
    });
    this.aim(glide ? HOME : null);
  }

  // Where every icon wants to be for the pointer's place.
  aim(pace = TOUCH) {
    const p = this.drag ? null : this.pointer;
    const { most, reach } = this.rows > 1 ? MANY : ONE;
    for (const item of this.items) {
      if (item === this.drag?.item) continue;
      let [x, y] = item.home;
      let size = 1;
      if (p && !calm.on) {
        const [dx, dy] = [x - p[0], this.rows > 1 ? y - p[1] : 0];
        const d = Math.hypot(dx, dy);
        size = 1 + most * swell(d, reach);
        if (d > 0.01) { x += (dx / d) * most * push(d, reach); y += (dy / d) * most * push(d, reach); }
        if (this.rows === 1) y -= ((size - 1) * ICON) / 2; // on one row they grow up out of the shelf
      }
      if (pace) { item.x.to(x, pace); item.y.to(y, pace); item.size.to(size, pace); } else { item.x.set(x); item.y.set(y); item.size.set(size); }
    }
    this.changed();
  }

  apply() {
    if (!this.items.length || !this.wide) return;
    let [left, right, top, bottom] = [-this.wide / 2, this.wide / 2, -this.high / 2, this.high / 2];
    for (const item of this.items) {
      const [x, y, size] = [item.x.value, item.y.value, item.size.value];
      const move = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${size.toFixed(4)})`;
      if (move !== item.move) { item.move = move; item.node.style.transform = move; }
      if (item === this.drag?.item) continue;
      const half = (ICON * size) / 2 + PAD;
      left = Math.min(left, x - half);
      right = Math.max(right, x + half);
      if (this.rows > 1) { top = Math.min(top, y - half); bottom = Math.max(bottom, y + half); }
    }
    // The shelf stretches with its icons and stays standing on the same line.
    const now = `${left.toFixed(1)} ${right.toFixed(1)} ${top.toFixed(1)} ${bottom.toFixed(1)}`;
    if (now !== this.shown) {
      this.shown = now;
      Object.assign(this.box.style, { left: `${(this.axis + left).toFixed(2)}px`, width: `${(right - left).toFixed(2)}px`, height: `${(bottom - top).toFixed(2)}px`, bottom: `${(this.high / 2 - bottom).toFixed(2)}px` });
      Object.assign(this.list.style, { left: `${(-left).toFixed(2)}px`, top: `${(-top).toFixed(2)}px` });
      this.resized();
    }
    if (this.over) {
      const { x, size, y } = this.over;
      this.tag.to(x.value - left);
      this.name.style.transform = `translate(calc(${this.tag.value.toFixed(1)}px - 50%), ${this.rows > 1 ? 0 : (y.value - (ICON * size.value) / 2 - top - 6).toFixed(1)}px)`;
    }
  }

  // The name of the icon under the pointer, above the shelf.
  show(item) {
    if (item === this.over) return;
    const first = !this.over;
    this.over = item;
    this.name.classList.toggle("on", Boolean(item));
    if (!item) return;
    this.name.textContent = item.node.dataset.name ?? "";
    if (first) this.tag.set(item.x.value + this.wide / 2);
    this.changed();
  }
  find(event) { const node = event.target.closest?.("li"); return this.items.find((item) => item.node === node) ?? null; }
  place(event) { const box = this.room.getBoundingClientRect(); return [event.clientX - (box.left + this.axis), event.clientY - (box.bottom - this.high / 2)]; }

  listen() {
    const { box } = this;
    box.addEventListener("pointermove", (event) => { if (event.pointerType === "touch" || this.drag) return; this.pointer = this.place(event); this.aim(); this.show(this.find(event) ?? this.closest()); }, { passive: true });
    box.addEventListener("pointerleave", () => { if (this.drag) return; this.pointer = null; this.aim({ response: 0.36, damping: 0.76 }); this.show(null); });
    box.addEventListener("focusin", (event) => { if (!event.target.matches(":focus-visible")) return; const item = this.find(event); if (!item) return; this.pointer = [...item.home]; this.aim(HOME); this.show(item); });
    box.addEventListener("focusout", () => { if (this.pointer && !box.matches(":hover")) { this.pointer = null; this.aim(HOME); this.show(null); } });
    box.addEventListener("pointerdown", (event) => this.lift(event));
  }
  closest() { const p = this.pointer; return p && this.items.toSorted((a, b) => Math.hypot(a.home[0] - p[0], a.home[1] - p[1]) - Math.hypot(b.home[0] - p[0], b.home[1] - p[1]))[0]; }

  lift(event) {
    const item = this.find(event);
    if (!item?.node.dataset.id || event.button || event.pointerType === "touch" || event.target.closest(".dots")) return;
    const start = [event.clientX, event.clientY];
    const from = [item.x.value, item.y.value];
    const move = (e) => {
      const [dx, dy] = [e.clientX - start[0], e.clientY - start[1]];
      if (!this.drag) {
        if (Math.hypot(dx, dy) < 8) return;
        this.drag = { item };
        this.pointer = null;
        this.show(null);
        item.node.setPointerCapture(event.pointerId);
        item.node.classList.add("lifted");
        box.classList.add("dragging");
        item.size.to(1.18, { response: 0.26, damping: 0.7 });
      }
      const [x, y] = [from[0] + dx, from[1] + dy];
      item.x.to(x, { response: 0.09, damping: 1 });
      item.y.to(y, { response: 0.09, damping: 1 });
      // Make room at the nearest home.
      const movable = this.items.filter((entry) => entry.node.dataset.id);
      const near = movable.toSorted((a, b) => Math.hypot(a.home[0] - x, a.home[1] - y) - Math.hypot(b.home[0] - x, b.home[1] - y))[0];
      const [now, then] = [this.every.indexOf(item), this.every.indexOf(near)];
      if (now !== then) { this.every.splice(now, 1); this.every.splice(then, 0, item); this.lay(true); } else this.changed();
    };
    const { box } = this;
    const stop = () => {
      removeEventListener("pointermove", move);
      for (const name of ["pointerup", "pointercancel"]) removeEventListener(name, stop);
      if (!this.drag) return;
      // Letting go must not open the site. Some browsers send no click after a drag, so stop listening soon after.
      const swallow = (e) => { e.preventDefault(); e.stopPropagation(); };
      addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => { removeEventListener("click", swallow, { capture: true }); box.classList.remove("dragging"); item.node.classList.remove("lifted"); }, 60);
      this.drag = null;
      item.size.to(1, HOME);
      this.aim(HOME);
      this.order(this.every.map((entry) => entry.node.dataset.id).filter(Boolean));
    };
    addEventListener("pointermove", move);
    for (const name of ["pointerup", "pointercancel"]) addEventListener(name, stop);
  }
}
