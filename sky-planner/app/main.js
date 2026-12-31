import { load, state, on, set, newId, snapshot, restore } from "../lib/store.js";
import { calendar, keyOf, addDays, daysBetween, weekday, instant, nextNowruz, toLatinDigits } from "../lib/calendar.js";
import { occasions, comingHolidays } from "../lib/holidays.js";
import { ghamariFor, azanTimes, nextAzan, methodFor, METHODS } from "../lib/azan.js";
import { readTask as read } from "../lib/read-task.js";
import { sunTimes, sunHeight, moonPhase, moonName } from "../lib/sun.js";
import { IRAN, WORLD } from "../lib/cities.js";
import * as photos from "../lib/photos.js";
import { saveBackup, readBackup, loadBackup } from "../lib/backup.js";
import * as weather from "../lib/weather.js";
import { PHASES, isPaused, lengthOf, timeLeft, partGone, begin, pause, reset, goTo, workOn, skip, finish as finishPhase, stretch, minutesOf } from "../lib/pomodoro.js";
import { keep, start as startTimes, stop as stopTimes, signed, stopwatch, total } from "../lib/times.js";
import { TINTS, statusOf, moveTo, progressOf, byDue, finishedAt } from "../lib/plan.js";
import { $, h, s, icon, weatherIcon, swapIcon, label, rebuild } from "./dom.js";
import { t, num, plural, words_, setLanguage, persian, cityName } from "./words.js";
import { VERSIONS } from "./versions.js";
import { calm } from "./motion.js";
import { Surfaces } from "./surfaces.js";
import { Backdrop } from "./backdrop.js";
import { DayArc } from "./arc.js";
import { Dock } from "./dock.js";
import { Thumb, applyThumbs } from "./thumb.js";
import { gauge, stalks, daysAhead } from "./charts.js";
import { openTimeWheel } from "./wheel.js";
import { chime } from "./chime.js";
import { openCard, paintCard } from "./task-card.js";
import { Board } from "./board.js";
import { DaySheet } from "./day-sheet.js";
import { floating, openMenu, openDayPicker, monthCells, openDialog, closeDialog, dialogFrame, toast, hideToast, SPRING } from "./overlays.js";

const root = document.documentElement;
const isNewTab = location.search === "";
const isFloating = location.search !== "" && location.search !== "?page";
const small = matchMedia("(max-width: 1179px)");
const less = matchMedia("(prefers-reduced-motion: reduce)");
const MINUTE = 60000;

await load();
// Someone who turned the new-tab planner off gets Chrome's own page back.
if (isNewTab && !state.settings.newtab) await chrome.tabs.update({ url: "chrome://new-tab-page" });

// ================= Language, calendars, small helpers =================
let cal; // the calendar on show
let others = []; // the same days in the other calendars
let lunar = null; // the Ghamari calendar and the azan times, once they are switched on
let today = keyOf(new Date());
let selected = today;
let monthShown; // the month on show, in the active calendar

const readNumber = (text) => Number(toLatinDigits(text).replace(/[^\d.]/g, ""));
const patch = (list, id, change) => set(list, state[list].map((item) => (item.id === id ? { ...item, ...change } : item)));
const setting = (change) => set("settings", { ...state.settings, ...change });
const grouped = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const short = { notation: "compact", maximumFractionDigits: 1 };
const compact = { en: new Intl.NumberFormat("en", short), fa: new Intl.NumberFormat("fa", short) };
const brief = (value) => compact[persian() ? "fa" : "en"].format(value); // "120M", «۱۲۰ میلیون»
// "+10M", or in Persian "+۱۰ میلیون", with the sign kept in front of the number.
const stepText = (sign, value) => brief(value).replace(/^[\d۰-۹.,٫٬]+/, (digits) => `\u2066${sign}${digits}\u2069`);
const amount = (value) => num(grouped.format(value));
const name_ = (text) => h("bdi", {}, text);
const dayText = (key) => h("bdi", { lang: cal.lang }, cal.dated(key, today));

function dayName(key) {
  return { 0: t("today"), 1: t("tomorrow"), "-1": t("yesterday") }[daysBetween(today, key)] ?? null;
}
const dayWords = (key) => dayName(key) ?? cal.dated(key, today);

function clockText(ms) {
  const date = new Date(ms);
  const minutes = String(date.getMinutes()).padStart(2, "0");
  if (state.settings.clock24) return { time: num(`${String(date.getHours()).padStart(2, "0")}:${minutes}`), half: "" };
  return { time: num(`${date.getHours() % 12 || 12}:${minutes}`), half: t(date.getHours() < 12 ? "am" : "pm") };
}
const nearest = (ms) => Math.round(ms / MINUTE) * MINUTE; // sunrise at 7:13:40 is written as 7:14
const timeText = (ms) => { const { time, half } = clockText(ms); return half ? `${time} ${half}` : time; };
function gap(ms) {
  const minutes = Math.max(0, Math.round(ms / MINUTE));
  const hours = Math.floor(minutes / 60);
  if (!hours) return t("minutes", { n: minutes });
  return minutes % 60 ? t("hoursMinutes", { h: hours, m: minutes % 60 }) : t("hours", { h: hours });
}

// Deleting something you wrote can always be taken back for a few seconds.
function remove(list, gone) {
  const before = state[list];
  const ids = new Set(gone.map((item) => item.id));
  set(list, before.filter((item) => !ids.has(item.id)));
  const single = gone.length === 1 && (gone[0].text ?? gone[0].name).trim().split("\n")[0].slice(0, 40);
  const [start, end] = t("deleted", { name: "\u0000" }).split("\u0000");
  toast(single ? [start, name_(single), end] : [t("deletedMany", { n: gone.length })], t("undo"), () => {
    // Put each item back where it was, keeping anything changed since.
    const now = [...state[list]];
    for (const item of gone) if (!now.some((entry) => entry.id === item.id)) now.splice(before.indexOf(item), 0, item);
    set(list, now);
  });
}

