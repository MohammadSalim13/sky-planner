// Shamsi (Solar Hijri), Gregorian and Ghamari (lunar Hijri) calendars.
// Days are passed around as Gregorian keys, "2026-12-29", in the person's own time zone.
import { toGhamari, fromGhamari, ghamariLength } from "./ghamari.js";

const div = (a, b) => Math.trunc(a / b);
const mod = (a, b) => a - Math.trunc(a / b) * b;

// Years where the Shamsi leap-year cycle changes length (Borkowski's method).
const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

function shamsiYear(jy) {
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jump = 0;
  for (let i = 1; i < BREAKS.length; i++) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG; // the day in March when the year begins
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap: leap === 0, gy, march };
}

const DAY = 86400000;
const serial = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
const fromSerial = (n) => {
  const date = new Date(n * DAY);
  return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
};
const shamsiStart = (jy) => {
  const { gy, march } = shamsiYear(jy);
  return serial(gy, 3, march);
};

export function toShamsi(y, m, d) {
  const n = serial(y, m, d);
  let jy = y - 621;
  if (n < shamsiStart(jy)) jy -= 1;
  const k = n - shamsiStart(jy);
  return k < 186
    ? { y: jy, m: 1 + div(k, 31), d: 1 + mod(k, 31) }
    : { y: jy, m: 7 + div(k - 186, 30), d: 1 + mod(k - 186, 30) };
}

export function toGregorian(jy, jm, jd) {
  const before = jm <= 7 ? (jm - 1) * 31 : 186 + (jm - 7) * 30;
  return fromSerial(shamsiStart(jy) + before + jd - 1);
}

export const isShamsiLeap = (jy) => shamsiYear(jy).leap;

// ---- Keys ----
const pad = (n) => String(n).padStart(2, "0");
export const makeKey = ({ y, m, d }) => `${y}-${pad(m)}-${pad(d)}`;
export const parseKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return { y, m, d };
};
export const keyOf = (date) => makeKey({ y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() });
export const addDays = (key, n) => {
  const { y, m, d } = parseKey(key);
  return makeKey(fromSerial(serial(y, m, d) + n));
};
export const daysBetween = (from, to) => {
  const a = parseKey(from);
  const b = parseKey(to);
  return serial(b.y, b.m, b.d) - serial(a.y, a.m, a.d);
};
export const weekday = (key) => {
  const { y, m, d } = parseKey(key);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
};
export const instant = (key, time) => {
  const { y, m, d } = parseKey(key);
  const [h, min] = time.split(":").map(Number);
  return new Date(y, m - 1, d, h, min).getTime();
};

// ---- Names ----
const MONTHS = {
  shamsi: {
    fa: ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"],
    latin: ["Farvardin", "Ordibehesht", "Khordad", "Tir", "Mordad", "Shahrivar", "Mehr", "Aban", "Azar", "Dey", "Bahman", "Esfand"],
  },
  gregorian: {
    fa: ["ژانویه", "فوریه", "مارس", "آوریل", "مه", "ژوئن", "ژوئیه", "اوت", "سپتامبر", "اکتبر", "نوامبر", "دسامبر"],
    latin: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  },
  ghamari: {
    fa: ["محرم", "صفر", "ربیع‌الاول", "ربیع‌الثانی", "جمادی‌الاول", "جمادی‌الثانی", "رجب", "شعبان", "رمضان", "شوال", "ذی‌القعده", "ذی‌الحجه"],
    latin: ["Muharram", "Safar", "Rabi I", "Rabi II", "Jumada I", "Jumada II", "Rajab", "Sha’ban", "Ramadan", "Shawwal", "Dhu al-Qa’dah", "Dhu al-Hijjah"],
  },
};
const DAYS = {
  fa: ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"],
  latin: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};
const LETTERS = {
  fa: ["ی", "د", "س", "چ", "پ", "ج", "ش"],
  latin: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"],
};

export const toPersianDigits = (value) => String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
export const toLatinDigits = (value) =>
  String(value).replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));

// The three calendars: from a count of days since 1970 to year, month and day, and back.
const KINDS = {
  shamsi: { from: (n) => { const g = fromSerial(n); return toShamsi(g.y, g.m, g.d); }, to: (y, m, d) => { const g = toGregorian(y, m, d); return serial(g.y, g.m, g.d); }, length: (y, m) => (m <= 6 ? 31 : m <= 11 ? 30 : isShamsiLeap(y) ? 30 : 29) },
  gregorian: { from: fromSerial, to: serial, length: (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate() },
  ghamari: { from: toGhamari, to: fromGhamari, length: ghamariLength },
};
// One calendar, as the interface sees it. `persian` means Persian names and digits, right to left.
export function calendar(kind, persian = kind === "shamsi") {
  const { from, to, length } = KINDS[kind];
  const eastern = kind !== "gregorian" || persian; // the week begins on Saturday and rests on Friday
  const digits = persian ? toPersianDigits : String;
  const months = MONTHS[kind][persian ? "fa" : "latin"];
  const names = DAYS[persian ? "fa" : "latin"];
  const parts = (key) => { const { y, m, d } = parseKey(key); return from(serial(y, m, d)); };
  const key = (y, m, d) => makeKey(fromSerial(to(y, m, d)));
  return {
    kind,
    persian,
    dir: persian ? "rtl" : "ltr",
    lang: persian ? "fa" : "en",
    digits,
    weekStart: eastern ? 6 : 1,
    restDay: eastern ? 5 : 0,
    parts,
    key,
    monthLength: length,
    shift: (y, m, by) => {
      const n = y * 12 + (m - 1) + by;
      return { y: Math.floor(n / 12), m: ((n % 12) + 12) % 12 + 1 };
    },
    letter: (day) => LETTERS[persian ? "fa" : "latin"][day],
    monthTitle: (y, m) => `${months[m - 1]} ${digits(y)}`,
    monthName: (m) => months[m - 1],
    short(k) {
      const p = parts(k);
      return `${digits(p.d)} ${months[p.m - 1]}`;
    },
    // Adds the year when it isn't the year of `near`.
    dated(k, near) {
      const p = parts(k);
      return p.y === parts(near).y ? this.short(k) : `${this.short(k)} ${digits(p.y)}`;
    },
    weekdayName: (k) => names[weekday(k)],
    brief: (k) => (persian ? names[weekday(k)] : names[weekday(k)].slice(0, 3)),
    named(k) {
      return `${names[weekday(k)]}${persian ? "" : ","} ${this.short(k)}`;
    },
    long(k) {
      const p = parts(k);
      const name = names[weekday(k)];
      return persian
        ? `${name} ${digits(p.d)} ${months[p.m - 1]} ${digits(p.y)}`
        : `${name}, ${digits(p.d)} ${months[p.m - 1]} ${digits(p.y)}`;
    },
  };
}

export function nextNowruz(todayKey) {
  const g = parseKey(todayKey);
  const s = toShamsi(g.y, g.m, g.d);
  return { year: s.y + 1, key: makeKey(toGregorian(s.y + 1, 1, 1)) };
}
