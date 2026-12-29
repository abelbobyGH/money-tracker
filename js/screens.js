// Home, History, Insights, Budget and Settings, each returning HTML from the saved data.

import { canBuzz } from './buzz.js';
import {
  state, entriesIn, latest, sum, groupTotals, category, categoriesOf, person, trip, spentIn, spentUpTo, search,
} from './store.js';
import {
  money, realMoney, shortMoney, CURRENCIES, today, monthOf, dayOf, daysIn, shiftDay, shiftMonth, monthName, monthShort, dayLabel,
  dayInText, isRealDate,
} from './format.js';
import { icon } from './icons.js';
import { esc, openSheet } from './ui.js';
import { hasKeys } from './menu.js';
import { billsLeft, comingUp } from './repeat.js';
import { calendar } from './calendar.js';
import { parseLine } from './parse.js';
import { isCoco, cocoSvg } from './coco.js';
import { logo } from './logo.js';
import { sticker, nap, mascotName } from './mascots.js';
import { streak, flame, streakCard } from './streak.js';
import { forecastCard } from './forecast.js';
import { storyCard, hasStory } from './story.js';

// What the person is looking at. Not saved.
export const view = { month: monthOf(today()), query: '', category: '', day: '', line: '', year: '', yearAmounts: false, statement: null, cocoAt: null, find: false, shown: 0 };

const now = () => monthOf(today());
export const percent = (part, all) => Math.min(100, Math.max(0, (part / all) * 100));

export const entryRow = (e, { withDate = false, withTrip = true } = {}) => {
  const c = category(e.category);
  const date = e.note ? dayInText(e.date) : dayLabel(e.date);
  const how = e.payer ? `${person(e.payer).name} paid ${money(e.paid)}` : e.split ? `your share of ${money(e.paid)}` : e.method;
  const under = [e.note ? c.name : '', withDate ? date : '', how, e.trip && withTrip ? trip(e.trip).name : ''].filter(Boolean).join(', ');
  return `<li><button type="button" class="row" data-entry="${e.id}">
    <span class="tile">${icon(c.icon)}</span>
    <span class="row-text"><b>${esc(e.note || c.name)}</b><small>${esc(under)}</small></span>
    <span class="row-amount ${e.kind}">${e.kind === 'income' ? '+' : ''}${money(e.amount)}</span>
  </button></li>`;
};

// The eye, which covers every amount in the app or shows them again.
export const peek = (look = 'icon-button') => `<button type="button" class="${look}" data-do="peek" aria-label="${state.hide ? 'Show' : 'Hide'} amounts">${icon(state.hide ? 'shut' : 'eye')}</button>`;
export const amountLabel = (text) => `<p class="hero-label">${text}${peek('peek')}</p>`;

const monthPicker = () => `
  <div class="month-picker">
    <button type="button" class="icon-button" data-month="-1" aria-label="Previous month" title="Previous month (←)" aria-keyshortcuts="ArrowLeft">${icon('left')}</button>
    <h1 tabindex="-1">${monthName(view.month)}</h1>
    <button type="button" class="icon-button" data-month="1" aria-label="Next month" title="Next month (→)" aria-keyshortcuts="ArrowRight">${icon('right')}</button>
  </div>`;

export const backTop = (title, href, action = '') => `<div class="band-top">
  <a class="icon-button back" href="${href}" aria-label="Back">${icon('left')}</a>
  <h1 tabindex="-1">${esc(title)}</h1>${action}
</div>`;

// ---- Home ----

