// Everything the person writes is kept on this computer (chrome.storage.local),
// one entry per section, so two open planners never overwrite each other's sections.
import { guessCity } from "./cities.js";
import { newFocus } from "./pomodoro.js";
import { newTimes } from "./times.js";
import { TINTS } from "./plan.js";

const DEFAULTS = {
  settings: () => ({
    calendar: "shamsi",
    script: "fa",
    clock24: true,
    city: guessCity(),
    newtab: true,
    motion: true,
    fahrenheit: false,
    reminders: true,
    slideEvery: 30,
    lang: "auto",
    scene: "lake",
    theme: "dark",
    glass: 0.5,
    dayLine: true,
    outdoors: true, // the background shows the weather outside
    smog: true, // and the city its dirty air
    ghamari: false, // the lunar calendar and the azan times: nothing of them is seen until they are asked for
    azan: "auto",
    lunarShift: 0,
    azanAlert: false,
  }),
  tasks: () => [],
  goals: () => [],
  habits: () => [],
  countdowns: () => [],
  notes: () => [],
  todos: () => [],
  padTab: () => "tasks",
  hideDone: () => true,
  links: () => [],
  albums: () => [],
  photosHidden: () => false,
  weather: () => null,
  focus: newFocus,
  times: newTimes,
};
const KEYS = Object.keys(DEFAULTS);
// What was saved by an earlier version, or loaded from its backup, knows nothing of the newer settings.
const GROWN = ["settings", "focus", "times"];
function whole(key, value) {
  if (GROWN.includes(key)) return { ...DEFAULTS[key](), ...value };
  if (key === "goals") return (value ?? []).map((goal, i) => (goal.tint === undefined ? { ...goal, tint: i % TINTS } : goal));
  return value ?? DEFAULTS[key]();
}

export const state = {};
const listeners = {};

export async function load() {
  const saved = await chrome.storage.local.get(KEYS);
  for (const key of KEYS) state[key] = whole(key, saved[key]);
  if (state.padTab === "todos") state.padTab = "tasks"; // to-dos now live under Tasks, as Anytime
  return state;
}

export function on(keys, run) {
  for (const key of keys) (listeners[key] ??= []).push(run);
}
function announce(changed) {
  for (const run of new Set(changed.flatMap((key) => listeners[key] ?? []))) run();
}

const written = {}; // what this page has saved and not yet heard back
export function set(key, value) {
  state[key] = value;
  written[key] = [...(written[key] ?? []).slice(-20), value];
  announce([key]);
  return chrome.storage.local.set({ [key]: value });
}
// Chrome gives saved objects back with their keys in another order, so they are compared by what is in them.
function same(a, b) {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => same(a[key], b[key]));
}

// Changes made in another tab, the widget, or the background. Our own come back here too, and are left alone.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  const changed = KEYS.filter((key) => {
    if (!(key in changes)) return false;
    const next = whole(key, changes[key].newValue);
    const own = (written[key] ?? []).findIndex((value) => same(value, next));
    if (own >= 0) { written[key].splice(0, own + 1); return false; }
    if (same(next, state[key])) return false;
    state[key] = next;
    return true;
  });
  announce(changed);
});

export const newId = () => crypto.randomUUID().slice(0, 8);

// ---- Everything at once, for a backup (see backup.js) and to take one back ----
// The photos themselves are not in it, only which albums they are in. The weather is asked anew.
export function snapshot() {
  const { weather, ...rest } = Object.fromEntries(KEYS.map((key) => [key, state[key]]));
  return { app: "sky-planner", version: 2, ...rest };
}
// allAlbums: the albums of this computer are replaced too. Without it they stay, for a backup that has no photos.
export async function restore(data, allAlbums) {
  const next = {};
  for (const key of KEYS) {
    const empty = DEFAULTS[key]();
    const sameShape = typeof data[key] === typeof empty && Array.isArray(data[key]) === Array.isArray(empty);
    if (key in data && key !== "weather" && sameShape) next[key] = data[key];
  }
  if (next.albums) {
    const here = state.albums.filter((album) => album.type === "local");
    if (!allAlbums) next.albums = [...here, ...next.albums.filter((album) => album.type !== "local")];
    // Photos that are in no album any more are erased later, when this can no longer be taken back.
    const kept = new Set(next.albums.flatMap((album) => album.items));
    const gone = here.flatMap((album) => album.items).filter((id) => !kept.has(id));
    const { photoTrash = [] } = await chrome.storage.local.get("photoTrash");
    if (gone.length) next.photoTrash = [...photoTrash, ...gone];
  }
  await chrome.storage.local.set(next);
}
