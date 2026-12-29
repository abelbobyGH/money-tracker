// The sheet for adding or changing one entry, or the entry a repeat adds.

import {
  state, categoriesOf, category, fallbackCategory, trip, newId, addOnce, takeOut, spentIn, groupTotals, entriesIn, METHODS, EVERY,
} from './store.js';
import {
  money, realMoney, symbol, parseAmount, tidyAmount, amountForEditing, today, dayLabel, dayInText, isRealDate, monthOf,
} from './format.js';
import { icon } from './icons.js';
import { buzz } from './buzz.js';
import { esc, openSheet, save, saveWithUndo, toast } from './ui.js';
import { openCategory, openCategories } from './category.js';
import { openSplit, nameList } from './split.js';
import { openTrip } from './sheets.js';
import { resolveSplit, splitChoices } from './ledger.js';
import { addDue, isRepeated, nextDate } from './repeat.js';
import { keepDay } from './streak.js';

// Holding erase: how long before it repeats, and how long between digits after that.
const HOLD = 400;
const REPEAT = 70;
const LIT = 90; // how long a key stays lit after a quick tap, so it can be seen

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'erase'];

const blank = () => ({
  id: newId(), kind: 'expense', amount: 0, category: null, date: today(), method: state.lastMethod, note: '', created: Date.now(),
  ...(state.activeTrip ? { trip: state.activeTrip } : {}),
});

// `newTrip` is a trip named in a line on Home, made only if the entry is saved. `closed` hears whether it was.
export const addEntry = (preset = {}, more = {}) => openSheetFor({ draft: { ...blank(), ...preset }, ...more });
export const changeEntry = (id) => {
  const existing = state.entries.find((e) => e.id === id);
  if (existing) openSheetFor({ draft: { ...existing }, existing });
};
export const changeRepeat = (id) => {
  const rule = state.repeats.find((r) => r.id === id);
  if (rule) openSheetFor({ draft: { ...rule, date: nextDate(rule) }, rule });
};
export const addRepeat = () => openSheetFor({ draft: { ...blank(), trip: undefined }, every: 'month' });

