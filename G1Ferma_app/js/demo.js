'use strict';
/* Example farms for trying the app and for the demo, only loaded into an empty farm:
   Settings → "Fill with examples" (pick one of 5 farms), or ?demo=<key> in the address (?demo alone = bjeshka).
   3 small farms, 1 medium, 1 large; each with about two months of history, animals, customers, sales,
   dairy, feed, a shop profile for Ferma Market (S().marketDraft, used by market.js) and Storefront choices.
   Made up: the names, numbers and phone numbers are examples. */

/* Ferma Bjeshka (small): the original example farm, 4 cows, 22 hens, cheese, one bull for meat */
function demoClassic() {
  const st = Store.state, today = D.today(), ago = n => D.add(today, -n);
  const sq = S().lang !== 'en';
  const A = (type, name, tag, born, extra) => { const a = Object.assign({ id: uid(), type, name, tag, birthDate: born, breed: 'Simental', sex: type === 'bull' ? 'm' : 'f', motherId: '', fatherId: '', status: 'active', notes: '' }, extra || {}); st.animals.push(a); return a; };
  const lara = A('cow', 'Lara', 'MK 4471', '2020-03-14');
  const bardha = A('cow', 'Bardha', 'MK 4472', '2019-05-02');
  const zana = A('cow', 'Zana', 'MK 5120', '2021-04-21', { breed: 'Holshtajn' });
  const mira = A('cow', 'Mira', 'MK 5388', '2022-02-10');
  const baci = A('bull', 'Baci', 'MK 3901', '2021-06-30');
  const graniti = A('bull', 'Graniti', 'MK 6012', '2024-09-12', { motherId: bardha.id, fatherId: baci.id });
  A('calf', 'Lule', '', ago(96), { motherId: lara.id, fatherId: baci.id, sex: 'f' });
  A('calf', 'Toni', '', ago(40), { motherId: zana.id, fatherId: baci.id, sex: 'm' });

  const E = e => { e.id = uid(); st.events.push(e); return e; };
  for (let i = 44; i >= 0; i--) {
    const d = ago(i);
    const wave = Math.sin(i / 5) * 2;
    E({ type: 'milking', date: d, session: 'morning', liters: Math.round((17 + wave + (i % 3)) * 2) / 2, animalId: '', note: '' });
    if (i !== 0 || new Date().getHours() >= 17) E({ type: 'milking', date: d, session: 'evening', liters: Math.round((13 + wave + (i % 2)) * 2) / 2, animalId: '', note: '' });
  }
  E({ type: 'breeding', date: ago(276), animalId: bardha.id, method: 'natural', bullId: baci.id, status: 'waiting', note: '' });
  E({ type: 'breeding', date: ago(120), animalId: mira.id, method: 'ai', bullId: '', status: 'waiting', note: '' });
  E({ type: 'breeding', date: ago(40 + 283), animalId: zana.id, method: 'natural', bullId: baci.id, status: 'calved', birthDate: ago(40), note: '' });
  E({ type: 'sickness', date: ago(3), animalId: lara.id, what: sq ? 'Mastit' : 'Mastitis', endDate: '', note: '' });
  E({ type: 'sickness', date: ago(30), animalId: mira.id, what: sq ? 'Çalon nga këmba e pasme' : 'Limping, back leg', endDate: ago(24), note: '' });
  E({ type: 'vet', kind: 'visit', date: ago(2), animalId: lara.id, what: sq ? 'Kontroll për mastit' : 'Mastitis check', meds: sq ? 'Antibiotik, 5 ditë' : 'Antibiotic, 5 days', cost: 1800, cur: 'MKD', note: '' });
  E({ type: 'vet', kind: 'vaccine', date: ago(21), animalId: '', what: sq ? 'Vaksinim vjetor' : 'Yearly vaccination', meds: '', cost: 40, cur: 'EUR', note: '' });
  E({ type: 'note', date: D.add(today, 4), title: sq ? 'Vjen veterineri për kontroll' : 'Vet is coming for a check', note: '' });

  S().bottlePrice = 60; S().bottlePriceCur = 'MKD';
  const P = (name, phone) => { const p = { id: uid(), name, phone, note: '' }; st.people.push(p); return p; };
  const agim = P('Agim Krasniqi', '070 123 456'), drita = P('Drita Shehu', ''), besa = P('Besa (dyqani)', '071 222 333'), ilir = P('Ilir Hoxha', '');
  const milk = (p, n, bottles, paidAmt) => {
    const e = { id: uid(), type: 'sale', item: 'milk', personId: p ? p.id : null, date: ago(n), qty: bottles, bottleSize: 1.5, price: 60, cur: 'MKD', note: '' };
    st.ledger.push(e);
    if (p && paidAmt) st.ledger.push({ id: uid(), type: 'pay', personId: p.id, date: ago(n), amount: paidAmt, cur: 'MKD', dir: 'in', ref: e.id, note: '' });
  };
  for (let i = 42; i >= 0; i -= 2) {
    milk(besa, i, 10, i > 8 ? 600 : 0);
    milk(agim, i, 3, i % 4 === 0 ? 180 : 0);
    if (i % 6 === 0) milk(drita, i, 4, 240);
    milk(null, i, 5, 0);
  }
  st.ledger.push({ id: uid(), type: 'pay', personId: drita.id, date: ago(5), amount: 10, cur: 'EUR', dir: 'in', note: sq ? 'Pagoi përpara' : 'Paid ahead' });
  st.reservations.push(
    { id: uid(), personId: drita.id, date: ago(-1), item: 'milk', qty: 4, status: 'open', saleId: null, note: '' },
    { id: uid(), personId: agim.id, date: ago(-3), item: 'milk', qty: 6, status: 'open', saleId: null, note: sq ? 'Për një dasmë' : 'For a wedding' },
    { id: uid(), personId: besa.id, date: ago(-2), item: 'eggs', qty: 30, status: 'open', saleId: null, note: '' },
    { id: uid(), personId: drita.id, date: ago(-5), item: 'cheese', qty: 2, status: 'open', saleId: null, note: '' });

  // chickens and eggs
  st.flock = { hens: 22, roosters: 2, note: '' };
  S().eggPrice = 10; S().eggPriceCur = 'MKD';
  for (let i = 44; i >= 0; i--) E({ type: 'eggs', date: ago(i), count: 14 + ((i * 7) % 6), note: '' });
  const sell = (item, p, n, qty, price) => st.ledger.push({ id: uid(), type: 'sale', item, personId: p ? p.id : null, date: ago(n), qty, price, cur: 'MKD', note: '' });
  for (let i = 40; i >= 0; i -= 3) { sell('eggs', besa, i, 30, 10); if (i % 6 === 1) sell('eggs', null, i, 10, 10); }

  // dairy: cheese and yogurt made from part of the milk
  const pr = id => st.products.find(p => p.id === id);
  Object.assign(pr('cheese'), { price: 400 }); Object.assign(pr('yogurt'), { price: 120 }); Object.assign(pr('butter'), { price: 600 });
  for (let i = 40; i >= 0; i -= 5) {
    st.dairy.push({ id: uid(), date: ago(i), productId: 'cheese', qty: 3, milkUsed: 25, note: '' });
    st.dairy.push({ id: uid(), date: ago(i + 1), productId: 'yogurt', qty: 6, milkUsed: 6, note: '' });
  }
  st.dairy.push({ id: uid(), date: ago(12), productId: 'butter', qty: 1.5, milkUsed: 30, note: '' });
  for (let i = 38; i >= 0; i -= 7) { sell('cheese', ilir, i, 2, 400); sell('yogurt', besa, i, 4, 120); }
  sell('butter', agim, 9, 0.5, 600);

  st.stockAdj.push({ id: uid(), date: today, item: 'milk', amount: stockLiters() - 14 * 1.5, note: '' });
  st.stockAdj.push({ id: uid(), date: today, item: 'eggs', amount: eggStock() - 40, note: sq ? 'Për shtëpi' : 'For the house' });

  const b = { id: uid(), animalId: '', name: sq ? 'Demi Murgu' : 'Bull Murgu', date: ago(18), liveKg: 540, meatKg: 302, cost: 3000, cur: 'MKD', note: '' };
  st.butchers.push(b);
  const sale = (part, kg, price, p, kept) => st.meatSales.push({ id: uid(), butcherId: b.id, personId: p ? p.id : null, kept: !!kept, date: ago(17), part, partOther: '', kg, basis: 'meat', pricePerKg: price, cur: 'MKD', note: '' });
  sale('hindQuarter', 74, 480, ilir); sale('frontQuarter', 68, 420, agim); sale('ribs', 22, 400, null); sale('leg', 30, 520, besa); sale('mixed', 25, 0, null, true);
  st.ledger.push({ id: uid(), type: 'pay', personId: ilir.id, date: ago(17), amount: 20000, cur: 'MKD', dir: 'in', note: '' });
  st.ledger.push({ id: uid(), type: 'pay', personId: agim.id, date: ago(10), amount: 28560, cur: 'MKD', dir: 'in', note: '' });

  const F = (n, kind, qty, unit, total, cur, supplier, paid) => st.feed.push({ id: uid(), date: ago(n), kind, kindOther: '', qty, unit, total, cur, supplier, paid, note: '' });
  F(38, 'hay', 120, 'bale', 18000, 'MKD', 'Fatmir', true);
  F(25, 'corn', 1.5, 't', 330, 'EUR', 'Agrokoop', true);
  F(12, 'concentrate', 10, 'sack', 9500, 'MKD', 'Agrokoop', true);
  F(4, 'straw', 60, 'bale', 4800, 'MKD', 'Fatmir', false);
  F(70, 'hay', 100, 'bale', 15000, 'MKD', 'Fatmir', true);
  F(95, 'grain', 1, 't', 14500, 'MKD', 'Agrokoop', true);

  st.misc.push({ id: uid(), kind: 'expense', title: sq ? 'Naftë për traktorin' : 'Fuel for the tractor', amount: 3200, cur: 'MKD', date: ago(9), note: '' });
  st.misc.push({ id: uid(), kind: 'income', title: sq ? 'Shitje viçi' : 'Sold a calf', amount: 350, cur: 'EUR', date: ago(33), note: '' });
}

