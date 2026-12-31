// Every word on screen, in English and Persian.
import { toPersianDigits } from "../lib/calendar.js";

const EN = {
  // places in the planner
  tasks: "Tasks", notes: "Notes", calendar: "Calendar", shortcuts: "Shortcuts", goals: "Goals", habits: "Habits", focus: "Focus",
  countdown: "Countdown", weather: "Weather", settings: "Settings", photos: "Photos", sections: "Sections",
  playDay: "Play the day", stop: "Stop", hideAll: "Hide everything", showAll: "Show the planner", openPage: "Open the full planner",
  close: "Close", cancel: "Cancel", save: "Save", undo: "Undo", more: "More for {name}", edit: "Edit", remove: "Delete",
  deleted: "Deleted {name}", deletedMany: "Deleted {n} finished tasks",

  // time
  today: "Today", tomorrow: "Tomorrow", yesterday: "Yesterday", now: "Now", am: "AM", pm: "PM",
  sunriseAt: "Sunrise {time}", sunsetAt: "Sunset {time}", inTime: "in {gap}", agoTime: "{gap} ago", minutes: "{n} min", hours: "{h} h", hoursMinutes: "{h} h {m} min",
  dayPath: "Your day in the sky", dragSun: "Drag to see the light at another hour", tonightOne: "1 task tonight", tonightMany: "{n} tasks tonight", tomorrowOne: "1 task tomorrow", tomorrowMany: "{n} tasks tomorrow", todayOne: "1 task today", todayMany: "{n} tasks today", plusMore: "+{n}", alsoMany: "{n} more", setFor: "Set for {time}",
  moon: { new: "New moon", waxingCrescent: "Waxing crescent", firstQuarter: "First quarter", waxingGibbous: "Waxing gibbous", full: "Full moon", waningGibbous: "Waning gibbous", lastQuarter: "Last quarter", waningCrescent: "Waning crescent" },

  // calendar
  shamsi: "Shamsi", gregorian: "Gregorian", calendarKind: "Calendar type", backMonth: "Previous month, {name}", nextMonth: "Next month, {name}",
  goToday: "Go to today", taskCount: { one: "1 task", many: "{n} tasks" }, holiday: "Official holiday", chooseDay: "Choose a day",
  addOnDay: "New task for this day", goalDay: "Goal’s last day", occasion: "Occasion", inDays: { one: "Tomorrow", many: "In {n} days" }, daysPast: { one: "Yesterday", many: "{n} days ago" },

  // the Ghamari calendar and the azan times, seen only once they are switched on
  ghamari: "Ghamari", useGhamari: "Ghamari calendar and azan times", ghamariHint: "The lunar date, religious days and the azan times of your city",
  azanTimes: "Azan times", azanToday: "Azan times today, {city}", azanMethod: "Azan times by", azanAuto: "Automatic: {name}", lunarDate: "Today in the Ghamari calendar", lunarSame: "as calculated", azanAlert: "Notify me at azan",
  methods: { tehran: "University of Tehran", qom: "Qom, Jafari", mwl: "Muslim World League", makkah: "Umm al-Qura, Mecca", egypt: "Egypt", karachi: "Karachi", isna: "North America (ISNA)" },
  azan: { fajr: "Fajr", sunrise: "Sunrise", dhuhr: "Dhuhr", asr: "Asr", sunset: "Sunset", maghrib: "Maghrib", isha: "Isha", midnight: "Midnight" },
  azanOf: { fajr: "Fajr azan", dhuhr: "Dhuhr azan", asr: "Asr azan", maghrib: "Maghrib azan", isha: "Isha azan" }, azanIn: "{name} in {gap}", azanAt: "{city}, {time}",

  // tasks
  newTask: "New task", taskExample: "Call Sara tomorrow 17:00", addTask: "Add task", done: "{n} of {all} done", allDone: "All done",
  progress: "Tasks done", late: { one: "1 overdue task", many: "{n} overdue tasks" }, moveToday: "Move to today",
  emptyDay: "Nothing planned for this day", doneDay: "Everything for this day is done",
  anytime: "Anytime", clearDone: "Clear finished",
  setTime: "Set a time", changeTime: "Change the time", noTime: "Remove the time", important: "Important", notImportant: "Not important", nextDay: "Move to the next day", otherDay: "Move to another day",
  toAnytime: "Move to Anytime", planToday: "Plan for today", markDone: "Done: {name}", goesTo: "Goes to {day}. Change", taskText: "Task",
  importantTask: "Important task", addedFor: "Added for {day}", show: "Show", hide: "Hide", moveEarlier: "Move earlier", moveLater: "Move later", tools: "More",
  finished: "Finished, {n}", time: "Time", set: "Set", noTimeNow: "No time", hour: "Hour", minute: "Minute", half: "AM or PM", movedToday: { one: "Moved 1 task to today", many: "Moved {n} tasks to today" }, tryTask: "Try: Call Sara tomorrow 17:00", emptyToday: "Nothing planned today", markIt: "Mark as done", isDone: "Done", focusFor: "Focus {n} min", backToTasks: "Back to tasks",

  // notes
  newNote: "New note", writeNote: "Write a note", emptyNotes: "No notes yet.", emptyNotesHint: "Ideas, lists, addresses: a note stays here until you delete it.", note: "Note",

  // search and shortcuts
  search: "Search the web or type an address", searchGo: "Search", addShortcut: "Add a shortcut", editShortcut: "Edit shortcut", webAddress: "Web address", linkName: "Name",
  badAddress: "That isn't a web address. Try something like youtube.com", saveShortcut: "Save shortcut", emptyLinks: "Add the sites you open most", allLinks: "All shortcuts", morePages: "Page {n} of shortcuts",

  // photos
  shuffle: "Next photo", hidePhotos: "Hide photos", showPhotos: "Show photos", albums: "Albums", photosHidden: "Photos hidden", noPhotos: "Show your own photos here", addPhotos: "Add photos",
  albumsTitle: "Photo albums", fromComputer: "From this computer", fromComputerHint: "Small copies are kept in the planner. Your originals aren't touched.", choosePhotos: "Choose photos", chooseFolder: "Choose a folder",
  fromGoogle: "From Google Photos", fromGoogleHint: "In Google Photos open the album, choose Share, then Create link, and paste the link here. Anyone with that link can see the album.",
  albumLink: "Google Photos album link", addAlbum: "Add album", changePhoto: "Change the photo", every10: "Every 10 seconds", every30: "Every 30 seconds", every60: "Every minute", every300: "Every 5 minutes", every0: "Only when I ask",
  photoCount: { one: "1 photo", many: "{n} photos" }, deleteAlbum: "Delete album {name}", showAlbum: "Show album {name}", opening: "Opening the album", adding: "Adding {n} of {all}",
  added: { one: "Added 1 photo.", many: "Added {n} photos." }, someFailed: "{n} could not be read.", noImages: "No pictures found there.", badAlbum: "That isn't an album share link. It should start with https://photos.app.goo.gl/",
  emptyAlbum: "No photos found at that link. Check that link sharing is on for the album.", noGoogle: "Google Photos can't be reached. Check your connection or VPN and try again.", myPhotos: "My photos",

  // goals
  newGoal: "New goal", howMany: "Target", rename: "Rename", changeTarget: "Change the target", changeDate: "Change the date", name: "Name", goalTarget: "How many to reach", addGoal: "Add goal", reached: "Reached", dueToday: "Due today", daysLeft: { one: "1 day left", many: "{n} days left" }, daysOver: { one: "1 day over", many: "{n} days over" },
  ofTarget: "of {n}", takeAway: "Take away {n}", addSome: "Add {n}", goalProgress: "Progress on {name}", emptyGoals: "Set a goal, and see how far you have come.", finishBy: "Finish by {day}", noFinish: "No end date", goalIdeas: [["Launch my website", "Launch my website", null], ["Read 12 books", "Read books", 12], ["Learn 500 words", "Learn new words", 500]],
  noGoal: "Set a goal", paceDay: "{left} to go, about {n} a day", paceOneDay: "{left} to go, about 1 a day", paceEvery: "{left} to go, one every {n} days",

  // the planner: goals, the board and the time record
  planner: "Planner", board: "Board", timeTab: "Time", allTasks: "All tasks", noGoalTasks: "Without a goal", goalBoard: "Open in the planner", goalWord: "Goal", noGoalYet: "No goal", colour: "Colour",
  status: "Status", backlog: "Backlog", toDo: "To do", inProgress: "In progress", doneWord: "Done", openTasks: { one: "1 open task", many: "{n} open tasks" }, inBacklog: { one: "1 task in the backlog", many: "{n} tasks in the backlog" }, cleared: { one: "Cleared 1 finished task", many: "Cleared {n} finished tasks" },
  addTo: "Add a task to {name}", emptyBacklog: "Ideas and things for later", emptyTodo: "What you want to do next", emptyDoing: "Drag a task here when you start it", emptyFinished: "Finished tasks come here", goalHint: "A goal moves forward as its tasks get done.",
  byNumber: "Count a number instead", byTasks: "Measure it by its tasks", ofTasks: "{n} of {all} tasks done", noTasksYet: "No tasks yet", firstTask: "Add its first task",
  details: "Details", due: "Due", noDue: "No due date", timeSpent: "Time spent", noneYet: "None yet",
  record: "Record time", recording: "Recording", stopRecord: "Stop recording", stopWord: "Stop", addTime: "Add time", changeTask: "Change the task", startedAt: "Started at {time}. Change", endedAt: "Ended at {time}. Change", notYet: "That time is still ahead",
  last7: "Last 7 days", byGoal: "By goal", byTask: "By task", others: "Others", emptyTime: "No time recorded yet", emptyTimeHint: "Press the record button on a task, or start a focus session. The time is written down here.",

  // habits
  newHabit: "New habit", addHabit: "Add habit", streak: { one: "1 day in a row", many: "{n} days in a row" }, emptyHabits: "Small things to do every day.", habitIdeas: ["Drink water", "Walk 20 minutes", "Read before bed"],
  noHabit: "Add a habit",

  // focus
  start: "Start", pause: "Pause", goOn: "Resume", paused: "Paused", startOver: "Start over", skipOn: "Skip to the next one", shortBreak: "Short break", longBreak: "Long break", focusPhase: "Focus or break", roundOf: "Session {n} of {all}",
  chooseTask: "Choose a task", noTask: "No task", focusOnTask: "Working on {name}. Change", focusCount: { one: "1 session today", many: "{n} sessions today" }, focusNone: "No sessions yet today", focusShort: "{n} today", focusing: "Focusing", focusWeek: "Sessions in the last 7 days", startFocus: "Start focus",
  timerOptions: "Timer settings", minuteUnit: "min", sessionUnit: "sessions", longAfter: "Long break after", autoRest: "Start breaks by themselves", autoWork: "Start the next session by itself", bell: "Bell",
  focusDone: "Focus finished", minutesDone: "{n} minutes done.", setDone: "{n} minutes done, and this set is complete.", restStarted: "Your {rest}-minute break has started.", takeRest: "Take a break of {rest} minutes.", startRest: "Start the break", restDone: "The break is over", workStarted: "The next session has started.", workReady: "Ready for the next session?", startWork: "Start", dueNow: "Planned for {time}",

  // countdown
  newCountdown: "New countdown", addCountdown: "Add countdown", daysTo: { one: "day to go", many: "days to go" }, daysAgo: { one: "day ago", many: "days ago" }, isToday: "It's today",
  nowruzYear: "Nowruz {year}", comingHolidays: "Next official holidays",

  // weather
  feels: "Feels like {n}", wind: "Wind", humidity: "Humidity", kmh: "{n} km/h", mph: "{n} mph", noWeather: "The weather can't be loaded right now. Check your connection or VPN.", loadingWeather: "Getting the forecast", retry: "Try again",
  rainFrom: "Rain likely from {time}", snowFrom: "Snow likely from {time}", dry: "No rain or snow in the next 24 hours", air: "Air quality", nextHours: "Next hours", nextDays: "Next days", updated: "Updated {time}", source: "Weather data by {link}, air quality by CAMS", weatherButton: "{text}, {temp}. Open the weather", sunMoon: "Sun and moon", moonNow: "Moon",
  sky: { clear: "Clear", sunny: "Sunny", mostlyClear: "Mostly clear", partly: "Partly cloudy", cloudy: "Cloudy", fog: "Fog", drizzle: "Drizzle", freezing: "Freezing rain", lightRain: "Light rain", rain: "Rain", heavyRain: "Heavy rain", lightSnow: "Light snow", snow: "Snow", heavySnow: "Heavy snow", showers: "Showers", heavyShowers: "Heavy showers", snowShowers: "Snow showers", storm: "Thunderstorm" },
  airWords: ["Good", "Moderate", "Unhealthy for sensitive groups", "Unhealthy", "Very unhealthy", "Hazardous"],

  // settings
  look: "Look", language: "Language", languageAuto: "Same as Chrome", theme: "Glass", themeAuto: "With the sun", themeLight: "Light", themeDark: "Smoke", glassAmount: "Depth", clear: "Clear", tinted: "Tinted",
  dates: "Dates and time", shamsiNames: "Shamsi dates", inPersian: "Persian: \u2067۸ دی ۱۴۰۵\u2069", inLatin: "English letters: 8 Dey 1405", clock: "Clock", clock24: "24-hour, 17:00", clock12: "12-hour, 5:00 PM", temperature: "Temperature", celsius: "Celsius (°C)", fahrenheit: "Fahrenheit (°F)",
  place: "Place", city: "City", cityHint: "Sets sunrise, sunset, the moon and the weather.", useLocation: "Use my location", finding: "Finding your location", foundPlace: "Using your location. Only a position rounded to about 1 km is sent, to get the weather.", noPlace: "Chrome couldn't get your location. Choose the nearest city instead.", myPlace: "My location", myArea: "my area", iran: "Iran", world: "World",
  behaviour: "Behaviour", inNewTab: "Open in every new tab", remind: "Remind me when a task is due", motion: "Motion", dayLine: "Day line with sunrise and sunset", askBackup: "Replace everything here with this backup? Tasks: {tasks}, notes: {notes}, photos: {photos}.", askOldBackup: "Replace everything here with this backup? Tasks: {tasks}, notes: {notes}. It has no photos, so the ones you added from this computer stay.", replace: "Replace", backupTaken: "Backup loaded", backup: "Backup", backupHint: "Saves everything, with the photos you added from this computer.", saveBackup: "Save a backup", loadBackup: "Load a backup", copying: "Copying photo {n} of {all}", backupSaved: "Backup saved to your downloads.", saveFailed: "The backup couldn’t be saved. Try again.", loadFailed: "The backup couldn’t be loaded. Nothing here has changed.", backupLoaded: "Backup loaded.", badBackup: "That file isn't a planner backup. Choose the sky-planner .json file.",
  credits: "Lake: photo by Peter Thomas on Unsplash. City: “Manhattan Sunset” by Giacomo Ferroni, CC BY-SA 2.0, changed. Old world: “Yala mountain” by Geza Radics and “Canazei Granite Ridges” by Benjamin Voros, both CC0, with a fortress modelled for this planner. Animals by Quaternius. Moon map by Ruslan Kabatsayev from NASA LRO data, CC BY-SA 4.0. Star positions from d3-celestial. Icons by Phosphor. Typefaces Inter and Vazirmatn.",
  version: "Version", whatsNew: "What’s new",
  keysTitle: "Keys", keyList: [["/", "Search"], ["T", "New task"], ["N", "New note"], ["H", "Hide everything"], ["B", "Next background"], ["P", "Planner"], ["⇧ ← →", "Move a task on the board"], ["1 – 6", "Sections"], ["Esc", "Back"]],
  hourNow: "Now", hourDawn: "Dawn", hourSunrise: "Sunrise", hourNoon: "Noon", hourSunset: "Sunset", hourNight: "Night", hoursName: "Light of another hour",
  passed: "{who} passed at {time}", burned: "{who} at {time}", guests: { owl: "An owl", eagle: "An eagle", cranes: "Cranes", meteor: "A shooting star", satellite: "A satellite", fox: "A fox", stag: "A stag", horses: "Wild horses", wolf: "A wolf", plane: "A plane", ferry: "A ferry", gulls: "Seagulls", fireworks: "Fireworks", crows: "Crows", riders: "Riders with torches", beacons: "Signal fires on the mountains" },
  outdoors: "Show the real weather", outdoorsHint: "Sun, clouds, fog, rain, snow, wind and storms", smog: "Show air pollution over the city", smogHint: "Only in the City background",
  skyNow: "Weather outside", skyUsual: "As usual", skies: { sunny: "Sunny", clouds: "Cloudy", fog: "Fog", rain: "Rain", snow: "Snow", wind: "Windy", storm: "Storm", smog: "Polluted air" }, chooseSky: "Weather in the picture",
  background: "Background", placeLake: "Lake", placeCity: "City", placeValley: "Old world", newPlaces: "New backgrounds: a city and an old world", choose: "Choose", noPlaceOpened: "That background could not be opened", tryAgain: "Try again",
  timeWeather: "Time and weather", overview: "At a glance", ahead: "What is ahead",
};

