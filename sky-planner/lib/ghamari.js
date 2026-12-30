// The Ghamari (lunar Hijri) calendar. Days are counted from 1 January 1970.
// In Iran the months follow the official calendar of the University of Tehran. Before and after the years listed here a month
// begins on the day after the evening when its new crescent can be seen from Tehran, which gives the same day in 194 of the
// last 200 months. Everywhere else the months are those of Umm al-Qura, which Chrome knows by itself.
import { sunTimes, moonState } from "./sun.js";

const DAY = 86400000;
const TEHRAN = [35.7, 51.4];
const index = (y, m) => y * 12 + m - 1;
// One row a year, one mark a month: 1 for 30 days, 0 for 29. The last row ends where the official calendar for 1406 ends.
const OFFICIAL = {
  from: index(1430, 1), start: 14242, // 29 December 2008
  months: `110010100110 110101010010 110111010010 010111010101 001011011010 010101011101 010010101011 011010010011 011101001001 011110100100
    101110110010 010110110101 001010110110 011001011010 110100101010 111010010100 111011010001 011011101000 101011101010 100101101`.replace(/\s/g, ""),
};
const listed = [OFFICIAL.start];
for (const mark of OFFICIAL.months) listed.push(listed.at(-1) + 29 + Number(mark));

const MONTH = 29.530588853;
const about = (i) => 14242 + (i - OFFICIAL.from) * MONTH; // right to within a day or two

let iranian = true;
let shift = 0;
let known = new Map();
// iran: which of the two calendars. days: what the person adds or takes away, because the crescent was seen on another evening.
export function setGhamari(iran, days = 0) {
  if (iran === iranian && days === shift) return;
  iranian = iran;
  shift = days;
  known = new Map();
}

// The first evening after the new moon on which the crescent stands high enough and far enough from the sun.
function seen(i) {
  for (let n = Math.round(about(i)) - 3; ; n++) {
    const { sunset } = sunTimes((n + 0.5 - TEHRAN[1] / 360) * DAY, ...TEHRAN);
    const { phase, height } = moonState(sunset, ...TEHRAN);
    if (phase < 0.5 && phase * 360 + 0.7 * height >= 12.4) return n + 1;
  }
}
let saudi;
function ummAlQura(i) {
  saudi ??= new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { timeZone: "UTC", day: "numeric", month: "numeric" });
  const month = (i % 12) + 1;
  for (let n = Math.round(about(i)) - 4; n < about(i) + 5; n++) {
    const part = Object.fromEntries(saudi.formatToParts(n * DAY).map(({ type, value }) => [type, Number(value)]));
    if (part.day === 1 && part.month === month) return n;
  }
  return Math.round(about(i));
}
// The day on which a month begins.
function begins(i) {
  if (!known.has(i)) known.set(i, (iranian ? listed[i - OFFICIAL.from] ?? seen(i) : ummAlQura(i)) + shift);
  return known.get(i);
}

export function toGhamari(n) {
  let i = Math.floor(OFFICIAL.from + (n - shift - 14242) / MONTH);
  while (begins(i) > n) i--;
  while (begins(i + 1) <= n) i++;
  return { y: Math.floor(i / 12), m: (i % 12) + 1, d: n - begins(i) + 1 };
}
export const fromGhamari = (y, m, d) => begins(index(y, m)) + d - 1;
export const ghamariLength = (y, m) => begins(index(y, m) + 1) - begins(index(y, m));
