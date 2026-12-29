// The list of categories, the sheets for making, changing and deleting one, and the monthly budget.

import { state, category, categoriesOf, fallbackCategory, isFallback, newId, takeOut } from './store.js';
import { parseAmount, money } from './format.js';
import { icon } from './icons.js';
import { ICON_GROUPS, IDEAS, iconFor } from './category-icons.js';
import { esc, openSheet, save, toast } from './ui.js';
import { amountField, tidyWhileTyping, openForm, withCancel } from './fields.js';

const NO_ICON = 'tag'; // for a new category, until its name or the person picks one
const lower = (text) => text.trim().toLowerCase();
const uses = (s) => [...s.entries, ...s.repeats];

// How a deletion is reported, with a way back, where nothing else is open over the page.
const tellBelow = (message, back) => toast(message, { label: 'Undo', run: back });

// "12 entries and 1 repeating entry", or nothing.
function useText(id) {
  const entries = state.entries.filter((e) => e.category === id).length;
  const repeats = state.repeats.filter((r) => r.category === id).length;
  return [
    entries && `${entries} ${entries === 1 ? 'entry' : 'entries'}`,
    repeats && `${repeats} repeating ${repeats === 1 ? 'entry' : 'entries'}`,
  ].filter(Boolean).join(' and ');
}

// ---- the list ----

export function openCategories(kind = 'expense') {
  if (document.querySelector('.categories[open]')) return;
  let gone = null; // the one just deleted: its message, its way back, its kind and its place
  const dialog = openSheet(`
    <h2>Categories</h2>
    <fieldset class="segments"><legend class="sr">Type</legend>
      <label><input type="radio" name="list" value="expense" ${kind === 'expense' ? 'checked' : ''}><span>Spent</span></label>
      <label><input type="radio" name="list" value="income" ${kind === 'income' ? 'checked' : ''}><span>Received</span></label>
    </fieldset>
    <ul class="rows"></ul>
    <div class="sheet-actions">
      <button type="button" class="button quiet" data-close>Done</button>
      <button type="button" class="button" data-new>${icon('plus')}New</button>
    </div>`, { label: 'Categories', className: 'categories' });
  const list = dialog.querySelector('.rows');

  const row = (c) => {
    const under = [useText(c.id) || 'Nothing in it yet', c.limit && `limit ${money(c.limit)}`].filter(Boolean).join(', ');
    return `<li><button type="button" class="row" data-change="${c.id}">
        <span class="tile">${icon(c.icon)}</span>
        <span class="row-text"><b>${esc(c.name)}</b><small>${under}</small></span>${icon('pencil')}</button>
      ${isFallback(c.id) ? '' : `<button type="button" class="icon-button" data-drop="${c.id}" aria-label="Delete ${esc(c.name)}">${icon('trash')}</button>`}</li>`;
  };
  const show = () => {
    const rows = categoriesOf(kind).map(row);
    if (gone?.kind === kind) {
      rows.splice(gone.at, 0, `<li class="gone"><p role="status">${esc(gone.message)}</p><button type="button" class="text-button" data-back>Undo</button></li>`);
    }
    list.innerHTML = rows.join('');
  };
  const focus = (what) => list.querySelector(what)?.focus({ preventScroll: true });
  const tellFor = (id) => {
    const at = categoriesOf(kind).findIndex((c) => c.id === id);
    return (message, back) => {
      gone = { message, back, kind, at };
      show();
      focus('[data-back]');
    };
  };
  const afterChange = (id) => { gone = null; show(); focus(`[data-change="${id}"]`); };

  dialog.addEventListener('change', (e) => {
    if (e.target.name !== 'list') return;
    kind = e.target.value;
    show();
    dialog.scrollTop = 0;
  });
  dialog.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || !dialog.open) return;
    const { change, drop } = button.dataset;
    if (change) openCategory(change, kind, afterChange, tellFor(change));
    else if (drop) dropCategory(drop, tellFor(drop));
    else if ('new' in button.dataset) {
      openCategory(null, kind, (id) => {
        afterChange(id);
        list.querySelector(`[data-change="${id}"]`)?.scrollIntoView({ block: 'center' });
      });
    } else if ('back' in button.dataset) {
      const { back } = gone;
      gone = null;
      if (back()) show();
    }
  });
  // Closing the list takes its Undo away, so the message bar offers it a little longer.
  dialog.addEventListener('close', () => { if (gone) tellBelow(gone.message, gone.back); });
  show();
}

