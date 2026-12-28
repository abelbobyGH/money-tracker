// The tour: what the app does and where to find it, shown by the animal of the theme in use. The
// examples are made up, and nothing in them is saved.

import { state, commit } from './store.js';
import { realMoney } from './format.js';
import { icon } from './icons.js';
import { openSheet } from './ui.js';
import { THEMES } from './themes.js';
import { onIphone } from './iphone.js';
import { isCoco, cocoSvg } from './coco.js';
import { sticker, pack } from './mascots.js';
import { changeLook } from './looks.js';

const rupees = (n) => realMoney(n * 100);

// What each animal says, in the order of STEPS.
export const LINES = {
  coco: ['Woof! I’m Coco. Want the tour?', 'Say it once and I’ll fetch it.', 'I walk along this bar. Watch me go!', 'I sniffed out where it all went.',
    'Who ate what? I have the list.', 'These add themselves, so I nap.', 'One coin at a time fills the pot.', 'This pot is yours. I just hug it.', 'That’s it. Off we go!'],
  backwater: ['Quack! I’m the duck. Shall we paddle through?', 'Quick as a dip in the water.', 'Let’s keep your money afloat.', 'I had a look below the surface.',
    'Let’s get our ducks in a row.', 'These drift in alone, so I nap.', 'Drop by drop, the pot fills.', 'What’s in the pot stays in the pot.', 'You’ll swim just fine. Off we go!'],
  varkala: ['Snip snap! I’m the crab. Walk this way. Sideways!', 'One line, and it’s in my claws.', 'Don’t let the tide take it all.', 'I counted every footprint in the sand.',
    'Snip! A fair piece for everyone.', 'These come like the tide, so I nap.', 'Bury a little every month.', 'I keep it all close to my shell.', 'The beach is all yours. Let’s go!'],
  thrissur: ['Toot toot! I’m the elephant. Follow me!', 'Tell me once. I never forget.', 'Even I tread lightly here.', 'I remember where every coin went.',
    'A feast for all, a fair bill for each.', 'I know the dates, even asleep.', 'Big things start with small coins.', 'I never forget, and I never tell.', 'You lead the parade now!'],
  wayanad: ['Hop hop! I’m the deer. Come and see!', 'One quick hop and it’s in.', 'Always look before you leap.', 'I followed the trail. Here it is.',
    'Each one pays for what they grazed.', 'These come like the rains, so I nap.', 'Little leaves make a forest.', 'Quiet as the forest. Not a word.', 'The path is yours. Off you hop!'],
};

// ---- the examples ----

const row = (picture, name, under, amount, kind = '') => `<div class="row"><span class="tile">${picture.length > 1 ? icon(picture) : picture}</span>
  <span class="row-text"><b>${name}</b><small>${under}</small></span><span class="row-amount ${kind}">${amount}</span></div>`;

const faces = () => `<fieldset class="faces"><legend class="sr">Who shows you around</legend>${THEMES.map(({ id, name }) => `<label>
  <input type="radio" name="guide" value="${id}" ${id === state.theme ? 'checked' : ''}><span class="face" data-theme="${id}">${sticker('hug', id)}</span><b>${name}</b></label>`).join('')}</fieldset>`;

const typing = () => `<div class="quick"><span class="quick-line">${icon('bolt')}<span class="tour-field"><i>chai 20 cash</i></span></span><span class="button">Add</span></div>
  <div class="comes" style="--n:9">${row('food', 'Chai', 'Eating out, Cash', rupees(20))}</div>`;

const spending = () => `<div class="tour-budget"><p class="hero-label">Left to spend</p><p class="tour-left">${rupees(6600)}</p><p class="hero-note">That is ${rupees(440)} a day until the month ends.</p>
  <div class="track-wrap ${isCoco() ? 'with-coco' : ''}">${isCoco() ? `<span class="coco happy walking" style="--from:0;--at:0.45">${cocoSvg('happy')}</span>` : ''}
    <div class="track"><span class="fill" style="width:45%"></span><span class="tick" style="left:52%"></span></div>
    <p class="tick-label" style="--at:52%"><span>Today</span></p></div></div>`;

const charts = () => `<div class="bars">${[['Groceries', 3200], ['Eating out', 2100], ['Transport', 900]].map(([name, n], i) => `<div class="tour-bar" style="--n:${i}">
    <span class="bar-text"><b>${name}</b><span>${rupees(n)}</span></span><span class="bar"><i style="width:${n / 32}%"></i></span></div>`).join('')}</div>
  <div class="tour-days">${[1, 3, 0, 2, 1, 4, 2].map((shade, i) => `<span class="shade-${shade}" style="--n:${i + 4}">${i + 8}</span>`).join('')}</div>`;

