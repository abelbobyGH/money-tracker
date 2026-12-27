// Moves between screens and connects taps to actions.

import { state, category, newId, reload, isOurKey, backupText, readBackup, replaceAll, eraseAll, csvText } from './store.js';
import { setCurrency, money, today, monthOf, shiftMonth, dayInText } from './format.js';
import { icon } from './icons.js';
import { save, ask, toast, changed } from './ui.js';
import { addEntry, changeEntry, changeRepeat, addRepeat, saveEntry } from './entry.js';
import { openCategory, openBudget } from './category.js';
import * as sheets from './sheets.js';
import * as screens from './screens.js';
import * as extra from './more.js';
import { addDue } from './repeat.js';
import { parseLine } from './parse.js';
import { readStatement, addRows } from './statement.js';
import { yearFacts, drawYear } from './year.js';

const { view } = screens;
const main = document.getElementById('app');
const nav = document.getElementById('nav');

// Each address: its title, the tab it belongs to, and what draws it.
const ROUTES = {
  '': ['', '', () => screens.home()],
  history: ['History', 'history', () => screens.history()],
  insights: ['Insights', 'insights', () => screens.insights()],
  more: ['More', 'more', () => extra.more()],
  budget: ['Budget', 'more', () => screens.budget()],
  repeats: ['Repeating entries', 'more', () => extra.repeats()],
  friends: ['Friends', 'more', () => extra.friends()],
  person: ['Friends', 'more', (id) => extra.personScreen(id)],
  goals: ['Savings goals', 'more', () => extra.goals()],
  trips: ['Trips and events', 'more', () => extra.trips()],
  trip: ['Trips and events', 'more', (id) => extra.tripScreen(id)],
  balances: ['Cash and bank', 'more', () => extra.balances()],
  import: ['Import a bank statement', 'more', () => extra.importScreen()],
  year: ['Year in review', 'more', () => extra.yearScreen()],
  settings: ['Settings', 'more', () => screens.settings({ canInstall: !!installPrompt, installed: installed(), kept })],
};
const TABS = [['', 'home', 'Home'], ['history', 'list', 'History'], null, ['insights', 'chart', 'Insights'], ['more', 'more', 'More']];