// Rows slide to their new places instead of jumping.
let lively = false; // set while the person's own action is being shown
function flow(box, nodes) {
  if (!lively || calm.on || !box.childElementCount) return rebuild(box, nodes);
  const before = new Map([...box.children].map((node) => [node.dataset.id, node.getBoundingClientRect().top]));
  rebuild(box, nodes);
  for (const node of box.children) {
    const old = before.get(node.dataset.id);
    if (old === undefined) { if (node.dataset.id) node.animate([{ opacity: 0, transform: "translateY(-10px) scale(0.96)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: SPRING }); continue; }
    const by = old - node.getBoundingClientRect().top;
    if (Math.abs(by) > 1) node.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 480, easing: SPRING });
  }
}
// A long list is one stop for the Tab key: the arrows move between its rows, Tab moves inside a row.
// side(event): how many rows an arrow key goes. Returns the function that puts the stops right after the list is redrawn.
function rove(box, side) {
  const rows = () => [...box.querySelectorAll("li[data-id]")].filter((row) => row.offsetWidth);
  const buttons = (row) => [...row.querySelectorAll("a, button")];
  let at = null;
  const settle = () => {
    const list = rows();
    const now = list.find((row) => row.dataset.id === at) ?? list[0];
    for (const row of list) for (const button of buttons(row)) button.tabIndex = row === now ? 0 : -1;
  };
  box.addEventListener("focusin", (event) => { const row = event.target.closest("li[data-id]"); if (row && row.dataset.id !== at) { at = row.dataset.id; settle(); } });
  box.addEventListener("keydown", (event) => {
    const by = event.target.matches("a, button") && !event.defaultPrevented ? side(event) : 0;
    const row = event.target.closest("li[data-id]");
    if (!by || !row) return;
    event.preventDefault();
    const list = rows();
    const next = list[Math.min(list.length - 1, Math.max(0, list.indexOf(row) + by))];
    const kind = event.target.className.split(" ")[0];
    (buttons(next).find((button) => button.className.split(" ")[0] === kind) ?? buttons(next)[0]).focus();
  });
  return settle;
}
const act = (run) => (...values) => { lively = true; try { return run(...values); } finally { lively = false; } };
const pop = (node) => { if (node && !calm.on) node.animate([{ scale: 0.6 }, { scale: 1 }], { duration: 480, easing: SPRING }); };

// ================= The picture and the glass =================
const surfaces = new Surfaces();
const backdrop = new Backdrop($("scene"), surfaces, {
  onTheme(dark) {
    root.dataset.theme = dark ? "dark" : "light";
    rememberLook();
  },
  onPlayed() { paintPlay(); paintNow(true); },
  onSize() { arrange(); },
  onStep() { applyThumbs(); dock.apply(); },
  onFrame(at) {
    arc.follow();
    root.classList.toggle("night-sky", (backdrop.last?.sunAlt ?? 9) < -4);
    if ((backdrop.elsewhere || paintNow.away) && at - (paintNow.at ?? 0) > 70) { paintNow.at = at; paintNow.away = backdrop.elsewhere; paintNow(); }
  },
});
function rememberLook() {
  try { localStorage.setItem("sky:look", JSON.stringify({ theme: root.dataset.theme, lang: root.lang, scene: root.dataset.scene })); } catch { /* storage is off */ }
}
// The magnifying glass a drop turns into while it is held.
function lens(spot) {
  const surface = surfaces.of($("lens"));
  if (!surface || root.dataset.glass !== "gl") return;
  if (spot) Object.assign(surface, spot, { radius: spot.h / 2, touch: [spot.x + spot.w / 2, spot.y + spot.h / 2] });
  surface.alpha.set(spot ? Math.min(1, spot.held) : 0);
}
const railThumb = new Thumb($("rail"), { lens });
const padThumb = new Thumb($("pad-tabs"), { lens });
const kindThumb = new Thumb($("kinds"), { lens });
const hourThumb = new Thumb($("hours"), { lens });

const arc = new DayArc(backdrop, {
  clock: (ms) => timeText(ms),
  nearest,
  gap,
  words: t,
  open: openTask,
  menu: (tasks, from) => openMenu(from, tasks.map((task) => ({ icon: task.star ? "star-on" : "clock", label: task.text, end: timeText(task.at), leads: true, run: () => openTask(task, from) })), t("tasks")),
  change: () => { paintNow(true); backdrop.request(); },
  drop: act(timeTask),
});
const dock = new Dock($("dock-room"), $("dock"), $("dock-list"), $("dock-name"), {
  changed: () => backdrop.request(),
  resized: () => { surfaces.stale = true; },
  order: (ids) => set("links", ids.map((id) => state.links.find((link) => link.id === id)).filter(Boolean)),
});

// Tells the landscape where the planner stands, so the sun, the lake and the animals stay in the open.
function arrange() {
  if (small.matches) { backdrop.frameFor({ lean: 0, crest: 150, top: false }); return; }
  const rtl = root.dir === "rtl";
  const bar = $("top").getBoundingClientRect();
  backdrop.frameFor({ lean: rtl ? 1 : -1, crest: bar.bottom + 76, top: true });
  paintArc();
}
const lineShown = () => state.settings.dayLine !== false; // a backup from before this setting says nothing about it
function paintArc(now = backdrop.now()) {
  if (small.matches || !lineShown()) return;
  const { lat, lng } = state.settings.city;
  const [bar, side] = [$("top").getBoundingClientRect(), $("panel").getBoundingClientRect()];
  if (!side.width) return;
  const rtl = root.dir === "rtl";
  const tasks = state.tasks.filter((task) => task.time && Math.abs(daysBetween(today, task.date)) < 2).map((task) => ({ ...task, at: instant(task.date, task.time) })).sort((a, b) => a.at - b.at);
  arc.set({ now, times: sunTimes(now, lat, lng), tasks, south: lat < 0, room: { left: rtl ? side.right + 16 : bar.left, right: rtl ? bar.right : side.left - 16, top: bar.bottom + 8, floor: $("photos").getBoundingClientRect().top } });
}

// ================= Clock =================
function paintClock(ms, still) {
  const { time, half } = clockText(ms);
  const box = $("clock");
  const text = time + half;
  if (box.dataset.text === text) return;
  const old = box.dataset.text ?? "";
  box.dataset.text = text;
  box.setAttribute("datetime", new Date(ms).toTimeString().slice(0, 5));
  const roll = !still && !calm.on && !backdrop.elsewhere && old.length === text.length;
  const turn = { duration: 260, easing: "cubic-bezier(0.3, 0.1, 0.2, 1)", fill: "both" };
  const digits = [...time].map((mark, i) => {
    const now = h("span", {}, mark);
    const digit = h("span", { class: "digit" }, now);
    if (roll && old[i] !== mark) {
      const gone = h("i", { "aria-hidden": "true" }, old[i]);
      digit.append(gone);
      now.style.display = "inline-block";
      now.animate([{ transform: "translateY(45%)", opacity: 0 }, { transform: "none", opacity: 1 }], turn);
      gone.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-45%)", opacity: 0 }], turn).finished.finally(() => gone.remove());
    }
    return digit;
  });
  box.replaceChildren(...digits, ...(half ? [h("small", {}, half)] : []));
}
function paintNow(still = false) {
  const now = backdrop.now();
  const day = keyOf(new Date(now));
  paintClock(now, still);
  const stamp = `${day} ${cal.kind} ${cal.lang} ${root.lang} ${others.map((other) => other.short(day))}`;
  if ($("date").dataset.stamp !== stamp) {
    $("date").dataset.stamp = stamp;
    $("date").replaceChildren(h("bdi", { lang: cal.lang }, cal.named(day)));
    $("other-date").replaceChildren(...sideBySide(others.map((other) => h("bdi", { lang: other.lang }, other.short(day)))));
  }
  paintArc(now);
}

// ================= Weather =================
const degrees = (celsius) => { const value = Math.round(state.settings.fahrenheit ? celsius * 1.8 + 32 : celsius); return `\u2066${value < 0 ? "−" : ""}${num(Math.abs(value))}°\u2069`; };
const windText = (kmh) => (state.settings.fahrenheit ? t("mph", { n: Math.round(kmh / 1.609) }) : t("kmh", { n: Math.round(kmh) }));
const checkWeather = (force) => weather.refresh(() => paintWeather(), force);
const sky = (code, day) => { const look = weather.describe(code, day); return { ...look, text: words_("sky")[look.word] }; };

// The moon's face tonight, drawn small.
function moonGlyph(phase) {
  const lit = Math.cos(phase * 2 * Math.PI); // 1 new, -1 full
  const right = phase < 0.5;
  const bulge = `A${Math.abs(lit * 8).toFixed(2)} 8 0 0 ${(lit > 0) === right ? 0 : 1} 10 2`;
  return s("svg", { class: "phase", viewBox: "0 0 20 20", "aria-hidden": "true" }, s("circle", { cx: 10, cy: 10, r: 8 }), s("path", { d: `M10 2A8 8 0 0 ${right ? 1 : 0} 10 18${bulge}Z` }));
}

let weatherStamp = "";
function paintWeather() {
  const { city, fahrenheit, clock24 } = state.settings;
  const place = city.name === "My location" ? t("myArea") : cityName(city.name);
  const data = state.weather?.place === weather.placeOf(city) ? state.weather : null;
  const now = Date.now();
  const light = sunHeight(now, city.lat, city.lng) > -0.8; // a reading from an hour ago may still say it is day
  // Only redrawn when something in it changes, so what you scrolled to stays put.
  const stamp = JSON.stringify([data?.at, weather.failed, place, today, new Date(now).getHours(), light, data && now - data.at > 90 * MINUTE, fahrenheit, clock24, root.lang]);
  if (stamp === weatherStamp && $("view-weather").childElementCount) return;
  weatherStamp = stamp;
  const chip = $("weather-now");
  const view = $("view-weather");
  const title = viewHead([name_(place)]);
  if (!data) {
    const text = t(weather.failed ? "noWeather" : "loadingWeather");
    chip.replaceChildren(weatherIcon("w-cloud"), h("span", {}, weather.failed ? t("retry") : t("loadingWeather")));
    label(chip, text);
    view.replaceChildren(title, h("div", { class: "nothing" }, h("strong", {}, text), weather.failed ? h("button", { type: "button", class: "button soft", onclick: (event) => { event.currentTarget.disabled = true; checkWeather(true); } }, t("retry")) : null));
    return;
  }
  const look = sky(data.now.code, light);
  const days = data.days.filter((day) => day.key >= today).slice(0, 6);
  const first = days[0];
  chip.replaceChildren(weatherIcon(look.icon), h("b", {}, degrees(data.now.temp)), h("span", {}, look.text), h("span", { class: "range-text" }, first ? `${degrees(first.high)} / ${degrees(first.low)}` : ""));
  label(chip, t("weatherButton", { text: look.text, temp: degrees(data.now.temp) }));
  delete chip.dataset.tip; // the words are already on it

  const wet = weather.nextWet(data, now);
  const level = weather.airLevel(data.air);
  const hours = data.hours.filter((hour) => hour.at > now).filter((_, i) => i % 2 === 0).slice(0, 12);
  const old = now - data.at > 90 * MINUTE;
  const lows = Math.min(...days.map((day) => day.low));
  const highs = Math.max(...days.map((day) => day.high));
  const span = Math.max(1, highs - lows);
  const [credit, tail] = t("source", { link: "\u0000" }).split("\u0000");
  const sun = sunTimes(now, city.lat, city.lng);
  const kept = [view.querySelector(".scroll")?.scrollTop ?? 0, view.querySelector(".hours")?.scrollLeft ?? 0];
  view.replaceChildren(title, h("div", { class: "scroll" },
    h("div", { class: "weather-big" }, weatherIcon(look.icon), h("b", {}, degrees(data.now.temp)),
      h("p", {}, h("strong", {}, look.text), t("feels", { n: degrees(data.now.feels) }))),
    h("div", { class: "facts" },
      h("div", {}, icon("wind"), h("span", {}, t("wind")), h("b", { class: "number" }, windText(data.now.wind))),
      h("div", {}, icon("drop"), h("span", {}, t("humidity")), h("b", { class: "number" }, `${num(Math.round(data.now.humidity))}${persian() ? "٪" : "%"}`)),
      wet?.already ? null : h("p", { class: "full" }, wet ? t(wet.snow ? "snowFrom" : "rainFrom", { time: timeText(wet.at) }) : t("dry"))),
    level === null ? null : h("div", { class: "air" }, h("p", {}, h("span", {}, t("air")), h("b", { class: "number" }, `${num(Math.round(data.air))}${persian() ? "،" : ","} `, words_("airWords")[level])),
      h("div", { class: "scale", "aria-hidden": "true" }, h("i", { style: `left:${Math.min(98, Math.max(2, (data.air / 301) * 100)).toFixed(1)}%` }))),
    hours.length ? h("h3", { class: "sub" }, t("nextHours")) : null,
    h("ul", { class: "hours" }, ...hours.map((hour) => { const it = sky(hour.code, hour.day); return h("li", {}, h("span", { class: "number" }, timeText(hour.at)), weatherIcon(it.icon, it.text), h("b", {}, degrees(hour.temp))); })),
    h("h3", { class: "sub" }, t("nextDays")),
    h("ul", { class: "outlook" }, ...days.map((day) => {
      const it = sky(day.code);
      const bar = h("i"); bar.style.insetInline = `${(((day.low - lows) / span) * 100).toFixed(1)}% ${(((highs - day.high) / span) * 100).toFixed(1)}%`;
      return h("li", {}, h("span", {}, day.key === today ? t("today") : calendar("gregorian", persian()).brief(day.key)), weatherIcon(it.icon, it.text), h("span", { class: "low-end" }, degrees(day.low)), h("span", { class: "range" }, bar), h("span", {}, degrees(day.high)));
    })),
    h("h3", { class: "sub" }, t("sunMoon")),
    h("div", { class: "facts" },
      h("div", {}, icon("sunrise"), h("span", {}, t("hourSunrise")), h("b", { class: "number" }, timeText(nearest(sun.sunrise)))),
      h("div", {}, icon("sun"), h("span", {}, t("hourSunset")), h("b", { class: "number" }, timeText(nearest(sun.sunset)))),
      h("div", { class: "full" }, moonGlyph(moonPhase(now)), h("span", {}, t("moonNow")), h("b", {}, words_("moon")[moonName(moonPhase(now))]))),
    h("p", { class: "source" }, old ? `${t("updated", { time: timeText(data.at) })}. ` : null, credit, h("a", { href: "https://open-meteo.com/", target: "_blank", rel: "noopener" }, "Open-Meteo"), tail),
  ));
  view.querySelector(".scroll").scrollTop = kept[0];
  view.querySelector(".hours").scrollLeft = kept[1];
}

// The real weather in the picture, and the dirty air over the city.
function outdoors() {
  const { city, outdoors: open, smog } = state.settings;
  backdrop.outdoors({ weather: state.weather?.place === weather.placeOf(city) ? state.weather : null, open: open !== false, dirty: smog !== false });
}

// ================= Calendar =================
const KINDS = ["shamsi", "gregorian", "ghamari"];
function setCalendars() {
  lunar = ghamariFor(state.settings);
  const shown = KINDS.filter((kind) => kind !== "ghamari" || lunar);
  const kind = shown.includes(state.settings.calendar) ? state.settings.calendar : "shamsi";
  const make = (name) => calendar(name, persian() || (name === "shamsi" && state.settings.script === "fa"));
  cal = make(kind);
  others = shown.filter((name) => name !== kind).map(make);
  const { y, m } = cal.parts(selected);
  monthShown = { y, m };
}
const sideBySide = (nodes) => nodes.flatMap((node, i) => (i ? [comma(), node] : [node]));
const iranian = () => state.settings.calendar === "shamsi" || lunar?.days === "iran" || persian() || Intl.DateTimeFormat().resolvedOptions().timeZone === "Asia/Tehran";

// What a day is known for. In other countries Iran's holidays are ordinary days with a name.
const occasionsOf = (key) => occasions(key, persian(), lunar?.days).map(({ name, off }) => ({ name, off: off && iranian() }));
function marksOf(byDay) {
  return (key) => {
    const list = byDay.get(key) ?? [];
    const left = list.filter((task) => !task.done).length;
    const known = occasionsOf(key);
    const own = [...state.countdowns.filter((entry) => entry.date === key), ...state.goals.filter((goal) => goal.by === key)].map((entry) => entry.name);
    return { busy: list.length > 0, cleared: list.length > 0 && !left, noted: own.length > 0, off: known.some((one) => one.off), known: known.map((one) => one.name), own, event: [...known.map((one) => one.name), ...own].join(comma()) || undefined, count: list.length };
  };
}
// "Dec 2026 – Jan 2027": the months of another calendar that the month on show goes over.
function monthSpan(other, from, to) {
  const cut = (m) => (other.kind === "gregorian" && !other.persian ? other.monthName(m).slice(0, 3) : other.monthName(m)); // other names stay whole
  const [a, b] = [from, to].map((key) => other.parts(key)).map((part) => [cut(part.m), other.digits(part.y)]);
  if (a[1] !== b[1]) return `${a.join(" ")} – ${b.join(" ")}`;
  return a[0] === b[0] ? a.join(" ") : `${a[0]} – ${b[0]} ${b[1]}`;
}

function paintCalendar(turned = 0) {
  for (const button of $("kinds").querySelectorAll("button")) button.setAttribute("aria-pressed", String(button.dataset.kind === cal.kind));
  $("kinds").querySelector('[data-kind="ghamari"]').hidden = !lunar;
  $("month").classList.toggle("three", Boolean(lunar));
  kindThumb.to($("kinds").querySelector('[aria-pressed="true"]'), kindThumb.placed);
  const { y, m } = monthShown;
  $("month-title").textContent = cal.monthTitle(y, m);
  $("month-title").lang = cal.lang;
  const [from, to] = [cal.key(y, m, 1), cal.key(y, m, cal.monthLength(y, m))];
  $("month-other").replaceChildren(...others.map((other) => h("bdi", { lang: other.lang }, monthSpan(other, from, to))));
  for (const [id, by, word] of [["month-back", -1, "backMonth"], ["month-next", 1, "nextMonth"]]) { const next = cal.shift(y, m, by); label($(id), t(word, { name: cal.monthTitle(next.y, next.m) })); }
  for (const part of [$("week"), $("days"), $("month").querySelector(".month-head")]) part.dir = cal.dir;
  $("days").lang = $("week").lang = cal.lang;
  $("week").replaceChildren(...Array.from({ length: 7 }, (_, i) => h("span", {}, cal.letter((cal.weekStart + i) % 7))));

  const mark = marksOf(Map.groupBy(state.tasks, (task) => task.date));
  const hadFocus = $("days").contains(document.activeElement);
  $("days").replaceChildren(...monthCells(cal, monthShown, {
    mark, selected, today,
    name: (key) => { const { event, off, count } = mark(key); return [cal.long(key), ...others.map((other) => other.long(key)), event, off ? t("holiday") : "", count ? plural("taskCount", count) : ""].filter(Boolean).join(", "); },
  }));
  if (turned && !calm.on) $("days").animate([{ opacity: 0, transform: `translateX(${turned * (cal.dir === "rtl" ? -1 : 1) * 18}px)` }, { opacity: 1, transform: "none" }], { duration: 420, easing: SPRING });
  const chosen = $("days").querySelector('[aria-pressed="true"]');
  if (hadFocus) chosen?.focus({ preventScroll: true });
  const { event, off, known, own } = mark(selected);
  // Today's date is already beside the clock, so only another day is named here.
  // With three calendars there is room for one line.
  const dates = selected === today || (lunar && event) ? [] : lunar ? sideBySide(others.map((other) => h("bdi", { lang: other.lang }, other.short(selected)))) : [h("bdi", { lang: others[0].lang }, others[0].named(selected))];
  $("day-note").replaceChildren(...dates, ...(event && dates.length ? [h("br")] : []), ...sideBySide([known.length && h("strong", { class: off ? "off" : "" }, known.join(comma())), own.length && h("strong", {}, own.join(comma()))].filter(Boolean)));
  daySheet.marked();
}

// ---- the azan times, seen only once the Ghamari calendar is switched on ----
// The times of a day. After the last call of today the next one is tomorrow's first, so that takes the place of today's.
function azanDay(key) {
  const list = azanTimes(instant(key, "12:00"), lunar.city, lunar.method);
  if (key !== today) return { list };
  const next = nextAzan(Date.now(), lunar.city, lunar.method);
  return { next, list: next ? list.map((one) => (one.id === next.id ? next : one)) : list };
}
function azanRow(key) {
  if (!lunar) return null;
  const { list, next } = azanDay(key);
  const [names, calls, now] = [words_("azan"), words_("azanOf"), Date.now()];
  return h("ul", { class: "azan-row", role: "list", "aria-label": t("azanTimes") }, ...list.map((one) => {
    const says = one === next ? t("azanIn", { name: calls[one.id], gap: gap(one.at - now) }) : undefined;
    const { time, half } = clockText(one.at);
    return h("li", { class: [one === next && "next", key === today && one !== next && one.at < now && "gone"].filter(Boolean).join(" ") || undefined, "data-tip": says }, h("span", {}, names[one.id]), h("b", { class: "number" }, time, half ? h("span", { class: "unseen" }, ` ${half}`) : null), says ? h("span", { class: "unseen" }, says) : null);
  }));
}
// Today's times stand under the clock, and under the calendar in small windows. They form out of the air when they are switched on.
let azanShown = false;
let azanTimer;
function paintAzan() {
  const box = $("azan");
  const row = azanRow(today);
  if (row) {
    const name = t("azanToday", { city: lunar.city.name === "My location" ? t("myArea") : cityName(lunar.city.name) });
    box.setAttribute("aria-label", name);
    box.replaceChildren(h("p", { class: "quiet" }, name), row);
  }
  if (azanShown === Boolean(row)) return;
  azanShown = Boolean(row);
  clearTimeout(azanTimer);
  const fresh = box.hidden;
  if (row) { box.hidden = false; surfaces.scan(); }
  const surface = surfaces.of(box); // none in small windows, where the times belong to the calendar
  if (surface) {
    const scales = [surface.scaleX, surface.scaleY];
    if (row && document.body.classList.contains("loading")) return;
    if (row && fresh) { surface.alpha.set(0); for (const scale of scales) scale.set(0.86); }
    surface.alpha.to(row && !backdrop.showing ? 1 : 0, { response: 0.4, damping: 1 });
    for (const scale of scales) scale.to(row ? 1 : 0.92, { response: 0.42, damping: 0.8 });
  }
  if (!row) azanTimer = setTimeout(() => { box.hidden = true; box.replaceChildren(); surfaces.scan(); }, surface ? 420 : 0);
}

function select(key) {
  selected = key;
  const { y, m } = cal.parts(key);
  const turned = Math.sign((y - monthShown.y) * 12 + m - monthShown.m);
  monthShown = { y, m };
  paintCalendar(turned);
  paintTasks();
}
function turnMonth(by) { monthShown = cal.shift(monthShown.y, monthShown.m, by); paintCalendar(by); }

// ================= Tasks =================
// Everything there is to do: the tasks of a day, and the ones without a day, which are kept apart.
const cards = () => [...state.tasks, ...state.todos];
const cardOf = (id) => (id ? cards().find((task) => task.id === id) : null) ?? null;
const goalOf = (task) => (task?.goal ? state.goals.find((goal) => goal.id === task.goal) : null) ?? null;
const listOf = (id) => (state.todos.some((task) => task.id === id) ? "todos" : "tasks");
// Changes a task wherever it is kept. One that gets a day goes among the days' tasks, one that loses it goes to Anytime.
// place: where in the list it goes, to put it back where it was.
function change(id, by, place = Infinity) {
  const list = listOf(id);
  const old = state[list].find((task) => task.id === id);
  if (!old) return;
  const next = { ...old, ...by };
  const home = next.date ? "tasks" : "todos";
  if (home === list) return patch(list, id, by);
  set(list, state[list].filter((task) => task.id !== id));
  set(home, state[home].toSpliced(place, 0, home === "tasks" ? { time: null, star: false, ...next } : { ...next, date: null, time: null }));
}
const writeTask = () => { showView("tasks"); set("padTab", "tasks"); $("task-text").focus(); };
const byTime = (a, b) => (a.time ?? "99").localeCompare(b.time ?? "99") || Boolean(b.star) - Boolean(a.star);
const pickerWords = (name) => ({ name, back: t("backMonth", { name: "" }).replace(/[,،]\s*$/, ""), next: t("nextMonth", { name: "" }).replace(/[,،]\s*$/, "") });
const wheelWords = () => ({ name: t("setTime"), hour: t("hour"), minute: t("minute"), half: t("half"), am: t("am"), pm: t("pm"), set: t("set"), none: t("noTimeNow") });
const hourOf = (ms) => { const at = new Date(ms); return `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`; };
const nextHour = () => `${String(Math.min(23, new Date().getHours() + 1)).padStart(2, "0")}:00`;

// A task you tick stays where it is for a moment, so you see it done, and then moves to the finished ones.
const settling = new Set();
function finish(task) {
  const done = !task.done;
  if (done) {
    settling.add(task.id);
    setTimeout(act(() => { settling.delete(task.id); paintTasks(); planner.paint(); }), calm.on ? 0 : 850);
    if (state.times.on?.task === task.id) stopRecord();
  } else settling.delete(task.id);
  change(task.id, moveTo(done ? "done" : statusOf({ ...task, done: false })));
  if (done) for (const tick of document.querySelectorAll(`[data-id="${task.id}"] .tick`)) pop(tick);
}
// Puts a task in one of the four columns.
function move(id, status) {
  const task = cardOf(id);
  if (!task || statusOf(task) === status) return;
  settling.delete(id);
  if (status === "done" && state.times.on?.task === id) stopRecord();
  change(id, moveTo(status));
}
// New words for a task. A day or a time written into them is understood, as in a new one.
function rewrite(id, words) {
  const task = cardOf(id);
  const { text, time, date, star } = read(words.replace(/\s+/g, " "), today);
  if (!task || !text) return;
  change(id, { text, ...(time || date ? { date: date ?? task.date ?? today, time: time ?? task.time ?? null } : {}), ...(star ? { star } : {}) });
}
function askTime(anchor, task) {
  openTimeWheel(anchor, { time: task.time, suggest: task.date === today ? nextHour() : "09:00", clock24: state.settings.clock24, words: wheelWords(), onPick: act((time) => change(task.id, { time })) });
}
const askDay = (anchor, start, onPick) => openDayPicker(anchor, { cal, today, selected: start, mark: marksOf(new Map()), words: pickerWords(t("chooseDay")), onPick });

function editText(row, item) {
  const old = row.querySelector(".text");
  const input = h("textarea", { class: "text", dir: "auto", rows: "1", "aria-label": t("taskText") });
  input.value = item.text;
  let cancelled = false;
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") cancelled = true;
    if (event.key === "Enter" || event.key === "Escape") { event.preventDefault(); event.stopPropagation(); input.blur(); }
  });
  input.addEventListener("blur", () => {
    if (cancelled || !input.value.trim() || input.value === item.text) { if (input.isConnected) input.replaceWith(old); return; }
    rewrite(item.id, input.value);
  });
  old.replaceWith(input);
  input.focus();
  input.select();
}
// A task dropped on the sun's line takes the time of that place.
function timeTask(id, ms) {
  const at = new Date(ms);
  const old = cardOf(id);
  if (!old) return;
  const place = state[listOf(id)].indexOf(old);
  change(id, { date: keyOf(at), time: hourOf(ms) });
  toast([t("setFor", { time: timeText(ms) })], t("undo"), act(() => change(id, { date: old.date ?? null, time: old.time ?? null }, place)));
}

const isLate = (task) => Boolean(task.date) && !task.done && (task.date < today || (Boolean(task.time) && task.date === today && instant(task.date, task.time) < Date.now()));
const dueWords = ({ date, time }) => dayWords(date) + (time ? comma() + timeText(instant(date, time)) : "");
// With `days` the row says its day in place of its hour, for lists that go over many days.
function taskRow(task, { next, late, days } = {}) {
  const dated = Boolean(task.date);
  const recorded = state.times.on?.task === task.id;
  const row = h("li", { class: [task.done && "done", next && "next", (isLate(task) || late) && "missed"].filter(Boolean).join(" "), "data-id": task.id, draggable: "true" });
  const menu = (event) => {
    const dots = event.currentTarget;
    openMenu(dots, [
      { icon: "adjust", label: t("details"), leads: true, run: () => openTask(task, dots) },
      dated && { icon: "clock", label: t(task.time ? "changeTime" : "setTime"), leads: true, run: () => askTime(dots, task) },
      task.time && { icon: "x", label: t("noTime"), run: act(() => change(task.id, { time: null })) },
      { icon: "star", label: t(task.star ? "notImportant" : "important"), run: act(() => change(task.id, { star: !task.star })) },
      !task.done && { icon: recorded ? "stop" : "record", label: t(recorded ? "stopRecord" : "record"), run: act(() => record(task.id)) },
      "line",
      { icon: "next-day", turns: true, label: t(!dated ? "planToday" : task.date < today ? "moveToday" : "nextDay"), run: act(() => change(task.id, { date: !dated || task.date < today ? today : addDays(task.date, 1) })) },
      { icon: "calendar", label: t("otherDay"), leads: true, run: () => askDay(dots, task.date ?? selected, act((date) => change(task.id, { date }))) },
      dated && { icon: "tray", label: t("toAnytime"), run: act(() => change(task.id, { date: null })) },
      "line",
      { icon: "trash", label: t("remove"), danger: true, run: act(() => remove(listOf(task.id), [task])) },
    ], t("more", { name: task.text }));
  };
  const words = h("span", { dir: "auto" }, task.text);
  const text = h("button", { type: "button", class: "text", onclick: () => editText(row, task) }, words);
  // Only a task too long for its row says the rest when you point at it.
  text.addEventListener("pointerenter", () => { if (words.scrollHeight > words.clientHeight + 3) text.dataset.tip = task.text; });
  const time = task.time && timeText(instant(task.date, task.time));
  row.append(
    h("button", { type: "button", class: "tick", "data-status": statusOf(task), "aria-pressed": String(task.done), "aria-label": t("markDone", { name: task.text }), onclick: act(() => finish(task)) }, icon("check")),
    text,
    ...(goalOf(task) && !days ? [h("i", { class: "tint", "data-tint": goalOf(task).tint, "data-tip": goalOf(task).name })] : []),
    ...(recorded ? [h("i", { class: "live", role: "img", "aria-label": t("recording") })] : []),
    ...(task.star ? [h("span", { class: "star", role: "img", "aria-label": t("importantTask") }, icon("star-on"))] : []),
    ...(late || (days && dated) ? [h("span", { class: "time" }, h("bdi", { lang: cal.lang }, dayName(task.date) ?? cal.short(task.date)))]
      : time ? [h("button", { type: "button", class: "time", "aria-label": `${time}. ${t("changeTime")}`, "aria-haspopup": "dialog", "aria-expanded": "false", onclick: (event) => askTime(event.currentTarget, task) }, time)] : []),
    h("button", { type: "button", class: "dots", "aria-label": t("more", { name: task.text }), "aria-haspopup": "menu", "aria-expanded": "false", onclick: menu }, icon("dots")),
  );
  row.addEventListener("dragstart", (event) => { event.dataTransfer.setData("text/task", task.id); event.dataTransfer.effectAllowed = "move"; row.classList.add("dragged"); });
  row.addEventListener("dragend", () => row.classList.remove("dragged"));
  row.addEventListener("contextmenu", (event) => { event.preventDefault(); menu({ currentTarget: row.querySelector(".dots") }); });
  return row;
}