const bill = () => `<div class="tour-bill"><div class="tour-paper"><b>Hotel bill</b>${[['2 Dosa', 240], ['2 Coffee', 80], ['1 Meals', 180]].map(([name, n]) => `<span>${name}<i>${n}</i></span>`).join('')}</div>
  <p class="tour-said comes" style="--n:3">“Anu and I had dosa and coffee, Jose had the meals”</p></div>
  <div class="tour-parts">${[['You', 160], ['Anu', 160], ['Jose', 180]].map(([name, n], i) => `<span class="comes" style="--n:${i * 2 + 8}"><b>${name}</b>${rupees(n)}</span>`).join('')}</div>`;

const coming = () => [['house', 'Rent', 'Every month, on the 1st', 8000], ['phone', 'Phone recharge', 'Every month, on the 14th', 299], ['work', 'Salary', 'Every month, on the 30th', 32000, 'income']]
  .map(([picture, name, under, n, kind], i) => `<div class="comes" style="--n:${i * 3}">${row(picture, name, under, `${kind ? '+' : ''}${rupees(n)}`, kind)}</div>`).join('');

const saving = () => `<div class="goal"><p class="goal-head"><b>New phone</b><span>60%</span></p><span class="meter"><i style="width:60%"></i></span>
    <p>${rupees(12000)} of ${rupees(20000)}. ${rupees(2000)} a month gets you there.</p></div>
  <div class="comes" style="--n:8">${row('plane', 'Munnar', 'Everything the trip cost', rupees(6450))}</div>`;

const hiding = () => `<p class="tour-hide"><span class="tour-eye">${icon('eye')}${icon('shut')}</span><span class="tour-sum"><b>${rupees(6600)}</b><b>${realMoney(0).replace('0', '••••')}</b></span></p>
  <ul class="tour-facts">${['No account and no sign-in', 'Works without internet', 'Backups can have a password'].map((x, i) => `<li class="comes" style="--n:${i * 3 + 2}">${icon('check')}${x}</li>`).join('')}</ul>`;

// Where to go from here. The first three that still make sense for this person.
function next(installed) {
  const all = [
    !installed && ['#/settings', 'phone', 'Add to home screen', onIphone ? 'Do this first: the app there keeps its own records' : 'It then opens like any other app'],
    !state.budget && ['budget', 'gauge', 'Set a monthly budget', 'To see what is left each day'],
    ['#/import', 'load', 'Import a bank statement', 'Add what you missed from a CSV file'],
    ['#/balances', 'wallet', 'Cash and bank', 'Check nothing is missing'],
    ['#/year', 'star', 'Year in review', 'Your year in one picture'],
  ];
  return `<ul class="rows">${all.filter(Boolean).slice(0, 3).map(([to, picture, name, under]) => `<li><button type="button" class="row" data-to="${to}">
    <span class="tile">${icon(picture)}</span><span class="row-text"><b>${name}</b><small>${under}</small></span>${icon('right')}</button></li>`).join('')}</ul>`;
}

// The sticker, the title, the words, where to find it, and the example. `real` ones can be tapped.
export const STEPS = [
  { pose: 'hug', title: 'Welcome to Kudukka', text: 'A kudukka is the clay pot that Kerala saves its coins in. This one keeps track of your money. Pick who shows you around.', show: faces, real: true },
  { pose: 'fetch', title: 'Write it like you say it', text: 'Type what you spent on one line and tap Add. The category and how you paid are filled in for you. For a number pad, tap the big plus.', where: ['home', 'Home'], show: typing },
  { pose: 'rich', title: 'Know what is left', text: 'Set a monthly budget, and Home shows what you can still spend and how much that is a day.', where: ['gauge', 'More, then Budget and categories'], show: spending },
  { pose: 'chart', title: 'See where it went', text: 'Your spending by category, day and month. The stronger a day’s color, the more it cost. Tap one to see what you bought.', where: ['chart', 'Insights'], show: charts },
  { pose: 'list', title: 'Split a bill from a photo', text: 'Take a photo, say who had what, and see what each person owes. The first photo needs internet.', where: ['receipt', 'More, then Split a bill'], show: bill },
  { pose: 'sleep', title: 'Rent adds itself', text: 'Enter rent, recharges or your salary once. Bills still to come are set aside from what you have left.', where: ['repeat', 'More, then Repeating entries'], show: coming },
  { pose: 'save', title: 'Save up and set off', text: 'A goal tells you how much to put aside each month. A trip adds up everything it cost.', where: ['flag', 'More, then Savings goals or Trips'], show: saving },
  { pose: 'hug', title: 'It stays on your phone', text: 'Your records are kept only here, so save a backup now and then. Tap the eye to hide amounts from people nearby.', where: ['sliders', 'Settings, then Backup'], show: hiding },
  { pose: 'leap', title: 'You are ready to go', text: 'You can take this tour again from More.', show: next, real: true },
];

