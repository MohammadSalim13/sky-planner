// The drop of glass that marks the chosen one in a row. Its front edge moves first and the back edge catches up.
// Press it and it becomes a lens: it rises, enlarges the words under it and follows the pointer. Let go and it settles on the nearest choice.
import { Spring, calm } from "./motion.js";

const RESTING = [{ response: 0.26, damping: 0.80 }, { response: 0.34, damping: 0.90 }]; // front edge, back edge
const FOLLOWING = [{ response: 0.12, damping: 1 }];
const LARGER = 0.10; // how much the lens enlarges
const all = [];
export const applyThumbs = () => { for (const thumb of all) thumb.apply(); };

export class Thumb {
  // `lens(spot)` draws the glass while the drop is held (none inside dialogs, which stand above the picture).
  constructor(box, { lens } = {}) {
    Object.assign(this, { box, lens, node: box.querySelector(".thumb"), placed: false, now: "" });
    this.edges = [0, 0, 0, 0].map(() => new Spring(0, 0.3, 0.8)); // left, right, top, bottom
    this.held = new Spring(0, 0.24, 1);
    all.push(this);
    this.sizes = new ResizeObserver(() => this.to(this.target, false));
    this.sizes.observe(box);
    box.addEventListener("pointerdown", (event) => this.grab(event));
  }
  forget() { this.sizes.disconnect(); const at = all.indexOf(this); if (at >= 0) all.splice(at, 1); }
  // Where a button stands inside the row, whatever lies between them on the page.
  spots(target) {
    let [x, y] = [0, 0];
    for (let node = target; node && node !== this.box; node = node.offsetParent) { x += node.offsetLeft; y += node.offsetTop; }
    return [x, x + target.offsetWidth, y, y + target.offsetHeight];
  }
  to(target, glide = true) {
    this.target = target;
    if (!target?.offsetWidth) { this.node.style.opacity = "0"; this.placed = false; this.now = ""; return; }
    this.move(this.spots(target), glide && this.placed ? RESTING : null);
    this.placed = true;
    this.apply();
  }
  move(spots, pace) {
    this.edges.forEach((edge, i) => {
      if (!pace) return edge.set(spots[i]);
      const forward = spots[i] > edge.value;
      const front = i % 2 === 1 ? forward : !forward;
      edge.to(spots[i], pace[front ? 0 : 1] ?? pace[0]);
    });
  }

  // ---- holding it ----
  buttons() { return [...this.box.querySelectorAll("button")].filter((button) => button.offsetWidth); }
  nearest(x) {
    const off = (button) => { const box = button.getBoundingClientRect(); return Math.abs(box.left + box.width / 2 - x); };
    return this.buttons().filter((button) => !button.disabled).sort((a, b) => off(a) - off(b))[0];
  }
  grab(event) {
    const button = event.target.closest("button");
    if (event.button || !button || button.disabled || !this.placed || calm.on) return;
    const start = [event.clientX, event.clientY];
    let dragging = false;
    this.held.to(1, { response: 0.22, damping: 1 });
    this.move(this.spots(button), RESTING);
    const follow = (e) => {
      if (!dragging && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5) return;
      dragging = true;
      const [l, r, a, b] = this.spots(this.nearest(e.clientX));
      const box = this.box.getBoundingClientRect();
      const half = (r - l) / 2;
      const middle = Math.max(half, Math.min(box.width - half, e.clientX - box.left));
      this.move([middle - half, middle + half, a, b], FOLLOWING);
    };
    const drop = (e) => {
      removeEventListener("pointermove", follow);
      for (const name of ["pointerup", "pointercancel"]) removeEventListener(name, drop);
      this.held.to(0, { response: 0.34, damping: 1 });
      if (dragging && e.type === "pointerup") {
        const near = this.nearest(e.clientX);
        // The browser sends its own click only when the pointer is released on the button it was pressed on.
        if (near !== button || !near.contains(document.elementFromPoint(e.clientX, e.clientY))) near?.click();
      }
      this.to(this.target);
    };
    addEventListener("pointermove", follow);
    for (const name of ["pointerup", "pointercancel"]) addEventListener(name, drop);
  }

  // The words under the lens, larger: a copy of the row cut to the shape of the lens, while the row itself is hidden there.
  enlarge(l, r, a, b, held) {
    if (held < 0.01) {
      if (!this.copy) return;
      this.copy.remove();
      this.copy = null;
      for (const button of this.buttons()) button.style.maskImage = "";
      return;
    }
    if (!this.copy) {
      this.copy = document.createElement("div");
      this.copy.className = "enlarged";
      this.copy.setAttribute("aria-hidden", "true");
      for (const button of this.buttons()) {
        const [x0, x1, y0, y1] = this.spots(button);
        const twin = document.createElement("span");
        Object.assign(twin.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
        twin.append(...[...button.childNodes].map((node) => node.cloneNode(true)));
        this.copy.append(twin);
      }
      this.box.append(this.copy);
    }
    const size = 1 + LARGER * held;
    const [x, y, wide, tall] = [(l + r) / 2, (a + b) / 2, (r - l) / 2 / size, (b - a) / 2 / size];
    const [W, H] = [this.box.offsetWidth, this.box.offsetHeight];
    this.copy.style.transform = `translate(${(x - x * size).toFixed(2)}px, ${(y - y * size).toFixed(2)}px) scale(${size.toFixed(4)})`;
    this.copy.style.clipPath = `inset(${(y - tall).toFixed(1)}px ${(W - x - wide).toFixed(1)}px ${(H - y - tall).toFixed(1)}px ${(x - wide).toFixed(1)}px round ${tall.toFixed(1)}px)`;
    for (const button of this.buttons()) {
      const [from] = this.spots(button);
      button.style.maskImage = `linear-gradient(to right, #000 ${(l - from).toFixed(1)}px, #0000 ${(l - from).toFixed(1)}px ${(r - from).toFixed(1)}px, #000 ${(r - from).toFixed(1)}px)`;
    }
  }

  apply() {
    if (!this.placed) return;
    const held = Math.max(0, this.held.value);
    let [l, r, a, b] = this.edges.map((edge) => edge.value);
    const [wide, tall] = [(r - l) * 0.03 * held, (b - a) * 0.17 * held];
    [l, r, a, b] = [l - wide, r + wide, a - tall, b + tall];
    const now = `${l.toFixed(1)} ${a.toFixed(1)} ${r.toFixed(1)} ${b.toFixed(1)} ${held.toFixed(2)}`;
    if (now === this.now) return;
    this.now = now;
    Object.assign(this.node.style, { opacity: String(1 - 0.82 * held * (this.lens ? 1 : 0)), transform: `translate(${l.toFixed(2)}px, ${a.toFixed(2)}px)`, width: `${Math.max(4, r - l).toFixed(2)}px`, height: `${Math.max(4, b - a).toFixed(2)}px` });
    if (!this.lens) return;
    this.enlarge(l, r, a, b, held);
    if (held < 0.01 && !this.lit) return;
    const box = this.box.getBoundingClientRect();
    this.lit = held >= 0.01;
    this.lens(this.lit ? { x: box.left + l, y: box.top + a, w: r - l, h: b - a, held } : null);
  }
}
