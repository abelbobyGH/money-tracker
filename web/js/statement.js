// Reads a bank statement saved as CSV. The file never leaves the phone.

import { state, category, newId, fallbackCategory } from './store.js';
import { MONTHS, isRealDate, today, parseAmount } from './format.js';
import { guessCategory } from './parse.js';

// ---- the file ----

export function parseCsv(text) {
  const clean = text.replace(/^\ufeff/, '');
  const count = (mark) => clean.slice(0, 5000).split(mark).length;
  const mark = [',', ';', '\t', '|'].sort((a, b) => count(b) - count(a))[0];
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; } else if (c === mark) { row.push(cell.trim()); cell = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell.trim());
  rows.push(row);
  return rows.filter((r) => r.some(Boolean));
}

// Banks put account details above the table, so look for the row of column names.
const NAMES = {
  date: /^(txn|tran|trans|transaction|value|posting|post)?\.?\s*(date|dt)\b/i,
  text: /(narration|description|particular|remark|details|payee|merchant|note)/i,
  out: /(withdraw|debit|paid out|money out|\bdr\b)/i,
  in: /(deposit|credit|paid in|money in|\bcr\b)/i,
  amount: /amount|\bamt\b/i,
  type: /^(type|dr\s*\/\s*cr|cr\s*\/\s*dr|debit\s*\/\s*credit|transaction type|txn type)$/i,
};

export function findColumns(rows) {
  let best = null;
  rows.slice(0, 40).forEach((row, at) => {
    const find = (test, skip = []) => row.findIndex((cell, i) => cell.length < 40 && test.test(cell) && !skip.includes(i));
    const type = find(NAMES.type);
    const date = find(NAMES.date);
    const text = find(NAMES.text, [type, date]);
    const out = find(NAMES.out, [type, text]);
    const into = find(NAMES.in, [type, text, out]);
    const amount = out >= 0 && into >= 0 ? -1 : find(NAMES.amount, [text]);
    if (date < 0 || (amount < 0 && (out < 0 || into < 0))) return;
    const score = [date, text, out, into, amount, type].filter((i) => i >= 0).length;
    if (!best || score > best.score) best = { score, header: at, date, text, out: amount >= 0 ? -1 : out, in: amount >= 0 ? -1 : into, amount, type };
  });
  return best;
}

// Reads one date three ways: 2026-12-05, 05/12/2026 and 5 Dec 26. `dayFirst` settles 05/12.
function readDate(cell, dayFirst) {
  const parts = cell.trim().split(/[\s/.\-,]+/).filter(Boolean);
  if (parts.length < 3) return null;
  let [a, b, c] = parts;
  if (/^\d{4}$/.test(a)) [a, c] = [c.slice(0, 2), a];
  else if (/^[a-z]{3,}$/i.test(a)) [a, b] = [b, a];
  else if (!dayFirst && /^\d+$/.test(b)) [a, b] = [b, a];
  const month = /^\d+$/.test(b) ? Number(b) : MONTHS.indexOf(b.slice(0, 3).toLowerCase()) + 1;
  const year = c.length === 2 ? `20${c}` : c.slice(0, 4);
  const date = `${year}-${String(month).padStart(2, '0')}-${a.padStart(2, '0')}`;
  return isRealDate(date) ? date : null;
}
const isDayFirst = (cells) => !cells.some((cell) => {
  const m = cell.match(/^\s*(\d{1,2})[/.\-](\d{1,2})[/.\-]\d{2,4}/);
  return m && Number(m[2]) > 12;
});

