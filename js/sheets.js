// Small forms: friends, settling up, goals, trips and account balances.

import { state, person, trip, addOnce, takeOut, newId, isUpiId, fallbackCategory, METHODS, backupText, lockedBackup } from './store.js';
import { money, realMoney, today, monthOf, shiftMonth, monthName, parseAmount, isRealDate } from './format.js';
import { owedBy, hasHistory, expected } from './ledger.js';
import { amountField, textField, dateField, selectField, openForm } from './fields.js';
import { esc, openSheet, save, saveWithUndo, ask, share, toast } from './ui.js';
import { qrSvg } from './qr.js';
import { unlock, tidyPassword } from './lock.js';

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
    onSubmit: ({ name }, key) => {
      const value = name.value.trim();
      if (!value) return 'Type a name first.';
      if (state[list].some((x) => x.id !== id && x.name.toLowerCase() === value.toLowerCase())) return `You already have ${value}.`;
      const next = id || key;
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
    return removeFriend(id);
  },
  done,
});

// Takes a friend off the list, and off the bill being split now.
export function removeFriend(id) {
  const { name } = person(id);
  if (hasHistory(id)) {
    toast(`${name} is in bills or payments you saved, so the name has to stay. You can change it in Friends.`);
    return false;
  }
  const { out, back } = takeOut('people', id);
  const onBill = state.bill?.people.includes(id);
  return saveWithUndo((s) => {
    out(s);
    if (onBill) s.bill.people = s.bill.people.filter((p) => p !== id);
  }, (s) => {
    back(s);
    if (onBill && s.bill && !s.bill.people.includes(id)) s.bill.people.push(id);
  }, `${name} removed`);
}

// Records a payment between friends, or changes one already recorded.
export function openSettle(id, way, existing = null) {
  const { name } = person(id);
  const owed = owedBy(id);
  const suggested = existing?.amount ?? (way === 'in' ? Math.max(0, owed) : Math.max(0, -owed));
  openForm({
    title: way === 'in' ? `${name} paid you` : `You paid ${name}`,
    intro: suggested ? '' : way === 'in' ? 'Use this for money they lent you too.' : 'Use this for money you lent them too.',
    body: amountField('amount', 'Amount', suggested, 'This changes what is owed, not your spending.')
      + methodField(existing?.method || state.lastMethod) + dateField('date', 'Date', existing?.date || today()),
    remove: existing ? 'Delete' : '',
    onRemove: () => {
      const { out, back } = takeOut('settlements', existing.id);
      return saveWithUndo(out, back, `Payment of ${money(existing.amount)} deleted`);
    },
    onSubmit: ({ amount, method, date }, key) => {
      const value = parseAmount(amount.value);
      if (!value) return 'Enter an amount first.';
      if (!isRealDate(date.value)) return 'Pick a date.';
      const next = { amount: value, date: date.value, method: method.value };
      const ok = save((s) => {
        const saved = s.settlements.find((x) => x.id === existing?.id);
        if (saved) Object.assign(saved, next);
        else addOnce(s.settlements, { id: key, person: id, way, ...next, created: Date.now() });
      });
      if (ok) {
        const left = owedBy(id);
        toast(!left ? `You and ${name} are settled up` : left > 0 ? `${name} still owes you ${money(left)}` : `You owe ${name} ${money(-left)}`);
      }
      return ok;
    },
  });
}
export const changeSettlement = (id) => {
  const found = state.settlements.find((x) => x.id === id);
  openSettle(found.person, found.way, found);
};

