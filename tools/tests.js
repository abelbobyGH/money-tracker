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
const k = await import(`${at}lock.js`);
const sheets = await import(`${at}sheets.js`);
const { openCategory, openCategories } = await import(`${at}category.js`);
const { changeEntry, addRepeat } = await import(`${at}entry.js`);
const { pickFrom } = await import(`${at}menu.js`);
const { THEMES } = await import(`${at}themes.js`);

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

// ---- themes ----
s.commit((x) => { x.theme = 'coco'; x.mode = 'dark'; });
const themed = JSON.parse(s.backupText());
eq('a backup carries the theme', [s.readBackup(JSON.stringify(themed)).state.theme, s.readBackup(JSON.stringify(themed)).state.mode], ['coco', 'dark']);
delete themed.theme;
delete themed.mode;
eq('an older backup keeps the theme in use', [s.readBackup(JSON.stringify(themed)).state.theme, s.readBackup(JSON.stringify(themed)).state.mode], ['coco', 'dark']);
eq('an unknown theme is ignored', s.readBackup(JSON.stringify({ ...themed, theme: 'x"><b>', mode: 5 })).state.theme, 'backwater');
s.eraseAll();
eq('deleting everything keeps the theme', [s.state.theme, s.state.entries.length], ['coco', 0]);

// ---- locked backups ----
reset({ entries: [entry({ note: 'ചായ and a very private note', amount: 12345 })] });
const secret = 'കുടുക്ക piggy bank';
const file = await s.lockedBackup(secret);
const locked = s.lockOf(file);
eq('a locked backup shows nothing', ['private', '12345', 'entries', btoa('private').slice(0, 8)].filter((x) => file.includes(x)), []);
eq('the password opens it', s.readBackup(await k.unlock(locked, secret)).state.entries, s.state.entries);
eq('a stray space does not matter', (await k.unlock(locked, ` ${secret} `)) !== null, true);
eq('a wrong password does not', [await k.unlock(locked, 'Kudukka piggy bank'), await k.unlock(locked, '')], [null, null]);
eq('the same letters typed another way', await k.unlock(await k.lock('ok', 'caf\u00e9 1234'), 'cafe\u0301 1234'), 'ok');
const swapped = locked.data.slice(0, 40) + (locked.data[40] === 'A' ? 'B' : 'A') + locked.data.slice(41);
eq('a changed file does not open', await k.unlock({ ...locked, data: swapped }, secret), null);
const twin = s.lockOf(await s.lockedBackup(secret));
eq('two backups never look alike', [twin.salt === locked.salt, twin.iv === locked.iv, twin.data === locked.data], [false, false, false]);
eq('big files work', (await k.unlock(await k.lock('ab'.repeat(1500000), secret), secret))?.length, 3000000);
eq('other files are not locked backups', [s.backupText(), 'hello', '{}', '{"app":"money-tracker","locked":{"rounds":1e12,"salt":"a","iv":"a","data":"a"}}', '{"app":"other","locked":{}}'].map(s.lockOf), [null, null, null, null, null]);
const refusal = (text) => { try { return !s.readBackup(text); } catch (error) { return error.message.startsWith('That file is not'); } };
eq('a locked file is refused without its password', refusal(file), true);

// ---- hidden amounts ----
f.setHidden(true);
eq('hidden amounts look the same', [f.money(5), f.money(123456789), f.shortMoney(500), f.shortMoney(9e9)], ['₹••••', '₹••••', '•••', '•••']);
eq('real amounts stay available', f.realMoney(123456), '₹1,234.56');
f.setCurrency('AED');
eq('hidden in another currency', /^AED\s?••••$/.test(f.money(5)), true);
f.setCurrency('INR');
f.setHidden(false);
eq('shown again', f.money(5000), '₹50');
s.commit((x) => { x.hide = true; });
const shownFile = JSON.stringify({ ...JSON.parse(s.backupText()), hide: false });
eq('restoring keeps amounts hidden', s.readBackup(shownFile).state.hide, true);
eq('vibration is on for older records', s.readBackup(JSON.stringify({ ...JSON.parse(s.backupText()), buzz: undefined })).state.buzz, true);
s.commit((x) => { x.buzz = false; });
eq('restoring keeps vibration off', s.readBackup(shownFile).state.buzz, false);
s.commit((x) => { x.buzz = true; });
eq('a backup and an export keep the real amounts', [JSON.parse(s.backupText()).entries[0].amount, s.csvText().includes('123.45')], [12345, true]);

