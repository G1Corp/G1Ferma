'use strict';
/* Apply actions: turns the actions the chat confirmed (the n8n answer, after the farmer's edits)
   into normal Ferma records, exactly like the forms would save them, then calls Store.save().

     const r = await FermaActions.apply(actions, { source: 'chat', transcript });
     // → { ok: true, undo }  or throws Error('reason the farmer can read')

   All or nothing: if one action is wrong (unknown cow, meat already sold…), nothing is saved.
   undo() takes back exactly what this save added or changed, even if other things were saved since.
   Action types and fields: prompts/farm-log.schema.json. Interface: docs/chat-integration.md.
   Owner: Person 4. */

Object.assign(L, {
  fa_unknownType: ['This kind of entry is not known: {t}', 'Ky lloj shënimi nuk njihet: {t}'],
  fa_unknownAnimal: ['The animal is not in the list. Tap the line and choose it.', 'Kafsha nuk është në listë. Prek rreshtin dhe zgjidhe.'],
  fa_badReservationRepeat: ['Choose a valid start date and 1 to 120 months for the weekly reservation.',
    'Zgjidh një datë fillimi të vlefshme dhe 1 deri në 120 muaj për rezervimin javor.'],
  fa_milkingCowOnly: ['Choose a cow for this milking.', 'Zgjidh një lopë për këtë mjelje.'],
  fa_unknownPerson: ['The person is not in the list. Tap the line and choose who.', 'Personi nuk është në listë. Prek rreshtin dhe zgjidh kush.'],
  fa_needPerson: ['Who was it? Tap the line and choose.', 'Kush ishte? Prek rreshtin dhe zgjidh.'],
  fa_unknownProduct: ['This product is not in the list. Add it in Produce → Dairy first.', 'Ky produkt nuk është në listë. Shtoje fillimisht te Prodhimi → Bulmeti.'],
  fa_unknownMeat: ['Which slaughtered animal is the meat from? Tap the line.', 'Nga cila kafshë e therur është mishi? Prek rreshtin.'],
  fa_badNumber: ['A number is missing or wrong ({f}). Tap the line to fix it.', 'Mungon ose është gabim një numër ({f}). Prek rreshtin për ta ndrequr.'],
  fa_missing: ['Something is missing ({f}). Tap the line to add it.', 'Mungon diçka ({f}). Prek rreshtin për ta shtuar.'],
  fa_nothing: ['There is nothing to save.', 'Nuk ka asgjë për të ruajtur.']
});

