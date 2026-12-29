// The screen for splitting a bill by what each person had.

import { state, commit, person, category, fallbackCategory, newId, addOnce } from './store.js';
import { money, realMoney, parseAmount, today, dayLabel, listOf } from './format.js';
import { icon } from './icons.js';
import { esc, save, saveWithUndo, share, toast, changed, boneRows } from './ui.js';
import { openForm, textField, amountField } from './fields.js';
import { readBill, shareBill, toPay, gapOf, showUnits } from './bill.js';
import { readWho, isOrder } from './who.js';
import { removeFriend } from './sheets.js';
import { movePage } from './iphone.js';
import { readPhoto, stopReading } from './scan.js';
import { saveEntry, changeEntry } from './entry.js';
import { guessCategory } from './parse.js';
import { nameList } from './split.js';
import { sticker } from './mascots.js';
import { backTop, amountLabel } from './screens.js';

const blank = () => ({ place: '', date: null, items: [], charges: [], total: null, people: ['me'], others: [], text: '', payer: 'me', read: false });

let photo = null; // the picture, only while the app is open
let reading = null; // { text, done } while a photo is being read
let turn = 0; // which photo is being read, so that a stopped one can't answer for the next
let removing = false; // tapping a name takes it off the list
let typed = null; // words typed but not saved yet

const now = () => ({ ...state.bill, text: typed ?? state.bill.text });
let timer;
function keep() { // saves what was typed, without redrawing under the person's fingers
  clearTimeout(timer);
  if (typed === null || !state.bill) return;
  const text = typed;
  typed = null;
  commit((s) => { s.bill.text = text; });
}
const change = (edit) => { keep(); return save((s) => edit(s.bill)); };
function remove(list, id) { // an item or a charge
  keep();
  const at = state.bill[list].findIndex((x) => x.id === id);
  const line = { ...state.bill[list][at] };
  return saveWithUndo((s) => { s.bill[list].splice(at, 1); }, (s) => {
    if (s.bill && !s.bill[list].some((x) => x.id === id)) s.bill[list].splice(at, 0, line);
  }, `${line.name} removed`);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keep(); });

const nameOf = (who) => (who === 'me' ? 'You' : who);

// Everything that follows from the bill and the text.
function work() {
  const bill = now();
  const here = [...bill.people.map((p) => (p === 'me' ? 'me' : person(p).name)), ...bill.others];
  const said = readWho(bill.text, bill.items, here, state.people.map((p) => p.name));
  const shares = shareBill(bill, said.claims);
  const everyone = [...new Set([...here, ...said.people])];
  return { bill, said, shares, everyone, payer: everyone.includes(bill.payer) || bill.payer === 'me' ? bill.payer : 'me' };
}

// ---- drawing ----