// ---- deleting everything ----
const DAMAGED = 'money-tracker-damaged';
localStorage.setItem('money-tracker', '{"entries": [broken');
s.reload();
eq('records that can’t be read are kept aside', localStorage.getItem(DAMAGED), '{"entries": [broken');
s.eraseAll();
eq('deleting everything leaves no spare copy', [localStorage.getItem(DAMAGED), Object.keys(localStorage)], [null, ['money-tracker']]);

// ---- one save for each sheet, and undo ----
{
  const people = [{ id: 'p1', name: 'Anu' }];
  const sheet = () => document.querySelector('.sheet[open]');
  const fill = (values) => { for (const [name, value] of Object.entries(values)) sheet().querySelector(`[name="${name}"]`).value = value; };
  // Taps Save three times in a row, faster than the sheet can close.
  const mash = () => { const save = sheet().querySelector('[type="submit"]'); for (let i = 0; i < 3; i++) save.click(); };
  const tapUndo = () => document.querySelector('#toast button').click();

  reset({ people, goals: [{ id: 'g', name: 'Trip', target: 5000, moves: [] }] });
  sheets.openSettle('p1', 'in'); fill({ amount: '50' }); mash();
  sheets.openGoalMove('g', 'in'); fill({ amount: '20' }); mash();
  sheets.openTransfer('cash'); fill({ amount: '30' }); mash();
  sheets.openGoal(null); fill({ name: 'Bike', target: '900' }); mash();
  sheets.openTrip(null, () => {}); fill({ name: 'Munnar' }); mash();
  openCategory(null, 'expense'); fill({ name: 'Pets' }); mash();
  addRepeat(); fill({ amount: '90' }); sheet().querySelector('[name="category"]').click(); mash();
  eq('many taps on Save add one of each', [s.state.settlements.length, s.state.goals[0].moves.length, s.state.transfers.length, s.state.goals.length, s.state.trips.length, s.state.categories.filter((x) => x.name === 'Pets').length, s.state.repeats.length], [1, 1, 1, 2, 1, 1, 1]);

  sheets.changeSettlement(s.state.settlements[0].id); fill({ amount: '75' }); mash();
  eq('a payment can be changed', s.state.settlements.map((x) => x.amount), [7500]);

  const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, sorted(x[key])])) : x);
  const now = () => JSON.stringify(sorted(s.state));
  reset({ people, trips: [{ id: 't', name: 'Goa' }], activeTrip: 't', goals: [{ id: 'g', name: 'Trip', target: 5000, moves: [{ id: 'm', amount: 100, date: t }] }, { id: 'h', name: 'Bike', target: 9000 }],
    settlements: [{ id: 'x', person: 'p1', way: 'in', amount: 500, date: t, method: 'UPI', created: 1 }], transfers: [{ id: 'y', to: 'cash', amount: 700, date: t, created: 1 }],
    repeats: [rule({ category: 'food' })], entries: [entry({ trip: 't' }), entry({ category: 'other' }), entry({ category: 'food' })] });
  const whole = now();
  const undone = {};
  for (const [name, open, press] of [
    ['payment', () => sheets.changeSettlement('x'), '[data-remove]'], ['cash move', () => sheets.changeTransfer('y'), '[data-remove]'],
    ['goal', () => sheets.openGoal('g'), '[data-remove]'], ['trip', () => sheets.openTrip('t'), '[data-remove]'],
    ['category', () => openCategory('fun'), '[data-delete]'], ['entry', () => changeEntry(s.state.entries.at(-1).id), '[data-delete]'],
  ]) {
    open();
    sheet().querySelector(press).click();
    const gone = now() !== whole && !sheet();
    tapUndo();
    undone[name] = [gone, now() === whole];
  }
  eq('deleting asks nothing, and undo puts everything back', undone, Object.fromEntries(Object.keys(undone).map((name) => [name, [true, true]])));
  openCategory('food'); sheet().querySelector('[data-delete]').click();
  const asked = [[...document.querySelectorAll('.sheet[open]')].length, now() === whole];
  const drop = document.querySelector('.drop[open]');
  drop.querySelector('[value="transport"]').click(); drop.querySelector('[type="submit"]').click();
  const at = () => [s.state.entries.map((x) => x.category), s.state.repeats[0].category, !!s.category('food')];
  eq('a category with entries asks where they go', [asked, at(), !!sheet()], [[2, true], [['transport', 'other', 'transport'], 'transport', false], false]);
  tapUndo();
  eq('and undo puts them back', now() === whole, true);
  sheets.openTrip('t'); sheet().querySelector('[data-remove]').click();
  s.commit((x) => { x.entries.push(entry({ note: 'added meanwhile' })); });
  tapUndo();
  eq('undo keeps what was added meanwhile', [s.state.trips.length, s.state.entries.length, s.state.entries.at(-1).note], [1, 4, 'added meanwhile']);
  document.getElementById('toast').textContent = '';
  history.replaceState(null, '', location.pathname);
}

