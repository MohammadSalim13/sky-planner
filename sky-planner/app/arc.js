// The day, drawn in the sky. A thin line shows the sun's way from the real sunrise to the real sunset, and your timed
// tasks are pinned to it. After sunset the line stands for the night, from sunset to the next sunrise.
// The sun can be dragged along the line to see the light of another hour, and a task dropped on it takes that time.
import { $, h, label } from "./dom.js";
import { calm } from "./motion.js";

const MINUTE = 60000;
const PIN = 32; // height of a pin's label
const PINS = 3; // more than this would cover the landscape
const FIRST_LIGHT = 75 * MINUTE; // this long before sunrise the line already shows the coming day
const REACH = 60; // how near the line a task has to be dropped

export class DayArc {
  // clock(ms): time in words. nearest(ms): the full minute that is closest. gap(ms): a length of time in words. words(key, values). open(task, from). menu(tasks, from).
  // change(): the light has moved. drop(id, ms): a task was put on the line.
  constructor(backdrop, { clock, nearest, gap, words, open, menu, change, drop }) {
    Object.assign(this, { backdrop, clock, nearest, gap, words, open, menu, change, drop, tasks: [], room: null, seen: "" });
    this.box = $("sky");
    this.line = $("arc");
    [this.ahead, this.gone] = this.line.children;
    this.bead = $("bead");
    this.hour = this.bead.querySelector("output");
    this.listen();
    this.accept();
  }

  // The sun crosses from left to right, or from right to left south of the equator. The night is read the same way.
  spot(part) { return this.backdrop.arc(this.south ? 1 - part : part); }
  read(now) {
    const { sunrise, sunset, prevSunset, nextSunrise } = this.times;
    if (now >= sunrise - FIRST_LIGHT && now < sunset) return { day: true, from: sunrise, to: sunset };
    return now < sunset ? { day: false, from: prevSunset, to: sunrise } : { day: false, from: sunset, to: nextSunrise };
  }
  share(ms, way = this.way) { return (ms - way.from) / (way.to - way.from); }
  time(part) { return this.way.from + part * (this.way.to - this.way.from); }