export function billScreen() {
  if (reading) return readingScreen();
  if (!state.bill) return startScreen();
  const { bill } = work();
  const row = (x, action, tile) => `<li><button type="button" class="row" data-do="${action}" data-id="${x.id}">
    <span class="tile">${tile}</span><span class="row-text"><b>${esc(x.name)}</b></span>
    <span class="row-amount">${x.amount < 0 ? '−' : ''}${money(Math.abs(x.amount))}</span></button></li>`;
  return `
    <header class="band">${backTop('Split a bill', '#/friends')}${sticker('list')}
      ${amountLabel('To share')}<p class="hero">${money(toPay(bill))}</p>
      ${bill.place || bill.date ? `<p class="hero-note">${esc([bill.place, bill.date && dayLabel(bill.date)].filter(Boolean).join(', '))}</p>` : ''}</header>
    <section>
      <h2>The bill</h2>
      ${bill.read ? '<p class="hint">Check this against the bill. Tap anything that was read wrong.</p>' : ''}
      ${photo ? '<details class="photo"><summary>See the picture</summary><div id="bill-photo"></div></details>' : ''}
      <ul class="rows whole">
        ${bill.items.map((x) => row(x, 'bill-item', `${showUnits(x.qty)}×`)).join('')}
        ${bill.charges.map((x) => row(x, 'bill-charge', icon(x.amount < 0 ? 'tag' : 'percent'))).join('')}
      </ul>
      ${addsUp(bill)}
      <div class="pair">
        <button type="button" class="button quiet" data-do="bill-item">Add an item</button>
        <button type="button" class="button quiet" data-do="bill-charge">Add tax or a charge</button>
      </div>
    </section>
    <section>
      <h2>Who was there</h2>
      <fieldset class="chips people"><legend class="sr">Who was there</legend><div data-people>${peopleChips()}</div></fieldset>
      <form class="add-line" data-bill-person novalidate>
        <input name="friend" maxlength="2000" placeholder="Add a name" aria-label="Add a name" autocomplete="off" enterkeyhint="done">
        <button class="button quiet" type="submit">Add</button>
      </form>
      ${removing || state.people.length || bill.others.length ? `<button type="button" class="link" data-do="bill-names">${removing ? 'Done removing' : 'Remove a name'}</button>` : ''}
    </section>
    <section>
      <h2>Who had what</h2>
      <p class="hint" id="bill-hint">Type it, or tap the microphone on your keyboard and say it.</p>
      <textarea id="bill-text" rows="4" maxlength="2000" aria-label="Who had what" aria-describedby="bill-hint"
        placeholder="Rahul had half cheese burger and half mango shake, Thomas had 2 pizza, everyone shared the fries">${esc(bill.text)}</textarea>
      <div id="bill-questions" aria-live="polite">${questions()}</div>
    </section>
    <div id="bill-shares">${sharesPart()}</div>
    <section class="bare center"><button type="button" class="link" data-do="bill-again">Start again with another bill</button></section>`;
}

const startScreen = () => `
  <header class="band short">${backTop('Split a bill', '#/friends')}${sticker('list')}</header>
  <section>
    <p class="hint">Take a picture of the bill and say who had what. Everyone’s share is worked out for you, with tax and service charge included.</p>
    <div class="stack">
      <button type="button" class="button" data-do="bill-camera">${icon('camera')}Take a picture</button>
      <button type="button" class="button quiet" data-do="bill-gallery">Choose a picture</button>
      <button type="button" class="button quiet" data-do="bill-type">Type or paste it instead</button>
    </div>
    <input type="file" id="bill-camera" accept="image/*" capture="environment" hidden>
    <input type="file" id="bill-gallery" accept="image/*" hidden>
  </section>
  <section>
    <h2>For a good reading</h2>
    <p class="hint">Lay the bill flat in good light and fill the picture with it. Printed bills work best. Handwriting usually has to be typed.</p>
    <p class="hint">The picture is read on this phone, is not sent anywhere, and is not kept.<span id="reader-note"></span></p>
  </section>`;

const readingScreen = () => `
  <header class="band">${backTop('Split a bill', '#/friends')}</header>
  <section>
    <div id="bill-photo"></div>
    <p id="reading-text" role="status">${reading.text}</p>
    <span class="meter"><i id="reading-bar" style="width:${reading.done * 100}%"></i></span>
    <button type="button" class="button quiet wide" data-do="bill-stop">Stop</button>
  </section>
  <section aria-hidden="true"><h2>The bill</h2>${boneRows(4)}</section>`;

function addsUp(bill) {
  const sum = bill.items.concat(bill.charges).reduce((n, x) => n + x.amount, 0);
  const gap = gapOf(bill);
  const says = `<button type="button" class="link" data-do="bill-total">${bill.total ? 'Change the total' : 'Add the total'}</button>`;
  if (!bill.items.length) return '<p class="adds-up">No items yet.</p>';
  if (toPay(bill) <= 0) return `<div class="adds-up"><p class="bad">The discounts come to ${toPay(bill) ? 'more than' : 'as much as'} the bill, so there is nothing to share. Check them above.</p></div>`;
  if (!bill.total) return `<p class="adds-up">These add up to ${money(sum)}. ${says}</p>`;
  if (Math.abs(gap) <= 100) return `<p class="adds-up good">${icon('check')}<span>Adds up to ${money(bill.total)}, the same as the bill.</span></p>`;
  return `<div class="adds-up"><p class="bad">The bill says ${money(bill.total)}, but these add up to ${money(sum)}.</p>
    <p>Something may be missing or misread. Fix it in the list, or ${gap > 0 ? `add the other ${money(gap)} as a charge` : `take off ${money(-gap)} as a discount`}.</p>
    <p class="links"><button type="button" class="link" data-do="bill-gap">${gap > 0 ? 'Add it as a charge' : 'Take it off'}</button>${says}</p></div>`;
}

