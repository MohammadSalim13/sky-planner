// Menus, dialogs, tips and messages. Everything opens out of the thing you touched, like glass pulled from a drop.
import { h, icon, $ } from "./dom.js";
import { springEasing, calm } from "./motion.js";
import { weekday, addDays } from "../lib/calendar.js";

export const SPRING = springEasing(0.42, 0.72, 0.52);
export const MENU = springEasing(0.34, 0.78, 0.36);
const DIALOG = springEasing(0.36, 0.88, 0.34);
const OUT = "cubic-bezier(0.4, 0, 0.7, 0.2)";
const go = (node, frames, options) => (calm.on ? node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, direction: options.leaving ? "reverse" : "normal" }) : node.animate(frames, options));

function origin(node, from) {
  const box = node.getBoundingClientRect();
  return `${Math.round(from.left + from.width / 2 - box.left)}px ${Math.round(from.top + from.height / 2 - box.top)}px`;
}
export function emerge(node, from, { size, easing, duration }) {
  node.style.transformOrigin = origin(node, from);
  go(node, [{ transform: `scale(${size})`, opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0)", offset: 0.42 }, { transform: "none", opacity: 1, filter: "blur(0)" }], { duration, easing });
}
export const sink = (node) => go(node, [{ transform: "none", opacity: 1 }, { transform: "scale(0.86)", opacity: 0, filter: "blur(6px)" }], { duration: 150, easing: OUT, fill: "forwards", leaving: true });

// ---- floating pieces next to a control ----
// Where the keyboard goes when a piece closes: back to its control, or to the same one of a row that was drawn again meanwhile.
function goBack(anchor, home) {
  if (anchor.isConnected) return anchor.focus({ preventScroll: true });
  const row = anchor.closest("[data-id]")?.dataset.id;
  const [kind] = anchor.className.split(" ");
  if (row && kind) [...home.querySelectorAll(`[data-id="${row}"] .${kind}`)].find((other) => other.offsetWidth)?.focus({ preventScroll: true });
}
export function floating(anchor, node, name) {
  const rtl = document.documentElement.dir === "rtl";
  const from = anchor.getBoundingClientRect();
  node.popover = "auto";
  node.classList.add("sheet", "menu");
  if (name) node.setAttribute("aria-label", name);
  const home = anchor.closest("[popover]") ?? anchor.closest("dialog") ?? document.body; // inside another one, so that one stays open; and inside a dialog, or nothing in it could be pressed
  home.append(node);
  node.showPopover();
  const { width, height } = node.getBoundingClientRect();
  const wide = from.width > width * 0.7; // under a long label the sheet starts where the label starts
  const want = rtl !== wide ? from.left : from.right - width;
  node.style.left = `${Math.max(10, Math.min(innerWidth - width - 10, want))}px`;
  const below = from.bottom + 8;
  node.style.top = `${below + height < innerHeight - 10 ? below : Math.max(10, from.top - height - 8)}px`;
  emerge(node, from, { size: 0.4, easing: MENU, duration: 360 });
  anchor.setAttribute("aria-expanded", "true");
  const close = (back = true) => {
    if (!node.isConnected || node.leaving) return;
    node.leaving = true;
    anchor.setAttribute("aria-expanded", "false");
    if (back) goBack(anchor, home);
    sink(node).finished.finally(() => node.remove());
  };
  node.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "closed" || node.leaving) return;
    anchor.setAttribute("aria-expanded", "false");
    node.leaving = true;
    if (node.contains(document.activeElement)) goBack(anchor, home);
    queueMicrotask(() => node.remove());
  });
  return close;
}

