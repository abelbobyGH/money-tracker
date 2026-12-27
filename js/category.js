// Sheets for a category (name, icon, monthly limit) and for the monthly budget.

import { state, category, fallbackCategory, isFallback, newId, takeOut } from './store.js';
import { parseAmount } from './format.js';
import { icon, CATEGORY_ICONS } from './icons.js';
import { esc, openSheet, save, saveWithUndo } from './ui.js';
import { amountField, tidyWhileTyping, openForm } from './fields.js';

export function openCategory(id, kind, done = () => {}) {
  const existing = id ? category(id) : null;
  const type = existing?.kind || kind;
  const title = existing ? 'Change category' : type === 'income' ? 'New income category' : 'New spending category';

  const dialog = openSheet(`
    <form novalidate>
      <h2>${title}</h2>
      <label class="field"><span>Name</span>
        <input name="name" maxlength="24" autocomplete="off" enterkeyhint="done" value="${esc(existing?.name || '')}"></label>
      <p class="error" role="alert"></p>
      <fieldset class="icon-choice"><legend>Icon</legend>
        ${CATEGORY_ICONS.map((name, i) => `<label><input type="radio" name="icon" value="${name}" aria-label="${name}"
          ${name === existing?.icon || (!existing && !i) ? 'checked' : ''}><span>${icon(name)}</span></label>`).join('')}
      </fieldset>
      ${type === 'expense' ? amountField('limit', 'Monthly limit', existing?.limit, 'Leave empty for no limit.') : ''}
      <div class="sheet-actions">
        ${existing && !isFallback(id)
          ? '<button type="button" class="button quiet warn" data-delete>Delete</button>'
          : '<button type="button" class="button quiet" data-close>Cancel</button>'}
        <button class="button" type="submit">Save</button>
      </div>
    </form>`, { label: title, keep: true });

  const key = id || newId();
  const form = dialog.querySelector('form');
  if (form.elements.limit) tidyWhileTyping(form.elements.limit);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!dialog.open) return; // a second tap while it closes
    const name = form.elements.name.value.trim();
    const taken = state.categories.some((c) => c.kind === type && c.id !== id && c.name.toLowerCase() === name.toLowerCase());
    if (!name || taken) {
      dialog.querySelector('.error').textContent = name ? `You already have a category called ${name}.` : 'Give the category a name.';
      form.elements.name.focus();
      return;
    }
    const next = {
      id: key,
      kind: type,
      name,
      icon: form.elements.icon.value,
      limit: (form.elements.limit && parseAmount(form.elements.limit.value)) || null,
    };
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
    if (!dialog.open) return;
    const { out, back } = takeOut('categories', id);
    const other = fallbackCategory(type);
    const uses = (s) => [...s.entries, ...s.repeats];
    const moved = new Set(uses(state).filter((x) => x.category === id).map((x) => x.id));
    const move = (from, to) => (s) => { for (const x of uses(s)) if (moved.has(x.id) && x.category === from) x.category = to; };
    const ok = saveWithUndo((s) => { out(s); move(id, other)(s); }, (s) => { back(s); move(other, id)(s); },
      moved.size ? `${existing.name} deleted. What was in it is under Other.` : `${existing.name} deleted`);
    if (ok) dialog.close();
  });
}

export const openBudget = () => openForm({
  title: 'Monthly budget',
  body: amountField('budget', 'Most you want to spend in a month', state.budget, 'It starts again on the 1st. Leave empty for no budget.'),
  focus: 'budget',
  onSubmit: ({ budget }) => save((s) => { s.budget = parseAmount(budget.value) || null; }),
});
