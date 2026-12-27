// Splitting a bill by what each person had. This part turns the text of a bill into items
// and charges, and does the sums. js/who.js reads who had what, js/scan.js reads the photo.

import { newId } from './store.js';
import { today, isRealDate, shiftDay } from './format.js';

// ---- reading a bill's text ----

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const BEST_TOTAL = /grand|\bnet\b|payable|to ?pay|bill (amount|total)|amount due|total due|final/;
const SUBTOTAL = /sub ?-?total|item ?total|food total|gross|taxable|total (qty|quantity|items?|value)|(qty|items?) total/;
const TOTAL = /tota[l1i]|payable|to ?pay|net am|bill am|amount due/;
const DISCOUNT = /discount|disc\b|coupon|promo|voucher|offer|\bless\b/;
const CHARGE = /\b[cs]? ?gs[t7]\b|\b(i|ut)gst\b|\bvat\b|\bcess\b|\btax(es)?\b|serv(ice|\.)? ?(ch|tax)|\bs\.? ?c(hg|harge)?\b|service|pack(ing|aging)|parcel|deliver|container|\btips?\b|gratuity|round|surcharge|convenience|handling|charges?\b/;
const NOT_AN_ITEM = /gstin|fssai|\btin\b|\bcin\b|invoice|receipt|bill ?(no|#|date)|\border\b|\bkot\b|token|table|\btbl\b|\bdate\b|\btime\b|\bph(one)?\b|\btel\b|\bmob(ile)?\b|contact|\bpax\b|covers?\b|guests?\b|cashier|server|waiter|steward|captain|thank|visit|welcome|www|@|\.com|\bcash\b|\bcard\b|\bupi\b|change\b|tender|\bpaid\b|balance|\bhsn\b|\bsac\b|address|\broad\b|\bstreet\b|\bpin ?code|customer|counter|saved|points|e ?& ?o ?e/;
const HEADER = /\b(items?|particulars?|description|qty|quantity|rate|price|mrp|amount|amt|total|value|sl|s\.?no|name)\b/g;

// "1,250.00", "₹320", "180.O0" (a misread zero) and "(20.00)" as a number, or null.
function readNumber(word) {
  let t = word.replace(/^[-–(]?(?:₹|rs\.?|inr|[$€£¥])/i, (m) => (/^[-–(]/.test(m) ? '-' : '')).replace(/(\/-|\))$/, '');
  if (/^[^\d\s]{1,2}\d[\d,]*\.\d\d$/.test(t) && !/^[-–]/.test(t)) t = t.replace(/^\D+/, ''); // a currency sign read as a letter
  if (/\d/.test(t) && /^[-–]?[\dOoQIl|SB,.]+$/.test(t)) {
    t = t.replace(/[OoQ]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5').replace(/B/g, '8');
  }
  if (/^[-–]?\d+,\d\d$/.test(t)) t = t.replace(',', '.');
  const m = t.match(/^([-–])?(\d{1,3}(?:,\d{2,3})+|\d+)(\.\d{1,3})?$/);
  if (!m) return null;
  const n = Number(m[2].replace(/,/g, '') + (m[3] || ''));
  return { n: m[1] ? -n : n, exact: !!m[3], digits: m[2].length };
}

// One row of a bill: the words at its left, and the numbers at its right.
function readRow(row) {
  const cells = (Array.isArray(row) ? row : String(row).split(/\s{2,}|\t|\|/))
    .map((c) => c.replace(/(\d)\s+%/g, '$1%').replace(/\b(rs\.?|inr|₹)\s+(?=\d)/gi, '$1').trim()
      .replace(/^(\d{1,3}) ?[x×*](?=\p{Lu}\p{L})/u, '$1 x ') // "1 xDOSA"
      .replace(/^([\d,]+\.\d\d)(?=\d[\d,]*\.\d\d$)/, '$1 ')).filter(Boolean); // "140.00280.00"
  const words = cells.flatMap((cell, c) => cell.split(/\s+/).map((w) => ({ w, c, number: readNumber(/^[lLI|]$/.test(cell) ? '1' : w), alone: !/\p{L}{2}/u.test(cell.replace(/\b(rs|inr)\b/gi, '')) })));
  // With the numbers in columns of their own, one beside words belongs to the name: "Chicken 65".
  const columns = words.some((x) => x.alone && x.number);
  const nums = [];
  while (words.length && words.at(-1).number && (words.at(-1).alone || !columns)) nums.unshift(words.pop().number);
  let lead = null;
  const first = words[0]?.w.match(/^(\d{1,3})([.):]|x|×)?$/i);
  if (first && words.length > 1) {
    lead = { n: Number(first[1]), serial: /[.):]/.test(first[2] || '') };
    words.shift();
    if (/^[x×*]$/i.test(words[0]?.w || '')) words.shift();
  }
  let name = words.map((x) => x.w).join(' ').replace(/(?<=\p{L}{2})\s*[₹\dOB]*\.[\dO]{2}$/u, ''); // a price printed over the end of a name
  let times = null;
  // "Pizza x 2", "Pizza (2)", "2 x 150.00"
  const after = name.match(/^(.*\p{L}.*?)\s*(?:[x×*]\s*(\d{1,2})|\((\d{1,2})\)|(\d{1,2})\s*(?:[x×*@]|nos?\.?))$/iu);
  if (after) {
    name = after[1];
    times = Number(after[2] || after[3] || after[4]);
  }
  return { name, nums, lead, times, all: cells.join(' ') };
}

// Shouted names are calmed down: "CHEESE BURGER" becomes "Cheese burger".
const tidyName = (name) => {
  const t = name.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N})]+$/gu, '').replace(/\s+/g, ' ').replace(/^(.{20,40})\s.*$/, (all, start) => (all.length > 40 ? start : all)).slice(0, 40);
  const calm = /\p{Ll}/u.test(t) ? t : t.toLowerCase();
  return (calm.charAt(0).toUpperCase() + calm.slice(1)).replace(/\b([csi]|ut)?gst\b|\bvat\b/gi, (w) => w.toUpperCase());
};