// ---- the menu that finds anything ----
{
  const things = [{ name: 'Add an entry', more: 'new' }, { name: 'Budget and categories', more: 'limits' }, { name: 'Anu' }, { name: 'Jos\u00e9' }, { name: 'മീര' }, { name: 'New savings goal', more: 'add' }];
  eq('finds by the start of any word', ['an', 'bud cat', 'jose', 'മീ', 'limit', 'goal new', 'udget', 'add'].map((x) => pickFrom(things, x).map((y) => y.name)),
    [['Anu'], ['Budget and categories'], ['Jos\u00e9'], ['മീര'], ['Budget and categories'], ['New savings goal'], [], ['Add an entry', 'New savings goal']]);
}

// ---- categories and their icons ----
{
  const { ICON_GROUPS, CATEGORY_ICONS, IDEAS, iconFor } = await import(`${at}category-icons.js`);
  const { icon } = await import(`${at}icons.js`);
  const sheet = () => [...document.querySelectorAll('.sheet[open]')].at(-1);
  const all = ICON_GROUPS.flatMap(([, icons]) => icons);
  const words = all.flatMap((x) => x[2].split(' '));
  eq('every icon has a drawing, a name and a place of its own', [new Set(CATEGORY_ICONS).size, new Set(all.map((x) => x[1])).size, all.filter(([id]) => id !== 'dots' && icon(id).includes('M6 12h.01M12 12h.01M18')).map((x) => x[0])], [all.length, all.length, []]);
  eq('no word asks for two icons', words.filter((w, i) => words.indexOf(w) !== i), []);
  eq('every idea has an icon', [...IDEAS.expense, ...IDEAS.income].filter((name) => !iconFor(name)), []);
  eq('icons saved before there were groups are still there', ['food', 'cup', 'basket', 'bus', 'fuel', 'plane', 'bolt', 'phone', 'house', 'bag', 'heart', 'book', 'ticket', 'people', 'gift', 'work', 'wallet', 'percent', 'refund', 'dots'].filter((x) => !CATEGORY_ICONS.includes(x)), []);
  eq('an icon from a name', ['Dog food', 'Wi-Fi', 'PETROL', 'Amma', 'Xyz', ''].map(iconFor), ['paw', 'wifi', 'fuel', 'person', null, null]);

  reset({ entries: [entry({ category: 'fun' })] });
  const type = (name) => { const box = sheet().querySelector('[name="name"]'); box.value = name; box.dispatchEvent(new Event('input', { bubbles: true })); };
  const chosen = () => sheet().querySelector('[name="icon"]:checked').value;
  openCategory(null, 'expense');
  const seen = [chosen()];
  type('Dog food'); seen.push(chosen());
  sheet().querySelector('[value="star"]').click(); type('Petrol'); seen.push(chosen());
  sheet().querySelector('[data-idea="Gym"]').click(); seen.push(chosen());
  sheet().querySelector('[type="submit"]').click();
  eq('the icon follows the name until one is picked', [seen, s.state.categories.at(-8).name, s.state.categories.at(-8).icon], [['tag', 'paw', 'star', 'gym'], 'Gym', 'gym']);

  openCategories();
  const rows = () => [...sheet().querySelectorAll('[data-change]')].map((x) => x.dataset.change);
  const first = rows();
  sheet().querySelector('[data-drop="rent"]').click();
  const without = rows();
  sheet().querySelector('[data-back]').click();
  eq('the list deletes one with nothing in it, and puts it back in its place', [without, rows(), sheet().querySelector('[data-drop="other"]')], [first.filter((x) => x !== 'rent'), first, null]);
  sheet().querySelector('[value="income"]').click();
  eq('and shows income ones too', rows()[0], 'salary');
  sheet().close();

  changeEntry(s.state.entries[0].id);
  s.commit((x) => { x.categories = x.categories.filter((c) => c.id !== 'fun'); x.entries[0].category = 'food'; });
  document.dispatchEvent(new Event('data-changed'));
  eq('an open entry follows its category when that is deleted', sheet().querySelector('[name="category"]:checked').value, 'food');
  sheet().close();
}

