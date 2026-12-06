'use strict';
/* Sales tab: bottle price, stock, the people we sell to, what they got, what they paid, who owes whom. */

function balanceBadge(b) {
  if (b > 0) return '<span class="badge red">' + esc(t('owesUs', { a: fmtMoney(b) })) + '</span>';
  if (b < 0) return '<span class="badge blue">' + esc(t('weOweThem', { a: fmtMoney(-b) })) + '</span>';
  return '<span class="badge soft">' + esc(t('settled')) + '</span>';
}

const itemIc = inf => '<span class="row-ic" style="--c:' + inf.color + '">' + icon(inf.icon) + '</span>';
// "Milk · 3 bottles", "Cheese · 2.5 kg"
const whatText = (item, qty) => { const inf = itemInfo(item); return inf.name + ' · ' + qtyText(qty, inf.unit); };

function payRow(e, showWho) {
  const out = e.dir === 'out';
  const title = showWho ? personName(e.personId) : t(out ? 'wePaidThem' : 'theyPaidUs');
  const sub = fmtDate(e.date, 'short') + (showWho ? ' · ' + t(out ? 'wePaidThem' : 'theyPaidUs') : '') + (e.note ? ' · ' + e.note : '');
  return '<button class="row" data-act="pay.edit" data-id="' + e.id + '"><span class="row-ic" style="--c:var(--good)">' + icon('coin') + '</span>' +
    '<span class="row-main"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' +
    '<span class="row-end ' + (out ? '' : 'good') + '">' + (out ? '−' : '+') + esc(fmtMoney(e.amount, e.cur)) + '</span>' + icon('chev', 'row-chev') + '</button>';
}
// one sale; showWho = list of everybody (title is the buyer), otherwise the buyer's own page (title is what was sold)
function saleRow(e, showWho) {
  const inf = itemInfo(e.item);
  const who = e.personId ? personName(e.personId) : t('cashSale');
  const title = showWho ? who : whatText(e.item, e.qty);
  const sub = fmtDate(e.date, 'short') + ' · ' + (showWho ? whatText(e.item, e.qty) : fmtNum(e.qty, 2)) + ' × ' + fmtMoney(e.price, e.cur, true) + (e.note ? ' · ' + e.note : '');
  return '<button class="row" data-act="sale.edit" data-id="' + e.id + '">' + itemIc(inf) +
    '<span class="row-main"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' +
    '<span class="row-end">' + esc(fmtMoney(saleTotal(e), e.cur)) + '</span>' + icon('chev', 'row-chev') + '</button>';
}
const ledgerRow = e => (isSale(e) ? saleRow(e, true) : payRow(e, true));
function ledgerRowPerson(e) {
  if (e.type === 'purchaseDebt') {
    return '<div class="row"><span class="row-ic">' + icon('wallet') + '</span>' +
      '<span class="row-main"><b>' + esc(e.title) + '</b><small>' + esc(fmtDate(e.date, 'short')) + '</small></span>' +
      '<span class="row-end">' + esc(t('chat_purchaseCredit', { a: fmtMoney(e.amount, e.cur) })) + '</span></div>';
  }
  return isSale(e) ? saleRow(e, false) : payRow(e, false);
}

