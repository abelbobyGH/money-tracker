// The More menu and the screens behind it.

import {
  state, category, categoriesOf, person, trip, sum, groupTotals, newestFirst, EVERY,
} from './store.js';
import { money, today, monthName, dayLabel, dayInText, isRealDate } from './format.js';
import { icon } from './icons.js';
import { streak, streakText } from './streak.js';
import { forecastText } from './forecast.js';
import { storyText } from './story.js';
import { esc } from './ui.js';
import { owedBy, expected, goalProgress } from './ledger.js';
import { nextDate, monthlyCost } from './repeat.js';
import { yearFacts } from './year.js';
import { THEMES } from './themes.js';
import { modeChoice } from './looks.js';
import { sticker, nap, mascotName } from './mascots.js';
import { view, percent, shareOf, entryRow, repeatRow, backTop, peek, amountLabel } from './screens.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// A header with only a title, and a sticker beside it.
const titleBand = (title, name) => `<header class="band short">${backTop(title, '#/more')}${sticker(name)}</header>`;
const pencil = (action, id, label) => `<button type="button" class="icon-button" data-do="${action}" data-id="${id}" aria-label="${label}">${icon('pencil')}</button>`;

// ---- More ----

export function more() {
  const owed = state.people.map((p) => owedBy(p.id));
  const toYou = owed.filter((n) => n > 0).reduce((a, b) => a + b, 0);
  const byYou = -owed.filter((n) => n < 0).reduce((a, b) => a + b, 0);
  const aside = state.goals.reduce((n, g) => n + goalProgress(g).saved, 0);
  const cash = expected('cash');
  const bank = expected('bank');
  const link = (href, name, title, under) => `<li><a class="row" href="${href}">
    <span class="tile">${icon(name)}</span>
    <span class="row-text"><b>${title}</b><small>${under}</small></span>${icon('right')}</a></li>`;
  const deed = (what, name, title, under) => `<li><button type="button" class="row" data-do="${what}" aria-haspopup="dialog">
    <span class="tile">${icon(name)}</span>
    <span class="row-text"><b>${title}</b><small>${under}</small></span>${icon('right')}</button></li>`;
  return `
    <header class="band"><div class="band-top"><h1 tabindex="-1">More</h1><span class="band-tools"><button type="button" class="icon-button" data-do="menu" aria-label="Find anything">${icon('search')}</button>${peek()}</span></div></header>
    <section><h2>How you are doing</h2><ul class="rows">
      ${deed('streak', 'check', 'Streak', streakText(streak()))}
      ${deed('forecast', 'chart', 'Month-end forecast', forecastText())}
      ${deed('story', 'play', 'Monthly story', storyText())}
      ${link('#/year', 'star', 'Year in review', `Your ${today().slice(0, 4)} so far`)}
    </ul></section>
    <section><ul class="rows">
      <li><button type="button" class="row" data-do="tour"><span class="tile">${icon('guide')}</span>
        <span class="row-text"><b>Take the tour</b><small>${mascotName()} shows you around</small></span>${icon('right')}</button></li>
      ${link('#/budget', 'gauge', 'Budget', state.budget ? `${money(state.budget)} a month` : 'Set a monthly budget and limits')}
      <li><button type="button" class="row" data-do="categories"><span class="tile">${icon('tag')}</span>
        <span class="row-text"><b>Categories</b><small>Add, rename, delete and pick icons</small></span>${icon('right')}</button></li>
      ${link('#/repeats', 'repeat', 'Repeating entries', state.repeats.length ? `${plural(state.repeats.length, 'entry', 'entries')}, about ${money(monthlyCost())} a month` : 'Rent, recharges and subscriptions')}
      ${link('#/friends', 'people', 'Friends', toYou || byYou ? [toYou && `${money(toYou)} owed to you`, byYou && `you owe ${money(byYou)}`].filter(Boolean).join(', ') : 'Split bills and settle up')}
      ${link('#/bill', 'receipt', 'Split a bill', state.bill ? 'Carry on with the one you started' : 'From a photo, by what each person had')}
      ${link('#/goals', 'flag', 'Savings goals', state.goals.length ? `${money(aside)} put aside` : 'Save up for something')}
      ${link('#/trips', 'plane', 'Trips and events', state.trips.length ? plural(state.trips.length, 'trip or event', 'trips and events') : 'See what a trip cost in total')}
      ${link('#/balances', 'wallet', 'Cash and bank', cash === null && bank === null ? 'Check nothing is missing' : [cash !== null && `${money(cash)} cash`, bank !== null && `${money(bank)} in bank`].filter(Boolean).join(', '))}
      ${link('#/import', 'load', 'Import a bank statement', 'Add what you missed from a CSV file')}
      ${link('#/theme', 'palette', 'Theme', THEMES.find((t) => t.id === state.theme).name)}
      ${link('#/settings', 'sliders', 'Settings', 'Backup, currency and sharing')}
    </ul></section>`;
}

