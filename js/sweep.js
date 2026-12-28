// Turning the pages of a full-screen sheet with a sweep to the side. `move` gets 1 or -1.

export function sweep(dialog, move) {
  let from = null;
  dialog.addEventListener('touchstart', ({ touches }) => { from = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null; }, { passive: true });
  // Kept from the browser, which would take it for a page still gliding and swallow the next tap.
  dialog.addEventListener('touchmove', (e) => {
    if (!from || !e.cancelable) return;
    const [across, down] = [Math.abs(e.touches[0].clientX - from.x), Math.abs(e.touches[0].clientY - from.y)];
    if (from.sweep || (across > 6 && across > down)) { from.sweep = true; e.preventDefault(); }
  }, { passive: false });
  dialog.addEventListener('touchend', ({ changedTouches: [{ clientX, clientY }] }) => {
    if (!from) return;
    const [across, down] = [clientX - from.x, clientY - from.y];
    from = null;
    if (Math.abs(across) > 50 && Math.abs(across) > Math.abs(down) * 1.5) move(across < 0 ? 1 : -1);
  });
}