/* ---------- the other farms: built from a short description ---------- */
const DEMO_COWS = ['Lara', 'Bardha', 'Zana', 'Mira', 'Bukura', 'Sorra', 'Kaltra', 'Dora', 'Flutura', 'Yllka', 'Shpresa', 'Gjyla', 'Mimoza', 'Kalina', 'Bora',
  'Rina', 'Vjosa', 'Teuta', 'Era', 'Lumja', 'Blerta', 'Sara', 'Hana', 'Jeta', 'Dafina', 'Ema', 'Lira', 'Mrika', 'Nora', 'Olta', 'Pranvera', 'Rozafa', 'Sibora',
  'Trëndafile', 'Vera', 'Zoja', 'Agimja', 'Burbuqe', 'Diella', 'Fjolla', 'Iliriana', 'Kumrija'];
const DEMO_BULLS = ['Baci', 'Graniti', 'Murgu', 'Kuqo', 'Sokoli'];
const DEMO_CALVES = ['Lule', 'Toni', 'Bubi', 'Çupi', 'Miri', 'Leli', 'Kiki', 'Dodi', 'Nina', 'Pipi', 'Tari', 'Zizi'];

function demoRng(seed) { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function buildDemoFarm(c) {
  const st = Store.state, today = D.today(), ago = n => D.add(today, -n), sq = S().lang !== 'en', r = demoRng(c.seed);
  const tr = x => (Array.isArray(x) ? x[sq ? 1 : 0] : x);
  const days = c.days || 60, size = S().bottleSize || 1.5;
  const between = (a, b) => a + Math.floor(r() * (b - a + 1));
  const half = x => Math.round(x * 2) / 2;

  // animals
  const A = (type, name, tag, born, extra) => { const a = Object.assign({ id: uid(), type, name, tag, birthDate: born, breed: c.breed[0], sex: type === 'bull' ? 'm' : 'f', motherId: '', fatherId: '', status: 'active', notes: '' }, extra || {}); st.animals.push(a); return a; };
  const tag = i => 'MK ' + (4000 + (c.seed % 900) * 3 + i * 17);
  const cows = Array.from({ length: c.cows }, (_, i) => A('cow', DEMO_COWS[i % DEMO_COWS.length] + (i >= DEMO_COWS.length ? ' 2' : ''), tag(i), ago(between(3, 9) * 365 + between(0, 300)), { breed: c.breed[i % c.breed.length] }));
  const bulls = Array.from({ length: c.bulls }, (_, i) => A('bull', DEMO_BULLS[i], tag(100 + i), ago(between(2, 5) * 365 + between(0, 200)), { breed: c.breed[0] }));
  const calves = Array.from({ length: c.calves }, (_, i) => {
    const mother = cows[(i * 3) % cows.length], born = ago(between(8, 230));
    return A('calf', DEMO_CALVES[i % DEMO_CALVES.length], '', born, { motherId: mother.id, fatherId: bulls.length ? bulls[i % bulls.length].id : '', sex: i % 2 ? 'm' : 'f', breed: mother.breed });
  });

  const E = e => { e.id = uid(); st.events.push(e); return e; };
  // milkings: morning and evening, for the whole herd
  for (let i = days; i >= 0; i--) {
    const herd = c.cows * c.liters * (1 + 0.07 * Math.sin(i / 6)) * (0.96 + r() * 0.08);
    E({ type: 'milking', date: ago(i), session: 'morning', liters: half(herd * 0.56), animalId: '', note: '' });
    if (i !== 0 || new Date().getHours() >= 17) E({ type: 'milking', date: ago(i), session: 'evening', liters: half(herd * 0.44), animalId: '', note: '' });
  }
  // breeding: the calves' mothers calved; some cows due soon, some served lately
  calves.forEach(k => E({ type: 'breeding', date: D.add(k.birthDate, -283), animalId: k.motherId, method: r() < 0.5 ? 'ai' : 'natural', bullId: k.fatherId || '', status: 'calved', birthDate: k.birthDate, note: '' }));
  cows.filter((_, i) => i % 4 === 1).forEach((cow, i) => E({ type: 'breeding', date: ago(i % 2 ? between(240, 275) : between(50, 130)), animalId: cow.id, method: bulls.length && i % 3 ? 'natural' : 'ai', bullId: bulls.length && i % 3 ? bulls[0].id : '', status: 'waiting', note: '' }));
  // health
  (c.sick || []).forEach(([n, what, done, vet]) => {
    const cow = cows[between(0, cows.length - 1)];
    E({ type: 'sickness', date: ago(n), animalId: cow.id, what: tr(what), endDate: done ? ago(Math.max(0, n - done)) : '', note: '' });
    if (vet) E({ type: 'vet', kind: 'med', date: ago(n), animalId: cow.id, what: tr(what), meds: tr(vet[0]), cost: vet[1], cur: 'MKD', note: '' });
  });
  E({ type: 'vet', kind: 'vaccine', date: ago(between(15, 50)), animalId: '', what: sq ? 'Vaksinim vjetor' : 'Yearly vaccination', meds: '', cost: 30 + c.cows * 3, cur: 'EUR', note: '' });
  (c.notes || []).forEach(([n, title]) => E({ type: 'note', date: D.add(today, n), title: tr(title), note: '' }));

  // prices and dairy products
  S().bottlePrice = c.bottlePrice; S().bottlePriceCur = 'MKD';
  if (c.hens) { st.flock = { hens: c.hens, roosters: Math.max(1, Math.round(c.hens / 20)), note: '' }; S().eggPrice = c.eggPrice; S().eggPriceCur = 'MKD'; }
  const prodId = {};
  Object.entries(c.dairy || {}).forEach(([k, d]) => {
    let p = st.products.find(x => x.id === k);
    if (!p) { p = { id: uid(), key: '', name: tr(d.name), unit: d.unit || 'kg', price: 0, cur: 'MKD', active: true }; st.products.push(p); }
    Object.assign(p, { price: d.price, active: true });
    prodId[k] = p.id;
  });
  st.products.forEach(p => { if (p.key && !c.dairy[p.key]) p.active = false; });

  // customers and their sales (with payments: some pay at once, some later, some still owe)
  const P = (name, phone) => { const p = { id: uid(), name, phone: phone || '', note: '' }; st.people.push(p); return p; };
  const sold = {};
  const sale = (item, p, n, qty, price) => {
    const e = { id: uid(), type: 'sale', item, personId: p ? p.id : null, date: ago(n), qty, price, cur: 'MKD', note: '' };
    if (item === 'milk') e.bottleSize = size;
    st.ledger.push(e); sold[item] = (sold[item] || 0) + qty;
    return e;
  };
  const pay = (p, n, amount, ref) => st.ledger.push({ id: uid(), type: 'pay', personId: p.id, date: ago(n), amount, cur: 'MKD', dir: 'in', ref: ref || undefined, note: '' });
  (c.customers || []).forEach((cu, ci) => {
    const p = P(cu.name, cu.phone);
    let owed = 0;
    for (let i = days - (ci % 3); i >= 0; i--) {
      Object.entries(cu.buys).forEach(([item, [every, qty]]) => {
        if ((i + ci) % every) return;
        const id = item === 'milk' || item === 'eggs' ? item : prodId[item];
        const price = item === 'milk' ? c.bottlePrice : item === 'eggs' ? c.eggPrice : c.dairy[item].price;
        const e = sale(id, p, i, qty, price), amt = qty * price;
        if (cu.pays === 'now') pay(p, i, amt, e.id);
        else if (cu.pays === 'weekly') { owed += amt; if (i % 7 === 0 && owed) { pay(p, i, owed); owed = 0; } }
        else if (cu.pays === 'late') { if (i > 12) pay(p, i - 3, amt, e.id); }
        else if (i % 2) pay(p, i, amt, e.id);
      });
    }
  });
  const walk = c.walkIn || {};
  for (let i = days; i >= 0; i--) {
    if (walk.milk && i % 2 === 0) sale('milk', null, i, walk.milk + (i % 3), c.bottlePrice);
    if (walk.eggs && i % 3 === 0) sale('eggs', null, i, walk.eggs, c.eggPrice);
  }
  // upcoming reservations
  (c.reservations || []).forEach(([who, inDays, item, qty, note]) => {
    const p = st.people[st.people.length - (c.customers.length - who)];
    st.reservations.push({ id: uid(), personId: p.id, date: D.add(today, inDays), item: item === 'milk' || item === 'eggs' ? item : prodId[item], qty, status: 'open', saleId: null, note: tr(note || '') });
  });

  // eggs collected every day
  if (c.hens) for (let i = days; i >= 0; i--) E({ type: 'eggs', date: ago(i), count: Math.round(c.hens * (0.68 + 0.08 * Math.sin(i / 4) + r() * 0.06)), note: '' });

  // dairy made: a bit more than was sold, every few days
  Object.entries(c.dairy || {}).forEach(([k, d]) => {
    const need = (sold[prodId[k]] || 0) * 1.15 + d.keep, times = Math.max(1, Math.floor(days / d.every));
    for (let j = 0; j < times; j++) {
      const qty = Math.max(1, Math.round(need / times));
      if (qty > 0) st.dairy.push({ id: uid(), date: ago(days - j * d.every), productId: prodId[k], qty, milkUsed: Math.round(qty * d.milkPerUnit), note: '' });
    }
  });

  // meat: an animal slaughtered, parts taken by customers
  (c.meat || []).forEach(m => {
    const b = { id: uid(), animalId: '', name: tr(m.name), date: ago(m.ago), liveKg: m.live, meatKg: m.meat, cost: m.cost || 0, cur: 'MKD', note: '' };
    st.butchers.push(b);
    m.parts.forEach(([part, kg, price, who]) => {
      const p = who == null ? null : st.people[st.people.length - (c.customers.length - who)];
      st.meatSales.push({ id: uid(), butcherId: b.id, personId: p ? p.id : null, kept: price === 0, date: ago(m.ago - 1), part, partOther: '', kg, basis: 'meat', pricePerKg: price, cur: 'MKD', note: '' });
      if (p && price) pay(p, m.ago - 2, kg * price);
    });
  });

  (c.feed || []).forEach(([n, kind, qty, unit, total, supplier, paid]) => st.feed.push({ id: uid(), date: ago(n), kind, kindOther: '', qty, unit, total, cur: 'MKD', supplier, paid, note: '' }));
  (c.misc || []).forEach(([n, kind, title, amount]) => st.misc.push({ id: uid(), kind, title: tr(title), amount, cur: 'MKD', date: ago(n), note: '' }));

  // what is in stock today: c.stock free for the shop, plus what the open reservations keep back
  const kept = id => st.reservations.filter(x => x.status === 'open' && x.item === id).reduce((n, x) => n + x.qty, 0);
  c.stock = { milk: c.stock.milk + kept('milk'), eggs: c.stock.eggs + kept('eggs') };
  Object.entries(c.dairy || {}).forEach(([k, d]) => { d.keep += kept(prodId[k]); });
  const extra = stockLiters() - c.stock.milk * size, weeks = Math.floor(days / 7);
  for (let w = weeks; w >= 1; w--) st.stockAdj.push({ id: uid(), date: ago(w * 7 - 3), item: 'milk', amount: round2(extra / (weeks + 1)), note: sq ? 'Për viçat dhe shtëpinë' : 'For the calves and the house' });
  st.stockAdj.push({ id: uid(), date: today, item: 'milk', amount: round2(stockLiters() - c.stock.milk * size), note: '' });
  if (c.hens) st.stockAdj.push({ id: uid(), date: today, item: 'eggs', amount: rawStock('eggs') - c.stock.eggs, note: sq ? 'Për shtëpi' : 'For the house' });
  Object.entries(c.dairy || {}).forEach(([k, d]) => { const id = prodId[k], left = round2(rawStock(id) - d.keep); if (left) st.stockAdj.push({ id: uid(), date: today, item: id, amount: left, note: '' }); });

  demoStorefront(Object.keys(c.dairy || {}).map(k => prodId[k]));
}

/* Storefront (storefront.js): show milk, eggs and the dairy products, at the farm's prices */
function demoStorefront(products) {
  const s = S(), sf = Store.state.storefront || (Store.state.storefront = []);
  const add = (id, price) => { if (price && !sf.some(e => e.id === id)) sf.push({ id, show: true, mode: 'all', qty: null, price, cur: 'MKD' }); };
  add('milk', s.bottlePrice);
  if (Store.state.flock && Store.state.flock.hens) add('eggs', s.eggPrice);
  products.forEach(id => { const p = Store.state.products.find(x => x.id === id); if (p) add(id, p.price); });
}

const DEMO_FARMS = {
  bjeshka: {
    size: 'small', label: 'Ferma Bjeshka', sub: ['4 cows, 22 hens, cheese and yogurt', '4 lopë, 22 pula, djathë dhe kos'],
    market: { name: 'Ferma Bjeshka', village: 'Shipkovicë', lat: 42.0335, lng: 20.916, delivers: true, delivery_fee: 100, since: 2009,
      about: ['Family dairy on the slopes of Sharr. Cows on summer pasture; white cheese made every morning.', 'Bulmetore familjare në shpatet e Sharrit. Lopë në kullotë verore; djathë i bardhë çdo mëngjes.'],
      pickup: ['Every day 16:00–19:00', 'Çdo ditë 16:00–19:00'], photo_url: 'img/farms/bjeshka.jpg', logo_url: 'img/farms/bjeshka-logo.jpg' },
    build: () => { demoClassic(); demoStorefront(['cheese', 'yogurt', 'butter']); }
  },
  lugina: {
    size: 'small', label: 'Ferma Lugina', sub: ['3 cows, 60 hens: mostly eggs', '3 lopë, 60 pula: kryesisht vezë'],
    market: { name: 'Ferma Lugina', village: 'Bogovinë', lat: 41.9235, lng: 20.9135, delivers: false, since: 2015,
      about: ['Cows and a big flock of free-range hens in the valley. Eggs collected twice a day.', 'Lopë dhe një tufë e madhe pulash të lira në luginë. Vezët mblidhen dy herë në ditë.'],
      pickup: ['Mon–Sat 8:00–12:00', 'Hën–Sht 8:00–12:00'], photo_url: 'img/farms/lugina.jpg', logo_url: 'img/farms/lugina-logo.jpg' },
    build: () => buildDemoFarm({
      seed: 11, cows: 3, bulls: 0, calves: 2, breed: ['Simental'], liters: 10, hens: 60, bottlePrice: 55, eggPrice: 9,
      dairy: { yogurt: { price: 110, every: 3, milkPerUnit: 1, keep: 4 } },
      customers: [
        { name: 'Market Vita', phone: '044 310 220', buys: { eggs: [2, 30], milk: [1, 6] }, pays: 'weekly' },
        { name: 'Fatmire Ademi', phone: '070 455 812', buys: { milk: [1, 4], eggs: [4, 10] }, pays: 'now' },
        { name: 'Petrit Rexhepi', buys: { eggs: [4, 20], yogurt: [6, 2], milk: [2, 4] }, pays: 'sometimes' },
        { name: 'Furra Naimi', phone: '071 600 431', buys: { eggs: [3, 30] }, pays: 'late' }
      ],
      walkIn: { milk: 4, eggs: 10 },
      reservations: [[0, 1, 'eggs', 30], [3, 2, 'eggs', 30, ['For the weekend baking', 'Për pjekjet e fundjavës']], [1, 4, 'milk', 6]],
      sick: [[20, ['Coughing', 'Kollitet'], 6, [['Syrup, 5 days', 'Shurup, 5 ditë'], 900]]],
      notes: [[3, ['Buy layer feed', 'Bli ushqim për pulat']]],
      feed: [[50, 'hay', 40, 'bale', 6000, 'Fatmir', true], [30, 'chicken', 8, 'sack', 7200, 'Agrokoop', true], [9, 'chicken', 6, 'sack', 5400, 'Agrokoop', false], [20, 'concentrate', 4, 'sack', 3800, 'Agrokoop', true]],
      misc: [[14, 'expense', ['New egg trays', 'Pjata të reja për vezë'], 2400]],
      stock: { milk: 6, eggs: 120 }
    })
  },
  kopshti: {
    size: 'small', label: 'Kopshti i Nënës', sub: ['2 cows, 12 hens, yogurt and vegetables', '2 lopë, 12 pula, kos dhe perime'],
    market: { name: 'Kopshti i Nënës', village: 'Bërvenicë', lat: 41.9685, lng: 20.981, delivers: false, since: 2011,
      about: ['Vegetable garden and a few cows by the Vardar. Vegetables picked the day you collect.', 'Kopsht perimesh dhe disa lopë pranë Vardarit. Perime të vjela ditën që i merr.'],
      pickup: ['Every day 7:00–11:00', 'Çdo ditë 7:00–11:00'], photo_url: 'img/farms/kopshti.jpg', logo_url: 'img/farms/kopshti-logo.jpg',
      others: [{ type: 'veg', name: ['Tomatoes', 'Domate'], unit: 'kg', price: 60 }, { type: 'veg', name: ['Peppers', 'Speca'], unit: 'kg', price: 70 }, { type: 'veg', name: ['Potatoes, 5 kg bag', 'Patate, thes 5 kg'], unit: ['bag', 'thes'], price: 150 }] },
    build: () => buildDemoFarm({
      seed: 23, cows: 2, bulls: 0, calves: 1, breed: ['Simental'], liters: 10, hens: 12, bottlePrice: 60, eggPrice: 10,
      dairy: { yogurt: { price: 100, every: 2, milkPerUnit: 1, keep: 3 }, kajmak: { price: 600, every: 7, milkPerUnit: 8, keep: 1 } },
      customers: [
        { name: 'Shpresa Limani', phone: '070 233 901', buys: { milk: [1, 3], yogurt: [3, 1] }, pays: 'now' },
        { name: 'Arben Qazimi', buys: { milk: [2, 4], eggs: [5, 10] }, pays: 'sometimes' },
        { name: 'Dyqani Te Ura', phone: '075 118 440', buys: { yogurt: [2, 4], kajmak: [7, 1] }, pays: 'weekly' }
      ],
      walkIn: { milk: 2 },
      reservations: [[0, 1, 'milk', 2], [2, 3, 'kajmak', 1, ['For Sunday', 'Për të dielën']]],
      sick: [[12, ['Not eating well', 'Nuk ha mirë'], 3, null]],
      feed: [[40, 'hay', 25, 'bale', 3750, 'Fatmir', true], [15, 'bran', 3, 'sack', 1800, 'Mulliri', true]],
      misc: [[22, 'income', ['Sold tomato seedlings', 'Shita fidane domatesh'], 3000], [8, 'expense', ['Irrigation pipe', 'Gyp për ujitje'], 1900]],
      stock: { milk: 3, eggs: 18 }
    })
  },
  sharri: {
    size: 'medium', label: 'Bulmeti i Sharrit', sub: ['14 cows, a bull, 30 hens, cheese and kashkaval', '14 lopë, një dem, 30 pula, djathë dhe kaçkavall'],
    market: { name: 'Bulmeti i Sharrit', village: 'Poroj', lat: 42.0312, lng: 20.9925, delivers: true, delivery_fee: 100, since: 1998,
      about: ['Dairy known for aged kashkaval. Three generations of cheese makers.', 'Bulmetore e njohur për kaçkavallin e regjur. Tre breza djathëbërësish.'],
      pickup: ['Every day 9:00–18:00', 'Çdo ditë 9:00–18:00'], photo_url: 'img/farms/sharri.jpg', logo_url: 'img/farms/sharri-logo.jpg' },
    build: () => buildDemoFarm({
      seed: 37, cows: 14, bulls: 1, calves: 5, breed: ['Simental', 'Holshtajn'], liters: 17, hens: 30, bottlePrice: 60, eggPrice: 10,
      dairy: {
        cheese: { price: 420, every: 2, milkPerUnit: 8, keep: 12 },
        kashkaval: { name: ['Kashkaval', 'Kaçkavall'], unit: 'kg', price: 680, every: 5, milkPerUnit: 10, keep: 18 },
        yogurt: { price: 120, every: 2, milkPerUnit: 1, keep: 6 },
        butter: { price: 600, every: 10, milkPerUnit: 20, keep: 2 }
      },
      customers: [
        { name: 'Restorant Arbëria', phone: '044 501 300', buys: { cheese: [3, 6], kashkaval: [7, 4], milk: [2, 10] }, pays: 'weekly' },
        { name: 'Market Ditari', phone: '044 220 118', buys: { milk: [1, 24], yogurt: [2, 10], eggs: [3, 30] }, pays: 'weekly' },
        { name: 'Hotel Teuta', phone: '072 330 990', buys: { milk: [2, 16], butter: [10, 2], cheese: [5, 4] }, pays: 'late' },
        { name: 'Agim Krasniqi', phone: '070 123 456', buys: { milk: [2, 3], cheese: [7, 1] }, pays: 'sometimes' },
        { name: 'Drita Shehu', buys: { milk: [3, 4], eggs: [6, 10] }, pays: 'now' },
        { name: 'Ilir Hoxha', buys: { kashkaval: [10, 2] }, pays: 'now' },
        { name: 'Besa (dyqani)', phone: '071 222 333', buys: { milk: [1, 10], yogurt: [3, 6] }, pays: 'sometimes' },
        { name: 'Valon Berisha', phone: '070 777 152', buys: { cheese: [6, 2], milk: [4, 4] }, pays: 'late' },
        { name: 'Mlekara Pollogu', phone: '044 480 200', buys: { milk: [1, 60] }, pays: 'weekly' }
      ],
      walkIn: { milk: 6, eggs: 10 },
      reservations: [[0, 1, 'cheese', 6], [2, 2, 'milk', 16], [5, 4, 'kashkaval', 3, ['For a wedding', 'Për një dasmë']], [1, 1, 'eggs', 30], [3, 6, 'milk', 8]],
      sick: [[4, ['Mastitis', 'Mastit'], 0, [['Antibiotic, 5 days', 'Antibiotik, 5 ditë'], 1800]], [33, ['Limping, back leg', 'Çalon nga këmba e pasme'], 7, null], [18, ['Fever after calving', 'Temperaturë pas lindjes'], 4, [['Injection', 'Injeksion'], 1200]]],
      notes: [[2, ['Vet comes for pregnancy checks', 'Vjen veterineri për kontroll barre']], [6, ['Take kashkaval to the fair', 'Çoje kaçkavallin në panair']]],
      meat: [{ name: ['Old cow Sorra', 'Lopa e vjetër Sorra'], ago: 26, live: 520, meat: 260, cost: 3000,
        parts: [['hindQuarter', 70, 460, 0], ['frontQuarter', 65, 400, 3], ['minced', 40, 380, 7], ['ribs', 25, 380, null], ['mixed', 30, 0, null]] }],
      feed: [[55, 'hay', 150, 'bale', 22500, 'Fatmir', true], [42, 'silage', 8, 't', 36000, 'Agrokoop', true], [30, 'concentrate', 20, 'sack', 19000, 'Agrokoop', true],
        [21, 'corn', 2, 't', 29000, 'Agrokoop', true], [10, 'hay', 120, 'bale', 18000, 'Fatmir', false], [6, 'chicken', 4, 'sack', 3600, 'Agrokoop', true], [3, 'salt', 10, 'pc', 1500, 'Agrokoop', true]],
      misc: [[28, 'expense', ['Cheese cloths and moulds', 'Pëlhura dhe kallëpe për djathë'], 5400], [15, 'expense', ['Fuel for the tractor', 'Naftë për traktorin'], 4200], [9, 'income', ['Sold a calf', 'Shita një viç'], 21000]],
      stock: { milk: 30, eggs: 60 }
    })
  },
  dielli: {
    size: 'large', label: 'Ferma Dielli', sub: ['38 cows, 2 bulls, 10 calves, milk for the dairy', '38 lopë, 2 dema, 10 viça, qumësht për mlekarën'],
    market: { name: 'Ferma Dielli', village: 'Jegunovcë', lat: 42.074, lng: 21.123, delivers: true, delivery_fee: 80, since: 2020,
      about: ['Farm with 38 cows. Fresh milk every day, cream and a weekly milk round for families.', 'Fermë me 38 lopë. Qumësht i freskët çdo ditë, ajkë dhe qumësht javor për familjet.'],
      pickup: ['Every day 17:00–20:00', 'Çdo ditë 17:00–20:00'], photo_url: 'img/farms/fusha.jpg', logo_url: 'img/farms/dielli-logo.jpg' },
    build: () => buildDemoFarm({
      seed: 53, cows: 38, bulls: 2, calves: 10, breed: ['Holshtajn', 'Holshtajn', 'Simental'], liters: 21, hens: 0, bottlePrice: 58, eggPrice: 0,
      dairy: {
        kajmak: { price: 600, every: 3, milkPerUnit: 8, keep: 6 },
        cheese: { price: 380, every: 3, milkPerUnit: 8, keep: 20 },
        yogurt: { price: 110, every: 2, milkPerUnit: 1, keep: 12 }
      },
      customers: [
        { name: 'Mlekara Tetova', phone: '044 400 100', buys: { milk: [1, 340] }, pays: 'weekly' },
        { name: 'Market Ramstore', phone: '044 612 400', buys: { milk: [1, 40], yogurt: [2, 20], kajmak: [3, 4] }, pays: 'weekly' },
        { name: 'Restorant Dielli', phone: '070 880 212', buys: { milk: [2, 20], cheese: [4, 8], kajmak: [4, 2] }, pays: 'weekly' },
        { name: 'Shkolla "Naim Frashëri"', phone: '044 355 600', buys: { milk: [1, 30] }, pays: 'late' },
        { name: 'Pekara Lira', phone: '071 310 055', buys: { milk: [2, 25], cheese: [7, 5] }, pays: 'weekly' },
        { name: 'Familja Selimi', buys: { milk: [7, 7] }, pays: 'now' },
        { name: 'Familja Rexhepi', buys: { milk: [7, 7], yogurt: [7, 2] }, pays: 'now' },
        { name: 'Familja Asani', phone: '070 515 233', buys: { milk: [7, 14] }, pays: 'sometimes' },
        { name: 'Ardian Mustafa', buys: { cheese: [10, 3], kajmak: [10, 1] }, pays: 'now' },
        { name: 'Hotel Bistra', phone: '042 330 330', buys: { milk: [3, 30], kajmak: [5, 3], cheese: [5, 6] }, pays: 'late' },
        { name: 'Kafe Era', buys: { milk: [1, 8] }, pays: 'weekly' },
        { name: 'Florim Iseini', phone: '075 900 404', buys: { milk: [2, 6], yogurt: [4, 2] }, pays: 'sometimes' }
      ],
      walkIn: { milk: 15 },
      reservations: [[0, 1, 'milk', 340], [5, 1, 'milk', 7], [6, 1, 'milk', 7], [9, 3, 'cheese', 10, ['For the hotel’s wedding weekend', 'Për dasmën në hotel']], [1, 2, 'kajmak', 5], [3, 1, 'milk', 30]],
      sick: [[3, ['Mastitis', 'Mastit'], 0, [['Antibiotic, 5 days', 'Antibiotik, 5 ditë'], 1800]], [9, ['Mastitis', 'Mastit'], 5, [['Antibiotic, 5 days', 'Antibiotik, 5 ditë'], 1800]],
        [25, ['Limping', 'Çalon'], 8, [['Hoof trimming', 'Pastrim thundrash'], 2500]], [40, ['Diarrhoea (calf)', 'Diarre (viç)'], 3, [['Electrolytes', 'Elektrolite'], 700]], [14, ['Low milk, checked', 'Pak qumësht, u kontrollua'], 2, null]],
      notes: [[1, ['Milk tank service', 'Servis i tankut të qumështit']], [4, ['Vet: pregnancy checks for 6 cows', 'Veterineri: kontroll barre për 6 lopë']], [8, ['Silage delivery', 'Vjen silazhi']]],
      meat: [
        { name: ['Bull Kuqo', 'Demi Kuqo'], ago: 34, live: 640, meat: 350, cost: 3500, parts: [['half', 175, 450, 2], ['hindQuarter', 85, 470, 8], ['frontQuarter', 70, 410, 4], ['mixed', 20, 0, null]] },
        { name: ['Young bull Toni', 'Demi i ri Toni'], ago: 12, live: 480, meat: 255, cost: 3000, parts: [['hindQuarter', 64, 480, 9], ['frontQuarter', 60, 420, 1], ['minced', 50, 390, 2], ['ribs', 30, 400, null], ['loin', 20, 650, 8]] }
      ],
      feed: [[58, 'silage', 30, 't', 135000, 'Agrokoop', true], [50, 'hay', 400, 'bale', 60000, 'Fatmir', true], [44, 'concentrate', 60, 'sack', 57000, 'Agrokoop', true],
        [35, 'corn', 6, 't', 87000, 'Agrokoop', true], [28, 'hay', 300, 'bale', 45000, 'Fatmir', true], [20, 'concentrate', 60, 'sack', 57000, 'Agrokoop', true],
        [14, 'straw', 200, 'bale', 16000, 'Fatmir', true], [7, 'silage', 25, 't', 112500, 'Agrokoop', false], [5, 'salt', 30, 'pc', 4500, 'Agrokoop', true], [2, 'concentrate', 40, 'sack', 38000, 'Agrokoop', false]],
      misc: [[30, 'expense', ['Wages, 2 workers', 'Rroga, 2 punëtorë'], 60000], [27, 'expense', ['Electricity (milking machine, cooling)', 'Rryma (mjelësja, ftohja)'], 18500],
        [20, 'expense', ['Milking machine repair', 'Riparim i mjelëses'], 9000], [16, 'income', ['Sold 2 calves', 'Shita 2 viça'], 42000], [10, 'expense', ['Fuel', 'Naftë'], 11000], [1, 'expense', ['Wages, 2 workers', 'Rroga, 2 punëtorë'], 60000]],
      stock: { milk: 60, eggs: 0 }
    })
  }
};

/* Fill an empty farm with one of the example farms (key of DEMO_FARMS) */
function loadDemoData(key) {
  if (!key) { const q = new URLSearchParams(location.search).get('demo'); key = q && DEMO_FARMS[q] ? q : 'bjeshka'; }
  (DEMO_FARMS[key] || DEMO_FARMS.bjeshka).build();
  demoDraft(DEMO_FARMS[key] ? key : 'bjeshka');
}

/* The shop profile the Ferma Market form starts from (market.js), texts in the app's language */
function demoDraft(key) {
  const f = DEMO_FARMS[key], sq = S().lang !== 'en', tr = x => (Array.isArray(x) ? x[sq ? 1 : 0] : x);
  const m = Object.assign({}, f.market, { about: tr(f.market.about), pickup: tr(f.market.pickup) });
  if (m.others) m.others = m.others.map(o => ({ type: o.type, name: tr(o.name), unit: tr(o.unit), price: o.price }));
  S().marketDraft = m;
  return m;
}

Object.assign(L, {
  demo_pick: ['Which example farm?', 'Cila fermë shembull?'],
  demo_small: ['Small', 'E vogël'], demo_medium: ['Medium', 'E mesme'], demo_large: ['Large', 'E madhe']
});
// Settings → "Fill with examples": pick one of the 5 farms
Actions['set.demo'] = () => openChooser(t('demo_pick'), Object.entries(DEMO_FARMS).map(([key, f]) => ({
  icon: f.size === 'large' ? 'cow' : f.size === 'medium' ? 'cheese' : 'home',
  color: f.size === 'large' ? 'var(--c-milk)' : f.size === 'medium' ? 'var(--c-dairy)' : 'var(--good)',
  label: f.label + ' · ' + t('demo_' + f.size), sub: f.sub[S().lang === 'en' ? 0 : 1],
  run: () => { Sheets.close(); if (hasAnyData()) return; loadDemoData(key); Store.save(); App.refresh(); toast(t('demoLoaded')); }
})));
