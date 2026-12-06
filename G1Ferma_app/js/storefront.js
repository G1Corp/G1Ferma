'use strict';
/* Storefront tab: which products customers see in Ferma Market, and how many of each they can order.

   Saved in Store.state.storefront, one record per product (synced to the farm like every other list):
     { id: 'milk' | 'eggs' | <dairy product id> | 'meat:<slaughter id>',
       show: true/false,             shown to customers or not
       mode: 'all' | 'fixed',        'all' = everything in stock; 'fixed' = at most qty (never more than in stock)
       qty, price, cur }             price for customers (prefilled with the farm's normal price)
   Customers can't see it yet: customer-template/README.md describes how the shop gets connected. */

ICONS.store = '<path d="M4.5 10.5V19a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-8.5"/><path d="M3 9l1.8-4.6A1.5 1.5 0 0 1 6.2 3.5h11.6a1.5 1.5 0 0 1 1.4.9L21 9a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 20.5V15h4v5.5"/>';

/* Words of this tab: [English, Shqip] */
Object.assign(L, {
  nav_store: ['Storefront', 'Vitrina'],
  sf_intro: ['Choose what customers can see and order from your farm, and how much of it.',
             'Zgjidh çfarë mund të shohin dhe porosisin blerësit nga ferma jote, dhe sa.'],
  sf_shown: ['Shown in the store', 'Në vitrinë'],
  sf_ofN: ['of {n}', 'nga {n}'],
  sf_outTile: ['Shown but none left', 'Në vitrinë, por pa stok'],
  sf_products: ['Products', 'Prodhimet'],
  sf_hidden: ['Hidden', 'E fshehur'],
  sf_availableN: ['{n} {w} to order', '{n} {w} për porosi'],
  sf_noneLeft: ['None left', 'Nuk ka mbetur'],
  sf_allInStock: ['All in stock', 'Gjithë stoku'],
  sf_setAmount: ['A set amount', 'Një sasi e caktuar'],
  sf_showIt: ['Show in the store', 'Shfaqe në vitrinë'],
  sf_howMany: ['How much can customers order?', 'Sa mund të porosisin blerësit?'],
  sf_amount: ['Amount for customers', 'Sasia për blerësit'],
  sf_amountHint: ['Keep the rest for your regular buyers.', 'Pjesën tjetër mbaje për blerësit e rregullt.'],
  sf_allHint: ['Follows your stock by itself as you milk, collect, make and sell.', 'Ndjek stokun vetë, kur mjel, mbledh, bën dhe shet.'],
  sf_price: ['Price per {u} for customers', 'Çmimi për {u} për blerësit'],
  sf_priceHint: ['Your normal price is filled in. Change it if the store price is different.', 'Çmimi yt i zakonshëm është plotësuar. Ndryshoje nëse çmimi në vitrinë është ndryshe.'],
  sf_needAmount: ['Write how much customers can order.', 'Shkruaj sa mund të porosisin blerësit.'],
  sf_moreThanStock: ['You only have {n} {w} in stock.', 'Në stok ke vetëm {n} {w}.'],
  sf_needPrice: ['Write the price customers pay.', 'Shkruaj çmimin që paguajnë blerësit.'],
  sf_meatFrom: ['Meat from {x}', 'Mish nga {x}'],
  sf_notLive: ['Customers can\'t see the store yet: the customer app is being connected. What you set here is saved and shared with your farm.',
               'Blerësit ende nuk e shohin vitrinën: aplikacioni i blerësve po lidhet. Çfarë cakton këtu ruhet dhe ndahet me fermën.']
});

const sfEntry = key => Store.state.storefront.find(e => e.id === key) || null;

// Everything the farm could put in the store, with what is in stock right now.
function storeItems() {
  const s = S(), out = [];
  const add = (key, info, stock) => out.push({ key, name: info.name, unit: info.unit, whole: info.whole, icon: info.icon, color: info.color, price: info.price || 0, cur: info.cur || s.cur, stock: Math.max(0, stock) });
  add('milk', itemInfo('milk'), itemStock('milk'));
  add('eggs', itemInfo('eggs'), itemStock('eggs'));
  for (const p of Store.state.products) if (p.active !== false) add(p.id, itemInfo(p.id), itemStock(p.id));
  // meat: each slaughtered animal that still has kg left (only when its meat weight is written)
  for (const b of Store.state.butchers) {
    const left = meatKgLeft(b);
    if (left > 0) add('meat:' + b.id, { name: t('sf_meatFrom', { x: butcherName(b) }), unit: 'kg', whole: false, icon: 'meat', color: 'var(--c-bull)', price: 0, cur: s.cur }, round2(left));
  }
  return out;
}

// how much customers can order now: nothing when hidden, never more than in stock
function sfAvailable(item, e) {
  if (!e || !e.show) return 0;
  return e.mode === 'fixed' ? Math.min(e.qty || 0, item.stock) : item.stock;
}
const sfPrice = (item, e) => (e && e.price > 0 ? { price: e.price, cur: e.cur || item.cur } : { price: item.price, cur: item.cur });

