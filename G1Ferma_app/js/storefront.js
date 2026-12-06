'use strict';
/* Storefront tab: which products customers see in Ferma Market, and how many of each they can order.

   Saved in Store.state.storefront, one record per product (synced to the farm like every other list):
     { id: 'milk' | 'eggs' | <dairy product id> | 'meat:<slaughter id>',
       show: true/false,             shown to customers or not
       mode: 'all' | 'fixed',        'all' = everything in stock; 'fixed' = at most qty (never more than in stock)
       qty, price, cur,              price: only for meat. Milk, eggs and dairy use the farm's normal price
                                     (Settings / Sales / the product), the same everywhere; editing it here changes that.
       listing }                     id of its row in Supabase `listings` (set by StoreSync)
   StoreSync (end of this file) sends these to Supabase `listings`, the table the customer shop reads.
   The shop card in Settings (market.js) keeps the farm's place, pickup and delivery, and "other"
   products the farm doesn't keep stock of here (honey, vegetables…). */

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
  sf_reservedN: ['{n} reserved', '{n} të rezervuara'],
  sf_allInStock: ['All in stock', 'Gjithë stoku'],
  sf_setAmount: ['A set amount', 'Një sasi e caktuar'],
  sf_showIt: ['Show in the store', 'Shfaqe në vitrinë'],
  sf_howMany: ['How much can customers order?', 'Sa mund të porosisin blerësit?'],
  sf_amount: ['Amount for customers', 'Sasia për blerësit'],
  sf_amountHint: ['Keep the rest for your regular buyers.', 'Pjesën tjetër mbaje për blerësit e rregullt.'],
  sf_allHint: ['Follows your stock by itself as you milk, collect, make and sell.', 'Ndjek stokun vetë, kur mjel, mbledh, bën dhe shet.'],
  sf_price: ['Price per {u} for customers', 'Çmimi për {u} për blerësit'],
  sf_priceHint: ['Your normal price, the same as in sales. Changing it here changes it everywhere.', 'Çmimi yt i zakonshëm, i njëjti si te shitjet. Po ta ndryshosh këtu, ndryshon kudo.'],
  sf_priceHintMeat: ['Meat has no normal price: write what customers pay per kg.', 'Mishi nuk ka çmim të zakonshëm: shkruaj sa paguajnë blerësit për kg.'],
  sf_needAmount: ['Write how much customers can order.', 'Shkruaj sa mund të porosisin blerësit.'],
  sf_moreThanStock: ['You only have {n} {w} in stock.', 'Në stok ke vetëm {n} {w}.'],
  sf_needPrice: ['Write the price customers pay.', 'Shkruaj çmimin që paguajnë blerësit.'],
  sf_meatFrom: ['Meat from {x}', 'Mish nga {x}'],
  sf_noAccount: ['Customers see the store when the farm uses accounts (log in). What you set here is kept.',
                 'Blerësit e shohin vitrinën kur ferma përdor llogari (hyrje). Çfarë cakton këtu ruhet.'],
  sf_noTables: ['The shop is not set up on the server yet, so customers can\'t see this.',
                'Dyqani ende nuk është vendosur në server, ndaj blerësit nuk e shohin.'],
  sf_notPublished: ['Customers don\'t see your farm yet: turn on "Show my farm to customers" in Settings → Ferma Market.',
                    'Blerësit ende nuk e shohin fermën: ndize "Shfaqe fermën time te blerësit" te Cilësimet → Ferma Market.'],
  sf_live: ['Customers see these products in Ferma Market. Stock and amounts update by themselves.',
            'Blerësit i shohin këto prodhime në Ferma Market. Stoku dhe sasitë përditësohen vetë.'],
  sf_ownerOnly: ['Only the owner sends the store to customers.', 'Vetëm pronari e dërgon vitrinën te blerësit.'],
  sf_openShop: ['Farm place, pickup and delivery', 'Vendi i fermës, marrja dhe dërgesa']
});

const sfEntry = key => Store.state.storefront.find(e => e.id === key) || null;

