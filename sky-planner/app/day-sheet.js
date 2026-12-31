// One day in a small sheet of glass, opened by pressing it in the calendar: what else that day is called, its sky,
// what happens on it, and its tasks. Press another day and the sheet stays, only what it says changes.
import { state, on } from "../lib/store.js";
import { daysBetween, instant } from "../lib/calendar.js";
import { readTask } from "../lib/read-task.js";
import { $, h, icon, weatherIcon } from "./dom.js";
import { t, plural } from "./words.js";
import { emerge, sink, toast, MENU, SPRING } from "./overlays.js";
import { calm } from "./motion.js";

const EDGE = 10;
const ROOM = 440; // as high as the sheet has to be able to grow

export class DaySheet {
  // tools: what the planner itself knows how to do (see main.js). small: whether the window is a small one.
  constructor(tools, small) {
    Object.assign(this, { tools, small, node: null, key: null });
    on(["tasks", "goals", "countdowns", "weather"], () => this.paint());
    addEventListener("resize", () => this.place());
    // Pressing anywhere else puts it away. The days themselves show another day in it instead, or close it.
    addEventListener("pointerdown", (event) => {
      const at = event.target;
      this.again = this.node && at.closest?.("#days [data-key]")?.dataset.key === this.key;
      if (this.node && !this.node.contains(at) && !at.closest?.("#month button, #toast")) this.close(false);
    }, true);
  }
  get open() { return Boolean(this.node); }

  // A day was pressed. byKeys: with the keyboard, which then goes into the sheet.
  show(key, byKeys) {
    const again = this.again || (byKeys && key === this.key);
    this.again = false;
    if (this.node && again) return this.close(byKeys);
    if (this.node) this.turn(key); else this.build(key);
    if (byKeys) this.input.focus({ preventScroll: true });
  }
  close(back = true) {
    const { node } = this;
    if (!node) return;
    Object.assign(this, { node: null, key: null });
    if (back || node.contains(document.activeElement)) this.day(node.dataset.key)?.focus({ preventScroll: true });
    this.day(node.dataset.key)?.removeAttribute("aria-expanded");
    sink(node).finished.finally(() => node.remove());
  }
  // The calendar drew its days anew: the one that is open says so again.
  marked() { this.day(this.key)?.setAttribute("aria-expanded", "true"); }
  day(key) { return $("days").querySelector(`[data-key="${key}"]`); }

  build(key) {
    this.head = h("header", {});
    this.events = h("ul", { class: "day-events" });
    this.tasks = h("ul", { class: "tasks" });
    this.azan = h("div", { class: "azan-room" });
    this.input = h("input", { type: "text", dir: "auto", autocomplete: "off", "aria-label": t("addOnDay"), placeholder: t("addOnDay") });
    this.form = h("form", { class: "add-bar", onsubmit: this.tools.act((event) => this.add(event)) }, this.input, h("button", { type: "submit", class: "go", "aria-label": t("addTask"), "data-tip": t("addTask") }, icon("plus")));
    this.node = h("div", { class: "sheet day-sheet", role: "dialog", onkeydown: (event) => {
      if (event.key !== "Escape" || event.defaultPrevented || this.node?.querySelector(".menu")) return;
      event.preventDefault();
      event.stopPropagation();
      this.close();
    } }, this.head, h("div", { class: "scroll" }, this.events, this.tasks), this.form, this.azan);
    this.node.popover = "manual";
    this.key = key;
    document.body.append(this.node);
    this.paint();
    this.node.showPopover();
    this.place();
    const from = this.day(key)?.getBoundingClientRect() ?? $("month").getBoundingClientRect();
    emerge(this.node, from, { size: 0.5, easing: MENU, duration: 380 });
  }
  // Another day: the sheet stays where it is, takes its new height and lets the words of the next day slide in.
  turn(key) {
    const way = Math.sign(daysBetween(this.key, key)) || 1;
    const before = this.node.offsetHeight;
    this.day(this.key)?.removeAttribute("aria-expanded");
    this.key = key;
    this.paint();
    const after = this.node.offsetHeight;
    if (calm.on) return;
    const shift = way * (this.tools.cal.dir === "rtl" ? -1 : 1) * 16;
    if (before !== after) this.node.animate([{ height: `${before}px` }, { height: `${after}px` }], { duration: 420, easing: SPRING });
    for (const part of [this.head, this.events.parentNode, this.azan]) part.animate([{ opacity: 0, transform: `translateX(${shift}px)` }, { opacity: 1, transform: "none" }], { duration: 380, easing: SPRING });
  }
  // Above the calendar, so every day can still be seen and pressed; over the photos where that is too low.
  // In a small window it comes up from the bottom.
  place() {
    if (!this.node) return;
    const { style } = this.node;
    const low = this.small.matches;
    this.node.classList.toggle("low", low);
    if (low) { Object.assign(style, { width: "", left: "", right: "", bottom: "", maxHeight: "" }); return; }
    const box = (id) => $(id).getBoundingClientRect();
    const [month, photos] = [box("month"), box("photos")];
    const top = Math.max(box("top").bottom, box("azan").bottom) + 12; // below the clock and what stands under it
    const above = month.top - EDGE - top >= ROOM;
    const [beside, foot] = above ? [month, month.top - EDGE] : [photos, month.bottom];
    const rtl = document.documentElement.dir === "rtl";
    Object.assign(style, {
      width: `${Math.round(Math.max(296, beside.width))}px`, left: rtl ? "auto" : `${Math.round(beside.left)}px`, right: rtl ? `${Math.round(innerWidth - beside.right)}px` : "auto",
      bottom: `${Math.round(innerHeight - foot)}px`, maxHeight: `${Math.round(foot - top)}px`,
    });
  }