let lateOpen = false;
function paintTasks() {
  const waits = (task) => !task.done || settling.has(task.id);
  const list = state.tasks.filter((task) => task.date === selected).sort(byTime);
  const open = list.filter(waits);
  const finished = list.filter((task) => !waits(task));
  const done = list.filter((task) => task.done).length;
  const now = Date.now();
  const next = selected === today ? open.find((task) => !task.done && task.time && instant(task.date, task.time) >= now) : null;
  $("day-title").replaceChildren(dayName(selected) ?? h("bdi", { lang: cal.lang }, cal.persian ? cal.named(selected) : `${cal.brief(selected)}, ${cal.short(selected)}`)); // the button beside it leaves little room
  const count = list.length ? (done === list.length ? t("allDone") : t("done", { n: done, all: list.length })) : "";
  const tight = selected !== today && done < list.length; // the way back to today stands there too
  $("day-count").replaceChildren(...(tight ? [h("span", { "aria-hidden": "true" }, num(`${done}/${list.length}`)), h("span", { class: "unseen" }, count)] : [count]));
  $("go-today").hidden = selected === today;

  // One block for each task; with many, one line.
  const bar = $("day-bar");
  bar.hidden = !list.length;
  bar.setAttribute("aria-valuenow", String(done));
  bar.setAttribute("aria-valuemax", String(list.length));
  bar.setAttribute("aria-valuetext", t("done", { n: done, all: list.length }));
  bar.classList.toggle("many", list.length > 14);
  if (bar.childElementCount !== list.length) bar.replaceChildren(...list.map(() => h("i")));
  [...bar.children].forEach((part, i) => part.classList.toggle("full", i < done));

  const late = selected === today ? state.tasks.filter((task) => task.date < today && waits(task)).sort((a, b) => a.date.localeCompare(b.date)) : [];
  $("late").hidden = !late.length;
  $("late").querySelector("p").textContent = late.length ? plural("late", late.length) : "";
  $("late-list").hidden = !lateOpen;
  $("late-show").textContent = t(lateOpen ? "hide" : "show");
  $("late-show").setAttribute("aria-expanded", String(lateOpen));
  flow($("late-list"), lateOpen ? late.map((task) => taskRow(task, { late: true })) : []);

  const none = selected === today
    ? h("li", { class: "nothing" }, h("strong", {}, t("emptyToday")), t("tryTask"))
    : h("li", { class: "nothing" }, h("strong", {}, t("emptyDay")));
  flow($("tasks"), open.length ? open.map((task) => taskRow(task, { next: task === next })) : finished.length ? [h("li", { class: "nothing" }, h("strong", {}, t(selected === today ? "allDone" : "doneDay")))] : [none]);
  $("finished").hidden = !finished.length;
  $("hide-done").setAttribute("aria-expanded", String(!state.hideDone));
  $("hide-done").querySelector("span").textContent = t("finished", { n: finished.length });
  flow($("done-list"), state.hideDone ? [] : finished.map((task) => taskRow(task)));

  // What is in the backlog waits on the board, and is only counted here.
  const later = state.todos.filter((todo) => statusOf(todo) === "backlog").length;
  const todos = [...state.todos.filter(waits), ...state.todos.filter((todo) => !waits(todo))].filter((todo) => statusOf(todo) !== "backlog");
  $("anytime").hidden = !todos.length && !later;
  $("open-backlog").hidden = !later;
  $("open-backlog").textContent = later ? plural("inBacklog", later) : "";
  $("clear-todos").hidden = !state.todos.some((todo) => todo.done);
  flow($("todos"), todos.map((todo) => taskRow(todo)));
  settleTasks();
  paintAdd();
}
const settleTasks = rove($("task-scroll"), (event) => ({ ArrowDown: 1, ArrowUp: -1 })[event.key] ?? 0);
function moveLate() {
  const old = new Map(state.tasks.filter((task) => task.date < today && !task.done).map((task) => [task.id, task.date]));
  set("tasks", state.tasks.map((task) => (old.has(task.id) ? { ...task, date: today } : task)));
  lateOpen = false;
  toast([plural("movedToday", old.size)], t("undo"), act(() => set("tasks", state.tasks.map((task) => (old.has(task.id) ? { ...task, date: old.get(task.id) } : task)))));
}

// ---- adding one ----
// Words like "tomorrow" or "17:00" are understood as you write; the buttons under the field do the same by hand.
const blank = () => ({ date: null, time: null, star: false, anytime: false });
let draft = blank();
function reading() {
  const said = read($("task-text").value, today);
  const written = Boolean(said.text);
  const date = (written && said.date) || draft.date;
  const time = (written && said.time) || draft.time;
  return { text: said.text, date, time, star: said.star || draft.star, anytime: draft.anytime && !date && !time, found: written && Boolean(said.date || said.time), saidTime: written && Boolean(said.time), saidDay: written && Boolean(said.date) };
}
function paintAdd() {
  const now = reading();
  const chip = (node, words, found) => {
    const spot = node.querySelector("span") ?? node;
    if (spot.textContent !== words) spot.replaceChildren(h("bdi", {}, words));
    if (found && !node.classList.contains("found")) pop(node);
    node.classList.toggle("found", Boolean(found));
  };
  const day = now.anytime ? t("anytime") : dayWords(now.date ?? selected);
  chip($("task-goes"), day, now.saidDay || Boolean(draft.date) || now.anytime);
  $("task-goes").setAttribute("aria-label", t("goesTo", { day }));
  chip($("task-time"), now.time ? timeText(instant(today, now.time)) : t("time"), Boolean(now.time));
  $("task-time").setAttribute("aria-label", now.time ? `${timeText(instant(today, now.time))}. ${t("changeTime")}` : t("setTime"));
  $("task-star").setAttribute("aria-pressed", String(now.star));
  swapIcon($("task-star"), now.star ? "star-on" : "star");
}
function openAdd(yes) { $("add-task").classList.toggle("open", yes); $("task-text").placeholder = t(yes ? "taskExample" : "newTask"); }
function chooseGoes(event) {
  const chip = event.currentTarget;
  const go = (change) => () => { Object.assign(draft, { anytime: false, date: null }, change); paintAdd(); $("task-text").focus(); };
  openMenu(chip, [
    { icon: "calendar", label: dayWords(selected), leads: true, run: go({}) },
    selected !== today && { icon: "calendar", label: t("today"), leads: true, run: go({ date: today }) },
    { icon: "next-day", turns: true, label: t("tomorrow"), leads: true, run: go({ date: addDays(today, 1) }) },
    { icon: "calendar", label: t("chooseDay"), leads: true, run: () => askDay(chip, draft.date ?? selected, (date) => go({ date })()) },
    "line",
    { icon: "tray", label: t("anytime"), leads: true, run: go({ anytime: true, time: null }) },
  ], t("chooseDay"));
}

// ---- one task with everything about it ----
function openTask(task, from) { openCard(task.id, from, tools); } // a declaration: the day line asks for it before this line is reached
function askDue(anchor, id) {
  const go = (date) => act(() => change(id, { date }));
  const now = cardOf(id).date;
  openMenu(anchor, [
    now !== today && { icon: "calendar", label: t("today"), run: go(today) },
    now !== addDays(today, 1) && { icon: "next-day", turns: true, label: t("tomorrow"), run: go(addDays(today, 1)) },
    { icon: "calendar", label: t("chooseDay"), leads: true, run: () => askDay(anchor, now ?? today, act((date) => change(id, { date }))) },
    now && "line",
    now && { icon: "x", label: t("noDue"), run: go(null) },
  ], t("due"));
}
const dot = (goal) => h("i", { class: "tint", "data-tint": goal.tint });
function askGoal(anchor, id) {
  const now = goalOf(cardOf(id));
  openMenu(anchor, [
    ...state.goals.map((goal) => ({ mark: dot(goal), label: goal.name, end: goal === now ? icon("check") : undefined, run: act(() => change(id, { goal: goal.id })) })),
    now && { icon: "x", label: t("noGoalYet"), run: act(() => change(id, { goal: undefined })) },
    state.goals.length > 0 && "line",
    { icon: "plus", label: t("newGoal"), leads: true, run: () => askText(anchor, { name: t("newGoal"), value: "", save: (name) => change(id, { goal: makeGoal({ name }).id }) }) },
  ], t("goalWord"));
}
// Adds a task from what was written, in a column of the board or in a goal.
function addTask({ text, date, time, star }, { status, goal } = {}) {
  const task = { id: newId(), text, date: date ?? (time ? today : null), time: time ?? null, star: Boolean(star), done: false, ...(status && status !== "todo" ? { status } : {}), ...(goal ? { goal } : {}) };
  const list = task.date ? "tasks" : "todos";
  set(list, [...state[list], task]);
  return task;
}

// ================= Notes =================
function paintPad(glide = true) {
  for (const tab of ["tasks", "notes"]) {
    const chosen = tab === state.padTab;
    const button = $(`tab-${tab}`);
    button.setAttribute("aria-selected", String(chosen));
    button.tabIndex = chosen ? 0 : -1;
    swapIcon(button, tab === "tasks" ? `tasks${chosen ? "-on" : ""}` : `note${chosen ? "-on" : ""}`);
    $(`pad-${tab}`).classList.toggle("shown", chosen);
  }
  padThumb.to($(`tab-${state.padTab}`), glide);
}
function paintNotes() {
  // While someone is typing here, leave the notes alone.
  if (document.hasFocus() && document.activeElement?.closest("#note-list")) return;
  $("note-list").replaceChildren(...(state.notes.length ? state.notes.map(noteCard) : [h("div", { class: "nothing" }, h("strong", {}, t("emptyNotes")), t("emptyNotesHint"))]));
}
function noteCard(note) {
  const key = keyOf(new Date(note.at));
  const text = h("textarea", {
    dir: "auto", "aria-label": t("note"), placeholder: t("writeNote"),
    oninput: (event) => patch("notes", note.id, { text: event.target.value }),
    // An abandoned empty note tidies itself away.
    onblur: (event) => { if (!event.target.value.trim()) set("notes", state.notes.filter((entry) => entry.id !== note.id)); },
  });
  text.value = note.text;
  return h("article", { class: "note", "data-id": note.id }, text, h("footer", {}, h("time", { datetime: key }, dayName(key) ?? dayText(key)),
    h("button", { type: "button", class: "icon-button", tip: t("remove"), onclick: (event) => { event.currentTarget.blur(); const written = state.notes.find((entry) => entry.id === note.id); if (written) remove("notes", [written]); } }, icon("trash"))));
}
function newNote() {
  showView("tasks");
  set("padTab", "notes");
  set("notes", [{ id: newId(), text: "", at: Date.now() }, ...state.notes]);
  const card = $("note-list").querySelector(".note");
  card?.animate([{ opacity: 0, transform: "scale(0.9)" }, { opacity: 1, transform: "none" }], { duration: calm.on ? 1 : 420, easing: SPRING });
  card?.querySelector("textarea").focus();
}

// ================= Photos =================
let shownPhoto = null;
let queue = [];
let slideTimer;
const same = (a, b) => a && b && a.item === b.item;

function refillQueue() {
  queue = photos.shownPhotos();
  for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; }
  if (queue.length > 1 && same(queue.at(-1), shownPhoto)) queue.unshift(queue.pop());
}
async function nextPhoto(tries = 4) {
  clearTimeout(slideTimer);
  if (!queue.length) refillQueue();
  const photo = queue.pop();
  if (!photo) return;
  try {
    const src = await photos.photoSource(photo);
    const image = h("img", { alt: "", src });
    await image.decode();
    const ratio = image.naturalWidth / image.naturalHeight;
    // Photos close to the frame's shape fill it; tall or very wide ones are shown whole.
    const fills = ratio > 0.95 && ratio < 1.9;
    image.className = fills ? "fill" : "fit";
    const old = [...$("slides").children];
    $("slides").append(h("div", {}, fills ? null : h("img", { alt: "", src, class: "back" }), image));
    setTimeout(() => old.forEach((node) => node.remove()), 1000);
    shownPhoto = photo;
  } catch {
    if (tries > 1) return nextPhoto(tries - 1);
  }
  planSlide();
}
function planSlide() {
  clearTimeout(slideTimer);
  if (state.settings.slideEvery && !state.photosHidden) slideTimer = setTimeout(() => (document.hidden ? planSlide() : nextPhoto()), state.settings.slideEvery * 1000);
}
function paintPhotos() {
  const all = photos.shownPhotos();
  const hidden = state.photosHidden;
  $("photos").classList.toggle("covered-up", hidden && all.length > 0);
  $("photos").classList.toggle("empty", !all.length);
  $("hide-photos").setAttribute("aria-pressed", String(hidden));
  label($("hide-photos"), t(hidden ? "showPhotos" : "hidePhotos"));
  swapIcon($("hide-photos"), hidden ? "eye" : "eye-off");
  $("shuffle").hidden = all.length < 2;
  if (!all.length) { $("slides").replaceChildren(); shownPhoto = null; }
  else if (!all.some((photo) => same(photo, shownPhoto))) { queue = []; nextPhoto(); }
  else planSlide();
}
function paintAlbums() {
  const list = $("album-list");
  if (!list) return;
  list.hidden = !state.albums.length;
  rebuild(list, state.albums.map((album) => h("li", { class: "album-row", "data-id": album.id },
    h("div", {}, h("strong", {}, name_(album.name)), h("span", { class: "quiet" }, plural("photoCount", album.items.length))),
    h("input", { type: "checkbox", class: "switch", role: "switch", checked: album.shown, "aria-label": t("showAlbum", { name: album.name }), onchange: (event) => patch("albums", album.id, { shown: event.target.checked }) }),
    h("button", { type: "button", class: "icon-button", tip: t("deleteAlbum", { name: album.name }), onclick: () => dropAlbum(album) }, icon("trash")),
  )));
}
async function dropAlbum({ id, name }) {
  const at = state.albums.findIndex((album) => album.id === id);
  const album = await photos.dropAlbum(id);
  const [start, end] = t("deleted", { name: "\u0000" }).split("\u0000");
  toast([start, name_(name), end], t("undo"), () => set("albums", state.albums.toSpliced(at, 0, album)), photos.emptyTrash);
}
function buildAlbums() {
  const say = (text, bad) => { const line = $("album-status"); line.textContent = text; line.classList.toggle("bad", Boolean(bad)); };
  const files = (props) => h("input", { type: "file", hidden: true, ...props, onchange: async (event) => {
    const chosen = [...event.target.files];
    event.target.value = "";
    if (!chosen.length) return;
    const { added, failed, found } = await photos.addFromComputer(chosen, (n, all) => say(t("adding", { n, all })), t("myPhotos"));
    say(found ? [added && plural("added", added), failed && t("someFailed", { n: failed })].filter(Boolean).join(" ") : t("noImages"), !added);
  } });
  const pick = files({ id: "photo-files", accept: "image/*", multiple: true });
  const folder = files({ id: "photo-folder", webkitdirectory: true });
  const link = h("input", { class: "input", id: "google-link", type: "text", inputmode: "url", dir: "ltr", autocomplete: "off", spellcheck: "false", placeholder: "https://photos.app.goo.gl/…", "aria-label": t("albumLink") });
  const add = async (event) => {
    event.preventDefault();
    if (!photos.isGoogleLink(link.value)) return say(t("badAlbum"), true);
    say(t("opening"));
    try {
      const count = await photos.addFromGoogle(link.value);
      link.value = "";
      say(plural("added", count));
    } catch (error) { say(t(error.message === "empty" ? "emptyAlbum" : "noGoogle"), true); }
  };
  dialogFrame($("albums"), "albums-title", t("albumsTitle"), t("close"),
    h("ul", { class: "group", id: "album-list" }),
    h("h3", {}, t("fromComputer")), h("p", { class: "hint" }, t("fromComputerHint")),
    h("div", { class: "row" }, h("button", { type: "button", class: "button", onclick: () => pick.click() }, t("choosePhotos")), h("button", { type: "button", class: "button soft", onclick: () => folder.click() }, t("chooseFolder")), pick, folder),
    h("h3", {}, t("fromGoogle")), h("p", { class: "hint" }, t("fromGoogleHint")),
    h("form", { class: "small-form", id: "add-google", onsubmit: add }, link, h("button", { type: "submit", class: "button" }, t("addAlbum"))),
    h("p", { class: "status", id: "album-status", role: "status" }),
    h("div", { class: "group" }, h("label", { class: "setting field" }, h("span", {}, t("changePhoto")), choice("slide-every", [["10", t("every10")], ["30", t("every30")], ["60", t("every60")], ["300", t("every300")], ["0", t("every0")]], String(state.settings.slideEvery), (value) => setting({ slideEvery: Number(value) })))));
  paintAlbums();
}
const choice = (id, options, value, run) => { const node = h("select", { id, onchange: (event) => run(event.target.value) }, ...options.map(([key, text]) => h("option", { value: key }, text))); node.value = value; return node; };

// ================= Shortcuts =================
const PLATES = [["#3f7fe8", "#2457c9"], ["#2a9d6e", "#13704b"], ["#d96a2b", "#b0460f"], ["#8462dc", "#5a39b8"], ["#d24a6d", "#a62548"], ["#4f6076", "#28364a"], ["#178f9c", "#0b6672"], ["#b57a12", "#8a5706"]].map(([a, b]) => `linear-gradient(160deg, ${a}, ${b})`);
function readLink(text) {
  const value = text.trim();
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return /^https?:$/.test(url.protocol) && !/\s/.test(value) && (/\.[a-z\u0600-\u06ff]{2,}$/i.test(url.hostname) || url.hostname === "localhost" || /^\d+(\.\d+){3}$/.test(url.hostname)) ? url.href : null;
  } catch { return null; }
}
const siteName = (href) => { const name = new URL(href).hostname.replace(/^www\./, "").split(".")[0]; return name.charAt(0).toUpperCase() + name.slice(1); };
const favicon = (url) => `chrome-extension://${chrome.runtime.id}/_favicon/?pageUrl=${encodeURIComponent(url)}&size=64`;

