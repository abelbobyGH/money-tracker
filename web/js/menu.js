// The menu that finds anything in the app, and the keys for people using a keyboard.

import { state, latest, category } from './store.js';
import { money, dayLabel } from './format.js';
import { icon } from './icons.js';
import { esc, openSheet, undo } from './ui.js';
import { THEMES, MODES } from './themes.js';

const mac = /Mac|iP(hone|ad|od)/.test(navigator.platform);
const COMMAND = mac ? '⌘' : 'Ctrl ';
const keyboard = matchMedia('(hover: hover) and (pointer: fine)');
export const hasKeys = () => keyboard.matches;

const TAB_KEYS = ['', 'history', 'insights', 'more'];
// Address, icon, name, and other words someone might look for.
const PAGES = [
  ['', 'home', 'Home', 'today latest left spend'],
  ['history', 'list', 'History', 'entries past search'],
  ['insights', 'chart', 'Insights', 'charts calendar where it went'],
  ['more', 'more', 'More', 'menu'],
  ['bill', 'receipt', 'Split a bill', 'photo picture scan receipt restaurant share'],
  ['budget', 'gauge', 'Budget', 'monthly limits category'],
  ['repeats', 'repeat', 'Repeating entries', 'subscriptions rent recharge'],
  ['friends', 'people', 'Friends', 'owe owed settle people'],
  ['goals', 'flag', 'Savings goals', 'save put aside'],
  ['trips', 'plane', 'Trips and events', 'travel'],
  ['balances', 'wallet', 'Cash and bank', 'balance money'],
  ['import', 'load', 'Import a bank statement', 'csv upload'],
  ['year', 'star', 'Year in review', 'share picture'],
  ['theme', 'palette', 'Theme', 'colors dark light look coco duck crab elephant deer mascot'],
  ['settings', 'sliders', 'Settings', 'backup restore currency install share delete vibration haptic'],
];
// What app.js calls it, icon, name, other words and its key. The first ones show before anything is typed.
const DEEDS = () => [
  ['add', 'plus', 'Add an entry', 'new spent received expense income', 'N'],
  ['peek', state.hide ? 'eye' : 'shut', state.hide ? 'Show amounts' : 'Hide amounts', 'privacy eye', 'V'],
  ['backup', 'load', 'Save a backup', 'file password export'],
  ['categories', 'tag', 'Categories', 'edit change rename icon remove delete add'],
  ['new-category', 'tag', 'New category', 'add make'],
  ['new-repeat', 'repeat', 'New repeating entry', 'subscription add'],
  ['new-person', 'people', 'Add a friend', 'new person'],
  ['new-goal', 'flag', 'New savings goal', 'add'],
  ['new-trip', 'plane', 'New trip or event', 'add'],
  ['budget', 'gauge', state.budget ? 'Change the monthly budget' : 'Set a monthly budget', 'limit'],
  ['count', 'wallet', 'Count my cash', 'balance check', '', 'cash'],
  ['count', 'bank', 'Check my bank balance', '', '', 'bank'],
  ['transfer', 'wallet', 'Took out cash', 'atm withdraw', '', 'cash'],
  ['transfer', 'bank', 'Paid in cash', 'deposit', '', 'bank'],
  ['streak', 'check', 'My streak', 'days in a row flame nothing spent today'],
  ['forecast', 'chart', 'Month-end forecast', 'see why heading over under predict'],
  ['story', 'star', 'Monthly story', 'cards share last month recap'],
  ['tour', 'guide', 'Take the tour', 'help tutorial guide how learn show around features'],
  ['export', 'load', 'Export for Excel or Sheets', 'csv spreadsheet'],
  ['share-app', 'people', 'Share Kudukka', 'send link app friend invite'],
  ...THEMES.filter((t) => t.id !== state.theme).map((t) => ['theme', 'palette', `${t.name} theme`, 'color look', '', t.id]),
  ...MODES.filter(([id]) => id !== state.mode).map(([id, name]) => ['mode', 'palette', id === 'auto' ? 'Light or dark: match the phone' : `${name} mode`, 'theme look', '', id]),
  ...(keyboard.matches ? [['keys', 'dots', 'Keyboard shortcuts', 'help', '?']] : []),
];
const FIRST = 3;

