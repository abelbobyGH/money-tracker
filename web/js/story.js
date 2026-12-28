// The story of a month: a few full-screen cards told by the theme's animal, and a picture of the last
// one to share. The picture never has amounts in it.

import { state, commit, entriesIn, sum, spentIn, groupTotals, category } from './store.js';
import { money, today, monthOf, shiftMonth, monthName, monthShort, lastDay, dayLabel } from './format.js';
import { icon } from './icons.js';
import { esc, openSheet, changed } from './ui.js';
import { sticker, stickerFile } from './mascots.js';
import { quietDays } from './calendar.js';
import { goalProgress } from './ledger.js';
import { bestIn } from './streak.js';
import { sweep } from './sweep.js';

const LEAST = 5; // entries, for a story worth telling
const daysText = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const nameOf = (month) => monthName(month).split(' ')[0];

const countIn = (month) => entriesIn(month).filter((e) => e.kind === 'expense').length;
export const hasStory = (month) => month < monthOf(today()) && countIn(month) >= LEAST;
const lastMonth = () => shiftMonth(monthOf(today()), -1);
const comes = () => `${nameOf(monthOf(today()))}’s comes on 1 ${nameOf(shiftMonth(monthOf(today()), 1))}`;
export const storyText = () => (hasStory(lastMonth()) ? `${nameOf(lastMonth())}’s is ready to watch` : comes());

// A name in the middle of a sentence. "EMI" stays as it is.
const inText = (name) => (/^.\p{Lu}/u.test(name) ? name : name[0].toLowerCase() + name.slice(1));

// "A third of it went on eating out"
function shareText(part, all) {
  const share = part / all;
  const near = [[0.25, 'A quarter'], [1 / 3, 'A third'], [0.5, 'Half'], [2 / 3, 'Two thirds'], [0.75, 'Three quarters']].find(([n]) => Math.abs(share - n) < 0.02);
  return near ? near[1] : `${Math.round(share * 100)}%`;
}

export function storyFacts(month) {
  const entries = entriesIn(month).filter((e) => e.kind === 'expense');
  const spent = sum(entries, 'expense');
  const groups = groupTotals(entries, 'category');
  const [day] = groupTotals(entries, 'date');
  const before = shiftMonth(month, -1);
  const then = spentIn(before);
  const old = new Map(groupTotals(entriesIn(before), 'category').map((g) => [g.id, g.amount]));
  const now = new Map(groups.map((g) => [g.id, g.amount]));
  const [swing] = [...new Set([...old.keys(), ...now.keys()])]
    .map((id) => ({ id, by: (now.get(id) || 0) - (old.get(id) || 0) }))
    .filter((x) => (spent > then ? x.by > 0 : x.by < 0))
    .sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  const goals = state.goals.map((goal) => ({
    name: goal.name,
    put: goal.moves.filter((m) => monthOf(m.date) === month).reduce((n, m) => n + m.amount, 0),
    share: Math.min(100, Math.max(0, Math.floor((goalProgress(goal).saved / goal.target) * 100))),
  })).filter((g) => g.put > 0).sort((a, b) => b.put - a.put);
  return {
    month, spent, groups, before, then, swing, goals,
    kept: state.budget ? spent <= state.budget : null,
    day: day.id, dayTotal: day.amount, dayEntries: entries.filter((e) => e.date === day.id).sort((a, b) => b.amount - a.amount).slice(0, 3),
    quiet: quietDays(`${month}-01`, lastDay(month)).total,
    run: bestIn(month),
  };
}

// What the last card and the picture say. No amounts.
export const lines = (f) => [
  f.kept !== null && ['Budget', f.kept ? 'Kept' : 'Went over'],
  ['Biggest category', category(f.groups[0].id).name],
  f.run > 1 && ['Best streak', daysText(f.run)],
  ['Days without spending', String(f.quiet)],
  f.goals[0] && [f.goals[0].name, `${f.goals[0].share}% saved`],
].filter(Boolean);

const line = ([name, value]) => `<li class="sum-line"><span>${esc(name)}</span><b>${esc(value)}</b></li>`;