// ---- Theme ----

export function themeScreen() {
  const card = ({ id, name, about }) => `<label class="theme ${id === 'coco' ? 'wide' : ''}">
    <input type="radio" name="theme" value="${id}" ${id === state.theme ? 'checked' : ''}>
    <span class="theme-card">
      <img src="art/place-${id}.webp" alt="" decoding="sync" style="--blur:var(--blur-${id})">${id === 'coco' ? '' : sticker('hug', id)}
      <span class="theme-name"><b>${name}</b>${icon('check')}<small>${about}</small></span>
    </span></label>`;
  return `
    <header class="band">${backTop('Theme', '#/more')}</header>
    <section class="bare"><fieldset class="themes"><legend class="sr">Color theme</legend>${THEMES.map(card).join('')}</fieldset></section>
    <section class="bare"><h2>Light or dark</h2>
      ${modeChoice('mode')}</section>`;
}

// ---- Repeating entries ----

export function repeats() {
  const list = state.repeats.map((r) => ({ r, next: nextDate(r) })).sort((a, b) => (a.next < b.next ? -1 : 1));
  return `
    ${list.length ? `<header class="band">
      ${backTop('Repeating entries', '#/more')}${sticker('sleep')}
      ${amountLabel('About')}<p class="hero">${money(monthlyCost())}</p><p class="hero-note">of spending a month</p>
    </header>` : titleBand('Repeating entries', 'sleep')}
    <section>
      ${list.length ? `<ul class="rows">${list.map(({ r, next }) => repeatRow(r, next, EVERY[r.every])).join('')}</ul>`
        : '<p class="hint">Add rent, recharges, subscriptions or an allowance once. Each one then adds itself on its day, and bills still to come are set aside from what you have left to spend.</p>'}
      <button type="button" class="button ${list.length ? 'quiet' : ''}" data-do="new-repeat">New repeating entry</button>
    </section>`;
}

// ---- Friends ----

