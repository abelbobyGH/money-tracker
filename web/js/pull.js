// Lets a finger pull a sheet down to close it. The sheet follows the finger, can be caught
// while it is still sliding open, and goes back up if it was not pulled far or fast enough.

const FAR = 0.35; // how much of its height is enough
const FAST = 0.5; // or how many pixels a millisecond
const SLIP = 6; // how far a finger moves before it counts as more than a tap

const placeOf = (sheet) => new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42;

export function pullToClose(sheet, close) {
  let touch = null; // where the finger landed: { x, y, target, base, pulling }
  let trail = []; // the last few places it was, to tell how fast it is going

  const put = (y) => {
    sheet.classList.add('held');
    sheet.style.transform = `translateY(${y}px)`;
    sheet.style.setProperty('--pulled', Math.min(1, y / sheet.offsetHeight));
  };
  // From here the sheet's own transition takes over, starting where the finger left it.
  const letGo = () => {
    sheet.classList.remove('held');
    sheet.style.removeProperty('transform');
    sheet.style.removeProperty('--pulled');
    touch = null;
  };
  // A list that is scrolled down has to come back to its top first.
  const atTop = (from) => {
    for (let el = from; el && el !== sheet.parentElement; el = el.parentElement) if (el.scrollTop > 0) return false;
    return true;
  };

  sheet.addEventListener('touchstart', (e) => {
    if (touch?.pulling || e.touches.length > 1) { letGo(); return; }
    // The number pad acts as the finger lands, so a pull can't start there.
    if (!sheet.open || e.target.closest('.keypad')) return;
    const [{ clientX: x, clientY: y }] = e.touches;
    const base = placeOf(sheet);
    touch = { x, y, target: e.target, base, pulling: false };
    trail = [{ y, at: e.timeStamp }];
    if (base > 1) put(base); // caught on its way up
  }, { passive: true });

  sheet.addEventListener('touchmove', (e) => {
    if (!touch) return;
    const [{ clientX: x, clientY: y }] = e.touches;
    if (!touch.pulling) {
      const [across, down] = [Math.abs(x - touch.x), y - touch.y];
      if (Math.max(across, Math.abs(down)) < SLIP) return;
      if (touch.base <= 1 && (down < across || !e.cancelable || !atTop(touch.target))) { touch = null; return; }
      Object.assign(touch, { y, pulling: true }); // from here, so the sheet does not jump
    }
    e.preventDefault(); // this finger moves the sheet, not the page
    put(Math.max(0, touch.base + y - touch.y));
    trail = [...trail.filter((t) => e.timeStamp - t.at < 90), { y, at: e.timeStamp }];
  }, { passive: false });

  const end = (e) => {
    if (!touch) return;
    const [first, last] = [trail[0], trail.at(-1)];
    // A finger that stopped before lifting is not throwing the sheet.
    const speed = last.at > first.at && e.timeStamp - last.at < 90 ? (last.y - first.y) / (last.at - first.at) : 0;
    const pulled = placeOf(sheet);
    const gone = touch.pulling && e.type === 'touchend' && pulled > 1
      && (speed > FAST || (pulled > sheet.offsetHeight * FAR && speed > -0.1));
    if (gone) close();
    letGo();
  };
  sheet.addEventListener('touchend', end);
  sheet.addEventListener('touchcancel', end);
}
