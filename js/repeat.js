// Entries that add themselves: rent, subscriptions, an allowance.

import { state, commit } from './store.js';
import { today, daysIn, shiftDay, shiftMonth, monthOf, lastDay } from './format.js';

// The nth date of a repeat, counted from its start so a rule for the 31st goes back to
// the 31st after a short month.
function occurrence(rule, n) {
  if (rule.every === 'week') return shiftDay(rule.start, 7 * n);
  const month = shiftMonth(rule.start.slice(0, 7), rule.every === 'year' ? 12 * n : n);
  const day = Math.min(Number(rule.start.slice(8)), daysIn(month));
  return `${month}-${String(day).padStart(2, '0')}`;
}

// Dates not yet added, up to and including `until`.
export function pending(rule, until) {
  const dates = [];
  for (let n = 0; n < 3000; n++) {
    const date = occurrence(rule, n);
    if (date > until) break;
    if (!rule.last || date > rule.last) dates.push(date);
  }
  return dates;
}

export function nextDate(rule) {
  for (let n = 0; n < 3000; n++) {
    const date = occurrence(rule, n);
    if (!rule.last || date > rule.last) return date;
  }
  return rule.start;
}

// Adds everything that has fallen due. Ids come from the rule and the date, so two open
// tabs or a restored backup can't add the same one twice.
export function addDue() {
  const now = today();
  const due = state.repeats.flatMap((rule) => pending(rule, now).map((date) => ({ rule, date })));
  if (!due.length) return [];
  const added = [];
  const ok = commit((s) => {
    const ids = new Set(s.entries.map((e) => e.id));
    due.forEach(({ rule, date }, i) => {
      const { kind, amount, category, method, note } = rule;
      const entry = { id: `r-${rule.id}-${date}`, kind, amount, category, method, note, date, created: Date.now() + i };
      s.repeats.find((r) => r.id === rule.id).last = date;
      if (ids.has(entry.id)) return;
      s.entries.push(entry);
      added.push(entry);
    });
  });
  return ok ? added : [];
}

export const isRepeated = (entry) => entry.id.startsWith('r-');

// What is still to come, soonest first.
export function comingUp(until) {
  return state.repeats
    .flatMap((rule) => pending(rule, until).filter((date) => date > today()).map((date) => ({ rule, date })))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}
export const billsLeft = () => comingUp(lastDay(monthOf(today()))).filter(({ rule }) => rule.kind === 'expense');

const PER_MONTH = { week: 52 / 12, month: 1, year: 1 / 12 };
export const monthlyCost = () => Math.round(state.repeats
  .filter((r) => r.kind === 'expense')
  .reduce((n, r) => n + r.amount * PER_MONTH[r.every], 0) / 100) * 100;
