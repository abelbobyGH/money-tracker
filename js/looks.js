// Changing the theme: the small sheet behind the button on Home, and the smooth change itself.

import { state } from './store.js';
import { THEMES, MODES } from './themes.js';
import { openSheet, save } from './ui.js';
import { pagePlace } from './iphone.js';
import { homePose } from './screens.js';
import { sticker, stickerFile, keepPack } from './mascots.js';

const wait = (time) => new Promise((done) => { setTimeout(done, time); });
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const main = document.getElementById('app');
const nav = document.getElementById('nav');

export const modeChoice = (name) => `<fieldset class="segments thirds"><legend class="sr">Light or dark</legend>
  ${MODES.map(([id, label]) => `<label><input type="radio" name="${name}" value="${id}" ${id === state.mode ? 'checked' : ''}><span>${label}</span></label>`).join('')}
</fieldset>`;

// Loads what a look shows first, so it does not arrive bare. Waits half a second at most.
const loaded = new Map(); // each file: when it is ready
function ready(theme) {
  const files = [stickerFile(homePose(), theme), `art/place-${theme}.webp`, `art/foot-${theme}-left.svg`, `art/foot-${theme}-right.svg`,
    ...(theme === 'coco' ? ['art/evening.svg', 'art/ground.svg'] : [])];
  const load = (file) => {
    if (!loaded.has(file)) {
      const image = new Image();
      image.src = file;
      loaded.set(file, image.decode().then(() => image, () => { loaded.delete(file); }));
    }
    return loaded.get(file);
  };
  return Promise.race([Promise.all(files.map(load)), wait(500)]);
}

// A picture of the page as it is now, laid over it. It fades away while the page underneath
// already has its new look. css/coco.css and css/themes.css give it the colors it had.
async function leaveBehind() {
  const was = document.createElement('div');
  was.className = 'was';
  was.dataset.theme = root.dataset.theme;
  was.toggleAttribute('data-dark', root.hasAttribute('data-dark'));
  was.setAttribute('aria-hidden', 'true');
  was.inert = true;
  const page = main.cloneNode(true);
  for (const field of page.querySelectorAll('[name]')) field.removeAttribute('name'); // or it would untick the real ones
  const drawn = main.querySelectorAll('canvas');
  page.querySelectorAll('canvas').forEach((canvas, i) => { if (drawn[i].width) canvas.getContext('2d').drawImage(drawn[i], 0, 0); });
  was.append(page, document.createElement('i'), nav.cloneNode(true), document.createElement('b'));
  // Under one that is still fading, so that a quick second choice does not flash.
  const other = document.querySelector('.was');
  if (other) other.before(was);
  else document.body.append(was);
  // Unseen until its pictures are there too, or they would blink.
  await Promise.race([Promise.all([...page.querySelectorAll('img')].map((image) => image.decode().catch(() => {}))), wait(150)]);
  page.style.top = `${-pagePlace()}px`;
  return was;
}

const latest = { theme: 0, mode: 0 }; // the last pick of each, so that one made meanwhile wins
export async function changeLook(field, value) {
  latest[field] += 1;
  const mine = latest[field];
  if (state[field] === value) return;
  if (field === 'theme') await ready(value);
  if (mine !== latest[field]) return;
  const was = calm.matches ? null : await leaveBehind();
  if (mine !== latest[field]) { was?.remove(); return; }
  // Coco's screens are laid out differently. There the old one goes before the new one comes, or
  // two sets of words would show at once.
  const apart = field === 'theme' && (value === 'coco' || state.theme === 'coco');
  was?.classList.add('seen');
  const from = document.activeElement;
  const [name, chosen] = [from?.name, main.contains(from)];
  const ok = save((s) => { s[field] = value; });
  if (chosen && name) main.querySelector(`[name="${name}"]:checked`)?.focus({ preventScroll: true });
  if (field === 'theme') keepPack();
  if (!was) return;
  if (!ok) { was.remove(); return; }
  main.classList.toggle('new-look', field === 'theme');
  main.classList.toggle('after', apart);
  was.classList.toggle('apart', apart);
  void was.offsetWidth; // so the fade starts from here
  was.classList.add('going');
  setTimeout(() => {
    was.remove();
    if (!document.querySelector('.was')) main.classList.remove('new-look', 'after');
  }, 600);
}

export function openLooks() {
  const face = ({ id, name }) => `<label><input type="radio" name="look" value="${id}" ${id === state.theme ? 'checked' : ''}>
    <span class="face" data-theme="${id}">${sticker('hug', id)}</span><b>${name}</b></label>`;
  const dialog = openSheet(`
    <header class="looks-head"><h2>Theme</h2><button type="button" class="text-button" data-close>Done</button></header>
    <fieldset class="faces"><legend class="sr">Theme</legend>${THEMES.map(face).join('')}</fieldset>
    ${modeChoice('look-mode')}`, { label: 'Theme', className: 'looks' });
  dialog.addEventListener('change', ({ target: { name, value } }) => changeLook(name === 'look' ? 'theme' : 'mode', value));
  dialog.querySelector(':checked').focus({ preventScroll: true });
  for (const { id } of THEMES) ready(id); // so that a pick shows at once
}
