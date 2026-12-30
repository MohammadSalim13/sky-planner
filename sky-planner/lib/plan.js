// Tasks and goals on the board. Every task stands in one of four columns; a goal is measured by its tasks, or by a number you count.
export const STATUSES = ["backlog", "todo", "doing", "done"];
export const TINTS = 6; // the colours a goal can have
// A task from before the board, or one written in a day's list, is something to do.
export const statusOf = (task) => (task.done ? "done" : task.status === "backlog" || task.status === "doing" ? task.status : "todo");
// What to write into a task to put it in a column. It keeps its column while it is done, so it can go back there.
export const moveTo = (status, now = Date.now()) => (status === "done" ? { done: true, doneAt: now } : { done: false, doneAt: undefined, status });

// The next one to do first: by day and time, then the ones without a day, important ones before the rest.
export const byDue = (a, b) => (a.date ?? "9").localeCompare(b.date ?? "9") || (a.time ?? "99").localeCompare(b.time ?? "99") || Boolean(b.star) - Boolean(a.star);
export const finishedAt = (task) => task.doneAt ?? (task.date ? Date.parse(`${task.date}T12:00`) : 0);
export const byFinished = (a, b) => finishedAt(b) - finishedAt(a);

// How far a goal has come: { done, all, share, reached }.
export function progressOf(goal, tasks) {
  const [done, all] = goal.target ? [goal.current, goal.target] : [tasks.filter((task) => task.done).length, tasks.length];
  return { done, all, share: all ? Math.min(1, done / all) : 0, reached: all > 0 && done >= all };
}
