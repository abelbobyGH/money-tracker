// Every record, kept in this browser's own storage. Nothing is sent anywhere.

import { CURRENCIES, isRealDate, monthOf, dayOf, today } from './format.js';
import { CATEGORY_ICONS } from './category-icons.js';
import { THEMES, MODES } from './themes.js';
import { lock, isLock } from './lock.js';

// The app's first name. Changing these would hide records and backups made before Kudukka.
const KEY = 'money-tracker';
const APP = 'money-tracker';
const DAMAGED = `${KEY}-damaged`; // a copy of records that could not be read back
export const METHODS = ['UPI', 'Cash', 'Card', 'Bank'];
export const EVERY = { week: 'Every week', month: 'Every month', year: 'Every year' };

const starter = () => ({
  theme: 'backwater',
  mode: 'auto', // light, dark, or whatever the phone uses
  hide: false, // whether amounts are covered on screen
  buzz: true, // whether the phone gives a light vibration on taps
  keys: true, // whether single keys, such as N, do things where there is a keyboard
  toured: false, // whether the tour has been shown
  days: [], // days for the streak that no entry shows: nothing was spent, or the entry was deleted
  story: '', // the last month whose story was opened
  currency: 'INR',
  budget: null,
  lastMethod: 'UPI',
  lastBackup: null,
  categories: [
    ['food', 'expense', 'Eating out', 'food'],
    ['groceries', 'expense', 'Groceries', 'basket'],
    ['transport', 'expense', 'Transport', 'bus'],
    ['bills', 'expense', 'Bills', 'bolt'],
    ['rent', 'expense', 'Rent', 'house'],
    ['shopping', 'expense', 'Shopping', 'bag'],
    ['health', 'expense', 'Health', 'heart'],
    ['education', 'expense', 'Education', 'book'],
    ['fun', 'expense', 'Fun', 'ticket'],
    ['other', 'expense', 'Other', 'dots'],
    ['salary', 'income', 'Salary', 'work'],
    ['allowance', 'income', 'Allowance', 'wallet'],
    ['gift', 'income', 'Gift', 'gift'],
    ['refund', 'income', 'Refund', 'refund'],
    ['interest', 'income', 'Interest', 'percent'],
    ['other-income', 'income', 'Other', 'dots'],
  ].map(([id, kind, name, icon]) => ({ id, kind, name, icon, limit: null })),
  // An entry's `amount` is always the person's own cost. A shared one also has `paid`
  // (the whole bill), `split` (what each friend's part was) and `payer` (the friend who
  // paid, or null when the person did).
  entries: [],
  repeats: [],
  people: [],
  settlements: [], // money that changed hands with a friend: way 'in' or 'out'
  goals: [],
  trips: [],
  activeTrip: null,
  counts: { cash: null, bank: null }, // the last balance the person checked
  transfers: [], // cash taken out of the bank, or paid in
  upi: { id: '', name: '' },
  bill: null, // the bill being split now, so it survives a trip to another app
});

export const fallbackCategory = (kind) => (kind === 'income' ? 'other-income' : 'other');
export const isFallback = (id) => id === 'other' || id === 'other-income';
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// Adds something new to a saved list. A sheet gives what it makes one id when it opens, so
// however many taps its Save button gets, it is added once.
export const addOnce = (list, item) => { if (!list.some((x) => x.id === item.id)) list.push(item); };

// ---- reading and checking ----

const isAmount = (n) => Number.isSafeInteger(n) && n > 0;
const isId = (id) => typeof id === 'string' && /^[\w-]{1,40}$/.test(id);
const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const time = (n) => (Number.isFinite(n) ? n : 0);
const isKind = (kind) => kind === 'expense' || kind === 'income';
export const isUpiId = (id) => /^[\w.-]{2,64}@[a-z][a-z0-9.-]{1,32}$/i.test(id);

// Keeps the items of a list that `fix` accepts, each with an id of its own.
function cleanList(raw, fix) {
  const ids = new Set();
  return (Array.isArray(raw) ? raw : []).flatMap((item) => {
    const fixed = item && typeof item === 'object' && fix(item);
    if (!fixed) return [];
    const id = isId(item.id) && !ids.has(item.id) ? item.id : newId();
    ids.add(id);
    return [{ id, ...fixed }];
  });
}