function openSheetFor({ draft, existing = null, rule = null, every = '', newTrip = null, closed = null }) {
  if (document.querySelector('.entry[open]')) return;
  const repeating = !!(rule || every);
  const title = rule ? 'Change repeating entry' : every ? 'New repeating entry' : existing ? 'Change entry' : 'Add an entry';
  let sharing = splitChoices(draft);
  let saved = false;

  const dialog = openSheet(`
    <form novalidate>
      <header class="sheet-head">
        <button type="button" class="text-button" data-close>Cancel</button>
        <fieldset class="segments">
          <legend class="sr">Type</legend>
          <label><input type="radio" name="kind" value="expense"><span>Spent</span></label>
          <label><input type="radio" name="kind" value="income"><span>Received</span></label>
        </fieldset>
        ${existing || rule
          ? `<button type="button" class="icon-button" data-delete aria-label="${rule ? 'Stop repeating' : 'Delete this entry'}">${icon('trash')}</button>`
          : '<span class="head-gap"></span>'}
      </header>
      <label class="amount">
        <span aria-hidden="true">${esc(symbol())}</span>
        <input name="amount" inputmode="none" autocomplete="off" placeholder="0" aria-label="Amount" aria-describedby="entry-error">
      </label>
      <p class="error" id="entry-error" role="alert"></p>
      <div class="category-scroll"><fieldset class="category-grid"></fieldset></div>
      <div class="details">
        <label class="pill date"><span data-date-text></span><input type="date" name="date" required aria-label="${repeating ? 'Next date' : 'Date'}"></label>
        <label class="pill"><select name="method" aria-label="Paid by">
          ${METHODS.map((m) => `<option>${m}</option>`).join('')}
        </select></label>
        <input class="note" name="note" maxlength="80" placeholder="Add a note" aria-label="Note" autocomplete="off" enterkeyhint="done">
      </div>
      <div class="details extras">
        ${repeating ? '' : '<button type="button" class="pill" data-split></button>'}
        <label class="pill" ${existing && isRepeated(existing) ? 'hidden' : ''}><select name="every" aria-label="Repeat">
          ${repeating ? '' : '<option value="">Once</option>'}
          ${[['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']].map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
        </select></label>
        ${repeating ? '' : '<label class="pill"><select name="trip" aria-label="Trip or event"></select></label>'}
      </div>
      <div class="keypad">
        ${KEYS.map((k) => `<button type="button" data-key="${k}" ${k === 'erase' ? 'aria-label="Erase last digit"' : k === '.' ? 'aria-label="Decimal point"' : ''}>${k === 'erase' ? icon('erase') : k}</button>`).join('')}
      </div>
      <button class="button wide" type="submit">${existing || rule ? 'Save changes' : 'Save'}<kbd>Enter</kbd></button>
    </form>`, { label: title, className: 'entry', keep: true });

  dialog.addEventListener('close', () => closed?.(saved));
  const key = newId(); // for the repeat, if this makes one
  const form = dialog.querySelector('form');
  const { amount, date, method, note } = form.elements;
  const error = dialog.querySelector('.error');
  const grid = dialog.querySelector('.category-grid');
  const splitButton = dialog.querySelector('[data-split]');

  const showAmount = (text) => {
    amount.value = tidyAmount(text);
    // Commas and points are under half as wide as a digit.
    const marks = amount.value.replace(/\d/g, '').length;
    amount.style.width = `${Math.max(1, amount.value.length - marks * 0.55)}ch`;
    amount.closest('.amount').dataset.size = amount.value.length > 11 ? 'small' : amount.value.length > 8 ? 'medium' : '';
    error.textContent = '';
    showSplit();
  };
  const showSplit = () => {
    if (!splitButton) return;
    splitButton.hidden = draft.kind === 'income';
    const result = sharing && resolveSplit(parseAmount(amount.value), sharing);
    splitButton.textContent = !sharing ? 'Split' : result.error ? 'Check split' : `Yours: ${realMoney(result.amount)}`;
    splitButton.classList.toggle('on', !!sharing);
  };
  const showDate = () => {
    const text = isRealDate(date.value) ? dayLabel(date.value) : 'Pick a date';
    dialog.querySelector('[data-date-text]').textContent = repeating && isRealDate(date.value) ? `From ${dayInText(date.value)}` : text;
  };
  const showCategories = () => {
    grid.innerHTML = `<legend class="sr">Category</legend>
      ${categoriesOf(draft.kind).map((c) => `
        <label><input type="radio" name="category" value="${c.id}" ${c.id === draft.category ? 'checked' : ''}>
          <span>${icon(c.icon)}<b>${esc(c.name)}</b></span></label>`).join('')}
      <button type="button" data-new-category><span>${icon('plus')}<b>New</b></span></button>
      <button type="button" data-edit-categories><span>${icon('pencil')}<b>Edit</b></span></button>`;
  };
  const showTrips = () => {
    const select = form.elements.trip;
    if (!select) return;
    select.innerHTML = `<option value="">No trip</option>
      ${[...state.trips, ...(newTrip ? [newTrip] : [])].map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}
      <option value="new">New trip…</option>`;
    select.value = draft.trip || '';
    select.closest('.pill').classList.toggle('on', !!draft.trip);
  };

  form.elements.kind.value = draft.kind;
  form.elements.every.value = rule?.every || every;
  showAmount(draft.amount ? amountForEditing(draft.paid ?? draft.amount) : '');
  date.value = draft.date;
  method.value = draft.method;
  note.value = draft.note;
  showDate();
  showCategories();
  showTrips();
  amount.focus();
  grid.querySelector(':checked')?.closest('label').scrollIntoView({ block: 'nearest' });

  // ---- amount ----
  amount.addEventListener('input', () => showAmount(amount.value));
  const press = (key) => {
    if (key === 'erase') showAmount(amount.value.slice(0, -1));
    else showAmount(amount.value + key);
  };
  // Keys act as the finger lands, because fast two-thumb typing overlaps taps and
  // browsers drop the click of a second finger. Clicks still serve keyboards.
  const pressed = new Set();
  const pad = dialog.querySelector('.keypad');
  const lights = new Map(); // keys about to go dark
  let erasing;
  const stopErasing = () => clearTimeout(erasing);
  const eraseOn = (felt) => {
    if (!amount.value || !dialog.open) return;
    press('erase');
    if (felt) buzz();
    erasing = setTimeout(() => eraseOn(felt), REPEAT);
  };
  pad.addEventListener('pointerdown', (e) => {
    const key = e.target.closest('[data-key]');
    if (!key || e.button) return;
    pressed.add(key);
    clearTimeout(lights.get(key));
    key.classList.add('down'); // phones wait a moment before they count a key as :active
    press(key.dataset.key);
    if (key.dataset.key === 'erase') {
      stopErasing();
      erasing = setTimeout(() => eraseOn(e.pointerType === 'touch'), HOLD);
    }
  });
  pad.addEventListener('click', (e) => {
    const key = e.target.closest('[data-key]');
    if (key && !pressed.delete(key)) press(key.dataset.key);
  });
  const letGo = (key) => {
    clearTimeout(lights.get(key));
    lights.set(key, setTimeout(() => key.classList.remove('down'), LIT));
    if (key.dataset.key === 'erase') stopErasing();
  };
  const release = (e) => {
    const key = e.target.closest?.('[data-key]');
    if (key) letGo(key);
    // The click, when there is one, follows pointerup, so clear just after it.
    if (key) setTimeout(() => pressed.delete(key), 50);
  };
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);
  pad.addEventListener('pointerout', (e) => { // a mouse can leave a key while it is down
    const key = e.target.closest('[data-key]');
    if (key && !key.contains(e.relatedTarget)) letGo(key);
  });
  pad.addEventListener('contextmenu', (e) => e.preventDefault()); // from a long press

  // ---- everything else ----
  let stepping = false;
  form.addEventListener('keydown', (e) => { stepping = !e.altKey && (/^(Arrow|Home|End|Page)/.test(e.key) || e.key.length === 1) && e.key !== ' '; });
  form.addEventListener('pointerdown', () => { stepping = false; });
  form.addEventListener('change', (e) => {
    const { name, value } = e.target;
    if (name === 'kind') {
      draft.kind = value;
      draft.category = null;
      showCategories();
      showSplit();
    }
    if (name === 'category') [draft.category, lost] = [value, null];
    if (name === 'date') showDate();
    if (name === 'every') e.target.closest('.pill').classList.toggle('on', !!value);
    if (name === 'trip') {
      // Arrow keys pass over "New trip" on their way through a closed list, so there it opens nothing.
      if (value === 'new') { if (!stepping) openTrip(null, (id) => { draft.trip = id; showTrips(); }); }
      else if (value) draft.trip = value;
      else delete draft.trip;
      showTrips();
    }
    error.textContent = '';
  });
  date.addEventListener('click', () => { try { date.showPicker(); } catch { /* the browser opens its own */ } });
  note.addEventListener('focus', () => dialog.classList.add('typing'));
  note.addEventListener('blur', () => dialog.classList.remove('typing'));

  splitButton?.addEventListener('click', () => {
    const total = parseAmount(amount.value);
    if (!total) {
      error.textContent = 'Enter the whole bill first, then split it.';
      return;
    }
    openSplit(total, sharing, (choices) => { sharing = choices; showSplit(); error.textContent = ''; });
  });

  // If the chosen category is deleted from here, the entry goes along to where its others went, and
  // comes back with it.
  let lost = null;
  const refresh = () => {
    if (!dialog.isConnected) {
      document.removeEventListener('data-changed', refresh);
      return;
    }
    if (lost && category(lost)) [draft.category, lost] = [lost, null];
    else if (draft.category && !category(draft.category)) {
      lost = draft.category;
      draft.category = (existing || rule) && (state.entries.find((x) => x.id === draft.id) || state.repeats.find((x) => x.id === draft.id))?.category || null;
    }
    showCategories();
  };
  document.addEventListener('data-changed', refresh);

  grid.addEventListener('click', (e) => {
    if (e.target.closest('[data-edit-categories]')) openCategories(draft.kind);
    if (!e.target.closest('[data-new-category]')) return;
    openCategory(null, draft.kind, (id) => {
      draft.category = id;
      showCategories();
    });
  });

  dialog.querySelector('[data-delete]')?.addEventListener('click', () => {
    if (!dialog.open) return;
    if (rule) stopRepeat(rule, dialog);
    else deleteEntry(existing, dialog);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!dialog.open) return; // a second tap while it closes
    const total = parseAmount(amount.value);
    const share = sharing && draft.kind === 'expense' ? resolveSplit(total, sharing) : null;
    const problem = !total ? 'Enter an amount first.'
      : !draft.category ? 'Pick a category.'
        : !isRealDate(date.value) ? 'Pick a date.'
          : share?.error || '';
    if (problem) {
      error.textContent = problem;
      return;
    }
    const entry = {
      ...draft, amount: total, date: date.value, method: method.value, note: note.value.trim(),
    };
    for (const key of ['paid', 'payer', 'split']) delete entry[key];
    if (share) Object.assign(entry, share);

    const message = repeating || form.elements.every.value
      ? saveRepeat(entry, form.elements.every.value, { rule, existing, key, keepEntry: !repeating, newTrip })
      : saveEntry(entry, existing, newTrip);
    if (message) {
      saved = true;
      dialog.close();
      toast(message);
    }
  });
}