const near = (a, b, by = 0.011) => Math.abs(a - b) <= by;
const paise = (n) => Math.round(n * 100);

// How many there were and what they cost, from the numbers in one row.
function quantity({ nums, lead, times }, leadIsSerial) {
  const amount = nums.at(-1).n;
  const before = nums.slice(0, -1);
  const small = (x) => !x.exact && x.n > 0 && x.n < 100;
  for (let i = before.length - 1; i > 0; i--) {
    for (let j = i - 1; j >= 0; j--) {
      const [a, b] = [before[j], before[i]];
      if (!near(a.n * b.n, amount, 0.02 * amount + 0.01) || !(a.n > 0 && b.n > 0)) continue;
      const qty = small(a) && !small(b) ? a.n : small(b) && !small(a) ? b.n : a.exact && !b.exact ? b.n : b.exact && !a.exact ? a.n : Math.min(a.n, b.n);
      return { qty, amount };
    }
  }
  const counted = times ?? (lead && !leadIsSerial && !lead.serial ? lead.n : null);
  const whole = before.filter(small);
  if (before.length === 1 && !whole.length && before[0].n > 0) {
    const n = amount / before[0].n; // the price of one, then the amount
    if (near(n, Math.round(n), 0.01) && n >= 1 && n < 100) return { qty: Math.round(n), amount };
    for (const k of [1, 2]) { // how many and the price of one, run together: "3160.00" for 3 at 160.00
      const [many, each] = [Number(String(before[0].n).slice(0, k)), Number(String(before[0].n).slice(k))];
      if (many > 0 && each > 0 && near(many * each, amount)) return { qty: many, amount };
    }
  }
  if (whole.length) {
    const qty = whole.at(-1).n;
    const price = before.find((x) => x !== whole.at(-1) && x.exact);
    // The amount without its first digit is exactly what the quantity and price make: a rupee sign read as a digit.
    const bare = (n) => (/^[27]\d/.test(n) ? Number(String(n).slice(1)) : n);
    if (price && bare(amount) !== amount && [price.n, bare(price.n)].some((n) => near(n * qty, bare(amount)))) return { qty, amount: bare(amount) };
    if (qty === 7 && (price ? near(price.n, amount) : paise(amount) % 7)) return { qty: 1, amount }; // a 1 read as a 7
    return { qty, amount, other: price ? price.n * qty : null };
  }
  return { qty: counted > 0 ? counted : 1, amount };
}