// The same names and notes come up over and over, so what was worked out for one is kept.
function remember(work) {
  const kept = new Map();
  return (text) => {
    if (!kept.has(text)) {
      if (kept.size > 5000) kept.clear();
      kept.set(text, work(text));
    }
    return kept.get(text);
  };
}
const plain = remember((text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')); // so José is found by typing jose
const wordsOf = (text) => plain(text).split(/[\s,:/-]+/).filter(Boolean);
const FILLER = new Set(['a', 'an', 'and', 'for', 'in', 'my', 'of', 'or', 'the', 'to']);
const saying = remember((text) => wordsOf(text).filter((w) => !FILLER.has(w)));

// The items that have every word typed at the start of one of theirs. The closest names come first.
export function pickFrom(items, query) {
  const said = saying(query);
  const wanted = said.length ? said : wordsOf(query);
  const has = (words) => wanted.every((w) => words.some((x) => x.startsWith(w)));
  const rank = ({ name, more = '' }) => {
    if (plain(name).startsWith(plain(query.trim()))) return 0;
    return has(saying(name)) ? 1 : has(saying(`${name} ${more}`)) ? 2 : 3;
  };
  return items.map((item) => [rank(item), item]).filter(([n]) => n < 3).sort(([a], [b]) => a - b).map(([, item]) => item);
}

function found(query, entriesToSearch) {
  const pages = PAGES.map(([to, picture, name, more]) => ({ to, picture, name, more, key: TAB_KEYS.includes(to) ? String(TAB_KEYS.indexOf(to) + 1) : '' }));
  const deeds = DEEDS().map(([run, picture, name, more, key = '', id]) => ({ run, id, picture, name, more, key }));
  if (!query.trim()) return [...deeds.slice(0, FIRST), ...pages];
  const own = [
    ...state.people.map((p) => ({ to: `person/${p.id}`, picture: 'people', name: p.name, under: 'Friend' })),
    ...state.trips.map((t) => ({ to: `trip/${t.id}`, picture: 'plane', name: t.name, under: 'Trip or event' })),
  ];
  return [...pickFrom([...own, ...deeds, ...pages], query).slice(0, 12),
    ...pickFrom(entriesToSearch(), query).slice(0, 6).map((x) => ({ ...x, under: dayLabel(x.entry.date), side: `${x.entry.kind === 'income' ? '+' : ''}${money(x.entry.amount)}` }))];
}

// `act` does one of the things app.js knows by name.
export function openMenu(act, { quick = false } = {}) {
  if (document.querySelector('.sheet[open]')) return;
  const dialog = openSheet(`
    <div class="menu-line">${icon('search')}
      <input type="text" id="menu-text" aria-label="Find anything" role="combobox" aria-expanded="true" aria-controls="menu-list" aria-autocomplete="list" autofocus
        placeholder="Find anything" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="60">
      <button type="button" class="text-button" data-close>Close</button></div>
    <ul id="menu-list" role="listbox" aria-label="Results"></ul>
    <p class="empty" id="menu-none" role="status"></p>`, { label: 'Find anything', className: `menu ${quick ? 'at-once' : ''}` });
  const input = dialog.querySelector('input');
  const list = dialog.querySelector('ul');
  let items = [];
  let entries = null; // made once, when something is first typed
  const allEntries = () => (entries ??= latest(Infinity).map((e) => {
    const c = category(e.category);
    return { run: 'entry', id: e.id, picture: c.icon, name: e.note || c.name, more: `${c.name} ${e.amount / 100}`, entry: e };
  }));
  let on = 0;

  const mark = (n, { scroll = true } = {}) => {
    list.children[on]?.setAttribute('aria-selected', 'false');
    on = n;
    const row = list.children[on];
    row?.setAttribute('aria-selected', 'true');
    if (row) input.setAttribute('aria-activedescendant', row.id);
    else input.removeAttribute('aria-activedescendant');
    if (scroll) row?.scrollIntoView({ block: 'nearest' });
  };
  const show = () => {
    items = found(input.value, allEntries);
    list.innerHTML = items.map((x, n) => `<li role="option" id="menu-${n}" data-n="${n}" aria-selected="false" class="row">
      <span class="tile">${icon(x.picture)}</span>
      <span class="row-text"><b>${esc(x.name)}</b>${x.under ? `<small>${esc(x.under)}</small>` : ''}</span>
      ${x.side ? `<span class="row-amount">${x.side}</span>` : ''}${x.key ? `<kbd>${x.key}</kbd>` : ''}</li>`).join('');
    dialog.querySelector('#menu-none').textContent = items.length ? '' : `Nothing matches “${input.value.trim()}”.`;
    dialog.scrollTop = 0;
    mark(0, { scroll: false });
  };
  const choose = (n) => {
    const item = items[n];
    if (!item || !dialog.open) return;
    dialog.close();
    if (item.run) act(item.run, item.id);
    else location.hash = `#/${item.to}`;
  };

  input.addEventListener('input', show);
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (by && items.length) mark((on + by + items.length) % items.length);
    else if (e.key === 'Enter') choose(on);
    else return;
    e.preventDefault();
  });
  list.addEventListener('click', (e) => {
    const row = e.target.closest('[data-n]');
    if (row) choose(Number(row.dataset.n));
  });
  // Only when the mouse moves, not when the list moves under it.
  list.addEventListener('pointermove', (e) => {
    const row = e.pointerType === 'mouse' && e.target.closest('[data-n]');
    if (row && Number(row.dataset.n) !== on) mark(Number(row.dataset.n), { scroll: false });
  });
  show();
}

