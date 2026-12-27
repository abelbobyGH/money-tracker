// Puts the chosen colors on the page. It runs before anything is drawn, so the app never
// flashes in the wrong ones. This is a plain script, not a module, because modules run too late.
(() => {
  const phone = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  let look = {};
  try {
    const { theme, mode } = JSON.parse(localStorage.getItem('money-tracker')) || {};
    look = { theme, mode };
  } catch { /* nothing saved yet */ }

  window.setLook = ({ theme, mode }) => {
    look = { theme, mode };
    root.dataset.theme = theme || 'backwater';
    root.toggleAttribute('data-dark', mode === 'dark' || (mode !== 'light' && phone.matches));
    // The phone's status bar takes the color at the top of the page.
    const css = getComputedStyle(root);
    document.querySelector('meta[name="theme-color"]').content = (css.getPropertyValue('--status') || css.getPropertyValue('--band')).trim();
  };
  window.setLook(look);
  phone.addEventListener('change', () => window.setLook(look));
})();