export function home() {
  const month = now();
  const entries = entriesIn(month);
  const spent = sum(entries, 'expense');
  const received = sum(entries, 'income');
  const recent = latest(6);
  const run = streak();
  const near = categoriesOf('expense')
    .filter((c) => c.limit)
    .map((c) => ({ ...c, spent: sum(entries.filter((e) => e.category === c.id), 'expense') }))
    .filter((c) => c.spent >= c.limit * 0.8)
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit);

  const tools = `<div class="band-tools">
    <button type="button" class="icon-button" data-do="looks" aria-label="Change theme" aria-haspopup="dialog">${icon('palette')}</button>
    <a class="icon-button" href="#/settings" aria-label="Settings">${icon('sliders')}</a></div>`;
  return `
    ${isCoco() ? `<div class="top">${logo()}${tools}</div>` : ''}
    <header class="band home">
      ${isCoco() ? '' : `<div class="band-top">${logo()}${tools}</div>`}
      ${hello()}<div class="month-line">${monthJump(month)}${flame(run)}</div>
      ${state.budget ? budgetHero(month, spent) : `
        ${amountLabel('Spent so far')}
        <p class="hero">${money(spent)}</p>
        ${received ? `<p class="hero-note">${money(received)} received</p>` : ''}
        <button type="button" class="button on-band" data-budget>Set a monthly budget</button>`}
    </header>
    ${quickAdd()}
    ${forecastCard()}
    ${streakCard(run)}
    ${storyCard()}
    ${state.activeTrip ? `<section class="nudge">
      <p>New entries go to <b>${esc(trip(state.activeTrip).name)}</b>.</p>
      <button type="button" class="button quiet" data-do="stop-trip">Stop</button>
    </section>` : ''}
    ${near.length ? `<section>
      <h2>Limits to watch</h2>
      <ul class="limits">${near.map((c) => limitRow(c, c.spent)).join('')}</ul>
    </section>` : ''}
    ${soon()}
    <section>
      ${recent.length ? `
        <div class="section-head"><h2>Latest</h2><a href="#/history">See all</a></div>
        <ul class="rows">${recent.map((e) => entryRow(e, { withDate: true })).join('')}</ul>`
      : `<div class="empty">
          <h2>Start with today</h2>
          <p>Add the last thing you paid for. It takes an amount and a category.</p>
          <button type="button" class="button" data-add>Add an entry</button>
          ${run.done ? '' : '<button type="button" class="button quiet" data-do="nothing-spent">Nothing spent today</button>'}
          <button type="button" class="button quiet" data-do="tour">Take the tour</button>
        </div>`}
    </section>
    ${backupNudge()}`;
}

// How the theme's animal feels about the month so far.
function mood() {
  if (!state.entries.length) return 'asleep';
  const aside = billsLeft().reduce((n, b) => n + b.rule.amount, 0);
  return state.budget && spentIn(now()) + aside > state.budget ? 'worried' : 'happy';
}

// With the pot. In sunglasses if the month ends within the budget.
export function homePose() {
  const feels = mood();
  const last = dayOf(today()) === daysIn(now());
  // Coco also lies asleep on the budget bar, once there is one.
  if (feels === 'asleep') return isCoco() && state.budget ? 'hug' : 'sleep';
  return feels === 'worried' ? 'worried' : state.budget && last ? 'rich' : 'hug';
}
const hello = () => `<button type="button" class="hello" data-do="pet" data-id="${mood()}" aria-label="${mascotName()}">${sticker(homePose())}</button>`;

// The month's name, which opens a list of earlier months.
const earlierMonths = () => [...new Set(state.entries.map((e) => monthOf(e.date)))].filter((m) => m < now()).sort().reverse();
function monthJump(month) {
  const title = `<h1 tabindex="-1">${monthName(month)}</h1>`;
  if (!earlierMonths().length) return `<div class="month-jump">${title}</div>`;
  return `<div class="month-jump">${title}${icon('down')}<button type="button" data-do="months" aria-haspopup="dialog" aria-label="${monthName(month)}, see another month"></button></div>`;
}
// `done` gets the month that was picked.
export function openMonths(done) {
  const dialog = openSheet(`
    <h2 tabindex="-1" autofocus>Earlier months</h2>
    <ul class="rows">${earlierMonths().map((m) => `<li><button type="button" class="row" data-pick="${m}">
      <span class="row-text"><b>${monthName(m)}</b></span><span class="row-side">${money(spentIn(m))} spent</span>${icon('right')}</button></li>`).join('')}</ul>
    <div class="sheet-actions one"><button type="button" class="button quiet" data-close>Close</button></div>`, { label: 'Earlier months', className: 'months' });
  dialog.addEventListener('click', (e) => {
    const { pick } = e.target.closest('button')?.dataset || {};
    if (!pick || !dialog.open) return;
    dialog.close();
    done(pick);
  });
}

