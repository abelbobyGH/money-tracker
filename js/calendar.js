// The month as a calendar: darker days cost more. Also counts days without spending.

import { state, entriesIn, sum } from './store.js';
import { money, today, daysIn, weekday, dayLabel, shiftDay, lastDay } from './format.js';

export const spendingDays = () => new Set(state.entries.filter((e) => e.kind === 'expense').map((e) => e.date));

// Days without spending from `from` to `to`, and the longest run of them. Days before the
// first entry don't count, because nothing was being recorded then.
export function quietDays(from, to) {
  const first = state.entries.reduce((least, e) => (e.date < least ? e.date : least), '9999');
  const spent = spendingDays();
  const [start, end] = [from > first ? from : first, to < today() ? to : today()];
  let [total, longest, run] = [0, 0, 0];
  for (let day = start; day <= end; day = shiftDay(day, 1)) {
    if (spent.has(day)) run = 0;
    else { total++; run++; longest = Math.max(longest, run); }
  }
  return { total, longest, run: end === today() ? run : 0 };
}

const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

export function calendar(month, chosen) {
  const byDay = new Map();
  for (const e of entriesIn(month)) if (e.kind === 'expense') byDay.set(e.date, (byDay.get(e.date) || 0) + e.amount);
  if (!byDay.size) return '';

  // Shaded by rank, not by amount, so one big rent day doesn't wash out the rest.
  const amounts = [...new Set(byDay.values())].sort((a, b) => a - b);
  const shade = (amount) => (amount ? Math.ceil(((amounts.indexOf(amount) + 1) / amounts.length) * 4) : 0);

  const cells = [...Array(daysIn(month)).keys()].map((i) => {
    const date = `${month}-${String(i + 1).padStart(2, '0')}`;
    const amount = byDay.get(date) || 0;
    const later = date > today() && !amount;
    return `<button type="button" data-do="day" data-id="${date}" class="shade-${shade(amount)} ${date === today() ? 'is-today' : ''}"
      ${i ? '' : `style="grid-column:${weekday(date) + 1}"`} ${later ? 'disabled' : ''} aria-pressed="${date === chosen}"
      aria-label="${dayLabel(date, { long: true })}: ${amount ? `${money(amount)} spent` : 'nothing spent'}">${i + 1}</button>`;
  }).join('');

  const quiet = quietDays(`${month}-01`, lastDay(month));
  const list = chosen?.startsWith(month) ? entriesIn(month).filter((e) => e.date === chosen) : [];
  const spent = sum(list, 'expense');
  const detail = !chosen?.startsWith(month) ? '<p class="day-line hint">Tap a day to see what it cost.</p>'
    : `<p class="day-line"><span>${dayLabel(chosen, { long: true })}: ${spent ? `${money(spent)} spent` : 'nothing spent'}</span>
        ${list.length ? `<button type="button" class="link" data-do="see-day" data-id="${chosen}">See entries</button>` : ''}</p>`;
  const streak = quiet.run > 1 ? ` You are ${days(quiet.run)} into one now.` : '';
  return `<section>
    <h2>Day by day</h2>
    <div class="calendar" role="group" aria-label="Spending by day">
      ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<span aria-hidden="true">${d}</span>`).join('')}
      ${cells}
    </div>
    <p class="scale" aria-hidden="true">Less <i class="shade-1"></i><i class="shade-2"></i><i class="shade-3"></i><i class="shade-4"></i> More</p>
    ${detail}
    <p class="hint">${quiet.total
      ? `${days(quiet.total)} without spending${quiet.longest > 1 ? `, and the longest run was ${days(quiet.longest)}` : ''}.${streak}`
      : 'No days without spending yet this month.'}</p>
  </section>`;
}