// ---- deleting ----

// One with nothing in it goes at once. Otherwise it asks where to put what is in it.
// `tell` gets the message and what undoes it.
export function dropCategory(id, tell = tellBelow, done = () => {}) {
  const { name, kind } = category(id);
  const used = useText(id);
  const drop = (to) => {
    const { out, back } = takeOut('categories', id);
    const moved = new Set(uses(state).filter((x) => x.category === id).map((x) => x.id));
    const move = (s, from, into) => { for (const x of uses(s)) if (moved.has(x.id) && x.category === from) x.category = into; };
    if (!save((s) => { out(s); move(s, id, to); })) return false;
    done();
    tell(moved.size ? `${name} deleted. What was in it is under ${category(to).name}.` : `${name} deleted`,
      () => save((s) => { back(s); move(s, to, id); }));
    return true;
  };
  if (!used) {
    drop(fallbackCategory(kind));
    return;
  }
  const others = categoriesOf(kind).filter((c) => c.id !== id);
  const dialog = openSheet(`
    <form novalidate>
      <h2>Delete ${esc(name)}?</h2>
      <p class="intro">Nothing you recorded is lost. Pick where its ${used} should go.</p>
      <fieldset class="category-grid"><legend class="sr">Move to</legend>
        ${others.map((c) => `<label><input type="radio" name="to" value="${c.id}" ${isFallback(c.id) ? 'checked' : ''}>
          <span>${icon(c.icon)}<b>${esc(c.name)}</b></span></label>`).join('')}
      </fieldset>
      <div class="sheet-actions">
        <button type="button" class="button quiet" data-close>Cancel</button>
        <button class="button danger" type="submit">Delete</button>
      </div>
    </form>`, { label: `Delete ${name}`, className: 'drop' });
  const form = dialog.querySelector('form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!dialog.open) return; // a second tap while it closes
    const to = form.elements.to.value;
    dialog.close();
    drop(to);
  });
}

// ---- making and changing ----

const iconChoice = (chosen) => `
  <div class="icon-groups" role="group" aria-label="Kinds of icons">
    ${ICON_GROUPS.map(([name], i) => `<button type="button" data-group="${i}">${name}</button>`).join('')}
  </div>
  ${ICON_GROUPS.map(([group, icons], i) => `<fieldset class="icon-choice" data-icons="${i}"><legend>${group}</legend>
    ${icons.map(([id, name]) => `<label title="${name}"><input type="radio" name="icon" value="${id}" aria-label="${name}"
      ${id === chosen ? 'checked' : ''}><span>${icon(id)}</span></label>`).join('')}</fieldset>`).join('')}`;

// Tapping the name of a group goes to it, and the name of the one in view is lit.
function followGroups(dialog) {
  const strip = dialog.querySelector('.icon-groups');
  const names = [...strip.children];
  const groups = [...dialog.querySelectorAll('[data-icons]')];
  const under = () => strip.getBoundingClientRect().bottom;
  let lit = -1;
  let waiting = false;
  const light = () => {
    waiting = false;
    const line = under() + 24;
    const end = dialog.scrollTop + dialog.clientHeight >= dialog.scrollHeight - 2;
    const at = end ? groups.length - 1 : Math.max(0, groups.findLastIndex((g) => g.getBoundingClientRect().top <= line));
    if (at === lit) return;
    names[lit]?.removeAttribute('aria-current');
    names[at].setAttribute('aria-current', 'true');
    lit = at;
    strip.scrollTo({ left: names[at].offsetLeft - (strip.clientWidth - names[at].offsetWidth) / 2 });
  };
  dialog.addEventListener('scroll', () => {
    if (!waiting) requestAnimationFrame(light);
    waiting = true;
  }, { passive: true });
  strip.addEventListener('click', (e) => {
    const { group } = e.target.closest('button')?.dataset || {};
    // The names stay at the top of the sheet from here, so that is what to stop below.
    if (group) dialog.scrollTop += groups[group].getBoundingClientRect().top - dialog.getBoundingClientRect().top - strip.offsetHeight;
  });
  light();
}

