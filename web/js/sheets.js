// Small forms: friends, settling up, goals, trips and account balances.

import { state, person, trip, newId, isUpiId, fallbackCategory, METHODS } from './store.js';
import { money, today, monthOf, shiftMonth, monthName, parseAmount, isRealDate, dayInText } from './format.js';
import { owedBy, hasHistory, expected } from './ledger.js';
import { amountField, textField, dateField, selectField, openForm } from './fields.js';
import { esc, openSheet, save, ask, toast } from './ui.js';
import { qrSvg } from './qr.js';

const methodField = (value) => selectField('method', 'How', METHODS.map((m) => [m, m]), value);

// Names a friend or a trip. `list` is where it lives in the saved data.
function openName({ list, id, title, label, hint = '', remove, onRemove, done = () => {} }) {
  const existing = state[list].find((x) => x.id === id);
  openForm({
    title,
    body: textField('name', label, existing?.name, { hint }),
    remove: existing ? remove : '',
    focus: 'name',
    onRemove,
    onSubmit: ({ name }) => {
      const value = name.value.trim();
      if (!value) return 'Type a name first.';
      if (state[list].some((x) => x.id !== id && x.name.toLowerCase() === value.toLowerCase())) return `You already have ${value}.`;
      const next = id || newId();
      const ok = save((s) => {
        const item = s[list].find((x) => x.id === next);
        if (item) item.name = value;
        else s[list].push({ id: next, name: value });
      });
      if (ok) done(next);
      return ok;
    },
  });
}

// ---- friends ----

export const openPerson = (id, done) => openName({
  list: 'people',
  id,
  title: id ? 'Change friend' : 'Add a friend',
  label: 'Name',
  hint: 'Only you see this. Nothing is sent to them.',
  // Someone with shared bills can't be removed without changing what those bills cost.
  remove: id && !hasHistory(id) ? 'Remove' : '',
  onRemove: () => {
    location.hash = '#/friends';
    return save((s) => { s.people = s.people.filter((p) => p.id !== id); });
  },
  done,
});

export function openSettle(id, way) {
  const { name } = person(id);
  const owed = owedBy(id);
  const suggested = way === 'in' ? Math.max(0, owed) : Math.max(0, -owed);
  openForm({
    title: way === 'in' ? `${name} paid you` : `You paid ${name}`,
    intro: suggested ? '' : way === 'in' ? 'Use this for money they lent you too.' : 'Use this for money you lent them too.',
    body: amountField('amount', 'Amount', suggested, 'This changes what is owed, not your spending.')
      + methodField(state.lastMethod) + dateField('date', 'Date', today()),
    onSubmit: ({ amount, method, date }) => {
      const value = parseAmount(amount.value);
      if (!value) return 'Enter an amount first.';
      if (!isRealDate(date.value)) return 'Pick a date.';
      const ok = save((s) => {
        s.settlements.push({ id: newId(), person: id, way, amount: value, date: date.value, method: method.value, created: Date.now() });
      });
      if (ok) {
        const left = owedBy(id);
        toast(!left ? `You and ${name} are settled up` : left > 0 ? `${name} still owes you ${money(left)}` : `You owe ${name} ${money(-left)}`);
      }
      return ok;
    },
  });
}

export async function deleteSettlement(id) {
  const s = state.settlements.find((x) => x.id === id);
  const { name } = person(s.person);
  const sure = await ask({
    title: 'Delete this payment?',
    body: `${s.way === 'in' ? `${name} paid you` : `You paid ${name}`} ${money(s.amount)}, ${dayInText(s.date)}. What is owed goes back to what it was before.`,
    yes: 'Delete',
    danger: true,
  });
  if (sure && save((x) => { x.settlements = x.settlements.filter((y) => y.id !== id); })) toast('Payment deleted');
}

export function openUpi(done = () => {}) {
  openForm({
    title: 'Your UPI ID',
    intro: 'It goes into the QR code so a friend’s payment reaches you. It stays on this phone.',
    body: textField('upi', 'UPI ID', state.upi.id, { max: 97, hint: 'Like name@bank. Your UPI app shows it on your profile.', extra: 'inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false"' })
      + textField('name', 'Your name', state.upi.name, { max: 40 }),
    remove: state.upi.id ? 'Remove' : '',
    onRemove: () => save((s) => { s.upi = { id: '', name: '' }; }),
    onSubmit: ({ upi, name }) => {
      const id = upi.value.trim();
      if (!isUpiId(id)) return 'That does not look like a UPI ID. It should be like name@bank.';
      if (!name.value.trim()) return 'Type your name, so your friend can see who they are paying.';
      const ok = save((s) => { s.upi = { id, name: name.value.trim() }; });
      if (ok) done();
      return ok;
    },
  });
}

