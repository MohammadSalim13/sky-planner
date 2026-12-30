// "call Sara tomorrow 17:00 !" becomes a starred task for tomorrow at 17:00. Works in English and Persian.
import { addDays, weekday, toLatinDigits } from "./calendar.js";

const WEEKDAYS = [
  ["sunday", "یکشنبه", "یک‌شنبه"], ["monday", "دوشنبه", "دو‌شنبه"], ["tuesday", "سه‌شنبه", "سه شنبه"], ["wednesday", "چهارشنبه", "چهار‌شنبه"],
  ["thursday", "پنجشنبه", "پنج‌شنبه"], ["friday", "جمعه"], ["saturday", "شنبه"],
];
// Longest names first: شنبه is also the end of the other Persian weekday names.
const DAY_WORDS = WEEKDAYS.flatMap((words, day) => words.map((word) => [word, day])).sort((a, b) => b[0].length - a[0].length);

export function readTask(input, today) {
  let raw = ` ${input} `;
  let text = toLatinDigits(raw); // same length, so what's matched here is cut from both
  let date = null;
  let time = null;
  let star = false;
  const take = (pattern, use) => {
    const match = text.match(pattern);
    if (!match || use(match) === false) return false;
    const cut = (string) => `${string.slice(0, match.index)} ${string.slice(match.index + match[0].length)}`;
    text = cut(text);
    raw = cut(raw);
    return true;
  };
  take(/\s(?:at\s+|ساعت\s+)?(\d{1,2})(?::([0-5]\d))?\s?(am|pm)(?=\s)/i, ([, hour, minute = "00", half]) => {
    if (hour < 1 || hour > 12) return false;
    time = `${String((hour % 12) + (half.toLowerCase() === "pm" ? 12 : 0)).padStart(2, "0")}:${minute}`;
  }) || take(/\s(?:at\s+|ساعت\s+)?([01]?\d|2[0-3]):([0-5]\d)(?=\s)/i, ([, hour, minute]) => {
    time = `${hour.padStart(2, "0")}:${minute}`;
  }) || take(/\sساعت\s+([01]?\d|2[0-3])(?=\s)/, ([, hour]) => {
    time = `${hour.padStart(2, "0")}:00`;
  });
  take(/\s(?:tomorrow|فردا)(?=\s)/i, () => { date = addDays(today, 1); }) ||
    take(/\s(?:today|امروز)(?=\s)/i, () => { date = today; }) ||
    DAY_WORDS.some(([word, day]) => take(new RegExp(`\\s(?:on\\s+)?${word}(?=\\s)`, "i"), () => {
      date = addDays(today, (day - weekday(today) + 7) % 7 || 7);
    }));
  take(/\s?!+(?=\s)/, () => { star = true; });
  return { text: raw.replace(/\s+/g, " ").trim(), date, time, star };
}