// One letter on each plate, or two when another shortcut starts with the same one: "Nt" for Notion beside "Nb" for Nobitex.
let marks = { of: "", all: new Map() };
function initials({ id }) {
  const of = JSON.stringify(state.links.map((link) => [link.id, link.name]));
  if (of !== marks.of) marks = { of, all: markLinks() };
  return marks.all.get(id) ?? "?";
}
function markLinks() {
  const letters = (text) => [...text.trim().toLowerCase()];
  const [all, taken] = [new Map(), new Set()];
  for (const { id, name } of state.links) {
    const mine = letters(name);
    const first = (mine[0] ?? "?").toUpperCase();
    const twins = state.links.filter((other) => other.id !== id && letters(other.name)[0] === mine[0]).map((other) => letters(other.name));
    const spots = [...mine.keys()].filter((i) => i > 0 && /[\p{L}\p{N}]/u.test(mine[i]));
    const free = (i) => !taken.has(first + mine[i]);
    const at = spots.find((i) => free(i) && twins.every((twin) => twin[i] !== mine[i])) ?? spots.find(free) ?? spots[0];
    const mark = twins.length && at ? first + mine[at] : first;
    taken.add(mark);
    all.set(id, mark);
  }
  return all;
}
function sitePlate(link) {
  let tint = 7; // the same site always gets the same colour
  for (const mark of new URL(link.url).hostname) tint = (Math.imul(tint, 31) + mark.charCodeAt(0)) >>> 0;
  const plate = h("span", { class: "plate" }, h("span", { class: `letter${initials(link).length > 1 ? " two" : ""}` }, initials(link)));
  plate.style.background = PLATES[((tint ^ (tint >>> 9)) >>> 0) % PLATES.length];
  const image = new Image();
  image.alt = "";
  image.src = favicon(link.url);
  // Chrome only has icons for sites you've visited; it sends a grey globe for the rest, so keep the letter then.
  image.decode().then(async () => { if (!(await isPlaceholder(image))) { plate.style.background = ""; plate.replaceChildren(image); } }).catch(() => {});
  return plate;
}
let placeholder;
function pixels(image) {
  const context = new OffscreenCanvas(32, 32).getContext("2d");
  context.drawImage(image, 0, 0, 32, 32);
  return context.getImageData(0, 0, 32, 32).data.join();
}
async function isPlaceholder(image) {
  placeholder ??= (async () => { const globe = new Image(); globe.src = favicon("https://no-such-site.invalid/"); await globe.decode(); return pixels(globe); })().catch(() => null);
  return pixels(image) === (await placeholder);
}

// One icon on the dock.
function dockItem(link) {
  const node = h("li", { "data-id": link.id, "data-name": link.name },
    h("a", { href: link.url, target: isFloating ? "_blank" : undefined, rel: "noopener", draggable: "false", "aria-label": link.name }, sitePlate(link)),
    h("button", { type: "button", class: "dots", "aria-label": t("more", { name: link.name }), "aria-haspopup": "menu", "aria-expanded": "false", onclick: (event) => linkMenu(event.currentTarget, link.id) }, icon("dots")));
  node.addEventListener("contextmenu", (event) => { event.preventDefault(); linkMenu(node.querySelector(".dots"), link.id); });
  return node;
}
const linkStamp = (link) => `${link.name} ${link.url} ${initials(link)} ${root.lang}`;
let dockNodes = new Map();
const moreLinks = h("li", { class: "adder" }, h("button", { type: "button", class: "new", "aria-haspopup": "dialog", "aria-expanded": "false", onclick: (event) => openAllLinks(event.currentTarget) }, icon("links")));
function paintDock() {
  const nodes = new Map();
  for (const link of state.links) {
    const kept = dockNodes.get(link.id);
    const node = kept?.stamp === linkStamp(link) ? kept : dockItem(link);
    node.stamp = linkStamp(link);
    nodes.set(link.id, node);
  }
  const add = dockNodes.get("+") ?? h("li", { class: "adder" }, h("button", { type: "button", class: "new", onclick: (event) => openLinkForm(null, event.currentTarget) }, icon("plus")));
  add.dataset.name = t("addShortcut");
  add.firstElementChild.setAttribute("aria-label", t("addShortcut"));
  nodes.set("+", add);
  const glide = dockNodes.size > 0;
  dockNodes = nodes;
  $("dock").classList.toggle("bare", !state.links.length);
  $("dock-hint").textContent = t("emptyLinks");
  moreLinks.dataset.name = t("allLinks");
  moreLinks.firstElementChild.setAttribute("aria-label", t("allLinks"));
  dock.fill([...nodes].map(([id, node]) => ({ id, node })), { id: "more", node: moreLinks }, glide);
  settleDock();
  if (allLinks?.isConnected) fillAllLinks();
}
// Every shortcut with its name, in one sheet: for when there are more than the dock can hold.
let allLinks = null;
function fillAllLinks() {
  const at = [...allLinks.children].findIndex((row) => row.contains(document.activeElement));
  allLinks.replaceChildren(...state.links.map((link) => {
    const item = h("li", { "data-id": link.id },
      h("a", { href: link.url, target: isFloating ? "_blank" : undefined, rel: "noopener", draggable: "false" }, sitePlate(link), h("span", { class: "name", dir: "auto" }, link.name)),
      h("button", { type: "button", class: "dots", "aria-label": t("more", { name: link.name }), "aria-haspopup": "menu", "aria-expanded": "false", onclick: (event) => linkMenu(event.currentTarget, link.id) }, icon("dots")));
    item.addEventListener("contextmenu", (event) => { event.preventDefault(); linkMenu(item.querySelector(".dots"), link.id); });
    return item;
  }), h("li", { "data-id": "+" }, h("button", { type: "button", class: "new", onclick: () => openLinkForm(null, moreLinks.firstElementChild) }, h("span", { class: "plate" }, icon("plus")), h("span", { class: "name" }, t("addShortcut")))));
  allLinks.settle();
  if (at >= 0) allLinks.children[Math.min(at, state.links.length)].querySelector("a, button").focus();
}
function openAllLinks(from) {
  if (from.getAttribute("aria-expanded") === "true") return;
  allLinks = h("ul");
  const side = root.dir === "rtl" ? -1 : 1;
  allLinks.settle = rove(allLinks, (event) => ({ ArrowRight: side, ArrowLeft: -side, ArrowDown: 5, ArrowUp: -5 })[event.key] ?? 0);
  fillAllLinks();
  floating(from, h("div", { class: "all-links", role: "dialog" }, allLinks), t("allLinks"));
  allLinks.settle();
  allLinks.querySelector("a")?.focus({ preventScroll: true });
}
const settleDock = rove($("dock-list"), (event) => { const side = root.dir === "rtl" ? -1 : 1; return { ArrowRight: side, ArrowLeft: -side, ArrowDown: dock.cols, ArrowUp: -dock.cols }[event.key] ?? 0; });

// In small windows the shortcuts are tiles with their names.
let page = 0;
function linkRoom() {
  const side = (Math.min(580, innerWidth) - 50) / 4;
  const room = innerHeight - 250 - (photos.shownPhotos().length ? 160 : 0);
  return Math.max(2, Math.floor((room + 10) / (Math.min(112, side) + 10))) * 4 - 1;
}
function paintLinks() {
  if (!small.matches) { if ($("links").childElementCount) { $("links").replaceChildren(); surfaces.scan(); } return paintDock(); }
  const room = linkRoom();
  const pages = Math.max(1, Math.ceil(state.links.length / room));
  page = Math.min(page, pages - 1);
  const shown = state.links.slice(page * room, page * room + room);
  const old = new Map([...$("links").querySelectorAll(".tile[data-id]")].map((node) => [node.dataset.id, node]));
  const tiles = shown.map((link) => {
    const kept = old.get(link.id);
    if (kept && kept.stamp === linkStamp(link)) return kept;
    const tile = h("li", { class: "tile glass", "data-kind": "tile", "data-press": true, "data-id": link.id },
      h("a", { href: link.url, target: isFloating ? "_blank" : undefined, rel: "noopener", draggable: "false" }, sitePlate(link), h("span", { class: "name", dir: "auto" }, link.name)),
      h("button", { type: "button", class: "dots", "aria-label": t("more", { name: link.name }), "aria-haspopup": "menu", "aria-expanded": "false", onclick: (event) => linkMenu(event.currentTarget, link.id) }, icon("dots")));
    tile.stamp = linkStamp(link);
    tile.addEventListener("contextmenu", (event) => { event.preventDefault(); linkMenu(tile.querySelector(".dots"), link.id); });
    return tile;
  });
  const add = $("links").querySelector(".tile.adder") ?? h("li", { class: "tile glass adder", "data-kind": "tile", "data-press": true }, h("button", { type: "button", class: "new", onclick: (event) => openLinkForm(null, event.currentTarget) }, icon("plus")));
  label(add.firstElementChild, t("addShortcut"));
  const dots = pages > 1 ? [h("li", { class: "pages" }, ...Array.from({ length: pages }, (_, i) => h("button", { type: "button", "aria-label": t("morePages", { n: i + 1 }), "aria-current": String(i === page), onclick: () => { page = i; paintLinks(); } })))] : [];
  $("links").replaceChildren(...tiles, add, ...dots);
  surfaces.scan();
}
function linkMenu(anchor, id) {
  const link = state.links.find((entry) => entry.id === id);
  const at = state.links.indexOf(link);
  const move = (by) => () => { const rest = state.links.filter((entry) => entry !== link); glideTiles(() => set("links", rest.toSpliced(at + by, 0, link))); };
  openMenu(anchor, [
    { icon: "edit", label: t("edit"), leads: true, run: () => openLinkForm(link, anchor) },
    at > 0 && { icon: persian() ? "next" : "back", label: t("moveEarlier"), run: move(-1) },
    at < state.links.length - 1 && { icon: persian() ? "back" : "next", label: t("moveLater"), run: move(1) },
    "line",
    { icon: "trash", label: t("remove"), danger: true, run: () => glideTiles(() => remove("links", [link])) },
  ], t("more", { name: link.name }));
}
function openLinkForm(link, from) {
  const url = h("input", { name: "url", type: "text", inputmode: "url", dir: "ltr", autocomplete: "off", spellcheck: "false", placeholder: "youtube.com", value: link?.url ?? "" });
  const name = h("input", { name: "name", type: "text", dir: "auto", autocomplete: "off", placeholder: "YouTube", value: link?.name ?? "" });
  const status = h("p", { class: "status bad", role: "alert" });
  dialogFrame($("link-form"), "link-title", t(link ? "editShortcut" : "addShortcut"), t("close"), h("form", { class: "stack", onsubmit: (event) => {
    event.preventDefault();
    const href = readLink(url.value);
    if (!href) { status.textContent = t("badAddress"); return url.focus(); }
    const next = { id: link?.id ?? newId(), url: href, name: name.value.trim() || siteName(href) };
    closeDialog($("link-form"));
    if (link) return patch("links", link.id, next);
    page = Infinity;
    glideTiles(() => set("links", [...state.links, next]));
    if (small.matches) pop($("links").querySelector(`[data-id="${next.id}"] .plate`));
  } }, h("label", { class: "field" }, t("webAddress"), url), h("label", { class: "field" }, t("linkName"), name), status, h("button", { type: "submit", class: "button" }, t("saveShortcut"))));
  openDialog($("link-form"), from);
  url.focus();
}
// Tiles spring to their new places, glass and all.
function glideTiles(change, held) {
  if (!small.matches) return change(); // the dock moves its own icons
  const before = new Map([...$("links").querySelectorAll(".tile")].map((tile) => [tile, surfaces.of(tile)]).filter(([, surface]) => surface).map(([tile, surface]) => [tile, [surface.x + surface.shiftX.value, surface.y + surface.shiftY.value]]));
  change();
  surfaces.measure();
  for (const [tile, [x, y]] of before) {
    const surface = surfaces.of(tile);
    if (!surface || !tile.isConnected || tile === held) continue;
    if (Math.abs(x - surface.x) + Math.abs(y - surface.y) < 1) continue;
    surface.shiftX.set(x - surface.x).to(0, { response: 0.42, damping: 0.72 });
    surface.shiftY.set(y - surface.y).to(0, { response: 0.42, damping: 0.72 });
  }
}
// Drag a tile to a new place, like on a phone's home screen.
$("links").addEventListener("pointerdown", (event) => {
  const tile = event.target.closest(".tile[data-id]");
  if (!tile || event.button || event.target.closest(".dots") || event.pointerType === "touch") return;
  const start = [event.clientX, event.clientY];
  let lifted = null;
  const move = (e) => {
    const [dx, dy] = [e.clientX - start[0], e.clientY - start[1]];
    if (!lifted) {
      if (Math.hypot(dx, dy) < 9) return;
      surfaces.held = null;
      lifted = surfaces.of(tile);
      tile.setPointerCapture(event.pointerId);
      tile.classList.add("lifted");
      $("links").classList.add("dragging");
      lifted.start = null;
      lifted.home = [lifted.x, lifted.y];
      lifted.scaleX.to(1.09, { response: 0.3, damping: 0.7 });
      lifted.scaleY.to(1.09, { response: 0.3, damping: 0.7 });
    }
    const [x, y] = [lifted.home[0] + dx, lifted.home[1] + dy];
    lifted.shiftX.to(x - lifted.x, { response: 0.12, damping: 1 });
    lifted.shiftY.to(y - lifted.y, { response: 0.12, damping: 1 });
    const tiles = [...$("links").querySelectorAll(".tile[data-id]")];
    const over = tiles.find((node) => { if (node === tile) return false; const box = surfaces.of(node); return Math.abs(box.x - x) < box.w * 0.5 && Math.abs(box.y - y) < box.h * 0.5; });
    if (over) {
      const forward = tiles.indexOf(over) > tiles.indexOf(tile);
      const [sx, sy] = [lifted.x + lifted.shiftX.value, lifted.y + lifted.shiftY.value];
      glideTiles(() => (forward ? over.after(tile) : over.before(tile)), tile);
      lifted.shiftX.set(sx - lifted.x).to(x - lifted.x);
      lifted.shiftY.set(sy - lifted.y).to(y - lifted.y);
    }
  };
  const stop = () => {
    removeEventListener("pointermove", move);
    for (const name of ["pointerup", "pointercancel"]) removeEventListener(name, stop);
    if (!lifted) return;
    // Letting go must not open the site. Some browsers send no click after a drag, so stop listening soon after.
    const swallow = (e) => { e.preventDefault(); e.stopPropagation(); };
    addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => { removeEventListener("click", swallow, { capture: true }); $("links").classList.remove("dragging"); tile.classList.remove("lifted"); }, 60);
    lifted.released();
    const order = [...$("links").querySelectorAll(".tile[data-id]")].map((node) => node.dataset.id);
    const room = linkRoom();
    const moved = order.map((id) => state.links.find((link) => link.id === id)).filter(Boolean);
    set("links", state.links.toSpliced(page * room, moved.length, ...moved));
  };
  addEventListener("pointermove", move);
  for (const name of ["pointerup", "pointercancel"]) addEventListener(name, stop);
});

// ================= Heads, menus and small forms shared by the sections =================
// Every section names itself, and leads back to the tasks (in small windows the tabs below do that).
const viewHead = (title) => h("header", { class: "view-head" }, h("button", { type: "button", class: "icon-button back", "aria-label": t("backToTasks"), onclick: () => showView("tasks") }, icon("leave")), h("h2", {}, ...title));
const rowMenu = (name, items) => h("button", { type: "button", class: "icon-button dots", "aria-label": t("more", { name }), "aria-haspopup": "menu", "aria-expanded": "false", onclick: (event) => openMenu(event.currentTarget, items(event.currentTarget), t("more", { name })) }, icon("dots"));
// A form of two rows shows only its first until you write in it.
function unfold(form, name) {
  form.classList.add("folds");
  form.addEventListener("focusin", () => form.classList.add("open"));
  form.addEventListener("focusout", () => setTimeout(() => { if (!form.contains(document.activeElement) && !name.value && !document.querySelector(".menu")) form.classList.remove("open"); }));
}
const ideas = (list, make) => h("div", { class: "ideas" }, ...list.map(([text, item]) => h("button", { type: "button", onclick: act(() => make(item)) }, icon("plus"), name_(text))));

// A one-line form in a small sheet: a new name, or a new number.
function askText(anchor, { name, value, numeric, save }) {
  const input = h("input", { class: "input", dir: "auto", autocomplete: "off", inputmode: numeric ? "numeric" : undefined, "aria-label": name });
  input.value = value;
  const node = h("form", { class: "time-sheet stack", role: "dialog", onsubmit: act((event) => { event.preventDefault(); const text = input.value.trim(); if (!text) return input.focus(); close(); save(numeric ? readNumber(text) : text); }) }, h("label", { class: "field" }, name, input), h("button", { type: "submit", class: "button" }, t("save")));
  const close = floating(anchor, node, name);
  input.focus({ preventScroll: true });
  input.select();
}
const renames = (list, item) => ({ icon: "edit", label: t("rename"), leads: true, run: () => askText(document.querySelector(`#panel [data-id="${item.id}"] .dots`), { name: t("name"), value: item.name, save: (name) => patch(list, item.id, { name }) }) });

