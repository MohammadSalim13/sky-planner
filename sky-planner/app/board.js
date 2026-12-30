// The planner sheet: your goals on one side, their tasks in four columns, and the record of the time they took.
import { state, set } from "../lib/store.js";
import { STATUSES, statusOf, byDue, byFinished, finishedAt } from "../lib/plan.js";
import { total, spent, stopwatch, amend, forget, retime, keep } from "../lib/times.js";
import { readTask } from "../lib/read-task.js";
import { addDays, instant, keyOf } from "../lib/calendar.js";
import { h, s, icon, label, rebuild, swapIcon } from "./dom.js";
import { t, num, plural, persian } from "./words.js";
import { calm } from "./motion.js";
import { openMenu, openDialog, closeDialog, toast, SPRING } from "./overlays.js";
import { Thumb } from "./thumb.js";
import { STATUS_WORDS } from "./task-card.js";

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const EMPTY = { backlog: "emptyBacklog", todo: "emptyTodo", doing: "emptyDoing", done: "emptyFinished" };
const MANY = 20; // finished tasks shown at first
const GROUPS = 7; // days of the record shown at first
const FLIGHT = { duration: 460, easing: SPRING };
const SCALES = [0.5, 1, 2, 3, 4, 6, 8, 10, 12, 16, 24].map((hours) => hours * HOUR); // tops for the chart of the week

// How far a goal has come, small enough to stand in front of its name.
const ring = (share, tint) => s("svg", { class: "ring", viewBox: "0 0 24 24", "data-tint": tint, "aria-hidden": "true" },
  s("circle", { cx: 12, cy: 12, r: 9 }), s("circle", { class: "gone", cx: 12, cy: 12, r: 9, pathLength: 100, "stroke-dasharray": `${(share * 100).toFixed(1)} 200`, ...(share ? {} : { opacity: 0 }) }));

export class Board {
  constructor(sheet, tools) {
    Object.assign(this, { sheet, tools, goal: "all", page: "board", column: "todo", at: null, more: false, groups: GROUPS, waiting: false, lively: false });
    sheet.addEventListener("close", () => { tools.covered(false); this.writing(null); });
    sheet.addEventListener("keydown", (event) => this.keys(event));
    // The sky behind the sheet takes tasks too, to give them an hour. What is dropped here is not meant for it.
    for (const kind of ["dragover", "drop"]) sheet.addEventListener(kind, (event) => event.stopPropagation());
  }

  // ---- opening it, and drawing it again when something has changed ----
  open(from, { goal, page } = {}) {
    if (goal) this.goal = goal;
    if (page) this.page = page;
    if (this.sheet.open) return this.draw(true);
    this.draw(false);
    this.tools.covered(true);
    openDialog(this.sheet, from ?? undefined);
    this.place(false);
    (this.side.offsetWidth ? this.side.querySelector('[aria-current="true"]') : this.shut).focus({ preventScroll: true });
  }
  // Several changes in a row, like a task that leaves one list and enters another, are drawn once.
  paint() {
    if (!this.sheet.open) return;
    this.lively ||= this.tools.lively;
    if (this.waiting) return;
    this.waiting = true;
    queueMicrotask(() => { const { lively } = this; this.waiting = this.lively = false; this.draw(lively); });
  }
  choose(goal) { this.goal = goal; this.more = false; this.groups = GROUPS; this.writing(null); this.draw(false); }
  turn(page) { this.page = page; this.draw(false); this.place(true); }