// Coco walks along the budget bar, nose at the last rupee spent. `at` is how far along, from 0 to 1.
function coco(at) {
  if (!isCoco()) return '';
  const feels = mood();
  const from = view.cocoAt ?? at;
  view.cocoAt = at;
  return `<button type="button" class="coco ${feels} ${Math.abs(from - at) > 0.002 ? 'walking' : ''}" style="--from:${from};--at:${at}"
    data-do="pet" data-id="${feels}" aria-label="Coco on the budget bar">${cocoSvg(feels)}</button>`;
}

// Typing "chai 20 cash" is the fastest way to add something.
const quickAdd = () => `<section class="bare">
  <form class="quick" data-quick novalidate>
    <label class="quick-line"><span class="sr">Add in one line</span>${icon('bolt')}
      <input id="quick" value="${esc(view.line)}" placeholder="Type “chai 20 cash”" autocomplete="off" autocapitalize="none" enterkeyhint="done" maxlength="120"></label>
    <button class="button" type="submit">Add</button>
  </form>
  <div id="quick-preview" aria-live="polite">${quickPreview()}</div>
</section>`;

export function quickPreview() {
  if (!view.line.trim()) return '';
  const { amount, category: id, kind, date, method, note, tripName } = parseLine(view.line);
  if (!amount) return '<p class="quick-note">Add an amount too, like “chai 20”.</p>';
  const c = id && category(id);
  const under = [c && note ? c.name : '', date === today() ? '' : dayInText(date), method || state.lastMethod, tripName].filter(Boolean).join(', ');
  return `<div class="row">
    <span class="tile">${icon(c ? c.icon : 'dots')}</span>
    <span class="row-text"><b>${esc(note || c?.name || 'No note')}</b><small>${esc(c ? under : 'Tap Add to pick a category')}</small></span>
    <span class="row-amount ${kind}">${kind === 'income' ? '+' : ''}${realMoney(amount)}</span>
  </div>`;
}

function soon() {
  const next = comingUp(shiftDay(today(), 7)).slice(0, 4);
  if (!next.length) return '';
  return `<section>
    <div class="section-head"><h2>Coming up</h2><a href="#/repeats">All repeats</a></div>
    <ul class="rows">${next.map(({ rule, date }) => repeatRow(rule, date)).join('')}</ul>
  </section>`;
}

export const repeatRow = (rule, date, detail = '') => {
  const c = category(rule.category);
  return `<li><button type="button" class="row" data-do="repeat" data-id="${rule.id}">
    <span class="tile">${icon(c.icon)}</span>
    <span class="row-text"><b>${esc(rule.note || c.name)}</b><small>${esc([detail, dayLabel(date)].filter(Boolean).join(', next '))}</small></span>
    <span class="row-amount ${rule.kind}">${rule.kind === 'income' ? '+' : ''}${money(rule.amount)}</span>
  </button></li>`;
};

