// The focus timer: sessions with a short break after each and a long one after a few.
// Nothing here touches the page or the storage, so the planner and the background work it out the same way.
import { keyOf } from "./calendar.js";

const MINUTE = 60000;
export const PHASES = ["work", "rest", "long"];
const LENGTHS = { work: "minutes", rest: "rest", long: "longRest" }; // where the length of each phase is kept, in minutes

// round: sessions finished since the last long break. endsAt: when the running phase is over. left: what a paused phase still has.
// since: when the running stretch began, for the time record. on: the task it is for. log: finished sessions of each day.
// last: the phase that was over last, and when.
export const newFocus = () => ({ minutes: 25, rest: 5, longRest: 15, rounds: 4, autoRest: true, autoWork: false, sound: true, phase: "work", round: 0, endsAt: null, left: null, since: null, on: null, last: null, log: {} });

export const minutesOf = (focus, phase = focus.phase) => focus[LENGTHS[phase]];
export const lengthOf = (focus, phase) => minutesOf(focus, phase) * MINUTE;
export const isPaused = (focus) => !focus.endsAt && focus.left !== null;
export const timeLeft = (focus, now = Date.now()) => (focus.endsAt ? Math.max(0, focus.endsAt - now) : focus.left ?? lengthOf(focus));
// How much of the phase is behind you, 0 to 1. Its length may have been changed since it began.
export const partGone = (focus, now) => Math.min(1, Math.max(0, 1 - timeLeft(focus, now) / lengthOf(focus)));

export const begin = (focus, now = Date.now()) => ({ ...focus, endsAt: now + timeLeft(focus, now), left: null, since: now });
export const pause = (focus, now = Date.now()) => ({ ...focus, endsAt: null, left: timeLeft(focus, now), since: null });
export const reset = (focus) => ({ ...focus, endsAt: null, left: null, since: null });
export const goTo = (focus, phase) => ({ ...reset(focus), phase });
// Another task takes over, and its own stretch begins now. What was done before any task was chosen belongs to the first one.
export const workOn = (focus, id, now = Date.now()) => ({ ...focus, on: id, since: focus.on && focus.endsAt ? now : focus.since });

// What comes after this phase. A session that was skipped is not counted.
function after(focus, finished) {
  if (focus.phase !== "work") return { phase: "work", round: focus.phase === "long" ? 0 : focus.round };
  const round = focus.round + (finished ? 1 : 0);
  return { phase: round >= focus.rounds ? "long" : "rest", round };
}
export const skip = (focus) => ({ ...reset(focus), ...after(focus, false) });

// The time is up. Returns the timer as it goes on, or null if there is nothing to finish yet.
// It counts from the moment the phase was over, so it doesn't matter who notices it first, or a little late.
export function finish(focus, now = Date.now()) {
  const { endsAt, phase, log } = focus;
  if (!endsAt || endsAt > now + 1000) return null;
  const worked = phase === "work";
  const next = { ...reset(focus), ...after(focus, true), last: { phase, at: endsAt } };
  if (worked) { const day = keyOf(new Date(endsAt)); next.log = { ...log, [day]: (log[day] ?? 0) + 1 }; }
  // After a sleep of the computer nothing starts by itself.
  if ((worked ? focus.autoRest : focus.autoWork) && now - endsAt < 2 * MINUTE) Object.assign(next, { since: endsAt, endsAt: endsAt + lengthOf(focus, next.phase) });
  return next;
}

// The stretch of work that ends now, for the time record. Its id comes from its start, so it is never written twice.
export function stretch(focus, now = Date.now()) {
  if (focus.phase !== "work" || !focus.since || !focus.endsAt) return null;
  return { id: `f${focus.since.toString(36)}`, task: focus.on, from: focus.since, to: Math.min(now, focus.endsAt), focus: true };
}
