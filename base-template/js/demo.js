'use strict';
/* Example data, only loaded when someone taps "Fill with examples" in Settings on an empty app. */

function loadDemoData() {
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
