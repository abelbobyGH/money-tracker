// Where the month is heading: what is spent, the bills still to come, and everyday spending at the
// pace so far.

import { state, entriesIn, sum, spentIn, groupTotals, category } from './store.js';
import { money, today, monthOf, dayOf, daysIn, shiftMonth, monthName } from './format.js';
import { billsLeft, isRepeated } from './repeat.js';
import { esc, openSheet } from './ui.js';
import { sticker } from './mascots.js';

const FROM = 5; // the first day of the month on which there is enough to go by
const LEAST = 3; // days with everyday spending
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

// Spending that goes on day after day. Leaves out what repeats by itself, and one-off big things such
// as rent: over four times a usual day, unless the category has three or more of them.
const bought = (entries) => entries.filter((e) => e.kind === 'expense' && e.date <= today() && !isRepeated(e));
function everyday(entries) {
  const own = bought(entries);
  const days = groupTotals(own, 'date');
  if (days.length < LEAST) return null;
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
  // Someone who began partway through this month was not spending nothing before that.
  const began = state.entries.some((e) => monthOf(e.date) < month) ? 1 : Math.min(...usual.map((e) => dayOf(e.date)));
  const pace = Math.round(sum(usual, 'expense') / (over - began + 1) / 100) * 100;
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

// Why there is no forecast yet: when it comes, and how many of the days it needs there are.
export function waiting() {
  const month = monthOf(today());
  const day = dayOf(today());
  const days = groupTotals(bought(entriesIn(month)), 'date');
  const have = days.length;
  const more = LEAST - have;
  const soonest = day + more - (days.some((d) => d.id === today()) ? 0 : 1);
  if (day < FROM || Math.max(day, soonest) >= daysIn(month)) { // no use on the last day
    const next = day < FROM ? month : shiftMonth(month, 1);
    return { when: `It starts on ${FROM} ${monthName(next).split(' ')[0]}`, have: null };
  }
  return { when: `Ready after ${more} more ${more === 1 ? 'day' : 'days'} with spending`, have };
}

const headingText = (f) => (f.gap === null ? `Heading for ${money(roughly(f.total))}`
  : close(f) ? 'Heading right on budget' : `Heading ${money(roughly(Math.abs(f.gap)))} ${f.gap > 0 ? 'over' : 'under'}`);
export const forecastText = () => {
  const f = forecast();
  return f ? headingText(f) : waiting().when;
};

export function forecastCard() {
  if (!state.entries.length) return '';
  const f = forecast();
  const [title, under] = f ? [headingText(f), `At this pace, by ${endOf(f)}`] : ['Month-end forecast', waiting().when];
  return `<section class="bare"><button type="button" class="forecast-card" data-do="forecast" aria-haspopup="dialog">
    <span><b>${title}</b><small>${under}</small></span><span class="see">See why</span></button></section>`;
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
  const line = (name, amount, look = '') => `<li class="sum-line ${look}"><span>${name}</span><b>${amount}</b></li>`;
  if (!f) {
    const { when, have } = waiting();
    openSheet(`
      <div class="forecast-top"><div><p>Month-end forecast</p><h2 tabindex="-1" autofocus>${when}</h2></div>${sticker('chart')}</div>
      ${have === null ? '' : `<ul class="forecast-sum">${line('Days with spending this month', `${have} of ${LEAST}`)}</ul>`}
      <p class="hint">${have === null ? 'It needs a few days of a month to go by before it can say anything about the rest.' : 'A day or two says too little about your usual pace, so it waits for a third. Entries that repeat by themselves don’t count.'}</p>
      <p>Then this shows what you are likely to spend by the end of the month, why, and how much a day keeps you on budget.</p>
      <button type="button" class="button wide" data-close>Close</button>`, { label: 'Month-end forecast', className: 'forecast' });
    return;
  }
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
