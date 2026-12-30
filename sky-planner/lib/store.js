// Everything the person writes is kept on this computer (chrome.storage.local),
// one entry per section, so two open planners never overwrite each other's sections.
import { guessCity } from "./cities.js";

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
  focus: () => ({ minutes: 25, endsAt: null, log: {} }),
};
const KEYS = Object.keys(DEFAULTS);

export const state = {};
const listeners = {};

export async function load() {
  const saved = await chrome.storage.local.get(KEYS);
  for (const key of KEYS) state[key] = saved[key] ?? DEFAULTS[key]();
  state.settings = { ...DEFAULTS.settings(), ...saved.settings };
  if (state.padTab === "todos") state.padTab = "tasks"; // to-dos now live under Tasks, as Anytime
  return state;
}

export function on(keys, run) {
  for (const key of keys) (listeners[key] ??= []).push(run);
}
function announce(changed) {
  for (const run of new Set(changed.flatMap((key) => listeners[key] ?? []))) run();
}

export function set(key, value) {
  state[key] = value;
  announce([key]);
  return chrome.storage.local.set({ [key]: value });
}

// Changes made in another tab, the widget, or the background.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  const changed = KEYS.filter((key) => {
    if (!(key in changes)) return false;
    const next = changes[key].newValue ?? DEFAULTS[key]();
    if (JSON.stringify(next) === JSON.stringify(state[key])) return false;
    state[key] = next;
    return true;
  });
  announce(changed);
});

export const newId = () => crypto.randomUUID().slice(0, 8);

// ---- Backup (photos from the computer are left out, they'd make it huge) ----
export function exportAll() {
  const copy = Object.fromEntries(KEYS.map((key) => [key, state[key]]));
  delete copy.weather;
  copy.albums = state.albums.filter((album) => album.type === "google");
  return JSON.stringify({ app: "sky-planner", version: 1, ...copy }, null, 2);
}
export async function importAll(text) {
  const data = JSON.parse(text);
  if (data?.app !== "sky-planner") throw new Error("not a planner backup");
  const next = {};
  for (const key of KEYS) {
    const empty = DEFAULTS[key]();
    const sameShape = typeof data[key] === typeof empty && Array.isArray(data[key]) === Array.isArray(empty);
    if (key in data && key !== "weather" && sameShape) next[key] = data[key];
  }
  if (next.albums) next.albums = [...state.albums.filter((album) => album.type === "local"), ...next.albums];
  await chrome.storage.local.set(next);
}
