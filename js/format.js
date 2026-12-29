// Money and dates as text. Amounts are whole hundredths (paise, cents); dates are
// local 'YYYY-MM-DD' strings, so no entry can slip a day because of a time zone.

const LOCALES = { INR: 'en-IN', USD: 'en-US', EUR: 'en-IE', GBP: 'en-GB', AED: 'en-AE' };

export const CURRENCIES = [
  { code: 'INR', name: 'Indian rupee (₹)' },
  { code: 'USD', name: 'US dollar ($)' },
  { code: 'EUR', name: 'Euro (€)' },
  { code: 'GBP', name: 'British pound (£)' },
  { code: 'AED', name: 'UAE dirham (AED)' },
];

let currency;
let whole;
let exact;
let hidden = false;

export function setCurrency(code) {
  if (code === currency) return;
  currency = code;
  const base = { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' };
  whole = new Intl.NumberFormat(LOCALES[code], { ...base, minimumFractionDigits: 0, maximumFractionDigits: 0 });
  exact = new Intl.NumberFormat(LOCALES[code], { ...base, minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
setCurrency('INR');

export const setHidden = (on) => { hidden = on; };

export const realMoney = (minor) => (minor % 100 === 0 ? whole : exact).format(minor / 100);
// While amounts are hidden, every one looks the same, so its length gives nothing away.
export const money = (minor) => (hidden
  ? whole.formatToParts(0).map((p) => (p.type === 'integer' ? '••••' : p.value)).join('')
  : realMoney(minor));

export const symbol = () => whole.formatToParts(0).find((p) => p.type === 'currency').value;

// Short form for chart labels. Written by hand because Intl's compact form for
// en-IN prints thousands as "T", which few people read as thousand.
export function shortMoney(minor) {
  if (hidden) return '•••';
  const n = minor / 100;
  const units = currency === 'INR'
    ? [[1e7, 'Cr'], [1e5, 'L'], [1e3, 'k']]
    : [[1e9, 'B'], [1e6, 'M'], [1e3, 'k']];
  for (const [size, unit] of units) {
    if (n >= size) return trim(n / size) + unit;
  }
  return String(Math.round(n));
}
const trim = (n) => (n >= 100 ? String(Math.floor(n)) : String(Math.floor(n * 10) / 10));

// What someone typed, as hundredths. Returns 0 when there is no usable amount.
export function parseAmount(text) {
  const clean = String(text).replace(/[^\d.]/g, '');
  const match = clean.match(/^(\d*)(?:\.(\d{0,2}))?/);
  if (!match) return 0;
  return Number(match[1] || 0) * 100 + Number((match[2] || '').padEnd(2, '0'));
}

// Tidies an amount while it is being typed: grouping commas, one point, two decimals.
export function tidyAmount(text) {
  const clean = String(text).replace(/[^\d.]/g, '');
  const point = clean.indexOf('.');
  let units = (point < 0 ? clean : clean.slice(0, point)).replace(/^0+(?=\d)/, '').slice(0, 9);
  const cents = point < 0 ? null : clean.slice(point + 1).replace(/\./g, '').slice(0, 2);
  if (units) units = new Intl.NumberFormat(LOCALES[currency]).format(Number(units));
  if (cents === null) return units;
  return `${units || '0'}.${cents}`;
}

export const amountForEditing = (minor) =>
  tidyAmount(minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2));

// "Anu, Ravi and Joel"
export const listOf = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

// ---- dates ----

export const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export const daysText = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => isoDate(new Date());
export const monthOf = (date) => date.slice(0, 7);
export const dayOf = (date) => Number(date.slice(8, 10));

const toDate = (date) => {
  const [y, m, d = 1] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export function isRealDate(date) {
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && isoDate(toDate(date)) === date;
}

export const daysIn = (month) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};

export const shiftMonth = (month, by) => {
  const [y, m] = month.split('-').map(Number);
  return isoDate(new Date(y, m - 1 + by, 1)).slice(0, 7);
};

export const lastDay = (month) => `${month}-${pad(daysIn(month))}`;

export const shiftDay = (date, by) => {
  const d = toDate(date);
  d.setDate(d.getDate() + by);
  return isoDate(d);
};

// Making a formatter is slow and using one is fast, so each kind is made once.
const formatters = new Map();
function show(date, options) {
  const kind = JSON.stringify(options);
  if (!formatters.has(kind)) formatters.set(kind, new Intl.DateTimeFormat('en-GB', options));
  return formatters.get(kind).format(toDate(date));
}
const thisYear = (date) => date.slice(0, 4) === today().slice(0, 4);

export const monthName = (month) =>
  show(month, thisYear(month) ? { month: 'long' } : { month: 'long', year: 'numeric' });
// 0 for Monday to 6 for Sunday.
export const weekday = (date) => (toDate(date).getDay() + 6) % 7;
export const monthsBetween = (from, to) => {
  const [a, b] = [from, to].map((m) => m.split('-').map(Number));
  return (b[0] - a[0]) * 12 + b[1] - a[1];
};
export const monthShort = (month) => show(month, { month: 'short' });

// "Tuesday 29 December", whatever day it is.
export const fullDay = (date) => show(date, { weekday: 'long', day: 'numeric', month: 'long', ...(thisYear(date) ? {} : { year: 'numeric' }) });

export function dayLabel(date, { long = false } = {}) {
  if (date === today()) return 'Today';
  if (date === shiftDay(today(), -1)) return 'Yesterday';
  return long ? fullDay(date) : show(date, { day: 'numeric', month: 'short', ...(thisYear(date) ? {} : { year: 'numeric' }) });
}

// The same label for the middle of a sentence: "from yesterday", "from 3 Dec".
export const dayInText = (date) => dayLabel(date).replace(/^(Today|Yesterday)$/, (w) => w.toLowerCase());