export function friends() {
  const list = state.people.map((p) => ({ ...p, owed: owedBy(p.id) })).sort((a, b) => Math.abs(b.owed) - Math.abs(a.owed) || a.name.localeCompare(b.name));
  const net = list.reduce((n, p) => n + p.owed, 0);
  const toYou = list.reduce((n, p) => n + Math.max(0, p.owed), 0);
  const byYou = toYou - net;
  const open = list.filter((p) => p.owed);
  const even = list.filter((p) => !p.owed);
  const row = (p) => `<li><a class="row" href="#/person/${p.id}">
    <span class="tile letter">${esc([...p.name][0].toUpperCase())}</span>
    <span class="row-text"><b>${esc(p.name)}</b><small>${p.owed > 0 ? 'owes you' : p.owed < 0 ? 'you owe' : 'settled up'}</small></span>
    ${p.owed ? `<span class="row-amount ${p.owed > 0 ? 'income' : ''}">${money(Math.abs(p.owed))}</span>` : ''}${icon('right')}</a></li>`;
  return `
    ${open.length ? `<header class="band">
      ${backTop('Friends', '#/more')}${sticker('fetch')}
      ${amountLabel(`${net >= 0 ? 'Owed to you' : 'You owe'}${toYou && byYou ? ' overall' : ''}`)}<p class="hero">${money(Math.abs(net))}</p>
      ${toYou && byYou ? `<p class="hero-note">You are owed ${money(toYou)} and you owe ${money(byYou)}.</p>` : ''}
    </header>` : titleBand('Friends', 'fetch')}
    ${open.length ? `<section><ul class="rows">${open.map(row).join('')}</ul></section>` : ''}
    <section>
      ${list.length ? '' : '<p class="hint">When you pay for others, enter the whole bill and tap Split. Only your share counts as spending, and what each friend owes shows up here.</p>'}
      ${even.length ? `<h2>Settled up</h2><ul class="rows">${even.map(row).join('')}</ul>` : ''}
      <div class="stack">
        <a class="button" href="#/bill">${icon('receipt')}Split a bill from a photo</a>
        <button type="button" class="button quiet" data-do="new-person">Add a friend</button>
      </div>
    </section>`;
}

export function personScreen(id) {
  const p = person(id);
  if (!p) return friends();
  const owed = owedBy(id);
  const shared = state.entries.filter((e) => e.split?.some((s) => s.person === id) && (!e.payer || e.payer === id))
    .map((e) => ({ date: e.date, created: e.created, html: `<li><button type="button" class="row" data-entry="${e.id}">
      <span class="tile">${icon(category(e.category).icon)}</span>
      <span class="row-text"><b>${esc(e.note || category(e.category).name)}</b><small>${dayLabel(e.date)}, ${e.payer ? 'they paid' : 'you paid'} ${money(e.paid)}</small></span>
      <span class="row-amount">${e.payer ? `you owe ${money(e.amount)}` : `owes ${money(e.split.find((s) => s.person === id).amount)}`}</span></button></li>` }));
  const paid = state.settlements.filter((s) => s.person === id)
    .map((s) => ({ date: s.date, created: s.created, html: `<li><button type="button" class="row" data-do="settlement" data-id="${s.id}">
      <span class="tile">${icon('refund')}</span>
      <span class="row-text"><b>${s.way === 'in' ? 'They paid you' : 'You paid them'}</b><small>${dayLabel(s.date)}, ${s.method}</small></span>
      <span class="row-amount">${money(s.amount)}</span></button></li>` }));
  const all = [...shared, ...paid].sort(newestFirst);
  return `
    <header class="band">
      ${backTop(p.name, '#/friends', pencil('edit-person', id, 'Change name'))}
      ${owed ? amountLabel(owed > 0 ? 'Owes you' : 'You owe') : '<p class="hero-label">Between you</p>'}
      <p class="hero">${owed ? money(Math.abs(owed)) : 'Settled up'}</p>
    </header>
    <section>
      <div class="pair">
        <button type="button" class="button ${owed > 0 ? '' : 'quiet'}" data-do="paid-in" data-id="${id}">They paid you</button>
        <button type="button" class="button ${owed < 0 ? '' : 'quiet'}" data-do="paid-out" data-id="${id}">You paid them</button>
        ${owed > 0 && state.currency === 'INR' ? `<button type="button" class="button quiet" data-do="qr" data-id="${id}">Show UPI QR</button>` : ''}
        ${owed > 0 ? `<button type="button" class="button quiet" data-do="remind" data-id="${id}">Send a reminder</button>` : ''}
      </div>
    </section>
    <section>
      ${all.length ? `<h2>Shared bills and payments</h2><ul class="rows">${all.map((x) => x.html).join('')}</ul>`
        : `<p class="hint">Nothing shared with ${esc(p.name)} yet.</p>
          <button type="button" class="button quiet warn wide" data-do="remove-person" data-id="${id}">Remove ${esc(p.name)}</button>`}
    </section>`;
}

