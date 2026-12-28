// Where the month is heading: what is spent, the bills still to come, and everyday spending at the
// pace so far.

import { state, entriesIn, sum, spentIn, groupTotals, category } from './store.js';
import { money, today, monthOf, dayOf, daysIn, shiftMonth, monthName } from './format.js';
import { billsLeft, isRepeated } from './repeat.js';
import { esc, openSheet } from './ui.js';
import { sticker } from './mascots.js';

const FROM = 5; // the first day of the month on which there is enough to go by
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

// Spending that goes on day after day. Leaves out what repeats by itself, and one-off big things such
// as rent: over four times a usual day, unless the category has three or more of them.
function everyday(entries) {
  const own = entries.filter((e) => e.kind === 'expense' && e.date <= today() && !isRepeated(e));
  const days = groupTotals(own, 'date');
  if (days.length < 3) return null;
  const big = 4 * middle(days.map((d) => d.amount));
  const often = (id) => own.filter((e) => e.category === id && e.amount > big).length > 2;
  return own.filter((e) => e.amount <= big || often(e.category));
}

export function forecast() {
  const month = monthOf(today());
  const [day, days] = [dayOf(today()), daysIn(month)];
  if (day < FROM || day === days) return null;
  const usual = everyday(entriesIn(month));
  if (!usual) return null;
  // Today counts as over once something was bought.
  const over = usual.some((e) => e.date === today()) ? day : day - 1;
  const pace = Math.round(sum(usual, 'expense') / over / 100) * 100;
  const spent = spentIn(month);
  const bills = billsLeft().reduce((n, b) => n + b.rule.amount, 0);
  const rest = days - over;
  const total = spent + bills + rest * pace;
  // Rounded down, and counting today, like the daily amount on Home.
  const safe = state.budget ? Math.floor((state.budget - spent - bills) / (days - day + 1) / 100) * 100 : null;
  return { month, days, spent, bills, pace, rest, total, safe, gap: state.budget ? total - state.budget : null };
}

// "About" amounts are round.
export const roughly = (amount) => {
  const step = amount >= 1e5 ? 1e4 : 1e3;
  return Math.max(step, Math.round(amount / step) * step);
};
const close = ({ gap }) => Math.abs(gap) < state.budget * 0.02;
const endOf = ({ days, month }) => `${days} ${monthName(month).split(' ')[0]}`;

export function forecastCard() {
  const f = forecast();
  if (!f) return '';
  const title = f.gap === null ? `Heading for ${money(roughly(f.total))}`
    : close(f) ? 'Heading right on budget' : `Heading ${money(roughly(Math.abs(f.gap)))} ${f.gap > 0 ? 'over' : 'under'}`;
  return `<section class="bare"><button type="button" class="forecast-card" data-do="forecast" aria-haspopup="dialog">
    <span><b>${title}</b><small>At this pace, by ${endOf(f)}</small></span><span class="see">See why</span></button></section>`;
}

// Categories ahead of the average of up to three months before, by this same day.
function ahead(month) {
  const until = (m) => entriesIn(m).filter((e) => dayOf(e.date) <= dayOf(today()) && !isRepeated(e));
  const before = [-1, -2, -3].map((by) => groupTotals(until(shiftMonth(month, by)), 'category')).filter((g) => g.length);
  const mine = groupTotals(until(month), 'category');
  if (!before.length) return { title: 'Your biggest so far', rows: mine.slice(0, 3).map((g) => ({ ...g, more: '' })) };
  const all = sum(until(month), 'expense');
  return {
    title: 'Running ahead of usual',
    rows: mine.map((g) => ({ id: g.id, amount: g.amount - Math.round(before.reduce((n, list) => n + (list.find((x) => x.id === g.id)?.amount || 0), 0) / before.length / 100) * 100, more: ' more' }))
      .filter((g) => g.amount > all * 0.02).sort((a, b) => b.amount - a.amount).slice(0, 3),
  };
}

export function openForecast() {
  const f = forecast();
  if (!f) return;
  const line = (name, amount, look = '') => `<li class="sum-line ${look}"><span>${name}</span><b>${amount}</b></li>`;
  const { title, rows } = ahead(f.month);
  const goingOver = f.gap !== null && f.gap > 0 && !close(f);
  const headline = f.gap === null ? `About ${money(roughly(f.total))} in all` : close(f) ? 'Right on budget'
    : `About ${money(roughly(Math.abs(f.gap)))} ${f.gap > 0 ? 'over' : 'under'} budget`;
  openSheet(`
    <div class="forecast-top"><div><p>By ${endOf(f)}</p><h2 tabindex="-1" autofocus>${headline}</h2></div>${sticker(goingOver ? 'worried' : 'rich')}</div>
    <ul class="forecast-sum">
      ${line('Spent so far', money(f.spent))}
      ${f.bills ? line('Bills still to come', money(f.bills)) : ''}
      ${line(`${f.rest} ${f.rest === 1 ? 'day' : 'days'} at ${money(f.pace)}`, money(f.rest * f.pace))}
      ${line('Likely total', money(f.total), 'total')}
      ${state.budget ? line('Budget', money(state.budget)) : ''}
    </ul>
    <p class="hint">The daily pace leaves out one-off big payments and entries that repeat by themselves.</p>
    ${rows.length ? `<h3>${title}</h3><ul>${rows.map((g) => line(esc(category(g.id).name), `${money(g.amount)}${g.more}`)).join('')}</ul>` : ''}
    ${goingOver ? `<div class="forecast-tip"><h3>To finish on budget</h3><p>${f.safe > 0 ? `Keep to <b>${money(f.safe)} a day</b> instead of ${money(f.pace)}.`
      : 'What is spent and the bills to come already use it all. Each day without spending keeps the gap smaller.'}</p></div>` : ''}
    <button type="button" class="button wide" data-close>Close</button>`, { label: 'Month-end forecast', className: 'forecast' });
}
