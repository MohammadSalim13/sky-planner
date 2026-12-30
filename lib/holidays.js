// Special days, in English and Persian. `off` marks an official holiday in Iran.
// Dates that follow the moon are set by Iran's official calendar, so they are listed year by year.
import { parseKey, toShamsi, toGregorian, makeKey, addDays, isShamsiLeap, weekday } from "./calendar.js";

const NAMES = {
  nowruz: ["Nowruz", "نوروز"],
  nowruzHoliday: ["Nowruz holiday", "تعطیلات نوروز"],
  republic: ["Islamic Republic Day", "روز جمهوری اسلامی"],
  nature: ["Nature Day (Sizdah Bedar)", "روز طبیعت، سیزده‌به‌در"],
  khomeini: ["Anniversary of Khomeini's death", "رحلت امام خمینی"],
  khordad: ["15 Khordad uprising", "قیام ۱۵ خرداد"],
  revolution: ["Revolution Day", "پیروزی انقلاب اسلامی"],
  oil: ["Oil Nationalisation Day", "روز ملی شدن صنعت نفت"],
  fitr: ["Eid al-Fitr", "عید سعید فطر"],
  fitrHoliday: ["Eid al-Fitr holiday", "تعطیل به مناسبت عید فطر"],
  sadeq: ["Martyrdom of Imam Sadeq", "شهادت امام جعفر صادق"],
  adha: ["Eid al-Adha", "عید سعید قربان"],
  ghadir: ["Eid al-Ghadir", "عید سعید غدیر خم"],
  tasua: ["Tasua", "تاسوعای حسینی"],
  ashura: ["Ashura", "عاشورای حسینی"],
  arbaeen: ["Arbaeen", "اربعین حسینی"],
  prophetDeath: ["Death of the Prophet, martyrdom of Imam Hasan", "رحلت پیامبر و شهادت امام حسن مجتبی"],
  reza: ["Martyrdom of Imam Reza", "شهادت امام رضا"],
  askari: ["Martyrdom of Imam Hasan Askari", "شهادت امام حسن عسکری"],
  prophet: ["Birthday of the Prophet and Imam Sadeq", "میلاد پیامبر و امام جعفر صادق"],
  fatima: ["Martyrdom of Fatima", "شهادت حضرت فاطمه"],
  ali: ["Birthday of Imam Ali, Father's Day", "ولادت امام علی، روز پدر"],
  mabath: ["Mab'ath", "مبعث پیامبر"],
  mahdi: ["Birthday of Imam Mahdi", "ولادت امام زمان، نیمهٔ شعبان"],
  aliDeath: ["Martyrdom of Imam Ali", "شهادت امام علی"],
  yalda: ["Yalda Night", "شب یلدا"],
  sadeh: ["Sadeh", "جشن سده"],
  suri: ["Chaharshanbe Suri", "چهارشنبه‌سوری"],
  newYear: ["New Year's Day", "آغاز سال نو میلادی"],
};
const EVERY_YEAR = { "1/1": "nowruz", "1/2": "nowruzHoliday", "1/3": "nowruzHoliday", "1/4": "nowruzHoliday", "1/12": "republic", "1/13": "nature", "3/14": "khomeini", "3/15": "khordad", "11/22": "revolution", "12/29": "oil" };
const BY_YEAR = {
  1405: { "1/25": "sadeq", "3/6": "adha", "3/14": "ghadir", "4/3": "tasua", "4/4": "ashura", "5/13": "arbaeen", "5/21": "prophetDeath", "5/22": "reza", "5/30": "askari", "6/8": "prophet", "8/22": "fatima", "10/2": "ali", "10/16": "mabath", "11/4": "mahdi", "12/9": "aliDeath", "12/19": "fitr", "12/20": "fitrHoliday" },
  1406: { "1/14": "sadeq", "2/27": "adha", "3/4": "ghadir", "3/25": "tasua", "3/26": "ashura", "5/3": "arbaeen", "5/11": "prophetDeath", "5/12": "reza", "5/20": "askari", "5/29": "prophet", "8/11": "fatima", "9/21": "ali", "10/5": "mabath", "10/23": "mahdi", "11/28": "aliDeath", "12/8": "fitr", "12/9": "fitrHoliday" },
};

export function occasion(key, persian = false) {
  const g = parseKey(key);
  const s = toShamsi(g.y, g.m, g.d);
  const day = `${s.m}/${s.d}`;
  const say = (id, off) => ({ name: NAMES[id][persian ? 1 : 0], off });
  const official = BY_YEAR[s.y]?.[day] ?? EVERY_YEAR[day];
  if (official) return say(official, true);
  if (day === "9/30") return say("yalda", false);
  if (day === "11/10") return say("sadeh", false);
  if (s.m === 12 && weekday(key) === 2) {
    const last = isShamsiLeap(s.y) ? 30 : 29;
    if (s.d + 1 <= last && s.d + 8 > last) return say("suri", false); // the eve of the year's last Wednesday
  }
  if (g.m === 1 && g.d === 1) return say("newYear", false);
  return null;
}

// The next official holidays, one line per occasion.
export function comingHolidays(today, count, persian) {
  const found = [];
  for (let i = 1; i < 400 && found.length < count; i++) {
    const key = addDays(today, i);
    const event = occasion(key, persian);
    if (event?.off && found.at(-1)?.name !== event.name) found.push({ key, name: event.name });
  }
  return found;
}
export const hasLunarDates = (key) => { const g = parseKey(key); return Boolean(BY_YEAR[toShamsi(g.y, g.m, g.d).y]); };
export const firstOfYear = (year) => makeKey(toGregorian(year, 1, 1));
