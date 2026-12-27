# Money Tracker

Open it at https://abelbobygh.github.io/money-tracker/

Phone-first app for tracking what you spend and receive. It installs to the home screen and works without internet.
Plain HTML, CSS and JavaScript: no build step, no server code and no outside requests.

Records are kept in the phone's own browser storage and never leave it. The only copy elsewhere is a backup you make in Settings.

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

After changing any file, raise the number in `CACHE` in `web/sw.js`, or phones keep the old version.

## Where things are

| File | What it holds |
| --- | --- |
| `web/js/store.js` | Saved data, checks on anything read back, totals, search, backup and CSV |
| `web/js/ledger.js` | Who owes whom, splitting a bill, cash and bank balances, goal progress |
| `web/js/repeat.js` | Repeating entries: what is due, what is coming up |
| `web/js/parse.js` | Reads a line such as "chai 20 cash" and guesses its category |
| `web/js/statement.js` | Reads bank statements in CSV and spots entries already recorded |
| `web/js/calendar.js`, `web/js/year.js` | The spending calendar, and the year in review with its picture |
| `web/js/qr.js` | Draws QR codes |
| `web/js/format.js` | Money and dates as text |
| `web/js/screens.js` | Home, History, Insights, Budget and Settings |
| `web/js/more.js` | The other screens behind More |
| `web/js/sheets.js`, `web/js/split.js`, `web/js/fields.js` | Smaller sheets, the split sheet, and their form fields |
| `web/js/entry.js` | The sheet for adding or changing an entry |
| `web/js/category.js` | The category and monthly budget sheets |
| `web/js/ui.js` | Bottom sheets, confirmations and the message bar |
| `web/js/icons.js` | Icons |
| `web/js/app.js` | Navigation, taps, files and install |
| `web/sw.js` | Offline support. Add new files to its list |
| `tools/tests.html` | Checks the sums, dates, one-line add, statements and backups |
| `tools/sample.html` | Fills the app with made-up entries for checking screens |
| `tools/test_server.py` | Serves both of the above |
| `tools/make_icons.py` | Draws the app icons (needs Pillow) |

Amounts are stored as whole paise or cents, and dates as local `YYYY-MM-DD` text.
For a shared bill, `amount` is only the user's own share. `paid` holds the whole bill and `split` the friends' shares, and the three always add up.
Taking out cash is stored as a transfer, because it is not spending.
Deleting an icon or a payment method from the code is safe: older entries fall back to "Other" and "Cash".

## Still to check on a real phone

- Keyboard behaviour in the sheets, on both Android and iPhone.
- Safe areas around the notch and home bar once installed.
- A payment made by scanning the UPI QR code. The code reads back correctly, but no UPI app has scanned it.
- A statement downloaded from the user's own bank. HDFC, SBI and Axis style layouts were tried with made-up rows.