const put = (s, entry, newTrip) => {
  if (newTrip && entry.trip === newTrip.id) addOnce(s.trips, newTrip);
  s.entries = s.entries.filter((x) => x.id !== entry.id);
  s.entries.push(entry);
  s.lastMethod = entry.method;
};

export function saveEntry(entry, existing = null, newTrip = null) {
  return save((s) => put(s, entry, newTrip)) && savedMessage(entry, existing);
}

function saveRepeat(entry, every, { rule, existing, key, keepEntry, newTrip }) {
  const { kind, amount, category: id, method, note, date } = entry;
  const later = date > today();
  const ok = save((s) => {
    const next = { kind, amount, category: id, method, note, every };
    if (rule) {
      const saved = s.repeats.find((r) => r.id === rule.id);
      // Restart the count only for a new date or rhythm, so the 31st stays the 31st.
      if (date !== nextDate(rule) || every !== rule.every) Object.assign(next, { start: date, last: null });
      Object.assign(saved, next);
      return;
    }
    // This entry is the first one. A future one is left for the repeat to add on its day.
    const first = keepEntry && (!later || existing);
    if (first) put(s, entry, newTrip);
    s.repeats.push({ id: key, ...next, start: date, last: first ? date : null });
  });
  if (!ok) return '';
  const added = addDue();
  if (added.length) document.dispatchEvent(new Event('data-changed'));
  if (rule) return 'Changes saved. Past entries stay as they were.';
  const when = EVERY[every].toLowerCase();
  if (later && !existing) return `Set. It will be added on ${dayLabel(date)}, then ${when}.`;
  return added.length > (keepEntry ? 0 : 1)
    ? `Set to repeat ${when}. ${added.length} since ${dayInText(date)} added.`
    : `Saved. It repeats ${when}.`;
}