// ---- every script is kept for use without internet, and fetched early ----
{
  const textOf = async (file) => (await fetch(`../web/${file}`)).text();
  const page = await textOf('index.html');
  const kept = [...(await textOf('sw.js?text')).matchAll(/'js\/([\w-]+\.js)'/g)].map((x) => x[1]);
  const early = [...page.matchAll(/modulepreload" href="js\/([\w-]+\.js)"/g)].map((x) => x[1]);
  const used = new Set();
  const follow = async (name) => {
    if (used.has(name)) return;
    used.add(name);
    const code = await textOf(`js/${name}`);
    await Promise.all([...code.matchAll(/from '\.\/([\w-]+\.js)'/g)].map((x) => follow(x[1])));
  };
  await follow('app.js');
  eq('no fixed color for the strip under the app on Android', 'theme_color' in JSON.parse(await textOf('manifest.webmanifest')), false);
  eq('no script is missing from the offline copy', [...used].filter((x) => !kept.includes(x)), []);
  // Pictures, icons and the font stay on the phone from one version to the next. If this fails, one
  // of them changed: raise the number in PICTURES in sw.js, and put the new number and mark here.
  const worker = await textOf('sw.js?text');
  const pictures = [...worker.match(/PICTURE_FILES = \[(.*?)\];/s)[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  const hex = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const marks = await Promise.all(pictures.map(async (file) => file + await hex(await (await fetch(`../web/${file}`)).arrayBuffer())));
  eq('changed pictures reach phones', [worker.match(/money-tracker-pictures-(\d+)/)[1], (await hex(new TextEncoder().encode(marks.join('')))).slice(0, 16)], ['1', '6140655887267db5']);
  // The stickers that come with a theme: the same, with STICKERS.
  const { pack, sticker } = await import(`${at}mascots.js`);
  const lazy = THEMES.filter((x) => x.id !== 'coco').flatMap((x) => pack(x.id));
  const stamps = await Promise.all(lazy.map(async (file) => file + await hex(await (await fetch(`../web/${file}`)).arrayBuffer())));
  eq('changed stickers reach phones', [worker.match(/money-tracker-stickers-(\d+)/)[1], (await hex(new TextEncoder().encode(stamps.join('')))).slice(0, 16)], ['1', 'f93f463def359c02']);
  eq('every theme is ready to be picked without internet', THEMES.filter((x) => !pictures.includes(pack(x.id)[0])), []);
  const wrong = await Promise.all(THEMES.flatMap((x) => pack(x.id).map(async (file) => {
    const image = new Image();
    image.src = `../web/${file}`;
    await image.decode();
    const size = sticker(file.match(/(\w+)\.webp/)[1], x.id).match(/width="(\d+)" height="(\d+)"/).slice(1).map(Number);
    return size[0] === image.naturalWidth && size[1] === image.naturalHeight ? '' : file;
  })));
  eq('stickers have the sizes the app expects', wrong.filter(Boolean), []);
  eq('no script is fetched late, or for nothing', [[...used].filter((x) => x !== 'app.js' && !early.includes(x)), early.filter((x) => !used.has(x))], [[], []]);
}

// ---- long searches ----
reset();
{
  const { view, historyList, PAGE } = await import(`${at}screens.js`);
  s.commit((x) => {
    for (let i = 0; i < 500; i++) x.entries.push({ id: `long${i}`, kind: 'expense', amount: 100, category: 'food', method: 'Cash', note: 'Chai', date: f.shiftDay('2026-01-01', Math.floor(i / 7)), created: i });
  });
  const rows = (html) => [...html.matchAll(/data-entry="(\w+)"/g)].map((x) => x[1]);
  Object.assign(view, { query: 'chai', category: '', shown: 0 });
  const first = historyList();
  eq('a long search starts with one page of whole days', [rows(first).length >= PAGE && rows(first).length < PAGE + 7, first.includes('500 found') && first.includes('Show more')], [true, true]);
  view.shown = 1000;
  const all = historyList();
  eq('and can show every match once', [new Set(rows(all)).size, rows(all).length, all.includes('Show more')], [500, 500, false]);
  Object.assign(view, { query: '', shown: 0 });
}

// ---- removing a friend ----
reset();
s.commit((x) => {
  x.people.push({ id: 'f1', name: 'Anjali' }, { id: 'f2', name: 'Bony' });
  x.settlements.push({ id: 's1', person: 'f2', way: 'in', amount: 100, date: t, method: 'Cash', created: 1 });
  x.bill = { place: '', date: null, items: [], charges: [], total: null, people: ['me', 'f1'], others: [], text: '', payer: 'me', read: false };
});
eq('removing a friend takes them off the open bill too', [sheets.removeFriend('f1'), s.state.people.map((x) => x.id), s.state.bill.people], [true, ['f2'], ['me']]);
eq('a friend with payments stays', [sheets.removeFriend('f2'), s.state.people.length], [false, 1]);
{
  const { isOrder } = await import(`${at}who.js`);
  eq('a sentence in the box for names is noticed', ['I had oklahoma and chicken', 'Rahul shared the fries', 'Anjali', 'Meera Krishnan', 'Mary Ann Joseph'].map(isOrder), [true, true, false, false, false]);
}

// ---- the tour ----
{
  const { STEPS, LINES, isNew } = await import(`${at}tour.js`);
  eq('every animal has a line for every step', THEMES.map((x) => LINES[x.id].filter(Boolean).length), THEMES.map(() => STEPS.length));
  reset();
  // What the examples show has to be what the app does.
  const line = p.parseLine('chai 20 cash');
  eq('the line in the tour', [line.amount, s.category(line.category).name, line.method, line.note], [2000, 'Eating out', 'Cash', 'Chai']);
  const { readWho } = await import(`${at}who.js`);
  const { shareBill } = await import(`${at}bill.js`);
  const bill = { items: [['Dosa', 2, 24000], ['Coffee', 2, 8000], ['Meals', 1, 18000]].map(([name, qty, amount], i) => ({ id: `t${i}`, name, qty, amount })), charges: [], total: null };
  eq('the bill in the tour', shareBill(bill, readWho('Anu and I had dosa and coffee, Jose had the meals', bill.items, ['me']).claims).people.map((x) => x.total).sort(), [16000, 16000, 18000]);
  eq('the tour opens by itself for new people', isNew(), true);
  reset({ toured: true });
  eq('but only once', [isNew(), s.eraseAll(), isNew()], [false, true, false]);
  reset({ entries: [entry({})] });
  eq('and not for someone with entries', isNew(), false);
}

// ---- the streak ----
{
  const { streak, keepDay, bestIn } = await import(`${at}streak.js`);
  const made = (day, o = {}) => entry({ date: day, created: new Date(`${day}T12:00`).getTime(), ...o });
  const monday = f.shiftDay(t, -f.weekday(t) - 7); // last week's
  const on = (...days) => reset({ entries: days.map((d) => made(f.shiftDay(monday, d))) });
  const past = [...Array(7 + f.weekday(t)).keys()]; // every day from then to yesterday
  on(...past);
  eq('today can still be added', [streak().count, streak().done], [past.length, false]);
  s.commit((x) => { x.days.push(t); });
  eq('a day with nothing spent counts', [streak().count, streak().done], [past.length + 1, true]);
  on(...past.filter((d) => d !== 2));
  eq('one missed day a week is free, and adds nothing', [streak().count, streak().runs.get(f.shiftDay(monday, 2))], [past.length - 1, 'free']);
  on(...past.filter((d) => d !== 2 && d !== 4));
  eq('a second one ends the run', [streak().count, streak().best], [past.length - 5, Math.max(3, past.length - 5)]);
  on(...past.filter((d) => d !== 6 && d !== 7));
  eq('each week has a free day of its own', streak().count, past.length > 7 ? past.length - 2 : 6);
  reset({ entries: [made(t, { date: ago(1) }), entry({ date: ago(2) }), made(ago(1), { id: 'r-q-1' })] });
  eq('days come from when an entry was made, not its date, and not from repeats', [streak().count, [...streak().runs.keys()]], [1, [t]]);
  reset({ entries: [made(ago(1)), made(t)] });
  s.commit((x) => { const [e] = x.entries; x.entries = x.entries.slice(1); keepDay(x, e); });
  eq('deleting an old entry keeps the streak', streak().count, 2);
  eq('a backup keeps those days', s.readBackup(s.backupText()).state.days, [ago(1)]);
  eq('damaged days are left out', s.readBackup(JSON.stringify({ app: 'money-tracker', entries: [], days: ['2026-02-31', 5, t, t], story: 'x' })).state.days, [t]);
  eq('the best run in a month', bestIn(f.monthOf(t)) >= 1, true);
  const { openStreak } = await import(`${at}streak.js`);
  reset({ entries: [made(ago(1))] });
  openStreak();
  document.querySelector('.streak [data-nothing]').click();
  eq('nothing spent today can be tapped in the streak', [streak().count, streak().done, !!document.querySelector('.sheet[open]')], [2, true, false]);
  openStreak();
  eq('and is not offered once today is in', !!document.querySelector('.streak[open] [data-nothing]'), false);
  document.querySelector('.streak[open]').close();
  reset();
  eq('no entries, no streak', [streak().count, streak().best], [0, 0]);
}

// ---- the forecast and the story, on made-up days ----
{
  const RealDate = Date;
  const travel = (iso) => {
    const shift = new RealDate(`${iso}T12:00`).getTime() - RealDate.now();
    globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [RealDate.now() + shift])); } static now() { return RealDate.now() + shift; } };
  };
  try {
    const { forecast, roughly, waiting, forecastCard, openForecast } = await import(`${at}forecast.js`);
    const { storyFacts, cards, hasStory, storyText, openStory, lines: said } = await import(`${at}story.js`);
    const spend = (from, to, amount) => [...Array(to - from + 1).keys()].map((i) => entry({ date: `2026-11-${String(from + i).padStart(2, '0')}`, amount }));
    travel('2026-11-10');
    const plain = spend(1, 10, 50000);
    reset({ budget: 2000000, entries: plain });
    const f1 = forecast();
    eq('the forecast keeps to the pace so far', [f1.pace, f1.rest, f1.total, f1.gap], [50000, 20, 1500000, -500000]);
    reset({ budget: 2000000, entries: [...plain, entry({ date: '2026-11-02', amount: 900000, category: 'rent' })] });
    eq('rent does not change the pace', [forecast().pace, forecast().total], [50000, 2400000]);
    reset({ budget: 2000000, entries: plain, repeats: [rule({ amount: 100000, start: '2026-11-20' })] });
    eq('bills to come are added once', [forecast().bills, forecast().total], [100000, 1600000]);
    reset({ entries: spend(1, 9, 50000) });
    eq('a day with nothing bought yet is still to come, and no budget is needed', [forecast().pace, forecast().rest, forecast().gap], [50000, 21, null]);
    travel('2026-11-28');
    reset({ entries: spend(26, 28, 50000) });
    eq('someone who began this week has the pace of this week', [forecast().pace, forecast().rest, forecast().total], [50000, 2, 250000]);
    reset({ entries: [...spend(27, 28, 50000), entry({ date: '2026-10-20' })] });
    eq('it says how many days it waits for', [forecast(), waiting().when, waiting().have], [null, 'Ready after 1 more day with spending', 2]);
    eq('and shows on Home while it waits', forecastCard().includes('See why'), true);
    eq('the story says when it comes', storyText(), 'November’s comes on 1 December');
    for (const [open, label] of [[openForecast, 'Month-end forecast'], [() => openStory('2026-10'), 'Monthly story']]) {
      open();
      eq(`${label} opens before it is ready`, document.querySelector('.sheet[open]')?.getAttribute('aria-label'), label);
      document.querySelector('.sheet[open]').close();
    }
    travel('2026-11-29');
    reset({ entries: spend(29, 29, 50000) });
    eq('it promises nothing the month has no days left for', [waiting().when, waiting().have], ['It starts on 5 December', null]);
    travel('2026-11-30');
    reset({ entries: spend(1, 30, 50000) });
    eq('nor on the last day', [forecast(), waiting().when], [null, 'It starts on 5 December']);
    travel('2026-11-04');
    reset({ entries: spend(1, 4, 50000) });
    eq('too early to tell', [forecast(), waiting().when], [null, 'It starts on 5 November']);
    eq('round amounts', [roughly(184300), roughly(43700), roughly(120)], [180000, 44000, 1000]);

    travel('2026-12-03');
    reset({ budget: 2000000, entries: [...spend(1, 6, 100000), entry({ date: '2026-11-08', amount: 300000, category: 'shopping' }), entry({ date: '2026-10-08', amount: 400000 })],
      goals: [{ id: 'g', name: 'Trip', target: 1000, by: null, moves: [{ id: 'm', amount: 500, date: '2026-11-09' }] }] });
    const facts = storyFacts('2026-11');
    eq('the facts of a month', [facts.spent, facts.kept, facts.day, facts.then, facts.quiet, facts.goals[0].share], [900000, true, '2026-11-08', 400000, 23, 50]);
    eq('its title says the share', cards(facts)[1].title, 'Two thirds of it went on eating out');
    eq('six cards', cards(facts).length, 6);
    eq('nothing shared has an amount in it', said(facts).some((x) => x.join(' ').includes(f.symbol())), false);
    eq('no story for this month, or an empty one', [hasStory('2026-12'), hasStory('2026-10'), hasStory('2026-11')], [false, false, true]);
  } finally { globalThis.Date = RealDate; }
}

