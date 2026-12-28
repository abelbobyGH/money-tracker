// Works around faults in iPhones that make buttons seem dead, put sheets and the typing cursor in the
// wrong place, and cut sheets off. Other phones skip all of this.

// Only browsers on iPhones and iPads know this property.
export const onIphone = CSS.supports('-webkit-touch-callout', 'none');
const viewport = window.visualViewport;

// Whether something that brings up the keyboard or a picker is in use. The amount in the entry
// sheet has its own number pad, so it does not count.
export function typing() {
  const el = document.activeElement;
  return !!el?.matches('input, select, textarea') && el.inputMode !== 'none'
    && !['radio', 'checkbox', 'file', 'button', 'submit'].includes(el.type);
}

// ---- lost taps ----

// If a button appears anywhere during a tap, such as Undo in the message bar, an iPhone takes the
// tap for a mouse passing over and never clicks. So buttons are pressed here, as the finger lifts.
const FAR = 10; // how far a finger can slip and still be tapping
const LONG = 500; // a longer touch is the phone's own long press
const CONTROLS = 'button, a[href], label';

function controlAt(target) {
  const el = target?.closest?.(CONTROLS);
  // The number pad acts on touch already, and a sheet on its way out takes no taps.
  if (!el || el.disabled || el.closest('.keypad, dialog:not([open])')) return null;
  // Labels of text boxes, dates and lists are left to the phone, which opens a keyboard or picker.
  if (el.matches('label') && !['radio', 'checkbox'].includes(el.control?.type)) return null;
  return el;
}

function pressOnLift() {
  let tap = null;
  let scrolled = -Infinity;
  document.addEventListener('scroll', (e) => { scrolled = e.timeStamp; }, { capture: true, passive: true });
  document.addEventListener('touchstart', (e) => {
    const [{ clientX: x, clientY: y }] = e.touches;
    // A touch that stops a moving list is not a tap.
    tap = e.touches.length > 1 || e.timeStamp - scrolled < 100 ? null : { x, y, target: e.target, at: e.timeStamp };
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', (e) => {
    const [{ clientX: x, clientY: y }] = e.touches;
    if (tap && Math.hypot(x - tap.x, y - tap.y) > FAR) tap = null;
  }, { capture: true, passive: true });
  document.addEventListener('touchcancel', () => { tap = null; }, { capture: true });
  document.addEventListener('touchend', (e) => {
    const mine = tap;
    tap = null;
    if (!mine || !e.cancelable || e.timeStamp - mine.at > LONG) return;
    // While screens move, the page as a whole gets the touch (js/pages.js).
    const el = controlAt(mine.target === document.documentElement ? document.elementFromPoint(mine.x, mine.y) : mine.target);
    if (!el) return;
    e.preventDefault(); // or the phone would click as well
    if (typing()) document.activeElement.blur(); // as a tap on a button does
    el.click();
  }, { passive: false });
}

// ---- the page behind a sheet ----

// Behind an open sheet the page is held still at the very top of its scroll, drawn where it was.
// iPhones draw the typing cursor too low in a sheet by as much as the page is scrolled, and slide
// a scrolled page about for the keyboard.
const root = document.documentElement;
let held = null; // how far down the page was

export function holdPage() {
  if (!onIphone || held !== null) return;
  held = window.scrollY;
  document.body.style.top = `${-held}px`;
  root.classList.add('held');
  window.scrollTo(0, 0);
}
export function freePage() {
  if (held === null || document.querySelector('dialog[open]')) return;
  const place = held;
  held = null;
  root.classList.remove('held');
  document.body.style.top = '';
  window.scrollTo(0, place);
}
// How far down the page is, and a way to move it, whether or not a sheet is over it.
export const pagePlace = () => held ?? window.scrollY;
export function movePage(place) {
  if (held === null) { window.scrollTo(0, place); return; }
  held = place;
  document.body.style.top = `${-place}px`;
}

// ---- the part of the screen a sheet can use ----

// Installed on the home screen, an iPhone can go on believing the keyboard is there after it has
// closed, and cut sheets off at that line. The screen itself does not change, so its full height
// is remembered for each width. In a browser tab the height does change, with the address bar.
const full = new Map();
let seen = 0;

function fitSheets() {
  const width = window.innerWidth;
  if (navigator.standalone) full.set(width, Math.max(full.get(width) || 0, window.innerHeight, viewport.height));
  const keyboard = typing() && viewport.scale <= 1.01;
  // For the keyboard an iPhone also slides the page up, so what can be seen starts further down it.
  const top = keyboard ? Math.max(0, viewport.offsetTop) : 0;
  const height = keyboard ? viewport.height : full.get(width) || window.innerHeight;
  root.style.setProperty('--seen-top', `${Math.round(top)}px`);
  root.style.setProperty('--seen', `${Math.round(height)}px`);
  // The sheet has just changed height, so what is being typed in may have gone out of sight.
  const field = document.activeElement;
  if (keyboard && Math.abs(height - seen) > 1 && field.closest('dialog')) field.scrollIntoView({ block: 'nearest' });
  seen = height;
}

// ---- a page left out of place ----

// After the keyboard closes, an iPhone can leave the page a little out of place. Buttons are drawn
// where they should be but feel taps somewhere else, until the page is moved back.
function straighten() {
  let timer;
  let tries = 0;
  const check = () => {
    fitSheets();
    if (typing() || viewport.scale > 1.01) return;
    freePage(); // in case a sheet went without saying so
    const most = Math.max(0, root.scrollHeight - window.innerHeight);
    const off = viewport.offsetTop > 0.5 || window.scrollY > (held === null ? most + 1 : 0);
    if (!off) { tries = 0; return; }
    if (tries >= 3) return; // this phone will not move it, so don't keep trying
    tries += 1;
    const place = held === null ? Math.min(most, Math.max(0, viewport.pageTop - viewport.offsetTop)) : 0;
    // Asking for the place it already claims to be at does nothing, so go by way of another.
    window.scrollTo(0, place > 0 ? place - 1 : 1);
    window.scrollTo(0, place);
  };
  const soon = () => { clearTimeout(timer); timer = setTimeout(check, 120); };
  document.addEventListener('focusin', () => {
    if (typing()) tries = 0;
    fitSheets();
  });
  document.addEventListener('focusout', soon);
  document.addEventListener('touchend', soon, { passive: true });
  document.addEventListener('visibilitychange', soon);
  for (const type of ['resize', 'scroll']) viewport.addEventListener(type, () => { fitSheets(); soon(); });
  window.addEventListener('resize', fitSheets);
  fitSheets();
}

export function startIphone() {
  if (!onIphone) return;
  pressOnLift();
  if (!viewport) return;
  root.classList.add('iphone');
  straighten();
}
