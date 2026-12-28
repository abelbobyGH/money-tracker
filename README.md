# Kudukka

Open it at https://abelbobygh.github.io/money-tracker/

Kudukka (കുടുക്ക) is Malayalam for piggy bank. This is a phone-first app for tracking what you spend and receive. It installs to the home screen and works without internet.
Plain HTML, CSS and JavaScript: no build step, no server code and no outside requests.

Records are kept in the phone's own browser storage and never leave it. The only copy elsewhere is a backup you make in Settings, which can be locked with a password. The eye next to a total hides every amount on screen.

A bill can be split from a photo and a sentence such as "Rahul had half a burger, Thomas had 2 pizzas". Both are read on the phone. The reader is 21 MB and loads the first time a photo is read.

## Run it

    python -m http.server 8094 --directory web

Open http://localhost:8094.

## Test it

    python tools/test_server.py

Open http://localhost:8095/tools/tests.html for the checks, or http://localhost:8095/tools/sample.html for the app with made-up records.
Both replace what is saved on that address, so they refuse to run anywhere but port 8095.

## Publish it

Installing needs an https address. GitHub Pages can serve a `gh-pages` branch holding a copy of `web/`:

    git push
    git subtree push --prefix web origin gh-pages

After changing any file, raise the number in `CACHE` in `web/sw.js`, or phones keep the old version. Pictures, icons and the font have their own number, `PICTURES`, so an update does not download them again: raise it only when one of them changes. The files in `web/reader/` have `READER`, and the stickers in `web/art/<theme>/` have `STICKERS`: a phone loads those only for the themes it uses.

## Where things are

| File | What it holds |
| --- | --- |
| `web/js/store.js` | Saved data, checks on anything read back, totals, search, backup and CSV |
| `web/js/lock.js` | Locks a backup with a password (PBKDF2 and AES-GCM, both built into the browser) |
| `web/js/ledger.js` | Who owes whom, splitting a bill, cash and bank balances, goal progress |
| `web/js/bill-screen.js` | The screen for splitting a bill by what each person had |
| `web/js/bill.js` | Turns the text of a bill into items, charges and a total, and shares the cost |
| `web/js/who.js` | Understands who had what. Works by rules, and reports what it can't place |
| `web/js/scan.js`, `web/js/reader.js`, `web/reader/` | Reads the text in a photo, in a background worker. See `web/reader/README.md` for where the files are from |
| `web/js/repeat.js` | Repeating entries: what is due, what is coming up |
| `web/js/parse.js` | Reads a line such as "chai 20 cash" and guesses its category |
| `web/js/statement.js` | Reads bank statements in CSV and spots entries already recorded |
| `web/js/calendar.js`, `web/js/year.js` | The spending calendar, and the year in review with its picture |
| `web/js/qr.js` | Draws QR codes |
| `web/css/themes.css`, `web/js/themes.js` | The colors and pictures of each theme, and their names |
| `web/js/look.js` | Puts the chosen colors on the page before anything is drawn |
| `web/js/looks.js` | The theme sheet behind the button on Home, and the smooth change from one theme to the next |
| `web/js/mascots.js`, `web/art/` | Each theme's animal: its stickers, and what it says. `web/art/` also has the picture (`place-`) and corner art (`foot-`) of every theme |
| `web/js/tour.js` | The tour of the app, shown by the theme's animal: its steps, what each animal says, and the made-up examples. It opens by itself the first time |
| `web/js/streak.js` | The streak: which days count, the free day, the card on Home and the sheet |
| `web/js/forecast.js` | Where the month is heading, and the sheet that explains it |
| `web/js/story.js` | The story of a month, and its picture to share |
| `web/js/sweep.js` | Turning full-screen pages with a sweep, for the tour and the story |
| `web/js/coco.js`, `web/css/coco.css` | What only the Coco theme has: Coco on the budget bar and the card |
| `web/js/logo.js` | The Kudukka logo at the top of the home screen: the pot (`web/art/logo.webp`) and the name |
| `web/js/format.js` | Money and dates as text |
| `web/js/screens.js` | Home, History, Insights, Budget and Settings |
| `web/js/more.js` | The other screens behind More |
| `web/js/sheets.js`, `web/js/split.js`, `web/js/fields.js` | Smaller sheets (including the backup ones), the split sheet, and their form fields |
| `web/js/entry.js` | The sheet for adding or changing an entry |
| `web/js/category.js` | The list of categories, the sheets for making, changing and deleting one, and the monthly budget |
| `web/js/category-icons.js` | The icons a category can have, in groups, with the words that pick each one by itself, and the ready-made ideas. To add an icon, add a line. Never rename or remove one, because saved categories use its name |
| `web/fonts/` | Nunito, cut down by `tools/make_font.py` to Latin letters and weights 400 to 800, with its license (SIL Open Font License) |
| `web/js/ui.js` | Bottom sheets, the message bar, undo, sharing, and the few questions asked |
| `web/js/pull.js` | Pulling a sheet down to close it |
| `web/js/buzz.js` | The light vibration on taps, on Android only. Settings has a switch for it |
| `web/js/iphone.js` | Works around iPhone faults: taps that never click, a page left out of place after the keyboard closes, a typing cursor drawn too low, and sheets cut off or pushed off the top. Other phones skip it |
| `web/js/pages.js` | Moving between screens: the movement, going back, and where each screen was scrolled to |
| `web/js/menu.js` | The menu that finds anything (Ctrl K or ⌘K, or the search button in More) and the keyboard shortcuts |
| `web/js/icons.js` | The app's other icons |
| `web/js/app.js` | Navigation, taps, files and install |
| `web/sw.js` | Offline support. Add new files to its list, and new scripts to the `modulepreload` list in `web/index.html` too. The checks fail if a script is missing from either |
| `tools/tests.html` | Checks the sums, dates, one-line add, statements, backups and bills. `tools/tests-bill.js` has the ones for bills, and `tools/bills/` four photos of made-up bills |
| `tools/sample.html` | Fills the app with made-up entries for checking screens |
| `tools/test_server.py` | Serves both of the above |
| `tools/art/`, `tools/make_art.py` | The original artwork, and the script that cuts it into the stickers, theme pictures and app icons (needs OpenCV, NumPy and Pillow) |