  build() {
    const { tools } = this;
    const { act } = tools;
    const pick = (goal, picture, name) => h("button", { type: "button", class: "plan-pick", "data-goal": goal, onclick: () => this.choose(goal) }, icon(picture), h("b", {}, name), h("small", { class: "number" }));
    // ---- the goals ----
    this.goals = h("ul", {});
    this.all = pick("all", "board", t("allTasks"));
    this.none = pick("none", "tray", t("noGoalTasks"));
    const name = h("input", { class: "input", type: "text", dir: "auto", autocomplete: "off", placeholder: t("newGoal"), "aria-label": t("newGoal") });
    this.side = h("nav", { class: "plan-side", "aria-label": t("goals") }, this.all, h("h3", {}, t("goals")), this.goals, this.none,
      h("form", { class: "plan-new", onsubmit: act((event) => { event.preventDefault(); if (!name.value.trim()) return name.focus(); this.goal = tools.makeGoal({ name: name.value.trim() }).id; name.value = ""; name.blur(); this.draw(false); }) }, name, h("button", { type: "submit", class: "go", "aria-label": t("addGoal"), "data-tip": t("addGoal") }, icon("plus"))));
    this.side.addEventListener("dragover", (event) => this.over(event, event.target.closest("[data-goal]:not([data-goal='all'])")));
    this.side.addEventListener("drop", act((event) => { const row = event.target.closest("[data-goal]:not([data-goal='all'])"); if (row) this.drop(event, (id) => tools.change(id, { goal: row.dataset.goal === "none" ? undefined : row.dataset.goal })); }));

    // ---- the head ----
    const now = () => state.goals.find((goal) => goal.id === this.goal);
    this.title = h("h2", { id: "planner-title", dir: "auto" });
    this.swap = h("button", { type: "button", class: "icon-button plan-swap", tip: t("goals"), "aria-haspopup": "menu", "aria-expanded": "false", onclick: () => this.askGoals() }, icon("down"));
    this.dots = h("button", { type: "button", class: "icon-button dots", "aria-haspopup": "menu", "aria-expanded": "false", onclick: () => openMenu(this.dots, tools.goalMenu(now(), this.dots, { board: false }), t("more", { name: now().name })) }, icon("dots"));
    this.clock = h("time", { class: "number" });
    this.press = h("button", { type: "button", class: "icon-button", onclick: act(() => (state.times.on ? tools.stopRecord() : tools.playFocus())) }, icon("stop-on"));
    this.live = h("div", { class: "plan-live", role: "group" }, h("i", { class: "live" }), h("span", { dir: "auto" }), this.clock, this.press);
    this.pages = h("div", { class: "segments", role: "group", "aria-label": t("planner") }, h("i", { class: "thumb", "aria-hidden": "true" }),
      ...[["board", "board", "board"], ["time", "clock", "timeTab"]].map(([page, picture, word]) => h("button", { type: "button", "data-page": page, onclick: () => this.turn(page) }, icon(picture), h("span", {}, t(word)))));
    this.shut = h("button", { type: "button", class: "icon-button plan-shut", "aria-label": t("close"), onclick: () => closeDialog(this.sheet) }, icon("x"));
    this.facts = h("p", { class: "plan-facts" });
    this.gone = h("div", { class: "bar", role: "progressbar", "aria-valuemin": "0" });
    this.count = h("div", { class: "plan-count" });

    // ---- the four columns ----
    this.columns = new Map(STATUSES.map((status) => [status, this.makeColumn(status)]));
    this.tabs = h("div", { class: "segments small plan-tabs", role: "group", "aria-label": t("status") }, h("i", { class: "thumb", "aria-hidden": "true" }), ...STATUSES.map((status) => h("button", { type: "button", "data-status": status, onclick: () => { this.column = status; this.draw(false); this.place(true); } }, t(STATUS_WORDS[status]))));
    this.wall = h("div", { class: "plan-columns" }, ...[...this.columns.values()].map((column) => column.node));
    this.wall.addEventListener("focusin", (event) => { const card = event.target.closest(".plan-card"); if (card && card.dataset.id !== this.at) { this.at = card.dataset.id; this.stops(); } });
    this.record = h("div", { class: "plan-time" });

    this.plan?.remove();
    this.plan = h("div", { class: "plan" }, this.side, h("section", { class: "plan-main" },
      h("header", { class: "plan-head" }, h("div", { class: "plan-name" }, this.title, this.swap, this.dots), this.live, this.pages, this.shut),
      h("div", { class: "plan-sum" }, this.facts, this.gone, this.count), this.tabs, this.wall, this.record));
    this.sheet.prepend(this.plan);
    this.pageThumb?.forget();
    this.tabThumb?.forget();
    this.pageThumb = new Thumb(this.pages);
    this.tabThumb = new Thumb(this.tabs);
    if (this.sheet.open) { this.draw(false); this.place(false); }
  }
  makeColumn(status) {
    const { tools } = this;
    const word = t(STATUS_WORDS[status]);
    const list = h("ul", {});
    const count = h("span", { class: "number" });
    const column = { list, count };
    const parts = [h("header", {}, icon(status === "done" ? "tasks-on" : status), h("h3", {}, word), count)];
    if (status !== "done") {
      // Words like "tomorrow" or "17:00" are understood here too, and said back while you write.
      const said = h("small", {});
      const field = h("input", { class: "input", type: "text", dir: "auto", autocomplete: "off", placeholder: t("taskExample"), "aria-label": t("addTo", { name: word }),
        oninput: () => { const { text, date, time, star } = readTask(field.value, tools.today); said.textContent = text && (date || time || star) ? [date || time ? tools.dueWords({ date: date ?? tools.today, time }) : "", star ? t("important") : ""].filter(Boolean).join(tools.comma()) : ""; },
        onkeydown: (event) => { if (event.key !== "Escape") return; event.preventDefault(); event.stopPropagation(); this.writing(null); column.plus.focus(); },
        onblur: () => setTimeout(() => { if (!field.value.trim() && !column.form.contains(document.activeElement)) this.writing(null, status); }) });
      column.form = h("form", { class: "plan-add", hidden: true, onsubmit: tools.act((event) => {
        event.preventDefault();
        const read = readTask(field.value, tools.today);
        if (!read.text) return field.focus();
        const task = tools.addTask(read, { status, goal: state.goals.some((goal) => goal.id === this.goal) ? this.goal : undefined });
        field.value = said.textContent = "";
        this.fresh = task.id;
      }) }, field, said, h("button", { type: "submit", class: "go", "aria-label": t("addTask"), "data-tip": t("addTask") }, icon("plus")));
      column.field = field;
      column.plus = h("button", { type: "button", class: "icon-button", tip: t("addTo", { name: word }), "aria-expanded": "false", onclick: () => (column.form.hidden ? this.writing(status) : this.writing(null)) }, icon("plus"));
      parts[0].append(column.plus);
      parts.push(column.form);
    }
    column.node = h("section", { class: "plan-column", "data-status": status, "aria-label": word }, ...parts, list);
    column.node.addEventListener("dragover", (event) => this.over(event, column.node));
    column.node.addEventListener("dragleave", (event) => { if (!column.node.contains(event.relatedTarget)) column.node.classList.remove("taking"); });
    column.node.addEventListener("drop", tools.act((event) => this.drop(event, (id) => tools.move(id, status))));
    return column;
  }
  // Opens the line for a new task in one column, or closes them all. only: closes no other one than this.
  writing(status, only) {
    for (const [name, column] of this.columns ?? []) {
      if (!column.form || (only && only !== name)) continue;
      const open = name === status;
      if (!open) { column.field.value = ""; column.form.querySelector("small").textContent = ""; }
      column.form.hidden = !open;
      column.plus.setAttribute("aria-expanded", String(open));
    }
    if (!status) return;
    if (this.page !== "board") this.turn("board");
    if (this.tabs.offsetWidth && this.column !== status) { this.column = status; this.draw(false); this.place(true); }
    this.columns.get(status).field.focus();
  }
  place(glide) {
    this.pageThumb.to(this.pages.querySelector('[aria-pressed="true"]'), glide);
    this.tabThumb.to(this.tabs.querySelector('[aria-pressed="true"]'), glide);
  }

