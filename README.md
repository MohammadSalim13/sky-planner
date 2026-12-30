# Sky Planner

A planner for every new Chrome tab, on a landscape that follows your real sunrise, sunset and moon.

![Sky Planner in the old world and the city](docs/preview.jpg)

## What it does

- Shamsi and Gregorian calendars, in English and Persian
- Tasks, notes, goals, habits, a focus timer and countdowns
- Weather, your own shortcuts, and photos from your computer or a shared Google Photos album
- Three backgrounds: a lake, a city and an old world

## Install

Sky Planner is not in the Chrome Web Store, so you load it from a folder. You need Chrome 123 or newer on a computer.

1. On this page, click **Code**, then **Download ZIP**, and unzip it.
2. Open the unzipped folder and move the `sky-planner` folder inside it somewhere permanent, such as Documents. Chrome runs the extension from there, so don't delete or move it later.
3. Open `chrome://extensions` in Chrome.
4. Turn on **Developer mode** (top right).
5. Click **Load unpacked** and choose that `sky-planner` folder. It has `manifest.json` directly inside it.
6. Open a new tab. If Chrome asks about the new tab page, choose to keep it.

To see the toolbar icon, click the puzzle piece in Chrome's toolbar and pin **Sky Planner**.

## Update

1. In the planner, open Settings and click **Save a backup**. It does not include photos you added from your computer.
2. Replace the files in your `sky-planner` folder with the new ones. Keep the folder in the same place.
3. Open `chrome://extensions` and click the reload arrow on Sky Planner.

Don't click **Remove** to update it. That deletes your tasks, notes and photos.

## How to use it

![The parts of the planner, with numbers](docs/guide.jpg)

- **Full planner:** open a new tab.
- **Small window on any website:** click the toolbar icon. Click it again to close.
- **Add a task:** type it with its day and time, such as `Call Sara tomorrow 17:00` or `فردا ساعت ۵ عصر دندانپزشک`, and press Enter.
- **Add photos:** click **Add photos**, then choose pictures from your computer or paste the link of a shared Google Photos album.

| Key | What it does |
| --- | --- |
| `T` | New task |
| `N` | New note |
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
