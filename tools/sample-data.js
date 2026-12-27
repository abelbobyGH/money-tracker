// Fills the app with made-up records for checking screens, then opens it. It replaces
// saved data on the address it runs from, so it refuses to run on the app's own address.
if (location.port !== '8095') throw new Error('Run this on port 8095 only');

const pad = (n) => String(n).padStart(2, '0');
const now = new Date();
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const inDays = (n) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a, b) => Math.round(a + rand() * (b - a));

const entries = [];
const add = (d, kind, rupees, category, method, note = '', more = {}) => {
  if (d > now) return;
  entries.push({ id: `s${entries.length}`, kind, amount: Math.round(rupees * 100), category, method, note, date: iso(d), created: d.getTime() + entries.length, ...more });
};
for (let back = 9; back >= 0; back--) {
  const day = (n) => new Date(now.getFullYear(), now.getMonth() - back, n);
  add(day(1), 'income', 22000, 'allowance', 'Bank');
  add(day(2), 'expense', 7500, 'rent', 'Bank', 'Hostel');
  if (back % 2) add(day(12), 'expense', between(600, 2600), 'shopping', 'Card');
  if (back % 3 === 0) add(day(18), 'expense', between(300, 1200), 'education', 'UPI', 'Books');
  for (let n = 1; n <= 28; n++) {
    if (rand() < 0.62) add(day(n), 'expense', between(30, 240), 'food', rand() < 0.75 ? 'UPI' : 'Cash', ['Lunch', 'Chai', '', 'Chai'][between(0, 3)]);
    if (rand() < 0.4) add(day(n), 'expense', between(15, 130), 'transport', rand() < 0.5 ? 'UPI' : 'Cash', ['Bus', 'Auto', 'Metro'][between(0, 2)]);
    if (rand() < 0.14) add(day(n), 'expense', between(120, 680) + 0.5, 'groceries', 'UPI');
    if (rand() < 0.07) add(day(n), 'expense', between(150, 600), 'fun', 'Card', 'Movie');
  }
}
const ago = (n) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
add(ago(1), 'expense', 300, 'food', 'UPI', 'Dinner at the beach', { trip: 't1', paid: 120000, payer: null, split: ['p1', 'p2', 'p3'].map((person) => ({ person, amount: 30000 })) });
add(ago(1), 'expense', 450, 'transport', 'UPI', 'Scooter', { trip: 't1', paid: 90000, payer: 'p2', split: [{ person: 'p2', amount: 45000 }] });
add(ago(2), 'expense', 1850, 'fun', 'Card', 'Hostel dorm', { trip: 't1' });

const data = {
  app: 'money-tracker', currency: 'INR', budget: 2000000, lastMethod: 'UPI', lastBackup: null, entries,
  categories: [],
  repeats: [
    { id: 'r1', kind: 'expense', amount: 29900, category: 'bills', method: 'UPI', note: 'Phone recharge', every: 'month', start: inDays(2), last: null },
    { id: 'r2', kind: 'expense', amount: 750000, category: 'rent', method: 'Bank', note: 'Hostel', every: 'month', start: inDays(6), last: null },
    { id: 'r3', kind: 'income', amount: 2200000, category: 'allowance', method: 'Bank', note: '', every: 'month', start: inDays(5), last: null },
    { id: 'r4', kind: 'expense', amount: 149900, category: 'fun', method: 'Card', note: 'Streaming', every: 'year', start: inDays(120), last: null },
  ],
  people: [{ id: 'p1', name: 'Anu' }, { id: 'p2', name: 'Ravi' }, { id: 'p3', name: 'Meera Krishnan' }, { id: 'p4', name: 'Joel' }],
  settlements: [{ id: 'x1', person: 'p3', way: 'in', amount: 30000, date: inDays(0), method: 'UPI', created: 1 }],
  goals: [
    { id: 'g1', name: 'Goa trip', target: 1500000, by: iso(new Date(now.getFullYear(), now.getMonth() + 5, 1)).slice(0, 7), moves: [{ id: 'm1', amount: 400000, date: inDays(-20) }] },
    { id: 'g2', name: 'New laptop', target: 6000000, by: null, moves: [] },
  ],
  trips: [{ id: 't1', name: 'Varkala' }],
  counts: { cash: { amount: 80000, date: inDays(-3), at: 1 }, bank: { amount: 1824050, date: inDays(-3), at: 1 } },
  transfers: [{ id: 'f1', to: 'cash', amount: 100000, date: inDays(-1), created: 1 }],
  upi: { id: 'test@upi', name: 'Test Person' },
};
localStorage.setItem('money-tracker', JSON.stringify(data));
location.href = '../web/';
