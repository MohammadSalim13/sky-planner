// One task with everything about it: its words, its column, when it is due, its goal and the time it took.
// It opens from the sky, from a day's list and from the board, and stays right while things change around it.
import { state, on } from "../lib/store.js";
import { STATUSES, statusOf } from "../lib/plan.js";
import { total, stopwatch } from "../lib/times.js";
import { daysBetween, instant } from "../lib/calendar.js";
import { h, icon, label, swapIcon } from "./dom.js";
import { t, num, plural } from "./words.js";
import { floating } from "./overlays.js";
import { Thumb } from "./thumb.js";

export const STATUS_WORDS = { backlog: "backlog", todo: "toDo", doing: "inProgress", done: "doneWord" };
// Everything recorded for a task, with the recording that runs now.
export const timeOf = (id) => total(state.times.log.filter((entry) => entry.task === id)) + (state.times.on?.task === id ? Date.now() - state.times.on.from : 0);

let shown = null; // draws the open card again
let thumb = null;
export const paintCard = () => shown?.();
on(["tasks", "todos", "goals", "times", "focus"], paintCard);

// "in 2 h 10 min", "3 days over", or nothing for a task without a day.
export function whenWords(task, { today, gap }) {
  if (!task.date) return null;
  if (task.done) return { words: t("isDone") };
  const days = daysBetween(today, task.date);
  const left = task.time ? instant(task.date, task.time) - Date.now() : null;
  if (days < 0) return { words: plural("daysOver", -days), over: true };
  if (days === 0 && left !== null) return left < 0 ? { words: t("agoTime", { gap: gap(-left) }), over: true } : { words: t("inTime", { gap: gap(left) }) };
  return { words: days === 0 ? t("dueToday") : plural("daysLeft", days) };
}

// tools: what the planner itself knows how to do with a task (see main.js).
export function openCard(id, from, tools) {
  const task = () => tools.cardOf(id);
  if (!task() || from.getAttribute("aria-expanded") === "true") return;
  const { act } = tools;

  const when = h("p", { class: "when" });
  const star = h("button", { type: "button", class: "icon-button star-button", onclick: act(() => tools.change(id, { star: !task().star })) }, icon("star"));
  const bin = h("button", { type: "button", class: "icon-button", tip: t("remove"), onclick: act(() => { const gone = task(); close(); if (gone) tools.removeTask(gone); }) }, icon("trash"));
  const words = h("textarea", { class: "title", rows: "1", dir: "auto", "aria-label": t("taskText"),
    onkeydown: (event) => { if (event.key !== "Enter" && event.key !== "Escape") return; event.preventDefault(); event.stopPropagation(); if (event.key === "Escape") words.value = task()?.text ?? ""; words.blur(); },
    onblur: act(() => { const now = task(); if (now && words.value.trim() && words.value !== now.text) tools.rewrite(id, words.value); paint(); }) });
  const states = h("div", { class: "segments small", role: "group", "aria-label": t("status") }, h("i", { class: "thumb", "aria-hidden": "true" }),
    ...STATUSES.map((status) => h("button", { type: "button", "data-status": status, onclick: act(() => (status === "done" && !task().done ? tools.finish(task()) : tools.move(id, status))) }, t(STATUS_WORDS[status]))));
  const day = h("button", { type: "button", class: "value", "aria-haspopup": "menu", "aria-expanded": "false", onclick: () => tools.askDue(day, id) });
  const hour = h("button", { type: "button", class: "value", "aria-haspopup": "dialog", "aria-expanded": "false", onclick: () => tools.askTime(hour, task()) });
  const goal = h("button", { type: "button", class: "value", "aria-haspopup": "menu", "aria-expanded": "false", onclick: () => tools.askGoal(goal, id) }, h("i", { class: "tint" }), h("span", { dir: "auto" }));
  const time = h("span", { class: "number" });
  const record = h("button", { type: "button", class: "button soft", onclick: act(() => tools.record(id)) }, icon("record"), h("span"));
  const focus = h("button", { type: "button", class: "button soft", onclick: () => { const running = state.focus.endsAt && state.focus.on === id; close(); if (!running) tools.startFocus(id); tools.showFocus(); } }, icon("focus"), h("span"));
  const node = h("div", { class: "task-card", role: "dialog" },
    h("header", {}, when, star, bin), words, states,
    h("dl", {}, h("div", {}, h("dt", {}, t("due")), h("dd", {}, day, hour)), h("div", {}, h("dt", {}, t("goalWord")), h("dd", {}, goal)), h("div", {}, h("dt", {}, t("timeSpent")), h("dd", {}, time))),
    h("div", { class: "row" }, record, focus));

  function paint() {
    const now = task();
    if (!now) return close(false);
    const soon = whenWords(now, tools);
    when.textContent = soon?.words ?? "";
    when.classList.toggle("over", Boolean(soon?.over));
    label(star, t(now.star ? "notImportant" : "important"));
    star.setAttribute("aria-pressed", String(Boolean(now.star)));
    swapIcon(star, now.star ? "star-on" : "star");
    if (document.activeElement !== words) words.value = now.text;
    for (const button of states.querySelectorAll("button")) button.setAttribute("aria-pressed", String(button.dataset.status === statusOf(now)));
    thumb?.to(states.querySelector('[aria-pressed="true"]'), thumb.placed);
    day.textContent = now.date ? tools.dayWords(now.date) : t("noDue");
    day.classList.toggle("none", !now.date);
    day.setAttribute("aria-label", `${t("due")}: ${day.textContent}`);
    hour.hidden = !now.date;
    hour.textContent = now.time ? tools.timeText(instant(now.date, now.time)) : t("setTime");
    hour.classList.toggle("none", !now.time);
    const its = tools.goalOf(now);
    goal.querySelector("span").textContent = its?.name ?? t("noGoalYet");
    goal.setAttribute("aria-label", `${t("goalWord")}: ${its?.name ?? t("noGoalYet")}`);
    goal.querySelector("i").dataset.tint = its?.tint ?? "";
    goal.classList.toggle("none", !its);
    const running = state.times.on?.task === id;
    time.textContent = running ? num(stopwatch(timeOf(id))) : timeOf(id) ? tools.gap(timeOf(id)) : t("noneYet");
    time.classList.toggle("none", !timeOf(id));
    record.hidden = now.done && !running;
    record.classList.toggle("on-air", running);
    swapIcon(record, running ? "stop-on" : "record");
    record.querySelector("span").textContent = t(running ? "stopWord" : "record");
    focus.hidden = now.done;
    focus.querySelector("span").textContent = state.focus.endsAt && state.focus.on === id ? t("focusing") : t("focusFor", { n: state.focus.minutes });
  }
  const close = floating(from, node, task().text);
  thumb?.forget();
  thumb = new Thumb(states);
  shown = () => { if (node.isConnected && !node.leaving) paint(); else shown = null; };
  paint();
  states.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
}