function readAmount(cell = '') {
  // European files write 1.234,56. No grouping puts two digits after its last comma.
  const value = parseAmount(/,\d{2}(?!\d|[.,])/.test(cell) ? cell.replace(/\./g, '').replace(',', '.') : cell);
  const minus = /^\s*[-(]|-\s*$|\bdr\b/i.test(cell);
  return { value, minus, plus: /\bcr\b|^\s*\+/i.test(cell) };
}

// ---- what each row was ----

// "UPI-SWIGGY-swiggy@icici-402938475-LUNCH" -> "Swiggy"
const BANK_WORDS = /^(upi|upiout|upiin|pos|ecom|pur|purchase|neft|imps|rtgs|ach|nach|cr|dr|debit|credit|to|by|from|transfer|trf|tfr|payment|pay|p2[am]|mb|ib|bil|billpay|inft|tpt|vps|vin|ref|no|[a-z]{4}0[a-z0-9]{6}|[\dx*]{4,})$/i;
export function tidyText(raw) {
  // Drop bank codes from the front of each part, then take the first part with a name in it.
  const parts = raw.split(/[-/|:*]+/).filter((p) => !p.includes('@')).map((p) => {
    const words = p.trim().split(/\s+/);
    while (words.length && BANK_WORDS.test(words[0])) words.shift();
    return words.join(' ');
  });
  const good = parts.find((p) => /\p{L}{3}/u.test(p) && !/\d{5}/.test(p)) || raw.replace(/\s+/g, ' ').trim();
  const words = good.slice(0, 60);
  const calm = words === words.toUpperCase() ? words.toLowerCase() : words;
  return calm && calm[0].toUpperCase() + calm.slice(1);
}
const methodOf = (raw) => (/\bupi/i.test(raw) ? 'UPI' : /\b(pos|ecom|visa|rupay|mastercard|card)\b/i.test(raw) ? 'Card' : 'Bank');
const isWithdrawal = (raw) => /\b(atm|atw|nwd|cash\s*(wdl|withdrawal|wd))\b/i.test(raw);

// A short fingerprint, so the same row in next month's file is recognised.
function fingerprint(text) {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (const c of text) {
    a = Math.imul(a ^ c.codePointAt(0), 2654435761);
    b = Math.imul(b ^ c.codePointAt(0), 1597334677);
  }
  return `b-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

const daysApart = (a, b) => Math.abs(new Date(a) - new Date(b)) / 864e5;

// Everything in the file, marked as new or already recorded.
export function readStatement(fileText) {
  if (/^(PK|%PDF|\ufffd)/.test(fileText)) throw new Error('That is an Excel or PDF file. Open it in Sheets or Excel, save it as CSV, then choose that file.');
  const rows = parseCsv(fileText);
  const col = findColumns(rows);
  if (!col) throw new Error('No table with dates and amounts was found in that file. Check that it is a CSV statement.');
  const body = rows.slice(col.header + 1);
  const dayFirst = isDayFirst(body.map((r) => r[col.date] || ''));

  // How a single amount column shows direction: a type column, minus signs, or "Cr".
  const typed = col.type >= 0 && body.some((r) => /^(dr?|cr?|debit|credit|spent|received|withdrawal|deposit)$/i.test(r[col.type] || ''));
  const signed = col.amount >= 0 && body.some((r) => readAmount(r[col.amount]).minus);

  const seen = new Map();
  let unread = 0;
  const found = body.flatMap((r) => {
    const date = readDate(r[col.date] || '', dayFirst);
    const raw = col.text >= 0 ? r[col.text] || '' : '';
    let out = 0;
    let into = 0;
    if (col.amount >= 0) {
      const { value, minus, plus } = readAmount(r[col.amount]);
      const isOut = typed ? /^(dr?$|debit|withdrawal|spent)/i.test(r[col.type] || '') : signed ? minus : !plus;
      if (isOut) out = value; else into = value;
    } else {
      out = readAmount(r[col.out]).value;
      into = readAmount(r[col.in]).value;
    }
    if (!date || (!out && !into)) {
      // Totals and closing notes have no date. Only count rows that look like entries.
      if (date) unread++;
      return [];
    }
    const key = `${date}|${out}|${into}|${raw.toLowerCase().replace(/\s+/g, '')}`;
    const nth = (seen.get(key) || 0) + 1;
    seen.set(key, nth);
    const kind = out ? 'expense' : 'income';
    const withdrawal = !!out && isWithdrawal(raw);
    const note = withdrawal ? 'Cash withdrawal' : tidyText(raw);
    return [{
      id: newId(), ref: fingerprint(`${key}|${nth}`), date, kind, amount: out || into, note, raw, method: methodOf(raw),
      withdrawal,
      category: guessCategory(note, kind)?.id || guessCategory(raw, kind)?.id || fallbackCategory(kind),
    }];
  }).filter((x) => x.date <= today());

  markRecorded(found);
  return { found, unread };
}

// Matches each row to at most one saved record, so two equal payments on one day need
// two records. Banks can post a payment a couple of days late.
function markRecorded(found) {
  const refs = new Set([...state.entries, ...state.transfers].map((x) => x.ref).filter(Boolean));
  const records = [
    ...state.entries.filter((e) => e.method !== 'Cash' && !e.payer).map((e) => ({ date: e.date, amount: e.paid ?? e.amount, way: e.kind === 'income' ? 'in' : 'out', ref: e.ref })),
    ...state.settlements.filter((s) => s.method !== 'Cash').map((s) => ({ date: s.date, amount: s.amount, way: s.way })),
    ...state.transfers.map((t) => ({ date: t.date, amount: t.amount, way: t.to === 'cash' ? 'out' : 'in', ref: t.ref })),
  ].filter((r) => !r.ref);
  for (const row of found) row.recorded = refs.has(row.ref);
  for (const gap of [0, 1, 2, 3]) {
    for (const row of found) {
      if (row.recorded) continue;
      const way = row.kind === 'income' ? 'in' : 'out';
      const at = records.findIndex((r) => r.way === way && r.amount === row.amount && daysApart(r.date, row.date) === gap);
      if (at < 0) continue;
      records.splice(at, 1);
      row.recorded = true;
    }
  }
}

// Where a row goes. Its category may have been deleted since the file was read.
export const placeOf = (row) => (category(row.category)?.kind === row.kind ? row.category : fallbackCategory(row.kind));

// Saves the chosen rows. Cash taken out moves between accounts and is not spending.
export function addRows(s, rows) {
  const now = Date.now();
  rows.forEach((r, i) => {
    const common = { id: newId(), amount: r.amount, date: r.date, created: now + i, ref: r.ref };
    if (r.withdrawal) s.transfers.push({ ...common, to: 'cash' });
    else s.entries.push({ ...common, kind: r.kind, category: placeOf(r), method: r.method, note: r.note });
  });
}