function peopleChips() {
  const { bill, said } = work();
  if (removing) {
    const names = [...state.people.map((p) => [p.id, p.name]), ...[...new Set([...bill.others, ...said.fresh])].map((name) => [`+${name}`, name])];
    return names.length ? names.map(([id, name]) => `<button type="button" data-do="bill-name-out" data-id="${esc(id)}" aria-label="Remove ${esc(name)}"><b>${esc(name)}</b>${icon('trash')}</button>`).join('')
      : '<p class="hint">No names left to remove.</p>';
  }
  const chip = (value, name, on) => `<label><input type="checkbox" name="bill-person" value="${esc(value)}" ${on ? 'checked' : ''}><span>${esc(name)}</span></label>`;
  return chip('me', 'You', bill.people.includes('me') || said.people.includes('me'))
    + state.people.map((p) => chip(p.id, p.name, bill.people.includes(p.id) || said.people.includes(p.name))).join('')
    + [...new Set([...bill.others, ...said.fresh])].map((name) => chip(`+${name}`, name, true)).join('');
}

const pick = (label, data) => `<button type="button" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${esc(label)}</button>`;

// What still needs an answer. Each answer is added to the text, so everything stays in one place.
function questions() {
  const { bill, said, shares, everyone } = work();
  if (!bill.text.trim() || !bill.items.length) return '';
  const out = [];
  for (const u of said.unsure) {
    const who = u.who.length ? listOf(u.who.map(nameOf)).replace(/^You$/, 'you') : 'they';
    out.push(`<p>Which “${esc(u.text)}” did ${esc(who)} have?</p>
      <div class="picks">${[...new Set(u.options)].map((name) => pick(name, { do: 'bill-which', id: `${u.at}-${u.end}-${name}` })).join('')}</div>`);
  }
  if (said.alone) out.push('<p>Who else was there? Choose or add their names above, so “everyone” is clear.</p>');
  for (const u of said.unknown) {
    out.push(u.name ? `<p>In “${esc(u.text)}”, is ${esc(u.name)} a person?</p><div class="picks">${pick(`Yes, add ${u.name}`, { do: 'bill-name', id: u.name })}</div>`
      : `<p>Not sure what “${esc(u.text)}” means. Check the spelling, or add it to the bill.</p>`);
  }
  for (const { item, units } of shares.over) {
    out.push(`<p>The bill has ${showUnits(item.qty)} ${esc(item.name)}, but ${showUnits(units)} were named, so the cost is divided in that proportion.</p>`);
  }
  if (!said.unsure.length) {
    const { left } = shares;
    for (const { item, units } of left.slice(0, 4)) {
      out.push(`<p>Who had the ${units < item.qty - 1e-6 ? `other ${Math.abs(units - 1) < 1e-6 ? '' : `${showUnits(units)} `}` : ''}${esc(item.name)}?</p>
        <div class="picks">${everyone.length > 1 ? pick('Everyone', { do: 'bill-had', id: `all-${item.id}` }) : ''}${everyone.map((w) => pick(nameOf(w), { do: 'bill-had', id: `${w}-${item.id}` })).join('')}</div>`);
    }
    if (left.length > 4) out.push(`<p>And ${left.length - 4} more.</p>`);
    if (left.length > 1 && everyone.length > 1) out.push(`<div class="picks">${pick('Everyone shared all the rest', { do: 'bill-had', id: 'all-' })}</div>`);
  }
  return out.join('');
}

const partsOf = (p) => p.parts.map(({ item, units }) => (Math.abs(units - 1) < 1e-6 && item.qty === 1 ? item.name : `${showUnits(units)} ${item.name}`)).join(', ');