function readDate(text) {
  const t = text.toLowerCase();
  const pad = (n) => String(n).padStart(2, '0');
  const year = (y) => (String(y).length === 2 ? `20${y}` : y);
  let m = t.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d|\d\d)\b/);
  let date = m && `${year(m[3])}-${pad(m[2])}-${pad(m[1])}`;
  if (!m && (m = t.match(/\b(\d{1,2})[ -]?([a-z]{3})[a-z]*[ ,-]*(20\d\d|\d\d)\b/))) date = `${year(m[3])}-${pad(MONTHS.indexOf(m[2]) + 1)}-${pad(m[1])}`;
  if (!m && (m = t.match(/\b([a-z]{3})[a-z]* (\d{1,2}),? (20\d\d)\b/))) date = `${m[3]}-${pad(MONTHS.indexOf(m[1]) + 1)}-${pad(m[2])}`;
  return date && isRealDate(date) && date <= today() && date > shiftDay(today(), -90) ? date : null;
}

// `rows` are lines of text, or lists of the pieces of text in each line from left to right.
export function readBill(rows) {
  // It has to agree with the total, and with the subtotal if there is one: two mistakes can cancel out.
  const fits = ({ bill: b, roles: list }) => {
    const [next] = list.filter((x) => x.kind !== 'item' && x.kind !== 'total');
    return b.items.length > 0 && !!b.total && Math.abs(gapOf(b)) <= 100 && (next?.kind !== 'sub' || Math.abs(add(b.items) - next.amount) <= 100);
  };
  const first = readRows(rows);
  const { bill, roles } = first;
  if (fits(first) || !bill.total) return bill;
  // A rupee sign can be read as a 2 or a 7: ₹320.00 as 2320.00. If leaving those out makes the
  // bill add up, that is what happened: to every amount, only the total, or some of them.
  const split = rows.map((r) => (Array.isArray(r) ? r : String(r).split(/\s{2,}|\t|\|/)));
  const odd = (cell) => /^[-–]?[27][1-9][\d,]*\.\d\d$/.test(cell?.trim() || '');
  const without = (test) => readRows(split.map((r, i) => r.map((cell) => (odd(cell) && test(i) ? cell.trim().replace(/[27]/, '') : cell))));
  const isTotal = (i) => roles.some((x) => x.row === i && x.kind === 'total');
  for (const test of [() => true, isTotal, (i) => !isTotal(i)]) {
    const tried = without(test);
    if (fits(tried)) return tried.bill;
  }
  const some = strays(roles, (i) => odd(split[i].at(-1)));
  const solved = some && without((i) => some.has(i));
  return solved && fits(solved) ? solved.bill : bill;
}

// Finds which of the odd amounts have a stray digit in front, from the bill's own sums: the items
// make the subtotal, and with the charges they make the total. Null unless there is one answer.
function strays(roles, isOdd) {
  const of = (kind) => roles.filter((x) => x.kind === kind);
  const extra = (x) => { const n = Math.abs(x.amount); return Math.sign(x.amount) * (n - Number(String(n).slice(1))); };
  const ways = (list) => { // every choice of odd amounts, with what it takes off the sum
    const some = list.filter((x) => isOdd(x.row));
    if (some.length > 12) return [];
    return Array.from({ length: 2 ** some.length }, (_, code) => {
      const chosen = some.filter((_, i) => code >> i & 1);
      return { rows: chosen.map((x) => x.row), off: chosen.reduce((n, x) => n + extra(x), 0) };
    });
  };
  const [items, charges] = [of('item'), of('charge')];
  const [itemWays, chargeWays] = [ways(items), ways(charges)];
  const [foodSum, chargeSum] = [add(items), add(charges)];
  const answers = [];
  const close = (n) => Math.abs(n) <= 100;
  for (const total of ways(of('total'))) {
    const target = add(of('total')) - total.off;
    for (const sub of of('sub').length ? ways(of('sub').slice(0, 1)) : [null]) {
      const food = itemWays.filter((w) => !sub || close(foodSum - w.off - (of('sub')[0].amount - sub.off)));
      if (food.length * chargeWays.length > 40000) return null;
      for (const f of food) {
        for (const c of chargeWays) if (close(foodSum - f.off + chargeSum - c.off - target)) answers.push([...f.rows, ...c.rows, ...total.rows, ...(sub?.rows || [])]);
      }
    }
  }
  return answers.length === 1 ? new Set(answers[0]) : null;
}

