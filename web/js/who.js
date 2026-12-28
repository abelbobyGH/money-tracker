// Understands who had what: "Rahul had half cheese burger and half mango shake, Thomas had 2 pizza".
// It works by rules, on the phone. What it can't place it reports, and never guesses silently.

const set = (words) => new Set(words.split(' '));
const VERBS = set('had has have having ate eaten eat eats drank drink drinks took take takes taken got get gets ordered order orders shared share shares sharing split splits splitting divided enjoyed finished tried bought wants wanted');
const SHARING = set('shared share shares sharing split splits splitting divided');
const BE = set('is was are were been be');
const ME = set('i me myself mine');
const US = set('we us');
const ALL = set('everyone everybody all');
const AGAIN = set('he she they him her them');
const SELF = set('himself herself themselves themself');
const FETCH = set('ordered order orders got bought took brought');
const EVENLY = set('equally evenly equal fairly');
const NOBODY = set('nobody none noone');
const SMALL_TALK = set('just only also both together each then actually probably really already apiece too');
const EMPTY = set('the his her their my our your some that this those these to of a an just only also too as well full whole entire x no nos himself herself themselves in it for by so ok okay please rs rupees apiece each both together equally evenly equal fairly friend friends then was were is are been shared split had has have');
const FILLER = set('like basically think guess believe maybe perhaps about around approximately some on went anything while whereas because since um uh yeah actually');
const NOT = set('didnt dont doesnt wasnt hasnt havent not never');
const PAY = set('paid pay pays paying');
const BUT = set('except but besides without');
const OUTSIDE = set('tax taxes gst cgst sgst vat charge charges service tip tips bill total discount nothing');
const NUMBERS = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};
const PARTS = { half: 1 / 2, halves: 1 / 2, third: 1 / 3, thirds: 1 / 3, quarter: 1 / 4, quarters: 1 / 4, fourth: 1 / 4, fourths: 1 / 4, fifth: 1 / 5, fifths: 1 / 5 };
const GLYPHS = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5 };
const SLICES = set('slice slices bite bites scoop scoops');
const PIECES = set('piece pieces pc pcs portion portions serving servings');
const VESSELS = set('plate plates glass glasses cup cups bowl bowls bottle bottles mug mugs can cans pint pints order orders set sets');
const SAME_AS = [['coke', 'cola', 'coca'], ['chai', 'tea'], ['fries', 'chips'], ['coffee', 'kaapi'], ['curd', 'yogurt', 'yoghurt'], ['aubergine', 'brinjal'], ['soda', 'soft']];

// ---- comparing words ----