// Each card: its animal, title, and what is under it.
export function cards(f) {
  const name = nameOf(f.month);
  const less = state.budget ? state.budget - f.spent : 0;
  const top = f.groups.slice(0, f.groups.length > 5 ? 4 : 5).map((g) => ({ name: category(g.id).name, amount: g.amount }));
  const others = f.groups.slice(top.length).reduce((n, g) => n + g.amount, 0);
  if (others) top.push({ name: 'Everything else', amount: others });
  const most = Math.max(...top.map((g) => g.amount));
  const gap = f.spent - f.then;
  const high = Math.max(f.spent, f.then);
  return [
    { pose: f.kept === false ? 'worried' : 'hug', big: true,
      title: f.kept === null ? `This was your ${name}` : f.kept ? `You finished ${name} within budget` : `${name} went over budget`,
      body: `<p class="hero-label">Spent in ${name}</p><p class="story-sum">${money(f.spent)}</p>
        ${f.kept === null ? '' : `<p>${less ? `${money(Math.abs(less))} ${less > 0 ? 'less' : 'more'} than your budget.` : 'Exactly your budget.'}</p>`}` },
    { pose: 'chart', title: `${shareText(f.groups[0].amount, f.spent)} of it went on ${esc(inText(category(f.groups[0].id).name))}`,
      body: `<ul class="story-bars">${top.map((g, i) => `<li style="--n:${i}"><p><span>${esc(g.name)}</span><b>${money(g.amount)}</b></p><i style="width:${(g.amount / most) * 100}%"></i></li>`).join('')}</ul>` },
    { pose: 'fetch', title: `${dayLabel(f.day, { long: true }).replace(/ \d{4}$/, '').replace(',', '')} was your biggest day`,
      body: `<p class="hero-label">Spent that day</p><p class="story-sum">${money(f.dayTotal)}</p><ul>${f.dayEntries.map((e) => line([e.note || category(e.category).name, money(e.amount)])).join('')}</ul>` },
    f.then > 0 && { pose: gap > 0 ? 'list' : 'rich', title: gap ? `${money(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than ${nameOf(f.before)}` : `The same as ${nameOf(f.before)}`,
      body: `<div class="story-two">${[[f.before, f.then], [f.month, f.spent]].map(([m, n]) => `<div><b>${money(n)}</b><i style="height:${(n / high) * 100}%"></i><span>${monthShort(m)}</span></div>`).join('')}</div>
        ${f.swing ? `<p>${esc(category(f.swing.id).name)} changed the most: ${money(Math.abs(f.swing.by))} ${f.swing.by > 0 ? 'more' : 'less'}.</p>` : ''}` },
    { pose: 'save', title: f.goals.length ? `You put ${money(f.goals.reduce((n, g) => n + g.put, 0))} toward your goals` : f.quiet ? `${daysText(f.quiet)} without spending` : 'You spent a little every day',
      body: `<ul>${[...f.goals.slice(0, 3).map((g) => [g.name, `${g.share}% saved`]), f.goals.length && ['Days without spending', String(f.quiet)], f.run > 1 && ['Best streak', daysText(f.run)]].filter(Boolean).map(line).join('')}</ul>` },
    { pose: 'rich', title: `My ${name}`, last: true,
      body: `<ul>${lines(f).map(line).join('')}</ul><p class="story-note">The picture has no amounts in it.</p>` },
  ].filter(Boolean);
}

// On Home, until it has been opened.
export function storyCard() {
  const month = lastMonth();
  if (state.story >= month || !hasStory(month)) return '';
  const count = 5 + (spentIn(shiftMonth(month, -1)) > 0 ? 1 : 0);
  return `<section class="bare"><button type="button" class="story-card" data-do="story" data-id="${month}" aria-haspopup="dialog">
    <span><b>${nameOf(month)}’s story is ready</b><small>${count} cards, about a minute</small><span class="see">Watch it</span></span>${sticker('chart')}</button></section>`;
}

// Before there is a month to tell about.
function openWaiting() {
  const have = countIn(monthOf(today()));
  openSheet(`
    <div class="forecast-top"><div><p>Monthly story</p><h2 tabindex="-1" autofocus>${comes()}</h2></div>${sticker('chart')}</div>
    <ul class="forecast-sum">${line([`Things you spent on in ${nameOf(monthOf(today()))}`, have < LEAST ? `${have} of ${LEAST}` : String(have)])}</ul>
    <p>Each month ends with a few cards: where your money went, your biggest day, and a last one to share that has no amounts on it.</p>
    <p class="hint">${have < LEAST ? `It needs at least ${LEAST}, so there is something to tell.` : 'There is enough for a story already.'} Home tells you when it is ready.</p>
    <button type="button" class="button wide" data-close>Close</button>`, { label: 'Monthly story', className: 'forecast' });
}