// ---- the tour itself ----

let latest = null;

// `act` does one of the things app.js knows by name.
export function openTour(act, { installed = true } = {}) {
  if (latest?.open) return;
  let at = 0;
  const dialog = openSheet(`
    <div class="tour-stage"><div class="tour-top"><button type="button" class="icon-button" data-by="-1" aria-label="Back">${icon('left')}</button>
      <span class="tour-steps" role="img">${'<i></i>'.repeat(STEPS.length)}</span><button type="button" class="tour-skip" data-close>Skip</button></div>
      <div class="tour-host"></div></div>
    <div class="tour-page"><div class="tour-words" aria-live="polite"></div><div class="tour-show"></div></div>
    <div class="tour-foot"></div>`, { label: 'Tour of Kudukka', className: 'tour' });
  latest = dialog;
  dialog.tabIndex = -1;
  const find = (part) => dialog.querySelector(part);
  const stage = find('.tour-stage');

  const host = () => {
    stage.classList.toggle('of-coco', isCoco());
    find('.tour-host').innerHTML = `<p class="tour-line">${LINES[state.theme][at]}</p>${sticker(STEPS[at].pose)}`;
  };
  const show = (way = 1) => {
    const { title, text, where, show: example, real } = STEPS[at];
    const last = at === STEPS.length - 1;
    dialog.style.setProperty('--way', way);
    host();
    find('.tour-words').innerHTML = `<h2>${title}</h2><p>${text}</p>${where ? `<p class="tour-where">${icon(where[0])}<span class="sr">Find it in </span>${where[1]}</p>` : ''}`;
    const box = find('.tour-show');
    box.innerHTML = example(installed);
    box.classList.toggle('real', !!real);
    box.toggleAttribute('aria-hidden', !real);
    if (!real) box.setAttribute('aria-hidden', 'true'); // the words say the same
    const steps = find('.tour-steps');
    steps.setAttribute('aria-label', `Step ${at + 1} of ${STEPS.length}`);
    [...steps.children].forEach((bar, i) => bar.classList.toggle('done', i <= at));
    find('.tour-top [data-by]').style.visibility = at ? '' : 'hidden';
    find('.tour-skip').style.visibility = last ? 'hidden' : '';
    find('.tour-foot').innerHTML = last ? '<button type="button" class="button quiet" data-close>Look around</button><button type="button" class="button" data-to="add">Add an entry</button>'
      : `<button type="button" class="button" data-by="1">${at ? 'Next' : 'Show me around'}</button>`;
    find('.tour-page').scrollTop = 0;
  };
  const move = (by, keys = false) => {
    if (!dialog.open || !STEPS[at + by]) return;
    at += by;
    show(by);
    // With a keyboard, stay on the button that goes on. A finger needs no outline there.
    (keys ? find('.tour-foot .button:last-child') : dialog).focus({ preventScroll: true });
  };

  dialog.addEventListener('click', ({ target, detail, pointerType }) => {
    const { by, to } = target.closest('button')?.dataset || {};
    if (by) move(Number(by), !detail && !pointerType && !onIphone);
    if (!to) return;
    dialog.close();
    if (to.startsWith('#')) window.location.hash = to;
    else act(to);
  });
  dialog.addEventListener('keydown', (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by || e.target.matches('input')) return; // there the arrows choose an animal
    e.preventDefault();
    move(by, true);
  });
  // A sweep to the side turns the page.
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

  // Another animal takes over: the old stage fades away over the new one.
  let theme = state.theme;
  let dark = document.documentElement.hasAttribute('data-dark');
  dialog.addEventListener('change', ({ target }) => { if (target.name === 'guide') changeLook('theme', target.value); });
  const swap = () => {
    if (theme === state.theme) return;
    const old = stage.cloneNode(true);
    old.dataset.theme = theme;
    old.toggleAttribute('data-dark', dark);
    old.classList.add('leaving');
    old.inert = true;
    [theme, dark] = [state.theme, document.documentElement.hasAttribute('data-dark')];
    host();
    dialog.querySelectorAll('.tour-stage.leaving').forEach((x) => x.remove());
    dialog.append(old);
    setTimeout(() => old.remove(), 450);
    preload();
  };
  const preload = () => { for (const file of pack(state.theme)) new Image().src = file; };
  document.addEventListener('data-changed', swap);
  dialog.addEventListener('close', () => {
    document.removeEventListener('data-changed', swap);
    if (!state.toured) commit((s) => { s.toured = true; });
  });

  show();
  preload();
  dialog.focus({ preventScroll: true });
}

// Someone who has just opened the app for the first time.
export const isNew = () => !state.toured && !state.budget && ['entries', 'repeats', 'people', 'goals', 'trips'].every((list) => !state[list].length);