  // ---- drawing ----
  draw(lively) {
    const { tools } = this;
    const goal = state.goals.find((entry) => entry.id === this.goal) ?? null;
    if (!goal && this.goal !== "none") this.goal = "all";
    const cards = tools.cards();
    const its = cards.filter((task) => (goal ? task.goal === goal.id : this.goal === "all" || !tools.goalOf(task)));
    // How long each task took, in one go over the record.
    this.took = new Map();
    for (const entry of state.times.log) if (entry.task) this.took.set(entry.task, (this.took.get(entry.task) ?? 0) + entry.to - entry.from);
    this.drawSide(cards);
    this.drawHead(goal, its);
    const board = this.page === "board";
    this.wall.hidden = this.tabs.hidden = !board;
    this.record.hidden = board;
    if (board) this.arrange(lively, () => this.drawColumns(goal, its)); else this.drawTime(goal);
    this.clocks();
  }
  drawSide(cards) {
    const { tools } = this;
    const open = cards.filter((task) => !task.done);
    this.all.lastChild.textContent = num(open.length);
    this.none.lastChild.textContent = num(open.filter((task) => !tools.goalOf(task)).length);
    rebuild(this.goals, state.goals.map((goal) => {
      const at = tools.goalAt(goal);
      const when = tools.goalWhen(goal, at);
      return h("li", { "data-id": goal.id }, h("button", { type: "button", class: "plan-pick", "data-goal": goal.id, onclick: () => this.choose(goal.id) }, ring(at.share, goal.tint),
        h("b", { dir: "auto" }, goal.name), h("small", { class: "number" }, goal.target ? `${num(Math.round(at.share * 100))}${persian() ? "٪" : "%"}` : at.all ? `${num(at.done)}/${num(at.all)}` : ""), when ? h("span", { class: goal.by && goal.by < tools.today && !at.reached ? "over" : "" }, when) : null));
    }));
    for (const button of this.side.querySelectorAll("[data-goal]")) button.setAttribute("aria-current", String(button.dataset.goal === this.goal));
  }
  drawHead(goal, its) {
    const { tools } = this;
    this.title.textContent = goal ? goal.name : t(this.goal === "none" ? "noGoalTasks" : "allTasks");
    this.dots.hidden = !goal;
    if (goal) this.dots.setAttribute("aria-label", t("more", { name: goal.name }));
    const at = goal && tools.goalAt(goal);
    const open = its.filter((task) => !task.done);
    const late = open.filter((task) => tools.isLate(task)).length;
    const time = its.reduce((sum, task) => sum + this.timeOf(task.id), 0);
    const facts = goal
      ? [goal.target ? null : h("span", {}, at.all ? tools.goalWords(goal, at) : t("goalHint")), tools.goalWhen(goal, at) && h("span", {}, tools.goalWhen(goal, at)), tools.goalPace(goal, at) && h("span", {}, tools.goalPace(goal, at))]
      : [h("span", {}, plural("openTasks", open.length))];
    if (late) facts.push(h("span", { class: "over" }, plural("late", late)));
    if (time >= MINUTE) facts.push(h("span", {}, icon("clock"), h("span", { "data-took": its.some((task) => task.id === state.times.on?.task) ? "all" : undefined }, tools.gap(time))));
    this.facts.replaceChildren(...facts.filter(Boolean));
    this.gone.hidden = !goal || !at.all;
    if (goal && at.all) {
      this.gone.dataset.tint = goal.tint;
      this.gone.setAttribute("aria-label", goal.name);
      this.gone.setAttribute("aria-valuemax", String(at.all));
      this.gone.setAttribute("aria-valuenow", String(Math.min(at.done, at.all)));
      this.gone.setAttribute("aria-valuetext", tools.goalWords(goal, at));
      // The same bar goes on, so it grows instead of jumping.
      if (!this.gone.firstChild) this.gone.append(tools.barFill(at.share)); else this.gone.firstChild.style.setProperty("--share", at.share.toFixed(4));
    }
    if (!this.count.contains(document.activeElement) || !goal?.target) this.count.replaceChildren(...(goal?.target ? [tools.goalSteps(goal)] : []));
    for (const button of this.pages.querySelectorAll("button")) button.setAttribute("aria-pressed", String(button.dataset.page === this.page));
    for (const button of this.tabs.querySelectorAll("button")) button.setAttribute("aria-pressed", String(button.dataset.status === this.column));
    const { on } = state.times;
    const task = tools.focusTask();
    const running = on || (state.focus.endsAt && (task || state.focus.phase !== "work"));
    this.live.hidden = !running;
    if (!running) return;
    this.live.classList.toggle("resting", !on && state.focus.phase !== "work");
    this.live.querySelector("span").textContent = on ? tools.cardOf(on.task)?.text ?? on.text : state.focus.phase === "work" ? task.text : tools.phaseName();
    label(this.press, t(on ? "stopRecord" : "pause"));
    swapIcon(this.press, on ? "stop-on" : "pause-on");
  }
  timeOf(id) { const { on } = state.times; return (this.took.get(id) ?? 0) + (on?.task === id ? Date.now() - on.from : 0); }

