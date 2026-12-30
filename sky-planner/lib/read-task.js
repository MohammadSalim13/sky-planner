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
  // "ساعت ۵ عصر": the part of the day decides between morning and evening. Without ساعت, "۲ شب" may mean two nights, so it is left alone.
  let midnight = false;
  const inPersian = ([, hour, minute = "00", part]) => {
    let at = Number(hour);
    if (at > 23) return false;
    if (at <= 12) {
      if (part === "شب" && at === 12) { at = 0; midnight = true; }
      else if (part === "صبح") at %= 12;
      else if (part === "ظهر") at = at < 6 ? at + 12 : at;
      else if (part === "شب") at = at < 5 ? at : at + 12;
      else at = (at % 12) + 12;
    }
    time = `${String(at).padStart(2, "0")}:${minute}`;
  };
  take(/\sساعت\s+(\d{1,2})(?::([0-5]\d))?\s+(صبح|بعد[\s\u200c]*از[\s\u200c]*ظهر|ظهر|عصر|غروب|شب)(?=\s)/, inPersian) ||
    take(/\s(\d{1,2}):([0-5]\d)\s+(صبح|بعد[\s\u200c]*از[\s\u200c]*ظهر|ظهر|عصر|غروب|شب)(?=\s)/, inPersian) ||
    take(/\s(\d{1,2})()\s+(صبح|بعد[\s\u200c]*از[\s\u200c]*ظهر|عصر)(?=\s)/, ([all, hour, , part]) => inPersian([all, hour, undefined, part])) ||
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
  if (midnight) date = addDays(date ?? today, 1); // twelve at night belongs to the next day
  take(/\s?!+(?=\s)/, () => { star = true; });
  return { text: raw.replace(/\s+/g, " ").trim(), date, time, star };
}
