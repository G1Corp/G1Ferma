'use strict';
/* Dairy tab: cheese, yogurt, butter… what was made, what is in stock and the price of each product.
   Selling happens in Sales. Milk used for a product is taken out of the milk stock. */

const Dairy = { cursor: D.today() };
const DAIRY_UNITS = ['kg', 'L', 'pc', 'jar'];

const productUsed = id => Store.state.dairy.some(d => d.productId === id) ||
  Store.state.ledger.some(e => isSale(e) && e.item === id) || Store.state.reservations.some(r => r.item === id);

function productRow(p) {
  const stock = productStock(p.id), off = p.active === false;
  const sub = [t('inStockShort', { q: qtyText(stock, p.unit) })];
  if (off) sub.push(t('notMadeAnymore'));
  return '<button class="row' + (off ? ' done' : '') + '" data-act="product.edit" data-id="' + p.id + '"><span class="row-ic" style="--c:var(--c-dairy)">' + icon('cheese') + '</span>' +
    '<span class="row-main"><b>' + esc(productName(p)) + '</b><small>' + esc(sub.join(' · ')) + '</small></span>' +
    '<span class="row-end">' + (p.price > 0 ? esc(fmtMoney(p.price, p.cur, true) + ' / ' + unitWord(p.unit, 1)) : '<span class="badge warn">' + esc(t('setPrice')) + '</span>') + '</span>' +
    icon('chev', 'row-chev') + '</button>';
}

Views.dairy = {
  title: () => t('nav_dairy'),
  fab: () => ({ label: t('addMade'), act: 'dairy.add' }),
  render(el) {
    const st = Store.state, today = D.today();
    const from = D.monthStart(Dairy.cursor), to = D.monthEnd(Dairy.cursor);
    const isNow = today >= from && today <= to;
    const products = st.products.slice().sort((a, b) => (a.active === false) - (b.active === false));
    const firstActive = products.find(p => p.active !== false);

    let html = '<div class="btn-row"><button class="btn primary grow" data-act="dairy.add">' + icon('cheese') + '<span>' + esc(t('addMade')) + '</span></button>' +
      '<button class="btn grow" data-act="sale.add"' + (firstActive ? ' data-item="' + firstActive.id + '"' : '') + '>' + icon('coin') + '<span>' + esc(t('sell')) + '</span></button></div>';

    html += '<section class="card"><div class="card-head"><h3 class="card-title">' + icon('cheese') + esc(t('products')) + '</h3>' +
      '<button class="btn small" data-act="product.add">' + icon('plus') + '<span>' + esc(t('newProduct')) + '</span></button></div>' +
      (products.length ? '<div class="rows">' + products.map(productRow).join('') + '</div>' : '<p class="muted pad">' + esc(t('addProductFirst')) + '</p>') + '</section>';

    // the month in view
    html += '<div class="toolbar">' + periodNav(fmtMonth(from), 'dairy', isNow) + '</div>';
    const recs = st.dairy.filter(d => inRange(d.date, from, to)).sort((a, b) => (a.date < b.date ? 1 : -1));
    const made = {};
    let milkUsed = 0;
    recs.forEach(d => { made[d.productId] = (made[d.productId] || 0) + (d.qty || 0); milkUsed += d.milkUsed || 0; });
    const ids = Object.keys(made);
    if (ids.length) {
      // amounts are in different units, so each bar is compared with the biggest of the same unit
      const maxBy = {};
      ids.forEach(id => { const u = (productById(id) || {}).unit || 'kg'; maxBy[u] = Math.max(maxBy[u] || 0, made[id]); });
      html += '<section class="card"><div class="card-head"><h3 class="card-title">' + esc(t('madeIn', { m: fmtMonth(from) })) + '</h3>' +
        (milkUsed ? '<span class="muted small">' + esc(t('milkUsedIn', { l: fmtNum(milkUsed, 1) })) + '</span>' : '') + '</div><div class="hbars">' +
        ids.map(id => {
          const p = productById(id), u = p ? p.unit : 'kg';
          return '<div class="hbar"><span>' + esc(productName(p)) + '</span><div class="hbar-track"><i style="width:' + (made[id] / (maxBy[u] || 1) * 100) + '%;background:var(--c-dairy)"></i></div><b>' + esc(qtyText(made[id], u)) + '</b></div>';
        }).join('') + '</div></section>';
    }
    html += '<section class="card"><h3 class="card-title">' + esc(t('dairyMade')) + '</h3>' +
      (recs.length ? '<div class="rows">' + recs.map(d => evRow({ kind: 'dairy', ev: d }, true)).join('') + '</div>' : '<p class="muted pad">' + esc(t('noDairy')) + '</p>') + '</section>';

    const sold = st.ledger.filter(e => isSale(e) && e.item !== 'milk' && e.item !== 'eggs').sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 10);
    if (sold.length) html += '<section class="card"><h3 class="card-title">' + icon('coin') + esc(t('recent')) + '</h3><div class="rows">' + sold.map(e => saleRow(e, true)).join('') + '</div></section>';
    el.innerHTML = html;
  }
};

