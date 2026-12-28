// Every theme's animal and its stickers. tools/make_art.py cuts them out and prints the sizes.

import { state } from './store.js';

const STICKERS = {
  coco: { hug: [451, 480], fetch: [422, 380], sleep: [405, 380], chart: [383, 380], save: [410, 380], list: [377, 380], rich: [425, 380], leap: [474, 380], tile: [311, 320] },
  backwater: { hug: [378, 427], fetch: [401, 434], sleep: [436, 379], chart: [435, 451], save: [420, 451], list: [440, 452], rich: [426, 447], worried: [418, 436], leap: [430, 436], tile: [373, 335] },
  varkala: { hug: [424, 354], fetch: [465, 381], sleep: [462, 344], chart: [472, 394], save: [428, 378], list: [458, 371], rich: [453, 418], worried: [449, 359], leap: [458, 378], tile: [376, 325] },
  thrissur: { hug: [429, 431], fetch: [480, 417], sleep: [463, 398], chart: [445, 444], save: [419, 444], list: [450, 442], rich: [422, 438], worried: [456, 420], leap: [450, 423], tile: [372, 341] },
  wayanad: { hug: [374, 450], fetch: [419, 450], sleep: [440, 328], chart: [415, 467], save: [417, 460], list: [402, 467], rich: [377, 468], worried: [424, 438], leap: [430, 451], tile: [343, 356] },
};
const NAMES = { coco: 'Coco', backwater: 'The duck', varkala: 'The crab', thrissur: 'The elephant', wayanad: 'The deer' };
const HELLO = { coco: 'Woof!', backwater: 'Quack!', varkala: 'Snip snap!', thrissur: 'Toot toot!', wayanad: 'Hop hop!' };

export const mascotName = () => (state.theme === 'coco' ? 'Coco the dachshund' : NAMES[state.theme]);

// Coco was drawn without a worried picture.
const poseOf = (name, theme) => (STICKERS[theme][name] ? name : 'hug');
export const stickerFile = (name, theme = state.theme) => `art/${theme === 'coco' ? '' : `${theme}/`}${poseOf(name, theme)}.webp`;

export function sticker(name, theme = state.theme, className = 'sticker') {
  const [width, height] = STICKERS[theme][poseOf(name, theme)];
  return `<img class="${className}" src="${stickerFile(name, theme)}" width="${width}" height="${height}" alt="" decoding="sync">`;
}
// For screens with nothing on them yet.
export const nap = () => `<div class="scene">${sticker('sleep')}</div>`;

// What the animal says when it is tapped.
export function speak(mood) {
  const name = NAMES[state.theme];
  if (mood === 'asleep') return `${name} is asleep. Add an entry to wake ${state.theme === 'coco' ? 'Coco' : 'it'} up.`;
  if (mood === 'worried') return `${name} is worried. This month is going over budget.`;
  return `${HELLO[state.theme]} ${state.budget ? 'You are within your budget.'
    : state.theme === 'coco' ? 'Set a budget and Coco will walk along it.' : 'Set a budget to see what is left to spend.'}`;
}

// Loads the rest of the theme's stickers, which the service worker then keeps for when there is no
// internet. Only the themes a person uses take up room.
export const pack = (theme) => Object.keys(STICKERS[theme]).map((name) => stickerFile(name, theme));
export function keepPack() {
  if (navigator.serviceWorker?.controller) for (const file of pack(state.theme)) fetch(file).catch(() => {}); // no internet: next time
}

// A sticker that can't be loaded, in a theme picked without internet, gives way to the one with the
// pot, which is always kept (sw.js). Any other picture leaves its place empty.
document.addEventListener('error', ({ target }) => {
  const [, folder, name] = target.getAttribute?.('src')?.match(/^(art\/(?:\w+\/)?)([\w-]+)\.webp$/) || [];
  if (!name) return;
  if (target.classList.contains('sticker') && name !== 'hug') target.src = `${folder}hug.webp`;
  else target.style.visibility = 'hidden';
}, true);