/* When a reservation is due, in words: "Today", "Tomorrow", "in 3 days", "2 days late" */
function resWhen(r) {
  const n = D.diff(r.date, D.today());
  if (n === 0) return { txt: t('today'), cls: 'warn' };
  if (n === 1) return { txt: t('tomorrow'), cls: 'soft' };
  if (n > 1) return { txt: t('inDays', { n }), cls: 'soft' };
  return { txt: t('daysLate', { n: -n }), cls: 'red' };
}
function resRow(r, showPerson) {
  const w = resWhen(r);
  return '<button class="row" data-act="res.edit" data-id="' + r.id + '">' + itemIc(itemInfo(r.item)) +
    '<span class="row-main"><b>' + esc(showPerson ? personName(r.personId) : whatText(r.item, r.qty)) + '</b>' +
    '<small>' + esc(fmtDate(r.date, 'long') + (showPerson ? ' · ' + whatText(r.item, r.qty) : '') + (r.note ? ' · ' + r.note : '')) + '</small>' +
    '<span class="row-sub"><span class="badge ' + w.cls + '">' + esc(w.txt) + '</span></span></span>' + icon('chev', 'row-chev') + '</button>';
}
// "10 bottles · 30 eggs · 2 kg cheese"
function reservedSummary(list) {
  const by = {};
  list.forEach(r => { by[r.item] = (by[r.item] || 0) + (r.qty || 0); });
  return Object.keys(by).map(item => {
    const inf = itemInfo(item);
    return qtyText(by[item], inf.unit) + (inf.kind === 'dairy' ? ' ' + inf.name.toLowerCase() : '');
  }).join(' · ');
}
const SALES_SHORT = { res: 3, recent: 5 };       // the main Sales page shows only this many…
const SalesMore = { res: false, recent: false };  // …until "See all" is tapped
function seeAllBtn(key, n) { return '<button class="btn small see-all" data-act="sales.more" data-k="' + key + '">' + esc(t('seeAllN', { n })) + '</button>'; }

function reservationsCard(pid, item) {
  const all = openReservations(pid).filter(r => !item || r.item === item);
  const cut = !pid && !item && !SalesMore.res && all.length > SALES_SHORT.res;
  const list = cut ? all.slice(0, SALES_SHORT.res) : all;
  return '<section class="card"><div class="card-head"><h3 class="card-title">' + icon('calendar') + esc(t('reservations')) + '</h3>' +
    '<button class="btn small" data-act="res.add"' + (pid ? ' data-pid="' + pid + '"' : '') + (item ? ' data-item="' + item + '"' : '') + '>' + icon('plus') + '<span>' + esc(t('reserve')) + '</span></button></div>' +
    (list.length ? '<p class="muted small res-sum">' + esc(t('reservedSummary', { l: reservedSummary(all) })) + '</p><div class="rows">' + list.map(r => resRow(r, !pid)).join('') + '</div>' + (cut ? seeAllBtn('res', all.length) : '')
      : '<p class="muted pad">' + esc(t('noReservations')) + '</p>') + '</section>';
}

