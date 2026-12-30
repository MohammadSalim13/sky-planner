// A made-up day for the live planner on the introduction page. Everything is counted from the visitor's own today.
import { addDays, keyOf, weekday } from "../sky-planner/lib/calendar.js";

const MINUTE = 60000;
const HOUR = 60 * MINUTE;

const WORDS = {
  en: {
    tasks: ["Invoice for Nasrin", "Call the print shop", "Spring catalogue", "Walk with Dara", "Dinner at Maman’s", "Pack for the train"],
    tomorrow: "Dentist",
    todos: ["Renew the car insurance", "Book train tickets to Isfahan", "Water the lemon tree"],
    notes: ["Gifts for Sara\nA good umbrella, the blue notebook, pistachio gaz", "At the printer\nMatte paper, 300 copies, ready before Nowruz"],
    goals: ["Read 24 books", "Save for a bicycle", "Walk 500 km"],
    habits: ["Walk 30 minutes", "Learn 10 words", "No phone in bed"],
    trip: "Trip to Shiraz", album: "Mountains",
  },
  fa: {
    tasks: ["فاکتور نسرین", "تماس با چاپخانه", "کاتالوگ بهار", "پیاده‌روی با دارا", "شام خانهٔ مامان", "بستن چمدان"],
    tomorrow: "دندان‌پزشک",
    todos: ["تمدید بیمهٔ ماشین", "خرید بلیت قطار اصفهان", "آب دادن به درخت لیمو"],
    notes: ["هدیه برای سارا\nیک چتر خوب، دفتر آبی، گز پسته‌ای", "کار چاپخانه\nکاغذ مات، ۳۰۰ نسخه، آماده پیش از نوروز"],
    goals: ["خواندن ۲۴ کتاب", "پس‌انداز برای دوچرخه", "۵۰۰ کیلومتر پیاده‌روی"],
    habits: ["۳۰ دقیقه پیاده‌روی", "یاد گرفتن ۱۰ واژه", "بدون گوشی در تخت"],
    trip: "سفر به شیراز", album: "کوه‌ها",
  },
};

const clock = (ms) => new Date(ms).toTimeString().slice(0, 5);

// Four tasks while the sun is up and two after it has set, so the line has something on it in every season and city.
function timesFor({ sunrise, sunset }) {
  const day = sunset - sunrise;
  const tidy = (ms) => Math.round(ms / (5 * MINUTE)) * 5 * MINUTE;
  const last = new Date(sunset).setHours(23, 40, 0, 0);
  return [sunrise + day * 0.18, sunrise + day * 0.44, sunrise + day * 0.69, sunset - 40 * MINUTE, Math.min(sunset + 130 * MINUTE, last - 100 * MINUTE), Math.min(sunset + 345 * MINUTE, last)].map((ms) => clock(tidy(ms)));
}

// A clear winter day and the week around it, so opening the page asks no weather service.
// now: the moment the weather is for, which on the introduction page is the hour the sun has been moved to. at: when it was "loaded".
export function weather({ city, sun, now, at = now }) {
  const start = new Date(now).setMinutes(0, 0, 0);
  const today = keyOf(new Date(now));
  const hourOf = (ms) => new Date(ms).getHours() + new Date(ms).getMinutes() / 60;
  const warmth = (ms) => 5 + 5 * Math.cos(((hourOf(ms) - 15) / 24) * 2 * Math.PI);
  const light = (ms) => hourOf(ms) >= hourOf(sun.sunrise) && hourOf(ms) < hourOf(sun.sunset);
  return {
    place: `${city.lat.toFixed(2)},${city.lng.toFixed(2)}`, at, air: 64,
    now: { temp: warmth(now), feels: warmth(now) - 2, humidity: 41, wind: 9, code: 1, day: light(now) },
    hours: Array.from({ length: 48 }, (_, i) => {
      const then = start + i * HOUR;
      return { at: then, temp: warmth(then), code: [0, 0, 1, 2][Math.floor(i / 5) % 4], day: light(then), chance: 5, amount: 0 };
    }),
    days: [[10, 1, 1], [11, 2, 2], [9, 3, 61], [7, 0, 3], [8, -1, 0], [10, 0, 1]].map(([high, low, code], i) => ({ key: addDays(today, i), high, low, code })),
  };
}

// sun: { sunrise, sunset } of this day, in milliseconds. photos: names of stored pictures.
export function sample({ now, city, sun, lang = "en", settings = {}, photos = [] }) {
  const words = WORDS[lang];
  const today = keyOf(new Date(now));
  const times = timesFor(sun);
  const run = (days, gaps = []) => Object.fromEntries([...Array(days).keys()].filter((i) => !gaps.includes(i)).map((i) => [addDays(today, -i), true]));
  const saturday = addDays(today, -((weekday(today) + 1) % 7));
  return {
    settings: { calendar: lang === "fa" ? "shamsi" : "gregorian", script: "fa", clock24: true, city, lang, newtab: true, motion: true, reminders: false, scene: "lake", theme: "dark", glass: 0.5, slideEvery: 30, ...settings },
    tasks: [
      ...words.tasks.map((text, i) => ({ id: `task${i}`, text, date: today, time: times[i], star: i === 2, done: times[i] < clock(now) })),
      { id: "next", text: words.tomorrow, date: addDays(today, 1), time: "10:00", star: false, done: false },
      ...[3, 5, 6, 9, 12].map((n) => ({ id: `later${n}`, text: words.todos[n % 3], date: addDays(today, n), time: n % 2 ? "12:00" : null, star: n === 9, done: false })),
    ],
    todos: words.todos.map((text, i) => ({ id: `todo${i}`, text, done: i === 2 })),
    notes: words.notes.map((text, i) => ({ id: `note${i}`, text, at: now - (i * 26 + 1) * HOUR })),
    goals: [
      { id: "goal0", name: words.goals[0], target: 24, current: 17, by: addDays(today, 80) },
      { id: "goal1", name: words.goals[1], target: 120000000, current: 78000000, by: addDays(today, 140) },
      { id: "goal2", name: words.goals[2], target: 500, current: 312, by: null },
    ],
    habits: [
      { id: "habit0", name: words.habits[0], days: run(12) },
      { id: "habit1", name: words.habits[1], days: run(15, [4, 9]) },
      { id: "habit2", name: words.habits[2], days: run(9, [0, 3, 6]) },
    ],
    countdowns: [{ id: "trip", name: words.trip, date: addDays(saturday, 21) }],
    focus: { minutes: 25, endsAt: null, log: { [today]: 2, [addDays(today, -1)]: 4, [addDays(today, -2)]: 3 } },
    links: [["Gmail", "https://mail.google.com"], ["Calendar", "https://calendar.google.com"], ["GitHub", "https://github.com"], ["YouTube", "https://www.youtube.com"], ["Spotify", "https://open.spotify.com"], ["Maps", "https://www.google.com/maps"], ["Wikipedia", "https://www.wikipedia.org"], ["Translate", "https://translate.google.com"]]
      .map(([name, url], i) => ({ id: `link${i}`, name, url })),
    albums: photos.length ? [{ id: "album", type: "local", name: words.album, shown: true, items: photos }] : [],
    weather: weather({ city, sun, now }),
    hideDone: true, padTab: "tasks", photosHidden: false,
  };
}