function sharesPart() {
  const { bill, shares, everyone, payer } = work();
  if (!shares.people.length) return '';
  const extra = bill.charges.length || Math.abs(shares.pay - bill.items.reduce((n, x) => n + x.amount, 0)) > 0;
  const ready = shares.done && shares.pay > 0;
  const people = [...shares.people].sort((a, b) => (b.who === 'me') - (a.who === 'me'));
  return `<section>
      <h2>${shares.done ? 'Each person’s share' : 'So far'}</h2>
      <ul class="rows">${people.map((p) => `<li><div class="row">
        <span class="tile letter">${esc([...nameOf(p.who)][0].toUpperCase())}</span>
        <span class="row-text"><b>${esc(nameOf(p.who))}</b><small>${esc(partsOf(p))}</small>
          ${extra ? `<small>${money(p.food)} ${p.extra < 0 ? `less ${money(-p.extra)}` : `plus ${money(p.extra)} tax and charges`}</small>` : ''}</span>
        <span class="row-amount">${money(p.total)}</span></div></li>`).join('')}</ul>
      ${extra ? '<p class="hint">Tax, charges and discounts follow what each person’s food cost.</p>' : ''}
      <label class="field"><span>Who paid</span><select id="bill-payer">
        ${[...new Set(['me', ...everyone])].map((w) => `<option value="${esc(w)}" ${w === payer ? 'selected' : ''}>${esc(nameOf(w))}</option>`).join('')}</select></label>
      <div class="stack">
        <button type="button" class="button" data-do="bill-save" ${ready ? '' : 'disabled'}>Save</button>
        <button type="button" class="button quiet" data-do="bill-send" ${ready ? '' : 'disabled'}>Send everyone their share</button>
      </div>
      ${shares.done ? '' : '<p class="hint">Once everything on the bill has been claimed, you can save it.</p>'}
    </section>`;
}

// The picture and the note about loading can only be added once the screen is drawn.
export function billDrawn() {
  const place = document.getElementById('bill-photo');
  if (place && photo) place.append(photo);
  const note = document.getElementById('reader-note');
  if (note && 'caches' in window) {
    caches.match(new URL('reader/read.onnx', document.baseURI).href).then((hit) => {
      if (!hit) note.textContent = ' The first time, the reader has to load (21 MB), so use Wi-Fi if you can. After that it works without internet.';
    }).catch(() => {});
  }
}

function refresh({ chips = true } = {}) {
  if (!document.getElementById('bill-questions')) return;
  document.getElementById('bill-questions').innerHTML = questions();
  document.getElementById('bill-shares').innerHTML = sharesPart();
  if (chips) document.querySelector('.people [data-people]').innerHTML = peopleChips();
}

// ---- reading ----

const show = (text, done) => {
  reading = { text, done };
  const line = document.getElementById('reading-text');
  if (!line) return;
  line.textContent = text;
  document.getElementById('reading-bar').style.width = `${done * 100}%`;
};

async function readFile(input) {
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  turn += 1;
  const mine = turn;
  photo = null;
  show('Opening the picture…', 0);
  changed();
  let rows = null;
  let problem = '';
  try {
    rows = await readPhoto(file, {
      onPicture: (canvas) => { photo = canvas; billDrawn(); },
      onStep: ({ step, done = 0 }) => {
        if (step === 'load') show(`Getting the reader ready, ${Math.round(done * 100)}%`, done * 0.5);
        else if (step === 'find') show('Finding the text…', 0.55);
        else show('Reading the bill…', 0.6 + done * 0.4);
      },
    });
  } catch (error) {
    problem = error.message;
  }
  if (mine !== turn) return; // stopped meanwhile
  reading = null;
  if (rows) {
    const found = readBill(rows);
    if (found.items.length) {
      if (save((s) => { s.bill = { ...blank(), ...found, read: true }; })) {
        if (location.hash === '#/bill') movePage(0);
        else toast('The bill has been read.', { label: 'See it', run: () => { location.hash = '#/bill'; } });
      }
      return;
    }
    problem = 'No items could be read. Try again closer and in better light, or type the bill instead.';
  }
  photo = null;
  changed();
  if (problem) toast(problem);
}