function budgetHero(month, spent) {
  // Bills still to come this month are set aside, so the daily figure is safe to spend.
  const bills = billsLeft();
  const aside = bills.reduce((n, b) => n + b.rule.amount, 0);
  const left = state.budget - spent - aside;
  const day = dayOf(today());
  const days = daysIn(month);
  const daysLeft = days - day + 1;
  const over = spent > state.budget;
  const short = left < 0;
  // Rounded down to whole units, so following it never overshoots the budget.
  const perDay = Math.floor(left / daysLeft / 100) * 100;
  const billText = bills.length === 1 ? `${bills[0].rule.note || category(bills[0].rule.category).name} on ${dayLabel(bills[0].date)}` : `${bills.length} bills still to come`;
  const note = over ? 'Anything you add now goes further over.'
    : short ? `You have ${money(state.budget - spent)} left, and ${esc(billText)} will cost ${money(aside)}.`
    : daysLeft === 1 ? 'This is the last day of the month.'
      : `That is ${money(perDay)} a day until ${days} ${monthName(month).split(' ')[0]}.`;
  const gone = percent(day, days);
  return `
    ${amountLabel(over ? 'Over budget by' : short ? 'You will go over by' : 'Left to spend')}
    <p class="hero">${money(over ? spent - state.budget : Math.abs(left))}</p>
    <p class="hero-note">${note}</p>
    ${aside && !short ? `<p class="hero-note set-aside">${icon('tag')}<span>${money(aside)} is set aside for ${esc(billText)}.</span></p>` : ''}
    <div class="track-wrap ${isCoco() ? 'with-coco' : ''}">
      ${coco(percent(spent, state.budget) / 100)}
      <div class="track ${over ? 'over' : ''}" role="img"
        aria-label="${Math.round((spent / state.budget) * 100)}% of the budget spent, ${aside ? `${Math.round((aside / state.budget) * 100)}% set aside for bills, ` : ''}${Math.round(gone)}% of the month gone">
        ${aside && !over ? `<span class="aside" style="width:${percent(spent + aside, state.budget)}%"></span>` : ''}
        <span class="fill" style="width:${percent(spent, state.budget)}%"></span>
        <span class="tick" style="left:${gone}%"></span>
      </div>
      <p class="tick-label" style="--at:${gone}%" aria-hidden="true"><span>Today</span></p>
    </div>
    <p class="hero-foot"><span>${icon('wallet')}${money(spent)} spent</span><button type="button" data-budget>${icon('target')}of ${money(state.budget)}</button></p>`;
}

const limitRow = (c, spent) => {
  const over = spent > c.limit;
  return `<li><button type="button" class="row limit" data-category="${c.id}">
    <span class="tile">${icon(c.icon)}</span>
    <span class="row-text">
      <span class="limit-line"><b>${esc(c.name)}</b>
        <span class="${over ? 'bad' : ''}">${over ? `${money(spent - c.limit)} over` : `${money(c.limit - spent)} left`}</span></span>
      <span class="meter ${over ? 'over' : ''}"><i style="width:${percent(spent, c.limit)}%"></i></span>
      <small>${money(spent)} of ${money(c.limit)}</small>
    </span>
  </button></li>`;
};

function backupNudge() {
  const old = !state.lastBackup || (Date.now() - new Date(state.lastBackup).getTime()) / 864e5 > 30;
  if (state.entries.length < 20 || !old) return '';
  return `<section class="nudge">
    <p>Your records exist only on this phone. ${state.lastBackup ? `Last backup: ${dayLabel(state.lastBackup)}.` : 'You have not backed them up yet.'}</p>
    <a class="button quiet" href="#/settings">Back up</a>
  </section>`;
}

// ---- History ----

export function history() {
  const option = (c) => `<option value="${c.id}" ${c.id === view.category ? 'selected' : ''}>${esc(c.name)}</option>`;
  return `
    <header class="band">
      ${monthPicker()}
      <div class="filters">
        <label class="search">${icon('search')}<input type="search" id="search" placeholder="Search all months" aria-label="Search all months"
          autocomplete="off" enterkeyhint="search" value="${esc(view.query)}" aria-keyshortcuts="/"><kbd>/</kbd></label>
        <select id="category-filter" aria-label="Category">
          <option value="">All categories</option>
          <optgroup label="Spent">${categoriesOf('expense').map(option).join('')}</optgroup>
          <optgroup label="Received">${categoriesOf('income').map(option).join('')}</optgroup>
        </select>
      </div>
    </header>
    <div id="history-list">${historyList()}</div>`;
}