// ---- Savings goals ----

export function goals() {
  const row = (g) => {
    const { saved, left, months, perMonth } = goalProgress(g);
    const pace = !left ? 'You have the full amount.'
      : perMonth ? `${money(perMonth)} a month gets you there by ${monthName(g.by)}.`
        : months !== null ? `${monthName(g.by)} has passed, with ${money(left)} still to go.`
          : `${money(left)} to go.`;
    return `<li class="goal">
      <button type="button" class="goal-head" data-do="edit-goal" data-id="${g.id}"><b>${esc(g.name)}</b><span>${Math.floor(percent(saved, g.target))}%</span></button>
      <span class="meter"><i style="width:${percent(saved, g.target)}%"></i></span>
      <p>${money(saved)} of ${money(g.target)}. ${pace}</p>
      <div class="pair">
        <button type="button" class="button ${left ? '' : 'quiet'}" data-do="goal-in" data-id="${g.id}">Put aside</button>
        <button type="button" class="button quiet" data-do="goal-out" data-id="${g.id}" ${saved > 0 ? '' : 'disabled'}>Take out</button>
      </div>
    </li>`;
  };
  return `
    ${titleBand('Savings goals', state.goals.some((g) => !goalProgress(g).left) ? 'rich' : 'save')}
    <section>
      ${state.goals.length ? `<ul class="goals">${state.goals.map(row).join('')}</ul>`
        : '<p class="hint">Say what you are saving for and by when. You will see how much to put aside each month to get there.</p>'}
      <button type="button" class="button ${state.goals.length ? 'quiet' : ''}" data-do="new-goal">New goal</button>
    </section>`;
}

// ---- Trips and events ----

const tripEntries = (id) => state.entries.filter((e) => e.trip === id).sort(newestFirst);
const tripDates = (entries) => {
  const [first, last] = [entries.at(-1)?.date, entries[0]?.date];
  return !first ? 'Nothing recorded yet' : first === last ? dayLabel(first) : `${dayLabel(first)} to ${dayInText(last)}`;
};

export function trips() {
  return `
    ${titleBand('Trips and events', 'leap')}
    <section>
      ${state.trips.length ? `<ul class="rows">${state.trips.map((t) => {
        const entries = tripEntries(t.id);
        return `<li><a class="row" href="#/trip/${t.id}"><span class="tile">${icon('plane')}</span>
          <span class="row-text"><b>${esc(t.name)}</b><small>${state.activeTrip === t.id ? 'On now, ' : ''}${tripDates(entries)}</small></span>
          <span class="row-side">${money(sum(entries, 'expense'))}</span>${icon('right')}</a></li>`;
      }).join('')}</ul>` : '<p class="hint">Mark entries with a trip or event to see what it cost in total, whatever the category.</p>'}
      <button type="button" class="button ${state.trips.length ? 'quiet' : ''}" data-do="new-trip">New trip or event</button>
    </section>`;
}

export function tripScreen(id) {
  const t = trip(id);
  if (!t) return trips();
  const entries = tripEntries(id);
  const spent = sum(entries, 'expense');
  const groups = groupTotals(entries, 'category');
  const on = state.activeTrip === id;
  return `
    <header class="band">
      ${backTop(t.name, '#/trips', pencil('edit-trip', id, 'Change or delete'))}${sticker('leap')}
      ${amountLabel('Total cost')}
      <p class="hero">${money(spent)}</p>
      <p class="hero-note">${tripDates(entries)}</p>
      <button type="button" class="button on-band" data-do="${on ? 'stop-trip' : 'start-trip'}" data-id="${id}">${on ? 'Stop adding new entries here' : 'Add new entries here'}</button>
    </header>
    ${groups.length ? `<section><h2>Where it went</h2><ul class="bars">${groups.map((g) => `<li><div>
      <span class="bar-text"><b>${esc(category(g.id).name)}</b><span>${money(g.amount)}</span></span>
      <span class="bar"><i style="width:${percent(g.amount, groups[0].amount)}%"></i></span>
      <small>${shareOf(g.amount, spent)}</small></div></li>`).join('')}</ul></section>` : ''}
    <section>${entries.length ? `<h2>Entries</h2><ul class="rows">${entries.map((e) => entryRow(e, { withDate: true, withTrip: false })).join('')}</ul>`
      : '<p class="hint">Turn on “Add new entries here” before you go, or choose the trip when you add an entry.</p>'}</section>`;
}

