// Shared pieces: safe text, bottom sheets, questions and the message bar.

import { commit } from './store.js';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);

export const changed = () => document.dispatchEvent(new Event('data-changed'));

// Saves a change and redraws. Says so plainly if the phone refuses to store it.
export function save(change) {
  const ok = commit(change);
  if (ok) changed();
  else toast('Not saved. This browser is full or is blocking storage.');
  return ok;
}

let toastTimer;
export function toast(message, action) {
  const bar = document.getElementById('toast');
  bar.textContent = message;
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = action.label;
    button.addEventListener('click', () => { hideToast(); action.run(); });
    bar.append(button);
  }
  bar.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, (action ? 6000 : 2500) + message.length * 40);
}
function hideToast() {
  clearTimeout(toastTimer);
  document.getElementById('toast').classList.remove('show');
}

// Opens a sheet from HTML and removes it once it has closed.
export function openSheet(html, { label, className = '' }) {
  const dialog = document.createElement('dialog');
  dialog.className = `sheet ${className}`;
  dialog.setAttribute('aria-label', label);
  dialog.innerHTML = html;
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
  });
  dialog.addEventListener('close', () => setTimeout(() => dialog.remove(), 300));
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export function ask({ title, body, yes, no = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    const dialog = openSheet(`
      <h2>${esc(title)}</h2>
      <p>${esc(body)}</p>
      <div class="sheet-actions">
        <button type="button" class="button quiet" data-close>${esc(no)}</button>
        <button type="button" class="button ${danger ? 'danger' : ''}" data-yes>${esc(yes)}</button>
      </div>`, { label: title, className: 'small' });
    dialog.querySelector('[data-yes]').addEventListener('click', () => { resolve(true); dialog.close(); });
    dialog.addEventListener('close', () => resolve(false));
  });
}

// iPhones draw the keyboard over the page, so sheets are lifted by its height.
const viewport = window.visualViewport;
if (viewport) {
  const lift = () => {
    const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    document.documentElement.style.setProperty('--keyboard', `${viewport.scale > 1.01 ? 0 : Math.round(covered)}px`);
  };
  viewport.addEventListener('resize', lift);
  viewport.addEventListener('scroll', lift);
}
