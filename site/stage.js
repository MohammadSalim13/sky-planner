// Leads the planner through the introduction page. The page says which scene is being read and how far, and this moves the
// sun, the place and the panels to match, with the planner's own controls. Everything on show can be touched at any time.
import { state, set } from "../sky-planner/lib/store.js";
import { PLACES } from "../sky-planner/scene/place.js";
import { Stage } from "../sky-planner/scene/stage.js";

const MINUTE = 60000;
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const clock = (ms) => new Date(ms).toTimeString().slice(0, 5);

const SOME = ["weather-now", "hide-all", "open-settings", "panel", "widget-goals", "widget-habits", "widget-focus", "widget-countdown"];
// world: whose day it is. panels: what stands on the landscape. bar: the planner's own bar of places and hours. line: the sun's way.
const SCENES = {
  hero: { world: "tour", place: "lake", panels: SOME, line: true },
  day: { world: "tour", place: "lake", panels: SOME, line: true },
  places: { world: "tour", place: "city", panels: [], bar: true },
  visitors: { world: "tour", place: "valley", panels: [] },
  calendars: { world: "persian", place: "valley", panels: [...SOME, "month"], line: true },
  try: { world: "real", place: "lake", panels: [...SOME, "month", "photos", "dock"], line: true },
  end: { world: "tour", place: "lake", panels: [] },
};

const NEXT = { hero: "city", day: "city", places: "valley", calendars: "lake" }; // the place to have ready for the scene after

const STYLE = `
.scroll { overscroll-behavior: auto; }
#show-all { display: none; }
.hiding #show-all { display: inline-flex; }
.guided #search { pointer-events: none; }
.guided #search > * { visibility: hidden; }
.sky, .now { transition: opacity 520ms ease, visibility 520ms; }
.no-line .sky { opacity: 0; visibility: hidden; }
`;