const FA = {
  tasks: "تسک‌ها", notes: "یادداشت‌ها", calendar: "تقویم", shortcuts: "میانبرها", goals: "هدف‌ها", habits: "عادت‌ها", focus: "تمرکز",
  countdown: "روزشمار", weather: "آب‌وهوا", settings: "تنظیمات", photos: "عکس‌ها", sections: "بخش‌ها",
  playDay: "پخش یک روز کامل", stop: "توقف", hideAll: "پنهان کردن همه", showAll: "نمایش برنامه", openPage: "باز کردن صفحهٔ کامل",
  close: "بستن", cancel: "لغو", save: "ذخیره", undo: "برگرداندن", more: "گزینه‌های {name}", edit: "ویرایش", remove: "حذف",
  deleted: "{name} حذف شد", deletedMany: "{n} تسک انجام‌شده حذف شد",

  today: "امروز", tomorrow: "فردا", yesterday: "دیروز", now: "اکنون", am: "ق.ظ", pm: "ب.ظ",
  sunriseAt: "طلوع {time}", sunsetAt: "غروب {time}", inTime: "{gap} دیگر", agoTime: "{gap} پیش", minutes: "{n} دقیقه", hours: "{h} ساعت", hoursMinutes: "{h} ساعت و {m} دقیقه",
  dayPath: "روز تو در آسمان", dragSun: "بکش تا نور ساعت‌های دیگر را ببینی", tonightOne: "۱ تسک امشب", tonightMany: "{n} تسک امشب", tomorrowOne: "۱ تسک فردا", tomorrowMany: "{n} تسک فردا", todayOne: "۱ تسک امروز", todayMany: "{n} تسک امروز", plusMore: "\u2066+{n}\u2069", alsoMany: "{n} تای دیگر", setFor: "برای ساعت {time} گذاشته شد",
  moon: { new: "ماه نو", waxingCrescent: "هلال رو به رشد", firstQuarter: "تربیع اول", waxingGibbous: "کوژماه رو به رشد", full: "ماه کامل", waningGibbous: "کوژماه رو به کاهش", lastQuarter: "تربیع دوم", waningCrescent: "هلال رو به کاهش" },

  shamsi: "شمسی", gregorian: "میلادی", calendarKind: "نوع تقویم", backMonth: "ماه قبل، {name}", nextMonth: "ماه بعد، {name}",
  goToday: "برو به امروز", taskCount: { one: "۱ تسک", many: "{n} تسک" }, holiday: "تعطیل رسمی", chooseDay: "انتخاب روز",
  addOnDay: "تسک جدید برای این روز", goalDay: "مهلت هدف", occasion: "مناسبت", inDays: { one: "فردا", many: "{n} روز دیگر" }, daysPast: { one: "دیروز", many: "{n} روز پیش" },

  ghamari: "قمری", useGhamari: "تقویم قمری و اوقات شرعی", ghamariHint: "تاریخ قمری، مناسبت‌های مذهبی و وقت اذان شهر تو",
  azanTimes: "اوقات شرعی", azanToday: "اوقات شرعی امروز، {city}", azanMethod: "محاسبهٔ اوقات", azanAuto: "خودکار: {name}", lunarDate: "امروز در تقویم قمری", lunarSame: "طبق محاسبه", azanAlert: "اعلان هنگام اذان",
  methods: { tehran: "دانشگاه تهران", qom: "قم، لواء", mwl: "اتحادیهٔ جهانی مسلمانان", makkah: "ام‌القری، مکه", egypt: "مصر", karachi: "کراچی", isna: "آمریکای شمالی (ISNA)" },
  azan: { fajr: "صبح", sunrise: "طلوع", dhuhr: "ظهر", asr: "عصر", sunset: "غروب", maghrib: "مغرب", isha: "عشا", midnight: "نیمه‌شب" },
  azanOf: { fajr: "اذان صبح", dhuhr: "اذان ظهر", asr: "اذان عصر", maghrib: "اذان مغرب", isha: "اذان عشا" }, azanIn: "{name}، {gap} دیگر", azanAt: "{city}، {time}",

  newTask: "تسک جدید", taskExample: "تماس با سارا فردا ۱۷:۰۰", addTask: "افزودن تسک", done: "{n} از {all} انجام شد", allDone: "همه انجام شد",
  progress: "تسک‌های انجام‌شده", late: { one: "۱ تسک عقب‌افتاده", many: "{n} تسک عقب‌افتاده" }, moveToday: "انتقال به امروز",
  emptyDay: "برای این روز کاری نوشته نشده", doneDay: "همهٔ کارهای این روز انجام شد",
  anytime: "بدون تاریخ", clearDone: "پاک کردن انجام‌شده‌ها",
  setTime: "تعیین ساعت", changeTime: "تغییر ساعت", noTime: "حذف ساعت", important: "مهم", notImportant: "دیگر مهم نیست", nextDay: "انتقال به روز بعد", otherDay: "انتقال به روز دیگر",
  toAnytime: "انتقال به بدون تاریخ", planToday: "برنامه‌ریزی برای امروز", markDone: "انجام شد: {name}", goesTo: "می‌رود به {day}. تغییر", taskText: "تسک",
  importantTask: "تسک مهم", addedFor: "برای {day} اضافه شد", show: "نمایش", hide: "پنهان", moveEarlier: "یکی جلوتر", moveLater: "یکی عقب‌تر", tools: "بیشتر",
  finished: "انجام‌شده، {n}", time: "ساعت", set: "ثبت", noTimeNow: "بدون ساعت", hour: "ساعت", minute: "دقیقه", half: "ق.ظ یا ب.ظ", movedToday: { one: "۱ تسک به امروز منتقل شد", many: "{n} تسک به امروز منتقل شد" }, tryTask: "مثلاً: تماس با سارا فردا ۱۷:۰۰", emptyToday: "برای امروز کاری نداری", markIt: "انجام شد", isDone: "انجام شد", focusFor: "تمرکز {n} دقیقه", backToTasks: "برگشت به تسک‌ها",

  newNote: "یادداشت جدید", writeNote: "یادداشت بنویس", emptyNotes: "هنوز یادداشتی نیست.", emptyNotesHint: "ایده، فهرست، نشانی: یادداشت تا وقتی حذفش نکنی همین‌جا می‌ماند.", note: "یادداشت",

  search: "جستجو در وب یا نوشتن نشانی سایت", searchGo: "جستجو", addShortcut: "افزودن میانبر", editShortcut: "ویرایش میانبر", webAddress: "نشانی سایت", linkName: "نام",
  badAddress: "این نشانی سایت نیست. مثلاً بنویس youtube.com", saveShortcut: "ذخیرهٔ میانبر", emptyLinks: "سایت‌هایی را که زیاد باز می‌کنی اضافه کن", allLinks: "همهٔ میانبرها", morePages: "صفحهٔ {n} میانبرها",

  shuffle: "عکس بعدی", hidePhotos: "پنهان کردن عکس‌ها", showPhotos: "نمایش عکس‌ها", albums: "آلبوم‌ها", photosHidden: "عکس‌ها پنهان‌اند", noPhotos: "عکس‌های خودت را اینجا ببین", addPhotos: "افزودن عکس",
  albumsTitle: "آلبوم‌های عکس", fromComputer: "از این کامپیوتر", fromComputerHint: "نسخهٔ کوچکی در برنامه نگه داشته می‌شود. به فایل‌های اصلی دست نمی‌زند.", choosePhotos: "انتخاب عکس", chooseFolder: "انتخاب پوشه",
  fromGoogle: "از گوگل فوتوز", fromGoogleHint: "در گوگل فوتوز آلبوم را باز کن، Share و بعد Create link را بزن و لینک را اینجا بگذار. هر کس لینک را داشته باشد آلبوم را می‌بیند.",
  albumLink: "لینک آلبوم گوگل فوتوز", addAlbum: "افزودن آلبوم", changePhoto: "تعویض عکس", every10: "هر ۱۰ ثانیه", every30: "هر ۳۰ ثانیه", every60: "هر دقیقه", every300: "هر ۵ دقیقه", every0: "فقط وقتی بخواهم",
  photoCount: { one: "۱ عکس", many: "{n} عکس" }, deleteAlbum: "حذف آلبوم {name}", showAlbum: "نمایش آلبوم {name}", opening: "در حال باز کردن آلبوم", adding: "افزودن {n} از {all}",
  added: { one: "۱ عکس اضافه شد.", many: "{n} عکس اضافه شد." }, someFailed: "{n} فایل خوانده نشد.", noImages: "عکسی آنجا پیدا نشد.", badAlbum: "این لینک اشتراک آلبوم نیست. باید با https://photos.app.goo.gl/ شروع شود.",
  emptyAlbum: "با این لینک عکسی پیدا نشد. ببین اشتراک با لینک برای آلبوم روشن باشد.", noGoogle: "گوگل فوتوز در دسترس نیست. اینترنت یا VPN را بررسی کن و دوباره امتحان کن.", myPhotos: "عکس‌های من",

  newGoal: "هدف جدید", howMany: "تعداد", rename: "تغییر نام", changeTarget: "تغییر تعداد هدف", changeDate: "تغییر تاریخ", name: "نام", goalTarget: "تعداد هدف", addGoal: "افزودن هدف", reached: "رسیدی", dueToday: "مهلت: امروز", daysLeft: { one: "۱ روز مانده", many: "{n} روز مانده" }, daysOver: { one: "۱ روز گذشته", many: "{n} روز گذشته" },
  ofTarget: "از {n}", takeAway: "{n} کم کن", addSome: "{n} اضافه کن", goalProgress: "پیشرفت {name}", emptyGoals: "هدفی بگذار و ببین چقدر جلو رفته‌ای.", finishBy: "تا {day}", noFinish: "بدون مهلت", goalIdeas: [["راه انداختن سایتم", "راه انداختن سایتم", null], ["خواندن ۱۲ کتاب", "خواندن کتاب", 12], ["یادگیری ۵۰۰ واژه", "یادگیری واژهٔ جدید", 500]],
  noGoal: "هدف بگذار", paceDay: "{left} مانده، حدود {n} در روز", paceOneDay: "{left} مانده، حدود ۱ در روز", paceEvery: "{left} مانده، هر {n} روز یکی",

  planner: "برنامه‌ریزی", board: "بورد", timeTab: "زمان", allTasks: "همهٔ تسک‌ها", noGoalTasks: "بدون هدف", goalBoard: "باز کردن در برنامه‌ریزی", goalWord: "هدف", noGoalYet: "بدون هدف", colour: "رنگ",
  status: "وضعیت", backlog: "بک‌لاگ", toDo: "برای انجام", inProgress: "در حال انجام", doneWord: "انجام‌شده", openTasks: { one: "۱ تسک باز", many: "{n} تسک باز" }, inBacklog: { one: "۱ تسک در بک‌لاگ", many: "{n} تسک در بک‌لاگ" }, cleared: { one: "۱ تسک انجام‌شده پاک شد", many: "{n} تسک انجام‌شده پاک شد" },
  addTo: "افزودن تسک به {name}", emptyBacklog: "ایده‌ها و کارهایی برای بعد", emptyTodo: "کارهایی که حالا نوبتشان است", emptyDoing: "وقتی تسکی را شروع کردی، بکشش اینجا", emptyFinished: "تسک‌های انجام‌شده می‌آیند اینجا", goalHint: "با انجام شدن تسک‌ها، هدف هم جلو می‌رود.",
  byNumber: "شمردن با عدد", byTasks: "سنجیدن با تسک‌ها", ofTasks: "{n} از {all} تسک انجام شد", noTasksYet: "هنوز تسکی ندارد", firstTask: "اولین تسکش را اضافه کن",
  details: "جزئیات", due: "مهلت", noDue: "بدون مهلت", timeSpent: "زمان صرف‌شده", noneYet: "هنوز هیچ",
  record: "ثبت زمان", recording: "در حال ثبت زمان", stopRecord: "توقف ثبت زمان", stopWord: "توقف", addTime: "افزودن زمان", changeTask: "تغییر تسک", startedAt: "شروع از {time}. تغییر", endedAt: "پایان در {time}. تغییر", notYet: "این ساعت هنوز نرسیده",
  last7: "۷ روز گذشته", byGoal: "به تفکیک هدف", byTask: "به تفکیک تسک", others: "بقیه", emptyTime: "هنوز زمانی ثبت نشده", emptyTimeHint: "روی یک تسک دکمهٔ ثبت زمان را بزن، یا تمرکز را شروع کن. زمانش همین‌جا نوشته می‌شود.",

  newHabit: "عادت جدید", addHabit: "افزودن عادت", streak: { one: "۱ روز پشت سر هم", many: "{n} روز پشت سر هم" }, emptyHabits: "کارهای کوچک هر روز.", habitIdeas: ["نوشیدن آب", "ورزش", "مطالعه قبل از خواب"],
  noHabit: "عادت بساز",

  start: "شروع", pause: "مکث", goOn: "ادامه", paused: "مکث شده", startOver: "از اول", skipOn: "برو به بعدی", shortBreak: "استراحت کوتاه", longBreak: "استراحت بلند", focusPhase: "تمرکز یا استراحت", roundOf: "نوبت {n} از {all}",
  chooseTask: "انتخاب تسک", noTask: "بدون تسک", focusOnTask: "روی {name}. تغییر", focusCount: { one: "۱ نوبت امروز", many: "{n} نوبت امروز" }, focusNone: "امروز هنوز شروع نشده", focusShort: "امروز {n} نوبت", focusing: "در حال تمرکز", focusWeek: "نوبت‌های ۷ روز گذشته", startFocus: "شروع تمرکز",
  timerOptions: "تنظیم زمان‌سنج", minuteUnit: "دقیقه", sessionUnit: "نوبت", longAfter: "استراحت بلند بعد از", autoRest: "شروع خودکار استراحت", autoWork: "شروع خودکار نوبت بعدی", bell: "زنگ",
  focusDone: "تمرکز تمام شد", minutesDone: "{n} دقیقه انجام شد.", setDone: "{n} دقیقه انجام شد و این دور کامل شد.", restStarted: "{rest} دقیقه استراحت شروع شد.", takeRest: "حالا {rest} دقیقه استراحت کن.", startRest: "شروع استراحت", restDone: "استراحت تمام شد", workStarted: "نوبت بعدی شروع شد.", workReady: "برای نوبت بعدی آماده‌ای؟", startWork: "شروع", dueNow: "برنامهٔ ساعت {time}",

  newCountdown: "روزشمار جدید", addCountdown: "افزودن روزشمار", daysTo: { one: "روز مانده", many: "روز مانده" }, daysAgo: { one: "روز پیش", many: "روز پیش" }, isToday: "همین امروز",
  nowruzYear: "نوروز {year}", comingHolidays: "تعطیلات رسمی بعدی",

  feels: "حس واقعی {n}", wind: "باد", humidity: "رطوبت", kmh: "{n} کیلومتر/ساعت", mph: "{n} مایل/ساعت", noWeather: "آب‌وهوا الان بارگیری نشد. اینترنت یا VPN را بررسی کن.", loadingWeather: "در حال گرفتن پیش‌بینی", retry: "تلاش دوباره",
  rainFrom: "احتمال باران از {time}", snowFrom: "احتمال برف از {time}", dry: "تا ۲۴ ساعت آینده باران و برفی نیست", air: "کیفیت هوا", nextHours: "ساعت‌های بعد", nextDays: "روزهای بعد", updated: "به‌روز شده {time}", source: "دادهٔ آب‌وهوا از {link}، کیفیت هوا از CAMS", weatherButton: "{text}، {temp}. باز کردن آب‌وهوا", sunMoon: "خورشید و ماه", moonNow: "ماه",
  sky: { clear: "صاف", sunny: "آفتابی", mostlyClear: "کمی ابری", partly: "نیمه‌ابری", cloudy: "ابری", fog: "مه", drizzle: "نم‌نم باران", freezing: "باران یخ‌زده", lightRain: "باران سبک", rain: "باران", heavyRain: "باران شدید", lightSnow: "برف سبک", snow: "برف", heavySnow: "برف سنگین", showers: "رگبار", heavyShowers: "رگبار شدید", snowShowers: "رگبار برف", storm: "رعدوبرق" },
  airWords: ["پاک", "قابل قبول", "ناسالم برای گروه‌های حساس", "ناسالم", "بسیار ناسالم", "خطرناک"],

  look: "ظاهر", language: "زبان", languageAuto: "مثل کروم", theme: "شیشه", themeAuto: "همراه خورشید", themeLight: "روشن", themeDark: "دودی", glassAmount: "غلظت", clear: "شفاف", tinted: "مات",
  dates: "تاریخ و ساعت", shamsiNames: "تاریخ شمسی", inPersian: "فارسی: ۸ دی ۱۴۰۵", inLatin: "با حروف انگلیسی: 8 Dey 1405", clock: "ساعت", clock24: "۲۴ ساعته، ۱۷:۰۰", clock12: "۱۲ ساعته، ۵:۰۰ ب.ظ", temperature: "دما", celsius: "سلسیوس (°C)", fahrenheit: "فارنهایت (°F)",
  place: "مکان", city: "شهر", cityHint: "برای طلوع، غروب، ماه و آب‌وهوا.", useLocation: "مکان من", finding: "در حال پیدا کردن مکان", foundPlace: "از مکان تو استفاده می‌شود. فقط موقعیت با دقت حدود ۱ کیلومتر برای گرفتن آب‌وهوا فرستاده می‌شود.", noPlace: "کروم نتوانست مکان را بگیرد. نزدیک‌ترین شهر را انتخاب کن.", myPlace: "مکان من", myArea: "محل من", iran: "ایران", world: "جهان",
  behaviour: "رفتار", inNewTab: "باز شدن در هر تب جدید", remind: "یادآوری سر ساعت تسک", motion: "حرکت", dayLine: "خط روز با طلوع و غروب", askBackup: "همه‌چیز با این پشتیبان جایگزین شود؟ {tasks} تسک، {notes} یادداشت و {photos} عکس دارد.", askOldBackup: "همه‌چیز با این پشتیبان جایگزین شود؟ {tasks} تسک و {notes} یادداشت دارد، اما عکس ندارد. عکس‌هایی که از این کامپیوتر اضافه کرده‌ای می‌مانند.", replace: "جایگزین کن", backupTaken: "پشتیبان بازگردانده شد", backup: "پشتیبان", backupHint: "همه‌چیز را ذخیره می‌کند، همراه عکس‌هایی که از این کامپیوتر اضافه کرده‌ای.", saveBackup: "ذخیرهٔ پشتیبان", loadBackup: "بازگردانی پشتیبان", copying: "کپی عکس {n} از {all}", backupSaved: "پشتیبان در دانلودها ذخیره شد.", saveFailed: "پشتیبان ذخیره نشد. دوباره امتحان کن.", loadFailed: "پشتیبان بازگردانده نشد. اینجا چیزی تغییر نکرده است.", backupLoaded: "پشتیبان بازگردانده شد.", badBackup: "این فایل پشتیبان برنامه نیست. فایل sky-planner با پسوند .json را انتخاب کن.",
  credits: "دریاچه: عکس از Peter Thomas در Unsplash. شهر: «Manhattan Sunset» از Giacomo Ferroni، CC BY-SA 2.0، با تغییر. سرزمین کهن: «Yala mountain» از Geza Radics و «Canazei Granite Ridges» از Benjamin Voros، هر دو CC0، با قلعه‌ای که برای همین برنامه ساخته شده. حیوانات از Quaternius. نقشهٔ ماه از Ruslan Kabatsayev با دادهٔ NASA LRO، CC BY-SA 4.0. جای ستاره‌ها از d3-celestial. نمادها از Phosphor. قلم‌های Inter و وزیرمتن.",
  version: "نسخه", whatsNew: "تغییرات",
  keysTitle: "کلیدها", keyList: [["/", "جستجو"], ["T", "تسک جدید"], ["N", "یادداشت جدید"], ["H", "پنهان کردن همه"], ["B", "پس‌زمینهٔ بعدی"], ["P", "برنامه‌ریزی"], ["⇧ ← →", "جابه‌جایی تسک در بورد"], ["1 – 6", "بخش‌ها"], ["Esc", "برگشت"]],
  hourNow: "اکنون", hourDawn: "سپیده‌دم", hourSunrise: "طلوع", hourNoon: "ظهر", hourSunset: "غروب", hourNight: "شب", hoursName: "نور یک ساعت دیگر",
  passed: "{who} رد شد، ساعت {time}", burned: "{who}، ساعت {time}", guests: { owl: "یک جغد", eagle: "یک عقاب", cranes: "چند درنا", meteor: "یک شهاب", satellite: "یک ماهواره", fox: "یک روباه", stag: "یک گوزن", horses: "چند اسب وحشی", wolf: "یک گرگ", plane: "یک هواپیما", ferry: "یک کشتی مسافری", gulls: "چند مرغ دریایی", fireworks: "آتش‌بازی", crows: "چند کلاغ", riders: "چند سوار با مشعل", beacons: "آتش‌های خبررسان روی کوه‌ها" },
  outdoors: "نمایش هوای واقعی", outdoorsHint: "آفتاب، ابر، مه، باران، برف، باد و توفان", smog: "نمایش آلودگی هوا روی شهر", smogHint: "فقط در پس‌زمینهٔ شهر",
  skyNow: "هوای بیرون", skyUsual: "مثل همیشه", skies: { sunny: "آفتابی", clouds: "ابری", fog: "مه", rain: "باران", snow: "برف", wind: "باد", storm: "توفان", smog: "هوای آلوده" }, chooseSky: "هوای تصویر",
  background: "پس‌زمینه", placeLake: "دریاچه", placeCity: "شهر", placeValley: "سرزمین کهن", newPlaces: "پس‌زمینه‌های تازه: شهر و سرزمین کهن", choose: "انتخاب", noPlaceOpened: "این پس‌زمینه باز نشد", tryAgain: "دوباره امتحان کن",
  timeWeather: "ساعت و آب‌وهوا", overview: "در یک نگاه", ahead: "پیش رو",
};

