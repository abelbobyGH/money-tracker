// Moves between screens and connects taps to actions.

import { state, category, newId, reload, isOurKey, readBackup, replaceAll, eraseAll, csvText, lockOf } from './store.js';
import { setCurrency, setHidden, money, today, monthOf, shiftMonth, monthName, dayInText } from './format.js';
import { icon } from './icons.js';
import { save, ask, share, toast, changed, say, wayBackTo } from './ui.js';
import { addEntry, changeEntry, changeRepeat, addRepeat, saveEntry } from './entry.js';
import { openCategory, openCategories, openBudget } from './category.js';
import * as sheets from './sheets.js';
import * as screens from './screens.js';
import * as extra from './more.js';
import { addDue } from './repeat.js';
import { parseLine } from './parse.js';
import { readStatement, addRows } from './statement.js';
import { yearFacts, drawYear } from './year.js';
import { stickerFile, speak, keepPack } from './mascots.js';
import { changeLook, openLooks } from './looks.js';
import { openTour, isNew } from './tour.js';
import { streak, openStreak, nothingSpent, MARKS } from './streak.js';
import { openForecast } from './forecast.js';
import { openStory } from './story.js';
import { openMenu, openKeys, startKeys, keysHint } from './menu.js';
import { startPages, goBack } from './pages.js';
import { buzz, startBuzz } from './buzz.js';
import { movePage } from './iphone.js';
import { billScreen, billDrawn, billActions, billInput, billChange, addBillPerson } from './bill-screen.js';

const { view } = screens;
const main = document.getElementById('app');
const nav = document.getElementById('nav');
const HOME_PAGE = 'https://abelbobygh.github.io/money-tracker/'; // where other people can get the app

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
  bill: ['Split a bill', 'more', () => billScreen()],
  goals: ['Savings goals', 'more', () => extra.goals()],
  trips: ['Trips and events', 'more', () => extra.trips()],
  trip: ['Trips and events', 'more', (id) => extra.tripScreen(id)],
  balances: ['Cash and bank', 'more', () => extra.balances()],
  import: ['Import a bank statement', 'more', () => extra.importScreen()],
  year: ['Year in review', 'more', () => extra.yearScreen()],
  theme: ['Theme', 'more', () => extra.themeScreen()],
  settings: ['Settings', 'more', () => screens.settings({ canInstall: !!installPrompt, installed: installed(), kept })],
};
// Screens that open from another screen behind More, not from More itself.
const DEEPER = ['person', 'trip', 'bill'];
const TABS = [['', 'home', 'Home'], ['history', 'list', 'History'], null, ['insights', 'chart', 'Insights'], ['more', 'more', 'More']];