Views.sales = {
  title: arg => (arg && personById(arg) ? personById(arg).name : t('nav_sales')),
  fab: () => ({ label: t('newSale'), act: 'sale.add' }),
  render(el, arg) {
    if (arg) return this.person(el, arg);
    const st = Store.state, s = S();
    const debts = debtTotals();
    let html = '<div class="stats">' +
      statTile(t('bottlePrice'), s.bottlePrice > 0 ? fmtMoney(s.bottlePrice, s.bottlePriceCur, true) : esc(t('setPrice')), s.bottlePrice > 0 ? '' : 'todo', 'sale.price') +
      statTile(t('inStock'), stockBottles() + ' <em>' + esc(tn('bottle', stockBottles())) + '</em>', '', 'sale.stock') +
      statTile(t('owedToUs'), fmtMoney(debts.owedToUs), debts.owedToUs > 0 ? 'red' : '') +
      statTile(t('weOwe'), fmtMoney(debts.weOwePeople), debts.weOwePeople > 0 ? 'blue' : '') + '</div>';

    html += '<div class="btn-row"><button class="btn primary grow" data-act="sale.add">' + icon('bottle') + '<span>' + esc(t('newSale')) + '</span></button>' +
      '<button class="btn grow" data-act="pay.add">' + icon('coin') + '<span>' + esc(t('payment')) + '</span></button></div>';

    html += reservationsCard();

    const people = st.people.map(p => ({ p, b: personBalance(p.id) })).sort((x, y) => Math.abs(y.b) - Math.abs(x.b) || x.p.name.localeCompare(y.p.name));
    html += '<section class="card"><div class="card-head"><h3 class="card-title">' + icon('users') + esc(t('people')) + '</h3>' +
      '<button class="btn small" data-act="person.add">' + icon('plus') + '<span>' + esc(t('newPerson')) + '</span></button></div>' +
      (people.length ? '<div class="rows">' + people.map(x =>
        '<button class="row" data-act="go" data-to="sales/' + x.p.id + '"><span class="avatar" style="--c:var(--c-milk)">' + icon('user') + '</span>' +
        '<span class="row-main"><b>' + esc(x.p.name) + '</b><span class="row-sub">' + balanceBadge(x.b) + '</span></span>' + icon('chev', 'row-chev') + '</button>').join('') + '</div>'
        : '<p class="muted pad">' + esc(t('noPeople')) + '</p>') + '</section>';

    const sorted = st.ledger.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const recent = SalesMore.recent ? sorted : sorted.slice(0, SALES_SHORT.recent);
    if (recent.length) html += '<section class="card"><h3 class="card-title">' + esc(t('recent')) + '</h3><div class="rows">' + recent.map(ledgerRow).join('') + '</div>' +
      (!SalesMore.recent && sorted.length > SALES_SHORT.recent ? seeAllBtn('recent', sorted.length) : '') + '</section>';
    el.innerHTML = html;
  },

  person(el, id) {
    const p = personById(id);
    if (!p) { el.innerHTML = emptyState('users', t('notFound')); return; }
    const st = Store.state;
    const b = personBalance(id);
    const cls = b > 0 ? 'red' : b < 0 ? 'blue' : 'ok';
    const big = b > 0 ? t('owesUsBig') : b < 0 ? t('weOweBig') : t('settled');
    let html = '<section class="card balance ' + cls + '"><div><small>' + esc(big) + '</small><b>' + (b === 0 ? icon('check') : esc(fmtMoney(Math.abs(b)))) + '</b>' +
      (b !== 0 ? '<em>≈ ' + esc(fmtMoney(Math.abs(personBalance(id, s2())), s2())) + '</em>' : '') + '</div>' +
      '<button class="btn small" data-act="person.edit" data-id="' + id + '">' + icon('edit') + '<span>' + esc(t('edit')) + '</span></button></section>';
    if (p.phone || p.note) html += '<p class="muted pad">' + (p.phone ? '<a href="tel:' + esc(p.phone) + '">' + esc(p.phone) + '</a> ' : '') + esc(p.note || '') + '</p>';
    html += '<div class="btn-row"><button class="btn primary grow" data-act="sale.add" data-pid="' + id + '">' + icon('bottle') + '<span>' + esc(t('newSale')) + '</span></button>' +
      '<button class="btn grow" data-act="pay.add" data-pid="' + id + '">' + icon('coin') + '<span>' + esc(t('payment')) + '</span></button></div>';
    html += reservationsCard(id);

    const rows = [];
    st.ledger.forEach(e => { if (e.personId === id) rows.push({ date: e.date, html: ledgerRowPerson(e) }); });
    st.meatSales.forEach(s => {
      if (s.personId !== id) return;
      const bt = byId('butchers', s.butcherId);
      rows.push({
        date: s.date, html: '<button class="row" data-act="go" data-to="meat/' + s.butcherId + '"><span class="row-ic" style="--c:var(--c-bull)">' + icon('meat') + '</span>' +
          '<span class="row-main"><b>' + esc(t('nav_meat') + ': ' + partName(s)) + '</b><small>' + esc(fmtDate(s.date, 'short') + ' · ' + fmtNum(s.kg, 2) + ' kg × ' + fmtMoney(s.pricePerKg, s.cur, true) + (bt ? ' · ' + butcherName(bt) : '')) + '</small></span>' +
          '<span class="row-end">' + esc(fmtMoney(meatTotal(s), s.cur)) + '</span>' + icon('chev', 'row-chev') + '</button>'
      });
    });
    rows.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
    html += '<section class="card"><h3 class="card-title">' + esc(t('history')) + '</h3>' +
      (rows.length ? '<div class="rows">' + rows.map(r => r.html).join('') + '</div>' : '<p class="muted pad">' + esc(t('noHistory')) + '</p>') + '</section>';
    el.innerHTML = html;
  }
};

const s2 = () => (S().cur === 'EUR' ? 'MKD' : 'EUR');