// Everything the farm could put in the store, with what is in stock right now.
function storeItems() {
  const s = S(), out = [];
  // reserved: kept for open reservations (accepted customer orders become reservations too), so not for the store
  const add = (key, info, stock, reserved) => out.push({ key, name: info.name, unit: info.unit, whole: info.whole, icon: info.icon, color: info.color, price: info.price || 0, cur: info.cur || s.cur,
    stock: Math.max(0, stock), reserved: Math.max(0, reserved || 0) });
  add('milk', itemInfo('milk'), itemStock('milk'), reservedOf('milk'));
  add('eggs', itemInfo('eggs'), itemStock('eggs'), reservedOf('eggs'));
  for (const p of Store.state.products) if (p.active !== false) add(p.id, itemInfo(p.id), itemStock(p.id), reservedOf(p.id));
  // meat: each slaughtered animal that still has kg left (only when its meat weight is written)
  for (const b of Store.state.butchers) {
    const left = meatKgLeft(b);
    if (left > 0) add('meat:' + b.id, { name: t('sf_meatFrom', { x: butcherName(b) }), unit: 'kg', whole: false, icon: 'meat', color: 'var(--c-bull)', price: 0, cur: s.cur }, round2(left));
  }
  return out;
}

// how much customers can order now: nothing when hidden, never more than in stock and not reserved
const sfFree = item => Math.max(0, round2(item.stock - item.reserved));
function sfAvailable(item, e) {
  if (!e || !e.show) return 0;
  return e.mode === 'fixed' ? Math.min(e.qty || 0, sfFree(item)) : sfFree(item);
}
// the price customers pay: the farm's normal price (same as in sales); meat has none, so its own
const isMeat = key => key.startsWith('meat:');
const sfPrice = (item, e) => (isMeat(item.key) ? { price: (e && e.price) || 0, cur: (e && e.cur) || item.cur } : { price: item.price, cur: item.cur });
// write the normal price: milk and eggs in Settings, a dairy product on the product
function setNormalPrice(key, price, cur) {
  const s = S();
  if (key === 'milk') { s.bottlePrice = price; s.bottlePriceCur = cur; return; }
  if (key === 'eggs') { s.eggPrice = price; s.eggPriceCur = cur; return; }
  const p = productById(key);
  if (p) { p.price = price; p.cur = cur; }
}

function sfRow(i) {
  const e = sfEntry(i.key), on = !!(e && e.show), avail = sfAvailable(i, e), p = sfPrice(i, e);
  const sub = t('inStockNow', { n: fmtNum(i.stock, 2), w: unitWord(i.unit, i.stock) }) +
    (i.reserved > 0 ? ' · ' + t('sf_reservedN', { n: fmtNum(i.reserved, 2) }) : '') +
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
    html += '<p class="muted small pad">' + icon('info') + ' ' + esc(t(StoreSync.status())) + '</p>';
    if (StoreSync.mk() && StoreSync.mk().on()) html += '<button class="btn" data-act="go" data-to="settings">' + icon('store') + '<span>' + esc(t('sf_openShop')) + '</span></button>';
    el.innerHTML = html;
    StoreSync.soon(300);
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
        { key: 'price', label: t('sf_price', { u: unitWord(i.unit, 1) }), type: 'money', show: v => !!v.show, hint: t(isMeat(key) ? 'sf_priceHintMeat' : 'sf_priceHint') },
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
        if (isMeat(key)) { r.price = round2(num0(v.price)); r.cur = v.cur || S().cur; }
        else { setNormalPrice(key, round2(num0(v.price)), v.cur || S().cur); r.price = null; r.cur = null; }
        StoreSync.soon(300);
      }
    });
  }
};

Actions['sf.edit'] = d => StoreForm.open(d.key);

/* ---------- Send the store to the customer shop (Supabase `listings`) ----------
   Only the owner can write listings (row-level security). Runs after a Storefront save, and a few
   seconds after any other change (a sale or a milking changes the stock, so "how many left" too).
   `available` needs the column from supabase/storefront.sql; without it, only "sold out" is sent. */