// A search can match thousands of entries. Drawing them all would freeze the phone, so they come
// a page at a time, in whole days. `view.shown` is how many more were asked for.
export const PAGE = 60;

export const shownEntries = () => (view.query.trim() ? search(view.query) : entriesIn(view.month))
  .filter((e) => !view.category || e.category === view.category);

export function historyList() {
  const searching = view.query.trim() !== '';
  const entries = shownEntries();
  const spent = sum(entries, 'expense');
  const received = sum(entries, 'income');

  if (!entries.length) {
    const what = view.category ? ` in ${category(view.category)?.name}` : '';
    return `<section class="empty">${searching ? '' : nap()}<p>${searching
      ? `Nothing matches “${esc(view.query.trim())}”${esc(what)}.`
      : `Nothing recorded${esc(what)} for ${monthName(view.month)}.`}</p></section>`;
  }

  const days = new Map();
  let drawn = 0;
  for (const e of entries) {
    if (!days.has(e.date)) {
      if (searching && drawn >= PAGE + view.shown) break;
      days.set(e.date, []);
    }
    days.get(e.date).push(e);
    drawn += 1;
  }
  const totals = [spent && `${money(spent)} spent`, received && `${money(received)} received`].filter(Boolean).join(', ');
  return `
    <p class="summary">${searching ? `${entries.length} found in all months: ` : ''}${totals}${peek('peek')}</p>
    ${[...days].map(([date, list]) => {
      const out = sum(list, 'expense');
      return `<section class="day" id="day-${date}">
        <div class="section-head"><h2>${dayLabel(date, { long: true })}</h2>${out && list.length > 1 ? `<span>${money(out)} spent</span>` : ''}</div>
        <ul class="rows">${list.map((e) => entryRow(e)).join('')}</ul>
      </section>`;
    }).join('')}
    ${drawn < entries.length ? `<section class="bare"><button type="button" class="button quiet wide" data-do="more-found">Show more</button>
      <p class="summary">${drawn} of ${entries.length} shown</p></section>` : ''}`;
}

// ---- Insights ----

export function insights() {
  const entries = entriesIn(view.month);
  const spent = sum(entries, 'expense');
  const received = sum(entries, 'income');
  const groups = groupTotals(entries, 'category');
  const methods = groupTotals(entries, 'method');
  const net = received - spent;

  return `
    <header class="band">
      ${monthPicker()}
      ${sticker('chart')}
      ${amountLabel('Spent')}
      <p class="hero">${money(spent)}</p>
      ${comparison(spent)}
      ${received ? `<p class="hero-note">${money(received)} received: ${net >= 0
        ? `${money(net)} more than you spent.`
        : `${money(-net)} less than you spent.`}</p>` : ''}
    </header>
    ${spent ? `
      <section>
        <h2>Where it went</h2>
        <ul class="bars">${groups.map((g) => {
          const c = category(g.id);
          return `<li><button type="button" data-show-category="${g.id}">
            <span class="bar-text"><b>${esc(c.name)}</b><span>${money(g.amount)}</span></span>
            <span class="bar"><i style="width:${percent(g.amount, groups[0].amount)}%"></i></span>
            <small>${shareOf(g.amount, spent)}</small>
          </button></li>`;
        }).join('')}</ul>
      </section>` : `<section class="empty">${nap()}<p>No spending recorded for ${monthName(view.month)}.</p></section>`}
    ${calendar(view.month, view.day)}
    ${sixMonths()}
    ${methods.length > 1 ? `<section>
      <h2>How you paid</h2>
      <ul class="bars">${methods.map((m) => `<li><div>
        <span class="bar-text"><b>${m.id}</b><span>${money(m.amount)}</span></span>
        <span class="bar"><i style="width:${percent(m.amount, methods[0].amount)}%"></i></span>
        <small>${shareOf(m.amount, spent)}</small></div></li>`).join('')}</ul>
    </section>` : ''}
    ${state.entries.length ? `<section class="stack">
      ${hasStory(view.month) ? `<button type="button" class="button quiet" data-do="story" data-id="${view.month}">Watch ${monthName(view.month)}’s story</button>` : ''}
      <a class="button quiet" href="#/year">See ${view.month.slice(0, 4)} in review</a>
    </section>` : ''}`;
}