// Rebuilds a state object from untrusted JSON, keeping only fields the app knows.
function clean(raw) {
  const state = starter();
  if (THEMES.some((t) => t.id === raw.theme)) state.theme = raw.theme;
  if (MODES.some(([id]) => id === raw.mode)) state.mode = raw.mode;
  state.hide = raw.hide === true;
  state.buzz = raw.buzz !== false;
  state.keys = raw.keys !== false;
  state.toured = raw.toured === true;
  state.days = [...new Set(Array.isArray(raw.days) ? raw.days : [])].filter(isRealDate);
  if (isRealDate(`${raw.story}-01`)) state.story = raw.story;
  if (CURRENCIES.some((c) => c.code === raw.currency)) state.currency = raw.currency;
  if (isAmount(raw.budget)) state.budget = raw.budget;
  if (METHODS.includes(raw.lastMethod)) state.lastMethod = raw.lastMethod;
  if (isRealDate(raw.lastBackup)) state.lastBackup = raw.lastBackup;

  const seen = new Set();
  const categories = (Array.isArray(raw.categories) ? raw.categories : []).filter((c) => {
    const ok = c && isId(c.id) && !seen.has(c.id) && ['expense', 'income'].includes(c.kind) && text(c.name, 24);
    if (ok) seen.add(c.id);
    return ok;
  }).map((c) => ({
    id: c.id,
    kind: c.kind,
    name: text(c.name, 24),
    icon: CATEGORY_ICONS.includes(c.icon) ? c.icon : 'dots',
    limit: c.kind === 'expense' && isAmount(c.limit) ? c.limit : null,
  }));
  if (categories.length) {
    const missing = state.categories.filter((c) => isFallback(c.id) && !seen.has(c.id));
    state.categories = [...categories, ...missing];
  }

  state.people = cleanList(raw.people, (p) => text(p.name, 24) && { name: text(p.name, 24) });
  state.trips = cleanList(raw.trips, (t) => text(t.name, 24) && { name: text(t.name, 24) });
  const people = new Set(state.people.map((p) => p.id));
  const trips = new Set(state.trips.map((t) => t.id));
  if (trips.has(raw.activeTrip)) state.activeTrip = raw.activeTrip;

  const kinds = new Map(state.categories.map((c) => [c.id, c.kind]));
  const basics = (e) => ({
    kind: e.kind,
    amount: e.amount,
    category: kinds.get(e.category) === e.kind ? e.category : fallbackCategory(e.kind),
    method: METHODS.includes(e.method) ? e.method : 'Cash',
    note: text(e.note, 80),
  });

  state.entries = cleanList(raw.entries, (e) => {
    if (!isAmount(e.amount) || !isRealDate(e.date) || !isKind(e.kind)) return null;
    const entry = { ...basics(e), date: e.date, created: time(e.created) };
    if (trips.has(e.trip)) entry.trip = e.trip;
    if (isId(e.ref)) entry.ref = e.ref;
    // A split is kept only when it is whole: known friends, and shares that add up.
    const split = Array.isArray(e.split) ? e.split : [];
    const whole = split.length > 0 && e.kind === 'expense'
      && split.every((s) => s && people.has(s.person) && Number.isSafeInteger(s.amount) && s.amount >= 0)
      && new Set(split.map((s) => s.person)).size === split.length
      && split.reduce((n, s) => n + s.amount, e.amount) === e.paid
      && (!e.payer || split.some((s) => s.person === e.payer));
    if (whole) {
      entry.paid = e.paid;
      entry.payer = e.payer || null;
      entry.split = split.map(({ person, amount }) => ({ person, amount }));
    }
    return entry;
  });

  state.repeats = cleanList(raw.repeats, (r) => isAmount(r.amount) && isRealDate(r.start) && isKind(r.kind)
    && Object.hasOwn(EVERY, r.every) && { ...basics(r), every: r.every, start: r.start, last: isRealDate(r.last) ? r.last : null });
  state.settlements = cleanList(raw.settlements, (s) => people.has(s.person) && isAmount(s.amount) && isRealDate(s.date)
    && ['in', 'out'].includes(s.way) && {
    person: s.person, way: s.way, amount: s.amount, date: s.date, method: METHODS.includes(s.method) ? s.method : 'UPI', created: time(s.created),
  });
  state.goals = cleanList(raw.goals, (g) => text(g.name, 40) && isAmount(g.target) && {
    name: text(g.name, 40),
    target: g.target,
    by: isRealDate(`${g.by}-01`) ? g.by : null,
    moves: cleanList(g.moves, (m) => Number.isSafeInteger(m.amount) && m.amount !== 0 && isRealDate(m.date) && { amount: m.amount, date: m.date }),
  });
  state.transfers = cleanList(raw.transfers, (t) => isAmount(t.amount) && isRealDate(t.date) && ['cash', 'bank'].includes(t.to) && {
    to: t.to, amount: t.amount, date: t.date, created: time(t.created), ...(isId(t.ref) ? { ref: t.ref } : {}),
  });
  for (const which of ['cash', 'bank']) {
    const c = raw.counts?.[which];
    if (c && Number.isSafeInteger(c.amount) && isRealDate(c.date)) state.counts[which] = { amount: c.amount, date: c.date, at: time(c.at) };
  }
  if (isUpiId(raw.upi?.id)) state.upi = { id: raw.upi.id, name: text(raw.upi.name, 40) };

  const b = raw.bill;
  if (b && typeof b === 'object') {
    const line = (x, ok) => text(x.name, 40) && Number.isSafeInteger(x.amount) && ok && { name: text(x.name, 40), amount: x.amount };
    state.bill = {
      place: text(b.place, 40),
      date: isRealDate(b.date) ? b.date : null,
      items: cleanList(b.items, (x) => { const kept = line(x, x.amount > 0 && x.qty > 0 && x.qty < 1000); return kept && { ...kept, qty: x.qty }; }),
      charges: cleanList(b.charges, (x) => line(x, x.amount !== 0)),
      total: isAmount(b.total) ? b.total : null,
      // Who was there: "me", friends' ids, and names that are not friends yet.
      people: [...new Set(Array.isArray(b.people) ? b.people : [])].filter((p) => p === 'me' || people.has(p)),
      others: [...new Set((Array.isArray(b.others) ? b.others : []).map((n) => text(n, 24)))].filter(Boolean),
      text: typeof b.text === 'string' ? b.text.slice(0, 2000) : '',
      payer: text(b.payer, 40) || 'me',
      read: b.read === true,
    };
  }

  const given = Array.isArray(raw.entries) ? raw.entries.length : 0;
  return { state, skipped: given - state.entries.length };
}

