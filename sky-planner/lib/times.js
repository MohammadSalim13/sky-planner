// The time record: what you worked on, from when to when.
// times: { on: { task, text, from } or null, log: [{ id, task, text, goal, from, to, focus }] }. `on` is the recording that runs now.
// Each entry keeps the words and the goal of its task, so it still says what it was after the task is deleted.

export const newTimes = () => ({ on: null, log: [] });
export const LEAST = 10000; // anything shorter was pressed by mistake

// How much of an entry, or of a whole list, falls between two moments.
export const spent = (entry, from = -Infinity, to = Infinity) => Math.max(0, Math.min(entry.to, to) - Math.max(entry.from, from));
export const total = (log, from, to) => log.reduce((sum, entry) => sum + spent(entry, from, to), 0);

export function keep(times, entry) {
  if (!entry || entry.to - entry.from < LEAST || times.log.some((old) => old.id === entry.id)) return times;
  return { ...times, log: [...times.log, entry].sort((a, b) => a.from - b.from) };
}
export const start = (times, { id, text, goal = null }, now = Date.now()) => ({ ...stop(times, now), on: { task: id, text, goal, from: now } });
export const stop = (times, now = Date.now()) => (times.on ? keep({ ...times, on: null }, { id: `r${times.on.from.toString(36)}`, ...times.on, to: now }) : times);

// Another task, or other hours. The record stays in the order things happened.
export const amend = (times, id, by) => ({ ...times, log: times.log.map((entry) => (entry.id === id ? { ...entry, ...by } : entry)).sort((a, b) => a.from - b.from) });
export const forget = (times, id) => ({ ...times, log: times.log.filter((entry) => entry.id !== id) });
// Moves the start or the end of an entry to a moment. A start after the end takes the end along. Null: that has not happened yet.
export function retime({ from, to }, end, at, now = Date.now()) {
  const next = end === "from" ? { from: at, to: at >= to ? at + (to - from) : to } : { from, to: at > from ? at : at + 86400000 };
  return next.to > now + 60000 ? null : next;
}

// The words and the goal a stretch of focus is written down with.
export const signed = (entry, task) => entry && { ...entry, text: task?.text ?? "", goal: task?.goal ?? null };

// "4:07", or "1:02:09" after an hour.
export function stopwatch(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const two = (n) => String(n).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  return hours ? `${hours}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}` : `${Math.floor(seconds / 60)}:${two(seconds % 60)}`;
}