const FermaActions = (() => {
  const CURS = ['MKD', 'EUR'];

  /* ---------- small checks; each throws a message the farmer can read ---------- */
  const fail = (key, vars) => { throw new Error(t(key, vars)); };
  const day = d => (D.valid(d) ? d : D.today());
  const cur = c => (CURS.includes(c) ? c : S().cur);
  const text = s => (s == null ? '' : String(s).trim());
  const num = (v, field, opts) => {
    opts = opts || {};
    if (v == null || v === '') { if (opts.optional) return 0; fail('fa_badNumber', { f: field }); }
    const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
    if (!isFinite(n) || n < 0 || (opts.positive && !(n > 0))) fail('fa_badNumber', { f: field });
    return opts.whole ? Math.round(n) : round2(n);
  };
  const need = (s, field) => { const v = text(s); if (!v) fail('fa_missing', { f: field }); return v; };
  const animal = (id, required) => {
    if (!id) { if (required) fail('fa_unknownAnimal'); return null; }
    const a = animalById(id);
    if (!a) fail('fa_unknownAnimal');
    return a;
  };
  const isItem = item => item === 'milk' || item === 'eggs' || !!productById(item);
  const sameName = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

  /* ---------- one save = one transaction: everything it adds or changes is written down ---------- */
  function transaction() {
    const added = [];    // [collection, id]
    const changed = [];  // [object, key, old value, had key]
    return {
      add(coll, rec) { Store.state[coll].push(rec); added.push([coll, rec.id]); return rec; },
      set(obj, key, val) { changed.push([obj, key, obj[key], key in obj]); obj[key] = val; },
      rollback() {
        for (const [obj, key, old, had] of changed.reverse()) { if (had) obj[key] = old; else delete obj[key]; }
        for (const [coll, id] of added.reverse()) Store.state[coll] = Store.state[coll].filter(r => r.id !== id);
        changed.length = 0; added.length = 0;
      }
    };
  }

  /* person by id, or by the new name the chat sent (made once per save, reused if the name exists) */
  function personOf(a, tx, required) {
    if (a.personId) {
      if (!personById(a.personId)) fail('fa_unknownPerson');
      return a.personId;
    }
    const name = text(a.newPerson);
    if (!name) { if (required) fail('fa_needPerson'); return null; }
    const same = Store.state.people.find(p => sameName(p.name, name));
    if (same) return same.id;
    return tx.add('people', { id: uid(), name, phone: '', note: '' }).id;
  }

  /* money paid on the spot for a sale: a payment linked to it, like the "Paid now" field in the forms */
  function paidNow(tx, a, personId, total, refId, c, date) {
    const paid = num(a.paid, 'paid', { optional: true });
    if (!(paid > 0) || !personId) return;
    tx.add('ledger', { id: uid(), type: 'pay', personId, date, amount: round2(paid), cur: c, dir: 'in', ref: refId, note: '' });
  }

  const event = (tx, fields) => tx.add('events', Object.assign({ id: uid(), note: '' }, fields));

  /* ---------- one handler per action type, writing the same shape as the forms ---------- */
  const H = {
    milking(a, tx) {
      const an = a.animalId ? animal(a.animalId) : null;
      if (an && an.type !== 'cow') fail('fa_milkingCowOnly');
      // no session said = a record for the whole day (prompts/farm-log.md): keep it empty, don't guess from the clock
      const session = a.session === 'morning' || a.session === 'evening' ? a.session : '';
      event(tx, { type: 'milking', date: day(a.date), session, unit: 'L', liters: num(a.liters, 'liters', { positive: true }), animalId: an ? an.id : '' });
    },

    eggs(a, tx) {
      event(tx, { type: 'eggs', date: day(a.date), count: num(a.count, 'count', { positive: true, whole: true }) });
    },

    sale(a, tx) {
      const item = text(a.item) || 'milk';
      if (!isItem(item)) fail('fa_unknownProduct');
      const info = itemInfo(item);
      const personId = personOf(a, tx, false);
      const qty = num(a.qty, 'qty', { positive: true, whole: info.whole });
      // same stock check as the Sales form: never sell more than we have.
      // Earlier records in this same save already count ("collected 30 eggs, sold 20").
      const have = itemStock(item);
      if (qty > have + 1e-9) {
        fail(item === 'milk' ? 'notEnoughBottles' : 'notEnoughOf', { n: fmtNum(have, 2), w: unitWord(info.unit, have), x: info.name.toLowerCase() });
      }
      // price null = the price from Settings / the product
      const hasPrice = a.price != null && a.price !== '';
      const price = hasPrice ? num(a.price, 'price', { optional: true }) : info.price || 0;
      const c = hasPrice ? cur(a.cur) : (info.cur || cur(a.cur));
      const e = tx.add('ledger', { id: uid(), type: 'sale', item, qty, price, cur: c, personId, date: day(a.date), note: '' });
      if (item === 'milk') e.bottleSize = bottleSize();
      paidNow(tx, a, personId, saleTotal(e), e.id, c, e.date);
    },

    payment(a, tx) {
      tx.add('ledger', { id: uid(), type: 'pay', personId: personOf(a, tx, true), date: day(a.date), dir: a.dir === 'out' ? 'out' : 'in', amount: num(a.amount, 'amount', { positive: true }), cur: cur(a.cur), note: '' });
    },

    dairy(a, tx) {
      if (!productById(a.productId)) fail('fa_unknownProduct');
      const milkUsed = num(a.milkUsed, 'milkUsed', { optional: true });
      // same check as the dairy form: the milk must be in stock (a milking earlier in this save counts)
      const have = Math.max(0, stockLiters());
      if (milkUsed > have + 1e-9) fail('notEnoughMilk', { l: fmtNum(have, 1) });
      tx.add('dairy', { id: uid(), productId: a.productId, date: day(a.date), qty: num(a.qty, 'qty', { positive: true }), milkUsed, note: '' });
    },

    feed(a, tx) {
      const k = text(a.kind).toLowerCase();
      const known = FEED_TYPES.includes(k) && k !== 'other';
      let unit = text(a.unit).toLowerCase().replace(/s$/, '');
      unit = { ton: 't', tonne: 't', kilo: 'kg', kilogram: 'kg', bag: 'sack' }[unit] || unit;
      tx.add('feed', {
        id: uid(), date: day(a.date), kind: known ? k : 'other', kindOther: known ? '' : (text(a.kindOther) || (k === 'other' ? '' : text(a.kind))),
        qty: num(a.qty, 'qty', { optional: true }) || '', unit: FEED_UNITS.includes(unit) ? unit : 'kg',
        total: num(a.total, 'total', { optional: true }), cur: cur(a.cur), supplier: text(a.supplier), paid: a.paid !== false, note: ''
      });
    },

    expense(a, tx) { misc(a, tx, 'expense'); },
    income(a, tx) { misc(a, tx, 'income'); },

    note(a, tx) {
      event(tx, { type: 'note', date: day(a.date), title: need(a.title, 'title') });
    },

    slaughter(a, tx) {
      const an = a.animalId ? animal(a.animalId) : null;
      if (!an && !text(a.name)) fail('fa_missing', { f: 'name' });
      const liveKg = num(a.liveKg, 'liveKg', { optional: true }), meatKg = num(a.meatKg, 'meatKg', { optional: true });
      if (liveKg && meatKg && meatKg > liveKg) fail('meatMoreThanLive');
      tx.add('butchers', {
        id: uid(), animalId: an ? an.id : '', name: an ? '' : text(a.name), date: day(a.date),
        liveKg: liveKg || '', meatKg: meatKg || '', cost: num(a.cost, 'cost', { optional: true }) || '', cur: cur(a.cur), note: text(a.note)
      });
      if (an && an.status !== 'slaughtered') tx.set(an, 'status', 'slaughtered');
    },

    meatSale(a, tx) { meat(a, tx, false); },
    meatKept(a, tx) { meat(a, tx, true); },

    sickness(a, tx) {
      const an = animal(a.animalId, true);
      event(tx, { type: 'sickness', date: day(a.date), animalId: an.id, what: need(a.what, 'what'), endDate: D.valid(a.endDate) ? a.endDate : '' });
    },

    breeding(a, tx) {
      const an = animal(a.animalId, true);
      const method = a.method === 'ai' ? 'ai' : 'natural';
      const bull = method === 'natural' && a.bullId ? animal(a.bullId) : null;
      event(tx, { type: 'breeding', date: day(a.date), animalId: an.id, method, bullId: bull ? bull.id : '', status: 'waiting', birthDate: '' });
    },

    vet(a, tx) {
      const an = a.animalId ? animal(a.animalId) : null;
      event(tx, {
        type: 'vet', date: day(a.date), kind: ['visit', 'med', 'vaccine'].includes(a.kind) ? a.kind : 'visit', animalId: an ? an.id : '',
        what: need(a.what, 'what'), meds: text(a.meds), cost: num(a.cost, 'cost', { optional: true }) || '', cur: cur(a.cur)
      });
    },

    reservation(a, tx) {
      const item = text(a.item) || 'milk';
      if (!isItem(item)) fail('fa_unknownProduct');
      const dates = a.repeatMonths == null ? [day(a.date)] : weeklyReservationDates(a.date, a.repeatMonths);
      if (!dates.length) fail('fa_badReservationRepeat');
      const qty = num(a.qty, 'qty', { positive: true, whole: itemInfo(item).whole });
      const personId = personOf(a, tx, true);
      for (const date of dates) {
        tx.add('reservations', { id: uid(), personId, date, item, qty, status: 'open', saleId: null, note: text(a.note) });
      }
    },

    // "we have 10 bottles now": the difference to what the app counted goes in as a stock correction
    stockCount(a, tx) {
      const item = text(a.item) || 'milk';
      if (!isItem(item)) fail('fa_unknownProduct');
      const want = num(a.qty, 'qty', { whole: itemInfo(item).whole });
      const diff = item === 'milk' ? stockLiters() - want * bottleSize() : rawStock(item) - want;
      if (Math.abs(diff) > 1e-6) tx.add('stockAdj', { id: uid(), date: day(a.date), item, amount: round2(diff), note: text(a.note) });
    },

    animal(a, tx) {
      const type = ['cow', 'bull', 'calf'].includes(a.animalType) ? a.animalType : 'cow';
      const mother = a.motherId ? animal(a.motherId) : null, father = a.fatherId ? animal(a.fatherId) : null;
      const name = need(a.name, 'name');
      const paid = num(a.purchaseCost, 'purchaseCost', { optional: true, positive: true });
      const due = num(a.purchaseDue, 'purchaseDue', { optional: true, positive: true });
      const purchase = paid || due ? { bought: true, buyPrice: paid || null, cur: cur(a.cur), buyDate: day(a.date) } : {};
      tx.add('animals', {
        id: uid(), type, name, tag: text(a.tag), birthDate: D.valid(a.birthDate) ? a.birthDate : '',
        breed: text(a.breed), sex: type === 'calf' ? (a.sex === 'm' ? 'm' : 'f') : type === 'bull' ? 'm' : 'f',
        motherId: mother ? mother.id : '', fatherId: father ? father.id : '', status: 'active', notes: text(a.notes || a.note), ...purchase
      });
      if (due) {
        tx.add('ledger', {
          id: uid(), type: 'purchaseDebt', personId: personOf(a, tx, true),
          date: day(a.date), amount: due,
          cur: cur(a.cur), title: t('chat_animalPurchase', { name })
        });
      }
    },

    flockCount(a, tx) {
      const f = Store.state.flock;
      tx.set(f, 'hens', num(a.hens, 'hens', { whole: true }));
      tx.set(f, 'roosters', num(a.roosters, 'roosters', { whole: true }));
    },

    person(a, tx) {
      const name = need(a.name, 'name');
      const same = Store.state.people.find(p => sameName(p.name, name));
      if (same) { if (text(a.phone) && !same.phone) tx.set(same, 'phone', text(a.phone)); return; }
      tx.add('people', { id: uid(), name, phone: text(a.phone), note: text(a.note) });
    },

    priceChange(a, tx) {
      const item = text(a.item);
      if (!isItem(item)) fail('fa_unknownProduct');
      if (D.valid(a.date) && a.date > D.today()) fail('dateInFuture');
      const price = num(a.price, 'price', { positive: true });
      if (!(price > 0)) fail('fa_badNumber', { f: 'price' });
      const currency = cur(a.cur);
      if (item === 'milk' || item === 'eggs') {
        const key = item === 'milk' ? 'bottlePrice' : 'eggPrice';
        tx.set(S(), key, price);
        tx.set(S(), key + 'Cur', currency);
      } else {
        const product = productById(item);
        tx.set(product, 'price', price);
        tx.set(product, 'cur', currency);
      }
    },

    product(a, tx) {
      const name = need(a.name, 'name');
      if (Store.state.products.some(p => sameName(productName(p), name))) return;  // already there
      tx.add('products', { id: uid(), key: '', name, unit: ['kg', 'L', 'pc', 'jar'].includes(a.unit) ? a.unit : 'kg', price: num(a.price, 'price', { optional: true }), cur: cur(a.cur), active: true });
    }
  };

  function misc(a, tx, kind) {
    tx.add('misc', { id: uid(), kind, title: need(a.title, 'title'), amount: num(a.amount, 'amount', { positive: true }), cur: cur(a.cur), date: day(a.date), note: '' });
  }

  /* a part sold or kept from a slaughtered animal, with the same checks as the meat form */
  function meat(a, tx, kept) {
    const b = byId('butchers', a.butcherId);
    if (!b) fail('fa_unknownMeat');
    const part = MEAT_PARTS.includes(a.part) ? a.part : 'other';
    const taken = meatTaken(b.id);  // includes pieces added earlier in this same save
    const side = MEAT_PAIRED.includes(part) ? (['L', 'R', 'both'].includes(a.side) ? a.side : meatGuessSide(part, taken)) : '';
    const x = meatClash(meatPieces(part, side), taken);
    if (x) {
      const [p, sd] = x.piece.split(':');
      fail('partTaken', { p: meatPieceName(p, sd || '', x.sale.partOther), who: meatBuyer(x.sale), date: fmtDate(x.sale.date, 'short') });
    }
    if (!(b.meatKg > 0)) fail('needMeatWeight');
    const s = {
      id: uid(), butcherId: b.id, kept, personId: null, part, partOther: part === 'other' ? text(a.partOther) : '', side,
      date: day(a.date), kg: num(a.kg, 'kg', { positive: true }), basis: a.basis === 'live' && MEAT_BY_WEIGHT[part] && b.liveKg > 0 ? 'live' : 'meat',
      pricePerKg: 0, cur: cur(a.cur), note: text(a.note)
    };
    const left = meatKgLeft(b);
    if (left != null && meatKgOf(s, b) > left + MEAT_EPS) fail('tooMuchKg', { kg: fmtNum(left, 1) });
    if (!kept) {
      s.personId = personOf(a, tx, false);
      s.pricePerKg = num(a.pricePerKg, 'pricePerKg', { positive: true });
    }
    tx.add('meatSales', s);
    if (!kept) paidNow(tx, a, s.personId, meatTotal(s), s.id, s.cur, s.date);
  }

  function apply(actions, meta) {
    if (!Array.isArray(actions) || !actions.length) fail('fa_nothing');
    const tx = transaction();
    try {
      // people and products first, so a sale in the same message can use them
      const first = a => (a && (a.type === 'person' || a.type === 'product') ? 0 : 1);
      const list = actions.map((a, i) => ({ a, i })).sort((x, y) => first(x.a) - first(y.a) || x.i - y.i);
      for (const { a } of list) {
        const h = a && Object.prototype.hasOwnProperty.call(H, a.type) ? H[a.type] : null;
        if (!h) fail('fa_unknownType', { t: a && a.type });
        h(a, tx);
      }
    } catch (e) {
      tx.rollback();
      throw e;
    }
    Store.save();
    return { ok: true, source: (meta && meta.source) || 'chat', undo() { tx.rollback(); Store.save(); } };
  }

  return { apply, types: Object.keys(H) };
})();

window.FermaActions = FermaActions;