export const shareOf = (part, all) => {
  const share = (part / all) * 100;
  return `${share < 1 ? 'Less than 1' : Math.round(share)}% of spending`;
};

// Compares like with like: this month so far against the same days last month.
function comparison(spent) {
  const before = shiftMonth(view.month, -1);
  const running = view.month === now();
  if (view.month > now() || !spentIn(before)) return '';
  const then = running ? spentUpTo(before, dayOf(today())) : spentIn(before);
  const mine = running ? spentUpTo(view.month, dayOf(today())) : spent;
  const gap = mine - then;
  const name = monthName(before);
  if (!gap) return `<p class="hero-note">The same as ${running ? `by this day in ${name}` : `in ${name}`}.</p>`;
  return `<p class="hero-note">${money(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than ${running ? `by this day in ${name}` : `in ${name}`}.</p>`;
}

function sixMonths() {
  const current = now();
  const end = view.month > current || view.month < shiftMonth(current, -5) ? view.month : current;
  const months = [-5, -4, -3, -2, -1, 0].map((by) => shiftMonth(end, by)).map((m) => ({ m, spent: spentIn(m) }));
  const top = Math.max(...months.map((x) => x.spent));
  if (months.filter((x) => x.spent).length < 2) return '';
  return `<section>
    <h2>Spending by month</h2>
    <div class="columns">${months.map(({ m, spent }) => `
      <button type="button" data-go-month="${m}" ${m === view.month ? 'aria-current="true"' : ''}
        aria-label="${monthName(m)}: ${money(spent)} spent" title="${monthName(m)}: ${money(spent)}">
        <span class="column"><b>${spent ? shortMoney(spent) : '0'}</b><i style="height:${percent(spent, top)}%"></i></span>
        <span class="column-name">${monthShort(m)}</span>
      </button>`).join('')}</div>
  </section>`;
}

// ---- Budget ----

export function budget() {
  const month = now();
  const entries = entriesIn(month);
  const spentOn = new Map(groupTotals(entries, 'category').map((g) => [g.id, g.amount]));
  const all = categoriesOf('expense');
  const limited = all.filter((c) => c.limit);
  const open = all.filter((c) => !c.limit);
  const limits = limited.reduce((n, c) => n + c.limit, 0);

  return `
    <header class="band">
      ${backTop('Budget', '#/more')}
      ${sticker('list')}
      ${state.budget ? amountLabel('Each month') : '<p class="hero-label">Each month</p>'}
      <p class="hero">${state.budget ? money(state.budget) : 'Not set'}</p>
      ${limits ? `<p class="hero-note">Category limits add up to ${money(limits)}${state.budget && limits > state.budget
        ? `, which is ${money(limits - state.budget)} more than the budget` : ''}.</p>` : ''}
      <button type="button" class="button on-band" data-budget>${state.budget ? 'Change budget' : 'Set a monthly budget'}</button>
    </header>
    ${limited.length ? `<section>
      <h2>Limits for ${monthName(month)}</h2>
      <ul class="limits">${limited.map((c) => limitRow(c, spentOn.get(c.id) || 0)).join('')}</ul>
    </section>` : ''}
    <section>
      <h2>${limited.length ? 'No limit' : 'Spending categories'}</h2>
      ${limited.length ? '' : '<p class="hint">Tap a category to give it a monthly limit.</p>'}
      <ul class="rows">${open.map((c) => categoryRow(c, spentOn.get(c.id))).join('')}</ul>
      <button type="button" class="button quiet" data-do="categories">Edit categories</button>
    </section>`;
}

