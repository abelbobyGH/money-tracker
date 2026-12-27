// Checks for splitting a bill: reading its text, understanding who had what, and the sums.

const at = '../web/js/';
const { readBill, shareBill, toPay, gapOf, showUnits } = await import(`${at}bill.js`);
const { readWho } = await import(`${at}who.js`);
const store = await import(`${at}store.js`);

export async function billTests(eq) {
  // ---- who had what ----
  const menu = [['Cheese Burger', 1, 180], ['Mango Shake', 1, 120], ['Pizza', 2, 600], ['French Fries', 1, 110], ['Fresh Lime Soda', 3, 180]];
  const make = (list) => list.map(([name, qty, rupees], i) => ({ id: `i${i}`, name, qty, amount: rupees * 100 }));
  const say = (text, { items = menu, people = ['me'] } = {}) => {
    const bill = { items: make(items), charges: [], total: null };
    const r = readWho(text, bill.items, people);
    const s = shareBill(bill, r.claims);
    const who = s.people.map((p) => `${p.who}: ${p.parts.map((x) => `${showUnits(x.units)} ${x.item.name}`).join(', ')}`).sort();
    const notes = [
      ...r.unknown.map((u) => `? ${u.text}${u.name ? ` (${u.name}?)` : ''}`),
      ...r.unsure.map((u) => `which ${u.text}: ${u.options.join('/')}`),
      ...(r.alone ? ['who else?'] : []),
      ...(r.payer ? [`paid ${r.payer}`] : []),
    ];
    return [...who, ...notes].join(' | ');
  };
  const says = (text, want, options) => eq(`“${text.replace(/\n/g, ' ⏎ ')}”`, say(text, options), want);

  const both = 'Rahul: ½ Cheese Burger, ½ Mango Shake | Thomas: 2 Pizza';
  says('Rahul had half cheese burger and half mango shake, Thomas had 2 pizza', both);
  says('rahul had half cheese burger and half mango shake thomas had 2 pizza', both);
  says('Rahul had half cheese burger and half mango shake Thomas had two pizzas', both);
  says('Rahul had half a cheese burger, half a mango shake. Thomas had both pizzas.', both);
  says('Rahul: 1/2 cheese burger, 1/2 mango shake\nThomas: 2 pizza', both);
  says('Rahul - ½ cheeseburger + ½ mango milkshake\nThomas - pizza x2', both);
  says('Rahul ate 0.5 burger and 50% of the mango shake; Thomas ate the pizzas', both);
  says('Rahul had half chese burgr and half mango shek, Thomas had 2 piza', both);
  says('Thomas had 2 pizza, Rahul had half cheese burger and half mango shake.', both);
  says('Rahul half burger half shake, Thomas 2 pizza', both, { people: ['me', 'Rahul', 'Thomas'] });
  says('RAHUL HAD HALF CHEESE BURGER AND HALF MANGO SHAKE, THOMAS HAD 2 PIZZA', 'RAHUL: ½ Cheese Burger, ½ Mango Shake | THOMAS: 2 Pizza');

  says('I had the other half of the burger', 'me: 1 Cheese Burger');
  says('Rahul had half the burger and I had the other half', 'Rahul: ½ Cheese Burger | me: ½ Cheese Burger');
  says('Rahul had half the burger, Thomas had the rest', 'Rahul: ½ Cheese Burger | Thomas: ½ Cheese Burger');
  says('Rahul had a burger and I had the rest', 'Rahul: 1 Cheese Burger | me: 1 Mango Shake, 2 Pizza, 1 French Fries, 3 Fresh Lime Soda');
  says('Rahul and Thomas shared the fries', 'Rahul: ½ French Fries | Thomas: ½ French Fries');
  says('Rahul, Thomas and I split the pizzas', 'Rahul: ⅔ Pizza | Thomas: ⅔ Pizza | me: ⅔ Pizza');
  says('Everyone shared the fries', 'Rahul: ⅓ French Fries | Thomas: ⅓ French Fries | me: ⅓ French Fries', { people: ['me', 'Rahul', 'Thomas'] });
  says('Fries were shared by everyone', 'Rahul: ½ French Fries | me: ½ French Fries', { people: ['me', 'Rahul'] });
  says('Rahul had a burger, the fries were shared by all of us', 'Rahul: 1 Cheese Burger, ½ French Fries | me: ½ French Fries');
  says('Everyone except Rahul shared the fries', 'Thomas: ½ French Fries | me: ½ French Fries', { people: ['me', 'Rahul', 'Thomas'] });
  says('Everyone had a lime soda each', 'Rahul: 1 Fresh Lime Soda | Thomas: 1 Fresh Lime Soda | me: 1 Fresh Lime Soda', { people: ['me', 'Rahul', 'Thomas'] });
  says('Everyone had a lime soda', 'Rahul: 1 Fresh Lime Soda | Thomas: 1 Fresh Lime Soda | me: 1 Fresh Lime Soda', { people: ['me', 'Rahul', 'Thomas'] });
  says('Rahul and Thomas had a pizza each', 'Rahul: 1 Pizza | Thomas: 1 Pizza');
  says('Rahul and Thomas had 2 pizzas', 'Rahul: 1 Pizza | Thomas: 1 Pizza');
  says('Rahul shared the fries with Thomas', 'Rahul: ½ French Fries | Thomas: ½ French Fries');
  says('Rahul had a burger with fries', 'Rahul: 1 Cheese Burger, 1 French Fries');
  says('Rahul had fries. He also had a soda.', 'Rahul: 1 French Fries, 1 Fresh Lime Soda');
  says('Rahul had fries. Also a soda.', 'Rahul: 1 French Fries, 1 Fresh Lime Soda');
  says('Rahul had fries and Thomas also had fries', 'Rahul: ½ French Fries | Thomas: ½ French Fries');
  says('Rahul had one and a half pizza, Thomas had half pizza', 'Rahul: 1½ Pizza | Thomas: ½ Pizza');
  says('Rahul had a quarter of the burger, Thomas had three quarters of the burger', 'Rahul: ¼ Cheese Burger | Thomas: ¾ Cheese Burger');
  says('Rahul had two thirds of the shake and Thomas had one third', 'Rahul: ⅔ Mango Shake | Thomas: ⅓ Mango Shake');
  says('Rahul had half of the pizzas', 'Rahul: 1 Pizza');
  says('Rahul had the same as Thomas. Thomas had a pizza', 'Thomas: 1 Pizza | ? same as Thomas');
  says('Thomas had a pizza and a soda. Rahul had the same.', 'Rahul: 1 Pizza, 1 Fresh Lime Soda | Thomas: 1 Pizza, 1 Fresh Lime Soda');
  says('The burger was Rahul’s and the fries were mine', 'Rahul: 1 Cheese Burger | me: 1 French Fries');
  says('Burger: Rahul, Thomas', 'Rahul: ½ Cheese Burger | Thomas: ½ Cheese Burger');
  says('I took the burger, my friend Anu had the shake', 'Anu: 1 Mango Shake | me: 1 Cheese Burger');
  says('Rahul had everything', 'Rahul: 1 Cheese Burger, 1 Mango Shake, 2 Pizza, 1 French Fries, 3 Fresh Lime Soda');
  says('Rahul had everything except the pizzas and Thomas had the pizzas', 'Rahul: 1 Cheese Burger, 1 Mango Shake, 1 French Fries, 3 Fresh Lime Soda | Thomas: 2 Pizza');
  says('Rahul had fries, Thomas had burger, everyone shared the rest', 'Rahul: ½ Mango Shake, 1 Pizza, 1 French Fries, 1½ Fresh Lime Soda | Thomas: 1 Cheese Burger, ½ Mango Shake, 1 Pizza, 1½ Fresh Lime Soda', { people: [] });
  says('Rahul had 3 slices of pizza and Thomas had 5 slices', 'Rahul: ¾ Pizza | Thomas: 1¼ Pizza');
  says('Thomas paid. Rahul had a burger', 'Rahul: 1 Cheese Burger | paid Thomas');
  says('Rahul had a burger and I paid the bill', 'Rahul: 1 Cheese Burger | paid me');
  says('Rahul had a lassi and a burger', 'Rahul: 1 Cheese Burger | ? lassi');
  says('Rahul had a burger, split the tax equally', 'Rahul: 1 Cheese Burger');
  says('Meera had half shake, Meera Krishnan had half burger', 'Meera Krishnan: ½ Cheese Burger, ½ Mango Shake', { people: ['me', 'Meera Krishnan'] });
  says('രാഹുൽ had half cheese burger, തോമസ് had 2 pizza', 'തോമസ്: 2 Pizza | രാഹുൽ: ½ Cheese Burger');
  says('', '');

  // ---- the way people talk ----
  const three = { people: ['me', 'Rahul', 'Thomas'] };
  const pair = 'Rahul: ½ French Fries | me: ½ French Fries';
  says('Thomas didn’t have fries. Rahul had fries', 'Rahul: 1 French Fries');
  says('Rahul didn’t eat anything but Thomas had 2 pizza', 'Thomas: 2 Pizza');
  says('Thomas did not have the shake', '');
  says('Rahul had no fries', '');
  says('Rahul had burger, not fries', 'Rahul: 1 Cheese Burger');
  says('Rahul didn’t have fries, had pizza', 'Rahul: 2 Pizza');
  says('Everyone had fries, Thomas didn’t', pair, three);
  says('Everyone had fries but Thomas did not', pair, three);
  says('Everyone had fries except Thomas', pair, three);
  says('We all shared the fries but not Thomas', pair, three);
  says('Everyone shared the fries. Thomas had no fries', pair, three);
  says('Nobody had the shake', '', three);
  says('We shared the pizza', 'me: 2 Pizza | who else?');
  says('Rahul had 1 pizza and Thomas had the other one', 'Rahul: 1 Pizza | Thomas: 1 Pizza');
  says('Rahul had burger & fries, Thomas pizza', 'Rahul: 1 Cheese Burger, 1 French Fries | ? Thomas pizza (Thomas?)');
  says('Rahul burger, Thomas his pizza, me shake', 'Rahul: 1 Cheese Burger | me: 1 Mango Shake | ? Thomas his pizza (Thomas?)', { people: ['me', 'Rahul'] });
  says('Rahul had 2/3 of the burger, Thomas 1/3', 'Rahul: ⅔ Cheese Burger | Thomas: ⅓ Cheese Burger', three);
  says('Rahul and I went halves on the burger', 'Rahul: ½ Cheese Burger | me: ½ Cheese Burger');
  says('So basically Rahul had the burger and then Thomas had like 2 pizzas', 'Rahul: 1 Cheese Burger | Thomas: 2 Pizza');
  says('I think Rahul had his 1 and 1/2 pizza', 'Rahul: 1½ Pizza');
  says('Rahul had like a soda and only 1 pizza', 'Rahul: 1 Pizza, 1 Fresh Lime Soda');
  says('Rahul’s burger, Thomas’s pizza', 'Rahul: 1 Cheese Burger | Thomas: 2 Pizza');
  says('Rahul had fries, shared the burger with Thomas and drank a soda', 'Rahul: ½ Cheese Burger, 1 French Fries, 1 Fresh Lime Soda | Thomas: ½ Cheese Burger');
  says('Rahul had a burger, Thomas had a shake. They shared the fries', 'Rahul: 1 Cheese Burger, ½ French Fries | Thomas: 1 Mango Shake, ½ French Fries');
  says('They shared the fries', '? They shared the fries');
  says('Rahul had fries while Thomas had both the pizzas and all the sodas', 'Rahul: 1 French Fries | Thomas: 2 Pizza, 3 Fresh Lime Soda');
  says('Rahul had fries. Split the rest equally', 'Rahul: ⅓ Cheese Burger, ⅓ Mango Shake, ⅔ Pizza, 1 French Fries, 1 Fresh Lime Soda | Thomas: ⅓ Cheese Burger, ⅓ Mango Shake, ⅔ Pizza, 1 Fresh Lime Soda | me: ⅓ Cheese Burger, ⅓ Mango Shake, ⅔ Pizza, 1 Fresh Lime Soda', three);
  says('Rahul had a burger, split the fries equally', 'Rahul: 1 Cheese Burger, ⅓ French Fries | Thomas: ⅓ French Fries | me: ⅓ French Fries', three);
  says('Rahul had a burger. The fries were shared equally', 'Rahul: 1 Cheese Burger, ⅓ French Fries | Thomas: ⅓ French Fries | me: ⅓ French Fries', three);
  says('Rahul had fries, split the burger with Thomas', 'Rahul: ½ Cheese Burger, 1 French Fries | Thomas: ½ Cheese Burger');
  says('Rahul had a soda, Thomas too. Me too', 'Rahul: 1 Fresh Lime Soda | Thomas: 1 Fresh Lime Soda | me: 1 Fresh Lime Soda');
  says('1 pizza Rahul, burger and 1 pizza Thomas', 'Rahul: 1 Pizza | Thomas: 1 Cheese Burger, 1 Pizza', three);
  says('Rahul ordered fries but everyone ate it', 'Rahul: ⅓ French Fries | Thomas: ⅓ French Fries | me: ⅓ French Fries', three);
  says('Rahul had fries and Thomas also had it', 'Rahul: ½ French Fries | Thomas: ½ French Fries');
  says('Rahul got 2 sodas for Thomas and himself', 'Rahul: 1 Fresh Lime Soda | Thomas: 1 Fresh Lime Soda', three);
  says('Rahul had a lassi and Thomas had the other glass', '? lassi | ? the other glass');
  for (const words of ['Everything was shared equally', 'Split everything equally', 'We split it all']) says(words, 'Rahul: ½ Cheese Burger, ½ Mango Shake, 1 Pizza, ½ French Fries, 1½ Fresh Lime Soda | me: ½ Cheese Burger, ½ Mango Shake, 1 Pizza, ½ French Fries, 1½ Fresh Lime Soda', { people: ['me', 'Rahul'] });
  for (const words of ['Paid by Thomas. Rahul had fries', 'Rahul had fries, bill paid by Thomas', 'Thomas is paying, Rahul had fries', 'Rahul had fries. Thomas paid for everything']) says(words, 'Rahul: 1 French Fries | paid Thomas');

  const indian = [['Masala Dosa', 3, 240], ['Ghee Roast', 1, 95], ['Chicken Biryani', 2, 440], ['Chicken 65', 1, 190], ['Porotta', 6, 108], ['Butter Naan', 2, 80], ['Garlic Naan', 2, 90], ['Fish and Chips', 1, 250], ['PNR BTR MASALA', 1, 240], ['Filter Coffee', 4, 100]];
  const plates = (text, want) => says(text, want, { items: indian });
  plates('Anu had chicken 65 and 2 parottas, Joel had 4 barotta', 'Anu: 1 Chicken 65, 2 Porotta | Joel: 4 Porotta');
  plates('Anu had masala dhosa and filter kaapi', 'Anu: 3 Masala Dosa, 4 Filter Coffee');
  plates('Anu had one masala dosa, Joel had 2 plates masala dosa', 'Anu: 1 Masala Dosa | Joel: 2 Masala Dosa');
  plates('Anu had a naan', 'which naan: Butter Naan/Garlic Naan');
  plates('Anu had fish and chips and a coffee', 'Anu: 1 Fish and Chips, 1 Filter Coffee');
  plates('Anu and Joel shared the paneer butter masala', 'Anu: ½ PNR BTR MASALA | Joel: ½ PNR BTR MASALA');
  plates('Anu had 3 pieces of porotta, Joel had 3 porotta', 'Anu: 3 Porotta | Joel: 3 Porotta');
  plates('Anu had one biryani and Joel had one biryani', 'Anu: 1 Chicken Biryani | Joel: 1 Chicken Biryani');
  plates('anu and joel had 1 biriyani each and joel had ghee roast', 'Anu: 1 Chicken Biryani | Joel: 1 Ghee Roast, 1 Chicken Biryani');
  plates('Anu had two coffees, Joel had a glass of coffee and Meera had a cup of coffee', 'Anu: 2 Filter Coffee | Joel: 1 Filter Coffee | Meera: 1 Filter Coffee');

  const mandi = [['Half Al Faham', 1, 260], ['Full Mandi', 1, 520], ['Quarter Mandi', 1, 160]];
  says('Anu had half al faham, Joel had the quarter mandi and Ravi had full mandi', 'Anu: 1 Half Al Faham | Joel: 1 Quarter Mandi | Ravi: 1 Full Mandi', { items: mandi });
  says('Anu and Joel shared the half al faham', 'Anu: ½ Half Al Faham | Joel: ½ Half Al Faham', { items: mandi });
  says('Everyone shared the rest of the Cheese Burger.\nRahul had the rest of the Pizza.\nEveryone shared the rest.', 'Rahul: ½ Cheese Burger, ½ Mango Shake, 2 Pizza, ½ French Fries, 1½ Fresh Lime Soda | me: ½ Cheese Burger, ½ Mango Shake, ½ French Fries, 1½ Fresh Lime Soda');

  // ---- the sums ----
  const bill = { items: make(menu), charges: [{ name: 'Service charge', amount: 5950 }, { name: 'CGST', amount: 3124 }, { name: 'SGST', amount: 3124 }], total: 131200 };
  const shared = (text, b = bill, people = ['me']) => shareBill(b, readWho(text, b.items, people).claims);
  const all = shared('Rahul had half cheese burger and half mango shake, Thomas had 2 pizza, I had the other half of the burger and half shake, everyone shared fries, everyone had a lime soda');
  eq('everything is shared out', [all.done, all.left.length, all.over.length, all.people.reduce((sum, p) => sum + p.total, 0)], [true, 0, 0, 131200]);
  eq('tax and service charge follow what was eaten', all.people.map((p) => [p.who, p.food, p.total, Math.abs(p.total - p.food * 131200 / 119000) < 1.5]).sort(), [['Rahul', 24667, 27196, true], ['Thomas', 69667, 76809, true], ['me', 24667, 27195, true]].sort());
  eq('the user’s example', shared('Rahul had half cheese burger and half mango shake, Thomas had 2 pizza', { items: make([['Cheese Burger', 0.5, 90], ['Mango Shake', 0.5, 60], ['Pizza', 2, 600]]), charges: [{ amount: 7500 }], total: null }).people.map((p) => [p.who, p.food, p.extra, p.total]), [['Rahul', 15000, 1500, 16500], ['Thomas', 60000, 6000, 66000]]);
  const some = shared('Rahul had half burger');
  eq('what nobody had is reported', [some.done, some.left.map((x) => [x.item.name, x.units])], [false, [['Cheese Burger', 0.5], ['Mango Shake', 1], ['Pizza', 2], ['French Fries', 1], ['Fresh Lime Soda', 3]]]);
  const more = shared('Rahul had 2 burgers, Thomas had 1 burger');
  eq('more than the bill has is shared in proportion', [more.over.map((x) => x.units), more.people.map((p) => p.food)], [[3], [12000, 6000]]);
  const off = { items: make([['Tea', 3, 100]]), charges: [{ amount: -1000 }], total: 9000 };
  eq('a discount is shared too, to the last paisa', shared('A had tea, B had tea, C had tea', off, ['A', 'B', 'C']).people.map((p) => p.total), [3000, 3000, 3000]);
  eq('odd paise add up', shared('A had tea, B had tea, C had tea', { items: make([['Tea', 1, 100]]), charges: [], total: null }, ['A', 'B', 'C']).people.map((p) => p.total), [3334, 3333, 3333]);
  eq('shares in words', [0.5, 1.5, 2, 1 / 3, 0.2, 1 / 7, 0.37, 2.999999].map(showUnits), ['½', '1½', '2', '⅓', '1/5', '1/7', '0.37', '3']);

  // ---- reading a bill's text ----
  const show = (rows) => {
    const b = readBill(rows);
    return { place: b.place, items: b.items.map((i) => `${i.qty} ${i.name} ${i.amount / 100}`), charges: b.charges.map((c) => `${c.name} ${c.amount / 100}`), total: b.total && b.total / 100, gap: gapOf(b) / 100 };
  };
  eq('a bill in columns', show([['CAFE MALABAR'], ['MG Road, Kochi 682016'], ['GSTIN: 32ABCDE1234F1Z5'], ['Bill No: 1042', 'Date: 27/12/2026'], ['Item', 'Qty', 'Rate', 'Amount'],
    ['CHEESE BURGER', '1', '180.00', '180.00'], ['MANGO SHAKE', '1', '120.00', '120.00'], ['Margherita Pizza', '2', '300.00', '600.00'],
    ['Sub Total', '900.00'], ['Service Charge 5%', '45.00'], ['CGST @2.5%', '23.63'], ['SGST @2.5%', '23.63'], ['Round Off', '-0.26'], ['Grand Total', '992.00'], ['Thank you']]),
  { place: 'Cafe Malabar', items: ['1 Cheese burger 180', '1 Mango shake 120', '2 Margherita Pizza 600'], charges: ['Service Charge 45', 'CGST 23.63', 'SGST 23.63', 'Round Off -0.26'], total: 992, gap: 0 });
  eq('numbered rows, a discount, and lines after the total', show([['THE SPICE ROUTE'], ['Invoice No 88213'], ['26-12-2026 13:42'], ['Sl', 'Particulars', 'Qty', 'Price', 'Total'],
    ['1', 'Chicken Biryani', '2', '220.00', '440.00'], ['2', 'Chicken 65', '1', '190.00', '190.00'], ['3', 'Porotta', '6', '18.00', '108.00'],
    ['Total Qty: 9', '738.00'], ['Discount 10%', '-73.80'], ['CGST 2.5%', '16.61'], ['SGST 2.5%', '16.61'], ['Net Amount', 'Rs. 697.00'], ['Taxable 664.20', 'Tax 33.22'], ['Cash', '700.00'], ['Change', '3.00']]),
  { place: 'The Spice Route', items: ['2 Chicken Biryani 440', '1 Chicken 65 190', '6 Porotta 108'], charges: ['Discount -73.8', 'CGST 16.61', 'SGST 16.61'], total: 697, gap: -0.42 });
  eq('typed or pasted lines', show(['2 x Cappuccino ₹320', 'Veg Club Sandwich 210', 'Choc Lava Cake (2) 330.00', '3 Vada 45', 'GST 43.50', 'Total 948.50']),
    { place: '', items: ['2 Cappuccino 320', '1 Veg Club Sandwich 210', '2 Choc Lava Cake 330', '3 Vada 45'], charges: ['GST 43.5'], total: 948.5, gap: 0 });
  eq('one line with single spaces', show(['Cheese Burger 1 180.00 180.00', 'Pizza 2 300.00 600.00', 'Total 780.00']).items, ['1 Cheese Burger 180', '2 Pizza 600']);
  eq('price before quantity', show([['ITEM', 'RATE', 'QTY', 'AMT'], ['MASALA DOSA', '80.00', '3', '240.00'], ['VADA', '15.00', '4', '60.00'], ['TOTAL', '300.00'], ['CGST 2.5%', '7.14'], ['SGST 2.5%', '7.14']]),
    { place: '', items: ['3 Masala dosa 240', '4 Vada 60'], charges: [], total: 300, gap: 0 });
  eq('prices that include tax', show([['Tea', '50.00'], ['Cake', '100.00'], ['CGST', '3.57'], ['SGST', '3.57'], ['Total', '150.00']]).charges, []);
  eq('the numbers on the line below', show([['Paneer Tikka'], ['1 x 240.00', '240.00'], ['Total', '240.00']]).items, ['1 Paneer Tikka 240']);
  eq('an amount misread by the reader', show([['Item', 'Qty', 'Rate', 'Amount'], ['Tea', '2', '50.00', '700.00'], ['Cake', '1', '80.00', '80.00'], ['Total', '180.00']]).items, ['2 Tea 100', '1 Cake 80']);
  eq('letters read for digits', show([['Tea', '1', '5O.0O', '50.00'], ['Cake', 'l', '80.00', '8O.00'], ['Grand Tota1', '130.00']]), { place: '', items: ['1 Tea 50', '1 Cake 80'], charges: [], total: 130, gap: 0 });
  eq('a rupee sign read as a digit', [
    show([['2 x Coffee', '2320.00'], ['1 x Cake', '7165.00'], ['GST', '224.25'], ['Total', '2509.25']]),
    show([['Coffee', '320.00'], ['Cake', '165.00'], ['Total', '7485.00']]),
    show([['Coffee', '2320.00'], ['Cake', '165.00'], ['Total', '485.00']]),
  ].map((b) => [b.items.map((i) => i.split(' ').at(-1)).join(' '), b.total, b.gap]), [['320 165', 509.25, 0], ['320 165', 485, 0], ['320 165', 485, 0]]);
  const mixed = show([['Item', 'Qty', 'Amount'], ['Curd Rice', '3', '7285.00'], ['Ghee Rice', '5', '₹600.00'], ['Egg Curry', '1', '785.00'], ['Neer Dosa', '3', '210.00'], ['Sub Total', '₹1,180.00'], ['Discount', '-7118.00'], ['CGST', '₹26.55'], ['SGST', '226.55'], ['Total', '₹1,115.00']]);
  eq('rupee signs read as digits on some lines only', [mixed.items, mixed.charges, mixed.gap], [['3 Curd Rice 285', '5 Ghee Rice 600', '1 Egg Curry 85', '3 Neer Dosa 210'], ['Discount -118', 'CGST 26.55', 'SGST 26.55'], -0.1]);
  const cancel = show([['Item', 'Qty', 'Rate', 'Amount'], ['Mojito', '2', '130.00', '7260.00'], ['Noodles', '3', '155.00', '7465.00'], ['Falooda', '2', '160.00', '₹320.00'], ['Sub Total', '₹1,045.00'], ['Discount', '-7104.50'], ['CGST', '₹24.82'], ['Total', '₹965.00']]);
  eq('two mistakes that cancel out are still found', [cancel.items, cancel.charges], [['2 Mojito 260', '3 Noodles 465', '2 Falooda 320'], ['Discount -104.5', 'CGST 24.82']]);
  const plain = show([['Mojito', '7260.00'], ['Cake', '100.00'], ['Sub Total', '₹360.00'], ['Discount', '-7110.00'], ['Total', '₹250.00']]);
  eq('the subtotal has to agree as well', [plain.items, plain.charges], [['1 Mojito 260', '1 Cake 100'], ['Discount -110']]);
  eq('two amounts printed without a gap', show([['Item', 'Qty', 'Rate', 'Amount'], ['Choco Shake', '2140.00280.00'], ['Falooda', '1160.00160.00'], ['Total', '440.00']]).items, ['2 Choco Shake 280', '1 Falooda 160']);
  eq('sums that could be put right in two ways are left alone', show([['Rice', '7285.00'], ['Curry', '7385.00'], ['Tea', '1000.00'], ['Total', '8670.00']]).gap, -7000);
  eq('a quantity run into the letters or numbers beside it', show([['1 xNEER DOSA', '70.00'], ['Falooda', '3160.00', '480.00'], ['Naan', '7', '45.00'], ['Total', '595.00']]).items, ['1 Neer dosa 70', '3 Falooda 480', '1 Naan 45']);
  eq('a real 2 or 7 is kept', show([['Coffee', '220.00'], ['Cake', '720.00'], ['Total', '940.00']]), { place: '', items: ['1 Coffee 220', '1 Cake 720'], charges: [], total: 940, gap: 0 });
  eq('the same item twice', show([['Coke', '1', '40.00', '40.00'], ['Coke', '1', '40.00', '40.00'], ['Total', '80.00']]).items, ['2 Coke 80']);
  eq('a gap is reported', [gapOf(readBill([['Tea', '50.00'], ['Total', '90.00']])) / 100, toPay(readBill([['Tea', '50.00'], ['Total', '90.00']])) / 100], [40, 50]);
  // ---- reading photos ----
  // Slanted and creased, small and slanted, rupee signs and a sloping table, and taken sideways.
  const { readPhoto } = await import(`${at}scan.js`);
  const photos = {
    'a-crease': '1 Cheese Burger 180, 1 Mango Shake 120, 2 Margherita Pizza 600, 1 French Fries 110, 3 Fresh Lime Soda 180 + 59.5, 31.24, 31.24, 0.02 = 1312',
    'b-small': '2 Chicken Biryani 440, 1 Paneer Butter Masala 240, 6 Porotta 108, 1 Chicken 65 190, 2 Mineral Water 1L 40, 2 Gulab Jamun 90 + -110.8, 24.93, 24.93 = 1047',
    'c-sans': '2 Cappuccino 320, 1 Veg Club Sandwich 210, 1 Choc Lava Cake 165, 1 Iced Americano 175 + 20, 43.5 = 933.5',
    'd-side': '3 Masala dosa 240, 1 Ghee roast 95, 2 Idli set 80, 4 Filter coffee 100, 4 Vada 60 +  = 575',
  };
  for (const [name, want] of Object.entries(photos)) {
    const file = await (await fetch(`bills/${name}.jpg`)).blob();
    const b = readBill(await readPhoto(file, { onStep() {}, onPicture() {} }));
    eq(`the photo ${name}`, `${b.items.map((i) => `${i.qty} ${i.name} ${i.amount / 100}`).join(', ')} + ${b.charges.map((c) => c.amount / 100).join(', ')} = ${b.total / 100}`, want);
  }

  // ---- keeping the bill being split ----
  const draft = { place: 'Cafe', date: '2026-12-27', items: [{ id: 'a', name: 'Tea', qty: 1.5, amount: 3000 }, { id: 'b', name: 'Bad', qty: 0, amount: 100 }, { id: 'c', name: '', qty: 1, amount: 100 }],
    charges: [{ id: 'd', name: 'Discount', amount: -500 }, { id: 'e', name: 'None', amount: 0 }], total: 2500, people: ['me', 'p1', 'gone'], others: ['Zoya', 'Zoya', ''], text: 'I had tea', payer: 'Zoya', read: true, extra: 1 };
  const open = (saved) => { localStorage.setItem('money-tracker', JSON.stringify(saved)); store.reload(); return store.state.bill; };
  const kept = open({ people: [{ id: 'p1', name: 'Anu' }], bill: draft });
  eq('an unfinished bill is kept, without what is broken', [kept.items.map((i) => i.id), kept.charges.map((c) => c.id), kept.people, kept.others, kept.text, kept.payer, kept.total, 'extra' in kept], [['a'], ['d'], ['me', 'p1'], ['Zoya'], 'I had tea', 'Zoya', 2500, false]);
  eq('a damaged bill is dropped', [open({ bill: 'x' }), open({}), open({ bill: { items: 5, text: 7, people: 'me' } }).items], [null, null, []]);
  open({ bill: draft });
  eq('an unfinished bill stays out of backups', JSON.parse(store.backupText()).bill, null);
  open({});

  eq('nothing to read', show(['hello', '']), { place: 'Hello', items: [], charges: [], total: null, gap: 0 });
}