let installPrompt = null;
let kept = null; // whether the browser agreed to keep the records, or null if it can't say
let shownDay = today();
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const route = () => {
  const [name, id = ''] = location.hash.replace(/^#\/?/, '').split('/');
  return Object.hasOwn(ROUTES, name) ? { name, id } : { name: '', id: '' };
};

nav.innerHTML = TABS.map((tab) => (tab
  ? `<a href="#/${tab[0]}" data-tab="${tab[0]}">${icon(tab[1])}<span>${tab[2]}</span></a>`
  : `<button type="button" class="add" data-add aria-label="Add an entry">${icon('plus')}</button>`)).join('');

function render() {
  const { name, id } = route();
  const [title, tab, draw] = ROUTES[name];
  setCurrency(state.currency);
  if (!state.categories.some((c) => c.id === view.category)) view.category = '';
  main.innerHTML = draw(id);
  document.title = title ? `${title} · Money Tracker` : 'Money Tracker';
  if (name === 'year') drawPicture();
  for (const link of nav.querySelectorAll('a')) {
    if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function go() {
  // The home-screen shortcut opens #/add: show home with the sheet over it.
  const adding = location.hash === '#/add';
  if (adding) window.history.replaceState(null, '', '#/');
  render();
  window.scrollTo(0, 0);
  main.querySelector('h1')?.focus({ preventScroll: true });
  if (view.scrollTo) {
    document.getElementById(view.scrollTo)?.scrollIntoView({ block: 'start' });
    view.scrollTo = '';
  }
  if (adding) addEntry();
}

function setMonth(month) {
  view.month = month;
  view.query = '';
  render();
}

// ---- files ----

async function hand(content, name, type) {
  const file = new File([content], name, { type });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error.name === 'AbortError') return false;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return true;
}

async function backup() {
  if (await hand(backupText(), `money-tracker-${today()}.json`, 'application/json')) {
    save((s) => { s.lastBackup = today(); });
    toast('Backup made. Keep the file somewhere other than this phone.');
  }
}

async function restore(input) {
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  let found;
  try {
    found = readBackup(await file.text());
  } catch (error) {
    toast(error.message);
    return;
  }
  const count = (n) => `${n} ${n === 1 ? 'entry' : 'entries'}`;
  const sure = await ask({
    title: 'Replace what is on this phone?',
    body: `The backup${found.saved ? ` from ${dayInText(found.saved)}` : ''} has ${count(found.state.entries.length)}. `
      + `It replaces the ${count(state.entries.length)} here now.${found.skipped ? ` ${count(found.skipped)} in the file could not be read and will be left out.` : ''}`,
    yes: 'Replace',
    danger: state.entries.length > 0,
  });
  if (!sure) return;
  const ok = replaceAll({ ...found.state, lastBackup: found.saved });
  addDue();
  changed();
  toast(ok ? `${count(found.state.entries.length)} restored` : 'Not restored. This browser is full or is blocking storage.');
}

async function openStatement(input) {
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  try {
    const { found, unread } = readStatement(await file.text());
    for (const row of found) row.chosen = !row.recorded;
    view.statement = { name: file.name, found, unread };
    render();
    window.scrollTo(0, 0);
  } catch (error) {
    toast(error.message);
  }
}

function drawPicture() {
  const canvas = document.getElementById('year-picture');
  const facts = canvas && yearFacts(view.year || today().slice(0, 4));
  if (facts) drawYear(canvas, facts, !!view.yearAmounts);
}

// ---- one-line add ----

main.addEventListener('submit', (e) => {
  if (!e.target.matches('[data-quick]')) return;
  e.preventDefault();
  if (!view.line.trim()) {
    document.getElementById('quick').focus();
    return;
  }
  const { tripName, ...found } = parseLine(view.line);
  if (!found.amount) return; // the preview already says what is missing

  const entry = { ...found, id: newId(), method: found.method || state.lastMethod, created: Date.now() };
  const wanted = tripName.toLowerCase();
  const plain = (name) => name.toLowerCase().replace(/\s+/g, '');
  const known = wanted && state.trips.find((t) => plain(t.name) === wanted);
  if (known) entry.trip = known.id;
  else if (wanted) {
    const made = { id: newId(), name: tripName };
    if (!save((s) => { s.trips.push(made); })) return;
    entry.trip = made.id;
  } else if (state.activeTrip) entry.trip = state.activeTrip;

  document.activeElement?.blur();
  if (!entry.category) {
    view.line = '';
    render();
    addEntry(entry);
    return;
  }
  const line = view.line;
  view.line = '';
  if (saveEntry(entry)) {
    toast(`${money(entry.amount)} ${entry.kind === 'income' ? 'received as' : 'spent on'} ${category(entry.category).name}`, { label: 'Change', run: () => changeEntry(entry.id) });
  } else view.line = line;
});

// ---- taps ----

const actions = {
  day: (date) => { view.day = view.day === date ? '' : date; render(); main.querySelector(`[data-id="${date}"]`)?.focus({ preventScroll: true }); },
  'see-day': (date) => {
    Object.assign(view, { month: monthOf(date), category: '', query: '', scrollTo: `day-${date}` });
    location.hash = '#/history';
  },
  'new-repeat': addRepeat,
  repeat: changeRepeat,
  'new-person': () => sheets.openPerson(null),
  'edit-person': (id) => sheets.openPerson(id),
  'paid-in': (id) => sheets.openSettle(id, 'in'),
  'paid-out': (id) => sheets.openSettle(id, 'out'),
  settlement: sheets.deleteSettlement,
  qr: sheets.openQr,
  remind: sheets.remind,
  'new-goal': () => sheets.openGoal(null),
  'edit-goal': (id) => sheets.openGoal(id),
  'goal-in': (id) => sheets.openGoalMove(id, 'in'),
  'goal-out': (id) => sheets.openGoalMove(id, 'out'),
  'new-trip': () => sheets.openTrip(null, (id) => { location.hash = `#/trip/${id}`; }),
  'edit-trip': (id) => sheets.openTrip(id),
  'start-trip': (id) => save((s) => { s.activeTrip = id; }),
  'stop-trip': () => save((s) => { s.activeTrip = null; }),
  count: sheets.openCount,
  transfer: sheets.openTransfer,
  'delete-transfer': sheets.deleteTransfer,
  'pick-statement': () => document.getElementById('statement-file').click(),
  'add-rows': () => {
    const rows = view.statement.found.filter((r) => r.chosen);
    if (!rows.length) {
      toast('Tick at least one entry first.');
      return;
    }
    const before = view.statement;
    view.statement = null;
    if (save((s) => addRows(s, rows))) {
      location.hash = '#/history';
      toast(`${rows.length} ${rows.length === 1 ? 'entry' : 'entries'} added`);
    } else {
      view.statement = before;
      render();
    }
  },
  year: (by) => { view.year = String(Number(view.year || today().slice(0, 4)) + Number(by)); render(); },
  'share-year': () => {
    const canvas = document.getElementById('year-picture');
    canvas.toBlob((blob) => hand(blob, `my-year-${view.year || today().slice(0, 4)}.png`, 'image/png'), 'image/png');
  },
};

document.addEventListener('click', async (e) => {
  const el = e.target.closest('button, a');
  if (!el || el.closest('dialog')) return;
  const d = el.dataset;
  if (d.do) actions[d.do](d.id, el);
  else if ('add' in d) addEntry();
  else if (d.entry) changeEntry(d.entry);
  else if ('budget' in d) openBudget();
  else if (d.category) openCategory(d.category);
  else if (d.newCategory) openCategory(null, d.newCategory);
  else if (d.month) setMonth(shiftMonth(view.month, Number(d.month)));
  else if (d.goMonth) setMonth(d.goMonth);
  else if (d.showCategory) {
    Object.assign(view, { category: d.showCategory, query: '' });
    location.hash = '#/history';
  } else if ('backup' in d) backup();
  else if ('csv' in d) {
    if (!state.entries.length) toast('There is nothing to export yet.');
    else hand(csvText(), `money-tracker-${today()}.csv`, 'text/csv');
  } else if ('restore' in d) document.getElementById('restore-file').click();
  else if ('install' in d) {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    render();
  } else if ('erase' in d) {
    const n = state.entries.length;
    const sure = await ask({
      title: 'Delete everything?',
      body: `${n} ${n === 1 ? 'entry' : 'entries'} and everything you set up, including friends, goals and trips, will be deleted from this phone. This cannot be undone.`,
      yes: 'Delete everything',
      danger: true,
    });
    if (!sure) return;
    const ok = eraseAll();
    changed();
    toast(ok ? 'Everything deleted' : 'Not deleted. This browser is blocking storage.');
  }
});

// Keep keyboard and screen reader focus on the same control after a redraw.
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-month], [data-go-month]');
  if (!el) return;
  const { month, goMonth } = el.dataset;
  main.querySelector(month ? `[data-month="${month}"]` : `[data-go-month="${goMonth}"]`)?.focus({ preventScroll: true });
});