const categoryRow = (c, spent) => `<li><button type="button" class="row" data-category="${c.id}">
  <span class="tile">${icon(c.icon)}</span>
  <span class="row-text"><b>${esc(c.name)}</b></span>
  ${spent ? `<span class="row-side">${money(spent)}</span>` : ''}${icon('right')}
</button></li>`;

// ---- Settings ----

export const keptText = (kept) => (kept === null ? ''
  : kept ? 'This browser has agreed to keep your records even if the phone runs low on space.'
    : 'This browser has not agreed to keep your records if the phone runs low on space. The app keeps asking as you use it.');

export function settings({ canInstall, installed, kept }) {
  const iphone = 'standalone' in navigator;
  return `
    <header class="band">
      ${backTop('Settings', '#/more')}
    </header>
    ${installed ? '' : `<section>
      <h2>Put it on your home screen</h2>
      <p class="hint">It then opens full screen, like any other app, and works without internet.</p>
      ${canInstall ? '<button type="button" class="button" data-install>Install</button>'
        : iphone ? '<p>In Safari, tap Share, then Add to Home Screen. Do this before adding entries: the home screen app keeps its own records, separate from Safari.</p>'
          : '<p>Open your browser’s menu and choose Install app or Add to Home screen.</p>'}
    </section>`}
    <section>
      <h2>Backup</h2>
      <p class="hint">Your records are kept only on this phone. Clearing browser data or losing the phone deletes them, so save a copy somewhere else now and then.</p>
      <p class="hint" id="kept">${keptText(kept)}</p>
      <p>Last backup: ${isRealDate(state.lastBackup) ? dayLabel(state.lastBackup) : 'never'}</p>
      <div class="stack">
        <button type="button" class="button" data-backup>Save a backup</button>
        <button type="button" class="button quiet" data-restore>Restore from a backup</button>
        <button type="button" class="button quiet" data-csv>Export for Excel or Sheets</button>
      </div>
      <p class="hint">The file for Excel or Sheets has no password, so anyone who gets it can read it.</p>
      <input type="file" id="restore-file" accept=".json,application/json" hidden>
    </section>
    <section>
      <h2>Currency</h2>
      <label class="field"><span class="sr">Currency</span>
        <select id="currency">${CURRENCIES.map((c) => `<option value="${c.code}" ${c.code === state.currency ? 'selected' : ''}>${c.name}</option>`).join('')}</select>
        <small>Changes the symbol only. Amounts are not converted.</small></label>
    </section>
    ${canBuzz() ? `<section>
      <h2>Vibration</h2>
      <label class="check"><input type="checkbox" id="buzz" ${state.buzz ? 'checked' : ''}><span>Vibrate lightly on taps</span></label>
    </section>` : ''}
    ${hasKeys() ? `<section>
      <h2>Keyboard</h2>
      <label class="check"><input type="checkbox" id="keys" ${state.keys ? 'checked' : ''}><span>Single-key shortcuts, such as N for a new entry</span></label>
    </section>` : ''}
    <section>
      <h2>Share Kudukka</h2>
      <p class="hint">Sends a link to the app. Your own records are never included.</p>
      <button type="button" class="button quiet" data-do="share-app">Share app</button>
    </section>
    <section>
      <h2>Start again</h2>
      <p class="hint">Deletes everything you have recorded or set up on this phone.</p>
      <button type="button" class="button quiet warn" data-erase>Delete everything</button>
    </section>
    <section class="about">${sticker('tile')}<p class="hint">Kudukka (<span lang="ml">കുടുക്ക</span>) means piggy bank in Malayalam.</p></section>`;
}