const CITIES = {
  Tehran: "تهران", Ahvaz: "اهواز", Arak: "اراک", Ardabil: "اردبیل", "Bandar Abbas": "بندرعباس", Birjand: "بیرجند", Bojnord: "بجنورد", Bushehr: "بوشهر", Gorgan: "گرگان", Hamedan: "همدان", Ilam: "ایلام", Isfahan: "اصفهان", Karaj: "کرج", Kashan: "کاشان", Kerman: "کرمان", Kermanshah: "کرمانشاه", Khorramabad: "خرم‌آباد", Kish: "کیش", Mashhad: "مشهد", Qazvin: "قزوین", Qom: "قم", Rasht: "رشت", Sanandaj: "سنندج", Sari: "ساری", Semnan: "سمنان", Shahrekord: "شهرکرد", Shiraz: "شیراز", Tabriz: "تبریز", Urmia: "ارومیه", Yasuj: "یاسوج", Yazd: "یزد", Zahedan: "زاهدان", Zanjan: "زنجان",
  Amsterdam: "آمستردام", Ankara: "آنکارا", Athens: "آتن", Auckland: "اوکلند", Baghdad: "بغداد", Baku: "باکو", Bangkok: "بانکوک", Beijing: "پکن", Berlin: "برلین", Cairo: "قاهره", Chicago: "شیکاگو", Delhi: "دهلی", Doha: "دوحه", Dubai: "دبی", Dushanbe: "دوشنبه", Istanbul: "استانبول", Jakarta: "جاکارتا", Kabul: "کابل", Karachi: "کراچی", "Kuala Lumpur": "کوالالامپور", Lagos: "لاگوس", London: "لندن", "Los Angeles": "لس‌آنجلس", Madrid: "مادرید", Melbourne: "ملبورن", "Mexico City": "مکزیکوسیتی", Moscow: "مسکو", Nairobi: "نایروبی", "New York": "نیویورک", Paris: "پاریس", Rome: "رم", "São Paulo": "سائوپائولو", Seoul: "سئول", Singapore: "سنگاپور", Stockholm: "استکهلم", Sydney: "سیدنی", Tashkent: "تاشکند", Tbilisi: "تفلیس", Tokyo: "توکیو", Toronto: "تورنتو", Vancouver: "ونکوور", Vienna: "وین", Yerevan: "ایروان", Zurich: "زوریخ",
};

export let lang = "en";
let words = EN;
export function setLanguage(choice) {
  const system = globalThis.chrome?.i18n?.getUILanguage?.() ?? navigator.language;
  lang = choice === "en" || choice === "fa" ? choice : system.startsWith("fa") ? "fa" : "en";
  words = lang === "fa" ? FA : EN;
  return lang;
}
export const persian = () => lang === "fa";
export const num = (value) => (lang === "fa" ? toPersianDigits(value) : String(value));
export const words_ = (key) => words[key] ?? EN[key];

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (whole, name) => (name in values ? num(values[name]) : whole));
export const t = (key, values = {}) => fill(words[key] ?? EN[key] ?? key, values);
export const plural = (key, n, values = {}) => { const forms = words[key]; return n === 1 ? forms.one : fill(forms.many, { n, ...values }); };
export const cityName = (name) => (name === "My location" ? t("myPlace") : lang === "fa" ? CITIES[name] ?? name : name);
export const missing = () => ({ fa: Object.keys(EN).filter((key) => !(key in FA)), en: Object.keys(FA).filter((key) => !(key in EN)) });