  add(event) {
    event.preventDefault();
    const { tools } = this;
    const { text, date, time, star } = readTask(this.input.value, tools.today);
    if (!text) return this.input.focus();
    this.input.value = "";
    const task = tools.addTask({ text, date: date ?? this.key, time, star });
    if (task.date !== this.key) return toast([t("addedFor", { day: tools.dayWords(task.date) })], t("show"), () => tools.selectDay(task.date));
    this.tasks.querySelector(`[data-id="${task.id}"]`)?.scrollIntoView({ block: "nearest" });
  }

  // What happens on a day besides its tasks: holidays and occasions, countdowns that end, and goals that are due.
  list() {
    const { tools, key } = this;
    const line = (kind, mark, name, says, run) => h("li", { class: kind }, h(run ? "button" : "div", run ? { type: "button", onclick: run } : {}, mark, h("span", { dir: "auto" }, name), h("small", {}, says)));
    const go = (run) => () => { this.close(false); run(); };
    return [
      ...tools.occasionsOf(key).map(({ name, off }) => line(off ? "off" : "known", h("i", { class: "dot" }), name, t(off ? "holiday" : "occasion"))),
      ...state.countdowns.filter((entry) => entry.date === key).map((entry) => line("ends-count", icon("countdown"), entry.name, t("countdown"), go(() => tools.showView("countdown")))),
      ...state.goals.filter((goal) => goal.by === key).map((goal) => line("ends-goal", h("i", { class: "tint", "data-tint": goal.tint }), goal.name, t("goalDay"), go(() => tools.openGoal(goal.id)))),
    ];
  }

  paint() {
    const { node, key, tools } = this;
    if (!node) return;
    const { cal, others, today } = tools;
    const { y, m, d } = cal.parts(key);
    const away = daysBetween(today, key);
    const near = away === 0 ? t("today") : away > 0 ? plural("inDays", away) : plural("daysPast", -away);
    const sky = tools.skyOf(key);
    node.dataset.key = key;
    node.setAttribute("aria-label", cal.long(key));
    this.marked();
    this.head.replaceChildren(...[
      h("b", { class: "day-number", lang: cal.lang }, cal.digits(d)),
      h("div", { class: "day-names" }, h("h2", {}, h("bdi", { lang: cal.lang }, cal.weekdayName(key)), h("small", {}, near)), h("p", {}, h("bdi", { lang: cal.lang }, cal.monthTitle(y, m))), h("p", { class: "quiet" }, ...tools.sideBySide(others.map((other) => h("bdi", { lang: other.lang }, other.short(key)))))),
      sky && h("div", { class: "day-sky", role: "img", "aria-label": `${sky.text}, ${sky.high} / ${sky.low}`, "data-tip": sky.text }, weatherIcon(sky.icon), h("span", { class: "number" }, h("b", {}, sky.high), sky.low)),
    ].filter(Boolean));

    const events = this.list();
    this.events.replaceChildren(...events);
    this.events.hidden = !events.length;
    const waits = (task) => !task.done || tools.settling.has(task.id);
    const all = state.tasks.filter((task) => task.date === key).sort(tools.byTime);
    const next = key === today ? all.find((task) => !task.done && task.time && instant(task.date, task.time) >= Date.now()) : null;
    const rows = [...all.filter(waits), ...all.filter((task) => !waits(task))].map((task) => tools.taskRow(task, { next: task === next }));
    if (this.tasks.contains(document.activeElement) && document.activeElement.matches("textarea")) return; // the words of a task are being changed here
    tools.flow(this.tasks, rows.length ? rows : events.length ? [] : [h("li", { class: "nothing" }, t(key === today ? "emptyToday" : "emptyDay"))]);
    this.tasks.hidden = !this.tasks.childElementCount;
    const azan = tools.azanRow(key);
    this.azan.replaceChildren(...(azan ? [azan] : []));
    this.azan.hidden = !azan;
  }
}
