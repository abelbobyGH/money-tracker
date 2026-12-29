// Reads a line like "chai 20 cash" and guesses the category from past entries.

import { state, category } from './store.js';
import { MONTHS, parseAmount, today, shiftDay, weekday, isRealDate } from './format.js';

const MONTH_NAME = /^(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?)$/;
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const UPI = ['upi', 'gpay', 'phonepe', 'paytm', 'bhim'];
const LINKS = new Set(['by', 'via', 'in', 'with', 'on', 'using']);
const IGNORED = new Set(['and', 'the', 'for', 'with', 'from', 'to', 'at', 'on', 'of', 'in', 'a', 'my']);

// First guesses for the starting categories. Anything the person has recorded wins.
const HINTS = {
  food: 'chai tea coffee lunch dinner breakfast brunch snack snacks biryani dosa idli pizza burger swiggy zomato restaurant cafe canteen mess juice meals parotta porotta maggi thali samosa sandwich momos shawarma icecream eatery hotel',
  groceries: 'grocery groceries vegetable vegetables fruit fruits milk egg eggs rice bread bigbasket blinkit zepto instamart supermarket dmart lulu kirana',
  transport: 'auto bus metro uber ola rapido cab taxi train petrol fuel diesel parking toll irctc flight redbus',
  bills: 'recharge electricity kseb wifi internet broadband water gas jio airtel bsnl bill subscription spotify netflix',
  rent: 'rent hostel pg',
  shopping: 'amazon flipkart myntra ajio shoes shirt clothes dress jeans',
  health: 'medicine medicines doctor pharmacy hospital clinic gym apollo dentist tablets',
  education: 'book books fee fees course exam print prints printout xerox stationery pen notebook udemy',
  fun: 'movie movies cinema game games party concert bookmyshow pvr inox',
  salary: 'salary stipend',
  allowance: 'allowance pocketmoney',
  refund: 'refund cashback',
  interest: 'interest',
};
const HINT_FOR = new Map(Object.entries(HINTS).flatMap(([id, words]) => words.split(' ').map((w) => [w, id])));

const wordsOf = (text) => text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length > 1 && !IGNORED.has(w) && !/^\d+$/.test(w));

// The best category for a note, or null. `kind` limits it to spending or income.
export function guessCategory(note, kind = null) {
  const fits = (id) => {
    const c = category(id);
    // "gift for Amma 500" is far more often spending than a gift received.
    if (!kind && id === 'gift') return null;
    return c && (!kind || c.kind === kind) ? c : null;
  };
  const words = wordsOf(note);
  if (!words.length) return null;

  const same = note.trim().toLowerCase();
  const past = state.entries.filter((e) => e.note && (!kind || e.kind === kind)).sort((a, b) => b.created - a.created);
  const exact = past.find((e) => e.note.toLowerCase() === same);
  if (exact) return category(exact.category);

  const named = state.categories.find((c) => fits(c.id) && c.name.toLowerCase() === same)
    || state.categories.find((c) => fits(c.id) && wordsOf(c.name).some((w) => words.includes(w)));
  if (named) return named;

  const votes = new Map();
  for (const e of past.slice(0, 2000)) {
    const shared = wordsOf(e.note).filter((w) => words.includes(w)).length;
    if (shared) votes.set(e.category, (votes.get(e.category) || 0) + shared);
  }
  const best = [...votes].sort((a, b) => b[1] - a[1])[0];
  if (best) return category(best[0]);

  for (const w of words) {
    const hint = HINT_FOR.get(w);
    if (hint && fits(hint)) return fits(hint);
  }
  return null;
}

