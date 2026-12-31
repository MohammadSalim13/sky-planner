// Special days, in English and Persian. `off` marks an official holiday in Iran.
// Dates that follow the moon are set by Iran's official calendar, so they are listed year by year.
import { parseKey, toShamsi, addDays, isShamsiLeap, weekday, calendar } from "./calendar.js";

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
  // seen only with the Ghamari calendar on
  lunarYear: ["First day of the Ghamari year", "آغاز سال هجری قمری"],
  sajjadDeath: ["Martyrdom of Imam Sajjad", "شهادت امام سجاد"],
  unity: ["Unity Week begins", "آغاز هفتهٔ وحدت"],
  askariBorn: ["Birthday of Imam Hasan Askari", "ولادت امام حسن عسکری"],
  masumehDeath: ["Death of Fatima Masumeh", "وفات حضرت معصومه"],
  zaynab: ["Birthday of Zaynab, Nurses' Day", "ولادت حضرت زینب، روز پرستار"],
  ommolbanin: ["Death of Umm al-Banin", "وفات حضرت ام‌البنین"],
  mother: ["Birthday of Fatima, Mother's Day", "ولادت حضرت فاطمه، روز مادر"],
  baqir: ["Birthday of Imam Baqir", "ولادت امام محمد باقر"],
  hadiDeath: ["Martyrdom of Imam Hadi", "شهادت امام علی‌النقی هادی"],
  javad: ["Birthday of Imam Javad", "ولادت امام محمد تقی جواد"],
  zaynabDeath: ["Death of Zaynab", "وفات حضرت زینب"],
  kazimDeath: ["Martyrdom of Imam Kazim", "شهادت امام موسی کاظم"],
  husayn: ["Birthday of Imam Husayn", "ولادت امام حسین"],
  abbas: ["Birthday of Abbas", "ولادت حضرت ابوالفضل العباس"],
  sajjad: ["Birthday of Imam Sajjad", "ولادت امام سجاد"],
  aliAkbar: ["Birthday of Ali Akbar, Youth Day", "ولادت حضرت علی‌اکبر، روز جوان"],
  ramadan: ["Ramadan begins", "آغاز ماه رمضان"],
  khadijah: ["Death of Khadijah", "وفات حضرت خدیجه"],
  hasan: ["Birthday of Imam Hasan", "ولادت امام حسن مجتبی"],
  qadr: ["Night of Qadr", "شب قدر"],
  masumeh: ["Birthday of Fatima Masumeh, Girls' Day", "ولادت حضرت معصومه، روز دختر"],
  rezaBorn: ["Birthday of Imam Reza", "ولادت امام رضا"],
  javadDeath: ["Martyrdom of Imam Javad", "شهادت امام محمد تقی جواد"],
  wedding: ["Marriage of Ali and Fatima", "سالروز ازدواج حضرت علی و حضرت فاطمه"],
  baqirDeath: ["Martyrdom of Imam Baqir", "شهادت امام محمد باقر"],
  arafah: ["Day of Arafah", "روز عرفه"],
  hadi: ["Birthday of Imam Hadi", "ولادت امام علی‌النقی هادی"],
  kazim: ["Birthday of Imam Kazim", "ولادت امام موسی کاظم"],
  mubahala: ["Day of Mubahala", "روز مباهله"],
  mawlid: ["Birthday of the Prophet", "میلاد پیامبر"],
  isra: ["Isra and Mi'raj", "اسراء و معراج"],
  midShaban: ["Mid-Sha'ban", "نیمهٔ شعبان"],
};
const EVERY_YEAR = { "1/1": "nowruz", "1/2": "nowruzHoliday", "1/3": "nowruzHoliday", "1/4": "nowruzHoliday", "1/12": "republic", "1/13": "nature", "3/14": "khomeini", "3/15": "khordad", "11/22": "revolution", "12/29": "oil" };
const BY_YEAR = {
  1405: { "1/25": "sadeq", "3/6": "adha", "3/14": "ghadir", "4/3": "tasua", "4/4": "ashura", "5/13": "arbaeen", "5/21": "prophetDeath", "5/22": "reza", "5/30": "askari", "6/8": "prophet", "8/22": "fatima", "10/2": "ali", "10/16": "mabath", "11/4": "mahdi", "12/9": "aliDeath", "12/19": "fitr", "12/20": "fitrHoliday" },
  1406: { "1/14": "sadeq", "2/27": "adha", "3/4": "ghadir", "3/24": "tasua", "3/25": "ashura", "5/3": "arbaeen", "5/11": "prophetDeath", "5/12": "reza", "5/20": "askari", "5/29": "prophet", "8/11": "fatima", "9/21": "ali", "10/5": "mabath", "10/23": "mahdi", "11/28": "aliDeath", "12/8": "fitr", "12/9": "fitrHoliday" },
};