const typeBill = () => openForm({
  title: 'Type or paste the bill',
  intro: 'One item on each line, with how many and the price for all of them. Add tax and the total the same way.',
  body: `<label class="field"><span class="sr">The bill</span><textarea name="text" rows="8" maxlength="6000" autocapitalize="sentences"
    placeholder="1 Cheese Burger 180&#10;2 Pizza 600&#10;Service charge 39&#10;GST 40.96&#10;Total 859.96"></textarea></label>`,
  yes: 'Next',
  focus: 'text',
  onSubmit: ({ text }) => {
    const found = readBill(text.value.split('\n'));
    if (!found.items.length) return 'No items found. Write each one like: 2 Pizza 600';
    photo = null;
    const ok = save((s) => { s.bill = { ...blank(), ...found, place: '' }; });
    if (ok) movePage(0);
    return ok;
  },
});

// ---- changing the bill ----

function openItem(id) {
  const item = state.bill.items.find((x) => x.id === id);
  openForm({
    title: item ? 'Change item' : 'Add an item',
    body: textField('name', 'Item', item?.name, { max: 40 })
      + `<label class="field"><span>How many</span><input name="qty" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${item?.qty ?? 1}"></label>`
      + amountField('amount', 'Price for all of them', item?.amount || 0),
    remove: item ? 'Remove' : '',
    focus: item ? '' : 'name',
    onRemove: () => remove('items', id),
    onSubmit: ({ name, qty, amount }, key) => {
      const next = { name: name.value.trim(), qty: Number(qty.value.replace(/,/g, '')), amount: parseAmount(amount.value) };
      if (!next.name) return 'Type what it is.';
      if (!(next.qty > 0 && next.qty < 1000)) return 'How many should be more than zero.';
      if (!next.amount) return 'Enter the price.';
      return change((b) => {
        const old = b.items.find((x) => x.id === id);
        if (old) Object.assign(old, next);
        else addOnce(b.items, { id: key, ...next });
      });
    },
  });
}

function openCharge(id) {
  const charge = state.bill.charges.find((x) => x.id === id);
  openForm({
    title: charge ? 'Change charge' : 'Add tax or a charge',
    body: textField('name', 'What it is', charge?.name, { max: 40, hint: 'Like GST, service charge, packing or discount.' })
      + amountField('amount', 'Amount', Math.abs(charge?.amount || 0))
      + `<label class="check"><input type="checkbox" name="off" ${charge?.amount < 0 ? 'checked' : ''}><span>This is a discount</span></label>`,
    remove: charge ? 'Remove' : '',
    focus: charge ? '' : 'name',
    onRemove: () => remove('charges', id),
    onSubmit: ({ name, amount, off }, key) => {
      const value = parseAmount(amount.value);
      if (!value) return 'Enter the amount.';
      const next = { name: name.value.trim() || (off.checked ? 'Discount' : 'Charge'), amount: off.checked ? -value : value };
      return change((b) => {
        const old = b.charges.find((x) => x.id === id);
        if (old) Object.assign(old, next);
        else addOnce(b.charges, { id: key, ...next });
      });
    },
  });
}

const openTotal = () => openForm({
  title: 'The total on the bill',
  body: amountField('amount', 'Total', state.bill.total || 0, 'Used to check that nothing was missed.'),
  remove: state.bill.total ? 'Remove' : '',
  focus: 'amount',
  onRemove: () => change((b) => { b.total = null; }),
  onSubmit: ({ amount }) => (parseAmount(amount.value) ? change((b) => { b.total = parseAmount(amount.value); }) : 'Enter the total.'),
});

// ---- saving and sending ----