// ================= Goals =================
function niceStep(target) {
  if (target <= 100) return 1;
  const rough = target / 50;
  const size = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((n) => n * size).find((n) => n >= rough) ?? rough;
}
// A goal is measured by its tasks, or by a number you count.
const tasksOf = (goal) => cards().filter((task) => task.goal === goal.id);
const goalAt = (goal) => progressOf(goal, tasksOf(goal));
const goalWords = (goal, at = goalAt(goal)) => (goal.target ? `${amount(at.done)} ${t("ofTarget", { n: amount(at.all) })}` : at.all ? t("ofTasks", { n: at.done, all: at.all }) : t("noTasksYet"));
function goalWhen(goal, at = goalAt(goal)) {
  if (at.reached) return t("reached");
  if (!goal.by) return "";
  const left = daysBetween(today, goal.by);
  return left < 0 ? plural("daysOver", -left) : left === 0 ? t("dueToday") : plural("daysLeft", left);
}
// "5 to go, 1 every 16 days": what it takes to be there in time.
function goalPace(goal, { done, all } = goalAt(goal)) {
  const [left, days] = [all - done, goal.by ? daysBetween(today, goal.by) : 0];
  if (left <= 0 || days <= 0) return null;
  const words = { left: all >= 10000 ? brief(left) : amount(left) };
  const rate = left / days;
  if (rate < 0.75) return t("paceEvery", { ...words, n: Math.round(days / left) });
  return Math.round(rate) === 1 ? t("paceOneDay", words) : t("paceDay", { ...words, n: rate >= 10000 ? brief(rate) : amount(Math.ceil(rate)) });
}
const barFill = (share) => { const fill = h("i"); fill.style.setProperty("--share", share.toFixed(4)); return fill; };
const makeGoal = (fields) => {
  const used = state.goals.map((goal) => goal.tint);
  const often = (tint) => used.filter((other) => other === tint).length;
  const tint = [...Array(TINTS).keys()].sort((a, b) => often(a) - often(b) || a - b)[0]; // the colour that is used least
  const goal = { id: newId(), name: "", target: null, current: 0, by: null, tint, ...fields };
  set("goals", [...state.goals, goal]);
  return goal;
};
function askTint(anchor, goal) {
  const node = h("div", { class: "tints", role: "dialog" }, ...Array.from({ length: TINTS }, (_, tint) => h("button", { type: "button", "data-tint": tint, "aria-pressed": String(tint === goal.tint), "aria-label": `${t("colour")} ${num(tint + 1)}`, onclick: act(() => { close(); patch("goals", goal.id, { tint }); }) })));
  const close = floating(anchor, node, t("colour"));
  node.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
}
const goalMenu = (goal, from, { board = true } = {}) => [
  board && { icon: "board", label: t("goalBoard"), leads: true, run: () => planner.open(from, { goal: goal.id }) },
  board && "line",
  { icon: "edit", label: t("rename"), leads: true, run: () => askText(from, { name: t("name"), value: goal.name, save: (name) => patch("goals", goal.id, { name }) }) },
  { icon: "goals", label: t(goal.target ? "changeTarget" : "byNumber"), leads: true, run: () => askText(from, { name: t("goalTarget"), value: goal.target ? amount(goal.target) : "", numeric: true, save: (target) => target > 0 && patch("goals", goal.id, { target }) }) },
  goal.target && { icon: "tasks", label: t("byTasks"), run: act(() => patch("goals", goal.id, { target: null })) },
  { icon: "calendar", label: t("changeDate"), leads: true, run: () => askLater(from, goal.by && goal.by > today ? goal.by : addDays(today, 30), act((date) => patch("goals", goal.id, { by: date }))) },
  goal.by && { icon: "x", label: t("noFinish"), run: act(() => patch("goals", goal.id, { by: null })) },
  { icon: "drop", label: t("colour"), leads: true, run: () => askTint(from, goal) },
  "line",
  { icon: "trash", label: t("remove"), danger: true, run: act(() => remove("goals", [goal])) },
];
// The number of a goal you count, with a step up and a step down.
function goalSteps(goal) {
  const step = niceStep(goal.target);
  const count = act((value) => patch("goals", goal.id, { current: Math.max(0, value) }));
  return h("div", { class: `steps${goal.target >= 1e5 ? " long" : ""}` },
    h("button", { type: "button", class: "step less", "aria-label": t("takeAway", { n: amount(step) }), onclick: () => count(goal.current - step) }, stepText("−", step)),
    h("label", {}, h("input", { class: "count", inputmode: "decimal", "aria-label": t("goalProgress", { name: goal.name }), value: amount(goal.current), onchange: (event) => count(readNumber(event.target.value) || 0) }), t("ofTarget", { n: amount(goal.target) })),
    h("button", { type: "button", class: "step more", "aria-label": t("addSome", { n: amount(step) }), onclick: () => count(goal.current + step) }, stepText("+", step)));
}
let goalBy = null;
function paintGoals() {
  const view = $("view-goals");
  if (!view.childElementCount) {
    const name = h("input", { class: "input wide", name: "name", type: "text", dir: "auto", autocomplete: "off", placeholder: t("newGoal"), "aria-label": t("newGoal") });
    const target = h("input", { class: "input count-field", name: "target", type: "text", inputmode: "numeric", autocomplete: "off", placeholder: t("howMany"), "aria-label": t("goalTarget") });
    const by = h("button", { type: "button", class: "chip", id: "goal-by", onclick: () => askLater(by, goalBy ?? addDays(today, 30), (date) => { goalBy = date; paintGoals(); }) });
    view.append(viewHead([t("goals")]), h("div", { class: "scroll" }, h("ul", { id: "goal-list" })), h("form", { class: "small-form", id: "add-goal", onsubmit: act((event) => {
      event.preventDefault();
      if (!name.value.trim()) return name.focus();
      makeGoal({ name: name.value.trim(), target: readNumber(target.value) || null, by: goalBy });
      event.target.reset();
      goalBy = null;
      paintGoals();
    }) }, name, target, by, h("button", { type: "submit", class: "go", "aria-label": t("addGoal"), "data-tip": t("addGoal") }, icon("plus"))));
    unfold($("add-goal"), name);
  }
  $("goal-by").textContent = goalBy ? t("finishBy", { day: cal.dated(goalBy, today) }) : t("noFinish");
  flow($("goal-list"), state.goals.length ? state.goals.map((goal) => {
    const at = goalAt(goal);
    const tasks = tasksOf(goal);
    const next = goal.target ? [] : tasks.filter((task) => !task.done || settling.has(task.id)).sort((a, b) => order(a) - order(b) || byDue(a, b)).slice(0, 3);
    const board = (words) => h("button", { type: "button", class: "text-button to-board", onclick: (event) => planner.open(event.currentTarget, { goal: goal.id }) }, words);
    return h("li", { class: `goal${at.reached ? " reached" : ""}`, "data-id": goal.id, "data-tint": goal.tint },
      h("div", { class: "line" }, h("i", { class: "tint", "data-tint": goal.tint }), h("strong", { dir: "auto" }, goal.name), h("span", { class: "quiet" }, goalWhen(goal, at)), rowMenu(goal.name, (from) => goalMenu(goal, from))),
      h("div", { class: "bar", role: "progressbar", "aria-label": goal.name, "aria-valuemin": "0", "aria-valuemax": String(at.all), "aria-valuenow": String(Math.min(at.done, at.all)), "aria-valuetext": goalWords(goal, at) }, barFill(at.share)),
      goalPace(goal, at) ? h("p", { class: "quiet pace" }, goalPace(goal, at)) : null,
      goal.target ? goalSteps(goal) : next.length ? h("ul", { class: "tasks" }, ...next.map((task) => taskRow(task, { days: true }))) : null,
      goal.target && !tasks.length ? null : board(!tasks.length ? t("firstTask") : goalWords({ target: null }, progressOf({}, tasks))));
  }) : [h("li", { class: "nothing" }, h("strong", {}, t("emptyGoals"))), h("li", {}, ideas(words_("goalIdeas").map(([text, name, target]) => [text, { name, target }]), makeGoal))]);
  paintGoalWidget();
}
// What is being worked on comes first, what waits in the backlog last.
const order = (task) => ({ doing: 0, todo: 1, backlog: 2 })[statusOf(task)] ?? 3;
const askLater = (anchor, start, onPick) => openDayPicker(anchor, { cal, today, selected: start, after: today, mark: marksOf(new Map()), words: pickerWords(t("chooseDay")), onPick });

// ================= Habits =================
// Weeks inside the sections follow the language of the planner, whichever calendar is on show.
const dayLetter = (key) => calendar("gregorian", persian()).letter(weekday(key));
const lastWeek = () => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
function streak(habit) {
  let day = habit.days[today] ? today : addDays(today, -1);
  let count = 0;
  while (habit.days[day]) { count += 1; day = addDays(day, -1); }
  return count;
}
function paintHabits() {
  const view = $("view-habits");
  if (!view.childElementCount) {
    const name = h("input", { class: "input", name: "name", type: "text", dir: "auto", autocomplete: "off", placeholder: t("newHabit"), "aria-label": t("newHabit") });
    view.append(viewHead([t("habits")]), h("div", { class: "scroll" }, h("ul", { id: "habit-list" })), h("form", { class: "small-form", id: "add-habit", onsubmit: act((event) => {
      event.preventDefault();
      if (!name.value.trim()) return name.focus();
      set("habits", [...state.habits, { id: newId(), name: name.value.trim(), days: {} }]);
      event.target.reset();
    }) }, name, h("button", { type: "submit", class: "go", "aria-label": t("addHabit"), "data-tip": t("addHabit") }, icon("plus"))));
  }
  flow($("habit-list"), state.habits.length ? state.habits.map((habit) => {
    const run = streak(habit);
    return h("li", { class: "habit", "data-id": habit.id },
      h("div", { class: "line" }, h("strong", { dir: "auto" }, habit.name),
        run ? h("span", { class: "streak", role: "img", "aria-label": plural("streak", run), "data-tip": plural("streak", run) }, icon("flame-on"), num(run)) : null,
        rowMenu(habit.name, () => [renames("habits", habit), "line", { icon: "trash", label: t("remove"), danger: true, run: act(() => remove("habits", [habit])) }])),
      h("div", { class: "week-dots" }, ...lastWeek().map((key) => h("button", {
        type: "button", class: `d${key}${key === today ? " now-day" : ""}`, "aria-pressed": String(Boolean(habit.days[key])), "aria-label": cal.long(key),
        onclick: () => {
          const days = { ...habit.days };
          if (days[key]) delete days[key]; else days[key] = 1;
          patch("habits", habit.id, { days });
          if (days[key]) pop($("habit-list").querySelector(`[data-id="${habit.id}"] .d${key}`));
        },
      }, dayLetter(key)))));
  }) : [h("li", { class: "nothing" }, h("strong", {}, t("emptyHabits"))), h("li", {}, ideas(words_("habitIdeas").map((name) => [name, name]), (name) => set("habits", [...state.habits, { id: newId(), name, days: {} }])))]);
  paintHabitWidget();
}

// ================= Focus =================
const PHASE_WORDS = { work: "focus", rest: "shortBreak", long: "longBreak" };
let phaseThumb;
let focusTimer;
let rangFor = state.focus.last?.at; // the bell rings only for what ends from now on
const focusClock = () => { const seconds = Math.ceil(timeLeft(state.focus) / 1000); return num(`${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`); };
const focusTask = () => { const task = cardOf(state.focus.on); return task && !task.done ? task : null; };
const comma = () => (persian() ? "، " : ", ");

// What was worked until now goes into the time record before the timer turns to something else.
// The timer always gets its new state first: the record draws it again, and a session that is over would end once more.
function noteFocus(focus, until = Date.now()) {
  const entry = signed(stretch(focus, until), cardOf(focus.on));
  if (entry) set("times", keep(state.times, entry));
}
const turnFocus = (next) => { const was = state.focus; set("focus", next); noteFocus(was); };
// One clock at a time: the timer and a recording never count the same minutes.
function playFocus() {
  if (state.focus.endsAt) return turnFocus(pause(state.focus));
  if (state.times.on) set("times", stopTimes(state.times));
  set("focus", begin(state.focus));
  underway();
}
const underway = () => { const task = focusTask(); if (task && state.focus.phase === "work" && statusOf(task) !== "doing") change(task.id, { status: "doing" }); };
function focusOn(id) {
  if (id === state.focus.on) return;
  const was = state.focus;
  set("focus", workOn(was, id));
  if (was.on) noteFocus(was);
  if (state.focus.endsAt) underway();
}
function startFocus(id) {
  if (state.focus.phase !== "work") turnFocus(goTo(state.focus, "work"));
  focusOn(id);
  if (!state.focus.endsAt) playFocus();
}
// The time is up. The background does the same when no planner is open.
function endFocus() {
  const was = state.focus;
  const next = finishPhase(was);
  if (!next) return;
  set("focus", next);
  noteFocus(was, was.endsAt);
}

// ---- the time record: how long you really worked on something ----
function record(id) {
  if (state.times.on?.task === id) return stopRecord();
  const task = cardOf(id);
  if (!task) return;
  if (state.focus.endsAt) turnFocus(pause(state.focus));
  set("times", startTimes(state.times, task));
  if (statusOf(task) !== "doing") move(id, "doing");
}
const stopRecord = () => set("times", stopTimes(state.times));

// The tasks you may want to work on now, the likeliest first. write: what to do when there is none yet.
function chooseTask(anchor, { now, name, none, onPick, from = cards(), write = writeTask }) {
  const rank = (task) => (statusOf(task) === "doing" ? 0 : task.date === today ? 1 : !task.date ? 3 : task.date < today ? 2 : 4);
  const list = from.filter((task) => !task.done && statusOf(task) !== "backlog" && rank(task) < 4).sort((a, b) => rank(a) - rank(b) || byTime(a, b)).slice(0, 9);
  openMenu(anchor, [
    ...list.map((task) => ({ icon: task.id === now ? "check" : "tasks", label: task.text, end: task.time && task.date === today ? timeText(instant(today, task.time)) : undefined, run: act(() => onPick(task.id)) })),
    list.length > 0 && none && "line",
    list.length > 0 ? none && { icon: "x", label: none, run: () => onPick(null) } : { icon: "plus", label: t("newTask"), leads: true, run: write },
  ], name);
}
const chooseFocus = (event) => chooseTask(event.currentTarget, { now: state.focus.on, name: t("chooseTask"), none: t("noTask"), onPick: focusOn });
// How long everything lasts, and what starts by itself.
function askTimer(event) {
  const anchor = event.currentTarget;
  if (anchor.getAttribute("aria-expanded") === "true") return;
  const tune = (key, name, unit, step, least, most) => {
    const input = h("input", { class: "count", inputmode: "numeric", "aria-label": name, onchange: () => put(readNumber(input.value)) });
    const put = (value) => { set("focus", { ...state.focus, [key]: Math.min(most, Math.max(least, Math.round(value) || least)) }); input.value = num(state.focus[key]); };
    const by = (sign, word) => h("button", { type: "button", class: "step", "aria-label": `${name}. ${t(word, { n: step })}`, onclick: () => put(state.focus[key] + sign * step) }, sign > 0 ? "+" : "−");
    input.value = num(state.focus[key]);
    return h("div", { class: "tune" }, h("span", {}, name), h("div", { class: "steps" }, by(-1, "takeAway"), h("label", {}, input, h("span", {}, unit)), by(1, "addSome")));
  };
  const flag = (key, name) => h("label", { class: "tune" }, h("span", {}, name), h("input", { type: "checkbox", class: "switch", role: "switch", checked: state.focus[key], onchange: (event) => set("focus", { ...state.focus, [key]: event.target.checked }) }));
  const node = h("div", { class: "tune-sheet", role: "dialog" },
    tune("minutes", t("focus"), t("minuteUnit"), 5, 1, 180), tune("rest", t("shortBreak"), t("minuteUnit"), 1, 1, 60), tune("longRest", t("longBreak"), t("minuteUnit"), 5, 1, 120), tune("rounds", t("longAfter"), t("sessionUnit"), 1, 2, 10),
    h("hr"), flag("autoRest", t("autoRest")), flag("autoWork", t("autoWork")), flag("sound", t("bell")));
  floating(anchor, node, t("timerOptions"));
  node.querySelector("button").focus({ preventScroll: true });
}
function buildFocus() {
  const ring = (cls) => s("circle", { class: cls, cx: 60, cy: 60, r: 54, pathLength: 100 });
  const phases = h("div", { class: "segments", id: "phases", role: "group", "aria-label": t("focusPhase") }, h("i", { class: "thumb", "aria-hidden": "true" }),
    ...PHASES.map((phase) => h("button", { type: "button", "data-phase": phase, onclick: () => { if (phase !== state.focus.phase) turnFocus(goTo(state.focus, phase)); } }, t(PHASE_WORDS[phase]))));
  const head = viewHead([t("focus")]);
  head.append(h("button", { type: "button", class: "icon-button", id: "focus-options", tip: t("timerOptions"), "aria-haspopup": "dialog", "aria-expanded": "false", onclick: askTimer }, icon("adjust")));
  $("view-focus").replaceChildren(head, h("div", { class: "focus-body" }, phases,
    h("div", { class: "dial" }, s("svg", { viewBox: "0 0 120 120", "aria-hidden": "true" }, ring(""), ring("left-over")), h("time", { id: "focus-left", dir: "ltr", role: "timer" }), h("p", { class: "rounds", id: "focus-rounds", role: "img" })),
    h("button", { type: "button", class: "chip", id: "focus-task", "aria-haspopup": "menu", "aria-expanded": "false", onclick: chooseFocus }, icon("tasks"), h("span"), icon("down")),
    h("div", { class: "focus-keys" },
      h("button", { type: "button", class: "icon-button", id: "focus-reset", tip: t("startOver"), onclick: () => turnFocus(reset(state.focus)) }, icon("undo")),
      h("button", { type: "button", class: "button", id: "focus-go", onclick: playFocus }, icon("play-on"), h("span")),
      h("button", { type: "button", class: "icon-button", id: "focus-skip", tip: t("skipOn"), onclick: () => turnFocus(skip(state.focus)) }, icon("skip"))),
    h("div", { class: "week-chart" }, h("p", { class: "quiet", id: "focus-count" }), h("ol", { id: "focus-week", "aria-label": t("focusWeek") }))));
  phaseThumb?.forget();
  phaseThumb = new Thumb(phases, { lens });
}
function paintFocus() {
  const { focus } = state;
  const { phase, endsAt, round, rounds, log, last } = focus;
  if (last && last.at !== rangFor) { rangFor = last.at; if (focus.sound && Date.now() - last.at < 15000) chime(last.phase); }
  const paused = isPaused(focus);
  const dial = $("focus-left").parentNode;
  dial.classList.toggle("running", Boolean(endsAt));
  dial.classList.toggle("paused", paused);
  $("view-focus").classList.toggle("resting", phase !== "work");
  // One dot for each session until the long break: done, going on, still to come.
  const now = Math.min(rounds, phase === "work" ? round + 1 : round);
  $("focus-rounds").replaceChildren(...Array.from({ length: rounds }, (_, i) => h("i", { class: i < round ? "full" : i === round && phase === "work" ? "going" : "" })));
  label($("focus-rounds"), t("roundOf", { n: Math.max(1, now), all: rounds }));
  paintFocusTask();
  $("focus-go").querySelector("span").textContent = t(endsAt ? "pause" : paused ? "goOn" : "start");
  $("focus-go").classList.toggle("soft", Boolean(endsAt));
  swapIcon($("focus-go"), endsAt ? "pause-on" : "play-on");
  $("focus-reset").disabled = !endsAt && !paused;
  for (const button of $("phases").querySelectorAll("button")) button.setAttribute("aria-pressed", String(button.dataset.phase === phase));
  phaseThumb.to($("phases").querySelector('[aria-pressed="true"]'), phaseThumb.placed);
  const count = log[today] ?? 0;
  const time = total(state.times.log.filter((entry) => entry.focus), instant(today, "00:00"));
  $("focus-count").textContent = count ? plural("focusCount", count) + (time >= MINUTE ? comma() + gap(time) : "") : t("focusNone");
  const week = lastWeek();
  const most = Math.max(3, ...week.map((key) => log[key] ?? 0));
  $("focus-week").replaceChildren(...week.map((key) => { const n = log[key] ?? 0; const bar = h("i"); bar.style.height = `${(n / most) * 34 + 4}px`; return h("li", { class: [n && "has", key === today && "is-today"].filter(Boolean).join(" "), "aria-label": `${cal.long(key)}: ${num(n)}`, "data-tip": n ? `${cal.brief(key)}: ${num(n)}` : undefined }, bar, h("span", {}, dayLetter(key))); }));
  tick();
}
function paintFocusTask() {
  const task = focusTask();
  const chip = $("focus-task");
  chip.querySelector("span").replaceChildren(task ? name_(task.text) : t("chooseTask"));
  chip.setAttribute("aria-label", task ? t("focusOnTask", { name: task.text }) : t("chooseTask"));
  chip.classList.toggle("chosen", Boolean(task));
}
// Everything that changes with each second of a timer or a recording.
function tick() {
  const { focus, times } = state;
  clearTimeout(focusTimer);
  if (focus.endsAt && !timeLeft(focus)) return endFocus();
  $("focus-left").textContent = focusClock();
  $("view-focus").querySelector(".left-over").setAttribute("stroke-dasharray", `${((1 - partGone(focus)) * 100).toFixed(2)} 200`);
  paintFocusWidget();
  paintTitle();
  paintCard();
  planner.tick();
  // The next change of the digits, right on the second.
  const next = focus.endsAt ? timeLeft(focus) % 1000 : times.on ? 1000 - ((Date.now() - times.on.from) % 1000) : null;
  if (next !== null && !document.hidden) focusTimer = setTimeout(tick, next + 12);
}
// The time that is left stands in the name of the tab, to be seen from another one.
function paintTitle() {
  const { focus, times } = state;
  const [name, ms] = focus.endsAt ? [t(PHASE_WORDS[focus.phase]), timeLeft(focus)] : times.on ? [times.on.text, Date.now() - times.on.from] : [];
  const title = name ? `${t("minutes", { n: focus.endsAt ? Math.ceil(ms / MINUTE) : Math.floor(ms / MINUTE) })} · ${name}` : "Sky Planner";
  if (document.title !== title) document.title = title;
}

