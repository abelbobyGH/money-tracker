// Sums that follow from the entries: who owes whom, account balances and goals.

import { state } from './store.js';
import { today, monthOf, monthsBetween } from './format.js';

// ---- friends ----

// What a friend owes the person. Negative when the person owes the friend.
export function owedBy(id) {
  let total = 0;
  for (const e of state.entries) {
    if (!e.split) continue;
    if (!e.payer) total += e.split.find((s) => s.person === id)?.amount || 0;
    else if (e.payer === id) total -= e.amount;
  }
  for (const s of state.settlements) {
    if (s.person === id) total += s.way === 'in' ? -s.amount : s.amount;
  }
  return total;
}

export const hasHistory = (id) => state.settlements.some((s) => s.person === id)
  || state.entries.some((e) => e.split?.some((s) => s.person === id));

// Turns the choices in the split sheet into shares. Choices: `people` (friends' ids),
// `payer` (a friend's id or null), `custom` (friend id -> amount) when the person paid
// and set the shares by hand, and `mine` when a friend paid and they set their own.
export function resolveSplit(total, { people, payer = null, custom = null, mine = null }) {
  const equal = Math.floor(total / (people.length + 1));
  let split;
  let amount;
  if (payer) {
    // Odd paise go to whoever paid, so nobody is asked for more than an equal part.
    amount = mine ?? equal;
    const others = Math.floor((total - amount) / people.length);
    split = people.map((id) => ({ person: id, amount: others }));
    split.find((s) => s.person === payer).amount = total - amount - others * (people.length - 1);
  } else {
    split = people.map((id) => ({ person: id, amount: custom ? custom[id] ?? equal : equal }));
    amount = total - split.reduce((n, s) => n + s.amount, 0);
  }
  if (amount <= 0) return { error: 'Your own share has to be more than zero.' };
  if (split.some((s) => s.amount < 0)) return { error: 'The shares come to more than the bill.' };
  return { amount, paid: total, payer, split };
}

// The reverse, for changing an entry that is already split.
export function splitChoices(entry) {
  if (!entry.split) return null;
  const choices = { people: entry.split.map((s) => s.person), payer: entry.payer, custom: null, mine: null };
  const equal = resolveSplit(entry.paid, choices);
  if (entry.payer) {
    if (equal.amount !== entry.amount) choices.mine = entry.amount;
  } else if (entry.split.some((s, i) => s.amount !== equal.split?.[i].amount)) {
    choices.custom = Object.fromEntries(entry.split.map((s) => [s.person, s.amount]));
  }
  return choices;
}

// ---- cash and bank ----

export const accountOf = (method) => (method === 'Cash' ? 'cash' : 'bank');

// What an account should hold now: the last balance checked, plus everything since.
export function expected(which) {
  const count = state.counts[which];
  if (!count) return null;
  // Something dated before the check was already in the balance, even if added later.
  const since = (x) => x.date <= today() && (x.date > count.date || (x.date === count.date && x.created > count.at));
  let total = count.amount;
  for (const e of state.entries) {
    if (e.payer || accountOf(e.method) !== which || !since(e)) continue;
    total += e.kind === 'income' ? e.amount : -(e.paid ?? e.amount);
  }
  for (const s of state.settlements) {
    if (accountOf(s.method) === which && since(s)) total += s.way === 'in' ? s.amount : -s.amount;
  }
  for (const t of state.transfers) {
    if (since(t)) total += t.to === which ? t.amount : -t.amount;
  }
  return total;
}

// ---- goals ----

export function goalProgress(goal) {
  const saved = goal.moves.reduce((n, m) => n + m.amount, 0);
  const left = Math.max(0, goal.target - saved);
  const months = goal.by ? monthsBetween(monthOf(today()), goal.by) + 1 : null;
  // Rounded up to whole units, so keeping to it always gets there in time.
  const perMonth = months > 0 ? Math.ceil(left / months / 100) * 100 : null;
  return { saved, left, months, perMonth };
}
