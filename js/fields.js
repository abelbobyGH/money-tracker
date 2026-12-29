// Form fields, and the sheet most small forms use.

import { newId } from './store.js';
import { symbol, tidyAmount, amountForEditing } from './format.js';
import { esc, openSheet } from './ui.js';

const hintLine = (hint) => (hint ? `<small>${hint}</small>` : '');

export const amountField = (name, label, value, hint = '') => `
  <label class="field">
    <span>${esc(label)}</span>
    <span class="money-input"><i aria-hidden="true">${esc(symbol())}</i>
      <input name="${name}" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="0" value="${value ? amountForEditing(value) : ''}"></span>
    ${hintLine(hint)}
  </label>`;

export const textField = (name, label, value = '', { max = 24, hint = '', extra = '', auto = 'off' } = {}) => `
  <label class="field"><span>${esc(label)}</span>
    <input name="${name}" maxlength="${max}" autocomplete="${auto}" enterkeyhint="done" value="${esc(value)}" ${extra}>${hintLine(hint)}</label>`;

export const dateField = (name, label, value) => `
  <label class="field"><span>${esc(label)}</span><input type="date" name="${name}" value="${value}" required></label>`;

export const selectField = (name, label, options, value, hint = '') => `
  <label class="field"><span>${esc(label)}</span>
    <select name="${name}">${options.map(([v, text]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select>${hintLine(hint)}</label>`;

export const tidyWhileTyping = (input) => input.addEventListener('input', () => {
  const fromEnd = input.value.length - input.selectionStart;
  input.value = tidyAmount(input.value);
  const at = Math.max(0, input.value.length - fromEnd);
  input.setSelectionRange(at, at);
});

// The title of a sheet that has Delete where Cancel usually is.
export const withCancel = (title) => `<header class="sheet-title"><h2 tabindex="-1" autofocus>${esc(title)}</h2><button type="button" class="text-button" data-close>Cancel</button></header>`;

// `onSubmit` gets the form's fields and an id for whatever the sheet makes. It returns a
// sentence to show as an error, false to stay open, or anything else to close. If it takes a while it returns a promise of
// one of those, and the button says `busy` until then.
export function openForm({ title, intro = '', body, yes = 'Save', busy = yes, remove = '', focus = '', keep = true, onSubmit, onRemove }) {
  const dialog = openSheet(`
    <form novalidate>
      ${remove ? withCancel(title) : `<h2>${esc(title)}</h2>`}
      ${intro ? `<p class="intro">${esc(intro)}</p>` : ''}
      ${body}
      <p class="error" role="alert"></p>
      <div class="sheet-actions">
        ${remove
          ? `<button type="button" class="button quiet warn" data-remove>${esc(remove)}</button>`
          : '<button type="button" class="button quiet" data-close>Cancel</button>'}
        <button class="button" type="submit">${esc(yes)}</button>
      </div>
    </form>`, { label: title, keep });
  const key = newId();
  const form = dialog.querySelector('form');
  form.querySelectorAll('[inputmode="decimal"]').forEach(tidyWhileTyping);
  form.addEventListener('input', () => { dialog.querySelector('.error').textContent = ''; });
  const button = form.querySelector('[type="submit"]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled || !dialog.open) return; // a second tap while it closes
    let result = onSubmit(form.elements, key);
    if (result instanceof Promise) {
      Object.assign(button, { disabled: true, textContent: busy });
      result = await result;
      Object.assign(button, { disabled: false, textContent: yes });
    }
    if (typeof result === 'string') {
      const error = dialog.querySelector('.error');
      error.textContent = result;
      error.scrollIntoView({ block: 'nearest' });
    } else if (result !== false) dialog.close();
  });
  dialog.querySelector('[data-remove]')?.addEventListener('click', () => {
    if (dialog.open && onRemove() !== false) dialog.close();
  });
  if (focus) form.elements[focus].focus();
  return dialog;
}