The app was first called Money Tracker. The repository, web address, saved data and backup files keep `money-tracker` inside, because changing any of them would cut people off from their records.
To add a theme, give it a name in `themes.js`, a light and a dark set of colors in `themes.css`, a `place-` picture and two `foot-` drawings in `web/art/`, and an animal: a sheet of nine poses, `tools/art/mascot-<theme>.webp`, which `tools/make_art.py` cuts into stickers and measures for `mascots.js`. Give it lines for the tour in `tour.js`. List the new files in `sw.js`, and copy the theme's `--blur-` line from `tools/make_art.py`, which stands in for the picture while it loads.
Leave `theme_color` out of the manifest. Android paints the strip under an installed app with it, one fixed color for every theme. Without it, the strip follows the phone's light or dark setting. The top bar takes its color from the page, in `look.js`.
Show amounts with `money()`, which respects the eye. `realMoney()` is only for text a friend receives and for amounts being typed.
Delete at once with `saveWithUndo()` and let people take it back, instead of asking first. Only replacing or deleting everything asks.
A sheet makes one id when it opens and adds with `addOnce()`, so tapping Save twice never saves twice.
Amounts are stored as whole paise or cents, and dates as local `YYYY-MM-DD` text.
For a shared bill, `amount` is only the user's own share. `paid` holds the whole bill and `split` the friends' shares, and the three always add up.
If the user paid a bill but had nothing on it, it is stored as money lent to each friend, because it is not spending.
Taking out cash is stored as a transfer, because it is not spending.
Deleting an icon or a payment method from the code is safe: older entries fall back to "Other" and "Cash".

## Still to check on a real phone

- Keyboard behaviour in the sheets, on both Android and iPhone.
- How the light vibration on taps feels on Android.
- Safe areas around the notch and home bar once installed.
- Sheets on an iPhone while typing a note and after closing the keyboard, and scrolling after that. The fixes were only tried in a simulation.
- Pulling a sheet down, and the phone's back gesture with and without a sheet open, on both Android and iPhone.
- A payment made by scanning the UPI QR code. The code reads back correctly, but no UPI app has scanned it.
- Saving a locked backup through the share menu, on both Android and iPhone.
- Photos of real bills, and how long reading one takes on the phone. Only made-up bills have been tried, on a computer.
- A statement downloaded from the user's own bank. HDFC, SBI and Axis style layouts were tried with made-up rows.