// ================= Countdown =================
let countTo = null;
function paintCountdowns() {
  const view = $("view-countdown");
  if (!view.childElementCount) {
    const name = h("input", { class: "input wide", name: "name", type: "text", dir: "auto", autocomplete: "off", placeholder: t("newCountdown"), "aria-label": t("newCountdown") });
    const chip = h("button", { type: "button", class: "chip", id: "count-to", onclick: () => askLater(chip, countTo ?? addDays(today, 1), (date) => { countTo = date; paintCountdowns(); }) });
    view.append(viewHead([t("countdown")]), h("div", { class: "scroll" }, h("ul", { id: "countdown-list" }), h("h3", { class: "sub" }, t("comingHolidays")), h("ul", { class: "holidays", id: "holiday-list" })), h("form", { class: "small-form", id: "add-countdown", onsubmit: act((event) => {
      event.preventDefault();
      if (!name.value.trim()) return name.focus();
      const date = countTo ?? (selected > today ? selected : null);
      if (!date) { chip.classList.add("wrong"); return chip.click(); }
      set("countdowns", [...state.countdowns, { id: newId(), name: name.value.trim(), date }]);
      event.target.reset();
      countTo = null;
      paintCountdowns();
    }) }, name, chip, h("button", { type: "submit", class: "go", "aria-label": t("addCountdown"), "data-tip": t("addCountdown") }, icon("plus"))));
    unfold($("add-countdown"), name);
  }
  const pick = countTo ?? (selected > today ? selected : null);
  $("count-to").textContent = pick ? cal.dated(pick, today) : t("chooseDay");
  if (pick) $("count-to").classList.remove("wrong");
  const nowruz = nextNowruz(today);
  // The next one first; days that have passed go to the end.
  const list = [...state.countdowns.map((entry) => ({ ...entry, own: true })), ...(state.countdowns.some((entry) => entry.date === nowruz.key) ? [] : [{ id: "nowruz", name: t("nowruzYear", { year: nowruz.year }), date: nowruz.key }])]
    .sort((a, b) => (a.date < today) - (b.date < today) || (a.date < today ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  flow($("countdown-list"), list.map(({ id, name, date, own }) => {
    const left = daysBetween(today, date);
    const entry = { id, name, date };
    return h("li", { class: `countdown${left < 0 ? " past" : ""}`, "data-id": id }, h("div", { class: "days-left" }, h("b", {}, num(Math.abs(left))), h("span", {}, left === 0 ? t("today") : words_(left > 0 ? "daysTo" : "daysAgo")[Math.abs(left) === 1 ? "one" : "many"])),
      h("div", {}, h("strong", { dir: "auto" }, name), h("span", { class: "quiet" }, dayText(date))), own ? rowMenu(name, (from) => [
        renames("countdowns", entry),
        { icon: "calendar", label: t("changeDate"), leads: true, run: () => askLater(from, date > today ? date : addDays(today, 1), act((next) => patch("countdowns", id, { date: next }))) },
        "line",
        { icon: "trash", label: t("remove"), danger: true, run: act(() => remove("countdowns", [state.countdowns.find((item) => item.id === id)])) },
      ]) : null);
  }));
  $("holiday-list").replaceChildren(...comingHolidays(today, 5, persian()).map((day) => h("li", {}, h("span", {}, day.name), h("span", {}, dayText(day.key)))));
  paintAheadWidget();
}

// ================= Widgets: the four sections at a glance =================
function widget(name, { title, picture, says, parts }) {
  const box = $(`widget-${name}`);
  const open = box.querySelector(".widget-open") ?? h("button", { type: "button", class: "widget-open" });
  open.setAttribute("aria-label", `${t({ countdown: "countdown" }[name] ?? name)}. ${says}`);
  open.setAttribute("aria-pressed", String(view === name));
  rebuildWidget(box, open, h("header", {}, h("span", { dir: "auto" }, title), icon(picture)), ...parts);
}
// The button under the widget keeps the keyboard's place while the rest is redrawn.
function rebuildWidget(box, open, ...rest) {
  for (const node of [...box.children]) if (node !== open && !node.contains(document.activeElement)) node.remove();
  const kept = [...box.children].find((node) => node !== open);
  if (open.parentNode !== box) box.append(open);
  box.append(...rest.filter((node) => node && !(kept && kept.className.split(" ")[0] === node.className?.split?.(" ")[0])));
}
const chartRoom = () => Math.max(90, ($("widget-habits").clientWidth || 180) - 30);
const big = (value, unit, cls = "") => h("p", { class: `big ${cls}` }, h("span", { class: "count" }, value), unit ? h("small", {}, unit) : null);
const percent = (share) => { const n = num(Math.round(share * 100)); return persian() ? [h("sup", {}, "٪"), n] : [n, h("sup", {}, "%")]; };

function paintGoalWidget() {
  const at = new Map(state.goals.map((goal) => [goal, goalAt(goal)]));
  const open = state.goals.filter((goal) => !at.get(goal).reached).sort((a, b) => (a.by ?? "9").localeCompare(b.by ?? "9"));
  const goal = open[0] ?? state.goals[0];
  const { share, done, all } = at.get(goal) ?? { share: 0 };
  const words = goal ? goalWords(goal, at.get(goal)) : t("noGoal");
  const shown = !goal || !all ? words : t("ofTarget", { n: all >= 10000 ? brief(all) : amount(all) }); // big numbers don't fit inside the arc
  const old = $("widget-goals").querySelector(".value")?.getAttribute("stroke-dasharray");
  const drawing = gauge(share);
  widget("goals", { title: goal ? goal.name : t("goals"), picture: "goals", says: goal ? `${goal.name}, ${words}` : words, parts: [drawing, h("p", { class: "big in-gauge" }, h("span", { class: "count" }, ...(goal ? percent(share) : [icon("plus")])), h("small", {}, goal && all < 10000 && all ? `${amount(done)} ${shown}` : shown))] });
  grow(drawing.querySelector(".value"), old);
}
// Charts grow from what they showed before; the first time, from nothing.
function grow(path, old) {
  const next = path.getAttribute("stroke-dasharray");
  if (calm.on || document.hidden || next === old) return;
  path.animate([{ strokeDasharray: old ?? "0 200" }, { strokeDasharray: next }], { duration: 420, easing: "ease-out" });
}
function paintHabitWidget() {
  const kept = (key) => state.habits.filter((habit) => habit.days[key]).length;
  const all = state.habits.length;
  const now = kept(today);
  const words = all ? `${num(now)} ${t("ofTarget", { n: all })}` : t("noHabit");
  widget("habits", { title: t("habits"), picture: "habits", says: words, parts: [
    all ? big(num(now), t("ofTarget", { n: all })) : big("", t("noHabit")),
    stalks(lastWeek().map((key) => ({ n: kept(key), name: dayLetter(key), now: key === today, tip: `${cal.brief(key)}: ${num(kept(key))} ${t("ofTarget", { n: all })}` })), Math.max(1, all), persian(), chartRoom()),
  ] });
}
function paintFocusWidget() {
  const { focus, times } = state;
  const running = Boolean(focus.endsAt);
  const recording = !running && times.on;
  const begun = running || isPaused(focus);
  const count = focus.log[today] ?? 0;
  const box = $("widget-focus");
  const clock = recording ? num(stopwatch(Date.now() - times.on.from)) : focusClock();
  // While it runs only the digits and the line change, once a second.
  const stamp = JSON.stringify([running, begun, recording && times.on, focus.phase, count]);
  if (begun || recording) {
    const share = () => partGone(focus).toFixed(4);
    if (box.dataset.stamp === stamp) { box.querySelector(".count").textContent = clock; if (!recording) box.querySelector(".bar i").style.setProperty("--share", share()); return; }
  }
  box.dataset.stamp = stamp;
  box.classList.toggle("resting", focus.phase !== "work" && !recording);
  const name = recording ? times.on.text : running && focus.phase === "work" ? t("focusing") : isPaused(focus) ? t("paused") : t(PHASE_WORDS[focus.phase]);
  const says = `${clock}. ${begun || recording ? name : count ? plural("focusCount", count) : t("focusNone")}`;
  const [word, picture, press] = recording ? ["stopRecord", "stop-on", stopRecord] : [running ? "pause" : isPaused(focus) ? "goOn" : focus.phase === "work" ? "startFocus" : "startRest", running ? "pause-on" : "play-on", playFocus];
  const play = h("button", { type: "button", class: `widget-play${running || recording ? " running" : ""}`, id: "focus-toggle", tip: t(word), onclick: (event) => { event.stopPropagation(); press(); $("focus-toggle")?.focus({ preventScroll: true }); } }, icon(picture));
  box.querySelector(".widget-play")?.remove();
  widget("focus", { title: name, picture: recording ? "record" : "focus", says, parts: [
    big(clock), play,
    recording ? h("p", { class: "sessions" }, h("i", { class: "live" }), h("span", {}, t("recording")))
      : begun ? h("div", { class: "bar" }, barFill(partGone(focus)))
        : h("p", { class: "sessions" }, ...Array.from({ length: Math.min(5, Math.max(3, count)) }, (_, i) => h("i", { class: i < count ? "full" : "" })), h("span", {}, count ? t("focusShort", { n: count }) : "")),
  ] });
}
function paintAheadWidget() {
  const nowruz = nextNowruz(today);
  const near = [...state.countdowns.filter((entry) => entry.date >= today), { name: t("nowruzYear", { year: nowruz.year }), date: nowruz.key }].sort((a, b) => a.date.localeCompare(b.date))[0];
  const left = daysBetween(today, near.date);
  const days = Array.from({ length: 28 }, (_, i) => {
    const key = addDays(today, i);
    const own = state.countdowns.find((entry) => entry.date === key);
    const holiday = occasionsOf(key).find((one) => one.off);
    const kind = own ? "event" : holiday ? "holiday" : "";
    return { kind, tip: kind ? `${(own ?? holiday).name}, ${dayWords(key)}` : undefined };
  });
  const words = left === 0 ? t("isToday") : words_("daysTo")[left === 1 ? "one" : "many"];
  widget("countdown", { title: near.name, picture: "countdown", says: `${near.name}, ${left ? num(left) : ""} ${words}`, parts: [big(left ? num(left) : "", words), daysAhead(days, persian(), chartRoom())] });
}

// ================= Moving around =================
let view = "tasks";
const VIEWS = ["tasks", "month", "links", "goals", "habits", "focus", "countdown", "weather"];
const SECTIONS = ["tasks", "goals", "habits", "focus", "countdown", "weather"]; // keys 1 to 6
function showView(next, glide = true) {
  if (!small.matches && (next === "month" || next === "links")) next = "tasks";
  const from = VIEWS.indexOf(view);
  const was = view;
  const changed = next !== view;
  const inside = $("panel").contains(document.activeElement);
  view = next;
  for (const button of $("rail-tabs").querySelectorAll('[role="tab"]')) {
    const chosen = button.dataset.view === view;
    button.setAttribute("aria-selected", String(chosen));
    button.tabIndex = chosen ? 0 : -1;
    swapIcon(button, `${{ month: "calendar" }[button.dataset.view] ?? button.dataset.view}${chosen ? "-on" : ""}`);
  }
  railThumb.to($(`rail-${view}`), glide);
  for (const box of $("widgets").children) {
    box.classList.toggle("opened", box.dataset.opens === view);
    box.querySelector(".widget-open")?.setAttribute("aria-pressed", String(box.dataset.opens === view));
  }
  for (const node of $("panel").querySelectorAll(".view")) node.classList.toggle("shown", node.id === `view-${view}`);
  $("panel").setAttribute("aria-label", t(view === "month" ? "calendar" : view === "links" ? "shortcuts" : view));
  const tucked = small.matches;
  $("panel").classList.toggle("off-stage", tucked && (view === "month" || view === "links"));
  $("month").classList.toggle("off-stage", tucked && view !== "month");
  for (const id of ["search", "links", "photos"]) $(id).classList.toggle("off-stage", tucked && view !== "links");
  if (view === "tasks") padThumb.to($(`tab-${state.padTab}`), false);
  if (view === "focus") phaseThumb?.to($("phases").querySelector('[aria-pressed="true"]'), false);
  if (tucked) kindThumb.to($("kinds").querySelector('[aria-pressed="true"]'), false);
  surfaces.stale = true;
  if (changed && glide && !calm.on) {
    const way = VIEWS.indexOf(view) > from ? 1 : -1;
    const shift = `translateX(${way * (root.dir === "rtl" ? -1 : 1) * 26}px)`;
    $(`view-${view}`)?.animate([{ opacity: 0, transform: shift, filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: 440, easing: SPRING });
  }
  // The keyboard goes back to the widget it came from.
  if (changed && inside && !tucked && view === "tasks") (document.querySelector(`#widget-${was} .widget-open`) ?? $("weather-now")).focus({ preventScroll: true });
  backdrop.request();
}

// ---- the planner: goals, the board and the time record, on a sheet of their own ----
// What the board and a task's card can do with the things on this page.
const tools = {
  get today() { return today; }, get cal() { return cal; }, get lively() { return lively; },
  isLate, dueWords, askText, act, cards, cardOf, goalOf, tasksOf, goalAt, goalWords, goalWhen, goalPace, goalSteps, goalMenu, makeGoal, settling,
  change, move, finish, rewrite, addTask, patch, removeTask: (task) => remove(listOf(task.id), [task]), openTask, askDue, askGoal, askTime, chooseTask,
  record, stopRecord, startFocus, playFocus, focusTask, showFocus: () => { closeDialog($("planner")); showView("focus"); },
  gap, comma, timeText, dayWords, dayName, dayLetter, lastWeek, barFill, phaseName: () => t(PHASE_WORDS[state.focus.phase]), focusClock,
  askHour: (anchor, time, onPick) => openTimeWheel(anchor, { time, clock24: state.settings.clock24, words: { ...wheelWords(), none: null }, onPick: act(onPick) }),
  covered: (yes) => { backdrop.covered = yes; },
};
const planner = new Board($("planner"), tools);
// A day of the calendar in a small sheet.
const daySheet = new DaySheet({
  get today() { return today; }, get cal() { return cal; }, get others() { return others; },
  act, settling, flow, byTime, taskRow, addTask, dayWords, sideBySide, occasionsOf, azanRow, showView,
  selectDay: (key) => { select(key); daySheet.show(key); },
  openGoal: (id) => planner.open($("open-planner").offsetWidth ? $("open-planner") : null, { goal: id }),
  // The forecast of a day, if there is one.
  skyOf(key) {
    const day = state.weather?.place === weather.placeOf(state.settings.city) ? state.weather.days.find((one) => one.key === key) : null;
    return day ? { ...sky(day.code), high: degrees(day.high), low: degrees(day.low) } : null;
  },
}, small);

// ---- the place behind the planner: a lake, a city, or an old valley ----
const PLACE_WORDS = { lake: "placeLake", city: "placeCity", valley: "placeValley" };
const PLACE_NAMES = Object.keys(PLACE_WORDS);
const sceneNow = () => (PLACE_NAMES.includes(state.settings.scene) ? state.settings.scene : "lake"); // an older backup knows no places
const after = () => ((backdrop.last?.sunAlt ?? 10) < -4 ? "night" : "day"); // the small pictures show the light of this hour
const placeButtons = () => PLACE_NAMES.map((name) => h("button", { type: "button", class: "place", "data-place": name, "aria-pressed": String(name === sceneNow()), onclick: () => choosePlace(name), onpointerenter: () => backdrop.prepare(name), onfocus: () => backdrop.prepare(name) }, h("img", { src: `scene/small/${name}-${after()}.webp`, alt: "", width: 480, height: 300, draggable: "false" }), h("span", {}, t(PLACE_WORDS[name])), h("i", { "aria-hidden": "true" }, icon("check"))));
const choosePlace = (name) => { if (name !== sceneNow()) setting({ scene: name }); };
const nextPlace = () => choosePlace(PLACE_NAMES[(PLACE_NAMES.indexOf(sceneNow()) + 1) % PLACE_NAMES.length]);
function paintPlaces() {
  for (const button of document.querySelectorAll(".place")) {
    button.setAttribute("aria-pressed", String(button.dataset.place === sceneNow()));
    const image = button.querySelector("img");
    const file = `scene/small/${button.dataset.place}-${after()}.webp`;
    if (image.getAttribute("src") !== file) image.src = file;
  }
}
// The sun's line belongs to the mountains or roofs of its place: it goes while the picture changes, and comes back where it now belongs.
async function movePlace(name) {
  root.dataset.scene = name;
  rememberLook();
  paintPlaces();
  if (skyPicked === "smog" && name !== "city") pickSky(null); // only a city has that air
  $("sky").classList.add("moving");
  const moving = (movePlace.last = Symbol(name));
  const there = await backdrop.travel(name);
  setTimeout(() => { if (movePlace.last === moving) $("sky").classList.remove("moving"); }, 420);
  if (!there) { setting({ scene: backdrop.scene }); toast([t("noPlaceOpened")], t("tryAgain"), () => choosePlace(name)); }
}

// ---- hide everything, and enjoy the view ----
let stirTimer;
let hour = "now";
const enjoy = $("enjoy");
const HOURS = {
  now: () => null, dawn: (sun) => sun.sunrise - 38 * MINUTE, sunrise: (sun) => sun.sunrise + 12 * MINUTE, noon: (sun) => (sun.sunrise + sun.sunset) / 2, sunset: (sun) => sun.sunset - 8 * MINUTE, night: (sun) => sun.sunset + 300 * MINUTE,
};
function paintHours(glide = true) {
  for (const button of $("hours").querySelectorAll("button")) button.setAttribute("aria-pressed", String(!backdrop.playing && button.dataset.hour === hour));
  hourThumb.to($("hours").querySelector('[aria-pressed="true"]'), glide);
}
function lookAt(name) {
  hour = name;
  const { lat, lng } = state.settings.city;
  backdrop.lookAt(HOURS[name](sunTimes(Date.now(), lat, lng)));
  paintPlay();
  paintSky();
}
// Another sky for the picture, to look at: it goes back to the weather outside with the planner.
const SKIES = { sunny: "w-clear-day", clouds: "w-cloud", fog: "w-fog", rain: "w-rain", snow: "w-snow", wind: "w-wind", storm: "w-storm", smog: "w-smog" };
let skyPicked = null;
// What the forecast says for the hour that is being looked at.
function skyOutside() {
  const { city, outdoors: open } = state.settings;
  if (open === false || state.weather?.place !== weather.placeOf(city)) return { icon: "w-part-day", word: "skyUsual" };
  const at = HOURS[hour](sunTimes(Date.now(), city.lat, city.lng)) ?? Date.now();
  const { now, hours } = state.weather;
  const then = Math.abs(at - Date.now()) < 40 * MINUTE ? now : hours.reduce((near, one) => (Math.abs(one.at - at) < Math.abs(near.at - at) ? one : near), hours[0] ?? now);
  return { ...sky(then.code, sunHeight(at, city.lat, city.lng) > -0.8), word: "skyNow" };
}
function paintSky() {
  const now = skyOutside();
  $("choose-sky").replaceChildren(weatherIcon(skyPicked ? SKIES[skyPicked] : now.icon));
  const says = skyPicked ? words_("skies")[skyPicked] : now.text ? `${t(now.word)}: ${now.text}` : t(now.word);
  label($("choose-sky"), says);
  $("choose-sky").setAttribute("aria-label", `${t("chooseSky")}. ${says}`);
}
function pickSky(name) { skyPicked = name; backdrop.under(name); paintSky(); stir(); }
function chooseSky(event) {
  const now = skyOutside();
  const item = (name, picture, words) => ({ mark: weatherIcon(picture), label: words, end: skyPicked === name ? icon("check") : undefined, run: () => pickSky(name) });
  openMenu(event.currentTarget, [
    item(null, now.icon, t(now.word)), "line",
    ...Object.keys(SKIES).filter((name) => name !== "smog" || sceneNow() === "city").map((name) => item(name, SKIES[name], words_("skies")[name])),
  ], t("chooseSky"));
}
function stir() {
  if (!backdrop.showing) return;
  document.body.classList.remove("asleep");
  surfaces.of(enjoy)?.alpha.to(1, { response: 0.4 });
  clearTimeout(stirTimer);
  stirTimer = setTimeout(() => { if (!backdrop.showing || enjoy.matches(":has(:focus-visible), :hover") || document.querySelector(".menu")) return; surfaces.of(enjoy)?.alpha.to(0, { response: 0.7 }); document.body.classList.add("asleep"); }, 3200);
}
function hideAll(hide, from) {
  if (hide === backdrop.showing) return;
  hideToast();
  daySheet.close(false);
  document.body.classList.toggle("hiding", hide);
  $("app").inert = $("sky").inert = hide;
  enjoy.inert = !hide;
  const box = (from ?? $("hide-all")).getBoundingClientRect();
  const [cx, cy] = hide ? [box.x + box.width / 2, box.y + box.height / 2] : [innerWidth / 2, innerHeight];
  const far = Math.hypot(innerWidth, innerHeight);
  // The widgets melt away in a wave from the button, and come back the same way.
  for (const surface of surfaces.all()) {
    if (surface.element === enjoy || surface.element === $("lens")) continue;
    const away = Math.hypot(surface.x + surface.w / 2 - cx, surface.y + surface.h / 2 - cy) / far;
    const delay = away * 0.32;
    surface.alpha.to(hide ? 0 : 1, { response: hide ? 0.34 : 0.42, damping: 1, delay });
    for (const scale of [surface.scaleX, surface.scaleY]) scale.to(hide ? 0.92 : 1, { response: hide ? 0.4 : 0.44, damping: hide ? 1 : 0.8, delay });
  }
  if (backdrop.playing && !hide) backdrop.play(false);
  const seen = backdrop.visitors?.seen ?? [];
  if (hide) { hour = "now"; seen.length = 0; paintPlaces(); }
  backdrop.show(hide);
  skyPicked = null;
  paintSky();
  paintPlay();
  if (hide) { stir(); $("show-all").focus({ preventScroll: true }); } else {
    clearTimeout(stirTimer);
    document.body.classList.remove("asleep");
    surfaces.of(enjoy)?.alpha.to(0, { response: 0.2 });
    (small.matches ? $("more-tools") : $("hide-all")).focus({ preventScroll: true });
    const guest = seen.at(-1);
    if (guest) toast([t(guest.name === "fireworks" || guest.name === "beacons" ? "burned" : "passed", { who: words_("guests")[guest.name], time: timeText(guest.at) })], t("close"), () => {});
  }
}
function paintPlay() {
  const on = Boolean(backdrop.playing);
  swapIcon($("play"), on ? "stop-on" : "play-on");
  $("play").classList.toggle("running", on);
  $("play").querySelector("span").textContent = t(on ? "stop" : "playDay");
  paintHours();
}
const togglePlay = () => { hour = "now"; backdrop.play(!backdrop.playing); paintPlay(); paintSky(); paintNow(true); };

// ================= Settings =================
// The number comes from the manifest Chrome has loaded, so after an update it changes once the extension is reloaded.
function versionLog() {
  const open = (event) => { if (event.target.open) event.target.scrollIntoView({ block: "start", behavior: calm.on ? "auto" : "smooth" }); };
  return h("details", { class: "group versions", id: "versions", ontoggle: open },
    h("summary", { class: "setting" }, h("span", {}, `Sky Planner ${num(chrome.runtime.getManifest().version)}`), h("small", {}, t("whatsNew")), icon("down")),
    h("ol", {}, ...VERSIONS.map((entry) => h("li", {}, h("b", {}, num(entry.version)), h("small", {}, cal.dated(entry.date, today)), h("ul", {}, ...entry[persian() ? "fa" : "en"].map((line) => h("li", { dir: "auto" }, line)))))));
}
function buildSettings() {
  const { city, script, clock24, newtab, reminders, motion, fahrenheit, lang, theme, glass, outdoors: outside, smog, ghamari, azan, azanAlert } = state.settings;
  const row = (text, control) => h("label", { class: "setting" }, h("span", {}, ...[text].flat()), control);
  const flag = (id, name, value) => h("input", { type: "checkbox", class: "switch", role: "switch", id, checked: value, onchange: (event) => setting({ [name]: event.target.checked }) });
  const known = [...IRAN, ...WORLD].some((entry) => entry.name === city.name);
  const sorted = (list) => [...list].map((entry) => [entry.name, cityName(entry.name)]).sort((a, b) => a[1].localeCompare(b[1], root.lang)).map(([value, text]) => h("option", { value }, text));
  const cities = h("select", { id: "set-city", onchange: (event) => {
    const { name, lat, lng } = [...IRAN, ...WORLD].find((entry) => entry.name === event.target.value) ?? state.settings.city;
    $("city-status").textContent = "";
    setting({ city: { name, lat, lng } });
  } }, known ? null : h("option", { value: "" }, cityName(city.name)), h("optgroup", { label: t("iran") }, ...sorted(IRAN)), h("optgroup", { label: t("world") }, ...sorted(WORLD)));
  cities.value = known ? city.name : "";
  const locate = () => {
    $("city-status").textContent = t("finding");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setting({ city: { name: "My location", lat: coords.latitude, lng: coords.longitude } }); cities.value = ""; $("city-status").textContent = t("foundPlace"); },
      () => { $("city-status").textContent = t("noPlace"); }, { timeout: 15000 });
  };
  const looks = h("div", { class: "segments", id: "set-theme", role: "group", "aria-label": t("theme") }, h("i", { class: "thumb", "aria-hidden": "true" }), ...[["dark", "themeDark"], ["light", "themeLight"], ["auto", "themeAuto"]].map(([value, word]) => h("button", { type: "button", "data-theme-choice": value, "aria-pressed": String(value === theme), onclick: () => setting({ theme: value }) }, t(word))));
  const slider = h("input", { type: "range", id: "set-glass", min: "0", max: "1", step: "0.05", value: String(glass), "aria-label": t("glassAmount"), oninput: (event) => backdrop.set({ amount: Number(event.target.value) }), onchange: (event) => setting({ glass: Number(event.target.value) }) });
  const say = (text, bad) => { $("backup-status").textContent = text; $("backup-status").classList.toggle("bad", Boolean(bad)); };
  const copying = (n, all) => say(t("copying", { n, all })); // many photos take a while
  // Neither button can be pressed while one of them works. Then the keyboard goes back to where it was.
  const during = async (id, work) => {
    const hold = (busy) => { for (const button of [$("export"), $("import")]) button.disabled = busy; };
    hold(true);
    try { return await work(); } finally { hold(false); if (document.activeElement === document.body) $(id).focus({ preventScroll: true }); }
  };
  const ask = h("div", { class: "ask", id: "backup-ask", hidden: true });
  // A backup replaces everything, so it asks first, and can be taken back.
  const backupFile = h("input", { type: "file", id: "import-file", accept: ".json,application/json", hidden: true, onchange: async (event) => {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    let backup;
    try { backup = await readBackup(file); } catch { ask.hidden = true; return say(t("badBackup"), true); }
    say("");
    const { tasks = [], todos = [], notes = [] } = backup.data;
    const replace = async () => {
      const before = snapshot();
      ask.hidden = true;
      try { await during("import", () => loadBackup(file, backup, copying)); } catch { return say(t("loadFailed"), true); }
      say(t("backupLoaded"));
      closeDialog($("settings"));
      toast([t("backupTaken")], t("undo"), () => restore(before, true), photos.emptyTrash);
    };
    ask.hidden = false;
    ask.replaceChildren(h("p", {}, t(backup.photos === null ? "askOldBackup" : "askBackup", { tasks: tasks.length + todos.length, notes: notes.length, photos: backup.photos })), h("div", { class: "row" },
      h("button", { type: "button", class: "button", id: "import-yes", onclick: replace }, t("replace")),
      h("button", { type: "button", class: "button soft", onclick: () => { ask.hidden = true; $("import").focus(); } }, t("cancel"))));
    $("import-yes").focus();
    ask.scrollIntoView({ block: "nearest" });
  } });
  const save = async () => {
    let file;
    try { file = await during("export", () => saveBackup(copying)); } catch { return say(t("saveFailed"), true); }
    const url = URL.createObjectURL(file);
    h("a", { href: url, download: `sky-planner-${today}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    say(t("backupSaved"));
  };
  const hinted = (text, hint) => [text, h("small", {}, hint)];
  dialogFrame($("settings"), "settings-title", t("settings"), t("close"),
    h("h3", { id: "places-title" }, t("background")),
    h("div", { class: "places", id: "set-scene", role: "group", "aria-labelledby": "places-title" }, ...placeButtons()),
    h("div", { class: "group" },
      row(hinted(t("outdoors"), t("outdoorsHint")), flag("set-outdoors", "outdoors", outside !== false)),
      row(hinted(t("smog"), t("smogHint")), flag("set-smog", "smog", smog !== false))),
    h("h3", {}, t("look")),
    h("div", { class: "group" },
      row(t("language"), choice("set-lang", [["auto", t("languageAuto")], ["en", "English"], ["fa", "فارسی"]], lang, (value) => setting({ lang: value }))),
      h("div", { class: "setting" }, h("span", {}, t("theme")), looks),
      row(t("glassAmount"), h("span", { class: "slider" }, t("clear"), slider, t("tinted"))),
      row(t("motion"), flag("set-motion", "motion", motion)),
      small.matches ? null : row(t("dayLine"), flag("set-day-line", "dayLine", lineShown()))),
    h("h3", {}, t("dates")),
    h("div", { class: "group" },
      persian() ? null : row(t("shamsiNames"), choice("set-script", [["fa", t("inPersian")], ["latin", t("inLatin")]], script, (value) => setting({ script: value }))),
      row(t("clock"), choice("set-clock", [["24", t("clock24")], ["12", t("clock12")]], clock24 ? "24" : "12", (value) => setting({ clock24: value === "24" }))),
      row(t("temperature"), choice("set-degrees", [["c", t("celsius")], ["f", t("fahrenheit")]], fahrenheit ? "f" : "c", (value) => setting({ fahrenheit: value === "f" })))),
    h("div", { class: "group" },
      row(hinted(t("useGhamari"), t("ghamariHint")), h("input", { type: "checkbox", class: "switch", role: "switch", id: "set-ghamari", checked: Boolean(ghamari), onchange: ({ target }) => setting({ ghamari: target.checked, ...(!target.checked && state.settings.calendar === "ghamari" ? { calendar: "shamsi" } : {}) }) })),
      h("div", { class: "unfold", id: "ghamari-more" }, h("div", {},
        row(t("lunarDate"), choice("set-lunar", [], "", (value) => setting({ lunarShift: Number(value) }))),
        row(t("azanMethod"), choice("set-azan", [["auto", ""], ...Object.keys(METHODS).map((name) => [name, words_("methods")[name]])], METHODS[azan] ? azan : "auto", (value) => setting({ azan: value }))),
        row(t("azanAlert"), flag("set-azan-alert", "azanAlert", Boolean(azanAlert)))))),
    h("h3", {}, t("place")), h("p", { class: "hint" }, t("cityHint")),
    h("div", { class: "group" }, row(t("city"), cities)),
    h("div", { class: "row" }, h("button", { type: "button", class: "button soft", id: "use-location", onclick: locate }, icon("pin"), t("useLocation"))),
    h("p", { class: "status", id: "city-status", role: "status" }),
    h("h3", {}, t("behaviour")),
    h("div", { class: "group" }, row(t("inNewTab"), flag("set-newtab", "newtab", newtab)), row(t("remind"), flag("set-reminders", "reminders", reminders))),
    h("h3", {}, t("backup")), h("p", { class: "hint" }, t("backupHint")),
    h("div", { class: "row" }, h("button", { type: "button", class: "button soft", id: "export", onclick: save }, icon("download"), t("saveBackup")), h("button", { type: "button", class: "button soft", id: "import", onclick: () => backupFile.click() }, icon("upload"), t("loadBackup")), backupFile),
    ask, h("p", { class: "status", id: "backup-status", role: "status" }),
    h("h3", {}, t("keysTitle")), h("ul", { class: "keys" }, ...words_("keyList").map(([key, does]) => h("li", {}, does, h("kbd", { dir: "ltr" }, key)))),
    h("h3", {}, t("version")), versionLog(),
    h("p", { class: "credits" }, t("credits")));
  themeThumb?.forget();
  themeThumb = new Thumb(looks);
  paintGhamariSettings();
}
// What belongs to the Ghamari calendar unfolds under its switch. The date is chosen by what today is, since the crescent may be seen a day apart.
function paintGhamariSettings() {
  const more = $("ghamari-more");
  if (!more) return;
  more.classList.toggle("open", Boolean(lunar));
  more.inert = !lunar;
  $("set-azan").options[0].textContent = t("azanAuto", { name: words_("methods")[methodFor(state.settings.city)] });
  if (!lunar) return;
  const shift = state.settings.lunarShift ?? 0;
  const date = calendar("ghamari", persian());
  $("set-lunar").replaceChildren(...[1, 0, -1].map((by) => h("option", { value: String(by) }, date.short(addDays(today, shift - by)) + (by ? "" : `${comma()}${t("lunarSame")}`))));
  $("set-lunar").value = String(shift);
}
let themeThumb;
function openSettings(from) {
  buildSettings();
  openDialog($("settings"), from);
  themeThumb.to($("set-theme").querySelector('[aria-pressed="true"]'), false);
}

// ================= Words that never change on their own =================
function paintWords() {
  root.lang = setLanguage(state.settings.lang);
  root.dir = persian() ? "rtl" : "ltr";
  rememberLook();
  for (const [id, key] of Object.entries({ "rail-tasks": "tasks", "rail-month": "calendar", "rail-links": "shortcuts", "rail-goals": "goals", "rail-habits": "habits", "rail-focus": "focus", "rail-countdown": "countdown", "rail-weather": "weather", "hide-all": "hideAll", "open-settings": "settings", "open-planner": "planner", shuffle: "shuffle", "open-albums": "albums", "more-tools": "tools", "task-add": "addTask", "search-go": "searchGo", "task-star": "important", bead: "dragSun" })) label($(id), t(key));
  for (const [id, key] of Object.entries({ "rail-tabs": "sections", rail: "sections", now: "timeWeather", month: "calendar", photos: "photos", kinds: "calendarKind", "pad-tabs": "tasks", "day-bar": "progress", links: "shortcuts", "dock-room": "shortcuts", widgets: "overview", sky: "dayPath", hours: "hoursName" })) $(id).setAttribute("aria-label", t(key));
  $("tab-tasks").querySelector("span").textContent = t("tasks");
  $("tab-notes").querySelector("span").textContent = t("notes");
  $("kinds").querySelector('[data-kind="shamsi"]').textContent = t("shamsi");
  $("kinds").querySelector('[data-kind="gregorian"]').textContent = t("gregorian");
  $("kinds").querySelector('[data-kind="ghamari"]').textContent = t("ghamari");
  $("go-today").textContent = t("goToday");
  $("late-move").textContent = t("moveToday");
  $("anytime-title").textContent = t("anytime");
  $("clear-todos").textContent = t("clearDone");
  $("task-text").placeholder = t("newTask");
  $("task-text").setAttribute("aria-label", t("newTask"));
  $("new-note").querySelector("span").textContent = t("newNote");
  $("query").placeholder = t("search");
  $("query").setAttribute("aria-label", t("search"));
  $("covered").textContent = t("photosHidden");
  $("photo-invite").querySelector("p").textContent = t("noPhotos");
  $("photo-invite").querySelector("button").textContent = t("addPhotos");
  $("show-all").textContent = t("showAll");
  $("places").setAttribute("aria-label", t("background"));
  $("places").replaceChildren(...placeButtons());
  for (const button of $("places").children) label(button, t(PLACE_WORDS[button.dataset.place]));
  $("hours").replaceChildren($("hours").querySelector(".thumb"), ...Object.keys(HOURS).map((name) => h("button", { type: "button", "data-hour": name, "aria-pressed": "false", onclick: () => lookAt(name) }, t(`hour${name[0].toUpperCase()}${name.slice(1)}`))));
  for (const id of ["view-goals", "view-habits", "view-countdown"]) $(id).replaceChildren();
  for (const box of $("widgets").children) { box.replaceChildren(); delete box.dataset.stamp; }
  weatherStamp = "";
  arc.seen = "";
  buildFocus();
  buildAlbums();
  planner.build();
  paintPlay();
  paintSky();
}

function paintAll(glide = false) {
  paintCalendar();
  paintTasks();
  paintPad(glide);
  paintNotes();
  paintPhotos();
  paintLinks();
  paintGoals();
  paintHabits();
  paintFocus();
  paintCountdowns();
  paintWeather();
  paintAzan();
  showView(view, glide);
  planner.paint();
  daySheet.paint();
  paintNow(true);
}

// The weather sits on its own beside the buttons, and inside the first card when the window is small.
function setStage() {
  const tucked = small.matches;
  const chip = $("weather-now");
  if (tucked) $("now").insertBefore(chip, $("more-tools")); else $("corner").prepend(chip);
  if (tucked) $("month").append($("azan")); else $("now").after($("azan"));
  $("azan").classList.toggle("glass", !tucked);
  $("now").classList.toggle("glass", tucked);
  $("rail").classList.toggle("glass", tucked);
  chip.classList.toggle("glass", !tucked);
  chip.style.cssText = $("now").style.cssText = $("azan").style.cssText = "";
  if (!tucked && (view === "month" || view === "links")) view = "tasks";
  surfaces.scan();
  arrange();
}

let settingsWere = {};
function applySettings() {
  const now = state.settings;
  const were = settingsWere;
  settingsWere = now;
  const worded = were.lang !== now.lang;
  if (worded) setLanguage(now.lang);
  setCalendars();
  if (worded) paintWords();
  backdrop.set({ city: now.city, theme: now.theme, motion: now.motion && !less.matches, amount: now.glass });
  outdoors();
  $("sky").hidden = !lineShown();
  if (!were.city) return;
  if (root.dataset.scene !== sceneNow()) movePlace(sceneNow());
  if (worded) arrange();
  paintAll(false);
  if ($("settings").open) {
    if (worded) { buildSettings(); themeThumb.to($("set-theme").querySelector('[aria-pressed="true"]'), false); }
    else if (were.theme !== now.theme) { for (const button of $("set-theme").querySelectorAll("button")) button.setAttribute("aria-pressed", String(button.dataset.themeChoice === now.theme)); themeThumb.to($("set-theme").querySelector('[aria-pressed="true"]')); }
    paintGhamariSettings();
  }
  checkWeather();
  planSlide();
}

// ================= Wiring =================
on(["settings"], applySettings);
on(["tasks"], () => { paintTasks(); paintCalendar(); paintArc(); });
on(["todos", "hideDone"], () => paintTasks());
on(["tasks", "todos"], () => { paintGoals(); paintFocusTask(); });
on(["tasks", "todos", "goals", "times"], () => planner.paint());
on(["notes"], paintNotes);
on(["padTab"], () => paintPad());
on(["albums", "photosHidden"], paintPhotos);
on(["albums"], paintAlbums);
on(["links"], paintLinks);
on(["goals"], () => { paintGoals(); paintTasks(); paintCalendar(); });
on(["times"], () => paintTasks());
on(["habits"], paintHabits);
on(["countdowns"], () => { paintCountdowns(); paintCalendar(); });
on(["focus", "times"], paintFocus);
on(["weather"], () => { outdoors(); paintWeather(); paintSky(); });

for (const button of $("kinds").querySelectorAll("button")) button.addEventListener("click", () => { if (button.dataset.kind !== cal.kind) setting({ calendar: button.dataset.kind }); });
$("month-back").addEventListener("click", () => turnMonth(-1));
$("month-next").addEventListener("click", () => turnMonth(1));
$("go-today").addEventListener("click", () => select(today));
let wheeled = 0;
$("days").addEventListener("wheel", (event) => {
  event.preventDefault();
  const now = performance.now();
  if (Math.abs(event.deltaY) + Math.abs(event.deltaX) < 12 || now - wheeled < 320) return;
  wheeled = now;
  turnMonth(Math.sign(event.deltaY || event.deltaX));
}, { passive: false });

const dayUnder = (event) => event.target.closest("[data-key]");
$("days").addEventListener("click", (event) => {
  const { key } = dayUnder(event)?.dataset ?? {};
  if (!key) return;
  select(key);
  if (view !== "month") { showView("tasks"); if (state.padTab !== "tasks") set("padTab", "tasks"); }
  daySheet.show(key, event.detail === 0);
});
$("days").addEventListener("keydown", (event) => {
  const day = dayUnder(event);
  const side = cal.dir === "rtl" ? -1 : 1;
  const by = { ArrowRight: side, ArrowLeft: -side, ArrowDown: 7, ArrowUp: -7 }[event.key];
  if (!day || !by) return;
  event.preventDefault();
  select(addDays(day.dataset.key, by));
  $("days").querySelector('[aria-pressed="true"]')?.focus();
  if (daySheet.open) daySheet.show(selected);
});
$("days").addEventListener("dragover", (event) => {
  const day = dayUnder(event);
  if (!day || !event.dataTransfer.types.includes("text/task")) return;
  event.preventDefault();
  $("days").querySelector(".drop")?.classList.remove("drop");
  day.classList.add("drop");
});
$("days").addEventListener("dragleave", (event) => dayUnder(event)?.classList.remove("drop"));
$("days").addEventListener("drop", (event) => {
  const day = dayUnder(event);
  if (!day) return;
  event.preventDefault();
  change(event.dataTransfer.getData("text/task"), { date: day.dataset.key });
});

const addBar = $("add-task");
$("task-text").addEventListener("input", paintAdd);
addBar.addEventListener("focusin", () => openAdd(true));
addBar.addEventListener("focusout", () => setTimeout(() => { if (!addBar.contains(document.activeElement) && !$("task-text").value && !document.querySelector(".menu")) { openAdd(false); draft = blank(); paintAdd(); } }));
$("task-goes").addEventListener("click", chooseGoes);
$("task-time").addEventListener("click", (event) => openTimeWheel(event.currentTarget, { time: reading().time, suggest: nextHour(), clock24: state.settings.clock24, words: wheelWords(), onPick: (time) => { Object.assign(draft, { time, anytime: false }); paintAdd(); $("task-text").focus(); } }));
$("task-star").addEventListener("click", () => { draft.star = !reading().star; paintAdd(); pop($("task-star")); $("task-text").focus(); });
addBar.addEventListener("submit", act((event) => {
  event.preventDefault();
  const { text, date, time, star, anytime } = reading();
  if (!text) return $("task-text").focus();
  $("task-text").value = "";
  draft = blank();
  pop($("task-add"));
  if (anytime) {
    addTask({ text, star });
    return $("anytime").scrollIntoView({ block: "nearest", behavior: calm.on ? "auto" : "smooth" });
  }
  const task = addTask({ text, date: date ?? selected, time, star });
  $("tasks").querySelector(`[data-id="${task.id}"]`)?.scrollIntoView({ block: "nearest" });
  if (task.date !== selected) { const day = dayWords(task.date); toast([t("addedFor", { day: persian() ? day : day.replace(/^(Today|Tomorrow|Yesterday)$/, (word) => word.toLowerCase()) })], t("show"), () => select(task.date)); }
}));
$("late-show").addEventListener("click", act(() => { lateOpen = !lateOpen; paintTasks(); }));
$("late-move").addEventListener("click", act(moveLate));
$("hide-done").addEventListener("click", act(() => set("hideDone", !state.hideDone)));
// Finished ones that count for a goal are not lost: they are filed under the day they were finished.
$("clear-todos").addEventListener("click", act(() => {
  const were = state.todos;
  const gone = were.filter((todo) => todo.done);
  for (const todo of gone) if (goalOf(todo)) change(todo.id, { date: keyOf(new Date(finishedAt(todo) || Date.now())) });
  set("todos", state.todos.filter((todo) => !todo.done));
  toast([plural("cleared", gone.length)], t("undo"), act(() => {
    for (const todo of gone) if (cardOf(todo.id)) change(todo.id, { date: null }, were.indexOf(todo)); else set("todos", state.todos.toSpliced(were.indexOf(todo), 0, todo));
  }));
}));

function tabKeys(box, tabs, choose) {
  box.addEventListener("keydown", (event) => {
    const list = tabs();
    const at = list.indexOf(document.activeElement);
    const side = root.dir === "rtl" ? -1 : 1;
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, ArrowRight: at + side, ArrowLeft: at - side, Home: 0, End: list.length - 1 }[event.key];
    if (at < 0 || to === undefined) return;
    event.preventDefault();
    const next = list[(to + list.length) % list.length];
    choose(next);
    next.focus();
  });
}
for (const tab of ["tasks", "notes"]) $(`tab-${tab}`).addEventListener("click", () => set("padTab", tab));
tabKeys($("pad-tabs"), () => [$("tab-tasks"), $("tab-notes")], (tab) => set("padTab", tab.dataset.tab));
$("rail-tabs").addEventListener("click", (event) => { const tab = event.target.closest("[data-view]"); if (tab) showView(tab.dataset.view); });
tabKeys($("rail-tabs"), () => [...$("rail-tabs").querySelectorAll('[role="tab"]')], (tab) => showView(tab.dataset.view));
$("widgets").addEventListener("click", (event) => { const box = event.target.closest("[data-opens]"); if (box) showView(view === box.dataset.opens ? "tasks" : box.dataset.opens); });
$("new-note").addEventListener("click", newNote);
$("open-planner").addEventListener("click", (event) => planner.open(event.currentTarget));
$("open-backlog").addEventListener("click", (event) => planner.open(event.currentTarget, { goal: "all" }));
$("weather-now").addEventListener("click", () => { if (weather.failed && !state.weather) checkWeather(true); showView(view === "weather" && !small.matches ? "tasks" : "weather"); });

$("shuffle").addEventListener("click", () => nextPhoto());
$("hide-photos").addEventListener("click", () => set("photosHidden", !state.photosHidden));
const openAlbums = (event) => { buildAlbums(); openDialog($("albums"), event.currentTarget); };
$("open-albums").addEventListener("click", openAlbums);
$("photo-invite").querySelector("button").addEventListener("click", openAlbums);

$("search").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("query").value.trim();
  if (!text) return $("query").focus();
  const href = /[\s?]/.test(text) && !/^https?:/i.test(text) ? null : readLink(text);
  if (href) { if (isFloating) chrome.tabs.create({ url: href }); else location.href = href; } else chrome.search.query({ text, disposition: isFloating ? "NEW_TAB" : "CURRENT_TAB" });
});

$("play").addEventListener("click", togglePlay);
$("hide-all").addEventListener("click", () => hideAll(true));
$("show-all").addEventListener("click", () => hideAll(false));
$("choose-sky").addEventListener("click", chooseSky);
$("open-settings").addEventListener("click", (event) => openSettings(event.currentTarget));
const openPage = () => chrome.tabs.create({ url: "planner.html?page" });
$("more-tools").addEventListener("click", (event) => {
  const from = event.currentTarget;
  openMenu(from, [
    isFloating && { icon: "expand", label: t("openPage"), run: openPage },
    { icon: "board", label: t("planner"), leads: true, run: () => planner.open(from) },
    { icon: "mountains", label: t("hideAll"), run: () => hideAll(true, from) },
    { icon: "background", label: t("background"), leads: true, run: () => openSettings(from) },
    { icon: "settings", label: t("settings"), leads: true, run: () => openSettings(from) },
  ], t("tools"));
});
addEventListener("pointermove", stir, { passive: true });
addEventListener("keydown", (event) => {
  if (backdrop.showing) { if (document.querySelector(".menu")) return; if (event.key === "Escape") hideAll(false); else { stir(); if (event.code === "KeyB" && !event.metaKey && !event.ctrlKey && !event.altKey) nextPlace(); } return; }
  if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented || document.querySelector("dialog[open], .menu") || event.target.closest?.("input, textarea, select")) return;
  if (event.key === "Escape" && daySheet.open) return daySheet.close();
  if (event.key === "Escape" && view !== "tasks") return showView("tasks");
  const digit = SECTIONS[Number(toLatinDigits(event.key)) - 1];
  const run = digit ? () => showView(digit) : { Slash: () => { if (small.matches) showView("links"); $("query").focus(); }, KeyT: writeTask, KeyN: newNote, KeyH: () => hideAll(true), KeyB: nextPlace, KeyP: () => planner.open($("open-planner").offsetWidth ? $("open-planner") : null) }[event.code];
  if (run) { event.preventDefault(); daySheet.close(false); run(); }
});
small.addEventListener("change", () => { setStage(); paintAll(false); });
less.addEventListener("change", () => { backdrop.set({ motion: state.settings.motion && !less.matches }); });
let roomWas = 0;
addEventListener("resize", () => { if (!small.matches) return; const room = linkRoom(); if (room !== roomWas) { roomWas = room; paintLinks(); } });
let chartWas = 0;
new ResizeObserver(() => { arrange(); if (small.matches || chartWas === chartRoom()) return; chartWas = chartRoom(); paintHabitWidget(); paintAheadWidget(); }).observe($("panel"));

// ================= Start =================
enjoy.inert = true;
root.dataset.scene = sceneNow();
backdrop.begin(sceneNow());
applySettings();
setStage();
paintAll(false);
surfaces.of(enjoy).alpha.set(0);
surfaces.of($("lens")).alpha.set(0);
document.body.classList.remove("loading");
if (isNewTab || location.search === "?page") root.classList.add("whole");
backdrop.start().then(() => { surfaces.of(enjoy)?.alpha.set(backdrop.showing ? 1 : 0); });
// Once, for someone who already had the planner: there are more places now.
try {
  const known = state.tasks.length || state.links.length || state.notes.length || state.goals.length;
  if (known && !localStorage.getItem("sky:places") && !small.matches) setTimeout(() => { if (!document.querySelector("dialog[open], .menu, #toast:popover-open") && !backdrop.showing) toast([t("newPlaces")], t("choose"), () => openSettings($("open-settings"))); }, 2600);
  localStorage.setItem("sky:places", "3");
} catch { /* storage is off: say nothing */ }
checkWeather();
photos.refreshGoogleAlbums();
// What an earlier visit threw away. Another planner may have done that just now, so it gets time to take it back.
chrome.storage.local.get("photoTrash").then(({ photoTrash = [] }) => setTimeout(photos.emptyTrash, 20000, photoTrash));

let minuteWas = Math.floor(Date.now() / MINUTE);
const keepWeather = () => { if (document.hidden) return; checkWeather(); paintWeather(); tick(); };
setInterval(keepWeather, MINUTE);
setInterval(paintTitle, 20000); // also in a tab that is not in front
document.addEventListener("visibilitychange", keepWeather);
setInterval(() => {
  if (document.hidden) return;
  const day = keyOf(new Date());
  if (day !== today) {
    const wasToday = selected === today;
    today = day;
    if (wasToday) selected = day;
    setCalendars();
    paintAll(false);
  }
  const minute = Math.floor(Date.now() / MINUTE);
  if (minute === minuteWas) return;
  minuteWas = minute;
  if (!backdrop.elsewhere) paintNow();
  if (lunar) paintAzan();
  // A task's time has just come: show which one is next now.
  if (state.tasks.some((task) => task.date === today && task.time && !task.done && Math.floor(instant(today, task.time) / MINUTE) === minute - 1) && !document.activeElement?.closest("#pad-tasks") && !document.querySelector(".menu")) paintTasks();
}, 1000);

// For tests only: nothing here is reachable from web pages.
if (localStorage.getItem("sky:gl")) globalThis.skyPlanner = { backdrop, surfaces, showView, hideAll, arc, dock };
