// The streak: days in a row on which something was written down. An entry counts for the day it was
// made, not the day it is for, so filling in old dates can't make a streak. One missed day a week is free.

import { state } from './store.js';
import { today, isoDate, shiftDay, weekday, monthOf } from './format.js';
import { openSheet, save, toast } from './ui.js';
import { sticker } from './mascots.js';

export const MARKS = [3, 7, 30, 100, 365];
const START = Date.UTC(2020, 0, 1); // before the app, so not a real time

const daysText = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const inRow = (n) => `${daysText(n)}${n > 1 ? ' in a row' : ''}`;

// The day an entry was written down. Ones that added themselves don't count.
const madeOn = (e) => (e.created > START && !e.id.startsWith('r-') ? isoDate(new Date(e.created)) : null);

// Deleting an old entry must not break a streak, so its day is kept.
export function keepDay(s, entry) {
  const day = madeOn(entry);
  if (day && day < today() && !s.days.includes(day)) s.days.push(day);
}

// Walks through every day up to today. `count` is the run now, `best` the longest ever, and `runs`
// says for each day how long the run was, 'free' if the free day covered it, or 0.
export function streak() {
  const now = today();
  const logged = new Set([...state.days, ...state.entries.map(madeOn)].filter((d) => d && d <= now));
  const runs = new Map();
  let [count, best, free] = [0, 0, true];
  const first = [...logged].reduce((a, b) => (b < a ? b : a), now);
  for (let day = first; day <= now; day = shiftDay(day, 1)) {
    if (!weekday(day)) free = true; // a new one every Monday
    if (logged.has(day)) {
      count += 1;
      best = Math.max(best, count);
      runs.set(day, count);
    } else if (day === now) break; // there is still time
    else if (count && free) {
      free = false;
      runs.set(day, 'free');
    } else {
      count = 0;
      runs.set(day, 0);
    }
  }
  return { count, best, runs, free, done: logged.has(now) };
}

export const bestIn = (month) => Math.max(0, ...[...streak().runs].filter(([day, run]) => monthOf(day) === month && run > 0).map(([, run]) => run));

const FLAME = `<svg class="flame" viewBox="0 0 24 24" aria-hidden="true"><path fill="#f58a1f" d="M12.500 1.500c.8 4 6.500 6.300 6.500 12.500a7 7 0 0 1-14 0c0-3 1.500-5 3-6.500.3 1.700 1 2.600 2 3 .3-3.500.7-6.300 2.500-9z"/><path fill="#ffd36b" d="M12 12c.6 2 3 2.700 3 5a3 3 0 0 1-6 0c0-2 2-2.800 3-5z"/></svg>`;

// Keeps the streak on a day with nothing to write down.
export function nothingSpent() {
  const day = today();
  if (!save((s) => { if (!s.days.includes(day)) s.days.push(day); })) return;
  const { count } = streak();
  toast(count > 1 ? inRow(count) : 'Your streak has started', { label: 'Undo', run: () => save((s) => { s.days = s.days.filter((d) => d !== day); }) });
}
const nothingText = () => (state.entries.some((e) => e.kind === 'expense' && e.date === today()) ? 'Nothing else spent today' : 'Nothing spent today'); // after a bill that added itself
export const streakText = ({ count, done }) => (count ? `${inRow(count)}${done ? '' : ', today still to add'}` : 'Start one today');

// ---- on Home ----

export function flame({ count, done }) {
  if (!count) return '';
  return `<button type="button" class="streak-pill ${done ? '' : 'waiting-today'}" data-do="streak" aria-haspopup="dialog" aria-label="Streak: ${inRow(count)}">${FLAME}<b>${count}</b></button>`;
}

// Until something is written down today.
export function streakCard({ count, best, runs, done }) {
  if (done || !state.entries.length) return '';
  const covered = runs.get(shiftDay(today(), -1)) === 'free';
  return `<section class="streak-card">
    <div class="section-head"><h2>${count ? inRow(count) : 'Start a streak'}</h2>${best > count ? `<span>Best ${best}</span>` : ''}</div>
    <p class="hint">${covered ? 'Your free day covered yesterday. ' : ''}${count ? `Add today’s entry to make it ${count + 1}.` : 'Write something down each day, even if it is that nothing was spent.'}</p>
    <button type="button" class="button quiet wide" data-do="nothing-spent">${nothingText()}</button>
  </section>`;
}

// ---- the sheet ----

export function openStreak() {
  const { count, best, runs, free, done } = streak();
  const now = today();
  const monday = shiftDay(now, -weekday(now));
  const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((name, i) => {
    const day = shiftDay(monday, i);
    const run = runs.get(day);
    const [look, says] = run > 0 ? ['yes', 'written down'] : run === 'free' ? ['free', 'free day'] : day === now ? ['now', 'today, nothing yet'] : ['', day < now ? 'missed' : 'to come'];
    return `<li><span aria-hidden="true">${name[0]}</span><i class="${look}" role="img" aria-label="${name}: ${says}">${run > 0 ? FLAME : run === 'free' ? 'free' : ''}</i></li>`;
  }).join('');
  const covered = [...Array(7).keys()].map((i) => shiftDay(monday, i)).find((day) => runs.get(day) === 'free');
  const about = covered ? `You missed ${covered === shiftDay(now, -1) ? 'yesterday' : new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(new Date(`${covered}T12:00`))}, so your free day covered it. You get a new one on Monday.`
    : free ? 'You can miss one day a week without losing your streak.' : 'You get a new free day on Monday.';
  const next = MARKS.find((n) => n > count) || MARKS.at(-1);
  const shown = MARKS.indexOf(next) > 3 ? MARKS.slice(1) : MARKS.slice(0, 4);
  const dialog = openSheet(`
    <div class="streak-top">${sticker(done ? 'fetch' : count ? 'hug' : 'sleep')}
      <h2 tabindex="-1" autofocus>${count ? inRow(count) : 'No streak yet'}</h2>
      <p>${done ? 'Today is in. See you tomorrow.' : count ? `Add today’s entry to make it ${count + 1}.` : 'Write something down today to start one.'}</p></div>
    <div class="streak-week"><h3>This week</h3><ul>${week}</ul><p>${about}</p></div>
    <ul class="streak-marks">${shown.map((n) => `<li class="${best >= n ? 'done' : ''}"><b>${n}</b>${best >= n ? 'Done' : `${n - count} to go`}</li>`).join('')}</ul>
    <p class="sum-line"><span>Best streak</span><b>${daysText(best)}</b></p>
    ${done ? '<p class="hint">On a day you spend nothing, tap <b>Nothing spent today</b> here or on Home, and it counts too.</p>'
      : `<button type="button" class="button wide" data-nothing>${nothingText()}</button>`}
    <button type="button" class="button wide ${done ? '' : 'quiet'}" data-close>Close</button>`, { label: 'Your streak', className: 'streak' });
  dialog.querySelector('[data-nothing]')?.addEventListener('click', () => {
    if (!dialog.open) return;
    dialog.close();
    nothingSpent();
  });
}
