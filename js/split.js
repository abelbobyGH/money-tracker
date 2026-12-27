// The sheet for sharing one bill with friends.

import { state, person, newId } from './store.js';
import { realMoney, parseAmount, tidyAmount, amountForEditing } from './format.js';
import { resolveSplit } from './ledger.js';
import { tidyWhileTyping } from './fields.js';
import { esc, openSheet, save } from './ui.js';

export const nameList = (ids) => {
  const names = ids.map((id) => person(id).name);
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};

// Calls `done` with the choices, or with null when the bill is no longer shared.
export function openSplit(total, current, done) {
  const choices = current ? structuredClone(current) : { people: [], payer: null, custom: null, mine: null };
  const dialog = openSheet(`
    <form novalidate>
      <h2>Split ${realMoney(total)}</h2>
      <fieldset class="chips"><legend>Who shared it with you</legend><div data-people></div></fieldset>
      <div class="add-line">
        <input name="friend" maxlength="24" placeholder="Add a friend" aria-label="Friend’s name" autocomplete="off" enterkeyhint="done">
        <button type="button" class="button quiet" data-add-friend>Add</button>
      </div>
      <div data-shares></div>
      ${current ? '' : '<p class="by-item"><a class="link" href="#/bill">Split by what each person had, from a photo of the bill</a></p>'}
      <p class="error" role="alert"></p>
      <div class="sheet-actions">
        <button type="button" class="button quiet" data-none>${current ? 'Don’t split' : 'Cancel'}</button>
        <button class="button" type="submit">Done</button>
      </div>
    </form>`, { label: 'Split the bill' });
  const form = dialog.querySelector('form');
  const error = dialog.querySelector('.error');
  const shares = dialog.querySelector('[data-shares]');

  const showPeople = () => {
    dialog.querySelector('[data-people]').innerHTML = state.people.map((p) => `
      <label><input type="checkbox" name="person" value="${p.id}" ${choices.people.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)}</span></label>`).join('');
  };

  const showShares = () => {
    error.textContent = '';
    if (!choices.people.length) {
      shares.innerHTML = '';
      return;
    }
    const result = resolveSplit(total, choices);
    const mine = result.amount ?? 0;
    const field = (name, label, value) => `<label class="share"><span>${esc(label)}</span>
      <input name="${name}" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${value ? amountForEditing(value) : '0'}"></label>`;
    shares.innerHTML = `
      <label class="field"><span>Who paid</span><select name="payer">
        <option value="">You</option>
        ${choices.people.map((id) => `<option value="${id}" ${choices.payer === id ? 'selected' : ''}>${esc(person(id).name)}</option>`).join('')}
      </select></label>
      <div class="shares">
        ${choices.payer
          ? field('mine', 'Your share', mine)
          : `<p class="share"><span>Your share</span><b data-mine>${realMoney(mine)}</b></p>
             ${choices.people.map((id) => field(`share-${id}`, person(id).name, result.split?.find((s) => s.person === id).amount ?? choices.custom?.[id])).join('')}`}
      </div>
      <p class="hint">${choices.payer ? `Your share is added to what you owe ${esc(person(choices.payer).name)}.` : 'Only your share counts as your spending.'}</p>`;
    shares.querySelectorAll('[inputmode="decimal"]').forEach(tidyWhileTyping);
  };

  const addFriend = () => {
    const name = form.elements.friend.value.trim();
    if (!name) return;
    let friend = state.people.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (!friend) {
      friend = { id: newId(), name };
      if (!save((s) => { s.people.push(friend); })) return;
    }
    if (!choices.people.includes(friend.id)) choices.people.push(friend.id);
    Object.assign(choices, { custom: null, mine: null });
    form.elements.friend.value = '';
    showPeople();
    showShares();
  };

  form.addEventListener('change', (e) => {
    const { name, value, checked } = e.target;
    if (name === 'person') {
      choices.people = checked ? [...choices.people, value] : choices.people.filter((id) => id !== value);
      if (!choices.people.includes(choices.payer)) choices.payer = null;
      // A different group means different shares, so start again from equal ones.
      Object.assign(choices, { custom: null, mine: null });
      showShares();
    }
    if (name === 'payer') {
      Object.assign(choices, { payer: value || null, custom: null, mine: null });
      showShares();
    }
  });
  shares.addEventListener('input', (e) => {
    const { name, value } = e.target;
    if (name === 'mine') choices.mine = parseAmount(value);
    else if (name?.startsWith('share-')) {
      choices.custom ||= Object.fromEntries(resolveSplit(total, choices).split.map((s) => [s.person, s.amount]));
      choices.custom[name.slice(6)] = parseAmount(value);
      const result = resolveSplit(total, choices);
      dialog.querySelector('[data-mine]').textContent = realMoney(result.amount ?? 0);
    } else return;
    error.textContent = resolveSplit(total, choices).error || '';
  });
  dialog.querySelector('[data-add-friend]').addEventListener('click', addFriend);
  dialog.querySelector('.by-item')?.addEventListener('click', () => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  form.elements.friend.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addFriend(); }
  });
  dialog.querySelector('[data-none]').addEventListener('click', () => {
    dialog.close();
    if (current) done(null);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    addFriend(); // a name typed but not yet added still counts
    if (!choices.people.length) {
      error.textContent = 'Pick or add at least one friend.';
      error.scrollIntoView({ block: 'nearest' });
      return;
    }
    const { error: problem } = resolveSplit(total, choices);
    if (problem) {
      error.textContent = problem;
      error.scrollIntoView({ block: 'nearest' });
      return;
    }
    dialog.close();
    done(choices);
  });

  showPeople();
  showShares();
}