// Religious days by the lunar calendar, month and day; "last" is the last day of a month of 29 or 30 days.
const LUNAR = {
  iran: {
    "1/1": "lunarYear", "1/9": "tasua", "1/10": "ashura", "1/12": "sajjadDeath", "2/20": "arbaeen", "2/28": "prophetDeath", "2/last": "reza", "3/8": "askari", "3/12": "unity", "3/17": "prophet", "4/8": "askariBorn", "4/10": "masumehDeath",
    "5/5": "zaynab", "6/3": "fatima", "6/13": "ommolbanin", "6/20": "mother", "7/1": "baqir", "7/3": "hadiDeath", "7/10": "javad", "7/13": "ali", "7/15": "zaynabDeath", "7/25": "kazimDeath", "7/27": "mabath",
    "8/3": "husayn", "8/4": "abbas", "8/5": "sajjad", "8/11": "aliAkbar", "8/15": "mahdi", "9/1": "ramadan", "9/10": "khadijah", "9/15": "hasan", "9/18": "qadr", "9/20": "qadr", "9/21": "aliDeath", "9/22": "qadr", "10/1": "fitr", "10/2": "fitrHoliday", "10/25": "sadeq",
    "11/1": "masumeh", "11/11": "rezaBorn", "11/last": "javadDeath", "12/1": "wedding", "12/7": "baqirDeath", "12/9": "arafah", "12/10": "adha", "12/15": "hadi", "12/18": "ghadir", "12/20": "kazim", "12/24": "mubahala",
  },
  world: { "1/1": "lunarYear", "1/10": "ashura", "3/12": "mawlid", "7/27": "isra", "8/15": "midShaban", "9/1": "ramadan", "9/26": "qadr", "10/1": "fitr", "12/9": "arafah", "12/10": "adha" },
};
const lunarDay = calendar("ghamari");

// What a day is known for, the official holiday first. lunar: "iran" or "world" adds the religious days of the Ghamari calendar.
export function occasions(key, persian = false, lunar = null) {
  const g = parseKey(key);
  const s = toShamsi(g.y, g.m, g.d);
  const day = `${s.m}/${s.d}`;
  const found = [];
  const add = (id, off = false) => { if (id && !found.some((other) => other.id === id)) found.push({ id, name: NAMES[id][persian ? 1 : 0], off }); };
  add(BY_YEAR[s.y]?.[day], true);
  add(EVERY_YEAR[day], true);
  if (lunar) {
    const { y, m, d } = lunarDay.parts(key);
    add(LUNAR[lunar][`${m}/${d}`]);
    if (d === lunarDay.monthLength(y, m)) add(LUNAR[lunar][`${m}/last`]);
  }
  if (day === "9/30") add("yalda");
  if (day === "11/10") add("sadeh");
  if (s.m === 12 && weekday(key) === 2) {
    const last = isShamsiLeap(s.y) ? 30 : 29;
    if (s.d + 1 <= last && s.d + 8 > last) add("suri"); // the eve of the year's last Wednesday
  }
  if (g.m === 1 && g.d === 1) add("newYear");
  return found;
}

// The next official holidays, one line per occasion.
export function comingHolidays(today, count, persian) {
  const found = [];
  for (let i = 1; i < 400 && found.length < count; i++) {
    const key = addDays(today, i);
    const [event] = occasions(key, persian);
    if (event?.off && found.at(-1)?.name !== event.name) found.push({ key, name: event.name });
  }
  return found;
}
