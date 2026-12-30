// Choosing a time with two wheels that roll under a glass bar.
import { h } from "./dom.js";
import { floating } from "./overlays.js";
import { num, persian } from "./words.js";
import { calm } from "./motion.js";

const ROW = 38;
const TURNS = 5; // the same numbers several times over, so the wheel has no end

// values: [{ value, text }]. Calls change(value) whenever another row reaches the middle.
function wheel(name, values, chosen, change, endless = true) {
  const turns = endless ? TURNS : 1;
  const rows = Array.from({ length: turns }, () => values).flat();
  const middle = Math.floor(turns / 2) * values.length;
  const list = h("ul", {}, ...rows.map((row) => h("li", {}, row.text)));
  const box = h("div", { class: "wheel", role: "spinbutton", tabindex: "0", "aria-label": name, "aria-valuemin": String(values[0].value), "aria-valuemax": String(values.at(-1).value) }, list);
  let at = -1;
  let led = false; // the wheel is rolling to a row that has already been chosen
  const choose = (row) => {
    at = Math.min(rows.length - 1, Math.max(0, row));
    box.setAttribute("aria-valuenow", String(rows[at].value));
    box.setAttribute("aria-valuetext", rows[at].text);
    change(rows[at].value);
  };
  const roll = (row, smooth = true) => { choose(row); led = true; box.scrollTo({ top: at * ROW, behavior: smooth && !calm.on ? "smooth" : "instant" }); };
  box.addEventListener("scroll", () => { const row = Math.round(box.scrollTop / ROW); if (!led && row !== at) choose(row); }, { passive: true });
  for (const name of ["wheel", "pointerdown", "touchstart"]) box.addEventListener(name, () => { led = false; }, { passive: true });
  // Back to the middle copy of the numbers once it stands still, so the wheel has no end.
  box.addEventListener("scrollend", () => { const same = middle + (at % values.length); if (endless && same !== at && Math.abs(box.scrollTop - at * ROW) < 2) roll(same, false); led = false; });
  box.addEventListener("click", (event) => { const row = [...list.children].indexOf(event.target.closest("li")); if (row >= 0) roll(row); });
  let typed = "";
  let typing;
  box.addEventListener("keydown", (event) => {
    const by = { ArrowUp: -1, ArrowDown: 1, PageUp: -3, PageDown: 3 }[event.key];
    if (by) { event.preventDefault(); return roll(at + by); }
    if (!/^[0-9۰-۹]$/.test(event.key)) return;
    typed = (typed + "۰۱۲۳۴۵۶۷۸۹".indexOf(event.key).toString().replace("-1", event.key)).slice(-2);
    clearTimeout(typing);
    typing = setTimeout(() => { typed = ""; }, 900);
    const found = values.findIndex((row) => row.value === Number(typed));
    if (found >= 0) roll(middle + found);
  });
  return { box, start() { roll(middle + Math.max(0, values.findIndex((row) => row.value === chosen)), false); } };
}

// time: "17:30" or null. onPick gets a time, or null for none.
export function openTimeWheel(anchor, { time, suggest, clock24, words, onPick }) {
  if (anchor.getAttribute("aria-expanded") === "true") return;
  let [hour, minute] = (time ?? suggest ?? "09:00").split(":").map(Number);
  let half = hour < 12 ? 0 : 1;
  const two = (n) => num(String(n).padStart(2, "0"));
  const steps = Array.from({ length: 12 }, (_, i) => i * 5);
  if (!steps.includes(minute)) steps.splice(steps.findIndex((step) => step > minute) === -1 ? steps.length : steps.findIndex((step) => step > minute), 0, minute);
  const hours = clock24
    ? wheel(words.hour, Array.from({ length: 24 }, (_, i) => ({ value: i, text: two(i) })), hour, (value) => { hour = value; })
    : wheel(words.hour, [12, ...Array.from({ length: 11 }, (_, i) => i + 1)].map((value) => ({ value, text: num(value) })), hour % 12 || 12, (value) => { hour = value; });
  const minutes = wheel(words.minute, steps.map((value) => ({ value, text: two(value) })), minute, (value) => { minute = value; });
  const halves = clock24 ? null : wheel(words.half, [{ value: 0, text: words.am }, { value: 1, text: words.pm }], half, (value) => { half = value; }, false);
  const pick = () => { const real = clock24 ? hour : (hour % 12) + half * 12; close(); onPick(`${String(real).padStart(2, "0")}:${String(minute).padStart(2, "0")}`); };
  const node = h("form", { class: "time-sheet", role: "dialog", onsubmit: (event) => { event.preventDefault(); pick(); } },
    h("div", { class: "wheels", dir: "ltr" }, hours.box, h("b", { "aria-hidden": "true" }, ":"), minutes.box, halves?.box),
    h("div", { class: "row" }, h("button", { type: "submit", class: "button" }, words.set), time && words.none ? h("button", { type: "button", class: "button soft", onclick: () => { close(); onPick(null); } }, words.none) : null));
  node.addEventListener("keydown", (event) => { if (event.key === "Enter" && event.target.closest(".wheel")) { event.preventDefault(); pick(); } });
  const close = floating(anchor, node, words.name);
  for (const part of [hours, minutes, halves]) part?.start();
  hours.box.focus({ preventScroll: true });
  if (persian()) node.lang = "fa";
}
