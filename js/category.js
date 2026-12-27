// Sheets for a category (name, icon, monthly limit) and for the monthly budget.

import { state, category, fallbackCategory, isFallback, newId } from './store.js';
import { parseAmount } from './format.js';
import { icon, CATEGORY_ICONS } from './icons.js';
import { esc, openSheet, save, ask, toast } from './ui.js';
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
    </form>`, { label: title });

  const form = dialog.querySelector('form');
  if (form.elements.limit) tidyWhileTyping(form.elements.limit);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = form.elements.name.value.trim();
    const taken = state.categories.some((c) => c.kind === type && c.id !== id && c.name.toLowerCase() === name.toLowerCase());
    if (!name || taken) {
      dialog.querySelector('.error').textContent = name ? `You already have a category called ${name}.` : 'Give the category a name.';
      form.elements.name.focus();
      return;
    }
    const next = {
      id: id || newId(),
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

  dialog.querySelector('[data-delete]')?.addEventListener('click', async () => {
    const used = state.entries.filter((e) => e.category === id).length;
    const sure = await ask({
      title: `Delete ${existing.name}?`,
      body: used
        ? `Its ${used} ${used === 1 ? 'entry moves' : 'entries move'} to Other. No entry is lost.`
        : 'No entries use it.',
      yes: 'Delete category',
      danger: true,
    });
    if (!sure) return;
    const ok = save((s) => {
      s.categories = s.categories.filter((c) => c.id !== id);
      for (const x of [...s.entries, ...s.repeats]) if (x.category === id) x.category = fallbackCategory(type);
    });
    if (ok) {
      dialog.close();
      toast(`${existing.name} deleted`);
    }
  });
}

export const openBudget = () => openForm({
  title: 'Monthly budget',
  body: amountField('budget', 'Most you want to spend in a month', state.budget, 'It starts again on the 1st. Leave empty for no budget.'),
  focus: 'budget',
  onSubmit: ({ budget }) => save((s) => { s.budget = parseAmount(budget.value) || null; }),
});
