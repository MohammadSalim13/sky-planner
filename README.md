# Sky Planner

A planner for every new Chrome tab. It has Shamsi and Gregorian calendars, tasks, notes, goals, habits, a focus timer, weather and shortcuts, on top of a landscape that follows the real sunrise, sunset and moon of your city.

![Sky Planner with the Old world and City backgrounds](docs/preview.jpg)

## Install

Sky Planner is not in the Chrome Web Store, so you load it from a folder. You need Chrome 123 or newer on a computer.

1. On this page, click **Code**, then **Download ZIP**.
2. Unzip the file. You get a folder named `sky-planner-main`.
3. Move that folder somewhere permanent, such as Documents. Chrome runs the extension from it, so don't delete or move it later.
4. Open `chrome://extensions` in Chrome.
5. Turn on **Developer mode** (top right).
6. Click **Load unpacked** and choose the folder that has `manifest.json` directly inside it.
7. Open a new tab. If Chrome asks about the new tab page, choose to keep it.

To see the toolbar icon, click the puzzle piece in Chrome's toolbar and pin **Sky Planner**.

## Use

- **Full planner:** open a new tab.
- **Small window on any website:** click the toolbar icon, or press `Alt+W` (`Option+W` on a Mac). Do the same to close it.
- **Add a task:** type it with its day and time, such as `Call Sara tomorrow 17:00` or `فردا ساعت ۹ خرید`, and press Enter. End it with `!` to star it.
- **See another hour:** drag the sun along its line.
- **Add photos:** click **Add photos**, then choose pictures from your computer or paste the link of a shared Google Photos album.
- **Change the background:** press `B`, or open Settings and choose Lake, City or Old world.
- **Hide everything:** press `H` to see only the landscape, and `Esc` to come back.
- **Persian or English:** open Settings, then Language.

| Key | What it does |
| --- | --- |
| `/` | Search |
| `T` | New task |
| `N` | New note |
| `H` | Hide everything |
| `B` | Next background |
| `1` to `6` | Open a section |
| `Esc` | Go back |

## Update

1. In the planner, open Settings and save a backup. It does not include photos you added from your computer.
2. Download and unzip the new version.
3. Copy the new files into the folder you already use, replacing the old ones.
4. Open `chrome://extensions` and click the reload arrow on Sky Planner.

Don't click **Remove**: that deletes your tasks, notes and photos.

## Privacy

There is no account and no tracking. Tasks, notes, goals and photos stay in Chrome on your computer. The planner contacts other services only for these:

- **Weather:** your city's position, rounded to about 1 km, goes to [Open-Meteo](https://open-meteo.com/).
- **Google Photos:** if you add an album link, the planner loads that album from Google.
- **Search:** what you search for goes to your search engine.

## Known issue

In version 3.1.0, `ساعت ۵ عصر` is saved as 05:00. Write `17:00` instead.

## Credits

The photos, moon map, animals, star data, icons and fonts come from other people. [CREDITS.txt](CREDITS.txt) lists each one with its licence. The City pictures are based on "Manhattan Sunset" by Giacomo Ferroni ([CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)) and stay under that licence, including where they appear in `docs/preview.jpg`.