const SHORTCUTS = [
  [`${COMMAND}K`, 'Find anything'],
  ['N', 'Add an entry'],
  ['/', 'Search your entries'],
  ['1 2 3 4', 'Home, History, Insights, More'],
  ['← →', 'The month before or after'],
  ['V', 'Hide or show amounts'],
  [`${COMMAND}Z`, 'Undo, while the message is there'],
  ['Enter', 'Save what is open'],
  ['Esc', 'Close what is open'],
  ['?', 'Show this list'],
];
export const openKeys = () => openSheet(`
  <h2>Keyboard shortcuts</h2>
  <dl class="keys">${SHORTCUTS.map(([keys, what]) => `<div><dt>${what}</dt><dd>${(keys.includes(COMMAND) ? [keys] : keys.split(' ')).map((k) => `<kbd>${k}</kbd>`).join(' ')}</dd></div>`).join('')}</dl>
  ${state.keys ? '' : '<p>The ones that are a single key are turned off in Settings.</p>'}
  <button type="button" class="button quiet wide" data-close>Close</button>`, { label: 'Keyboard shortcuts', className: 'small at-once' });

// `act` does one of the things app.js knows by name. `month` moves by one, where there are months.
export function startKeys(act, { month, find }) {
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.isComposing || e.altKey) return;
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (e.shiftKey) return;
      if (key === 'k') {
        e.preventDefault(); // the browser's own is a web search
        const open = document.querySelector('.menu[open]');
        if (open) open.close();
        else openMenu(act, { quick: true });
      } else if (key === 'z' && !e.target.closest('input, textarea') && document.querySelector('#toast.show')) {
        e.preventDefault();
        undo();
      }
      return;
    }
    if (!state.keys || e.repeat || (e.shiftKey && key.startsWith('arrow')) || e.target.closest('input, select, textarea') || document.querySelector('.sheet[open]')) return;
    const run = {
      n: () => act('add'),
      v: () => act('peek'),
      '/': find,
      '?': openKeys,
      arrowleft: () => month(-1),
      arrowright: () => month(1),
    }[key] || (TAB_KEYS[key - 1] !== undefined && (() => { location.hash = `#/${TAB_KEYS[key - 1]}`; }));
    if (!run) return;
    e.preventDefault();
    run();
  });
}

// Where there is a keyboard and room beside the app, a button says how to open the menu.
export const keysHint = () => `<button type="button" id="hint" data-do="menu"><kbd>${COMMAND}K</kbd> Find anything</button>`;
