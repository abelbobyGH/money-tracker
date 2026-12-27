// Checks the sums and the file reading. It clears saved data on the address it runs from,
// so it refuses to run on the app's own address. See the README.
if (location.port !== '8095') throw new Error('Run these on port 8095 only');
localStorage.clear();

const at = '../web/js/';
const s = await import(`${at}store.js`);
const f = await import(`${at}format.js`);
const l = await import(`${at}ledger.js`);
const r = await import(`${at}repeat.js`);
const p = await import(`${at}parse.js`);
const b = await import(`${at}statement.js`);
const c = await import(`${at}calendar.js`);
const y = await import(`${at}year.js`);

const lines = [];
let failed = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  lines.push(ok ? `ok    ${name}` : `FAIL  ${name}\n        got  ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`);
};
const reset = (more = {}) => s.replaceAll({ ...s.readBackup(JSON.stringify({ app: 'money-tracker', entries: [], ...more })).state });
const t = f.today();
const ago = (n) => f.shiftDay(t, -n);
let n = 0;
const entry = (o) => ({ id: `e${n++}`, kind: 'expense', amount: 1000, category: 'food', method: 'UPI', note: '', date: t, created: 1, ...o });

// ---- repeats ----
const rule = (o) => ({ id: 'q', kind: 'expense', amount: 100, category: 'rent', method: 'Bank', note: '', every: 'month', start: '2026-01-31', last: null, ...o });
eq('31st returns after short months', r.pending(rule(), '2026-05-31'), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
eq('only after the last one added', r.pending(rule({ last: '2026-02-28' }), '2026-04-30'), ['2026-03-31', '2026-04-30']);
eq('29 February yearly', r.pending(rule({ start: '2024-02-29', every: 'year' }), '2028-03-01'), ['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
eq('weekly over a year end', r.pending(rule({ start: '2025-12-24', every: 'week' }), '2026-01-08'), ['2025-12-24', '2025-12-31', '2026-01-07']);
reset({ repeats: [rule({ start: ago(14), every: 'week' })] });
eq('adds what is due', r.addDue().length, 3);
eq('adds nothing twice', [r.addDue().length, s.state.entries.length], [0, 3]);
s.commit((x) => { x.entries.pop(); });
eq('a deleted one stays deleted', [r.addDue().length, s.state.entries.length], [0, 2]);
const copy = s.readBackup(s.backupText()).state;
s.commit((x) => { x.repeats[0].last = null; });
eq('same ids are not added again', r.addDue().length, 1);
s.replaceAll(copy);
eq('next date is ahead', r.nextDate(s.state.repeats[0]), f.shiftDay(t, 7));

// ---- splitting ----
const two = { people: ['a', 'b'] };
eq('equal split adds up', l.resolveSplit(10000, two), { amount: 3334, paid: 10000, payer: null, split: [{ person: 'a', amount: 3333 }, { person: 'b', amount: 3333 }] });
eq('friend paid: odd paise are theirs', l.resolveSplit(10000, { ...two, payer: 'a' }), { amount: 3333, paid: 10000, payer: 'a', split: [{ person: 'a', amount: 3334 }, { person: 'b', amount: 3333 }] });
eq('own shares by hand', l.resolveSplit(10000, { ...two, custom: { a: 5000, b: 1000 } }).amount, 4000);
eq('shares over the bill are refused', !!l.resolveSplit(10000, { ...two, custom: { a: 9000, b: 1000 } }).error, true);
eq('friend paid, share over the bill', !!l.resolveSplit(10000, { ...two, payer: 'a', mine: 12000 }).error, true);
for (const [name, choices] of [['equal', two], ['by hand', { ...two, custom: { a: 5000, b: 1000 } }], ['friend paid', { ...two, payer: 'b' }], ['friend paid, by hand', { ...two, payer: 'b', mine: 2500 }]]) {
  const first = l.resolveSplit(10000, choices);
  eq(`editing keeps the split: ${name}`, l.resolveSplit(10000, l.splitChoices(first)), first);
}
const people = [{ id: 'a', name: 'Anu' }, { id: 'b', name: 'Ravi' }];
reset({
  people,
  entries: [entry(l.resolveSplit(90000, two)), entry(l.resolveSplit(30000, { ...two, payer: 'a' }))],
  settlements: [{ id: 's1', person: 'b', way: 'in', amount: 10000, date: t, method: 'UPI', created: 1 }, { id: 's2', person: 'b', way: 'out', amount: 500, date: t, method: 'UPI', created: 1 }],
});
eq('what friends owe', [l.owedBy('a'), l.owedBy('b')], [30000 - 10000, 30000 - 10000 + 500]);
eq('only the own share is spending', s.sum(s.state.entries, 'expense'), 40000);
eq('a split survives backup', s.readBackup(s.backupText()).state.entries, s.state.entries);
const broken = s.readBackup(JSON.stringify({ app: 'money-tracker', people, entries: [entry({ amount: 100, paid: 500, split: [{ person: 'a', amount: 100 }] }), entry({ amount: 100, paid: 200, split: [{ person: 'gone', amount: 100 }] })] })).state;
eq('a split that does not add up is dropped', broken.entries.map((e) => [e.amount, e.split]), [[100, undefined], [100, undefined]]);

// ---- cash and bank ----
reset({
  people,
  counts: { bank: { amount: 100000, date: ago(2), at: 50 }, cash: { amount: 5000, date: ago(2), at: 50 } },
  entries: [
    entry({ amount: 1000, date: ago(3), created: 99 }), // before the check, added later
    entry({ amount: 2000, date: ago(2), created: 40 }), // same day, before it
    entry({ amount: 4000, date: ago(2), created: 60 }), // same day, after it
    entry({ amount: 8000, date: ago(1), created: 1 }),
    entry({ amount: 16000, date: f.shiftDay(t, 2) }), // not yet
    entry({ amount: 300, method: 'Cash' }),
    entry({ kind: 'income', category: 'salary', amount: 50000 }),
    entry({ ...l.resolveSplit(30000, two) }), // the whole bill left the bank
    entry({ ...l.resolveSplit(30000, { ...two, payer: 'a' }) }), // a friend's money, not theirs
  ],
  settlements: [{ id: 's1', person: 'b', way: 'in', amount: 700, date: t, method: 'Cash', created: 1 }],
  transfers: [{ id: 't1', to: 'cash', amount: 2000, date: t, created: 1 }],
});
eq('bank balance', l.expected('bank'), 100000 - 4000 - 8000 + 50000 - 30000 - 2000);
eq('cash balance', l.expected('cash'), 5000 - 300 + 700 + 2000);

// ---- goals ----
const by = f.shiftMonth(f.monthOf(t), 4);
eq('goal pace counts this month', l.goalProgress({ target: 1500000, by, moves: [{ amount: 100000 }, { amount: -20000 }] }), { saved: 80000, left: 1420000, months: 5, perMonth: 284000 });
eq('goal with no date', l.goalProgress({ target: 100, by: null, moves: [] }).perMonth, null);
eq('goal past its date', l.goalProgress({ target: 100, by: f.shiftMonth(f.monthOf(t), -1), moves: [] }).perMonth, null);

// ---- one-line add ----
reset();
const line = (text) => { const { amount, category, method, note, kind } = p.parseLine(text); return [amount, category, method, note, kind]; };
eq('chai 20 cash', line('chai 20 cash'), [2000, 'food', 'Cash', 'Chai', 'expense']);
eq('amount first', line('20 chai'), [2000, 'food', null, 'Chai', 'expense']);
eq('2 chai 40 gpay', line('2 chai 40 gpay'), [4000, 'food', 'UPI', '2 chai', 'expense']);
eq('marked amount wins', line('iphone 15 case ₹499 by card'), [49900, null, 'Card', 'Iphone 15 case', 'expense']);
eq('rs with a space', line('auto rs 80'), [8000, 'transport', null, 'Auto', 'expense']);
eq('thousands and paise', line('rent 7,500.50 bank'), [750050, 'rent', 'Bank', '', 'expense']);
eq('1.5k', line('shoes 1.5k'), [150000, 'shopping', null, 'Shoes', 'expense']);
eq('income', line('got 500 from appa'), [50000, null, null, 'Appa', 'income']);
eq('+500 refund', line('+500 refund'), [50000, 'refund', null, '', 'income']);
eq('salary is income', line('salary 22000')[4], 'income');
eq('a gift is spending', line('gift for amma 500').slice(1), [null, null, 'Gift for amma', 'expense']);
eq('birthday card is not a card payment', line('birthday card for ravi 50').slice(2, 4), [null, 'Birthday card for ravi']);
eq('no amount', line('chai')[0], 0);
eq('yesterday', p.parseLine('bus 30 yesterday').date, ago(1));
eq('a weekday is in the past week', (() => { const d = p.parseLine('bus 30 friday').date; return d < t && d >= ago(7) && f.weekday(d) === 4; })(), true);
eq('12 jan', p.parseLine('bus 30 12 jan').date.slice(4), '-01-12');
eq('12 jan keeps the amount', p.parseLine('12 jan bus 30').amount, 3000);
eq('a trip', p.parseLine('scooter 400 #goa').tripName, 'goa');
eq('Malayalam note', p.parseLine('ചായ 20').note, 'ചായ');
reset({ entries: [entry({ note: 'Thattukada', category: 'fun', created: 5 }), entry({ note: 'Chai', category: 'groceries', created: 6 })] });
eq('learns from past entries', [p.parseLine('thattukada 60').category, p.parseLine('chai 20').category, p.parseLine('thattukada dosa 60').category], ['fun', 'groceries', 'fun']);

// ---- statements ----
const day = (k) => { const [a, m, d] = ago(k).split('-'); return { dmy: `${d}/${m}/${a}`, short: `${d}/${m}/${a.slice(2)}`, iso: ago(k) }; };
const read = (text) => b.readStatement(text).found.map((x) => [x.date, x.kind, x.amount, x.note, x.method, x.withdrawal, x.recorded]);
reset({ entries: [entry({ amount: 25000, date: ago(6), method: 'UPI' })] });
const hdfc = `Statement of account,,,,,,\nAccount No,XXXX1234,,,,,\n\nDate,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance\n`
  + `${day(5).short},UPI-SWIGGY-SWIGGY@ICICI-ICIC0000001-512345678901-LUNCH,0000512345678901,${day(5).short},250.00,,"9,750.00"\n`
  + `${day(4).short},"ATW-512345XXXXXX1234-S1ANKL01-KOCHI",0000001,${day(4).short},"2,000.00",,"7,750.00"\n`
  + `${day(3).short},NEFT CR-SBIN0001234-APPA-,N123,${day(3).short},,"22,000.00","29,750.00"\n`
  + `${day(3).short},POS 512345XXXXXX1234 LULU HYPERMARKET,1,${day(3).short},640.50,,"29,109.50"\n`
  + `${day(3).short},POS 512345XXXXXX1234 LULU HYPERMARKET,1,${day(3).short},640.50,,"28,469.00"\n`
  + `,Closing balance,,,,,"28,469.00"\n`;
eq('statement with money in and out columns', read(hdfc), [
  [ago(5), 'expense', 25000, 'Swiggy', 'UPI', false, true],
  [ago(4), 'expense', 200000, 'Cash withdrawal', 'Bank', true, false],
  [ago(3), 'income', 2200000, 'Appa', 'Bank', false, false],
  [ago(3), 'expense', 64050, 'Lulu hypermarket', 'Card', false, false],
  [ago(3), 'expense', 64050, 'Lulu hypermarket', 'Card', false, false]]);
const rows = b.readStatement(hdfc).found;
s.commit((x) => b.addRows(x, rows.filter((x2) => !x2.recorded)));
eq('cash taken out is not spending', [s.state.transfers.length, s.state.entries.length], [1, 4]);
eq('the same file again adds nothing', b.readStatement(hdfc).found.every((x) => x.recorded), true);
reset();
eq('one amount column with Dr/Cr', read(`Txn Date;Description;Amount;Dr/Cr\n${day(1).dmy};Tea shop;40,00;DR\n${day(1).dmy};Refund;100.00;CR`).map((x) => x.slice(1, 4)), [['expense', 4000, 'Tea shop'], ['income', 10000, 'Refund']]);
eq('one amount column with minus signs', read(`Date,Details,Amount\n${ago(1)},Coffee,-120.00\n${ago(1)},Pay,500`).map((x) => x.slice(1, 3)), [['expense', 12000], ['income', 50000]]);
eq('month names', read(`Date,Particulars,Debit,Credit\n5 Jan 2026,Shop,10,\n06-Feb-26,Shop,10,`).map((x) => x[0]), ['2026-01-05', '2026-02-06']);
eq('month-first dates', read(`Date,Description,Amount\n01/05/2026,A,-1\n01/25/2026,B,-1`).map((x) => x[0]), ['2026-01-05', '2026-01-25']);
eq('the app’s own export', (() => {
  reset({ entries: [entry({ note: 'Lunch, "special"', amount: 12050 }), entry({ kind: 'income', category: 'gift', amount: 5000, method: 'Bank' })] });
  const csv = s.csvText();
  const back = read(csv).map((x) => [x[1], x[2], x[6]]);
  return back;
})(), [['expense', 12050, true], ['income', 5000, true]]);
let refused = 0;
for (const bad of ['PK\u0003\u0004', '%PDF-1.4', 'hello', '', 'a,b\n1,2']) { try { b.readStatement(bad); } catch { refused++; } }
eq('other files are refused', refused, 5);

eq('names in bank descriptions', ['BY TRANSFER-NEFT*HDFC0000001*N1*APPA', 'TO TRANSFER-UPI/DR/512345678902/SWIGGY LIMITED/ICIC/swiggy@ok/Pay', 'UPI/P2M/512345678903/KSRTC/Bus/Axis Bank', 'POS 5123**1234 LULU KOCHI', 'NEFT-N123456789-ACME PVT LTD', 'SMS charges'].map(b.tidyText), ['Appa', 'Swiggy limited', 'Ksrtc', 'Lulu kochi', 'Acme pvt ltd', 'SMS charges']);

// ---- calendar and year ----
reset({ entries: [entry({ date: ago(6) }), entry({ date: ago(2) })] });
eq('days without spending', c.quietDays(ago(30), t), { total: 5, longest: 3, run: 2 });
reset({ entries: [entry({ date: '2025-03-01', note: 'Chai', amount: 1500 }), entry({ date: '2025-03-02', note: 'chai', amount: 1500 }), entry({ date: '2025-04-02', note: 'Chai', amount: 1500 }), entry({ date: '2025-04-09', category: 'rent', amount: 700000 })] });
const facts = y.yearFacts('2025');
eq('year total', facts.total, 704500);
eq('year facts', facts.facts.slice(0, 5).map((x) => [x.label, x.value, x.detail]), [['Most visited', 'Eating out', '3 times'], ['Your usual', 'Chai', '3 times'], ['Biggest share', 'Rent', '99% of spending'], ['Biggest day', 'Wednesday 9 April', ''], ['Busiest month', 'April', '']]);
eq('a year with nothing', y.yearFacts('2019'), null);

// ---- old backups and damaged ones ----
const old = s.readBackup(JSON.stringify({ app: 'money-tracker', version: 1, saved: '2026-12-01', currency: 'INR', budget: 5000, categories: [], entries: [entry({})] })).state;
eq('a backup from the first version still loads', [old.entries.length, old.repeats, old.counts, old.upi], [1, [], { cash: null, bank: null }, { id: '', name: '' }]);
const odd = s.readBackup(JSON.stringify({ app: 'money-tracker', entries: [], repeats: [{ amount: 1, start: 'x', kind: 'expense', every: 'month' }, null, 5], goals: [{ name: '<b>', target: 5, by: '2027-13', moves: [{ amount: 0, date: t }] }], people: [{ id: '"><x', name: 'A' }], settlements: [{ person: 'nobody', way: 'in', amount: 5, date: t }], trips: 'no', activeTrip: 'zz', counts: { cash: { amount: 1.5 } }, upi: { id: 'not an id' } })).state;
eq('damaged parts are left out', [odd.repeats, odd.goals.map((g) => [g.by, g.moves]), /^[\w-]+$/.test(odd.people[0].id), odd.settlements, odd.trips, odd.activeTrip, odd.counts.cash, odd.upi.id], [[], [[null, []]], true, [], [], null, null, '']);

localStorage.clear();
document.getElementById('result').textContent = `${failed ? `${failed} FAILED` : 'All passed'}, ${lines.length} checks\n\n${lines.join('\n')}`;
document.title = failed ? `${failed} failed` : 'All passed';