function saveBill() {
  keep();
  const { bill, shares, payer } = work();
  const mine = shares.people.find((p) => p.who === 'me')?.total || 0;
  const others = shares.people.filter((p) => p.who !== 'me' && p.total > 0);
  if (!mine && payer !== 'me') {
    toast('You had nothing on this bill and did not pay it, so there is nothing to save. You can still send everyone their share.');
    return;
  }
  const names = [...new Set([...others.map((p) => p.who), ...(payer === 'me' ? [] : [payer])])];
  const friends = new Map();
  for (const name of names) friends.set(name, state.people.find((p) => p.name.toLowerCase() === name.toLowerCase()) || { id: newId(), name, fresh: true });
  const date = bill.date || today();
  const created = Date.now();
  const made = (s) => { for (const { id, name, fresh } of friends.values()) if (fresh) s.people.push({ id, name }); };

  if (!mine) { // paid only for others: money lent, not spending
    const ok = save((s) => {
      made(s);
      for (const p of others) s.settlements.push({ id: newId(), person: friends.get(p.who).id, way: 'out', amount: p.total, date, method: s.lastMethod, created });
      s.bill = null;
    });
    if (!ok) return;
    photo = null;
    location.hash = '#/friends';
    toast(`Saved. ${nameList(others.map((p) => friends.get(p.who).id))} ${others.length > 1 ? 'owe' : 'owes'} you ${money(shares.pay)}.`);
    return;
  }

  const what = [bill.place, ...bill.items.map((x) => x.name)];
  const guess = what.reduce((found, name) => found || (name && guessCategory(name, 'expense')), null) || category('food') || category(fallbackCategory('expense'));
  const entry = {
    id: newId(), kind: 'expense', amount: mine, category: guess.id, date, method: state.lastMethod, note: bill.place || 'Shared bill', created,
    ...(state.activeTrip ? { trip: state.activeTrip } : {}),
  };
  if (names.length) {
    const split = others.map((p) => ({ person: friends.get(p.who).id, amount: p.total }));
    // Someone who paid but had nothing is still part of the bill.
    if (payer !== 'me' && !others.some((p) => p.who === payer)) split.push({ person: friends.get(payer).id, amount: 0 });
    Object.assign(entry, { paid: shares.pay, payer: payer === 'me' ? null : friends.get(payer).id, split });
  }
  if (!save((s) => { made(s); })) return;
  const message = saveEntry(entry);
  if (!message) return;
  photo = null;
  save((s) => { s.bill = null; });
  location.hash = names.length ? '#/friends' : '#/';
  toast(message, { label: 'Change', run: () => changeEntry(entry.id) });
}

function send() {
  keep();
  const { bill, shares, payer } = work();
  const myName = state.upi.name || 'Me';
  const lines = shares.people.map((p) => `${p.who === 'me' ? myName : p.who}: ${realMoney(p.total)} (${partsOf(p)})`);
  const pay = payer === 'me' && state.upi.id && state.currency === 'INR' ? `\n\nMy UPI ID is ${state.upi.id}.` : payer === 'me' ? '' : `\n\n${payer} paid.`;
  const text = `${bill.place || 'Our bill'}${bill.date ? `, ${dayLabel(bill.date)}` : ''}: ${realMoney(shares.pay)}\n\n${lines.join('\n')}`
    + `${bill.charges.length ? '\n\nTax and charges are included.' : ''}${pay}`;
  return share({ text, copied: 'Copied. Paste it into your group chat.' });
}

// ---- taps and typing ----

const addSentence = (sentence) => change((b) => {
  const text = b.text.trim();
  b.text = `${text}${text ? (/[.,;!]$/.test(text) ? '\n' : '.\n') : ''}${sentence}`;
});

