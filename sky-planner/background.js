import { instant } from "./lib/calendar.js";
import { newFocus, begin, finish, stretch, minutesOf } from "./lib/pomodoro.js";
import { newTimes, keep, signed } from "./lib/times.js";
import { ghamariFor, nextAzan } from "./lib/azan.js";
import { t, num, setLanguage, words_, cityName } from "./app/words.js";

// ---- Open or close the floating planner ----
chrome.action.onClicked.addListener(async (tab) => {
  // The planner is already filling this tab.
  if (tab.url?.startsWith("chrome://newtab") || tab.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`)) return;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["widget.js"] });
  } catch {
    // Chrome doesn't let extensions draw on its own pages (settings, Web Store),
    // so there the planner opens as a small separate window.
    await toggleWindow();
  }
});

async function toggleWindow() {
  const url = `chrome-extension://${chrome.runtime.id}/planner.html?window`;
  const contexts = await chrome.runtime.getContexts({ contextTypes: ["TAB"] });
  const open = contexts.find((context) => context.documentUrl === url);
  if (open) await chrome.windows.remove(open.windowId);
  else await chrome.windows.create({ url, type: "popup", width: 400, height: 720 });
}

// ---- Reminders and the focus timer (these work with the planner closed) ----
async function notify(id, title, message, button) {
  const { settings = {} } = await chrome.storage.local.get("settings");
  setLanguage(settings.lang ?? "auto");
  await chrome.notifications.create(id, { type: "basic", iconUrl: "icons/128.png", title: title(), message: message(), ...(button ? { buttons: [{ title: button() }] } : {}) });
}

const dueAt = (task) => (task.time && !task.done ? instant(task.date, task.time) : Infinity);

async function planNextReminder() {
  const { tasks = [], settings = {} } = await chrome.storage.local.get(["tasks", "settings"]);
  await chrome.alarms.clear("task");
  if (settings.reminders === false) return;
  const next = Math.min(...tasks.map(dueAt).filter((when) => when > Date.now()));
  if (Number.isFinite(next)) await chrome.alarms.create("task", { when: next });
}

// The next azan, only for someone who switched on the Ghamari calendar and asked to be told.
async function planAzan() {
  const { settings = {} } = await chrome.storage.local.get("settings");
  await chrome.alarms.clear("azan");
  const lunar = settings.azanAlert && settings.city ? ghamariFor(settings) : null;
  const next = lunar && nextAzan(Date.now() + 1000, lunar.city, lunar.method);
  if (next) await chrome.alarms.create("azan", { when: next.at });
}
async function sayAzan(at) {
  const { settings = {} } = await chrome.storage.local.get("settings");
  const lunar = settings.azanAlert && settings.city ? ghamariFor(settings) : null;
  const azan = lunar && nextAzan(at - 60000, lunar.city, lunar.method);
  // A computer that was asleep rings late: after ten minutes there is no point any more.
  if (!azan || Date.now() - azan.at > 600000) return;
  const [hour, minute] = [new Date(azan.at).getHours(), String(new Date(azan.at).getMinutes()).padStart(2, "0")];
  const time = () => (settings.clock24 === false ? `${hour % 12 || 12}:${minute} ${t(hour < 12 ? "am" : "pm")}` : `${String(hour).padStart(2, "0")}:${minute}`);
  await notify("azan", () => words_("azanOf")[azan.id], () => t("azanAt", { city: lunar.city.name === "My location" ? t("myArea") : cityName(lunar.city.name), time: time() }));
}

async function planFocus() {
  const { focus } = await chrome.storage.local.get("focus");
  await chrome.alarms.clear("focus");
  if (focus?.endsAt) await chrome.alarms.create("focus", { when: Math.max(focus.endsAt, Date.now() + 500) });
}

async function finishFocus() {
  const saved = await chrome.storage.local.get(["focus", "times", "tasks", "todos"]);
  const focus = { ...newFocus(), ...saved.focus };
  const next = finish(focus);
  if (!next) return; // an open planner was quicker
  const task = [...(saved.tasks ?? []), ...(saved.todos ?? [])].find((entry) => entry.id === focus.on);
  await chrome.storage.local.set({ focus: next, times: keep({ ...newTimes(), ...saved.times }, signed(stretch(focus, focus.endsAt), task)) });
}
// Whoever finished it, here or in an open planner, the words are said once: when the end of a phase is written down.
async function sayFocus({ oldValue, newValue }) {
  const { last } = newValue ?? {};
  if (!last || last.at === oldValue?.last?.at || Date.now() - last.at > 120000) return;
  const focus = { ...newFocus(), ...newValue };
  const goes = Boolean(focus.endsAt);
  if (last.phase !== "work") return notify("focus", () => t("restDone"), () => t(goes ? "workStarted" : "workReady"), goes ? null : () => t("startWork"));
  const words = { n: focus.minutes, rest: minutesOf(focus) };
  await notify("focus", () => t("focusDone"), () => `${t(focus.phase === "long" ? "setDone" : "minutesDone", words)} ${t(goes ? "restStarted" : "takeRest", words)}`, goes ? null : () => t("startRest"));
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "focus") await finishFocus();
  if (alarm.name === "task") {
    const { tasks = [] } = await chrome.storage.local.get("tasks");
    for (const task of tasks) {
      if (Math.abs(dueAt(task) - alarm.scheduledTime) < 1000) await notify(`task:${task.id}`, () => task.text, () => t("dueNow", { time: num(task.time) }));
    }
    await planNextReminder();
  }
  if (alarm.name === "azan") { await sayAzan(alarm.scheduledTime); await planAzan(); }
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.tasks || changes.settings) planNextReminder();
  if (changes.settings) planAzan();
  if (changes.focus) { planFocus(); sayFocus(changes.focus); }
});
const plan = () => Promise.all([planNextReminder(), planFocus(), planAzan()]);
chrome.runtime.onStartup.addListener(plan);
chrome.runtime.onInstalled.addListener(plan);
chrome.notifications.onButtonClicked.addListener(async (id) => {
  chrome.notifications.clear(id);
  const { focus } = await chrome.storage.local.get("focus");
  if (id === "focus" && focus && !focus.endsAt) await chrome.storage.local.set({ focus: begin({ ...newFocus(), ...focus }) });
});
chrome.notifications.onClicked.addListener((id) => {
  chrome.notifications.clear(id);
  chrome.tabs.create({ url: "planner.html?page" });
});
