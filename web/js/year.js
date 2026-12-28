// The year in review: a few facts, and a picture of them to share.

import { state, category, trip, sum } from './store.js';
import { money, today, dayLabel, monthName, monthShort } from './format.js';
import { quietDays } from './calendar.js';

const top = (map) => [...map].sort((a, b) => b[1].amount - a[1].amount || b[1].count - a[1].count)[0];
const tally = (entries, key) => {
  const map = new Map();
  for (const e of entries) {
    const id = key(e);
    if (!id) continue;
    const t = map.get(id) || { count: 0, amount: 0, name: e.note };
    map.set(id, { ...t, count: t.count + 1, amount: t.amount + e.amount });
  }
  return map;
};
const byCount = (map) => [...map].sort((a, b) => b[1].count - a[1].count || b[1].amount - a[1].amount)[0];

export function yearFacts(year) {
  const all = state.entries.filter((e) => e.date.startsWith(year) && e.date <= today());
  const spending = all.filter((e) => e.kind === 'expense');
  if (!spending.length) return null;
  const months = [...Array(12).keys()].map((i) => {
    const m = `${year}-${String(i + 1).padStart(2, '0')}`;
    return { m, spent: sum(spending.filter((e) => e.date.startsWith(m)), 'expense') };
  });
  const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
  const [day, dayTotal] = top(tally(spending, (e) => e.date));
  const [visited, visits] = byCount(tally(spending, (e) => e.category));
  const [costly, cost] = top(tally(spending, (e) => e.category));
  const usual = byCount(tally(spending, (e) => e.note.toLowerCase()));
  const away = top(tally(spending, (e) => e.trip));
  const heavy = months.reduce((a, b) => (b.spent > a.spent ? b : a));
  const quiet = quietDays(`${year}-01-01`, `${year}-12-31`);
  const total = sum(spending, 'expense');

  // `amount` is left out of the picture unless the person asks for it.
  const facts = [
    { label: 'Most visited', value: category(visited).name, detail: times(visits.count), amount: money(visits.amount) },
    usual && usual[1].count > 2 && { label: 'Your usual', value: usual[1].name, detail: times(usual[1].count), amount: money(usual[1].amount) },
    costly !== visited && { label: 'Biggest share', value: category(costly).name, detail: `${Math.round((cost.amount / total) * 100)}% of spending`, amount: money(cost.amount) },
    { label: 'Biggest day', value: dayLabel(day, { long: true }).replace(/ \d{4}$/, '').replace(',', ''), detail: '', amount: money(dayTotal.amount) },
    months.filter((x) => x.spent).length > 1 && { label: 'Busiest month', value: monthName(heavy.m).split(' ')[0], detail: '', amount: money(heavy.spent) },
    away && { label: 'Biggest trip', value: trip(away[0]).name, detail: '', amount: money(away[1].amount) },
    quiet.total > 0 && { label: 'Days without spending', value: String(quiet.total), detail: quiet.longest > 1 ? `longest run ${quiet.longest} days` : '', amount: '' },
  ].filter(Boolean);
  return { year, total, received: sum(all, 'income'), count: all.length, months, facts };
}

export function drawYear(canvas, { year, total, count, months, facts }, withAmounts, sticker) {
  const FONT = getComputedStyle(document.body).fontFamily;
  const [W, H, M] = [1080, 1350, 90];
  Object.assign(canvas, { width: W, height: H });
  const c = canvas.getContext('2d');
  const write = (text, x, y, { size, weight = 400, color = '#fff', align = 'left', max = W - 2 * M }) => {
    let fit = size;
    do c.font = `${weight} ${fit}px ${FONT}`; while (c.measureText(text).width > max && (fit -= 2) > 24);
    Object.assign(c, { fillStyle: color, textAlign: align });
    c.fillText(text, x, y, max);
  };
  // The picture wears the theme in use.
  const css = getComputedStyle(document.documentElement);
  const [band, soft, mark] = ['--band', '--on-band-soft', '--mark'].map((name) => css.getPropertyValue(name).trim());
  const beside = sticker ? W - 2 * M - 270 : W - 2 * M;
  c.fillStyle = band;
  c.fillRect(0, 0, W, H);
  write(`My ${year} in spending`, M, 160, { size: 68, weight: 700, max: beside });
  if (sticker) {
    const scale = Math.min(262 / sticker.naturalWidth, 240 / sticker.naturalHeight);
    const [wide, tall] = [sticker.naturalWidth * scale, sticker.naturalHeight * scale];
    c.drawImage(sticker, W - M + 10 - wide, 44, wide, tall);
  }
  write(withAmounts ? `${money(total)} spent, ${count} entries` : `${count} entries`, M, 222, { size: 36, color: soft, max: beside });

  const shown = facts.slice(0, 6);
  const step = 128;
  shown.forEach((f, i) => {
    const y = 330 + i * step;
    write(f.label, M, y, { size: 32, color: soft });
    const side = [f.detail, withAmounts ? f.amount : ''].filter(Boolean).join(', ');
    c.font = `400 34px ${FONT}`;
    const room = side ? Math.min(c.measureText(side).width, 420) + 40 : 0;
    write(f.value, M, y + 54, { size: 50, weight: 650, max: W - 2 * M - room });
    if (side) write(side, W - M, y + 52, { size: 34, align: 'right', color: mark, max: 420 });
  });

  // Twelve months at the foot, tallest in yellow. Heights only, so no amounts show.
  const most = Math.max(...months.map((x) => x.spent));
  const slot = (W - 2 * M) / 12;
  months.forEach(({ m, spent }, i) => {
    const height = Math.max(4, (spent / most) * 130);
    c.fillStyle = spent === most ? mark : soft;
    c.globalAlpha = spent === most ? 1 : 0.45;
    c.beginPath();
    c.roundRect(M + i * slot + (slot - 40) / 2, H - 120 - height, 40, height, [6, 6, 0, 0]);
    c.fill();
    c.globalAlpha = 1;
    write(monthShort(m)[0], M + i * slot + slot / 2, H - 76, { size: 28, align: 'center', color: soft });
  });
}