// `share` hands a picture to the phone's share menu.
export function openStory(month, share) {
  if (!hasStory(month)) {
    openWaiting();
    return;
  }
  const facts = storyFacts(month);
  const all = cards(facts);
  let at = 0;
  const dialog = openSheet(`
    <img class="story-place" src="art/place-${state.theme}.webp" alt="">
    <div class="tour-top"><button type="button" class="icon-button" data-by="-1" aria-label="Back">${icon('left')}</button>
      <span class="tour-steps" role="img">${'<i></i>'.repeat(all.length)}</span><button type="button" class="tour-skip" data-close>Close</button></div>
    <div class="story-page" aria-live="polite"></div>
    <div class="tour-foot"></div>`, { label: `The story of ${monthName(month)}`, className: 'tour story' });
  dialog.tabIndex = -1;
  const find = (part) => dialog.querySelector(part);
  // Ready before it is asked for: phones open the share menu only right after a tap.
  const pose = new Image();
  pose.src = stickerFile('rich');

  const show = (way) => {
    const { pose: name, title, body, big, last } = all[at];
    dialog.style.setProperty('--way', way);
    find('.story-page').innerHTML = `<h2>${title}</h2>${sticker(name, state.theme, `sticker ${big ? 'big' : ''}`)}<div class="story-body">${body}</div>`;
    find('.story-page').scrollTop = 0;
    find('.tour-steps').setAttribute('aria-label', `Card ${at + 1} of ${all.length}`);
    [...find('.tour-steps').children].forEach((bar, i) => bar.classList.toggle('done', i <= at));
    find('.tour-top [data-by]').style.visibility = at ? '' : 'hidden';
    find('.tour-foot').innerHTML = last ? '<button type="button" class="button" data-share>Share as a picture</button>' : '<button type="button" class="button" data-by="1">Next</button>';
  };
  const move = (by, keys = false) => {
    if (!dialog.open || !all[at + by]) return;
    at += by;
    show(by);
    (keys ? find('.tour-foot .button') : dialog).focus({ preventScroll: true });
  };
  dialog.addEventListener('click', ({ target, detail, pointerType }) => {
    const button = target.closest('button');
    if (button?.dataset.by) move(Number(button.dataset.by), !detail && !pointerType);
    if (!button || !('share' in button.dataset)) return;
    const canvas = document.createElement('canvas');
    drawStory(canvas, facts, pose.complete && pose.naturalWidth ? pose : null);
    canvas.toBlob((blob) => share(blob, `my-${month}.png`, 'image/png'), 'image/png');
  });
  dialog.addEventListener('keydown', (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    move(by, true);
  });
  sweep(dialog, move);
  show(1);
  dialog.focus({ preventScroll: true });
  if (!(state.story >= month) && commit((s) => { s.story = month; })) changed();
}

export function drawStory(canvas, facts, pose) {
  const FONT = getComputedStyle(document.body).fontFamily;
  const [W, H, M] = [1080, 1350, 90];
  Object.assign(canvas, { width: W, height: H });
  const c = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const [band, ink, soft, mark] = ['--band', '--on-band', '--on-band-soft', '--mark'].map((name) => css.getPropertyValue(name).trim());
  const write = (text, x, y, { size, weight = 400, color = ink, align = 'left', max = W - 2 * M }) => {
    let fit = size;
    do c.font = `${weight} ${fit}px ${FONT}`; while (c.measureText(text).width > max && (fit -= 2) > 24);
    Object.assign(c, { fillStyle: color, textAlign: align });
    c.fillText(text, x, y, max);
  };
  c.fillStyle = band;
  c.fillRect(0, 0, W, H);
  write(`My ${monthName(facts.month)}`, W / 2, 160, { size: 84, weight: 750, align: 'center' });
  if (pose) {
    const scale = Math.min(520 / pose.naturalWidth, 430 / pose.naturalHeight);
    const [wide, tall] = [pose.naturalWidth * scale, pose.naturalHeight * scale];
    c.drawImage(pose, (W - wide) / 2, 215 + (430 - tall) / 2, wide, tall);
  }
  lines(facts).forEach(([name, value], i) => {
    const y = 765 + i * 100;
    if (i) { c.globalAlpha = 0.25; c.fillStyle = ink; c.fillRect(M, y - 64, W - 2 * M, 2); c.globalAlpha = 1; }
    write(name, M, y, { size: 42, color: soft, max: 520 });
    write(value, W - M, y, { size: 44, weight: 700, align: 'right', max: 360 });
  });
  write('Kudukka', W / 2, H - 56, { size: 34, weight: 700, color: mark, align: 'center' });
}