/* "Did they pay?" fields shared by the milk and meat forms */
function paidFields(totalOf) {
  const hasPerson = v => v.personId && v.personId !== '__kept';
  return [
    { key: 'paid', label: t('didTheyPay'), type: 'seg', virtual: true, show: hasPerson, options: [{ value: 'none', label: t('paidNone') }, { value: 'all', label: t('paidAll') }, { value: 'part', label: t('paidPart') }] },
    { key: 'paidAmount', label: t('howMuchTheyPaid'), type: 'money', virtual: true, show: v => hasPerson(v) && v.paid === 'part' }
  ];
}
function recordPaidNow(v, total, refId) {
  if (!v.personId) return;
  const amount = v.paid === 'all' ? total : v.paid === 'part' ? (v.paidAmount || 0) : 0;
  if (amount > 0) Store.state.ledger.push({ id: uid(), type: 'pay', personId: v.personId, date: v.date, amount: round2(amount), cur: v.cur, dir: 'in', ref: refId, note: '' });
}

/* "What?" fields shared by the sale and reservation forms:
   Milk | Eggs | Dairy (+ which product), then how many (whole pieces with − / +, or kg / liters typed in) */
const itemKindOf = item => (item === 'milk' || item === 'eggs' ? item : 'dairy');
const itemOfVals = v => (v.kind === 'dairy' ? v.productId : v.kind);
const qtyOfVals = v => (itemInfo(itemOfVals(v)).whole ? Math.round(num0(v.qty)) : round2(num0(v.qtyDec)));
const numIn = n => String(n).replace('.', numLocale() === 'de-DE' ? ',' : '.');

function productOpts(includeId) {
  const list = Store.state.products.filter(p => p.active !== false || p.id === includeId);
  return [{ value: '', label: t('choose') }].concat(list.map(p => ({ value: p.id, label: productName(p) })));
}
function itemValues(base, item, qty) {
  base.kind = itemKindOf(item);
  base.productId = base.kind === 'dairy' ? item : '';
  base.qty = qty; base.qtyDec = qty;
  return base;
}
function itemFields(includeId) {
  const unitOf = v => itemInfo(itemOfVals(v)).unit;
  const qLabel = v => t('howManyU', { u: unitWord(unitOf(v), 5) });
  return [
    { key: 'kind', label: t('what'), type: 'seg', options: [{ value: 'milk', label: t('item_milk') }, { value: 'eggs', label: t('item_eggs') }, { value: 'dairy', label: t('item_dairy') }] },
    { key: 'productId', label: t('whichProduct'), type: 'select', required: true, options: productOpts(includeId), show: v => v.kind === 'dairy' },
    { key: 'qty', label: qLabel, type: 'stepper', min: 1, required: true, positive: true, show: v => itemInfo(itemOfVals(v)).whole },
    { key: 'qtyDec', label: qLabel, type: 'number', unit: v => unitWord(unitOf(v), 2), required: true, positive: true, show: v => !itemInfo(itemOfVals(v)).whole }
  ];
}
// keep the two "how many" fields in step, so switching milk -> cheese keeps the number
function syncQty(v, key, api) {
  if (key === 'qty') api.set('qtyDec', numIn(num0(v.qty)));
  if (key === 'qtyDec') api.set('qty', String(Math.max(1, Math.round(num0(v.qtyDec)))));
}