const StoreSync = {
  timer: null, running: null, again: false, lastSig: '', noAvail: false,
  mk() { return typeof Market !== 'undefined' ? Market : null; },
  status() {
    const m = this.mk();
    if (!m || !m.on()) return 'sf_noAccount';
    if (m.ready === false) return 'sf_noTables';
    if (!m.owner()) return 'sf_ownerOnly';
    if (!(m.profile && m.profile.published)) return 'sf_notPublished';
    return 'sf_live';
  },
  soon(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), ms == null ? 4000 : ms); },

  // what one store product looks like as a listing
  row(i, e, farmId) {
    const p = sfPrice(i, e), avail = round2(sfAvailable(i, e));
    const type = i.key === 'milk' ? 'milk' : i.key === 'eggs' ? 'eggs' : i.key.startsWith('meat:') ? 'meat' : 'dairy';
    const unit = i.key === 'milk' ? t('mk_bottle', { n: fmtNum(bottleSize()) }) : unitWord(i.unit, 1);
    return { farm_id: farmId, type, name: i.name, unit, price: round2(conv(p.price, p.cur, 'MKD')), sold_out: !(avail > 0), active: true,
      item: type === 'meat' ? null : i.key, item_qty: 1, available: avail };
  },

  // products the shop card added before the Storefront tab existed become Storefront entries, once
  adopt(m) {
    let changed = false;
    for (const l of m.listings) {
      if (!l.item || Store.state.storefront.some(e => e.listing === l.id || e.id === l.item)) continue;
      const i = storeItems().find(x => x.key === l.item);
      if (!i) continue;
      Store.state.storefront.push({ id: i.key, show: !!l.active, mode: 'all', qty: null, price: null, cur: null, listing: l.id });   // the normal price is used
      changed = true;
    }
    if (changed) Store.save();
  },

  push() {
    if (this.running) { this.again = true; return this.running; }
    this.running = this._push().catch(e => console.warn('Storefront → shop:', e)).finally(() => {
      this.running = null;
      if (this.again) { this.again = false; this.soon(1000); }
    });
    return this.running;
  },
  async _push() {
    const m = this.mk();
    if (!m || !m.on() || !m.owner()) return;
    await m.load();
    if (!m.ready) return;
    this.adopt(m);
    const sb = m.sb(), farmId = m.farm().id, items = storeItems();
    const byItem = Object.fromEntries(m.listings.filter(l => l.item).map(l => [l.item, l]));
    const want = Store.state.storefront.map(e => {
      const i = items.find(x => x.key === e.id);
      const id = e.listing || (byItem[e.id] && byItem[e.id].id) || null;
      return { e, id, row: e.show && i && (sfPrice(i, e).price > 0) ? this.row(i, e, farmId) : null };
    });
    const sig = JSON.stringify([farmId, this.noAvail, want.map(w => [w.e.id, w.id, w.row])]);
    if (sig === this.lastSig) return;
    let saved = false;
    for (const w of want) {
      if (!w.row && !w.id) continue;                          // hidden and never sent
      const row = w.row ? Object.assign({}, w.row) : { active: false };
      if (this.noAvail) delete row.available;
      let r = await this.write(sb, w.id, row);
      if (r.error && 'available' in row && /available/.test(r.error.message || '')) {   // column not added yet
        this.noAvail = true; delete row.available; r = await this.write(sb, w.id, row);
      }
      if (r.error) throw r.error;
      if (!w.id && r.data && r.data.id) { w.e.listing = r.data.id; saved = true; }
      else if (w.id && w.e.listing !== w.id) { w.e.listing = w.id; saved = true; }
    }
    if (saved) Store.save();
    this.lastSig = saved ? '' : sig;
    await m.load(true);
  },
  write(sb, id, row) {
    return id ? sb.from('listings').update(row).eq('id', id) : sb.from('listings').insert(row).select('id').single();
  }
};

// stock changes (sales, milking, cheese made…) change how many customers can order
(function () {
  const save = Store.save;
  Store.save = function () { const r = save.apply(this, arguments); StoreSync.soon(); return r; };
})();
document.addEventListener('ferma:login', () => { StoreSync.lastSig = ''; StoreSync.soon(2500); });