// `done` gets its id once it is saved, and `tell` hears about it if it is deleted.
export function openCategory(id, kind, done = () => {}, tell = tellBelow) {
  const existing = id ? category(id) : null;
  const type = existing?.kind || kind;
  const title = existing ? 'Change category' : type === 'income' ? 'New income category' : 'New spending category';
  const nameTaken = (name) => state.categories.some((c) => c.kind === type && c.id !== id && lower(c.name) === lower(name));
  const ideas = existing ? [] : IDEAS[type].filter((name) => !nameTaken(name));
  const chosen = existing?.icon || NO_ICON;

  const dialog = openSheet(`
    <form novalidate>
      ${existing && !isFallback(id) ? withCancel(title) : `<h2 tabindex="-1" autofocus>${title}</h2>`}
      <div class="category-name"><span class="tile">${icon(chosen)}</span>
        <label class="field"><span>Name</span>
          <input name="name" maxlength="24" autocomplete="off" enterkeyhint="done" value="${esc(existing?.name || '')}"></label></div>
      <p class="error" role="alert"></p>
      ${ideas.length ? `<div class="ideas" role="group" aria-label="Ideas">
        ${ideas.map((name) => `<button type="button" data-idea="${name}">${icon(iconFor(name))}${name}</button>`).join('')}</div>` : ''}
      ${type === 'expense' ? amountField('limit', 'Monthly limit', existing?.limit, 'Leave empty for no limit.') : ''}
      <h3>Icon</h3>
      ${iconChoice(chosen)}
      <div class="sheet-actions">
        ${existing && !isFallback(id)
          ? '<button type="button" class="button quiet warn" data-delete>Delete</button>'
          : '<button type="button" class="button quiet" data-close>Cancel</button>'}
        <button class="button" type="submit">Save</button>
      </div>
    </form>`, { label: title, className: 'category', keep: true });

  const key = id || newId();
  const form = dialog.querySelector('form');
  const { name: nameBox, limit } = form.elements;
  const error = dialog.querySelector('.error');
  if (limit) tidyWhileTyping(limit);
  followGroups(dialog);
  // On a phone the keyboard waits for a tap, because it would cover the ideas and icons.
  if (!existing && matchMedia('(hover: hover) and (pointer: fine)').matches) nameBox.focus();

  // The icon follows the name until the person picks one.
  let picked = !!existing;
  const showIcon = () => { dialog.querySelector('.category-name .tile').innerHTML = icon(form.elements.icon.value); };
  const matchIcon = () => {
    if (picked) return;
    form.elements.icon.value = iconFor(nameBox.value) || NO_ICON;
    showIcon();
  };
  nameBox.addEventListener('input', () => { error.textContent = ''; matchIcon(); });
  form.addEventListener('change', (e) => {
    if (e.target.name !== 'icon') return;
    picked = true;
    showIcon();
  });
  dialog.querySelector('.ideas')?.addEventListener('click', (e) => {
    const { idea } = e.target.closest('button')?.dataset || {};
    if (!idea) return;
    nameBox.value = idea;
    error.textContent = '';
    picked = false; // an idea comes with its icon
    matchIcon();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!dialog.open) return; // a second tap while it closes
    const name = nameBox.value.trim();
    if (!name || nameTaken(name)) {
      error.textContent = name ? `You already have a category called ${name}.` : 'Give the category a name.';
      nameBox.focus();
      return;
    }
    const next = { id: key, kind: type, name, icon: form.elements.icon.value, limit: (limit && parseAmount(limit.value)) || null };
    const ok = save((s) => {
      const at = s.categories.findIndex((c) => c.id === next.id);
      if (at >= 0) s.categories[at] = next;
      // New ones go before "Other", which stays last.
      else s.categories.splice(s.categories.findIndex((c) => c.id === fallbackCategory(type)), 0, next);
    });
    if (ok) {
      dialog.close();
      done(next.id);
    }
  });

  dialog.querySelector('[data-delete]')?.addEventListener('click', () => {
    if (dialog.open) dropCategory(id, tell, () => dialog.close());
  });
}

export const openBudget = () => openForm({
  title: 'Monthly budget',
  body: amountField('budget', 'Most you want to spend in a month', state.budget, 'It starts again on the 1st. Leave empty for no budget.'),
  focus: 'budget',
  onSubmit: ({ budget }) => save((s) => { s.budget = parseAmount(budget.value) || null; }),
});