function readRows(rows) {
  const read = rows.map((row, at) => ({ ...readRow(row), row: at })).filter((r) => r.all);
  const roles = []; // what each row's amount is, for `strays`
  const low = read.map((r) => r.all.toLowerCase().replace(/(?<=\p{L})0(?=\p{L})/gu, 'o'));
  const amountOf = (i) => (read[i].nums.length ? read[i].nums.at(-1).n : 0);

  // The total is the best-named one, or else the last. What follows it is not part of the bill.
  let end = -1;
  low.forEach((t, i) => {
    if (!TOTAL.test(t) || SUBTOTAL.test(t) || amountOf(i) <= 0) return;
    if (end < 0 || BEST_TOTAL.test(t) || !BEST_TOTAL.test(low[end])) end = i;
  });
  const total = end < 0 ? null : paise(amountOf(end));
  const until = end < 0 ? read.length : end;
  if (total) roles.push({ kind: 'total', row: read[end].row, amount: total });

  const header = low.findIndex((t, i) => i < until && (t.match(HEADER) || []).length >= 2 && !read[i].nums.length);
  let found = [];
  const charges = [];
  let waiting = null; // a name whose numbers are on the next line
  let summing = false;
  for (let i = header + 1; i < until; i++) {
    const r = read[i];
    const t = low[i];
    if (SUBTOTAL.test(t) || (TOTAL.test(t) && amountOf(i) > 0)) {
      if (found.length && amountOf(i) > 0) roles.push({ kind: 'sub', row: r.row, amount: paise(amountOf(i)) });
      summing = found.length > 0;
      waiting = null;
      continue;
    }
    const less = DISCOUNT.test(t);
    if ((less || CHARGE.test(t)) && !/^\s*$/.test(r.name)) {
      const n = r.nums.length ? r.nums.at(-1).n : 0;
      if (n && found.length) {
        charges.push({ id: newId(), name: tidyName(r.name.replace(/[@(]*\s*\d+(\.\d+)?\s*%\)?.*$/, '')) || 'Charge', amount: paise(less ? -Math.abs(n) : n) });
        roles.push({ kind: 'charge', row: r.row, amount: charges.at(-1).amount });
        summing = true;
      }
      waiting = null;
      continue;
    }
    if (summing || NOT_AN_ITEM.test(t)) { waiting = null; continue; }
    const named = (r.name.match(/\p{L}/gu) || []).length >= 2;
    if (!r.nums.length) { waiting = named ? r : null; continue; }
    if (!named && !waiting) continue;
    const row = named ? r : { ...r, name: waiting.name, times: r.times ?? waiting.times, lead: waiting.lead, nums: r.lead ? [{ n: r.lead.n, exact: false, digits: 1 }, ...r.nums] : r.nums };
    waiting = null;
    const last = row.nums.at(-1);
    if (last.n <= 0 || (!last.exact && last.digits > 5)) continue;
    found.push(row);
  }
  // On a bill that prints paise, a round number above the items is an address or a phone number.
  if (header < 0 && found.filter((r) => r.nums.at(-1).exact).length > found.length / 2) {
    found = found.slice(found.findIndex((r) => r.nums.at(-1).exact));
  }

  for (const r of found) roles.push({ kind: 'item', row: r.row, amount: paise(r.nums.at(-1).n) });

  const leads = found.map((r) => r.lead?.n);
  const serial = leads.length > 1 && leads.every((n, i) => n === leads[0] + i) && leads[0] === 1
    && (leads.length > 2 || found.some((r) => r.nums.length > 1));
  const items = [];
  const others = [];
  for (const r of found) {
    const { qty, amount, other } = quantity(r, serial);
    const name = tidyName(r.name);
    const same = items.find((x) => x.name.toLowerCase() === name.toLowerCase() && near(x.amount / x.qty, paise(amount) / qty, 1));
    if (same) {
      same.qty += qty;
      same.amount += paise(amount);
    } else {
      items.push({ id: newId(), name, qty, amount: paise(amount) });
      if (other) others.push([items.at(-1), paise(other)]);
    }
  }

  const bill = { place: '', date: null, items, charges, total };
  const start = read.findIndex((r, i) => i < until && found.includes(r));
  const top = read.slice(0, header >= 0 ? header : start < 0 ? 4 : start);
  const place = top.find((r, i) => (r.all.match(/\p{L}/gu) || []).length > 2 && !NOT_AN_ITEM.test(low[i]) && !r.nums.length)?.all || '';
  bill.place = tidyName(/\p{Ll}/u.test(place) ? place : place.toLowerCase().replace(/(?<!\p{L})\p{L}/gu, (c) => c.toUpperCase()));
  bill.date = read.reduce((date, r) => date || readDate(r.all), null);

  // An amount that doesn't match its own quantity and price was probably misread.
  if (total && Math.abs(gapOf(bill)) > 100) {
    for (const [item, other] of others) if (Math.abs(gapOf(bill) - (other - item.amount)) <= 100) item.amount = other;
  }
  // Prices that already include tax: the items alone make the total, and the tax is only shown.
  if (total && charges.length && Math.abs(gapOf(bill)) > 100 && Math.abs(gapOf({ ...bill, charges: [] })) <= 100) bill.charges = [];
  return { bill, roles };
}