export function openMenu(anchor, items, name) {
  if (anchor.getAttribute("aria-expanded") === "true") return;
  const node = h("div", { role: "menu" });
  let close;
  node.append(...items.filter(Boolean).map((item) => (item === "line" ? h("hr") : h("button", {
    type: "button", role: "menuitem", class: [item.danger && "danger", item.turns && "turns"].filter(Boolean).join(" ") || undefined, tabindex: "-1",
    onclick: () => { close(!item.leads); item.run(); },
  }, item.mark ?? icon(item.icon), h("span", { dir: "auto" }, item.label), item.end ? h("small", {}, item.end) : null))));
  close = floating(anchor, node, name);
  const choices = [...node.querySelectorAll("button")];
  choices[0]?.focus({ preventScroll: true });
  node.addEventListener("keydown", (event) => {
    const at = choices.indexOf(document.activeElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: choices.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    choices[(to + choices.length) % choices.length].focus();
  });
}

// ---- a month you can pick a day from; the calendar card uses the same days ----
// Only the weeks the month needs, and nothing on the days of its neighbours.
export function monthCells(cal, view, { mark, selected, today, disabled, name }) {
  const first = cal.key(view.y, view.m, 1);
  const lead = (weekday(first) - cal.weekStart + 7) % 7;
  const length = cal.monthLength(view.y, view.m);
  const reach = selected >= first && selected <= cal.key(view.y, view.m, length) ? selected : null;
  return [...Array.from({ length: lead }, () => h("i")), ...Array.from({ length }, (_, i) => {
    const key = addDays(first, i);
    const marks = mark?.(key) ?? {};
    const classes = [weekday(key) === cal.restDay ? "rest" : "", marks.off ? "off" : "", key === today ? "current" : "", marks.busy ? "busy" : "", marks.cleared ? "cleared" : "", marks.noted ? "noted" : ""];
    return h("button", {
      type: "button", class: classes.filter(Boolean).join(" "), "data-key": key, tabindex: (reach ? key === reach : i === 0) ? "0" : "-1", "aria-pressed": String(key === selected),
      "aria-label": name(key), disabled: disabled?.(key), "data-tip": marks.event,
    }, cal.digits(cal.parts(key).d));
  })];
}
export function openDayPicker(anchor, { cal, today, selected, words, after, mark, onPick }) {
  let view = cal.parts(selected);
  const title = h("h2", {});
  const days = h("div", { class: "days" });
  const week = h("div", { class: "week", "aria-hidden": "true" }, ...Array.from({ length: 7 }, (_, i) => h("span", {}, cal.letter((cal.weekStart + i) % 7))));
  const paint = (by = 0) => {
    view = by ? cal.shift(view.y, view.m, by) : view;
    title.textContent = cal.monthTitle(view.y, view.m);
    days.replaceChildren(...monthCells(cal, view, { mark, selected, today, disabled: (key) => after && key <= after, name: (key) => cal.long(key) }));
    if (by && !calm.on) days.animate([{ opacity: 0, transform: `translateX(${by * (cal.dir === "rtl" ? -1 : 1) * 14}px)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
  };
  const turn = (name, picture, by) => h("button", { type: "button", class: "icon-button", "aria-label": name, onclick: () => paint(by) }, icon(picture));
  const node = h("div", { class: "picker", role: "dialog", dir: cal.dir, lang: cal.lang }, h("header", { class: "month-head" }, turn(words.back, "back", -1), h("div", { class: "month-name" }, title), turn(words.next, "next", 1)), week, days);
  paint();
  const close = floating(anchor, node, words.name);
  days.addEventListener("click", (event) => { const day = event.target.closest("[data-key]"); if (day) { close(); onPick(day.dataset.key); } });
  (days.querySelector('[tabindex="0"]:not(:disabled)') ?? days.querySelector("button:not(:disabled)"))?.focus({ preventScroll: true });
  days.addEventListener("keydown", (event) => {
    const day = event.target.closest("[data-key]");
    const side = cal.dir === "rtl" ? -1 : 1;
    const by = { ArrowRight: side, ArrowLeft: -side, ArrowDown: 7, ArrowUp: -7 }[event.key];
    if (!day || !by) return;
    event.preventDefault();
    const key = addDays(day.dataset.key, by);
    if (!days.querySelector(`[data-key="${key}"]`)) { view = cal.parts(key); paint(); }
    days.querySelector(`[data-key="${key}"]:not(:disabled)`)?.focus();
  });
}

// ---- dialogs ----
// Nothing behind an open dialog can be pressed, so a message that is showing moves into the dialog, and out again when it closes.
const inFront = () => [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body;
function carryToast(home) {
  const node = $("toast");
  if (node.parentNode === home) return;
  const showing = node.matches(":popover-open");
  home.append(node);
  if (showing) node.showPopover();
}
export function openDialog(dialog, from) {
  if (dialog.open) return;
  const box = (from ?? document.activeElement)?.getBoundingClientRect?.() ?? { left: innerWidth / 2, top: innerHeight / 2, width: 60, height: 60 };
  dialog.showModal();
  carryToast(dialog);
  emerge(dialog, box, { size: 0.82, easing: DIALOG, duration: 340 });
}
export function closeDialog(dialog) {
  if (!dialog.open || dialog.leaving) return;
  dialog.leaving = true;
  sink(dialog).finished.finally(() => { dialog.leaving = false; dialog.close(); carryToast(inFront()); for (const a of dialog.getAnimations()) a.cancel(); });
}
export function dialogFrame(dialog, id, title, closeName, ...body) {
  carryToast(document.body);
  dialog.replaceChildren(
    h("header", { class: "dialog-head" }, h("h2", { id }, title), h("button", { type: "button", class: "icon-button", "aria-label": closeName, onclick: () => closeDialog(dialog) }, icon("x"))),
    h("div", { class: "dialog-body" }, ...body),
  );
  carryToast(inFront());
}
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("cancel", (event) => { event.preventDefault(); closeDialog(dialog); });
  dialog.addEventListener("pointerdown", (event) => { if (event.target === dialog) closeDialog(dialog); });
}

// ---- a short message with one action ----
// It waits while you point at it, and Ctrl+Z or Cmd+Z does the same as its button.
let toastTimer;
let toastRun = null;
let toastGone = null;
export function toast(content, action, run, gone) {
  settle();
  carryToast(inFront());
  const node = $("toast");
  node.querySelector("span").replaceChildren(...content);
  const button = node.querySelector("button");
  button.textContent = action;
  toastRun = run;
  toastGone = gone ?? null;
  button.onclick = takeBack;
  // It stands just above the shortcuts, never on them.
  const dock = $("dock").getBoundingClientRect();
  const over = dock.width && dock.top > innerHeight / 2 && !document.body.classList.contains("hiding");
  node.style.bottom = over ? `${Math.round(innerHeight - dock.top + 12)}px` : "";
  if (!node.matches(":popover-open")) {
    node.showPopover();
    go(node, [{ transform: "translateY(26px) scale(0.86)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 460, easing: SPRING });
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 10000);
}
// The message is over without being taken back: finish what it was holding.
function settle() { const gone = toastGone; toastGone = null; toastRun = null; gone?.(); }
function takeBack() { const run = toastRun; toastGone = null; hideToast(); run?.(); }
export function hideToast() {
  clearTimeout(toastTimer);
  settle();
  const node = $("toast");
  if (!node.matches(":popover-open")) return;
  sink(node).finished.finally(() => { if (!toastRun) node.hidePopover(); for (const a of node.getAnimations()) a.cancel(); });
}
{
  const node = $("toast");
  const wait = () => clearTimeout(toastTimer);
  const resume = () => { if (toastRun && !node.matches(":hover, :focus-within")) { clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 5000); } };
  for (const name of ["pointerenter", "focusin"]) node.addEventListener(name, wait);
  for (const name of ["pointerleave", "focusout"]) node.addEventListener(name, () => setTimeout(resume));
  addEventListener("keydown", (event) => {
    if (!toastRun || event.code !== "KeyZ" || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.target.closest?.("input, textarea")) return;
    event.preventDefault();
    takeBack();
  });
}

// ---- names of the icon buttons, when you rest on them ----
const tip = $("tip");
tip.hidden = false;
tip.popover = "manual";
let tipTimer;
let tipFor = null;
let used = null; // just clicked: it stays quiet until the pointer has left it
let usedAt = [0, 0];
function hideTip() { clearTimeout(tipTimer); tipFor = null; if (tip.matches(":popover-open")) tip.hidePopover(); }
function showTip(node) {
  if (!node.isConnected || !node.dataset.tip || document.querySelector(".menu")) return;
  tip.textContent = node.dataset.tip;
  tip.showPopover();
  const box = node.getBoundingClientRect();
  const own = tip.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(innerWidth - own.width - 8, box.left + box.width / 2 - own.width / 2))}px`;
  tip.style.top = `${box.top - own.height - 8 > 6 ? box.top - own.height - 8 : box.bottom + 8}px`;
  if (!calm.on) tip.animate([{ opacity: 0, transform: "scale(0.92)" }, { opacity: 1, transform: "none" }], { duration: 140, easing: "ease-out" });
}
// What changes under a pointer that rests where it clicked says nothing either.
const rests = (event) => Math.hypot(event.clientX - usedAt[0], event.clientY - usedAt[1]) < 4;
// The same button, drawn again after the click.
const again = (node) => Boolean((node.id && node.id === used?.id) || (node.dataset.key && node.dataset.key === used?.dataset.key));
addEventListener("pointerover", (event) => {
  let node = event.target.closest?.("[data-tip]") ?? null;
  if (used && node && again(node)) used = node;
  if (used && node !== used && !rests(event)) used = null;
  if (node === tipFor) return;
  const quick = tipFor !== null;
  hideTip();
  if (!node || used || event.pointerType === "touch") return;
  tipFor = node;
  tipTimer = setTimeout(() => showTip(node), quick ? 60 : 480);
});
addEventListener("focusin", (event) => { const node = event.target.closest?.("[data-tip]"); hideTip(); if (node && !again(node) && node.matches(":focus-visible")) { tipFor = node; tipTimer = setTimeout(() => showTip(node), 240); } });
addEventListener("pointerdown", (event) => { used = event.target.closest?.("[data-tip]") ?? null; usedAt = [event.clientX, event.clientY]; hideTip(); });
for (const name of ["keydown", "focusout", "blur"]) addEventListener(name, hideTip);