function stopRepeat(rule, dialog) {
  const { out, back } = takeOut('repeats', rule.id);
  if (saveWithUndo(out, back, `${rule.note || category(rule.category).name} will not repeat any more`)) dialog.close();
}

function deleteEntry(existing, dialog) {
  dialog.close();
  saveWithUndo((s) => {
    s.entries = s.entries.filter((e) => e.id !== existing.id);
    keepDay(s, existing);
  }, (s) => {
    const entry = { ...existing };
    if (!category(entry.category)) entry.category = fallbackCategory(entry.kind);
    if (entry.trip && !trip(entry.trip)) delete entry.trip;
    s.entries.push(entry);
  }, `${money(existing.amount)} deleted`);
}

// After spending, mention a limit only when this entry's month is over it.
function savedMessage(entry, existing) {
  const { name, limit } = category(entry.category);
  if (entry.split) {
    const share = `Your share is ${money(entry.amount)}.`;
    return entry.payer
      ? `Saved. ${share} It is added to what you owe ${nameList([entry.payer])}.`
      : `Saved. ${share} ${nameList(entry.split.map((s) => s.person))} ${entry.split.length > 1 ? 'owe' : 'owes'} you the other ${money(entry.paid - entry.amount)}.`;
  }
  if (entry.kind === 'expense') {
    const month = monthOf(entry.date);
    const inCategory = groupTotals(entriesIn(month), 'category').find((c) => c.id === entry.category).amount;
    if (limit && inCategory > limit) return `Saved. ${name} is ${money(inCategory - limit)} over its limit.`;
    if (state.budget && spentIn(month) > state.budget) {
      return `Saved. You are ${money(spentIn(month) - state.budget)} over your monthly budget.`;
    }
  }
  if (existing) return 'Changes saved';
  return `${money(entry.amount)} ${entry.kind === 'expense' ? 'spent on' : 'received as'} ${name}`;
}