function sfRow(i) {
  const e = sfEntry(i.key), on = !!(e && e.show), avail = sfAvailable(i, e), p = sfPrice(i, e);
  const sub = t('inStockNow', { n: fmtNum(i.stock, 2), w: unitWord(i.unit, i.stock) }) +
    (p.price > 0 ? ' · ' + fmtMoney(p.price, p.cur) + ' / ' + unitWord(i.unit, 1) : '');
  const badge = !on ? '<span class="badge gray">' + esc(t('sf_hidden')) + '</span>'
    : avail > 0 ? '<span class="badge soft">' + esc(t('sf_availableN', { n: fmtNum(avail, 2), w: unitWord(i.unit, avail) })) + '</span>'
      : '<span class="badge warn">' + esc(t('sf_noneLeft')) + '</span>';
  const mode = on ? '<small class="muted small">' + esc(e.mode === 'fixed' ? t('sf_setAmount') : t('sf_allInStock')) + '</small>' : '';
  return '<button class="row" data-act="sf.edit" data-key="' + esc(i.key) + '"><span class="row-ic" style="--c:' + i.color + '">' + icon(i.icon) + '</span>' +
    '<span class="row-main"><b>' + esc(i.name) + '</b><small>' + esc(sub) + '</small></span>' +
    '<span class="row-badges">' + badge + mode + '</span>' + icon('chev', 'row-chev') + '</button>';
}

Views.store = {
  title: () => t('nav_store'),
  render(el) {
    const items = storeItems();
    const shown = items.filter(i => (sfEntry(i.key) || {}).show);
    const empty = shown.filter(i => sfAvailable(i, sfEntry(i.key)) <= 0).length;
    let html = '<p class="muted pad">' + esc(t('sf_intro')) + '</p>';
    html += '<div class="stats">' +
      statTile(t('sf_shown'), shown.length + ' <em>' + esc(t('sf_ofN', { n: items.length })) + '</em>') +
      statTile(t('sf_outTile'), String(empty), empty ? 'todo' : '') + '</div>';
    html += '<section class="card"><h3 class="card-title">' + icon('store') + esc(t('sf_products')) + '</h3>' +
      '<div class="rows">' + items.map(sfRow).join('') + '</div></section>';
    html += '<p class="muted small pad">' + icon('info') + ' ' + esc(t('sf_notLive')) + '</p>';
    el.innerHTML = html;
  }
};

const StoreForm = {
  open(key) {
    const i = storeItems().find(x => x.key === key);
    if (!i) return;
    const e = sfEntry(key), p = sfPrice(i, e);
    const fixed = v => !!v.show && v.mode === 'fixed';
    const stockNow = '<span class="pill-info">' + icon(i.icon) + esc(t('inStockNow', { n: fmtNum(i.stock, 2), w: unitWord(i.unit, i.stock) })) + '</span>';
    openForm({
      title: i.name,
      values: {
        show: e ? !!e.show : true,
        mode: e && e.mode === 'fixed' ? 'fixed' : 'all',
        qty: e && e.qty != null ? e.qty : (i.whole ? Math.floor(i.stock) : i.stock),
        price: p.price || '',
        cur: p.cur
      },
      fields: [
        { key: 'stock_info', type: 'info', render: () => stockNow },
        { key: 'show', label: t('sf_showIt'), type: 'toggle' },
        { key: 'mode', label: t('sf_howMany'), type: 'seg', show: v => !!v.show, options: [{ value: 'all', label: t('sf_allInStock') }, { value: 'fixed', label: t('sf_setAmount') }] },
        { key: 'all_info', type: 'info', show: v => !!v.show && v.mode !== 'fixed', render: () => '<p class="muted small">' + esc(t('sf_allHint')) + '</p>' },
        i.whole
          ? { key: 'qty', label: t('sf_amount'), type: 'stepper', min: 0, unit: v => unitWord(i.unit, num0(v.qty)), show: fixed, hint: t('sf_amountHint') }
          : { key: 'qty', label: t('sf_amount'), type: 'number', unit: unitWord(i.unit, 2), show: fixed, hint: t('sf_amountHint') },
        { key: 'price', label: t('sf_price', { u: unitWord(i.unit, 1) }), type: 'money', show: v => !!v.show, hint: t('sf_priceHint') },
        { key: 'cur', label: t('currency'), type: 'cur', show: v => !!v.show }
      ],
      validate: v => {
        if (!v.show) return null;
        if (v.mode === 'fixed') {
          const q = num0(v.qty);
          if (!(q > 0)) return t('sf_needAmount');
          if (q > i.stock + 1e-9) return t('sf_moreThanStock', { n: fmtNum(i.stock, 2), w: unitWord(i.unit, i.stock) });
        }
        if (!(num0(v.price) > 0)) return t('sf_needPrice');
        return null;
      },
      onSave(v) {
        let r = sfEntry(key);
        if (!r) { r = { id: key }; Store.state.storefront.push(r); }
        r.show = !!v.show;
        r.mode = v.mode === 'fixed' ? 'fixed' : 'all';
        r.qty = r.mode === 'fixed' ? round2(num0(v.qty)) : null;
        r.price = round2(num0(v.price));
        r.cur = v.cur || S().cur;
      }
    });
  }
};

Actions['sf.edit'] = d => StoreForm.open(d.key);