export async function lead({ backdrop, surfaces, showView, hideAll, arc }, { sun, day, setClock, weatherAt }) {
  const { sunrise, sunset } = sun;
  const root = document.documentElement;
  const host = parent.skyPage;
  document.head.append(Object.assign(document.createElement("style"), { textContent: STYLE }));
  root.classList.add("guided");

  // ================= Which hour the light has =================
  const start = sunrise + 6 * MINUTE;
  const long = sunset - sunrise;
  // For each scene: [how far it has been read, the moment].
  const HOURS = {
    hero: [[0, start], [1, sunrise + long * 0.1]],
    day: [[0, sunrise + long * 0.1], [0.46, sunset - 110 * MINUTE], [0.78, sunset - 3 * MINUTE], [1, sunset + 18 * MINUTE]],
    visitors: [[0, sunrise - 22 * MINUTE], [1, sunrise - 10 * MINUTE]], // light enough for the wolf to stand out against the mist
    calendars: [[0, sunrise - 4 * MINUTE], [1, sunrise + 46 * MINUTE]],
    end: [[0, sunset + 36 * MINUTE], [1, sunset + 52 * MINUTE]],
  };
  let scene = null;
  let read = 0;
  let world = "tour";
  let entering = null; // the change of scene that is under way
  let travelling = false; // the next place is on its way, and until then the old one keeps its light

  function moment() {
    const keys = HOURS[scene];
    const after = keys.findIndex(([at]) => at >= read);
    if (after <= 0) return keys[after < 0 ? keys.length - 1 : 0][1];
    const [[a, from], [b, to]] = [keys[after - 1], keys[after]];
    return from + ((to - from) * (read - a)) / (b - a);
  }
  const minutes = (ms) => (ms - Date.now()) / MINUTE;
  function stopPlaying() { if (backdrop.playing) { backdrop.play(false); backdrop.onPlayed(); } }
  // The light follows the page. `at once` when a new place comes in with its own hour.
  function follow(atOnce = false) {
    if (travelling || arc.dragging || !HOURS[scene]) return;
    stopPlaying();
    if (atOnce) backdrop.ahead.set(minutes(moment())); else backdrop.ahead.to(minutes(moment()), { response: 0.42, damping: 1 });
    forecast();
  }
  // The weather belongs to the hour on show: warmer after noon, a moon after sunset.
  let forecasted = "";
  function forecast() {
    const now = Date.now() + backdrop.ahead.target * MINUTE;
    const stamp = `${world} ${Math.floor(now / (20 * MINUTE))} ${now >= sunrise && now < sunset}`;
    if (stamp === forecasted) return;
    forecasted = stamp;
    set("weather", weatherAt(now));
    light();
  }
  // The planner itself draws a sun or a moon by its own clock, which stands still here while the page moves the sun.
  function light() {
    if (!HOURS[scene]) return;
    const now = Date.now() + backdrop.ahead.target * MINUTE;
    const [is, isn] = now >= sunrise && now < sunset ? ["day", "night"] : ["night", "day"];
    for (const use of document.querySelectorAll("#weather-now use, .weather-big use")) use.setAttribute("href", use.getAttribute("href").replace(`-${isn}`, `-${is}`));
  }
  for (const id of ["weather-now", "view-weather"]) new MutationObserver(light).observe($(id), { childList: true });
  // Letting go of the sun, or "Now", goes back to where the page is, not to the clock on the wall.
  const lookAt = backdrop.lookAt.bind(backdrop);
  backdrop.lookAt = (ms) => lookAt(ms ?? (HOURS[scene] ? moment() : null));
  const drag = backdrop.drag.bind(backdrop);
  backdrop.drag = (to) => {
    if (!HOURS[scene]) return drag(to);
    if (!arc.dragging) return follow();
    drag(to);
    forecast();
    host.dragged?.(where(Date.now() + to * MINUTE));
  };
  // The spot on the page that belongs to a moment, for a sun that is being dragged.
  function where(ms) {
    for (const name of scene === "hero" || scene === "day" ? ["hero", "day"] : [scene]) {
      const keys = HOURS[name];
      const after = keys.findIndex(([, at]) => at >= ms);
      if (after === 0) return { scene: name, part: 0 };
      if (after > 0) { const [[a, from], [b, to]] = [keys[after - 1], keys[after]]; return { scene: name, part: a + ((b - a) * (ms - from)) / (to - from) }; }
    }
    return null;
  }

  // ================= The panels =================
  function show({ panels, bar, line }, { slow = 1, from = [innerWidth, 0] } = {}) {
    const far = Math.hypot(innerWidth, innerHeight);
    for (const surface of surfaces.all()) {
      const { id } = surface.element;
      if (id === "lens") continue;
      const on = id === "enjoy" ? Boolean(bar) : id === "search" || panels.includes(id);
      const away = Math.hypot(surface.x + surface.w / 2 - from[0], surface.y + surface.h / 2 - from[1]) / far;
      const delay = on ? away * 0.4 * slow : away * 0.12;
      surface.alpha.to(on ? 1 : 0, { response: on ? 0.5 * slow : 0.32, damping: 1, delay });
      for (const scale of [surface.scaleX, surface.scaleY]) { if (on && surface.alpha.value < 0.05) scale.set(0.94); scale.to(on ? 1 : 0.94, { response: on ? 0.5 * slow : 0.4, damping: on ? 0.8 : 1, delay }); }
    }
    $("enjoy").inert = !bar;
    root.classList.toggle("no-line", !line);
  }

  // ================= Whose day it is =================
  // Each world keeps what was done in it, so nothing a visitor writes is lost by scrolling back and forth.
  const worlds = {};
  async function change(name, place) {
    worlds[world] = structuredClone(state);
    world = name;
    setClock(name === "real" ? null : start);
    const next = worlds[name] ?? day({ lang: name === "persian" ? "fa" : "en" });
    // The planner's column may move to the other side, and the landscape with it, so one picture melts into the other.
    if (backdrop.live && place === backdrop.scene) { backdrop.stage.keep(); backdrop.fade.set(0).to(1, { response: 1.2, damping: 1 }); }
    if (backdrop.visitors) backdrop.visitors.wolf = null;
    await chrome.storage.local.set({ ...next, settings: { ...next.settings, scene: backdrop.scene } });
    await wait(30); // until the planner has drawn it
    root.classList.toggle("guided", name !== "real");
    showView("tasks");
  }

  // ================= Which place it is =================
  let arrived = null;
  const keep = Stage.prototype.keep;
  Stage.prototype.keep = function () { keep.call(this); arrived?.(); }; // called just as the new place takes over
  async function travel(name) {
    if (backdrop.scene === name) return;
    travelling = true;
    const there = new Promise((done) => { arrived = done; });
    set("settings", { ...state.settings, scene: name });
    await Promise.race([there, wait(12000)]);
    arrived = null;
    travelling = false;
  }

  // ================= From one scene to the next =================
  async function enter(name) {
    const look = SCENES[name];
    const turn = (entering = Symbol(name));
    const stale = () => turn !== entering;
    const before = scene;
    scene = name;
    chosen = null;
    if (backdrop.showing) hideAll(false);
    for (const sheet of document.querySelectorAll("dialog[open]")) sheet.close(); // the board or the settings, left open by someone who read on
    if (backdrop.visitors) backdrop.visitors.guest = null;
    PLACES.lake.stand = world === "real" || name === "try" ? stand : null;
    if (world !== look.world) { show({ panels: [] }); await wait(260); if (stale()) return; await change(look.world, look.place); if (stale()) return; }
    else if (before === "try" || !look.panels.length) show(look);
    if (backdrop.scene !== look.place) {
      await wait(140); // someone who only passes through doesn't wait for places they never see
      if (stale()) return;
      await travel(look.place);
      if (stale()) return;
    }
    if (name === "try") backdrop.ahead.set(0); else follow(true);
    show(look, { from: root.dir === "rtl" ? [0, 0] : [innerWidth, 0] });
    entering = null;
    settle();
    if (NEXT[name]) later(() => backdrop.prepare(NEXT[name]), 1500);
    if (name === "end") later(() => summon("meteor"), 1400);
  }
  // What the page's place in a scene asks for, besides the panels.
  function settle() {
    if (entering) return;
    if (scene === "places") return hour();
    follow();
    if (scene !== "hero" && scene !== "day") return;
    tick();
    if (scene === "day" && read > 0.86) write(); else if (scene === "hero" || read < 0.78) unwrite();
  }
  const later = (run, ms) => { const now = scene; setTimeout(() => { if (scene === now) run(); }, ms); };
  const stand = PLACES.lake.stand; // where the wolf would howl: on this page that is where the words are

  // ---- over the city the hour is chosen with the planner's own buttons ----
  let chosen = null;
  function hour() {
    const name = read < 0.42 ? "sunset" : "night";
    if (chosen === name && !backdrop.playing) return;
    chosen = name;
    stopPlaying();
    $("hours").querySelector(`[data-hour="${name}"]`).click();
  }

  // ---- by the lake the day's tasks are ticked as the sun passes them ----
  const ticked = new Set();
  function tick() {
    const now = Date.now() + backdrop.ahead.target * MINUTE;
    for (const task of state.tasks) {
      if (!/^task\d$/.test(task.id)) continue;
      const [hours, mins] = task.time?.split(":").map(Number) ?? [99, 0];
      const past = now > new Date(now).setHours(hours, mins + 6, 0, 0);
      if (past && !task.done && !ticked.has(task.id)) {
        ticked.add(task.id);
        $("tasks").querySelector(`[data-id="${task.id}"] .tick`)?.click();
      } else if (!past && ticked.has(task.id)) {
        ticked.delete(task.id);
        set("tasks", state.tasks.map((one) => (one.id === task.id ? { ...one, done: false } : one)));
      }
    }
  }
  // ---- and once the line stands for the night, a new task is written ----
  let written = null; // null, a symbol while it is being typed, or the task's id
  async function write() {
    const field = $("task-text");
    if (written || field.value || document.activeElement === field) return;
    const turn = (written = Symbol("typing"));
    const bar = $("add-task");
    const say = () => field.dispatchEvent(new Event("input", { bubbles: true }));
    const stop = () => { field.value = ""; say(); bar.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); if (written === turn) written = null; };
    const interrupted = () => written !== turn || scene !== "day" || document.activeElement === field;
    bar.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    await wait(500);
    const [dinner, pack] = ["task4", "task5"].map((id) => state.tasks.find((task) => task.id === id)?.time ?? "20:00");
    const middle = [dinner, pack].map((time) => time.split(":").map(Number)).reduce((sum, [h, m]) => sum + h * 60 + m, 0) / 2;
    const text = `Tea with Sara ${clock(new Date().setHours(0, Math.round(middle / 15) * 15, 0, 0))}`;
    for (const letter of text) {
      if (interrupted()) return stop();
      field.value += letter;
      say();
      await wait(38 + Math.random() * 44);
    }
    await wait(520);
    if (interrupted()) return stop();
    const known = new Set(state.tasks.map((task) => task.id));
    bar.requestSubmit();
    stop();
    written = state.tasks.find((task) => !known.has(task.id))?.id ?? null;
  }
  function unwrite() {
    if (typeof written === "string") { const id = written; set("tasks", state.tasks.filter((task) => task.id !== id)); }
    written = null;
  }

  // ---- in the valley, and over the city, someone can be called ----
  async function summon(name) {
    const here = scene;
    // The fires over the river need the river, and the dark.
    if (name === "fireworks") { chosen = null; $("hours").querySelector('[data-hour="night"]').click(); if (!entering) await travel("city"); }
    for (let i = 0; i < 100 && (entering || travelling); i++) await wait(100);
    if (scene !== here || !backdrop.live || backdrop.stage.view.name !== backdrop.scene) return;
    backdrop.visitors.call(name);
    backdrop.request();
  }

  // ================= What the page can ask for =================
  const tour = {
    // name: the scene being read. part: how far, 0 to 1.
    go(name, part) {
      read = part;
      if (name !== scene) enter(name); else if (backdrop.showing && scene !== "try") hideAll(false);
      settle();
    },
    summon,
    // Nothing is drawn while the reading part of the page covers the planner.
    rest(on) {
      if (Boolean(tour.resting) === on || !backdrop.live) return;
      tour.resting = on;
      cancelAnimationFrame(backdrop.raf);
      clearTimeout(backdrop.timer);
      backdrop.raf = on ? 1 : 0;
      if (!on) { backdrop.at = performance.now(); backdrop.actedAt = 0; backdrop.repaint(); }
    },
    place: () => state.settings.city.name,
  };

  // The planner's keys would fight with the page while it leads. Typing still works, and Space reads on as on any page.
  addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.("input, textarea, select, dialog")) return;
    if (scene !== "try" && /^(Slash|Key[TNHBP]|Digit[1-6])$/.test(event.code)) event.stopImmediatePropagation();
    if (event.code !== "Space" || event.target.closest?.("a, button, summary, [tabindex]")) return;
    event.preventDefault();
    parent.scrollBy({ top: innerHeight * (event.shiftKey ? -0.9 : 0.9), behavior: "smooth" });
  }, true);
  // The board is as wide as the page, so the page's words step aside while it is open.
  const board = document.getElementById("planner");
  new MutationObserver(() => host.hushed?.(board.open)).observe(board, { attributeFilter: ["open"] });
  // "Hide everything" clears the page's own words too.
  new MutationObserver(() => {
    const hiding = document.body.classList.contains("hiding");
    if (hiding === tour.hiding) return;
    tour.hiding = hiding;
    host.hushed?.(hiding);
    if (!hiding && !entering && scene) { show(SCENES[scene]); follow(); }
  }).observe(document.body, { attributeFilter: ["class"] });

  // ================= The opening: the sun comes up over the lake =================
  for (const surface of surfaces.all()) if (surface.element.id !== "search") surface.alpha.set(0);
  root.classList.add("no-line");
  PLACES.lake.stand = null;
  backdrop.ahead.set(-19);
  for (let i = 0; i < 400 && !backdrop.painted; i++) await wait(25);
  if (!backdrop.live || backdrop.stage.software) return host.unable(); // no graphics chip: the page keeps its pictures
  const [name, part] = host.ready(tour); // where the page stands: it may have been read on, or reloaded half way down
  scene = "hero";
  read = part;
  if (name !== "hero") return enter(name);
  const opening = (entering = Symbol("opening"));
  backdrop.ahead.to(minutes(moment()), { response: 5.2, damping: 1 });
  await wait(900);
  if (entering !== opening) return;
  show(SCENES.hero, { slow: 2 });
  await wait(1700);
  if (entering === opening) { entering = null; settle(); }
}