export const upiLink = (amount) => `upi://pay?pa=${state.upi.id}&pn=${encodeURIComponent(state.upi.name)}`
  + `&am=${(amount / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent('Shared bill')}`;

export function openQr(id) {
  if (!state.upi.id) {
    openUpi(() => openQr(id));
    return;
  }
  const { name } = person(id);
  const owed = owedBy(id);
  const dialog = openSheet(`
    <h2>${esc(name)} can scan this to pay ${money(owed)}</h2>
    <p>Any UPI app works. Check that it shows ${esc(state.upi.name)} before they pay.</p>
    <div class="qr">${qrSvg(upiLink(owed), `UPI QR code for ${money(owed)}`)}</div>
    <p class="qr-id">${esc(state.upi.id)} <button type="button" class="link" data-change>Change</button></p>
    <div class="sheet-actions">
      <button type="button" class="button quiet" data-close>Close</button>
      <button type="button" class="button" data-paid>They paid</button>
    </div>`, { label: `UPI QR code for ${name}`, className: 'small' });
  dialog.querySelector('[data-paid]').addEventListener('click', () => { dialog.close(); openSettle(id, 'in'); });
  dialog.querySelector('[data-change]').addEventListener('click', () => { dialog.close(); openUpi(() => openQr(id)); });
}

export async function remind(id) {
  const { name } = person(id);
  const text = `Hi ${name}, you owe me ${money(owedBy(id))} for our shared bills.${state.upi.id && state.currency === 'INR' ? ` My UPI ID is ${state.upi.id}.` : ''}`;
  if (navigator.share) {
    try { await navigator.share({ text }); } catch { /* they closed the share menu */ }
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Reminder copied. Paste it into a message.');
  } catch {
    toast('This browser can’t share or copy the reminder.');
  }
}

// ---- trips ----

export const openTrip = (id, done) => openName({
  list: 'trips',
  id,
  title: id ? 'Change trip or event' : 'New trip or event',
  label: 'Name',
  hint: 'Like Goa, or College fest.',
  remove: 'Delete',
  onRemove: async () => {
    const used = state.entries.filter((e) => e.trip === id).length;
    const sure = await ask({
      title: `Delete ${trip(id).name}?`,
      body: used ? `Its ${used} ${used === 1 ? 'entry stays' : 'entries stay'} in your history, without the trip.` : 'No entries use it.',
      yes: 'Delete',
      danger: true,
    });
    if (!sure) return false;
    location.hash = '#/trips';
    return save((s) => {
      s.trips = s.trips.filter((t) => t.id !== id);
      if (s.activeTrip === id) s.activeTrip = null;
      for (const e of s.entries) if (e.trip === id) delete e.trip;
    });
  },
  done,
});

// ---- goals ----

export function openGoal(id) {
  const goal = state.goals.find((g) => g.id === id);
  const start = monthOf(today());
  const months = [...Array(60).keys()].map((n) => shiftMonth(start, n));
  if (goal?.by && !months.includes(goal.by)) months.unshift(goal.by);
  openForm({
    title: goal ? 'Change goal' : 'New savings goal',
    body: textField('name', 'What for', goal?.name, { max: 40 })
      + amountField('target', 'How much', goal?.target)
      + selectField('by', 'By when', [['', 'No date'], ...months.map((m) => [m, monthName(m)])], goal?.by || ''),
    focus: goal ? '' : 'name',
    remove: goal ? 'Delete' : '',
    onRemove: async () => {
      const sure = await ask({ title: `Delete ${goal.name}?`, body: 'The goal and its record of what you put aside will be deleted. This cannot be undone.', yes: 'Delete goal', danger: true });
      return sure && save((s) => { s.goals = s.goals.filter((g) => g.id !== id); });
    },
    onSubmit: ({ name, target, by }) => {
      const value = { name: name.value.trim(), target: parseAmount(target.value), by: by.value || null };
      if (!value.name) return 'Say what you are saving for.';
      if (!value.target) return 'Enter how much you need.';
      return save((s) => {
        const existing = s.goals.find((g) => g.id === id);
        if (existing) Object.assign(existing, value);
        else s.goals.push({ id: newId(), ...value, moves: [] });
      });
    },
  });
}