// ---- splitting a bill by what each person had ----
reset();
await (await import('./tests-bill.js')).billTests(eq);

// ---- found by the audit in December 2026 ----
{
  const said = (line) => { const x = p.parseLine(line); return [x.date === t, x.amount, x.note]; };
  eq('words that start like a month are not dates', ['2 marker 40', '2 mayo 90', '5 decaf 100'].map(said), [[true, 4000, '2 marker'], [true, 9000, '2 mayo'], [true, 10000, '5 decaf']]);
  eq('whole and short month names still are', ['3 jan 40 milk', '3 january 40 milk', '3 sept 40 milk'].map((x) => p.parseLine(x).date.slice(5)), ['01-03', '01-03', '09-03']);

  reset();
  const [waiting] = b.readStatement(`Date,Description,Debit,Credit\n${t},AMAZON,777.00,`).found;
  s.commit((x) => { x.categories = x.categories.filter((y) => y.id !== waiting.category); });
  s.commit((x) => b.addRows(x, [waiting]));
  eq('a statement row whose category was deleted goes to Other', [waiting.category, s.state.entries[0].category], ['shopping', 'other']);

  s.commit((x) => Object.assign(x, { hide: true, buzz: false, keys: false }));
  s.eraseAll();
  eq('deleting everything keeps the settings', [s.state.entries.length, s.state.hide, s.state.buzz, s.state.keys], [0, true, false, false]);
  reset({ keys: true });
  eq('a backup does not change them either', [s.state.keys, s.readBackup(JSON.stringify({ app: 'money-tracker', entries: [] })).state.buzz], [false, false]);
  s.commit((x) => Object.assign(x, { hide: false, buzz: true, keys: true }));

  const { addEntry } = await import(`${at}entry.js`);
  const { toast } = await import(`${at}ui.js`);
  const top = () => [...document.querySelectorAll('.sheet[open]')].at(-1);
  const bar = document.getElementById('toast');
  const named = { id: 'new-trip', name: 'Madurai' };
  let saved = null;
  const open = () => addEntry({ ...entry({ id: 'line', category: 'food' }), trip: named.id }, { newTrip: named, closed: (x) => { saved = x; } });
  const closed = () => new Promise((done) => { setTimeout(done, 50); });
  open();
  toast('Deleted', { label: 'Undo', run() {} });
  eq('a message shows in the sheet on top, where it can be tapped', bar.parentElement === top(), true);
  top().close();
  await closed();
  eq('and moves back to the page with it', [bar.parentElement === document.body, bar.classList.contains('show'), saved, s.state.trips.length], [true, true, false, 0]);
  open();
  top().querySelector('[type="submit"]').click();
  await closed();
  eq('a trip named in a line is made with its entry', [saved, s.state.trips, s.state.entries[0].trip, 'newTrip' in s.state.entries[0]], [true, [named], 'new-trip', false]);

  sheets.openTrip('new-trip');
  eq('a sheet with Delete also has Cancel', [!!top().querySelector('[data-remove]'), top().querySelector('[data-close]')?.textContent], [true, 'Cancel']);
  top().close();
  await closed();
  eq('each day of the calendar is read out with its date', c.calendar(t.slice(0, 7), '').includes(`${f.fullDay(t)}, today: `), true);
}

localStorage.clear();
document.getElementById('result').textContent = `${failed ? `${failed} FAILED` : 'All passed'}, ${lines.length} checks\n\n${lines.join('\n')}`;
document.title = failed ? `${failed} failed` : 'All passed';