  // room: { left, right, top, floor } in window pixels: where labels may go.
  set({ now, times, tasks, room, south }) {
    Object.assign(this, { times, tasks, room, south });
    this.paint(now);
  }
  paint(now) {
    if (!this.room || !this.times) return;
    if (!this.dragging || !this.way) this.way = this.read(now);
    const line = (a, b) => {
      const steps = Math.max(2, Math.ceil(Math.abs(b - a) * 72));
      const points = Array.from({ length: steps + 1 }, (_, i) => this.spot(a + ((b - a) * i) / steps));
      const at = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
      const middle = (p, q) => at([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
      return `M${at(points[0])}${points.slice(1, -1).map((p, i) => `Q${at(p)} ${middle(p, points[i + 2])}`).join("")}L${at(points.at(-1))}`;
    };
    const here = Math.min(1, Math.max(0, this.share(now)));
    this.box.classList.toggle("after-dark", !this.way.day);
    this.ahead.setAttribute("d", here < 0.996 ? line(here, 1) : "");
    this.gone.setAttribute("d", here > 0.004 ? line(0, here) : "");
    this.ends(now);
    this.place(now);
    this.pins(now);
  }

  // The two feet of the line, each with its time. What waits behind the far one is counted beside it.
  ends(now) {
    const { way } = this;
    const date = (ms) => new Date(ms).toDateString();
    const later = this.tasks.filter((task) => !task.done && task.at >= way.to && (way.day ? task.at < way.to + 14 * 60 * MINUTE : date(task.at) === date(way.to)));
    const more = $("arc-more");
    const far = $("arc-end");
    more.hidden = !later.length;
    // Under the label if there is room, beside it if a card is in the way.
    far.classList.toggle("beside", later.length > 0 && this.spot(1)[1] + 82 > this.room.floor);
    if (later.length) {
      const when = way.day ? "tonight" : date(now) === date(way.to) ? "today" : "tomorrow";
      more.textContent = this.words(`${when}${later.length === 1 ? "One" : "Many"}`, { n: later.length });
      more.onclick = () => this.menu(later, more);
    }
    for (const [node, part, ms, rise] of [[$("arc-start"), 0, way.from, way.day], [far, 1, way.to, !way.day]]) {
      const [x, y] = this.spot(part);
      node.querySelector("use").setAttribute("href", rise ? "#i-sunrise" : "#i-moon");
      node.querySelector("span").textContent = this.words(rise ? "sunriseAt" : "sunsetAt", { time: this.clock(this.nearest(ms)) });
      label(node, ms > now ? this.words("inTime", { gap: this.gap(ms - now) }) : this.words("agoTime", { gap: this.gap(now - ms) }));
      // Kept clear of the planner's column, however narrow the window.
      const half = node.offsetWidth / 2;
      node.style.left = `${Math.min(this.room.right - half, Math.max(this.room.left + half, x)).toFixed(1)}px`;
      node.style.top = `${(y + 12).toFixed(1)}px`;
    }
  }

  place(now) {
    const share = this.share(now);
    // Before sunrise the bead waits where the sun will come up.
    const [x, y] = this.spot(this.dragging || share > 0 ? Math.min(1.12, Math.max(-0.12, share)) : 0);
    this.bead.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
    const date = new Date(now);
    this.bead.setAttribute("aria-valuenow", String(date.getHours() * 60 + date.getMinutes()));
    this.bead.setAttribute("aria-valuetext", this.clock(now));
    if (this.dragging) this.hour.textContent = this.clock(now);
    this.beadAt = [x, y];
  }

  pins(now) {
    const { way } = this;
    const inside = this.tasks.filter((task) => task.at >= way.from && task.at < way.to);
    const coming = inside.filter((task) => !task.done && task.at > now);
    const next = coming[0];
    const seen = JSON.stringify([way.from, innerWidth, innerHeight, this.room, [0, 0.5].map((part) => this.spot(part).map(Math.round)), next?.id, document.documentElement.lang, inside.map((task) => [task.id, task.text, task.at, task.done, task.at < now])]);
    if (seen === this.seen) return;
    const fresh = this.seen === "" ? new Set() : new Set(inside.filter((task) => !this.known?.has(task.id)).map((task) => task.id));
    this.known = new Set(inside.map((task) => task.id));
    this.seen = seen;

    const nodes = coming.slice(0, PINS).map((task) => {
      const open = h("button", { type: "button", class: "pin-open", "aria-haspopup": "dialog", "aria-expanded": "false", onclick: () => this.open(task, open) }, h("b", {}, this.clock(task.at)), h("bdi", {}, task.text));
      const node = h("div", { class: `pin${task === next ? " next" : ""}`, "data-id": task.id }, h("i", { class: "stem" }), h("i", { class: "dot" }), h("div", { class: "pin-card" }, open));
      return Object.assign(node, { at: this.spot(this.share(task.at)), task });
    });
    $("pins").replaceChildren(...nodes);
    // A count makes a label wider, so the labels are placed again until all of them stand free.
    let kept = nodes;
    for (let before = -1; before !== kept.length || this.count(kept, coming);) { before = kept.length; kept = this.arrange(kept); }
    const named = new Set(kept.map((node) => node.task));
    // Every other timed task is a dot that says its name when you point at it.
    $("beads").replaceChildren(...inside.filter((task) => !named.has(task)).map((task) => {
      const [x, y] = this.spot(this.share(task.at));
      const node = h("button", { type: "button", class: `mark ${task.done ? "done" : task.at > now ? "later" : "missed"}`, tip: `${this.clock(task.at)} ${task.text}`, onclick: () => this.open(task, node) });
      node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      return node;
    }));
    if (!calm.on) for (const node of kept) if (fresh.has(node.dataset.id)) node.querySelector(".pin-card").animate([{ transform: "translateY(10px) scale(0.7)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 460, easing: "linear(0, 0.35, 0.72, 0.95, 1.05, 1.06, 1.03, 1.01, 1)" });
  }
  // The tasks between two labels, or after the last one, are counted on the label before them. Returns true if a count has changed.
  count(nodes, coming) {
    let changed = false;
    nodes.forEach((node, i) => {
      const rest = coming.slice(coming.indexOf(node.task) + 1, nodes[i + 1] ? coming.indexOf(nodes[i + 1].task) : undefined);
      if (rest.length === (node.rest?.length ?? 0)) return;
      changed = true;
      node.rest = rest;
      node.querySelector(".pin-rest")?.remove();
      const more = h("button", { type: "button", class: "pin-rest", "aria-label": this.words("alsoMany", { n: rest.length }), "aria-haspopup": "menu", "aria-expanded": "false", onclick: () => this.menu(node.rest, more) }, this.words("plusMore", { n: rest.length }));
      node.querySelector(".pin-card").append(more);
    });
    return changed;
  }
  // Labels lean outwards from the arc, so the line stays free, and step up when two tasks are close together.
  // One that finds no room goes. Returns the pins that stayed.
  arrange(nodes) {
    const { left, right, top } = this.room;
    const [a, b] = [this.spot(0)[0], this.spot(1)[0]];
    const taken = this.beadAt ? [[this.beadAt[0] - 22, this.beadAt[1] - 22, 44, 44]] : [];
    const free = (box, gap = 6) => taken.every(([x, y, w, t]) => box[0] + box[2] + gap < x || x + w + gap < box[0] || box[1] + box[3] + gap < y || y + t + gap < box[1]);
    const kept = [];
    for (const node of nodes) {
      const card = node.querySelector(".pin-card");
      const [x, y] = node.at;
      const w = card.offsetWidth;
      const side = (2 * x - a - b) / Math.abs(b - a); // -1 at the left foot of the arc, 1 at the right
      // Above the line a label leans away from the arc, below it into the arc.
      const place = (stem) => {
        const out = (stem < 0 ? -side : side) < 0;
        const lean = Math.abs(side) < 0.2 ? x - w / 2 : out ? x - w + 14 : x - 14;
        const from = Math.min(Math.max(lean, left), Math.max(left, right - w));
        return Math.min(Math.max(from, x - w + 14), x - 14);
      };
      const tries = [20, 58, 96, -20 - PIN, -58 - PIN].map((stem) => ({ stem, start: place(stem) })).map(({ stem, start }) => ({ stem, start, box: [start, y - stem - PIN, w, PIN], line: stem < 0 ? [x - 1, y + 8, 2, -stem - PIN - 8] : [x - 1, y - stem, 2, stem - 8] }));
      const found = tries.find(({ box, line }) => box[1] >= top && free(box) && free(line, 1)) ?? (node === nodes[0] ? tries[0] : null); // the next task always keeps its name
      if (!found) { node.remove(); continue; }
      kept.push(node);
      taken.push(found.box, found.line);
      node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      card.style.left = `${(found.start - x).toFixed(1)}px`;
      card.style.top = `${(-found.stem - PIN).toFixed(1)}px`;
      const stem = node.querySelector(".stem");
      const below = found.stem < 0;
      stem.style.top = below ? "0" : `${-found.stem}px`;
      stem.style.height = `${below ? -found.stem - PIN : found.stem}px`;
    }
    return kept;
  }

  // Every frame: keep the drawing on the picture as it drifts, and the sun's handle on the sun.
  follow() {
    const { backdrop } = this;
    const [dx, dy] = backdrop.drift();
    const move = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
    if (move !== this.move) { this.move = move; this.box.style.transform = move; }
    if (!this.times || !this.way || this.guest) return;
    if (backdrop.elsewhere) this.place(backdrop.now());
    else if (this.was) this.place(Date.now());
    this.was = backdrop.elsewhere;
  }

  // ---- dragging the sun ----
  listen() {
    const { bead } = this;
    const look = (ms) => { this.backdrop.drag((ms - Date.now()) / MINUTE); this.change(); };
    bead.addEventListener("pointerdown", (event) => {
      if (event.button || !this.way || this.backdrop.playing) return;
      event.preventDefault();
      bead.focus({ preventScroll: true });
      bead.setPointerCapture(event.pointerId);
      this.dragging = true;
      this.box.classList.add("dragging");
      this.hour.textContent = this.clock(this.backdrop.now());
      const [x0] = this.spot(0);
      const [x1] = this.spot(1);
      const offset = event.clientX - this.beadAt[0];
      const move = (e) => look(this.time(Math.min(1.1, Math.max(-0.1, (e.clientX - offset - x0) / (x1 - x0)))));
      const stop = () => {
        bead.removeEventListener("pointermove", move);
        for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) bead.removeEventListener(name, stop);
        this.release();
      };
      bead.addEventListener("pointermove", move);
      for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) bead.addEventListener(name, stop);
    });
    bead.addEventListener("keydown", (event) => {
      const side = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
      if (event.key === "Escape" && this.dragging) { event.stopPropagation(); return this.release(); }
      if (!side || !this.way) return;
      event.preventDefault();
      this.dragging = true;
      this.box.classList.add("dragging");
      const now = Date.now() + this.backdrop.ahead.target * MINUTE + (this.south ? -side : side) * (event.shiftKey ? 60 : 15) * MINUTE;
      const length = this.way.to - this.way.from;
      look(Math.min(this.way.to + length * 0.1, Math.max(this.way.from - length * 0.1, now)));
    });
    bead.addEventListener("blur", () => this.release());
  }
  release() {
    if (!this.dragging) return;
    this.dragging = false;
    this.box.classList.remove("dragging");
    this.backdrop.drag(0);
    this.change();
  }

  // ---- dropping a task on the line gives it that time ----
  accept() {
    // The nearest point of the line to the pointer, on a full five minutes.
    const near = (event) => {
      if (!this.way || !this.room || !this.box.offsetWidth || !event.dataTransfer?.types.includes("text/task")) return null;
      const [dx, dy] = this.backdrop.drift();
      let best = null;
      for (let i = 0; i <= 120; i++) { const [x, y] = this.spot(i / 120); const d = Math.hypot(x + dx - event.clientX, y + dy - event.clientY); if (!best || d < best.d) best = { d, part: i / 120 }; }
      if (best.d > REACH) return null;
      const step = 5 * MINUTE;
      return Math.round(this.time(best.part) / step) * step;
    };
    const show = (ms) => {
      if (Boolean(ms) !== Boolean(this.guest)) this.box.classList.toggle("dropping", Boolean(ms));
      const before = this.guest;
      this.guest = ms;
      if (ms) { const [x, y] = this.spot(this.share(ms)); this.bead.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`; this.hour.textContent = this.clock(ms); } else if (before) this.place(this.backdrop.now());
    };
    addEventListener("dragover", (event) => { const ms = near(event); if (ms) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; } show(ms); });
    addEventListener("drop", (event) => { const ms = near(event); show(null); if (!ms) return; event.preventDefault(); this.drop(event.dataTransfer.getData("text/task"), ms); });
    addEventListener("dragend", () => show(null));
  }
}
