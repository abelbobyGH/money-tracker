// Shared pieces: safe text, bottom sheets, questions, the message bar and undo.

import { commit } from './store.js';
import { pullToClose } from './pull.js';
import { startIphone, holdPage, freePage, onIphone, typing } from './iphone.js';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);

// Gray shapes where a list is about to be.
export const boneRows = (count) => `<ul class="rows">${`<li><div class="row"><span class="tile bone"></span>
  <span class="row-text"><i class="bone"></i><i class="bone short"></i></span><i class="bone amount-bone"></i></div></li>`.repeat(count)}</ul>`;

export const changed = () => document.dispatchEvent(new Event('data-changed'));

// Saves a change and redraws. Says so plainly if the phone refuses to store it.
export function save(change) {
  const ok = commit(change);
  if (ok) changed();
  else toast('Not saved. This browser is full or is blocking storage.');
  return ok;
}

// Makes a change at once and offers to take it back, instead of asking "are you sure?" first.
export function saveWithUndo(change, back, message) {
  if (!save(change)) return false;
  toast(message, { label: 'Undo', run: () => save(back) });
  return true;
}
// The same as tapping Undo, while the message is there.
export const undo = () => [...document.querySelectorAll('#toast.show button')].find((b) => b.textContent === 'Undo')?.click();

const bar = document.getElementById('toast');
let toastTimer;
let toastTime = 0;
const holdToast = () => clearTimeout(toastTimer);
const timeToast = () => { holdToast(); toastTimer = setTimeout(hideToast, toastTime); };
// It does not leave while someone is reaching for its button.
for (const type of ['pointerenter', 'focusin']) bar?.addEventListener(type, holdToast);
for (const type of ['pointerleave', 'focusout']) bar?.addEventListener(type, timeToast);

export function toast(message, action) {
  bar.textContent = message;
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = action.label;
    button.addEventListener('click', () => { hideToast(); action.run(); });
    bar.append(button);
  }
  bar.classList.add('show');
  toastTime = (action ? 6000 : 2500) + message.length * 40;
  timeToast();
}
function hideToast() {
  holdToast();
  bar.classList.remove('show');
}

const answers = (dialog) => JSON.stringify([...dialog.querySelectorAll('form')].map((form) => [...new FormData(form)]));
const openSheets = () => [...document.querySelectorAll('.sheet[open]')];

// Closes a sheet by leaving it: a tap outside, a pull down, Escape or the phone's back gesture.
function leave(dialog) {
  dialog.leaving = true;
  dialog.close();
}
// Opens the phone's share menu, or copies the words where there is none.
export async function share({ copied, ...what }) {
  if (navigator.share) {
    try {
      await navigator.share(what);
      return;
    } catch (error) {
      if (error.name === 'AbortError') return; // they closed the share menu
    }
  }
  try {
    await navigator.clipboard.writeText([what.text, what.url].filter(Boolean).join(' '));
    toast(copied);
  } catch {
    toast('This browser can’t share or copy it.');
  }
}

// Closes the sheet on top, if there is one, and says whether there was.
export function leaveTop() {
  const top = openSheets().at(-1);
  if (top) leave(top);
  return !!top;
}

// Opens a sheet from HTML and removes it once it has closed. With `keep`, leaving it with
// something typed offers to open it again, just as it was.
export function openSheet(html, { label, className = '', keep = false }) {
  const dialog = document.createElement('dialog');
  dialog.className = `sheet ${className}`;
  dialog.setAttribute('aria-label', label);
  dialog.innerHTML = html;
  dialog.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { dialog.close(); return; }
    if (e.target !== dialog || e.timeStamp - opened < 350) return; // the second tap of a double tap that opened it
    const { top, bottom, left, right } = dialog.getBoundingClientRect();
    if (e.clientY < top || e.clientY > bottom || e.clientX < left || e.clientX > right) leave(dialog);
  });
  dialog.addEventListener('cancel', (e) => { if (e.target === dialog) dialog.leaving = true; });
  let opened = performance.now();
  let last = null; // where the person was typing
  dialog.addEventListener('focusin', (e) => { last = e.target; });
  let before = '';
  queueMicrotask(() => { before = answers(dialog); }); // once whoever opened it has filled it in

  dialog.addEventListener('close', () => {
    const lost = keep && dialog.leaving && !openSheets().length && answers(dialog) !== before;
    dialog.leaving = false;
    freePage();
    setTimeout(() => { if (!dialog.open) dialog.remove(); }, 300);
    if (!lost) return;
    toast('Closed without saving', {
      label: 'Open again',
      run: () => {
        document.body.append(dialog);
        opened = performance.now();
        holdPage();
        dialog.showModal();
        last?.focus();
      },
    });
  });
  pullToClose(dialog, () => leave(dialog));
  document.body.append(dialog);
  holdPage();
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

// Where the keyboard is drawn over the page, sheets are lifted by its height. iPhones need more
// than that (js/iphone.js).
const viewport = window.visualViewport;
if (viewport && !onIphone) {
  const lift = () => {
    const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    document.documentElement.style.setProperty('--keyboard', `${viewport.scale > 1.01 || !typing() ? 0 : Math.round(covered)}px`);
  };
  viewport.addEventListener('resize', lift);
  viewport.addEventListener('scroll', lift);
}
startIphone();
