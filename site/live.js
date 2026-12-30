// Runs the real planner from ../sky-planner on an ordinary web page. A web page has none of the extension's Chrome
// calls, so the few the planner makes are answered here. Its data lives in memory: reload, and the made-up day starts fresh.
import { guessCity } from "../sky-planner/lib/cities.js";
import { sunTimes } from "../sky-planner/lib/sun.js";
import { VERSIONS } from "../sky-planner/app/versions.js";
import { sample, weather } from "./sample.js";

const MINUTE = 60000;
const staged = location.hash === "#stage"; // shown inside the introduction page, which then moves the sun
const lang = navigator.language.startsWith("fa") ? "fa" : "en";
const city = guessCity();
const sun = sunTimes(new Date().setHours(12, 0, 0, 0), city.lat, city.lng);

// ---- the introduction page sets the planner's clock, so for everyone its day begins at sunrise ----
const Real = Date;
let shift = 0;
const setClock = (ms) => { shift = ms === null ? 0 : ms - Real.now(); };
if (staged) {
  globalThis.Date = class extends Real {
    constructor(...values) { if (values.length) super(...values); else super(Real.now() + shift); }
    static now() { return Real.now() + shift; }
  };
  setClock(sun.sunrise + 6 * MINUTE);
}

// ---- what Chrome would answer ----
const kept = new Map();
const watching = [];
const names = (keys) => (keys == null ? [...kept.keys()] : [keys].flat());
function change(entries) {
  const changes = {};
  for (const [key, value] of entries) {
    changes[key] = { oldValue: kept.get(key), newValue: structuredClone(value) };
    if (value === undefined) kept.delete(key); else kept.set(key, structuredClone(value));
  }
  setTimeout(() => { for (const run of watching) run(changes, "local"); });
}
const openTab = (url) => window.open(url, "_blank", "noopener");
Object.defineProperty(globalThis, "chrome", { configurable: true, writable: true, value: {
  runtime: { id: "sky-planner", getManifest: () => ({ version: VERSIONS[0].version }) },
  tabs: { create: async ({ url }) => openTab(url.startsWith("planner.html") ? new URL("../try/", document.baseURI) : url) },
  search: { query: async ({ text }) => openTab(`https://www.google.com/search?${new URLSearchParams({ q: text })}`) },
  storage: {
    local: {
      get: async (keys) => Object.fromEntries(names(keys).filter((key) => kept.has(key)).map((key) => [key, structuredClone(kept.get(key))])),
      set: async (items) => change(Object.entries(items)),
      remove: async (keys) => change(names(keys).map((key) => [key, undefined])),
    },
    onChanged: { addListener: (run) => watching.push(run) },
  },
} });

// Chrome gives the extension the icons of sites you have visited. A web page can't have them, so the shortcuts keep their letters.
const source = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
Object.defineProperty(HTMLImageElement.prototype, "src", { ...source, set(url) { if (!String(url).startsWith("chrome-extension:")) source.set.call(this, url); } });
// An address typed in the search box would replace the planner. Here it opens in a tab of its own.
globalThis.navigation?.addEventListener("navigate", (event) => {
  if (!event.cancelable || new URL(event.destination.url).origin === location.origin) return;
  event.preventDefault();
  openTab(event.destination.url);
});

// ---- the made-up day ----
const photos = ["one", "two"];
const day = (options) => sample({ now: Date.now(), city, sun, lang, photos, ...options });
change(Object.entries(day(staged ? { lang: "en" } : {})));
for (const name of photos) kept.set(`photo:${name}`, `../site/pictures/photo-${name}.webp`);

// ---- the planner's own page and code ----
const page = new DOMParser().parseFromString(await (await fetch("planner.html")).text(), "text/html");
document.body.replaceWith(document.adoptNode(page.body));
try {
  localStorage.setItem("sky:places", "3"); // everyone here is new: no word about new backgrounds
  if (staged) localStorage.setItem("sky:gl", "1"); // the planner's own switch for handing over its controls
} catch { /* storage is off: the planner still runs, but nobody can lead it */ }
await import("../sky-planner/app/main.js");
if (staged) {
  try { localStorage.removeItem("sky:gl"); } catch { /* the same */ }
  if (globalThis.skyPlanner) (await import("./stage.js")).lead(globalThis.skyPlanner, { sun, day, setClock, weatherAt: (now) => weather({ city, sun, now, at: Date.now() }) });
}