export function openGoalMove(id, way) {
  const goal = state.goals.find((g) => g.id === id);
  const saved = goal.moves.reduce((n, m) => n + m.amount, 0);
  openForm({
    title: way === 'in' ? `Put aside for ${goal.name}` : `Take out of ${goal.name}`,
    body: amountField('amount', 'Amount', 0, way === 'in' ? 'Savings do not count as spending.' : `${money(saved)} is put aside now.`),
    focus: 'amount',
    onSubmit: ({ amount }) => {
      const value = parseAmount(amount.value);
      if (!value) return 'Enter an amount first.';
      if (way === 'out' && value > saved) return `Only ${money(saved)} is put aside.`;
      const ok = save((s) => {
        s.goals.find((g) => g.id === id).moves.push({ id: newId(), amount: way === 'in' ? value : -value, date: today() });
      });
      if (ok && way === 'in' && saved < goal.target && saved + value >= goal.target) toast(`You reached your goal for ${goal.name}!`);
      return ok;
    },
  });
}

// ---- cash and bank ----

const ACCOUNT = { cash: 'cash', bank: 'bank balance' };

export function openCount(which) {
  const before = expected(which);
  openForm({
    title: which === 'cash' ? 'Count your cash' : 'Check your bank balance',
    intro: before === null ? '' : `It should be ${money(before)}.`,
    body: amountField('amount', which === 'cash' ? 'What you have now' : 'What your bank app shows', 0),
    focus: 'amount',
    onSubmit: ({ amount }) => {
      if (!amount.value) return 'Enter an amount, or 0 if there is nothing.';
      settleCount(which, parseAmount(amount.value), before);
      return true;
    },
  });
}

async function settleCount(which, actual, before) {
  const gap = before === null ? 0 : actual - before;
  let record = false;
  if (gap) {
    record = await ask({
      title: `${money(Math.abs(gap))} ${gap < 0 ? 'less' : 'more'} than expected`,
      body: gap < 0
        ? 'You probably forgot to record some spending. Add it as one entry under Other? You can change it later.'
        : 'You probably forgot to record some money you received. Add it as one entry under Other? You can change it later.',
      yes: 'Add it',
      no: 'Just update',
    });
  }
  const now = Date.now();
  const kind = gap < 0 ? 'expense' : 'income';
  const ok = save((s) => {
    if (record) {
      s.entries.push({
        id: newId(), kind, amount: Math.abs(gap), category: fallbackCategory(kind), date: today(),
        method: which === 'cash' ? 'Cash' : 'Bank', note: 'Not recorded earlier', created: now - 1,
      });
    }
    s.counts[which] = { amount: actual, date: today(), at: now };
  });
  if (ok) toast(gap || before === null ? `Your ${ACCOUNT[which]} is set to ${money(actual)}` : 'It matches exactly');
}

export function openTransfer(to) {
  openForm({
    title: to === 'cash' ? 'Took out cash' : 'Paid in cash',
    body: amountField('amount', 'Amount', 0, 'This moves money between cash and bank. It is not spending.') + dateField('date', 'Date', today()),
    focus: 'amount',
    onSubmit: ({ amount, date }) => {
      const value = parseAmount(amount.value);
      if (!value) return 'Enter an amount first.';
      if (!isRealDate(date.value)) return 'Pick a date.';
      return save((s) => { s.transfers.push({ id: newId(), to, amount: value, date: date.value, created: Date.now() }); });
    },
  });
}

export async function deleteTransfer(id) {
  const t = state.transfers.find((x) => x.id === id);
  const sure = await ask({ title: `Delete this ${money(t.amount)} move?`, body: `${t.to === 'cash' ? 'Took out cash' : 'Paid in cash'}, ${dayInText(t.date)}.`, yes: 'Delete', danger: true });
  if (sure) save((s) => { s.transfers = s.transfers.filter((x) => x.id !== id); });
}
