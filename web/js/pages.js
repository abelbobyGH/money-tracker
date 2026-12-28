// Moving between screens. Each one remembers how far down it was scrolled, going deeper and
// coming back move in opposite directions, and going back closes an open sheet first.

import { leaveTop } from './ui.js';
import { onIphone, pagePlace } from './iphone.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const here = () => location.hash.replace(/^#\/?/, '');
const { history } = window;

let depth = () => 0; // how far a screen is from the four tabs
let at = 0; // how many screens came before this one
let shown = '';
const spots = new Map(); // how far down each screen before this one was scrolled

const stamp = (from) => history.replaceState({ at, from }, '');

// `draw` shows the screen in the address bar, scrolled to a place.
export function startPages({ draw, depthOf }) {
  depth = depthOf;
  shown = here();
  history.scrollRestoration = 'manual';
  if (Number.isInteger(history.state?.at)) at = history.state.at;
  else stamp(null);

  let moved = false; // a phone's back gesture already shows the screens moving
  window.addEventListener('popstate', (e) => { moved = e.hasUAVisualTransition === true; });
  window.addEventListener('hashchange', () => {
    const still = moved;
    moved = false;
    const to = history.state?.at;
    const known = Number.isInteger(to); // been here before: this is back or forward
    if (to === at) return; // returned to after closing a sheet
    if (known && leaveTop()) {
      history.go(at - to);
      return;
    }
    const from = shown;
    shown = here();
    spots.set(at, pagePlace());
    if (known) at = to;
    else {
      at += 1;
      for (const n of spots.keys()) if (n >= at) spots.delete(n);
      stamp(from);
    }
    const place = known ? spots.get(at) || 0 : 0;
    move(() => draw(place), depth(shown) - depth(from), still);
  });
  draw(0);
}

let moving = null; // the movement on screen now

// iPhones change screens at once: the moving picture of a screen can stay up there, with no bar at
// the bottom and nothing that scrolls.
function move(draw, way, still) {
  if (still || onIphone || calm.matches || document.hidden || !document.startViewTransition || document.querySelector('.sheet')) {
    draw();
    return;
  }
  document.documentElement.dataset.way = way > 0 ? 'in' : way < 0 ? 'out' : 'across';
  const mine = document.startViewTransition(draw);
  moving = mine;
  mine.ready.catch(() => {}); // cut short by the next one
  mine.finished.finally(() => { if (moving === mine) moving = null; });
}

// While screens move, the browser gives every tap to the page as a whole. So a tap ends the
// movement at once, and goes on to whatever is under the finger.
document.addEventListener('pointerdown', () => moving?.skipTransition());
document.addEventListener('click', (e) => {
  if (e.isTrusted && e.target === document.documentElement) {
    document.elementFromPoint(e.clientX, e.clientY)?.closest('a, button')?.click();
  }
});

// The arrow at the top. If the screen it leads out to is the one before this, go back to it,
// so the phone's own back button does not return here afterwards.
export function goBack() {
  const from = history.state?.from;
  if (typeof from !== 'string' || depth(from) >= depth(here())) return false;
  history.back();
  return true;
}