main.addEventListener('input', (e) => {
  if (e.target.id === 'search') {
    view.query = e.target.value;
    document.getElementById('history-list').innerHTML = screens.historyList();
  }
  if (e.target.id === 'quick') {
    view.line = e.target.value;
    document.getElementById('quick-preview').innerHTML = screens.quickPreview();
  }
});
main.addEventListener('change', (e) => {
  if (e.target.id === 'category-filter') {
    view.category = e.target.value;
    document.getElementById('history-list').innerHTML = screens.historyList();
  }
  if (e.target.id === 'currency') save((s) => { s.currency = e.target.value; });
  if (e.target.id === 'restore-file') restore(e.target);
  if (e.target.id === 'statement-file') openStatement(e.target);
  if (e.target.id === 'year-amounts') { view.yearAmounts = e.target.checked; drawPicture(); }
  const { pick, sort } = e.target.dataset;
  if (pick || sort) {
    const row = view.statement.found.find((r) => r.id === (pick || sort));
    if (pick) row.chosen = e.target.checked;
    else {
      row.withdrawal = e.target.value === 'withdrawal';
      if (!row.withdrawal) row.category = e.target.value;
    }
    document.getElementById('add-rows').textContent = extra.addLabel();
  }
});

// ---- the outside world ----

document.addEventListener('data-changed', render);
document.addEventListener('data-changed', () => protect(), { once: true });
window.addEventListener('hashchange', go);
window.addEventListener('storage', (e) => {
  if (isOurKey(e.key)) { reload(); render(); }
});
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  if (route().name === 'settings') render();
});
window.addEventListener('appinstalled', () => { installPrompt = null; render(); protect(); });

// Asks the browser not to clear the records when the phone runs low on space. Browsers
// decide for themselves, and are more willing once the app is installed or in regular use.
async function protect({ ask = true } = {}) {
  try {
    kept = await navigator.storage.persisted() || (ask && await navigator.storage.persist());
  } catch {
    kept = null; // older browsers have no way to ask
  }
  const line = document.getElementById('kept');
  if (line) line.textContent = screens.keptText(kept);
}

// Phones keep apps open for days, so catch the date changing while away.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || shownDay === today()) return;
  if (view.month === monthOf(shownDay)) view.month = monthOf(today());
  shownDay = today();
  bringUpToDate();
  if (!document.querySelector('dialog[open]')) render();
});

// Adds repeating entries that fell due since the app was last open.
function bringUpToDate() {
  const added = addDue();
  if (!added.length) return;
  const names = [...new Set(added.map((e) => e.note || category(e.category).name))];
  toast(names.length > 2 ? `${added.length} repeating entries added` : `${names.join(' and ')} added`);
}

bringUpToDate();
go();
protect({ ask: installed() && state.entries.length > 0 });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