function load() {
  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
    if (!saved) return starter();
    const { state, skipped } = clean(JSON.parse(saved));
    if (skipped) localStorage.setItem(DAMAGED, saved);
    return state;
  } catch {
    // Keep the unreadable copy instead of letting the next save write over it.
    try { if (saved) localStorage.setItem(DAMAGED, saved); } catch { /* storage is blocked */ }
    return starter();
  }
}

export let state = load();
export const reload = () => { state = load(); };
export const isOurKey = (key) => key === KEY || key === null;

// Applies a change and saves it. Returns false, with nothing changed, if it can't be saved.
export function commit(change) {
  const next = structuredClone(state);
  change(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  state = next;
  return true;
}

// Taking something out of a saved list, and putting it back where it was.
export function takeOut(list, id) {
  const at = state[list].findIndex((x) => x.id === id);
  const item = state[list][at];
  return {
    item,
    out: (s) => { s[list] = s[list].filter((x) => x.id !== id); },
    back: (s) => { if (!s[list].some((x) => x.id === id)) s[list].splice(at, 0, structuredClone(item)); },
  };
}

// ---- questions about the data ----

export const newestFirst = (a, b) => (a.date === b.date ? b.created - a.created : a.date < b.date ? 1 : -1);

export const entriesIn = (month) => state.entries.filter((e) => monthOf(e.date) === month).sort(newestFirst);
export const latest = (count) => [...state.entries].sort(newestFirst).slice(0, count);
export const sum = (entries, kind) => entries.reduce((n, e) => (e.kind === kind ? n + e.amount : n), 0);
export const category = (id) => state.categories.find((c) => c.id === id);
export const person = (id) => state.people.find((p) => p.id === id);
export const trip = (id) => state.trips.find((t) => t.id === id);
export const categoriesOf = (kind) => state.categories.filter((c) => c.kind === kind);

export function groupTotals(entries, key) {
  const totals = new Map();
  for (const e of entries) {
    if (e.kind === 'expense') totals.set(e[key], (totals.get(e[key]) || 0) + e.amount);
  }
  return [...totals].map(([id, amount]) => ({ id, amount })).sort((a, b) => b.amount - a.amount);
}

export const spentIn = (month) => sum(entriesIn(month), 'expense');
export const spentUpTo = (month, day) =>
  sum(entriesIn(month).filter((e) => dayOf(e.date) <= day), 'expense');

// Matches the note, category, method, trip, friend or amount, over every month.
export function search(query) {
  const q = query.trim().toLowerCase();
  const digits = q.replace(/[^\d.]/g, '');
  return state.entries.filter((e) =>
    e.note.toLowerCase().includes(q)
    || category(e.category).name.toLowerCase().includes(q)
    || e.method.toLowerCase().includes(q)
    || (e.trip && trip(e.trip).name.toLowerCase().includes(q))
    || e.split?.some((s) => person(s.person).name.toLowerCase().includes(q))
    || (digits && digits.length === q.replace(/[,\s₹$€£]/g, '').length && String(e.amount / 100).startsWith(digits)),
  ).sort(newestFirst);
}

// ---- backup ----

export const backupText = () => JSON.stringify({ app: APP, version: 2, saved: today(), ...state, bill: null }, null, 1);

export const lockedBackup = async (password) => JSON.stringify({
  app: APP,
  version: 3,
  about: 'A Kudukka backup, locked with a password. Restore it in the app under Settings.',
  locked: await lock(backupText(), password),
}, null, 1);

const parse = (fileText) => {
  try { return JSON.parse(fileText); } catch { return null; }
};
// The locked part of a backup that needs a password, or null for any other file.
export const lockOf = (fileText) => {
  const raw = parse(fileText);
  return raw?.app === APP && isLock(raw.locked) ? raw.locked : null;
};

export function readBackup(fileText) {
  const raw = parse(fileText);
  if (raw?.app !== APP || !Array.isArray(raw.entries)) {
    throw new Error('That file is not a Kudukka backup. Your records have not changed.');
  }
  // Backups from before themes keep the colors in use now. Hidden amounts always stay hidden.
  return { ...clean({ theme: state.theme, mode: state.mode, ...raw, hide: state.hide, buzz: state.buzz, keys: state.keys }), saved: isRealDate(raw.saved) ? raw.saved : null };
}

export const replaceAll = (next) => commit((s) => {
  for (const key of Object.keys(s)) s[key] = next[key];
});
export function eraseAll() {
  const { currency, theme, mode, toured, hide, buzz, keys } = state; // how the app is set up stays
  const ok = replaceAll({ ...starter(), currency, theme, mode, toured, hide, buzz, keys });
  if (ok) localStorage.removeItem(DAMAGED);
  return ok;
}

export function csvText() {
  const cell = (value) => {
    let v = String(value);
    // A leading = + - or @ would run as a formula when opened in a spreadsheet.
    if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
    return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const rows = [...state.entries].sort(newestFirst).map((e) => [
    e.date, e.kind === 'income' ? 'Received' : 'Spent', (e.amount / 100).toFixed(2), state.currency,
    category(e.category).name, e.method, e.note, e.trip ? trip(e.trip).name : '',
    e.split ? (e.paid / 100).toFixed(2) : '',
    e.split ? e.split.map((s) => `${person(s.person).name} ${(s.amount / 100).toFixed(2)}`).join('; ') : '',
    e.payer ? person(e.payer).name : '',
  ]);
  const head = ['Date', 'Type', 'Amount', 'Currency', 'Category', 'Method', 'Note', 'Trip', 'Whole bill', 'Friends’ shares', 'Paid by friend'];
  return `\ufeff${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