export function openUpi(done = () => {}) {
  openForm({
    title: 'Your UPI ID',
    intro: 'It goes into the QR code so a friend’s payment reaches you. It stays on this phone.',
    body: textField('upi', 'UPI ID', state.upi.id, { max: 97, hint: 'Like name@bank. Your UPI app shows it on your profile.', extra: 'inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false"' })
      + textField('name', 'Your name', state.upi.name, { max: 40, auto: 'name' }),
    remove: state.upi.id ? 'Remove' : '',
    onRemove: () => {
      const before = { ...state.upi };
      return saveWithUndo((s) => { s.upi = { id: '', name: '' }; }, (s) => { s.upi = before; }, 'UPI ID removed');
    },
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
    <h2>${esc(name)} can scan this to pay ${realMoney(owed)}</h2>
    <p>Any UPI app works. Check that it shows ${esc(state.upi.name)} before they pay.</p>
    <div class="qr">${qrSvg(upiLink(owed), `UPI QR code for ${realMoney(owed)}`)}</div>
    <p class="qr-id">${esc(state.upi.id)} <button type="button" class="link" data-change>Change</button></p>
    <div class="sheet-actions">
      <button type="button" class="button quiet" data-close>Close</button>
      <button type="button" class="button" data-paid>They paid</button>
    </div>`, { label: `UPI QR code for ${name}`, className: 'small' });
  dialog.querySelector('[data-paid]').addEventListener('click', () => { dialog.close(); openSettle(id, 'in'); });
  dialog.querySelector('[data-change]').addEventListener('click', () => { dialog.close(); openUpi(() => openQr(id)); });
}

export function remind(id) {
  const { name } = person(id);
  const text = `Hi ${name}, you owe me ${realMoney(owedBy(id))} for our shared bills.${state.upi.id && state.currency === 'INR' ? ` My UPI ID is ${state.upi.id}.` : ''}`;
  return share({ text, copied: 'Reminder copied. Paste it into a message.' });
}

// ---- trips ----

export const openTrip = (id, done) => openName({
  list: 'trips',
  id,
  title: id ? 'Change trip or event' : 'New trip or event',
  label: 'Name',
  hint: 'Like Goa, or College fest.',
  remove: 'Delete',
  onRemove: () => {
    const { item, out, back } = takeOut('trips', id);
    const used = new Set(state.entries.filter((e) => e.trip === id).map((e) => e.id));
    const on = state.activeTrip === id;
    location.hash = '#/trips';
    return saveWithUndo((s) => {
      out(s);
      if (on) s.activeTrip = null;
      for (const e of s.entries) if (used.has(e.id)) delete e.trip;
    }, (s) => {
      back(s);
      if (on && !s.activeTrip) s.activeTrip = id;
      for (const e of s.entries) if (used.has(e.id) && !e.trip) e.trip = id;
    }, used.size ? `${item.name} deleted. Its entries stay in your history.` : `${item.name} deleted`);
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
    onRemove: () => {
      const { item, out, back } = takeOut('goals', id);
      return saveWithUndo(out, back, `${item.name} deleted`);
    },
    onSubmit: ({ name, target, by }, key) => {
      const value = { name: name.value.trim(), target: parseAmount(target.value), by: by.value || null };
      if (!value.name) return 'Say what you are saving for.';
      if (!value.target) return 'Enter how much you need.';
      return save((s) => {
        const existing = s.goals.find((g) => g.id === id);
        if (existing) Object.assign(existing, value);
        else addOnce(s.goals, { id: key, ...value, moves: [] });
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
    onSubmit: ({ amount }, key) => {
      const value = parseAmount(amount.value);
      if (!value) return 'Enter an amount first.';
      if (way === 'out' && value > saved) return `Only ${money(saved)} is put aside.`;
      const ok = save((s) => {
        addOnce(s.goals.find((g) => g.id === id).moves, { id: key, amount: way === 'in' ? value : -value, date: today() });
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
      title: `${realMoney(Math.abs(gap))} ${gap < 0 ? 'less' : 'more'} than expected`,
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

// Records money moved between cash and bank, or changes a move already recorded.
export function openTransfer(to, existing = null) {
  openForm({
    title: to === 'cash' ? 'Took out cash' : 'Paid in cash',
    body: amountField('amount', 'Amount', existing?.amount || 0, 'This moves money between cash and bank. It is not spending.')
      + dateField('date', 'Date', existing?.date || today()),
    focus: existing ? '' : 'amount',
    remove: existing ? 'Delete' : '',
    onRemove: () => {
      const { out, back } = takeOut('transfers', existing.id);
      return saveWithUndo(out, back, `Cash ${to === 'cash' ? 'withdrawal' : 'deposit'} of ${money(existing.amount)} deleted`);
    },
    onSubmit: ({ amount, date }, key) => {
      const value = parseAmount(amount.value);
      if (!value) return 'Enter an amount first.';
      if (!isRealDate(date.value)) return 'Pick a date.';
      return save((s) => {
        const saved = s.transfers.find((x) => x.id === existing?.id);
        if (saved) Object.assign(saved, { amount: value, date: date.value });
        else addOnce(s.transfers, { id: key, to, amount: value, date: date.value, created: Date.now() });
      });
    },
  });
}
export const changeTransfer = (id) => {
  const found = state.transfers.find((x) => x.id === id);
  openTransfer(found.to, found);
};

// ---- backups ----

const SHORTEST = 8;
const passwordField = (name, label, use, hint = '') => `
  <label class="field"><span>${label}</span>
    <input type="password" name="${name}" autocomplete="${use}" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="200" enterkeyhint="done">${hint && `<small>${hint}</small>`}</label>`;
const tick = (name, label) => `<label class="check"><input type="checkbox" name="${name}"><span>${label}</span></label>`;

// Resolves with the file's text and whether it is locked, or null if they change their mind.
export const openBackup = () => new Promise((resolve) => {
  let made = null;
  const dialog = openForm({
    title: 'Save a backup',
    body: `<div data-locked>
        <p class="intro">A password locks the file, so nobody else can read it. If you forget the password, this backup can’t be opened, by you or anyone else.</p>
        ${passwordField('password', 'Password', 'new-password', `At least ${SHORTEST} characters. A few words together work well.`)}
        ${passwordField('again', 'Type it again', 'new-password')}
      </div>
      <p class="intro" data-plain hidden>Anyone who gets this file can read all your records.</p>
      ${tick('plain', 'Save without a password')}`,
    yes: 'Save backup',
    keep: false, // passwords are not kept once a sheet closes
    busy: 'Locking…',
    onSubmit: async ({ password, again, plain }) => {
      if (plain.checked) {
        made = { text: backupText(), locked: false };
        return true;
      }
      if (tidyPassword(password.value).length < SHORTEST) return `Use at least ${SHORTEST} characters.`;
      if (tidyPassword(password.value) !== tidyPassword(again.value)) return 'The two passwords are not the same.';
      try {
        const text = await lockedBackup(password.value);
        if (dialog.open) made = { text, locked: true }; // unless they cancelled meanwhile
        return true;
      } catch {
        return 'This browser can’t lock files. You can still save without a password.';
      }
    },
  });
  dialog.querySelector('[name="plain"]').addEventListener('change', (e) => {
    dialog.querySelector('[data-locked]').hidden = e.target.checked;
    dialog.querySelector('[data-plain]').hidden = !e.target.checked;
  });
  dialog.addEventListener('close', () => resolve(made));
});

// Resolves with the text inside a locked backup, or null if they change their mind.
export const openLocked = (locked) => new Promise((resolve) => {
  let text = null;
  const dialog = openForm({
    title: 'This backup is locked',
    intro: 'Type the password you chose when you saved it.',
    body: passwordField('password', 'Password', 'current-password') + tick('show', 'Show the password'),
    yes: 'Open',
    keep: false,
    busy: 'Opening…',
    focus: 'password',
    onSubmit: async ({ password }) => {
      if (!password.value) return 'Type the password first.';
      const found = await unlock(locked, password.value);
      if (found === null) return 'That password does not open this backup. Check it and try again.';
      if (dialog.open) text = found;
      return true;
    },
  });
  const field = dialog.querySelector('[name="password"]');
  dialog.querySelector('[name="show"]').addEventListener('change', (e) => { field.type = e.target.checked ? 'text' : 'password'; });
  dialog.addEventListener('close', () => resolve(text));
});