let installPrompt = null;
let kept = null; // whether the browser agreed to keep the records, or null if it can't say
let shownDay = today();
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const route = (hash = location.hash) => {
  const [name, id = ''] = hash.replace(/^#?\/?/, '').split('/');
  return Object.hasOwn(ROUTES, name) ? { name, id } : { name: '', id: '' };
};
const depthOf = (hash) => {
  const { name } = route(hash);
  return TABS.some((tab) => tab?.[0] === name) ? 0 : DEEPER.includes(name) ? 2 : 1;
};

nav.innerHTML = TABS.map((tab, n) => {
  const key = n < 2 ? n + 1 : n;
  return tab
    ? `<a href="#/${tab[0]}" data-tab="${tab[0]}" title="${tab[2]} (${key})" aria-keyshortcuts="${key}">${icon(tab[1])}<span>${tab[2]}</span></a>`
    : `<button type="button" class="add" data-add aria-label="Add an entry" title="Add an entry (N)" aria-keyshortcuts="N">${icon('plus')}</button>`;
}).join('');
nav.insertAdjacentHTML('afterend', keysHint());

function render() {
  const { name, id } = route();
  const [title, tab, draw] = ROUTES[name];
  setCurrency(state.currency);
  setHidden(state.hide);
  window.setLook(state);
  if (!state.categories.some((c) => c.id === view.category)) view.category = '';
  const goBackTo = main.contains(document.activeElement) && wayBackTo(document.activeElement);
  main.innerHTML = draw(id);
  if (goBackTo) goBackTo(); // a screen reader or keyboard stays where it was
  main.removeAttribute('aria-busy');
  // Hidden amounts keep the usual size, so the page does not jump when the eye is tapped.
  if (!state.hide) for (const el of main.querySelectorAll('.hero')) el.style.setProperty('--n', el.textContent.length);
  document.title = title ? `${title} · Kudukka` : 'Kudukka';
  if (name === 'year') drawPicture();
  if (name === 'bill') billDrawn();
  for (const link of nav.querySelectorAll('a')) {
    if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

// Draws the screen in the address bar and scrolls it to a place.
function go(place) {
  // The home-screen shortcut opens #/add: show home with the sheet over it.
  const adding = location.hash === '#/add';
  if (adding) window.history.replaceState(window.history.state, '', '#/');
  render();
  movePage(place);
  main.querySelector('h1')?.focus({ preventScroll: true });
  if (view.scrollTo) {
    document.getElementById(view.scrollTo)?.scrollIntoView({ block: 'start' });
    view.scrollTo = '';
  }
  if (view.find) document.getElementById('search')?.focus();
  view.find = false;
  if (adding) addEntry();
}

function setMonth(month) {
  view.month = month;
  view.query = '';
  render();
  say(monthName(month));
}

// ---- files ----

async function hand(content, name, type) {
  const file = new File([content], name, { type });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    // Phones open the share menu only right after a tap, and locking a file can outlast one.
    if (navigator.userActivation?.isActive === false
      && !await ask({ title: 'Your file is ready', body: 'Choose where to keep it.', yes: 'Choose' })) return false;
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
  const made = await sheets.openBackup();
  if (!made) return;
  if (await hand(made.text, `kudukka-${today()}${made.locked ? '-locked' : ''}.json`, 'application/json')) {
    save((s) => { s.lastBackup = today(); });
    toast(made.locked ? 'Locked backup made. Keep it somewhere other than this phone, and remember the password.'
      : 'Backup made. Keep the file somewhere other than this phone.');
  }
}

async function restore(input) {
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  let found;
  try {
    let text = await file.text();
    const locked = lockOf(text);
    if (locked) text = await sheets.openLocked(locked);
    if (text === null) return;
    found = readBackup(text);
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
  const before = state;
  const ok = replaceAll({ ...found.state, lastBackup: found.saved });
  addDue();
  changed();
  if (ok) toast(`${count(found.state.entries.length)} restored`, { label: 'Undo', run: () => { replaceAll(before); changed(); } });
  else toast('Not restored. This browser is full or is blocking storage.');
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
    movePage(0);
  } catch (error) {
    toast(error.message);
  }
}

function exportCsv() {
  if (!state.entries.length) toast('There is nothing to export yet.');
  else hand(csvText(), `kudukka-${today()}.csv`, 'text/csv');
}

let pictureSticker = null; // the theme's sticker in the year picture, once it has loaded

function drawPicture() {
  const canvas = document.getElementById('year-picture');
  const facts = canvas && yearFacts(view.year || today().slice(0, 4));
  if (!facts) return;
  const file = stickerFile('rich');
  const loaded = pictureSticker?.getAttribute('src') === file;
  drawYear(canvas, facts, view.yearAmounts && !state.hide, loaded ? pictureSticker : null);
  if (loaded) return;
  const image = new Image();
  image.onload = () => {
    if (file !== stickerFile('rich')) return; // the theme has changed meanwhile
    pictureSticker = image;
    drawPicture();
  };
  image.src = file;
}

// ---- one-line add ----

function showLine(line) {
  view.line = line;
  const box = document.getElementById('quick');
  if (!box) return;
  box.value = line;
  document.getElementById('quick-preview').innerHTML = screens.quickPreview();
}

main.addEventListener('submit', (e) => {
  if (e.target.matches('[data-bill-person]')) { e.preventDefault(); addBillPerson(e.target); return; }
  if (!e.target.matches('[data-quick]')) return;
  e.preventDefault();
  if (!view.line.trim()) {
    document.getElementById('quick').focus();
    return;
  }
  const { tripName, ...found } = parseLine(view.line);
  if (!found.amount) return; // the preview already says what is missing

  const entry = { ...found, id: newId(), method: found.method || state.lastMethod, created: Date.now() };
  let newTrip = null;
  const wanted = tripName.toLowerCase();
  const plain = (name) => name.toLowerCase().replace(/\s+/g, '');
  const known = wanted && state.trips.find((t) => plain(t.name) === wanted);
  if (known) entry.trip = known.id;
  else if (wanted) {
    newTrip = { id: newId(), name: tripName };
    entry.trip = newTrip.id;
  } else if (state.activeTrip) entry.trip = state.activeTrip;

  document.activeElement?.blur();
  const line = view.line;
  if (!entry.category) {
    view.line = '';
    render();
    // Closed without saving, the line comes back. Saved after all, it goes.
    addEntry(entry, { newTrip, closed: (saved) => {
      if (saved ? view.line === line : !view.line) showLine(saved ? '' : line);
    } });
    return;
  }
  view.line = '';
  if (saveEntry(entry, null, newTrip)) {
    toast(`${money(entry.amount)} ${entry.kind === 'income' ? 'received as' : 'spent on'} ${category(entry.category).name}`, { label: 'Change', run: () => changeEntry(entry.id) });
  } else view.line = line;
});

// ---- taps ----

const act = (name, id, el) => actions[name](id, el);

const actions = {
  ...billActions,
  add: () => addEntry(),
  entry: changeEntry,
  budget: () => openBudget(),
  backup,
  export: exportCsv,
  menu: () => openMenu(act),
  keys: openKeys,
  'more-found': () => {
    const list = document.getElementById('history-list');
    const before = list.querySelectorAll('.row').length;
    view.shown += screens.PAGE;
    list.innerHTML = screens.historyList();
    list.querySelectorAll('.row')[before]?.focus({ preventScroll: true });
  },
  'share-app': () => share({
    title: 'Kudukka',
    text: 'Kudukka is a free money tracker that works without internet and keeps your records on your own phone.',
    url: HOME_PAGE,
    copied: 'Link copied. Paste it into a message.',
  }),
  theme: (id) => changeLook('theme', id),
  mode: (id) => changeLook('mode', id),
  looks: openLooks,
  months: () => screens.openMonths((month) => { view.month = month; location.hash = '#/insights'; }),
  tour: () => openTour(act, { installed: installed() }),
  streak: openStreak,
  forecast: openForecast,
  story: (month) => openStory(month || shiftMonth(monthOf(today()), -1), hand),
  'nothing-spent': nothingSpent,
  day: (date) => { view.day = view.day === date ? '' : date; render(); main.querySelector(`[data-id="${date}"]`)?.focus({ preventScroll: true }); },
  'see-day': (date) => {
    Object.assign(view, { month: monthOf(date), category: '', query: '', scrollTo: `day-${date}` });
    location.hash = '#/history';
  },
  categories: () => openCategories(),
  'new-category': () => openCategory(null, 'expense'),
  'new-repeat': addRepeat,
  repeat: changeRepeat,
  'new-person': () => sheets.openPerson(null),
  'edit-person': (id) => sheets.openPerson(id),
  'remove-person': (id) => { if (sheets.removeFriend(id)) location.hash = '#/friends'; },
  'paid-in': (id) => sheets.openSettle(id, 'in'),
  'paid-out': (id) => sheets.openSettle(id, 'out'),
  settlement: sheets.changeSettlement,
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
  'change-transfer': sheets.changeTransfer,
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
  peek: () => {
    if (!save((s) => { s.hide = !s.hide; })) return;
    main.querySelector('[data-do="peek"]')?.focus({ preventScroll: true });
    if (state.hide) toast('Amounts are hidden. Tap the eye to show them.');
  },
  pet: (mood, el) => {
    el.classList.remove('petted');
    void el.offsetWidth; // so a second tap starts the hop or wag again
    el.classList.add('petted');
    toast(speak(mood));
  },
  'share-year': () => {
    const canvas = document.getElementById('year-picture');
    canvas.toBlob((blob) => hand(blob, `my-year-${view.year || today().slice(0, 4)}.png`, 'image/png'), 'image/png');
  },
};

document.addEventListener('click', async (e) => {
  const el = e.target.closest('button, a');
  if (!el || el.closest('dialog')) return;
  const d = el.dataset;
  if (el.matches('.back') && goBack()) e.preventDefault();
  else if (d.do) act(d.do, d.id, el);
  else if ('add' in d) addEntry();
  else if (d.entry) changeEntry(d.entry);
  else if ('budget' in d) openBudget();
  else if (d.category) openCategory(d.category);
  else if (d.month) setMonth(shiftMonth(view.month, Number(d.month)));
  else if (d.goMonth) setMonth(d.goMonth);
  else if (d.showCategory) {
    Object.assign(view, { category: d.showCategory, query: '' });
    location.hash = '#/history';
  } else if ('backup' in d) backup();
  else if ('csv' in d) exportCsv();
  else if ('restore' in d) document.getElementById('restore-file').click();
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
    if (ok) Object.assign(view, { line: '', query: '', category: '', day: '', statement: null });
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

// Once typing pauses, or every letter would be read out.
let finding;
function sayFound() {
  clearTimeout(finding);
  finding = setTimeout(() => {
    const n = screens.shownEntries().length;
    if (route().name === 'history') say(n ? `${n} ${n === 1 ? 'entry' : 'entries'}` : 'Nothing found');
  }, 700);
}

main.addEventListener('input', (e) => {
  billInput(e);
  if (e.target.id === 'search') {
    view.query = e.target.value;
    view.shown = 0;
    document.getElementById('history-list').innerHTML = screens.historyList();
    sayFound();
  }
  if (e.target.id === 'quick') {
    view.line = e.target.value;
    document.getElementById('quick-preview').innerHTML = screens.quickPreview();
  }
});
main.addEventListener('change', (e) => {
  billChange(e);
  if (e.target.id === 'category-filter') {
    view.category = e.target.value;
    view.shown = 0;
    document.getElementById('history-list').innerHTML = screens.historyList();
    sayFound();
  }
  const { name: field, value } = e.target;
  if (field === 'theme' || field === 'mode') changeLook(field, value);
  if (e.target.id === 'currency') save((s) => { s.currency = e.target.value; });
  if (e.target.id === 'keys') save((s) => { s.keys = e.target.checked; });
  if (e.target.id === 'buzz') {
    save((s) => { s.buzz = e.target.checked; });
    buzz(); // so turning it on shows what it feels like
  }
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
// Reaching 3, 7, 30, 100 or 365 days opens the streak, once whatever was open has closed.
let lastRun = streak();
let cheered = '';
document.addEventListener('data-changed', () => {
  const run = streak();
  const reached = run.done && !lastRun.done && run.count === lastRun.count + 1 && MARKS.includes(run.count);
  lastRun = run;
  if (!reached || cheered === today()) return;
  cheered = today();
  setTimeout(() => { if (streak().done && !document.querySelector('dialog[open]')) openStreak(); }, 500);
});
document.fonts?.ready.then(() => { if (route().name === 'year') drawPicture(); }); // a picture keeps the font it was drawn with
document.addEventListener('data-changed', () => protect(), { once: true });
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

// ---- keys ----

startKeys(act, {
  month: (by) => {
    const { name } = route();
    if (name === 'history' || name === 'insights') setMonth(shiftMonth(view.month, by));
  },
  find: () => {
    if (route().name === 'history') document.getElementById('search').focus();
    else {
      view.find = true;
      location.hash = '#/history';
    }
  },
});

// ---- updates ----

// The app opens from the copy on the phone, and a newer one is fetched behind it. Phones keep
// apps open for days, so look again when it comes back, and say when a new one is ready.
if ('serviceWorker' in navigator) {
  const workers = navigator.serviceWorker;
  let updating = !!workers.controller; // the first install is not an update
  let looked = Date.now();
  workers.addEventListener('controllerchange', () => {
    if (updating) toast('A new version of Kudukka is ready.', { label: 'Use it', run: () => location.reload() });
    updating = true;
    keepPack();
  });
  workers.register('sw.js').then((app) => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - looked < 36e5) return;
      looked = Date.now();
      app.update().catch(() => {}); // no internet: try again next time
    });
  }).catch(() => {}); // the app still works, but only with internet
}

startBuzz();
setTimeout(keepPack, 3000); // once the screen is up
bringUpToDate();
startPages({ draw: go, depthOf });
protect({ ask: installed() && state.entries.length > 0 });
// The first time the app is opened, once Home has been seen.
if (isNew()) setTimeout(() => { if (isNew() && !route().name && !document.querySelector('.sheet[open]')) act('tour'); }, 600);