// ---- Cash and bank ----

export function balances() {
  const block = (which, title, under) => {
    const amount = expected(which);
    const count = state.counts[which];
    return `<section class="account">
      <h2>${title}</h2>
      ${amount === null ? `<p class="hint">${under}</p>` : `<p class="account-amount">${money(amount)}</p>
        <p class="hint">Should be there now. Last checked ${dayInText(count.date)}.</p>`}
      <button type="button" class="button ${amount === null ? '' : 'quiet'}" data-do="count" data-id="${which}">${which === 'cash' ? 'Count my cash' : 'Check my bank balance'}</button>
    </section>`;
  };
  const moves = [...state.transfers].sort(newestFirst).slice(0, 10);
  return `
    <header class="band">${backTop('Cash and bank', '#/more', peek())}${sticker('rich')}
      <p class="hero-note">Enter what you have, then check again in a few days. A gap means something was not recorded.</p></header>
    ${block('cash', 'Cash', 'Count what is in your wallet to start.')}
    ${block('bank', 'Bank', 'Copy the balance from your bank app to start. UPI, card and bank payments all come out of it.')}
    <section>
      <h2>Between cash and bank</h2>
      <p class="hint">Taking out cash is not spending, so record it here.</p>
      <div class="pair">
        <button type="button" class="button quiet" data-do="transfer" data-id="cash">Took out cash</button>
        <button type="button" class="button quiet" data-do="transfer" data-id="bank">Paid in cash</button>
      </div>
      ${moves.length ? `<ul class="rows">${moves.map((t) => `<li><button type="button" class="row" data-do="change-transfer" data-id="${t.id}">
        <span class="tile">${icon(t.to === 'cash' ? 'wallet' : 'bank')}</span>
        <span class="row-text"><b>${t.to === 'cash' ? 'Took out cash' : 'Paid in cash'}</b><small>${dayLabel(t.date)}</small></span>
        <span class="row-side">${money(t.amount)}</span></button></li>`).join('')}</ul>` : ''}
    </section>`;
}

// ---- Bank statement ----