const DairyForm = {
  // something was made: how much, and how much milk went into it
  open(init) {
    init = init || {};
    const existing = init.id ? byId('dairy', init.id) : null;
    if (!existing && !Store.state.products.some(p => p.active !== false)) { toast(t('addProductFirst')); this.product({}, init.replace); return; }
    const first = Store.state.products.find(p => p.active !== false);
    const base = existing ? Object.assign({}, existing) : { productId: init.productId || (first ? first.id : ''), date: init.date || D.today(), qty: '', milkUsed: '', note: '' };
    const unitOf = v => ((productById(v.productId) || {}).unit || 'kg');
    openForm({
      title: t(existing ? 'dairyMade' : 'add_dairy'),
      replace: init.replace,
      values: base,
      fields: [
        { key: 'productId', label: t('whichProduct'), type: 'select', required: true, options: productOpts(base.productId) },
        { key: 'date', label: t('date'), type: 'date', required: true },
        { key: 'qty', label: t('howMuchMade'), type: 'number', unit: v => unitWord(unitOf(v), 2), required: true, positive: true },
        { key: 'milkUsed', label: t('milkUsedLabel'), type: 'number', unit: 'L', hint: t('milkUsedHint') },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      // the milk must be in stock (the Sales form does the same for bottles); an edit that uses no more milk is always fine
      validate: v => {
        const used = num0(v.milkUsed), own = existing ? existing.milkUsed || 0 : 0;
        if (used <= own) return null;
        const have = Math.max(0, stockLiters()) + own;
        return used > have + 1e-9 ? t('notEnoughMilk', { l: fmtNum(have, 1) }) : null;
      },
      onSave(v) {
        const d = existing || { id: uid() };
        d.productId = v.productId; d.date = v.date; d.qty = round2(v.qty || 0); d.milkUsed = round2(v.milkUsed || 0); d.note = v.note || '';
        if (!existing) { Store.state.dairy.push(d); Dairy.cursor = d.date; }
        if (App.route.tab === 'calendar') Cal.sel = d.date;
      },
      onDelete: existing ? () => { Store.state.dairy = Store.state.dairy.filter(x => x.id !== existing.id); } : null
    });
  },

  // a product: name, unit and price
  product(init, replace) {
    const existing = init.id ? productById(init.id) : null;
    const used = existing && productUsed(existing.id);
    const base = existing
      ? { name: productName(existing), unit: existing.unit, price: existing.price || '', cur: existing.cur || S().cur, active: existing.active !== false }
      : { name: '', unit: 'kg', price: '', cur: S().cur, active: true };
    openForm({
      title: t(existing ? 'editProduct' : 'newProduct'),
      replace,
      values: base,
      fields: [
        { key: 'name', label: t('name'), type: 'text', required: true, placeholder: t('prod_cheese') },
        { key: 'unit', label: t('unit'), type: 'seg', options: DAIRY_UNITS.map(u => ({ value: u, label: unitWord(u, 2) })) },
        { key: 'price', label: v => t('price_' + v.unit), type: 'money' },
        { key: 'cur', label: t('currency'), type: 'cur' },
        existing && { key: 'active', label: t('stillMade'), type: 'toggle', hint: used ? t('productUsed') : '' }
      ],
      onSave(v) {
        const p = existing || { id: uid(), key: '' };
        // a built-in product keeps following the language unless it was renamed
        p.name = p.key && v.name === t('prod_' + p.key) ? '' : v.name;
        p.unit = v.unit; p.price = v.price || 0; p.cur = v.cur; p.active = existing ? !!v.active : true;
        if (!existing) Store.state.products.push(p);
      },
      onDelete: existing && !used ? () => { Store.state.products = Store.state.products.filter(p => p.id !== existing.id); } : null
    });
  }
};

function dairyShift(dir) { Dairy.cursor = D.addMonths(Dairy.cursor, dir); App.refresh(); }
Actions['dairy.prev'] = () => dairyShift(-1);
Actions['dairy.next'] = () => dairyShift(1);
Actions['dairy.now'] = () => { Dairy.cursor = D.today(); App.refresh(); };
Actions['dairy.add'] = () => DairyForm.open({});
Actions['dairy.edit'] = d => DairyForm.open({ id: d.id });
Actions['product.add'] = () => DairyForm.product({});
Actions['product.edit'] = d => DairyForm.product({ id: d.id });
