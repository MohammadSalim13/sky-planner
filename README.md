# Sky Planner

A planner for every new Chrome tab, on a landscape that follows your real sunrise, sunset and moon.

**[See it and try it in your browser](https://mohammadsalim13.github.io/sky-planner/)**, before you install anything.

[![Sky Planner in the late afternoon: the sun low over a mountain lake, with the day's tasks along its path](site/pictures/day.webp)](https://mohammadsalim13.github.io/sky-planner/)

## What it does

- Draws the day as the sun's own path, from the real sunrise to the real sunset in your city, with your tasks along it
- Shamsi and Gregorian calendars, in English and Persian
- A board with four columns, backlog, to do, in progress and done, where goals move forward as their tasks get done
- Due dates, a record of the time each task took, and a Pomodoro timer with short and long breaks
- Notes, habits and countdowns
- Weather, your own shortcuts, and photos from your computer or a shared Google Photos album
- Three backgrounds: a lake, a city and an old valley

## Pictures

| The planner board, with one goal and its tasks | The time record |
| --- | --- |
| ![A goal called Open the online shop with 3 of 9 tasks done, and cards in four columns: Backlog, To do, In progress and Done](site/pictures/board.webp) | ![Bars for the last seven days, the time by goal, and a line for every recorded stretch of work](site/pictures/time.webp) |

| The city at night | The valley before sunrise |
| --- | --- |
| ![A city on a river at night with lit windows and fireworks above it, the planner hidden](site/pictures/night.webp) | ![A wolf howling on a rock before sunrise, with a lit fortress across the valley](site/pictures/wolf.webp) |

| In Persian, with the Shamsi calendar | The small window on any website |
| --- | --- |
| ![The planner in Persian, laid out from right to left, at sunrise over the valley](site/pictures/persian.webp) | ![An article open in a browser, with the small planner floating over its right side](site/pictures/small.webp) |

## Install

Sky Planner is not in the Chrome Web Store, so you load it from a folder. You need Chrome 123 or newer on a computer. The [introduction page](https://mohammadsalim13.github.io/sky-planner/#install) shows the same steps with a picture.

1. On this page, click **Code**, then **Download ZIP**, and unzip it. On Windows, right-click the ZIP and choose **Extract All**: double-clicking only shows what is in it.
2. Open the unzipped folder, `sky-planner-main`, and move the `sky-planner` folder inside it somewhere permanent, such as Documents. Chrome runs the extension from there, so don't delete or move it later.
3. Paste `chrome://extensions` into Chrome's address bar and press Enter.
4. Turn on **Developer mode** (top right).
5. Click **Load unpacked** and choose the `sky-planner` folder you moved. It has `manifest.json` directly inside it.
6. Open a new tab. If Chrome asks about the new tab page, choose to keep it.

To see the toolbar icon, click the puzzle piece in Chrome's toolbar and pin **Sky Planner**.

## Update

1. In the planner, open Settings and click **Save a backup**. It does not include photos you added from your computer.
2. Download the new ZIP, unzip it, and copy the new files over the old ones in your `sky-planner` folder. Keep the folder in the same place.
3. Open `chrome://extensions` and click the reload arrow on Sky Planner.
4. Open Settings again: the version you are using is at the bottom, with a list of what is new.

Don't click **Remove** to update it. That deletes your tasks, notes and photos.

## How to use it

![The parts of the planner, with numbers](docs/guide.jpg)

- **Full planner:** open a new tab.
- **Small window on any website:** click the toolbar icon. Click it again to close.
- **Add a task:** type it with its day and time, such as `Call Sara tomorrow 17:00` or `فردا ساعت ۵ عصر دندانپزشک`, and press Enter.
- **Plan with goals:** press `P` or the round button beside Tasks and Notes. Make a goal, add its tasks, and drag them from one column to the next. Click a card to change its due date, goal or column.
- **Record time:** press the record button on a card and press stop when you are done. The Time page of the planner shows the last seven days and lets you correct every entry.
- **Focus:** open Focus, choose a task and press Start. Breaks follow on their own if you want, and you can change every length there.
- **Add photos:** click **Add photos**, then choose pictures from your computer or paste the link of a shared Google Photos album.
- **Hide the day line:** open Settings, go to Look and turn off **Day line with sunrise and sunset**. It is on by default.

| Key | What it does |
| --- | --- |
| `T` | New task |
| `N` | New note |
| `P` | Planner board |
| `Shift` with `←` or `→` | Move the chosen card to the next column |
| `/` | Search |
| `B` | Next background |
| `H` | Hide everything |
| `1` to `6` | Open the sections |
| `Esc` | Back |
| `Alt+W` (`Option+W` on a Mac) | Open or close the small window on any website |

## Privacy

Your tasks, notes and photos stay in your browser. See [PRIVACY.md](PRIVACY.md).

## Credits

The photos, models, icons and typefaces have their own licences, listed in [sky-planner/CREDITS.txt](sky-planner/CREDITS.txt). The city photo is "Manhattan Sunset" by Giacomo Ferroni, [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/), changed. The preview pictures that show the city stay under the same licence.

Weather data by [Open-Meteo](https://open-meteo.com/), free for non-commercial use.
