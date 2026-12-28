// Works around two faults in iPhones that make buttons seem dead. Other phones skip all of this.

// Only browsers on iPhones and iPads know this property.
const onIphone = CSS.supports('-webkit-touch-callout', 'none');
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

// ---- a page left out of place ----

// After the keyboard closes, an iPhone can leave the page a little out of place. Buttons are drawn
// where they should be but feel taps somewhere else, until the page is moved back.
function straighten(lift) {
  let timer;
  let before = null; // where the page behind a sheet was before the keyboard came
  let tries = 0;
  const check = () => {
    lift();
    if (typing() || viewport.scale > 1.01) return;
    const most = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const off = viewport.offsetTop > 0.5 || window.scrollY > most + 1
      || (before !== null && Math.abs(window.scrollY - before) > 1);
    if (!off) { before = null; tries = 0; return; }
    if (tries >= 3) return; // this phone will not move it, so don't keep trying
    tries += 1;
    const place = Math.min(most, Math.max(0, before ?? viewport.pageTop - viewport.offsetTop));
    before = null;
    // Asking for the place it already claims to be at does nothing, so go by way of another.
    window.scrollTo(0, place > 0 ? place - 1 : 1);
    window.scrollTo(0, place);
  };
  const soon = () => { clearTimeout(timer); timer = setTimeout(check, 120); };
  document.addEventListener('focusin', (e) => {
    if (!typing()) return;
    tries = 0;
    if (before === null && e.target.closest('dialog')) before = window.scrollY;
  });
  window.addEventListener('hashchange', () => { before = null; }); // the new screen has its own place
  document.addEventListener('focusout', soon);
  document.addEventListener('touchend', soon, { passive: true });
  document.addEventListener('visibilitychange', soon);
  viewport.addEventListener('resize', soon);
  viewport.addEventListener('scroll', soon);
}

export function startIphone(lift) {
  if (!onIphone) return;
  pressOnLift();
  if (viewport) straighten(lift);
}