export function parseLine(line) {
  let words = line.trim().split(/\s+/).filter(Boolean);
  const found = { kind: null, amount: 0, category: null, method: null, date: today(), note: '', tripName: '' };

  // #goa
  words = words.filter((w) => {
    if (!/^#\S/.test(w)) return true;
    found.tripName = w.slice(1, 25);
    return false;
  });

  // yesterday, friday, 12 dec
  const low = () => words.map((w) => w.toLowerCase());
  const cut = (at, count) => {
    const from = at > 0 && ['on', 'last'].includes(low()[at - 1]) ? at - 1 : at;
    words.splice(from, at - from + count);
  };
  const near = low().findIndex((w) => w === 'today' || w === 'yesterday' || DAYS.includes(w));
  if (near >= 0) {
    const w = low()[near];
    if (w === 'yesterday') found.date = shiftDay(today(), -1);
    // A weekday means the last one: on a Friday, "friday" is a week ago.
    if (DAYS.includes(w)) found.date = shiftDay(today(), -(((weekday(today()) - DAYS.indexOf(w) + 7) % 7) || 7));
    cut(near, 1);
  } else {
    const at = low().findIndex((w, i) => /^\d{1,2}(st|nd|rd|th)?$/.test(w) && MONTH_NAME.test(low()[i + 1] || '')); // whole names, so "2 marker 40" is not a day in March
    // "12 dec" is a date only if another number is left to be the amount.
    if (at >= 0 && words.some((w, i) => i !== at && /\d/.test(w))) {
      const month = MONTHS.indexOf(low()[at + 1].slice(0, 3)) + 1;
      const year = Number(today().slice(0, 4));
      const make = (y) => `${y}-${String(month).padStart(2, '0')}-${String(parseInt(words[at], 10)).padStart(2, '0')}`;
      const date = make(year) > today() ? make(year - 1) : make(year);
      if (isRealDate(date)) { found.date = date; cut(at, 2); }
    }
  }

  // cash, upi, by card
  const method = low().findIndex((w, i, all) => w === 'cash' || UPI.includes(w)
    // "card" and "bank" are also ordinary words, so they count only at an end or after "by".
    || (['card', 'bank'].includes(w) && all.length > 1 && (i === 0 || i === all.length - 1 || LINKS.has(all[i - 1]))));
  if (method >= 0) {
    const w = low()[method];
    found.method = UPI.includes(w) ? 'UPI' : w[0].toUpperCase() + w.slice(1);
    const from = method > 0 && LINKS.has(low()[method - 1]) ? method - 1 : method;
    words.splice(from, method - from + 1);
  }

  // got 500, +500
  if (words[0]?.startsWith('+') || low().some((w) => w === 'got' || w === 'received')) {
    found.kind = 'income';
    words = words.map((w) => w.replace(/^\+/, '')).filter((w) => w && !['got', 'received'].includes(w.toLowerCase()));
  }

  // The amount: a marked one, else a number at the end, else at the start, else the last.
  const join = low().findIndex((w, i) => /^(₹|rs\.?|inr)$/.test(w) && /^\d/.test(words[i + 1] || ''));
  if (join >= 0) words.splice(join, 2, `₹${words[join + 1]}`);
  const asAmount = (w) => {
    const m = w.toLowerCase().match(/^(?:₹|rs\.?|inr|\$|€|£|aed)?(\d[\d,]*(?:\.\d{1,2})?)(k)?(?:\/-)?$/);
    if (!m) return 0;
    const n = parseAmount(m[1]) * (m[2] ? 1000 : 1);
    return n < 1e11 ? n : 0;
  };
  const amounts = words.map((w, i) => ({ i, n: asAmount(w), marked: /^(₹|rs|inr|\$|€|£|aed)/i.test(w) })).filter((x) => x.n);
  const pick = amounts.find((x) => x.marked)
    || amounts.find((x) => x.i === words.length - 1)
    || amounts.find((x) => x.i === 0)
    || amounts.at(-1);
  if (pick) {
    found.amount = pick.n;
    words.splice(pick.i, 1);
  }

  while (words.length && ['for', 'on', 'at', 'to', 'from', 'spent', 'paid'].includes(words[0].toLowerCase())) words.shift();
  while (words.length && ['for', 'on', 'at', 'to', 'from', 'of'].includes(words.at(-1).toLowerCase())) words.pop();
  const note = words.join(' ').slice(0, 80);
  found.note = note && note[0].toUpperCase() + note.slice(1);

  const guess = guessCategory(found.note, found.kind);
  if (guess) {
    found.category = guess.id;
    found.kind = guess.kind;
    // A note that only repeats the category's name adds nothing.
    if (guess.name.toLowerCase() === found.note.toLowerCase()) found.note = '';
  }
  found.kind ||= 'expense';
  return found;
}
