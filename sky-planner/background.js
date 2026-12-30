import { keyOf, instant } from "./lib/calendar.js";
import { t, num, setLanguage } from "./app/words.js";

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
async function notify(id, title, message) {
  const { settings = {} } = await chrome.storage.local.get("settings");
  setLanguage(settings.lang ?? "auto");
  await chrome.notifications.create(id, { type: "basic", iconUrl: "icons/128.png", title: title(), message: message() });
}

const dueAt = (task) => (task.time && !task.done ? instant(task.date, task.time) : Infinity);

async function planNextReminder() {
  const { tasks = [], settings = {} } = await chrome.storage.local.get(["tasks", "settings"]);
  await chrome.alarms.clear("task");
  if (settings.reminders === false) return;
  const next = Math.min(...tasks.map(dueAt).filter((when) => when > Date.now()));
  if (Number.isFinite(next)) await chrome.alarms.create("task", { when: next });
}

async function planFocus() {
  const { focus } = await chrome.storage.local.get("focus");
  await chrome.alarms.clear("focus");
  if (focus?.endsAt) await chrome.alarms.create("focus", { when: Math.max(focus.endsAt, Date.now() + 500) });
}

async function finishFocus() {
  const { focus } = await chrome.storage.local.get("focus");
  if (!focus?.endsAt || focus.endsAt > Date.now() + 1000) return;
  const day = keyOf(new Date(focus.endsAt));
  await chrome.storage.local.set({
    focus: { ...focus, endsAt: null, log: { ...focus.log, [day]: (focus.log[day] ?? 0) + 1 } },
  });
  await notify("focus", () => t("focusDone"), () => t("focusDoneText", { n: focus.minutes }));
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
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.tasks || changes.settings) planNextReminder();
  if (changes.focus) planFocus();
});
const plan = () => Promise.all([planNextReminder(), planFocus()]);
chrome.runtime.onStartup.addListener(plan);
chrome.runtime.onInstalled.addListener(plan);
chrome.notifications.onClicked.addListener((id) => {
  chrome.notifications.clear(id);
  chrome.tabs.create({ url: "planner.html?page" });
});