export const billActions = {
  'bill-camera': () => document.getElementById('bill-camera').click(),
  'bill-gallery': () => document.getElementById('bill-gallery').click(),
  'bill-type': typeBill,
  'bill-stop': () => { turn += 1; reading = null; photo = null; stopReading(); changed(); },
  'bill-item': openItem,
  'bill-charge': openCharge,
  'bill-total': openTotal,
  'bill-gap': () => change((b) => {
    const gap = gapOf(b);
    b.charges.push({ id: newId(), name: gap > 0 ? 'Other charges' : 'Discount', amount: gap });
  }),
  'bill-had': (id) => {
    const cut = id.indexOf('-');
    const [who, itemId] = [id.slice(0, id.lastIndexOf('-')), id.slice(id.lastIndexOf('-') + 1)];
    const item = state.bill.items.find((x) => x.id === itemId);
    if (who === 'all' && !item) addSentence('Everyone shared the rest.');
    else if (cut > 0) addSentence(`${who === 'all' ? 'Everyone shared' : who === 'me' ? 'I had' : `${who} had`} the rest of the ${item.name}.`);
  },
  'bill-name': (name) => change((b) => { b.others.push(name); }),
  'bill-which': (id) => {
    const [, from, to, name] = id.match(/^(\d+)-(\d+)-(.*)$/s);
    change((b) => { b.text = b.text.slice(0, from) + name + b.text.slice(to); });
  },
  'bill-names': () => {
    keep();
    removing = !removing;
    changed();
    document.querySelector('[data-do="bill-names"]')?.focus({ preventScroll: true });
  },
  'bill-name-out': (id) => {
    keep();
    const fresh = id.startsWith('+');
    const name = fresh ? id.slice(1) : person(id).name;
    if (work().said.people.includes(name)) {
      toast(`${name} is in the text below. Take the name out there first.`);
    } else if (fresh) {
      saveWithUndo((s) => { s.bill.others = s.bill.others.filter((n) => n !== name); }, (s) => {
        if (s.bill && !s.bill.others.includes(name)) s.bill.others.push(name);
      }, `${name} removed`);
    } else removeFriend(id);
  },
  'bill-save': saveBill,
  'bill-send': send,
  'bill-again': () => {
    keep();
    const [bill, picture] = [state.bill, photo];
    photo = null;
    const ok = saveWithUndo((s) => { s.bill = null; }, (s) => {
      if (s.bill) return; // another one has been started
      s.bill = structuredClone(bill);
      photo = picture;
    }, 'Bill cleared');
    if (ok) movePage(0);
  },
};

export function billInput(e) {
  if (e.target.id !== 'bill-text') return;
  typed = e.target.value;
  clearTimeout(timer);
  timer = setTimeout(keep, 600);
  const { payer } = work().said;
  if (payer && payer !== state.bill.payer) commit((s) => { s.bill.payer = payer; });
  refresh();
}

export function billChange(e) {
  const { id, name, value, checked } = e.target;
  if (id === 'bill-camera' || id === 'bill-gallery') readFile(e.target);
  if (id === 'bill-text') keep();
  if (id === 'bill-payer') { keep(); commit((s) => { s.bill.payer = value; }); }
  if (name === 'bill-person') {
    keep();
    commit(({ bill }) => {
      if (value.startsWith('+')) bill.others = checked ? [...bill.others, value.slice(1)] : bill.others.filter((n) => n !== value.slice(1));
      else bill.people = checked ? [...new Set([...bill.people, value])] : bill.people.filter((p) => p !== value);
    });
    const { said } = work();
    const who = value === 'me' ? 'me' : value.startsWith('+') ? value.slice(1) : person(value).name;
    if (!checked && said.people.includes(who)) {
      e.target.checked = true;
      toast(`${nameOf(who)} ${who === 'me' ? 'are' : 'is'} in the text below. Change it there first.`);
    }
    refresh({ chips: false });
  }
}

export function addBillPerson(form) {
  const input = form.elements.friend;
  const name = input.value.trim();
  if (!name) { input.focus(); return; }
  if (isOrder(name)) { // who had what, typed in the box for names
    if (!change((b) => { b.text = [b.text.trim(), name].filter(Boolean).join('\n'); })) return;
    document.getElementById('bill-text').focus();
    toast('That says who had what, so it was added below.');
    return;
  }
  if (name.length > 24) { toast('That is too long for a name. Use up to 24 letters.'); return; }
  const friend = state.people.find((p) => p.name.toLowerCase() === name.toLowerCase());
  keep();
  commit(({ bill }) => {
    if (friend) bill.people = [...new Set([...bill.people, friend.id])];
    else if (!bill.others.some((n) => n.toLowerCase() === name.toLowerCase())) bill.others.push(name);
  });
  input.value = '';
  input.focus();
  refresh();
}