  drawColumns(goal, its) {
    const { tools } = this;
    // A task you have just ticked stays where it is for a moment.
    const place = (task) => (tools.settling.has(task.id) ? statusOf({ ...task, done: false }) : statusOf(task));
    for (const [status, column] of this.columns) {
      const list = its.filter((task) => place(task) === status).sort(status === "done" ? byFinished : byDue);
      const some = status === "done" && !this.more ? list.slice(0, MANY) : list;
      column.count.textContent = list.length ? num(list.length) : "";
      column.node.classList.toggle("shown", status === this.column);
      const rest = list.length - some.length;
      column.list.replaceChildren(...some.map((task) => this.card(task, { named: !goal })),
        ...(list.length ? [] : [h("li", { class: "plan-none" }, t(EMPTY[status]))]),
        ...(rest ? [h("li", {}, h("button", { type: "button", class: "text-button", onclick: tools.act(() => { this.more = true; this.draw(true); }) }, t("alsoMany", { n: rest })))] : []));
    }
    this.stops();
    if (this.fresh) { this.wall.querySelector(`[data-id="${this.fresh}"]`)?.scrollIntoView({ block: "nearest" }); this.fresh = null; }
  }
  card(task, { named }) {
    const { tools } = this;
    const { act } = tools;
    const goal = named ? tools.goalOf(task) : null;
    const recorded = state.times.on?.task === task.id;
    const time = this.timeOf(task.id);
    const facts = [
      task.done ? finishedAt(task) > 0 && h("span", {}, tools.dayWords(keyOf(new Date(finishedAt(task))))) : task.date && h("span", { class: tools.isLate(task) ? "over" : "" }, icon("calendar"), tools.dueWords(task)),
      (recorded || time >= MINUTE) && h("span", { class: recorded ? "number on-air" : "number" }, recorded ? h("i", { class: "live" }) : icon("clock"), h("span", { "data-took": recorded ? task.id : undefined }, recorded ? num(stopwatch(time)) : tools.gap(time))),
      goal && h("span", { class: "plan-goal" }, h("i", { class: "tint", "data-tint": goal.tint }), h("bdi", {}, goal.name)),
    ].filter(Boolean);
    const open = h("button", { type: "button", class: "plan-open", "aria-haspopup": "dialog", "aria-expanded": "false", onclick: () => tools.openTask(task, open) },
      h("span", { class: "plan-text", dir: "auto" }, task.text), task.star ? h("span", { class: "star", role: "img", "aria-label": t("importantTask") }, icon("star-on")) : null, facts.length ? h("span", { class: "plan-meta" }, ...facts) : null);
    const card = h("li", { class: `plan-card${task.done ? " done" : ""}${recorded ? " recorded" : ""}`, "data-id": task.id, draggable: "true" },
      h("button", { type: "button", class: "tick", "data-status": statusOf(task), "aria-pressed": String(task.done), "aria-label": t("markDone", { name: task.text }), onclick: act(() => tools.finish(task)) }, icon("check")),
      open,
      task.done && !recorded ? null : h("button", { type: "button", class: "icon-button plan-record", tip: t(recorded ? "stopRecord" : "record"), onclick: act(() => tools.record(task.id)) }, icon(recorded ? "stop-on" : "record")));
    card.addEventListener("dragstart", (event) => { event.dataTransfer.setData("text/task", task.id); event.dataTransfer.effectAllowed = "move"; card.classList.add("dragged"); this.plan.classList.add("dragging"); });
    card.addEventListener("dragend", () => { card.classList.remove("dragged"); this.calmDown(); });
    card.addEventListener("contextmenu", (event) => { event.preventDefault(); tools.openTask(task, open); });
    return card;
  }
  // Draws the columns again and lets every card travel from where it was.
  arrange(lively, draw) {
    const cards = () => [...this.wall.querySelectorAll(".plan-card")];
    const active = this.wall.contains(document.activeElement) ? document.activeElement : null;
    const [row, kind] = [active?.closest(".plan-card")?.dataset.id, active?.className.split(" ")[0]];
    const moving = lively && !calm.on;
    const before = new Map(moving ? cards().map((card) => [card.dataset.id, card.getBoundingClientRect()]) : []);
    if (this.dropped) { const { id, x, y } = this.dropped; const box = before.get(id); if (box) before.set(id, new DOMRect(x - box.width / 2, y - 24, box.width, box.height)); this.dropped = null; }
    for (const twin of this.plan.querySelectorAll(".flying")) twin.remove();
    draw();
    if (row) this.wall.querySelector(`[data-id="${row}"] .${kind}`)?.focus({ preventScroll: true });
    if (!moving) return;
    const home = this.plan.getBoundingClientRect();
    for (const card of cards()) {
      const old = before.get(card.dataset.id);
      const box = card.getBoundingClientRect();
      if (!box.width) continue;
      if (!old?.width) { card.animate([{ opacity: 0, transform: "translateY(-10px) scale(0.96)" }, { opacity: 1, transform: "none" }], FLIGHT); continue; }
      const [dx, dy] = [old.left - box.left, old.top - box.top];
      if (Math.hypot(dx, dy) < 2) continue;
      const path = [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }];
      if (Math.abs(dx) < 2) { card.animate(path, FLIGHT); continue; }
      // On its way to another column it would be cut off at the edge of the list, so a copy makes the journey above them.
      const twin = card.cloneNode(true);
      delete twin.dataset.id;
      twin.classList.add("flying");
      twin.inert = true;
      Object.assign(twin.style, { left: `${box.left - home.left}px`, top: `${box.top - home.top}px`, width: `${box.width}px`, height: `${box.height}px` });
      this.plan.append(twin);
      card.style.opacity = "0";
      twin.animate(path, FLIGHT).finished.finally(() => { twin.remove(); card.style.opacity = ""; });
    }
  }

  // ---- moving things by hand ----
  over(event, place) {
    if (!place || !event.dataTransfer.types.includes("text/task")) return;
    event.preventDefault();
    for (const old of this.plan.querySelectorAll(".taking")) if (old !== place) old.classList.remove("taking");
    place.classList.add("taking");
  }
  drop(event, run) {
    const id = event.dataTransfer.getData("text/task");
    if (!id) return;
    event.preventDefault();
    this.calmDown();
    this.dropped = { id, x: event.clientX, y: event.clientY };
    run(id);
  }
  calmDown() { this.plan.classList.remove("dragging"); for (const old of this.plan.querySelectorAll(".taking")) old.classList.remove("taking"); }

  // The board is one stop for the Tab key: the arrows go from card to card, Tab moves inside a card.
  stops() {
    const cards = [...this.wall.querySelectorAll(".plan-card")];
    const now = cards.find((card) => card.dataset.id === this.at) ?? cards[0];
    for (const card of cards) for (const button of card.querySelectorAll("button")) button.tabIndex = card === now ? 0 : -1;
  }
  keys(event) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented || event.target.closest("input, textarea, [popover]")) return;
    if (event.code === "KeyP" && !event.shiftKey) { event.preventDefault(); return closeDialog(this.sheet); }
    if (event.code === "KeyT" && !event.shiftKey) { event.preventDefault(); return this.writing("todo"); }
    const card = event.target.closest(".plan-card");
    const side = document.documentElement.dir === "rtl" ? -1 : 1;
    const [across, down] = { ArrowRight: [side, 0], ArrowLeft: [-side, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key] ?? [];
    if (!card || across === undefined) return;
    event.preventDefault();
    const column = card.closest(".plan-column");
    const row = [...column.querySelectorAll(".plan-card")].indexOf(card);
    const focus = (node) => node?.querySelector(".plan-open").focus();
    if (down) return event.shiftKey ? undefined : focus(column.querySelectorAll(".plan-card")[row + down]);
    const order = STATUSES.indexOf(column.dataset.status) + across;
    if (event.shiftKey) {
      if (!STATUSES[order]) return;
      if (this.tabs.offsetWidth) this.column = STATUSES[order]; // one column at a time: it goes along
      this.at = card.dataset.id;
      return this.tools.act(() => this.tools.move(card.dataset.id, STATUSES[order]))();
    }
    for (let i = order; STATUSES[i]; i += across) {
      const list = [...this.columns.get(STATUSES[i]).list.querySelectorAll(".plan-card")].filter((other) => other.offsetWidth);
      if (list.length) return focus(list[Math.min(row, list.length - 1)]);
    }
  }
  // In small windows the goals are in a menu.
  askGoals() {
    const { tools } = this;
    openMenu(this.swap, [
      { icon: "board", label: t("allTasks"), end: this.goal === "all" ? icon("check") : undefined, run: () => this.choose("all") },
      ...state.goals.map((goal) => ({ mark: ring(tools.goalAt(goal).share, goal.tint), label: goal.name, end: this.goal === goal.id ? icon("check") : undefined, run: () => this.choose(goal.id) })),
      { icon: "tray", label: t("noGoalTasks"), end: this.goal === "none" ? icon("check") : undefined, run: () => this.choose("none") },
      "line",
      { icon: "plus", label: t("newGoal"), leads: true, run: () => tools.askText(this.swap, { name: t("newGoal"), value: "", save: (name) => this.choose(tools.makeGoal({ name }).id) }) },
    ], t("goals"));
  }

  // ---- the time record ----
  // What was recorded for the goal on show, said with the words and the goal its task has now.
  entries() {
    const { tools } = this;
    const { on, log } = state.times;
    const cards = new Map(tools.cards().map((task) => [task.id, task]));
    const goals = new Map(state.goals.map((goal) => [goal.id, goal]));
    return [...log, ...(on ? [{ id: "now", task: on.task, text: on.text, goal: on.goal, from: on.from, to: Date.now(), running: true }] : [])]
      .map((entry) => { const task = cards.get(entry.task); return { ...entry, text: (task ? task.text : entry.text) || t("focus"), goal: goals.get(task ? task.goal : entry.goal) ?? null }; })
      .filter((entry) => this.goal === "all" || (this.goal === "none" ? !entry.goal : entry.goal?.id === this.goal));
  }
  drawTime(goal) {
    const { tools } = this;
    const { today, cal } = tools;
    const log = this.entries();
    const midnight = (key) => instant(key, "00:00");
    const week = tools.lastWeek().map((key) => ({ key, ms: total(log, midnight(key), midnight(addDays(key, 1))) }));
    const from = midnight(week[0].key);
    const sum = week.reduce((all, day) => all + day.ms, 0);
    const pick = (event, onPick) => tools.chooseTask(event.currentTarget, { name: t("chooseTask"), onPick, ...(goal ? { from: tools.tasksOf(goal) } : {}), write: () => this.writing("todo") });
    const recording = Boolean(state.times.on);
    const held = this.record.contains(document.activeElement) ? [document.activeElement.closest("[data-id]")?.dataset.id, document.activeElement.className.split(" ")[0]] : null;
    const scrolled = this.record.scrollTop;
    const actions = h("div", { class: "row" },
      h("button", { type: "button", class: "button soft plan-start", "aria-haspopup": recording ? undefined : "menu", "aria-expanded": recording ? undefined : "false", onclick: recording ? tools.act(() => tools.stopRecord()) : (event) => pick(event, tools.record) }, icon(recording ? "stop-on" : "record"), t(recording ? "stopRecord" : "record")),
      h("button", { type: "button", class: "button soft plan-by-hand", "aria-haspopup": "menu", "aria-expanded": "false", onclick: (event) => pick(event, (id) => this.addTime(id)) }, icon("plus"), t("addTime")));
    if (!log.length) {
      this.record.replaceChildren(h("div", { class: "nothing" }, h("strong", {}, t("emptyTime")), h("p", {}, t("emptyTimeHint")), actions));
      return;
    }

    // ---- the week, a bar for each day ----
    const most = Math.max(...week.map((day) => day.ms));
    const top = SCALES.find((scale) => scale >= most) ?? SCALES.at(-1);
    const bars = h("figure", { class: "plan-week" }, h("figcaption", {}, h("span", {}, t("last7")), h("strong", { class: "number" }, tools.gap(sum))),
      h("div", { class: "plan-bars" }, ...[1, 0.5].map((part) => h("span", { class: "plan-line", style: `--at: ${part}` }, tools.gap(top * part))),
        h("ol", {}, ...week.map(({ key, ms }) => h("li", { class: key === today ? "is-today" : "", "data-tip": `${cal.named(key)}: ${ms ? tools.gap(ms) : t("noneYet")}`, "aria-label": `${cal.named(key)}: ${ms ? tools.gap(ms) : t("noneYet")}` }, h("i", { style: `--part: ${(ms / top).toFixed(4)}` }), h("span", { "aria-hidden": "true" }, tools.dayLetter(key)))))));

    // ---- where it went ----
    const parts = new Map();
    for (const entry of log) {
      const ms = spent(entry, from);
      if (!ms) continue;
      const by = goal || this.goal === "none" ? entry.task ?? "" : entry.goal?.id ?? "";
      const part = parts.get(by) ?? { ms: 0, name: goal || this.goal === "none" ? entry.text : entry.goal?.name ?? t("noGoalYet"), tint: entry.goal?.tint ?? "" };
      part.ms += ms;
      parts.set(by, part);
    }
    const list = [...parts.values()].sort((a, b) => b.ms - a.ms);
    const few = list.length > 5 ? [...list.slice(0, 4), { name: t("others"), tint: "", ms: list.slice(4).reduce((all, part) => all + part.ms, 0) }] : list;
    const shares = h("figure", { class: "plan-shares" }, h("figcaption", {}, h("span", {}, t(goal || this.goal === "none" ? "byTask" : "byGoal"))),
      h("ul", {}, ...few.map((part) => h("li", {}, h("span", { dir: "auto" }, part.name), h("small", { class: "number" }, tools.gap(part.ms)), h("div", { class: "bar", "data-tint": part.tint }, tools.barFill(part.ms / few[0].ms))))));

    // ---- one line for each stretch, under its day ----
    const days = [...Map.groupBy([...log].sort((a, b) => b.from - a.from), (entry) => keyOf(new Date(entry.from)))];
    const rows = days.slice(0, this.groups).map(([key, entries]) => h("section", { class: "plan-day" },
      h("header", {}, h("h3", {}, tools.dayWords(key)), h("small", { class: "number" }, tools.gap(entries.reduce((all, entry) => all + entry.to - entry.from, 0)))),
      h("ul", {}, ...entries.map((entry) => this.entry(entry)))));
    this.record.replaceChildren(h("div", { class: "plan-charts" }, bars, sum ? shares : null), actions, ...rows,
      ...(days.length > this.groups ? [h("button", { type: "button", class: "text-button plan-older", onclick: () => { this.groups += 14; this.draw(false); } }, t("show"))] : []));
    this.record.scrollTop = scrolled;
    if (held) (held[0] ? this.record.querySelector(`[data-id="${held[0]}"] .${held[1]}`) : this.record.querySelector(`.${held[1]}`))?.focus({ preventScroll: true });
  }
  entry(entry) {
    const { tools } = this;
    const { act } = tools;
    const hour = (ms) => { const at = new Date(ms); return `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`; };
    // Setting one end by hand. The day stays the day it began.
    const change = (end) => (event) => tools.askHour(event.currentTarget, hour(entry[end]), (time) => {
      const next = retime(entry, end, instant(keyOf(new Date(entry.from)), time));
      if (!next) return toast([t("notYet")], t("close"), () => {});
      set("times", amend(state.times, entry.id, next));
    });
    const end = (name, word) => h("button", { type: "button", class: `plan-hour ${name}`, "aria-label": t(word, { time: tools.timeText(entry[name]) }), "aria-haspopup": "dialog", "aria-expanded": "false", onclick: change(name) }, tools.timeText(entry[name]));
    const remove = () => {
      const old = state.times.log.find((other) => other.id === entry.id);
      set("times", forget(state.times, entry.id));
      const [start, rest] = t("deleted", { name: "\u0000" }).split("\u0000");
      toast([start, h("bdi", {}, tools.gap(old.to - old.from)), rest], t("undo"), act(() => set("times", keep(state.times, old))));
    };
    const menu = (event) => {
      const dots = event.currentTarget;
      openMenu(dots, [
        { icon: "tasks", label: t("changeTask"), leads: true, run: () => tools.chooseTask(dots, { now: entry.task, name: t("chooseTask"), onPick: (id) => { const task = tools.cardOf(id); set("times", amend(state.times, entry.id, { task: id, text: task.text, goal: task.goal ?? null })); }, write: () => this.writing("todo") }) },
        "line",
        { icon: "trash", label: t("remove"), danger: true, run: act(remove) },
      ], t("more", { name: entry.text }));
    };
    return h("li", { class: "plan-entry", "data-id": entry.id }, h("i", { class: "tint", "data-tint": entry.goal?.tint ?? "", "data-tip": entry.goal?.name }), h("span", { class: "plan-text", dir: "auto" }, entry.text),
      entry.focus ? h("span", { class: "plan-by-focus", role: "img", "aria-label": t("focus"), "data-tip": t("focus") }, icon("focus")) : null,
      h("span", { class: "plan-hours" }, ...(entry.running ? [h("i", { class: "live" }), h("span", {}, tools.timeText(entry.from))] : [end("from", "startedAt"), h("span", { "aria-hidden": "true" }, "–"), end("to", "endedAt")])),
      h("b", { class: "number", "data-took": entry.running ? "now" : undefined }, entry.running ? num(stopwatch(entry.to - entry.from)) : tools.gap(entry.to - entry.from)),
      entry.running ? h("button", { type: "button", class: "icon-button", tip: t("stopRecord"), onclick: act(() => tools.stopRecord()) }, icon("stop-on")) : h("button", { type: "button", class: "icon-button dots", "aria-label": t("more", { name: entry.text }), "aria-haspopup": "menu", "aria-expanded": "false", onclick: menu }, icon("dots")));
  }
  // Time you forgot to record: half an hour until now, to be set right in the list.
  addTime(id) {
    const { tools } = this;
    const task = tools.cardOf(id);
    const now = Math.floor(Date.now() / MINUTE) * MINUTE;
    set("times", keep(state.times, { id: `h${Date.now().toString(36)}`, task: id, text: task.text, goal: task.goal ?? null, from: now - 30 * MINUTE, to: now }));
  }

  // ---- once a second, while something runs ----
  tick() { if (this.sheet.open) this.clocks(); }
  clocks() {
    const { tools } = this;
    const { on } = state.times;
    if (!this.live.hidden) this.clock.textContent = on ? num(stopwatch(Date.now() - on.from)) : tools.focusClock();
    if (!on) return;
    for (const node of this.plan.querySelectorAll("[data-took]")) {
      const { took } = node.dataset;
      if (took === "now") node.textContent = num(stopwatch(Date.now() - on.from));
      else if (took === on.task) node.textContent = num(stopwatch(this.timeOf(on.task)));
    }
  }
}