// Edits needed to turn one word into the other, counting a swap of neighbours as one.
function edits(a, b) {
  const d = [...Array(a.length + 1)].map((_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
const alike = (a, b) => 1 - edits(a, b) / Math.max(a.length, b.length);

const plain = (w) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '');
export const single = (w) => (w.length < 4 || /(ss|us|is)$/.test(w) ? w : w.replace(/ies$/, 'y').replace(/(s|x|z|ch|sh|o)es$/, '$1').replace(/s$/, ''));
// One spelling for words written many ways: porotta, parotta; dosa, dhosa; idly, idli.
const sound = (w) => w.replace(/(.)\1+/g, '$1').replace(/ph/g, 'f').replace(/([bdgjktp])h/g, '$1').replace(/ck|c(?!h)/g, 'k').replace(/w/g, 'v').replace(/z/g, 's').replace(/y$/, 'i').replace(/ee/g, 'i').replace(/oo/g, 'u');

function wordScore(said, printed) {
  const [a, b] = [single(said), single(printed)];
  if (a === b) return 1;
  if (SAME_AS.some((s) => s.map(single).includes(a) && s.map(single).includes(b))) return 0.95;
  if (/\d/.test(a + b)) return 0;
  if (sound(a) === sound(b) && a.length > 2) return 0.95;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  if (short.length >= 3 && long.startsWith(short)) return 0.9;
  if (short.length >= 4 && long.includes(short)) return 0.85;
  const close = Math.max(alike(a, b), alike(sound(a), sound(b)) - 0.04);
  // In short words one letter makes another word: "like" is not "lime".
  const bones = (w) => sound(w).replace(/[aeiou]/g, '');
  if (short.length >= 4 && close >= 0.7 && (short.length > 4 || bones(a) === bones(b))) return close;
  // Bills shorten names by dropping vowels: CHS BRGR.
  if (b.length >= 2 && b.length <= 5 && b[0] === a[0] && !/[aeiou]/.test(b.slice(1))) {
    let i = 0;
    for (const ch of a) if (ch === b[i]) i++;
    if (i === b.length) return 0.8;
  }
  return 0;
}

const wordsIn = (text) => plain(text).match(/\p{L}[\p{L}\p{M}]*|\d+/gu) || [];

// How well words that were said fit an item's name, from 0 to 1.
function fit(said, printed) {
  if (!said.length || !printed.length) return 0;
  const cover = (from, to, flip) => {
    let got = 0;
    let all = 0;
    for (const w of from) {
      got += w.length * Math.max(...to.map((x) => (flip ? wordScore(x, w) : wordScore(w, x))));
      all += w.length;
    }
    return got / all;
  };
  const score = 0.82 * cover(said, printed, false) + 0.18 * cover(printed, said, true);
  const [a, b] = [said.map(single).join(''), printed.map(single).join('')];
  const joined = a.length > 4 ? alike(a, b) : 0; // "cheeseburger"
  return Math.max(score, joined >= 0.8 ? joined : 0);
}
const GOOD = 0.6;

// The items a phrase may mean, best first. More than one means it isn't clear which.
function match(words, items) {
  const scored = items.map((item) => ({ item, score: fit(words, item.words) })).filter((x) => x.score >= GOOD).sort((a, b) => b.score - a.score);
  return scored.filter((x) => scored[0].score - x.score < 0.035).map((x) => x.item);
}

// ---- sentences ----

// Whether words typed as a name are really a sentence: "I had the burger".
export const isOrder = (text) => {
  const said = wordsIn(text);
  return said.length > 2 && said.slice(1).some((w) => VERBS.has(w));
};

const TOKEN = /\d+\/\d+|\d+(?:\.\d+)?%?|\p{L}[\p{L}\p{M}]*(?:['’]\p{L}+)?|[½⅓⅔¼¾⅕]|[,.;:\n&+–-]/gu;

function tokens(text) {
  return [...text.matchAll(TOKEN)].map((m) => {
    const raw = m[0].replace(/['’](ve|d|s|m|re|ll)$/i, ''); // Rahul's, I've
    const low = plain(raw);
    return { raw, low, own: raw !== m[0] && /s$/i.test(m[0]), at: m.index, end: m.index + m[0].length, word: /^\p{L}/u.test(raw), mark: /^[,.;:\n&+–-]$/.test(raw) };
  });
}

// Reads a quantity starting at `i`: how much, and where the words after it begin.
function quantityAt(list, i) {
  const low = (k) => list[k]?.low;
  const asNumber = (k) => {
    if (!list[k]) return null;
    if (/^\d+(\.\d+)?$/.test(low(k))) return Number(low(k));
    return Object.hasOwn(NUMBERS, low(k)) ? NUMBERS[low(k)] : null;
  };
  const partAt = (k) => (/^\d+\/\d+$/.test(low(k) || '') && !low(k).endsWith('/0') ? low(k).split('/').reduce((a, b) => a / b)
    : Object.hasOwn(GLYPHS, low(k) || '') ? GLYPHS[low(k)] : null);
  const skipOf = (k) => {
    let n = k;
    while (['of', 'the', 'a', 'an', 'x'].includes(low(n))) n++;
    return n;
  };
  if (/%$/.test(low(i) || '')) return { of: parseFloat(low(i)) / 100, next: skipOf(i + 1) };
  if (/^\d/.test(low(i) || '') && ['percent', 'percentage'].includes(low(i + 1))) return { of: Number(low(i)) / 100, next: skipOf(i + 2) };
  if (low(i) === 'the' && ['rest', 'remaining', 'remainder', 'other', 'others', 'balance'].includes(low(i + 1))) return quantityAt(list, i + 1);
  if (['rest', 'remaining', 'remainder', 'balance'].includes(low(i))) return { rest: true, next: skipOf(i + 1) };
  if (['other', 'others'].includes(low(i))) return { rest: true, other: true, next: skipOf(['half', 'one', 'part'].includes(low(i + 1)) ? i + 2 : i + 1) };
  if (low(i) === 'another') return { units: Object.hasOwn(PARTS, low(i + 1) || '') ? PARTS[low(i + 1)] : 1, next: skipOf(Object.hasOwn(PARTS, low(i + 1) || '') ? i + 2 : i + 1) };
  if (low(i) === 'all' && list[i + 1]?.word) return { all: true, next: skipOf(i + 1) };
  if (low(i) === 'both' && list[i + 1]?.word && low(i + 1) !== 'of') return { all: true, next: skipOf(i + 1) };
  if (low(i) === 'x' && asNumber(i + 1)) return { units: asNumber(i + 1), next: i + 2 };
  if (['couple', 'pair'].includes(low(i))) return { units: 2, next: skipOf(i + 1) };
  if (['a', 'the'].includes(low(i)) && ['couple', 'pair'].includes(low(i + 1))) return { units: 2, next: skipOf(i + 2) };
  if (partAt(i) !== null) return { units: partAt(i), part: true, next: skipOf(i + 1) };
  if (['half', 'halves'].includes(low(i))) return { units: 0.5, part: true, next: skipOf(i + 1) };
  if (low(i) === 'the' && low(i + 1) === 'half') return { units: 0.5, part: true, next: skipOf(i + 2) };

  const n = asNumber(i);
  if (n === null) return null;
  let next = i + 1;
  if (Object.hasOwn(PARTS, low(next) || '')) return { units: n * PARTS[low(next)], part: true, next: skipOf(next + 1) }; // two thirds
  if (partAt(next) !== null) return { units: n + partAt(next), next: skipOf(next + 1) }; // 1 1/2
  if (low(next) === 'and' && Number.isInteger(n) && partAt(next + 1) !== null) return { units: n + partAt(next + 1), next: skipOf(next + 2) }; // 1 and 1/2
  if (low(next) === 'and') { // one and a half
    const k = ['a', 'one'].includes(low(next + 1)) ? next + 2 : next + 1;
    if (Object.hasOwn(PARTS, low(k) || '') && low(k + 1) !== 'of' && (k > next + 1 || !['a', 'an'].includes(low(i)))) return { units: n + PARTS[low(k)], next: skipOf(k + 1) };
  }
  if (low(next) === 'x') next++;
  return { units: n, loose: ['a', 'an'].includes(low(i)), next: skipOf(next) };
}

/**
 * Reads `text`. `bill` has the items, and `friends` the names of who was there; the person
 * using the app is "me". `others` are more names to recognise. Gives:
 *   claims   who had how much of an item, for shareBill
 *   people   everyone mentioned, with names that are new
 *   unsure   phrases that fit more than one item, with where they are in the text
 *   unknown  phrases that fit nothing on the bill, with `name` if it may start with a new name
 *   alone    true if the text says "everyone" but names nobody else
 *   payer    who paid, if the text says so
 */
export function readWho(text, bill, friends, others = []) {
  const items = bill.map((item) => ({ id: item.id, qty: item.qty, name: item.name, words: wordsIn(item.name) }));
  const isFood = (words) => words.length > 0 && items.some((x) => fit(words, x.words) >= 0.75);
  const list = tokens(text);
  const inItems = new Set(items.flatMap((x) => x.words));
  const shouting = !/\p{Lu}/u.test(text.replace(/\bI\b/g, '')); // no capitals at all, as some keyboards type
  const known = [...new Set([...friends, ...others])].filter((name) => name !== 'me').map((name) => ({ name, words: wordsIn(name) })).filter((p) => p.words.length);
  for (const p of known) p.short = p.words[0].length > 1 && known.filter((x) => x.words[0] === p.words[0]).length === 1;
  const met = new Map();
  const meet = (who) => { met.set(who, true); return who; };

  // ---- people ----

  function friendAt(i) {
    let best = null;
    for (const p of known) {
      const whole = p.words.every((w, k) => list[i + k]?.low === w);
      const length = whole ? p.words.length : p.short && list[i]?.low === p.words[0] ? 1 : 0;
      if (length && (!best || length > best.length)) best = { who: p.name, length };
    }
    return best;
  }
  const isVerb = (i) => VERBS.has(list[i]?.low) && list[i].word;
  const skipTalk = (i) => {
    let n = i;
    while (list[n] && (SMALL_TALK.has(list[n].low) || (list[n].low === 'of' && (US.has(list[n + 1]?.low) || list[n + 1]?.low === 'them')) || (n > i && (US.has(list[n].low) || list[n].low === 'them') && list[n - 1].low === 'of'))) n++;
    return n;
  };
  const said = []; // names not among the friends, once accepted
  const nameAt = (i) => { // a new name: "Rahul", or "Rahul Nair" with capitals
    const t = list[i];
    if (!t?.word || t.low.length < 2 || VERBS.has(t.low) || BE.has(t.low) || EMPTY.has(t.low) || OUTSIDE.has(t.low) || SMALL_TALK.has(t.low)
      || FILLER.has(t.low) || NOT.has(t.low) || BUT.has(t.low) || PAY.has(t.low) || ALL.has(t.low) || US.has(t.low) || ME.has(t.low) || AGAIN.has(t.low) || NOBODY.has(t.low)
      || ['did', 'do', 'does', 'will', 'can', 'could', 'would', 'should', 'may', 'might'].includes(t.low)
      || Object.hasOwn(NUMBERS, t.low) || Object.hasOwn(PARTS, t.low) || ['and', 'with', 'between', 'among', 'rest', 'remaining', 'everything', 'same', 'other', 'who', 'plus', 'but', 'except', 'from'].includes(t.low)
      || VESSELS.has(t.low) || SLICES.has(t.low) || PIECES.has(t.low) || isFood([t.low])) return null;
    const capital = /^\p{Lu}/u.test(t.raw) || !/\p{Ll}|\p{Lu}/u.test(t.raw); // scripts without capitals too
    const next = list[i + 1];
    const long = capital && next?.word && /^\p{Lu}/u.test(next.raw) && !VERBS.has(next.low) && !ME.has(next.low) && !isFood([next.low]) && !friendAt(i + 1);
    return { who: long ? `${t.raw} ${next.raw}` : t.raw, length: long ? 2 : 1, capital, fresh: true };
  };

  // A list of people at `i`: "Rahul", "Anu and I", "everyone except Thomas".
  function groupAt(i, { fresh = false } = {}) {
    const who = [];
    let n = i;
    let all = false;
    let names = 0;
    for (;;) {
      n = who.length || all ? n : skipTalk(n);
      const t = list[n];
      if (!t?.word) break;
      if (ALL.has(t.low) || (t.low === 'the' && list[n + 1]?.low === 'whole' && list[n + 2]?.low === 'table')) { all = true; n += t.low === 'the' ? 3 : 1; }
      else if (US.has(t.low)) { all = true; n++; }
      else if (ME.has(t.low)) { who.push('me'); n++; }
      else if (SELF.has(t.low) && last?.who.length) { who.push(...last.who); n++; }
      else {
        const friend = friendAt(n);
        const name = friend || (fresh ? nameAt(n) : null);
        if (!name) break;
        if (name.fresh) names++;
        who.push(name.fresh ? { name: name.who, capital: name.capital } : name.who);
        n += name.length;
      }
      n = skipTalk(n);
      if ((all || who.length > 1) && ALL.has(list[n]?.low)) n = skipTalk(n + 1); // "we all"
      if (all && BUT.has(list[n]?.low)) {
        const out = groupAt(n + 1, { fresh });
        if (out) return { all: true, except: out.who, who: [], next: out.next, names: names + out.names };
      }
      const joins = list[n] && (['and', '&', '+', ','].includes(list[n].low));
      if (!joins) break;
      const after = list[n].low === ',' && list[n + 1]?.low === 'and' ? n + 2 : n + 1;
      const more = list[after];
      if (!more?.word || !(ME.has(more.low) || SELF.has(more.low) || friendAt(after) || (fresh && nameAt(after)))) break;
      n = after;
    }
    return who.length || all ? { who, all, except: [], next: n, names } : null;
  }

  // Who the sentence is about, if a new subject starts at `i`.
  function subjectAt(i, last) {
    if (!list[i]?.word) return null;
    if (AGAIN.has(list[i].low) && last) {
      const n = skipTalk(i + 1);
      if (!isVerb(n)) return null;
      // "They shared the fries" means everyone named so far.
      const they = ['they', 'them'].includes(list[i].low) && SHARING.has(list[n].low) && !last.all && last.who.length < 2 && met.size > 1;
      return { ...(they ? { who: [...met.keys()], all: false, except: [] } : last), next: n + 1, verb: list[n].low, at: i };
    }
    if (NOBODY.has(list[i].low) && isVerb(i + 1)) return { who: [], all: false, except: [], negative: true, next: i + 2, verb: 'had', at: i };
    const before = list[i - 1];
    const starts = !before || before.mark || before.low === 'and' || before.low === 'then' || before.low === 'while';
    const joined = ['by', 'with', 'between', 'among', 'amongst', 'for', 'as', 'from', 'to'].includes(before?.low);
    if (joined) return null;
    for (const fresh of [false, true]) {
      const group = groupAt(i, { fresh });
      if (!group) continue;
      const n = group.next;
      const clash = !group.all && group.who.length === 1 && inItems.has(list[i].low) && !isVerb(n);
      if (clash) continue;
      const each = list.slice(i, n).some((t) => t.low === 'each');
      const tooEnds = list[n - 1].low === 'too' && (!list[n] || list[n].mark || list[n].low === 'and');
      const named = group.who.every((w) => !w.name || w.capital || shouting);
      const not = NOT.has(list[n]?.low) ? n + 1 : ['did', 'do', 'does', 'was', 'has'].includes(list[n]?.low) && NOT.has(list[n + 1]?.low) ? n + 2 : 0;
      if (not && named) return { ...group, each, verb: 'had', negative: true, next: isVerb(not) ? not + 1 : not, at: i };
      if (tooEnds && starts && named && clauses.length + (open ? 1 : 0)) return { ...group, each, verb: 'had', same: true, next: n, at: i }; // "Joel too"
      if (list[n]?.low === 'went') { // "went halves on the burger"
        const on = list.findIndex((t, k) => k > n && t.low === 'on');
        if (on > 0 && on - n < 6 && named) return { ...group, each, verb: 'shared', next: on + 1, at: i };
      }
      if (isVerb(n)) {
        // "salad and thomas had": only capitals, or a name right beside the verb, make a new person.
        const odd = group.who.some((w) => w.name && !w.capital);
        if (odd && !(shouting || starts || group.who.length === 1)) continue;
        if (odd && Object.hasOwn(PARTS, before?.low || '')) continue;
        let next = n + 1;
        if (isVerb(next) || SMALL_TALK.has(list[next]?.low)) next = isVerb(next) ? next + 1 : next;
        const none = list[next]?.low === 'no' && !inItems.has('no'); // "had no fries"
        return { ...group, each, verb: list[n].low, negative: none, next: none ? next + 1 : next, at: i };
      }
      if ([':', '–', '-'].includes(list[n]?.low) && (starts || group.who.every((w) => !w.name))) return { ...group, each, verb: 'had', next: n + 1, at: i };
      const pay = ['is', 'was', 'will', 'has', 'll'].includes(list[n]?.low) ? n + 1 : n;
      if (PAY.has(list[pay]?.low) && named) return { ...group, each, verb: 'paid', next: pay + 1, at: i };
      // "Rahul's burger"
      if (list[n - 1].own && starts && named && list[n] && !list[n].mark && (quantityAt(list, n) || isFood([list[n].low]))) return { ...group, each, verb: 'had', next: n, at: i };
      // "Thomas 2 pizza": a known name straight before food.
      if (!group.names && starts && list[n] && !list[n].mark && !BE.has(list[n].low)
        && (quantityAt(list, n) || isFood([list[n].low]))) return { ...group, each, verb: 'had', next: n, at: i };
    }
    return null;
  }

  const settle = (group) => { // names become people
    const name = (w) => {
      if (!w.name) return meet(w);
      const mine = said.find((x) => x.toLowerCase() === w.name.toLowerCase() || x.toLowerCase().split(' ')[0] === w.name.toLowerCase());
      const tidy = mine || w.name.charAt(0).toUpperCase() + w.name.slice(1);
      if (!mine) said.push(tidy);
      return meet(tidy);
    };
    return { all: group.all, who: group.who.map(name), except: (group.except || []).map(name) };
  };

  // ---- cutting the text into clauses ----

  const clauses = []; // { group, each, shared, from, to }
  let payer = null;
  let last = null;
  let open = null;
  const close = (to) => { if (open) { clauses.push({ ...open, to }); open = null; } };
  const cutBack = (to) => { // where the phrase before "was shared by" starts
    let from = to;
    const floor = open ? open.from : 0;
    while (from > floor && ![',', '.', ';', '\n'].includes(list[from - 1].low)) from--;
    if (open && from === floor) for (let k = to - 1; k > floor; k--) if (['and', '&'].includes(list[k].low)) return k + 1;
    return from;
  };
  let lone = 0; // the start of words that belong to nobody yet
  const everybody = () => ({ all: true, who: [], except: [] });
  const leave = (to) => { // words without a subject before them
    if (open || to <= lone) return;
    // "1 dosa Anu, 2 dosa Joel": the names come last.
    const pieces = [];
    for (let from = lone, k = lone; k <= to; k++) {
      if (k < to && list[k].low !== ',') continue;
      let group = null;
      let start = from + 1;
      while (start < k && !(group = groupAt(start))) start++;
      if (k > from) pieces.push(group?.next === k ? { group, from, to: start } : null);
      from = k + 1;
    }
    if (pieces.length && pieces.every(Boolean)) {
      for (const x of pieces) clauses.push({ group: settle(x.group), each: false, shared: false, from: x.from, to: x.to });
      last = pieces.at(-1).group;
    } else clauses.push({ group: last ? settle(last) : null, each: false, shared: false, from: lone, to });
  };
  for (let i = 0; i < list.length;) {
    const t = list[i];
    const subject = subjectAt(i, last);
    if (subject) {
      const group = settle(subject);
      leave(i);
      close(i);
      if (subject.verb === 'paid') {
        const rest = list.slice(subject.next).map((x) => x.low);
        const nothing = !rest.length || ['.', ',', ';', '\n', 'and', 'the', 'for', 'it', 'bill', 'everything', 'by', 'full', 'all'].includes(rest[0]);
        if (nothing && !group.all) payer = group.who[0];
        i = subject.next;
        while (list[i] && !list[i].mark && list[i].low !== 'and') i++;
        lone = i;
        continue;
      }
      last = { who: group.who, all: group.all, except: group.except };
      open = { group, each: subject.each, shared: SHARING.has(subject.verb), negative: subject.negative, same: subject.same, verb: subject.verb, from: subject.next };
      i = subject.next;
      continue;
    }
    // "Split the rest equally", "the fries were shared"
    const stopAt = (from) => { let k = from; while (list[k] && !['.', ';', '\n', ','].includes(list[k].low)) k++; return k; };
    if (['split', 'share', 'divide'].includes(t.low) && (i === 0 || list[i - 1].mark || list[i - 1].low === 'and')) {
      const rest = list.slice(i + 1, stopAt(i + 1)).map((x) => x.low);
      const together = rest.some((w) => EVENLY.has(w) || ALL.has(w)) && !rest.includes('with');
      if (together || (!open && !rest.includes('with') && (i === 0 || list[i - 1].low !== ','))) {
        leave(i);
        close(i);
        last = everybody();
        open = { group: settle(last), each: false, shared: true, from: i + 1 };
        i++;
        continue;
      }
    }
    if (BE.has(t.low) && SHARING.has(list[i + 1]?.low) && (!list[i + 2] || list[i + 2].mark || EVENLY.has(list[i + 2].low)) && i > (open ? open.from : lone)) {
      const from = Math.max(open ? 0 : lone, cutBack(i));
      if (open && from > open.from) close(from);
      open = null;
      last = everybody();
      clauses.push({ group: settle(last), each: false, shared: true, from, to: i });
      i += 2;
      while (EVENLY.has(list[i]?.low)) i++;
      lone = i;
      continue;
    }
    // "had fries and shared the burger with Thomas": the same person, but only the burger is shared.
    if ((open ? i > open.from : last && i > 0) && isVerb(i) && [',', 'and', '&', 'then', 'also'].includes(list[i - 1].low)) {
      const group = open?.group || settle(last);
      close(i);
      open = { group, each: false, shared: SHARING.has(t.low), from: i + 1 };
      i++;
      continue;
    }
    // "everyone had fries except Thomas", "but not Thomas"
    if (open && (open.group.all || open.group.who.length > 1) && (BUT.has(t.low) || t.low === 'not')) {
      const k = NOT.has(list[i + 1]?.low) || list[i + 1]?.low === 'for' ? i + 2 : i + 1;
      const group = groupAt(k, { fresh: true });
      const stop = list[group?.next];
      if (group && !group.all && (!stop || stop.mark || stop.low === 'and') && !list[k].own && group.who.every((w) => !w.name || w.capital || shouting)) {
        const out = settle(group).who;
        open.group = { ...open.group, who: open.group.who.filter((w) => !out.includes(w)), except: [...open.group.except, ...out] };
        close(i);
        i = group.next;
        lone = i;
        continue;
      }
    }
    if (PAY.has(t.low) && list[i + 1]?.low === 'by') { // "paid by Thomas"
      const group = groupAt(i + 2, { fresh: true });
      if (group && !group.all) {
        close(i);
        [payer] = settle(group).who;
        i = group.next;
        lone = i;
        continue;
      }
    }
    // "fries were shared by everyone", "the pizza was Rahul's", "fries: Rahul, Thomas"
    const link = ['by', 'between', 'among', 'amongst', 'with', 'for'].includes(t.low) || BE.has(t.low) || [':', '–', '-'].includes(t.low);
    if (link) {
      let k = i + 1;
      if (BE.has(t.low)) while (list[k] && (BE.has(list[k].low) || SHARING.has(list[k].low) || ['had', 'eaten', 'taken', 'for', 'by', 'between', 'among', 'only', 'just'].includes(list[k].low))) k++;
      const group = groupAt(k, { fresh: true });
      const stop = list[group?.next];
      const ends = group && (!stop || stop.mark || ['and', 'too', 'then', 'while', 'but'].includes(stop.low)) && !isVerb(group.next);
      const odd = group?.who.some((w) => w.name && !w.capital) && !shouting;
      if (ends && !odd && i > (open ? open.from : lone)) {
        if (t.low === 'with' && open) {
          const more = settle(group);
          Object.assign(open, { shared: true, group: { all: open.group.all || more.all, who: [...open.group.who, ...more.who], except: open.group.except } });
          clauses.push({ ...open, to: i });
          open = null;
        } else {
          const from = Math.max(open ? 0 : lone, cutBack(i));
          if (open && from > open.from) close(from);
          open = null;
          clauses.push({ group: settle(group), each: false, shared: true, from, to: i });
          last = { who: group.who, all: group.all, except: group.except };
        }
        i = group.next;
        lone = i;
        continue;
      }
    }
    if (['.', ';', '\n'].includes(t.low)) {
      leave(i);
      close(i);
      lone = i + 1;
    }
    i++;
  }
  leave(list.length);
  close(list.length);

  // ---- what each clause names ----

  const claims = [];
  const unsure = [];
  const unknown = [];
  const rests = [];
  const names = (w) => ['full', 'whole', 'no', 'so'].includes(w) && inItems.has(w); // "Full Mandi"
  const phrase = (from, to) => list.slice(from, to).filter((t) => t.word || /^\d/.test(t.low)).filter((t) => !(EMPTY.has(t.low) || (FILLER.has(t.low) && !inItems.has(t.low))) || names(t.low));
  const without = []; // { group, item }: who did not have what
  let before = null; // the item named last, for "the other half"

  let lately = []; // what the clause before this one claimed
  for (const { group, each, shared, negative, same, verb, from, to: end } of clauses) {
    let to = end;
    const already = claims.length;
    if (same) { claims.push(...lately.map((c) => ({ ...c, group }))); continue; }
    if (to === from + 1 && ['it', 'them', 'that'].includes(list[from].low) && before && !negative) {
      // "Joel ordered fries but everyone ate it": whoever ordered it did not have it alone.
      for (let k = claims.length - 1; k >= 0; k--) if (claims[k].item === before.item && FETCH.has(claims[k].verb)) claims.splice(k, 1);
      claims.push({ item: before.item, group, shared, weight: 1 });
      lately = claims.slice(-1);
      continue;
    }
    while (to > from && ['and', 'but', 'while', 'whereas', 'then', 'so', '&'].includes(list[to - 1].low)) to--;
    if (negative && from >= to && before) without.push({ group, item: before.item }); // "Thomas didn't"
    const parts = [];
    let part = null;
    const push = () => { if (part && (part.q || part.to > part.from)) parts.push(part); part = null; };
    const begin = (i) => {
      const q = quantityAt(list, i);
      part = q && q.next <= to ? { q, from: q.next, to: q.next, at: i } : { q: null, from: i, to: i, at: i };
      return part.from;
    };
    for (let i = from; i < to;) {
      const t = list[i];
      if (t.mark || ['and', 'plus', 'with', 'also', 'then'].includes(t.low)) { push(); i++; if (part) part.join = t.low; continue; }
      if (!part) {
        const joinedBy = list[i - 1]?.low;
        const next = begin(i);
        part.join = joinedBy;
        i = Math.max(next, part.q ? next : i + 1);
        if (!part.q) part.to = i;
        continue;
      }
      const q = quantityAt(list, i);
      const inName = /^\d+$/.test(t.low) && items.some((x) => x.words.some((w, k) => w === t.low && k > 0 && x.words[k - 1] === list[i - 1].low)); // chicken 65
      if (q && !inName) {
        if (!part.q && !phrase(part.from, part.to).length) { // "his 2 pizzas", "like a soda"
          const { join } = part;
          const next = begin(i);
          part.join = join;
          i = Math.max(next, i + 1);
          if (!part.q) part.to = i;
          continue;
        }
        const tail = q.next >= to || list[q.next].mark || ['and', 'each'].includes(list[q.next].low);
        if (!part.q && tail && phrase(part.from, part.to).length) { part.q = q; part.to = i; i = q.next; push(); continue; } // "pizza 2"
        if (phrase(part.from, part.to).length) { push(); continue; }
      }
      part.to = ++i;
    }
    push();

    // "Fish and chips" is one thing if the bill says so.
    for (let k = 0; k + 1 < parts.length; k++) {
      const [a, b] = [parts[k], parts[k + 1]];
      if (!['and', '&', 'with'].includes(b.join) || b.q) continue;
      const both = [...phrase(a.from, a.to), ...phrase(b.from, b.to)].map((t) => t.low);
      const one = items.find((x) => fit(both, x.words) >= 0.85 && x.words.length > 1);
      const alone = [a, b].every((p) => match(phrase(p.from, p.to).map((t) => t.low), items).some((x) => x !== one));
      if (one && !alone) { parts.splice(k, 2, { ...a, to: b.to }); k--; }
    }

    const eachWord = each || list.slice(from, to).some((t) => t.low === 'each' || t.low === 'apiece');
    for (const { q: amount, from: a, to: b, at } of parts) {
      let q = amount;
      let words = phrase(a, b);
      // "Half Al Faham" may be the name of a dish rather than half of one.
      const first = list.slice(at, a).find((t) => inItems.has(t.low));
      if (q?.part && words.length && first && !words.some((t) => t.low === first.low)) {
        const whole = [first.low, ...words.map((t) => t.low)];
        if (match(whole, items).some((x) => x.words.includes(first.low))) { q = null; words = [first, ...words]; }
      }
      let slices = false;
      let pieces = false;
      if (words.length > 1 || (words.length === 1 && q)) {
        const [w] = words;
        const rest = words.slice(1);
        const fits = (list2) => (list2.length ? Math.max(0, ...items.map((x) => fit(list2.map((t) => t.low), x.words))) : 0);
        if ((SLICES.has(w.low) || PIECES.has(w.low) || VESSELS.has(w.low)) && (fits(rest) >= fits(words) || !rest.length)) {
          slices = SLICES.has(w.low);
          pieces = PIECES.has(w.low);
          words = rest;
        }
      }
      const no = negative || words.some((t) => NOT.has(t.low));
      if (no) words = words.filter((t) => !NOT.has(t.low));
      const low = words.map((t) => t.low);
      if (no && group) {
        const meant = match(low, items);
        for (const item of meant) without.push({ group, item });
        if (words.length && !meant.length) unknown.push({ text: text.slice(words[0].at, words.at(-1).end), who: group.who });
        continue;
      }
      const shown = words.length ? text.slice(words[0].at, words.at(-1).end) : text.slice(list[at].at, list[Math.max(at, b - 1)].end);
      if (words.length && low.every((w) => OUTSIDE.has(w))) continue;
      const strange = () => {
        const left = low.filter((w) => !SMALL_TALK.has(w) && !US.has(w) && !ME.has(w) && w !== 'and');
        if (!left.length) return;
        // "Thomas pizza": perhaps the name of someone new, which is worth asking about.
        const name = nameAt(list.indexOf(words[0]));
        const person = name?.capital && (low.length > name.length ? match(low.slice(name.length), items).length > 0 : !!q) ? name.who : null;
        unknown.push({ text: shown, who: group?.all ? ['everyone'] : group?.who || [], name: person });
      };
      if (!group) { if (words.length) strange(); continue; }

      // "the same as Rahul"
      if (low[0] === 'same') {
        const as = groupAt(list.findIndex((t) => t.at === words[0].at) + (low[1] === 'as' ? 2 : 1) + (list[list.findIndex((t) => t.at === words[0].at) + 1]?.low === 'as' ? 1 : 0), { fresh: true });
        const model = as?.who.length ? settle(as).who[0] : claims.at(-1)?.group.who[0];
        const copies = claims.filter((c) => c.group.who.includes(model) && !(c.group.who.length === 1 && group.who.includes(model)));
        if (copies.length) claims.push(...copies.map((c) => ({ ...c, group, options: c.options })));
        else unknown.push({ text: shown, who: group.who });
        continue;
      }
      const what = low[0] === 'everything' || low[0] === 'all' ? items : null;
      if (what) {
        const but = low.findIndex((w) => ['except', 'but', 'besides'].includes(w));
        const out = but > 0 ? match(low.slice(but + 1), items) : [];
        if (q?.rest || low[1] === 'else') { rests.push(group); continue; }
        for (const item of what) if (!out.includes(item)) claims.push({ item, group, shared: true, options: [{ units: item.qty * (q?.units ?? q?.of ?? 1) }] });
        continue;
      }
      if (!words.length) {
        if (!q) continue;
        // "the rest" is the rest of what was just being divided, or else of the whole bill.
        if (q.rest) {
          if (before && (before.part || q.other)) claims.push({ item: before.item, group, weight: 1 });
          else if (q.other) unknown.push({ text: text.slice(list[at].at, list[Math.max(at, b - 1)].end), who: group.who });
          else rests.push(group);
        } else if (before && !q.loose) claims.push({ item: before.item, group, ...amounts(q, before.item, { slices, pieces, plural: false, shared, eachWord, n: group.who.length }) });
        continue;
      }

      const found = match(low, items);
      if (!found.length) { strange(); before = null; continue; }
      if (found.length > 1) {
        unsure.push({ text: shown, at: words[0].at, end: words.at(-1).end, options: found.map((x) => x.name), who: group.who });
        continue;
      }
      const [item] = found;
      const plural = low.at(-1) !== single(low.at(-1));
      claims.push({ item, group, shared, verb, ...amounts(q, item, { slices, pieces, plural, shared, eachWord }) });
      before = { item, part: !!(q?.part || q?.of) };
    }
    if (claims.length > already) lately = claims.slice(already);
  }

  // ---- working out each claim ----

  function amounts(q, item, { slices, pieces, plural, shared, eachWord }) {
    if (!q || q.rest) return { weight: 1 };
    if (q.all) return { options: [{ units: item.qty }] };
    if (q.of !== undefined) return { options: [{ units: item.qty * q.of }] };
    if (slices || (pieces && (item.qty === 1 || q.units > item.qty))) return { weight: q.units, eachWord };
    if (q.part && plural && item.qty > 1) return { options: [{ units: item.qty * q.units }] }; // half the pizzas
    if (eachWord) return { options: [{ units: q.units, each: true }] };
    // "Anu and Ravi had 2 pizzas": together, or two each? Whichever fits the bill.
    return { options: shared ? [{ units: q.units }] : [{ units: q.units }, { units: q.units, each: true }] };
  }

  const out = [];
  const whoOf = (group, item) => {
    const who = group.all ? here.filter((w) => !group.except.includes(w)) : [...new Set(group.who)];
    if (who.length < 2) return who;
    return who.filter((w) => !without.some((x) => x.item === item && !x.group.all && x.group.who.includes(w)));
  };
  const here = [...new Set([...friends, ...met.keys()])];
  const byItem = new Map(items.map((x) => [x, claims.filter((c) => c.item === x)]));
  for (const [item, mine] of byItem) {
    const sized = mine.map((c) => ({ ...c, who: whoOf(c.group, item) })).filter((c) => c.who.length);
    const weighed = sized.filter((c) => c.weight);
    const counted = sized.filter((c) => c.options).map((c) => ({ ...c, options: c.who.length > 1 ? c.options : [c.options[0]] }));
    let best = null;
    const total = counted.reduce((n, c) => n * c.options.length, 1);
    for (let k = 0; k < Math.min(total, 256); k++) {
      let code = k;
      const pick = counted.map((c) => { const o = c.options[code % c.options.length]; code = Math.floor(code / c.options.length); return o; });
      const sum = pick.reduce((n, o, j) => n + o.units * (o.each ? counted[j].who.length : 1), 0);
      const rest = item.qty - sum;
      const cost = weighed.length ? (rest > 1e-6 ? 0 : 1 - Math.min(0, rest)) : Math.abs(rest);
      if (!best || cost < best.cost - 1e-6) best = { pick, cost };
    }
    counted.forEach((c, j) => {
      const o = best.pick[j];
      for (const who of c.who) out.push({ who, item: item.id, units: o.each ? o.units : o.units / c.who.length });
    });
    for (const c of weighed) for (const who of c.who) out.push({ who, item: item.id, weight: c.eachWord ? c.weight : c.weight / (c.options === undefined && c.weight === 1 ? 1 : c.who.length) });
  }
  // "I had the rest": everything nobody has claimed.
  for (const group of rests) {
    for (const item of items) {
      const used = out.filter((c) => c.item === item.id && !c.rest);
      if (used.some((c) => c.weight) || used.reduce((n, c) => n + (c.units || 0), 0) >= item.qty - 1e-6) continue;
      for (const who of whoOf(group, item)) out.push({ who, item: item.id, weight: 1, rest: true });
    }
  }
  return {
    claims: out.map(({ rest, ...c }) => c),
    people: [...met.keys()],
    fresh: said,
    unsure,
    unknown: unknown.filter((u) => /\p{L}/u.test(u.text)),
    alone: here.length < 2 && clauses.some((c) => c.group?.all), // "everyone", but nobody else was named
    payer,
  };
}