// ---- the sums ----

const add = (list) => list.reduce((n, x) => n + x.amount, 0);

// How much more the printed total is than the items and charges.
export const gapOf = ({ items, charges, total }) => (total ? total - add(items) - add(charges) : 0);

// What there is to share out. A gap of up to one rupee is only rounding.
export function toPay(bill) {
  const sum = add(bill.items) + add(bill.charges);
  return bill.total && Math.abs(bill.total - sum) <= 100 ? bill.total : sum;
}

// Rounds parts to whole paise so that they still add up to `whole`.
function roundTo(parts, whole) {
  const down = parts.map(Math.floor);
  let odd = Math.round(whole) - down.reduce((a, b) => a + b, 0);
  parts.map((p, i) => [p - down[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => { if (odd-- > 0) down[i]++; });
  return down;
}

const TINY = 1e-6;

// Each claim says who had how much of an item: `units` of it, or a `weight` in whatever is
// left after that. Tax and other charges follow what each person's items cost.
export function shareBill(bill, claims) {
  const people = new Map();
  const of = (who) => people.get(who) || people.set(who, { who, parts: [], food: 0 }).get(who);
  const left = [];
  const over = [];
  for (const item of bill.items) {
    const mine = claims.filter((c) => c.item === item.id);
    const fixed = mine.reduce((n, c) => n + (c.units || 0), 0);
    const weights = mine.reduce((n, c) => n + (c.weight || 0), 0);
    const rest = item.qty - fixed;
    if (rest < -TINY) over.push({ item, units: fixed });
    const scale = rest < -TINY ? item.qty / fixed : 1;
    for (const c of mine) {
      const units = (c.units || 0) * scale + (c.weight ? Math.max(0, rest) * c.weight / weights : 0);
      if (units <= TINY) continue;
      const person = of(c.who);
      const cost = item.amount * units / item.qty;
      const same = person.parts.find((p) => p.item === item);
      if (same) same.units += units;
      else person.parts.push({ item, units });
      person.food += cost;
    }
    if (rest > TINY && !weights) left.push({ item, units: rest });
  }
  const list = [...people.values()];
  const food = add(bill.items);
  const pay = toPay(bill);
  const exact = list.map((p) => (food ? p.food * pay / food : 0));
  const totals = roundTo(exact, exact.reduce((a, b) => a + b, 0));
  list.forEach((p, i) => Object.assign(p, { total: totals[i], food: Math.round(p.food), extra: totals[i] - Math.round(p.food) }));
  return { people: list, left, over, pay, done: bill.items.length > 0 && !left.length };
}

const NICE = [[1 / 2, '½'], [1 / 3, '⅓'], [2 / 3, '⅔'], [1 / 4, '¼'], [3 / 4, '¾']];
// 0.5 as "½", 1.5 as "1½", 0.2 as "1/5".
export function showUnits(units) {
  const whole = Math.floor(units + 0.005);
  const part = units - whole;
  if (Math.abs(part) < 0.005) return String(whole);
  const nice = NICE.find(([n]) => Math.abs(n - part) < 0.005);
  if (nice) return `${whole || ''}${nice[1]}`;
  for (let d = 5; d <= 12; d++) {
    const n = Math.round(part * d);
    if (n && Math.abs(part - n / d) < 0.002) return whole ? `${whole} ${n}/${d}` : `${n}/${d}`;
  }
  return String(Math.round(units * 100) / 100);
}
