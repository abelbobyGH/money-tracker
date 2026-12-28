// A light vibration when a finger presses something. Only Android browsers allow it; iPhones
// have no way for a web app to ask.

import { state } from './store.js';

const SHORT = 10; // milliseconds: a tick, not a buzz
const CONTROLS = 'button, a[href], summary, select, input[type="radio"], input[type="checkbox"], input[type="date"]';

export const canBuzz = () => 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;
export const buzz = () => { if (state.buzz && canBuzz()) navigator.vibrate(SHORT); };

export function startBuzz() {
  // On the click, not the touch, so scrolling past a button stays still.
  document.addEventListener('click', (e) => {
    const label = e.target.closest?.('label')?.control; // a choice is tapped by its label
    const el = e.target.closest?.(CONTROLS) || (label?.matches(CONTROLS) && label);
    if (e.isTrusted && e.pointerType === 'touch' && el && !el.closest('.keypad')) buzz();
  }, { capture: true });
  // The number pad acts as the finger lands.
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && e.target.closest?.('.keypad button')) buzz();
  }, { capture: true });
}