const SaleForms = {
  give(init) {
    const existing = init.id ? byId('ledger', init.id) : null;
    const res = init.resId ? byId('reservations', init.resId) : null;
    const s = S();
    const item0 = existing ? existing.item : res ? res.item : (init.item || 'milk');
    const inf0 = itemInfo(item0);
    const base = existing ? Object.assign({}, existing) : {
      personId: res ? res.personId : (init.pid || ''), date: D.today(),
      price: inf0.price || '', cur: inf0.price ? inf0.cur : s.cur, paid: 'none', note: res ? res.note || '' : ''
    };
    itemValues(base, item0, existing ? existing.qty : res ? res.qty : 1);
    if (base.personId == null) base.personId = '';

    // What can be sold: everything in stock, plus this sale's own amount when editing it.
    const available = item => {
      const own = existing && existing.item === item ? existing.qty || 0 : 0;
      if (item === 'milk') {
        const size = own ? existing.bottleSize || bottleSize() : bottleSize();
        return Math.max(0, Math.floor((stockLiters() + own * size) / size + 1e-9));
      }
      return round2(itemStock(item) + own);
    };
    const tooMany = v => {
      const item = itemOfVals(v);
      if (!item) return false;
      const n = qtyOfVals(v);
      if (existing && existing.item === item && n <= (existing.qty || 0)) return false; // never block an edit that does not add more
      return n > available(item) + 1e-9;
    };
    const stockText = v => { const item = itemOfVals(v), a = available(item); return t('inStockNow', { n: fmtNum(a, 2), w: unitWord(itemInfo(item).unit, a) }); };

    openForm({
      title: t(existing ? 'editDelivery' : 'newSale'),
      replace: init.replace,
      values: base,
      fields: [
        ...itemFields(existing ? existing.item : item0),
        {
          key: 'stock_info', type: 'info', render: v => !itemOfVals(v) ? '' : '<span class="pill-info' + (tooMany(v) ? ' bad' : '') + '">' + icon(tooMany(v) ? 'info' : itemInfo(itemOfVals(v)).icon) +
            esc(stockText(v)) + '</span>'
        },
        { key: 'personId', label: t('toWhom'), type: 'person', allowCash: true },
        { key: 'date', label: t('date'), type: 'date', required: true },
        { key: 'price', label: v => t('price_' + itemInfo(itemOfVals(v)).unit), type: 'money', required: true },
        { key: 'cur', label: t('currency'), type: 'cur' },
        { key: 'total_info', type: 'info', render: v => '<div class="totalbox"><span>' + esc(t('total')) + '</span><b>' + esc(fmtMoney(qtyOfVals(v) * num0(v.price), v.cur)) + '</b></div>' },
        ...(existing ? [] : paidFields()),
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      onChange(v, key, api) {
        syncQty(v, key, api);
        // a different product: use its price
        if ((key === 'kind' || key === 'productId') && !existing && itemOfVals(v)) {
          const inf = itemInfo(itemOfVals(v));
          api.set('price', inf.price ? numIn(inf.price) : '');
          if (inf.price) api.set('cur', inf.cur);
        }
      },
      validate: v => {
        if (!tooMany(v)) return null;
        const item = itemOfVals(v), a = available(item);
        return t(item === 'milk' ? 'notEnoughBottles' : 'notEnoughOf', { n: fmtNum(a, 2), w: unitWord(itemInfo(item).unit, a), x: itemInfo(item).name.toLowerCase() });
      },
      onSave(v) {
        const e = existing || { id: uid(), type: 'sale' };
        const item = itemOfVals(v);
        if (item === 'milk') e.bottleSize = existing && existing.item === 'milk' && existing.bottleSize ? existing.bottleSize : bottleSize();
        else delete e.bottleSize;
        e.item = item; e.qty = qtyOfVals(v);
        e.personId = v.personId || null; e.date = v.date; e.price = v.price || 0; e.cur = v.cur; e.note = v.note || '';
        if (!existing) {
          Store.state.ledger.push(e);
          recordPaidNow(v, saleTotal(e), e.id);
        }
        if (res) { res.status = 'done'; res.saleId = e.id; if (typeof Market !== 'undefined') setTimeout(() => Market.given(res)); }
      },
      onDelete: existing ? () => {
        Store.state.ledger = Store.state.ledger.filter(x => x.id !== existing.id && x.ref !== existing.id);
        // a reservation that was handed over with this sale is waiting again
        Store.state.reservations.forEach(r => { if (r.saleId === existing.id) { r.status = 'open'; r.saleId = null; } });
      } : null,
      deleteMsg: t('confirmDeleteSale')
    });
  },

  pay(init) {
    const existing = init.id ? byId('ledger', init.id) : null;
    const cur = S().cur;
    const bal = init.pid ? personBalance(init.pid, cur) : 0;
    const base = existing ? Object.assign({}, existing) : {
      personId: init.pid || '', date: D.today(), dir: bal < 0 ? 'out' : 'in', amount: bal !== 0 ? round2(Math.abs(bal)) : '', cur, note: ''
    };
    openForm({
      title: t(existing ? 'editPayment' : 'payment'),
      values: base,
      fields: [
        { key: 'personId', label: t('who'), type: 'person', required: true },
        {
          key: 'bal_info', type: 'info', render: v => {
            if (!v.personId || v.personId === '__new' || existing) return '';
            const b = personBalance(v.personId, v.cur);
            return '<span class="pill-info">' + icon('info') + esc(b > 0 ? t('owesUs', { a: fmtMoney(b, v.cur) }) : b < 0 ? t('weOweThem', { a: fmtMoney(-b, v.cur) }) : t('settled')) + '</span>';
          }
        },
        { key: 'dir', label: t('whoPaid'), type: 'seg', options: [{ value: 'in', label: t('theyPaidUs') }, { value: 'out', label: t('wePaidThem') }] },
        { key: 'amount', label: t('amount'), type: 'money', required: true, positive: true },
        { key: 'cur', label: t('currency'), type: 'cur' },
        { key: 'date', label: t('date'), type: 'date', required: true },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      onChange(v, key, api) {
        // when the person changes, suggest paying the whole debt
        if ((key === 'personId' || key === 'cur') && !existing && v.personId && v.personId !== '__new') {
          const b = personBalance(v.personId, v.cur);
          if (b !== 0) { api.set('amount', String(round2(Math.abs(b))).replace('.', numLocale() === 'de-DE' ? ',' : '.')); api.set('dir', b < 0 ? 'out' : 'in'); }
        }
      },
      onSave(v) {
        const e = existing || { id: uid(), type: 'pay' };
        e.personId = v.personId; e.date = v.date; e.dir = v.dir; e.amount = v.amount; e.cur = v.cur; e.note = v.note || '';
        if (!existing) Store.state.ledger.push(e);
      },
      onDelete: existing ? () => { Store.state.ledger = Store.state.ledger.filter(x => x.id !== existing.id); } : null
    });
  },

  person(init) {
    const existing = init.id ? personById(init.id) : null;
    openForm({
      title: t(existing ? 'editPerson' : 'newPerson'),
      values: existing ? Object.assign({}, existing) : { name: '', phone: '', note: '' },
      fields: [
        { key: 'name', label: t('name'), type: 'text', required: true },
        { key: 'phone', label: t('phone'), type: 'text', inputType: 'tel' },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      onSave(v) {
        const p = existing || { id: uid() };
        p.name = v.name; p.phone = v.phone || ''; p.note = v.note || '';
        if (!existing) Store.state.people.push(p);
      },
      deleteMsg: t('confirmDeletePerson'),
      onDelete: existing ? () => {
        const st = Store.state;
        st.people = st.people.filter(p => p.id !== existing.id);
        st.ledger = st.ledger.filter(e => e.personId !== existing.id);
        st.reservations = st.reservations.filter(r => r.personId !== existing.id);
        st.meatSales.forEach(s => { if (s.personId === existing.id) s.personId = null; });
        if (App.route.arg === existing.id) App.replaceRoute('sales');
      } : null
    });
  },

  // price of milk (one bottle) or eggs (one egg); dairy prices are set on each product
  price(item) {
    const s = S(), eggs = item === 'eggs';
    const pk = eggs ? 'eggPrice' : 'bottlePrice', ck = eggs ? 'eggPriceCur' : 'bottlePriceCur';
    openForm({
      title: t(eggs ? 'eggPrice' : 'bottlePrice'),
      values: { price: s[pk] || '', cur: s[pk] ? s[ck] : s.cur },
      fields: [
        { key: 'price', label: eggs ? t('price_egg') : t('pricePerBottle') + ' (' + fmtNum(s.bottleSize, 2) + ' L)', type: 'money', required: true, positive: true },
        { key: 'cur', label: t('currency'), type: 'cur' }
      ],
      onSave(v) { s[pk] = v.price; s[ck] = v.cur; }
    });
  },

  // "how many do we have right now?" - writes a correction
  stock(item) {
    item = item || 'milk';
    const inf = itemInfo(item), milk = item === 'milk';
    const now = itemStock(item);
    openForm({
      title: milk ? t('inStock') : t('stockOf', { x: inf.name }),
      values: { count: now, countDec: now, note: '' },
      fields: [
        inf.whole
          ? { key: 'count', label: milk ? t('howManyNow') : t('howManyNowU', { u: unitWord(inf.unit, 5) }), type: 'stepper', min: 0, required: true, hint: t(milk ? 'stockHint' : 'stockHintOther') }
          : { key: 'countDec', label: t('howManyNowU', { u: unitWord(inf.unit, 5) }), type: 'number', unit: unitWord(inf.unit, 2), required: true, hint: t('stockHintOther') },
        { key: 'note', label: t('noteOptional'), type: 'text', placeholder: t(milk ? 'stockNotePh' : 'stockNotePhOther') }
      ],
      onSave(v) {
        const want = inf.whole ? Math.round(v.count) : round2(v.countDec || 0);
        // milk is kept in liters, everything else in its own unit
        const diff = milk ? stockLiters() - want * bottleSize() : rawStock(item) - want;
        if (Math.abs(diff) > 1e-6) Store.state.stockAdj.push({ id: uid(), date: D.today(), item, amount: round2(diff), note: v.note || '' });
      }
    });
  }
};

/* A reservation handed over: the sale is written, so the stock goes down (unpaid unless a payment is
   written too). Used by the reservation form (status "Given") and by Ferma Market ("Handed over"). */
function giveReservation(r, price, cur) {
  const had = r.saleId && byId('ledger', r.saleId);
  if (had) { r.status = 'done'; return had; }
  const inf = itemInfo(r.item);
  const e = { id: uid(), type: 'sale', item: r.item, qty: r.qty || 0, personId: r.personId || null, date: D.today(),
    price: price != null ? price : (inf.price || 0), cur: cur || (inf.price ? inf.cur : S().cur), note: r.note || '' };
  if (r.item === 'milk') e.bottleSize = bottleSize();
  Store.state.ledger.push(e);
  r.status = 'done'; r.saleId = e.id;
  return e;
}
/* Back to waiting, or cancelled: the sale it wrote is taken back, so the stock comes back too */
function ungiveReservation(r, status) {
  if (r.saleId) Store.state.ledger = Store.state.ledger.filter(x => x.id !== r.saleId && x.ref !== r.saleId);
  r.saleId = null; r.status = status;
}

/* Something reserved by a person for a certain day; shown in Sales and on the calendar */
const ResForm = {
  open(init) {
    const existing = init.id ? byId('reservations', init.id) : null;
    const item0 = existing ? existing.item : (init.item || 'milk');
    const base = existing ? Object.assign({}, existing) : {
      personId: init.pid || '', date: init.date || D.add(D.today(), 1), status: 'open', note: ''
    };
    itemValues(base, item0, existing ? existing.qty : 1);
    const reservedOther = item => reservedOf(item) - (existing && existing.status === 'open' && existing.item === item ? existing.qty || 0 : 0);
    openForm({
      title: t(existing ? 'editReservation' : 'newReservation'),
      replace: init.replace,
      values: base,
      fields: [
        existing && existing.status === 'open' && {
          key: 'give_info', type: 'info', render: () => '<button type="button" class="btn primary wide" data-act="res.give" data-id="' + existing.id + '">' +
            icon(itemInfo(existing.item).icon) + '<span>' + esc(t('giveNow')) + '</span></button>'
        },
        { key: 'personId', label: t('who'), type: 'person', required: true },
        { key: 'date', label: t('forWhichDay'), type: 'date', required: true, future: true },
        ...itemFields(item0),
        {
          key: 'stock_info', type: 'info', render: v => {
            const item = itemOfVals(v);
            if (!item) return '';
            const st = itemStock(item), r = reservedOther(item), u = itemInfo(item).unit;
            return '<span class="pill-info">' + icon('info') + esc(t('inStockNow', { n: fmtNum(st, 2), w: unitWord(u, st) }) + (r > 0 ? ' · ' + t('alreadyReserved', { n: fmtNum(r, 2) }) : '')) + '</span>';
          }
        },
        existing && { key: 'status', label: t('status'), type: 'seg', options: ['open', 'done', 'cancelled'].map(k => ({ value: k, label: t('res_' + k) })) },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      onChange: syncQty,
      // "Given" writes a sale: only as much as is in stock
      validate: v => {
        if (v.status !== 'done' || (existing && existing.saleId && byId('ledger', existing.saleId))) return null;
        const item = itemOfVals(v), n = qtyOfVals(v);
        const a = item === 'milk' ? Math.floor(stockLiters() / bottleSize() + 1e-9) : round2(itemStock(item));
        if (!item || n <= a + 1e-9) return null;
        return t(item === 'milk' ? 'notEnoughBottles' : 'notEnoughOf', { n: fmtNum(a, 2), w: unitWord(itemInfo(item).unit, a), x: itemInfo(item).name.toLowerCase() });
      },
      onSave(v) {
        const r = existing || { id: uid(), saleId: null };
        const was = existing ? { item: existing.item, qty: existing.qty } : null;
        r.personId = v.personId; r.date = v.date; r.item = itemOfVals(v); r.qty = qtyOfVals(v); r.note = v.note || '';
        if (!existing) Store.state.reservations.push(r);
        // the status moves the stock: given = sold, waiting / cancelled = not (any sale it made is taken back)
        const status = v.status || 'open', sale = r.saleId && byId('ledger', r.saleId), wasGiven = existing && existing.status === 'done';
        if (status !== 'done') { ungiveReservation(r, status); if (wasGiven && typeof Market !== 'undefined') setTimeout(() => Market.ungiven(r)); }
        else if (!sale) { giveReservation(r); if (typeof Market !== 'undefined') setTimeout(() => Market.given(r)); }
        else {
          r.status = 'done';
          if (was && (was.item !== r.item || was.qty !== r.qty)) {   // changed here: the sale follows
            sale.item = r.item; sale.qty = r.qty; sale.personId = r.personId || null;
            if (r.item === 'milk') sale.bottleSize = sale.bottleSize || bottleSize(); else delete sale.bottleSize;
          }
        }
        if (App.route.tab === 'calendar') Cal.sel = r.date;
      },
      onDelete: existing ? () => { Store.state.reservations = Store.state.reservations.filter(r => r.id !== existing.id); } : null
    });
  }
};

Actions['sales.more'] = d => { SalesMore[d.k] = true; App.refresh(); };
Actions['res.add'] = d => ResForm.open({ item: d.item, pid: d.pid || (App.route.tab === 'sales' ? App.route.arg : null) });
Actions['res.edit'] = d => ResForm.open({ id: d.id });
/* Give now (Today, Sales, calendar, the reservation form): one tap gives it. The sale is written (unpaid, the
   customer's balance shows it; a shop order is paid) and a shop order it came from is handed over too.
   Not enough in stock: the sale form opens and says so. */
Actions['res.give'] = d => {
  const r = byId('reservations', d.id);
  if (!r || r.status !== 'open') return;
  const a = r.item === 'milk' ? Math.floor(stockLiters() / bottleSize() + 1e-9) : itemStock(r.item);
  if ((r.qty || 0) > a + 1e-9) return SaleForms.give({ resId: d.id, replace: true });
  giveReservation(r);
  if (Sheets.stack.length) Sheets.close();
  Store.save(); App.refresh();
  const info = itemInfo(r.item);
  toast(t('resGiven', { x: qtyText(r.qty || 0, info.unit) + (info.kind === 'dairy' ? ' ' + info.name : ''), who: personName(r.personId) }), {
    undo: () => { ungiveReservation(r, 'open'); Store.save(); App.refresh(); if (typeof Market !== 'undefined') Market.ungiven(r); }
  });
  if (typeof Market !== 'undefined') Market.given(r);
};
Actions['sale.add'] = d => SaleForms.give({ item: d.item, pid: d.pid || (App.route.tab === 'sales' ? App.route.arg : null) });
Actions['sale.edit'] = d => SaleForms.give({ id: d.id });
Actions['pay.add'] = d => SaleForms.pay({ pid: d.pid });
Actions['pay.edit'] = d => SaleForms.pay({ id: d.id });
Actions['person.add'] = () => SaleForms.person({});
Actions['person.edit'] = d => SaleForms.person({ id: d.id });
Actions['sale.price'] = d => SaleForms.price(d.item);
Actions['sale.stock'] = d => SaleForms.stock(d.item);