export function importScreen() {
  const file = view.statement;
  const pick = `<button type="button" class="button ${file ? 'quiet' : ''}" data-do="pick-statement">${file ? 'Choose another file' : 'Choose a CSV file'}</button>
    <input type="file" id="statement-file" accept=".csv,text/csv,text/plain,.txt" hidden>`;
  if (!file) {
    return `
      ${titleBand('Import a bank statement', 'list')}
      <section>
        <p class="hint">Download your statement as CSV from your bank’s website or app. If it only offers Excel, open that in Sheets and save it as CSV.</p>
        <p class="hint">The file is read on this phone and not sent anywhere. You choose what to add.</p>
        ${pick}
      </section>`;
  }
  const fresh = file.found.filter((r) => !r.recorded);
  const known = file.found.filter((r) => r.recorded);
  const options = (r) => [
    ...(r.kind === 'expense' ? [`<option value="withdrawal" ${r.withdrawal ? 'selected' : ''}>Cash taken out</option>`] : []),
    ...categoriesOf(r.kind).map((c) => `<option value="${c.id}" ${!r.withdrawal && c.id === r.category ? 'selected' : ''}>${esc(c.name)}</option>`),
  ].join('');
  const row = (r) => `<li class="import-row">
    <label class="tick-box"><input type="checkbox" data-pick="${r.id}" ${r.chosen ? 'checked' : ''} aria-label="Add ${esc(r.note || 'this')}, ${money(r.amount)}"><span></span></label>
    <span class="row-text"><b>${esc(r.note || 'No description')}</b><small>${dayLabel(r.date)}, ${r.method}</small>
      <select data-sort="${r.id}" aria-label="Category for ${esc(r.note || 'this')}">${options(r)}</select></span>
    <span class="row-amount ${r.kind}">${r.kind === 'income' ? '+' : ''}${money(r.amount)}</span>
  </li>`;
  return `
    <header class="band">${backTop('Import a bank statement', '#/more', peek())}
      <p class="hero-note">${plural(fresh.length, 'new entry', 'new entries')} in ${esc(file.name)}${known.length ? `, and ${known.length} you already recorded` : ''}.</p></header>
    <section>
      ${fresh.length ? `<h2>New</h2><p class="hint">Check the categories. Later imports learn from what you choose.</p><ul class="rows">${fresh.map(row).join('')}</ul>`
        : '<p class="hint">Everything in this file is already recorded.</p>'}
    </section>
    ${known.length ? `<section><details><summary>Already recorded (${known.length})</summary>
      <p class="hint">Tick one to add it anyway.</p><ul class="rows">${known.map(row).join('')}</ul></details></section>` : ''}
    ${file.unread ? `<section><p class="hint">${plural(file.unread, 'row')} had a date but no amount, so ${file.unread === 1 ? 'it was' : 'they were'} left out.</p></section>` : ''}
    <section class="stack">
      <button type="button" class="button" data-do="add-rows" id="add-rows">${addLabel()}</button>
      ${pick}
    </section>`;
}
export const addLabel = () => {
  const n = view.statement.found.filter((r) => r.chosen).length;
  return n ? `Add ${plural(n, 'entry', 'entries')}` : 'Nothing chosen';
};

// ---- Year in review ----

export function yearScreen() {
  const now = today().slice(0, 4);
  const year = view.year || now;
  const first = state.entries.reduce((least, e) => (isRealDate(e.date) && e.date < least ? e.date : least), today()).slice(0, 4);
  const facts = yearFacts(year);
  return `
    <header class="band">
      <div class="band-top"><a class="icon-button back" href="#/more" aria-label="Back">${icon('left')}</a>
        <h1 tabindex="-1">${year} in review</h1>
        <button type="button" class="icon-button" data-do="year" data-id="-1" aria-label="Previous year" ${year > first ? '' : 'disabled'}>${icon('left')}</button>
        <button type="button" class="icon-button" data-do="year" data-id="1" aria-label="Next year" ${year < now ? '' : 'disabled'}>${icon('right')}</button>
      </div>
      ${facts ? `${amountLabel(`Spent${year === now ? ' so far' : ''}`)}<p class="hero">${money(facts.total)}</p>
        ${facts.received ? `<p class="hero-note">${money(facts.received)} received, over ${plural(facts.count, 'entry', 'entries')}</p>` : ''}` : ''}
    </header>
    ${facts ? `<section><ul class="facts">${facts.facts.map((f) => `<li>
        <small>${f.label}</small><b>${esc(f.value)}</b><span>${[f.detail, f.amount].filter(Boolean).join(', ')}</span></li>`).join('')}</ul></section>
      <section>
        <h2>Share it</h2>
        <canvas id="year-picture" role="img" aria-label="Picture of your ${year} in review"></canvas>
        ${state.hide ? '' : `<label class="check"><input type="checkbox" id="year-amounts" ${view.yearAmounts ? 'checked' : ''}><span>Show amounts in the picture</span></label>`}
        <button type="button" class="button wide" data-do="share-year">Share picture</button>
      </section>`
    : `<section class="empty">${nap()}<p>No spending recorded for ${year}.</p></section>`}`;
}
