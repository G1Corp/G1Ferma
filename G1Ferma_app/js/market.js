'use strict';
/* Ferma Market, the farmer's side (Person 1).
   - Settings → "Ferma Market": the owner puts the farm on the customers' map: location (on a map),
     village, pickup hours, delivery, and the products with prices.
   - Today → "Orders from customers": accept or decline; an accepted order becomes a normal reservation
     in the calendar (for milk, eggs and dairy products), so stock and "handed over" work as always.
   Tables: customer-template/supabase-customer.sql (same Supabase project). Only with accounts on (login.js).
   Until that SQL is run, the Settings card says so and Today shows nothing. */

Object.assign(L, {
  mk_title: ['Ferma Market', 'Ferma Market'],
  mk_live: ['Customers see your farm on the map.', 'Blerësit e shohin fermën tënde në hartë.'],
  mk_hidden: ['Not shown to customers yet.', 'Ende nuk u shfaqet blerësve.'],
  mk_noTables: ['The shop is not set up on the server yet (customer-template/supabase-customer.sql).', 'Dyqani ende nuk është vendosur në server (customer-template/supabase-customer.sql).'],
  mk_ownerOnly: ['Only the owner changes the shop.', 'Vetëm pronari e ndryshon dyqanin.'],
  mk_setup: ['Set up the shop', 'Përgatit dyqanin'],
  mk_edit: ['Change the shop', 'Ndrysho dyqanin'],
  mk_publish: ['Show my farm to customers', 'Shfaqe fermën time te blerësit'],
  mk_name: ['Name customers see', 'Emri që shohin blerësit'],
  mk_village: ['Village', 'Fshati'],
  mk_address: ['Road or directions to the farm', 'Rruga ose udhëzime për te ferma'],
  mk_where: ['Where is the farm?', 'Ku është ferma?'],
  mk_whereHint: ['Move the map so the pin is on the farm. Customers come here to pick up.', 'Lëviz hartën që kunja të jetë te ferma. Blerësit vijnë këtu për të marrë.'],
  mk_gps: ['Use this phone’s location', 'Përdor vendndodhjen e telefonit'],
  mk_gpsNo: ['Location not available. Move the map by hand.', 'Vendndodhja nuk u gjet. Lëvize hartën me dorë.'],
  mk_mapNo: ['The map needs internet.', 'Harta ka nevojë për internet.'],
  mk_about: ['About the farm', 'Për fermën'],
  mk_aboutPh: ['e.g. Family farm, 12 cows on pasture. Cheese made every morning.', 'p.sh. Fermë familjare, 12 lopë në kullotë. Djathë çdo mëngjes.'],
  mk_pickup: ['When can customers pick up?', 'Kur mund të vijnë blerësit?'],
  mk_pickupPh: ['e.g. Every day 16:00–19:00', 'p.sh. Çdo ditë 16:00–19:00'],
  mk_delivers: ['We also deliver', 'Edhe e dërgojmë'],
  mk_fee: ['Delivery price', 'Çmimi i dërgesës'],
  mk_since: ['Farming since (year)', 'Fermë që nga (viti)'],
  mk_products: ['What customers can buy', 'Çfarë mund të blejnë blerësit'],
  mk_others: ['Other products (honey, vegetables…)', 'Prodhime të tjera (mjaltë, perime…)'],
  mk_inStore: ['Milk, eggs, dairy and meat: choose them in the Storefront tab, with how many customers can order.', 'Qumështi, vezët, bulmeti dhe mishi: zgjidhi te skeda Vitrina, bashkë me sasinë për blerësit.'],
  mk_add: ['Other product', 'Prodhim tjetër'],
  mk_prodName: ['Name', 'Emri'],
  mk_unit: ['Unit', 'Njësia'],
  mk_unitPh: ['kg, 1 L jar…', 'kg, kavanoz 1 L…'],
  mk_soldOut: ['Sold out', 'Mbaroi'],
  mk_remove: ['Remove', 'Hiqe'],
  mk_type_milk: ['Milk', 'Qumësht'], mk_type_dairy: ['Cheese & dairy', 'Djathë & bulmet'], mk_type_eggs: ['Eggs', 'Vezë'],
  mk_type_meat: ['Meat', 'Mish'], mk_type_honey: ['Honey', 'Mjaltë'], mk_type_veg: ['Vegetables', 'Perime'],
  mk_bottle: ['{n} L bottle', 'shishe {n} L'],
  mk_eggs10: ['10 eggs', '10 vezë'],
  mk_needWhere: ['Put the pin on the farm first.', 'Vendos fillimisht kunjën te ferma.'],
  mk_needProd: ['Show at least one product: in the Storefront tab, or add another product here with a price.', 'Shfaq të paktën një prodhim: te skeda Vitrina, ose shto këtu një prodhim tjetër me çmim.'],
  mk_saved: ['Shop saved', 'Dyqani u ruajt'],
  mk_orders: ['Orders from customers', 'Porosi nga blerësit'],
  mk_pickupAt: ['picks up', 'e merr'],
  mk_delivery: ['delivery', 'dërgesë'],
  mk_accept: ['Accept', 'Prano'],
  mk_decline: ['Decline', 'Refuzo'],
  mk_declineAsk: ['Decline this order from {name}?', 'Ta refuzosh këtë porosi nga {name}?'],
  mk_handed: ['Handed over', 'U dorëzua'],
  mk_accepted: ['Accepted: it is in the calendar.', 'U pranua: është në kalendar.'],
  mk_acceptedOnly: ['Accepted.', 'U pranua.'],
  mk_isAccepted: ['accepted', 'pranuar'],
  mk_done: ['Marked as handed over', 'U shënua si e dorëzuar'],
  mk_err: ['Could not reach the shop: {e}', 'Nuk u lidh me dyqanin: {e}'],
  mk_customer: ['Customer', 'Blerës']
});
ICONS.store = '<path d="M4 9.5V20h16V9.5"/><path d="M3 9.5 5 4h14l2 5.5"/><path d="M3 9.5a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M10 20v-5h4v5"/>';
ICONS.pin = '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>';
ICONS.phone = '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>';

const MKT_TYPES = ['milk', 'dairy', 'eggs', 'meat', 'honey', 'veg'];
const MKT_HOME = { lat: 42.0106, lng: 20.9715 };   // Tetovo, when the farm has no pin yet

const Market = {
  ready: null,          // null: not checked yet; false: the customer tables are missing; true
  profile: null, listings: [], orders: [], people: {},
  loading: null, lastLoad: 0, sig: '',

  sb() { return window.fermaSupabase || null; },
  farm() { return (typeof Login !== 'undefined' && Login.state && Login.state.farm) || null; },
  on() { return !!(this.sb() && this.farm()); },
  owner() { const f = this.farm(); return !!f && f.role === 'owner'; },
  missing(e) { return e && (e.code === 'PGRST205' || e.code === '42P01' || /schema cache|does not exist/i.test(e.message || '')); },

  async load(force) {
    if (!this.on()) return;
    if (this.loading) return this.loading;
    if (!force && Date.now() - this.lastLoad < 10000) return;
    const sb = this.sb(), id = this.farm().id;
    this.loading = (async () => {
      try {
        const [p, l, o] = await Promise.all([
          sb.from('farm_profiles').select('*').eq('farm_id', id).maybeSingle(),
          sb.from('listings').select('*').eq('farm_id', id).eq('active', true),
          sb.from('orders').select('id, customer_id, status, ship, day, total, note, address, lat, lng, created_at, order_items(listing_id, name, unit, qty, price)')
            .eq('farm_id', id).in('status', ['requested', 'accepted']).order('day').limit(50)
        ]);
        const err = p.error || l.error || o.error;
        if (err) { if (this.missing(err)) this.ready = false; else throw err; return; }
        this.ready = true;
        this.profile = p.data; this.listings = l.data || []; this.orders = o.data || [];
        const ids = [...new Set(this.orders.map(x => x.customer_id))].filter(x => !this.people[x]);
        if (ids.length) {
          const c = await sb.from('customers').select('user_id, name, phone').in('user_id', ids);
          (c.data || []).forEach(x => { this.people[x.user_id] = x; });
        }
      } catch (e) { console.warn('Ferma Market:', e); }
      finally { this.lastLoad = Date.now(); this.loading = null; }
    })();
    return this.loading;
  },

  // re-draw the screen when something changed (new order, answered on another phone)
  refresh(force) {
    const before = this.sig;
    return this.load(force).then(() => {
      this.sig = JSON.stringify([this.ready, this.profile && this.profile.updated_at, this.orders.map(o => o.id + o.status)]);
      const tab = App.route && App.route.tab;
      if (this.sig !== before && (tab === 'today' || tab === 'settings') && !Sheets.stack.length) App.render();
    });
  },

  /* ---------- Settings card ---------- */
  card() {
    let html = '<section class="card market-card"><h3 class="card-title">' + icon('store') + esc(t('mk_title')) + '</h3>';
    if (this.ready === false) return html + '<p class="muted pad">' + esc(t('mk_noTables')) + '</p></section>';
    if (this.ready === null) return html + '<p class="muted pad">…</p></section>';
    const p = this.profile;
    html += '<div class="rows"><div class="row"><span class="row-ic" style="--c:' + (p && p.published ? 'var(--good)' : 'var(--ink3)') + '">' + icon(p && p.published ? 'check' : 'store') + '</span>' +
      '<span class="row-main"><b>' + esc(p && p.published ? t('mk_live') : t('mk_hidden')) + '</b>' +
      (p ? '<small>' + esc([p.village, this.listings.length + ' × ' + t('mk_products').toLowerCase()].filter(Boolean).join(' · ')) + '</small>' : '') + '</span></div></div>';
    html += this.owner()
      ? '<button class="btn wide" data-act="market.edit">' + icon(p ? 'edit' : 'plus') + '<span>' + esc(t(p ? 'mk_edit' : 'mk_setup')) + '</span></button>'
      : '<p class="muted pad">' + esc(t('mk_ownerOnly')) + '</p>';
    return html + '</section>';
  },

  // listings the Storefront tab handles (storefront.js); the form only shows the others
  fromStore(l) { return !!l.item || (Store.state.storefront || []).some(e => e.listing === l.id); },
  others() { return this.listings.filter(l => !this.fromStore(l)); },

  /* ---------- the shop form ---------- */
  prodRow(x) {
    return '<div class="mk-prod" data-id="' + esc(x.id || '') + '" data-item="' + esc(x.item || '') + '" data-qty="' + esc(x.item_qty || 1) + '">' +
      '<select class="inp" name="type" aria-label="' + esc(t('mk_type_milk')) + '">' + MKT_TYPES.map(k => '<option value="' + k + '"' + (x.type === k ? ' selected' : '') + '>' + esc(t('mk_type_' + k)) + '</option>').join('') + '</select>' +
      '<input class="inp" name="name" placeholder="' + esc(t('mk_prodName')) + '" value="' + esc(x.name || '') + '" maxlength="80">' +
      '<input class="inp" name="unit" placeholder="' + esc(t('mk_unitPh')) + '" value="' + esc(x.unit || '') + '" maxlength="40">' +
      '<span class="inp-wrap"><input class="inp" name="price" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="' + esc(x.price === 0 ? 0 : x.price || '') + '"><span class="suffix">den</span></span>' +
      '<label class="mk-check"><input type="checkbox" name="soldOut"' + (x.sold_out ? ' checked' : '') + '> ' + esc(t('mk_soldOut')) + '</label>' +
      '<button type="button" class="iconbtn" data-act="market.rmProd" aria-label="' + esc(t('mk_remove')) + '">' + icon('trash') + '</button></div>';
  },
  // a farm without a shop yet starts from the example farm's profile (demo.js), if one was loaded
  draft() { return this.profile ? null : (S().marketDraft || null); },
  edit() {
    const f = this.farm(), draft = this.draft(), p = this.profile || draft || {}, has = !!this.profile;
    const lat = p.lat != null ? p.lat : null, lng = p.lng != null ? p.lng : null;
    const sugg = [];   // milk, eggs and dairy are chosen in the Storefront tab now
    const html = '<form class="form mk-form" novalidate>' +
      '<label class="mk-switch"><input type="checkbox" name="published"' + (has ? (p.published ? ' checked' : '') : ' checked') + '><span>' + esc(t('mk_publish')) + '</span></label>' +
      '<label class="field"><span class="flabel">' + esc(t('mk_name')) + '</span><input class="inp" name="shopName" maxlength="80" value="' + esc(p.name || f.name || '') + '"></label>' +
      '<div class="field"><span class="flabel">' + esc(t('mk_where')) + '</span><small class="fhint">' + esc(t('mk_whereHint')) + '</small>' +
        '<div class="mk-map"><div id="mk-map"></div><span class="mk-pin">' + icon('pin') + '</span></div>' +
        '<button type="button" class="btn" data-act="market.gps">' + icon('pin') + '<span>' + esc(t('mk_gps')) + '</span></button></div>' +
      '<label class="field"><span class="flabel">' + esc(t('mk_village')) + '</span><input class="inp" name="village" maxlength="60" value="' + esc(p.village || '') + '"></label>' +
      '<label class="field"><span class="flabel">' + esc(t('mk_address')) + '</span><input class="inp" name="address" maxlength="120" value="' + esc(p.address || '') + '"></label>' +
      '<label class="field"><span class="flabel">' + esc(t('mk_pickup')) + '</span><input class="inp" name="pickup" maxlength="80" placeholder="' + esc(t('mk_pickupPh')) + '" value="' + esc(p.pickup || '') + '"></label>' +
      '<label class="mk-switch"><input type="checkbox" name="delivers"' + (p.delivers ? ' checked' : '') + '><span>' + esc(t('mk_delivers')) + '</span></label>' +
      '<label class="field mk-fee"' + (p.delivers ? '' : ' hidden') + '><span class="flabel">' + esc(t('mk_fee')) + '</span><span class="inp-wrap"><input class="inp" name="fee" type="number" inputmode="decimal" min="0" step="any" value="' + esc(p.delivery_fee != null ? Number(p.delivery_fee) : 100) + '"><span class="suffix">den</span></span></label>' +
      '<label class="field"><span class="flabel">' + esc(t('mk_about')) + '</span><textarea class="inp" name="about" rows="3" maxlength="600" placeholder="' + esc(t('mk_aboutPh')) + '">' + esc(p.about || '') + '</textarea></label>' +
      '<label class="field"><span class="flabel">' + esc(t('mk_since')) + '</span><input class="inp" name="since" type="number" inputmode="numeric" min="1900" max="' + new Date().getFullYear() + '" value="' + esc(p.since || '') + '"></label>' +
      '<div class="field"><span class="flabel">' + esc(t('mk_products')) + '</span>' +
        '<button type="button" class="btn" data-act="go" data-to="store">' + icon('store') + '<span>' + esc(t('nav_store')) + '</span></button>' +
        '<small class="fhint">' + esc(t('mk_inStore')) + '</small></div>' +
      '<div class="field"><span class="flabel">' + esc(t('mk_others')) + '</span><div class="mk-prods">' + (draft && draft.others && !this.others().length ? draft.others : this.others()).map(x => this.prodRow(x)).join('') + '</div>' +
        '<div class="mk-adds">' + sugg.map((x, i) => '<button type="button" class="chip" data-act="market.addProd" data-i="' + i + '">' + icon('plus') + esc(x.name) + '</button>').join('') +
        '<button type="button" class="chip" data-act="market.addProd" data-i="-1">' + icon('plus') + esc(t('mk_add')) + '</button></div></div>' +
      '<p class="mk-msg bad" hidden></p>' +
      '<button class="btn primary big" type="submit">' + esc(t('save')) + '</button></form>';
    this._sugg = sugg;
    Sheets.open({
      title: t('mk_title'), html,
      onMount: wrap => {
        const form = $('form', wrap);
        form.addEventListener('submit', e => { e.preventDefault(); this.save(form); });
        form.delivers.addEventListener('change', () => { $('.mk-fee', form).hidden = !form.delivers.checked; });
        this.mapIn($('#mk-map', wrap), lat, lng);
      }
    });
  },
  async mapIn(el, lat, lng) {
    this.pin = lat != null ? { lat, lng } : null;
    try { await loadLeaflet(); } catch (e) { el.innerHTML = '<p class="muted pad">' + esc(t('mk_mapNo')) + '</p>'; return; }
    const at = this.pin || MKT_HOME;
    const LF = window.L;   // Leaflet; the bare name L is the app's word list (i18n.js)
    const m = this.map = LF.map(el, { attributionControl: false }).setView([at.lat, at.lng], this.pin ? 16 : 12);
    LF.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(m);
    m.on('moveend', () => { const c = m.getCenter(); this.pin = { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }; });
    setTimeout(() => m.invalidateSize(), 80);
    // a first-time farmer is usually standing on the farm: try the phone's location straight away
    if (!this.pin) this.gps(true);
  },
  gps(quiet) {
    if (!navigator.geolocation) { if (!quiet) toast(t('mk_gpsNo')); return; }
    navigator.geolocation.getCurrentPosition(
      pos => { if (this.map) this.map.setView([pos.coords.latitude, pos.coords.longitude], 17); },
      () => { if (!quiet) toast(t('mk_gpsNo')); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  },
  async save(form) {
    const msg = $('.mk-msg', form), say = k => { msg.textContent = t(k); msg.hidden = false; msg.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    const prods = $$('.mk-prod', form).map(r => ({
      id: r.dataset.id || null, item: r.dataset.item || null, item_qty: Number(r.dataset.qty) || 1,
      type: $('[name=type]', r).value, name: $('[name=name]', r).value.trim(), unit: $('[name=unit]', r).value.trim(),
      price: parseFloat($('[name=price]', r).value), sold_out: $('[name=soldOut]', r).checked
    })).filter(x => x.name);
    const published = form.published.checked;
    if (published && !this.pin) return say('mk_needWhere');
    const fromStore = (Store.state.storefront || []).some(e => e.show);
    if (prods.some(x => !(x.price >= 0)) || (published && !prods.length && !fromStore)) return say('mk_needProd');
    const sb = this.sb(), farmId = this.farm().id, btn = $('button[type=submit]', form);
    btn.disabled = true;
    try {
      // the shop name field is shopName, not name: form.name would also match the product rows
      const prof = {
        farm_id: farmId, published, name: form.shopName.value.trim() || this.farm().name, village: form.village.value.trim(), address: form.address.value.trim(),
        about: form.about.value.trim(), pickup: form.pickup.value.trim(), delivers: form.delivers.checked,
        delivery_fee: form.delivers.checked ? Math.max(0, parseFloat(form.fee.value) || 0) : 0,
        lat: this.pin ? this.pin.lat : null, lng: this.pin ? this.pin.lng : null,
        since: parseInt(form.since.value, 10) || null, updated_at: new Date().toISOString()
      };
      const pic = this.profile || this.draft() || {};   // keep the photo and logo (the example farms bring theirs)
      if (pic.photo_url) prof.photo_url = pic.photo_url;
      if (pic.logo_url) prof.logo_url = pic.logo_url;
      let r = await sb.from('farm_profiles').upsert(prof);
      if (r.error) throw r.error;
      const row = x => ({ farm_id: farmId, type: x.type, name: x.name, unit: x.unit, price: x.price, sold_out: x.sold_out, active: true, item: x.item, item_qty: x.item_qty });
      const keep = new Set(prods.filter(x => x.id).map(x => x.id));
      const jobs = prods.filter(x => x.id).map(x => sb.from('listings').update(row(x)).eq('id', x.id));
      const fresh = prods.filter(x => !x.id).map(row);
      if (fresh.length) jobs.push(sb.from('listings').insert(fresh));
      this.others().filter(x => !keep.has(x.id)).forEach(x => jobs.push(sb.from('listings').update({ active: false }).eq('id', x.id)));
      for (const res of await Promise.all(jobs)) if (res.error) throw res.error;
    } catch (e) {
      btn.disabled = false;
      msg.textContent = t('mk_err', { e: e.message || e }); msg.hidden = false;
      return;
    }
    await this.load(true);
    if (typeof StoreSync !== 'undefined') { StoreSync.lastSig = ''; StoreSync.push(); }   // the Storefront products too
    Sheets.close();
    toast(t('mk_saved'));
    App.render();
  },

  /* ---------- Today: orders ---------- */
  ordersCard() {
    if (!this.ready || !this.orders.length) return '';
    const name = o => (this.people[o.customer_id] || {}).name || t('mk_customer');
    const rows = this.orders.map(o => {
      const c = this.people[o.customer_id] || {};
      const items = (o.order_items || []).map(i => fmtNum(Number(i.qty)) + ' × ' + i.name + (i.unit ? ' (' + i.unit + ')' : '')).join(', ');
      const where = o.ship === 'delivery'
        ? t('mk_delivery') + (o.address ? ': ' + o.address : '') + (o.lat != null ? ' · <a href="https://www.openstreetmap.org/?mlat=' + o.lat + '&mlon=' + o.lng + '#map=17/' + o.lat + '/' + o.lng + '" target="_blank" rel="noopener">' + icon('pin') + '</a>' : '')
        : esc(t('mk_pickupAt'));
      const acts = o.status === 'requested'
        ? '<button class="btn small" data-act="market.decline" data-id="' + o.id + '">' + esc(t('mk_decline')) + '</button><button class="btn small primary" data-act="market.accept" data-id="' + o.id + '">' + icon('check') + '<span>' + esc(t('mk_accept')) + '</span></button>'
        : '<span class="badge">' + esc(t('mk_isAccepted')) + '</span><button class="btn small" data-act="market.done" data-id="' + o.id + '">' + icon('check') + '<span>' + esc(t('mk_handed')) + '</span></button>';
      return '<div class="mk-order' + (o.status === 'requested' ? ' new' : '') + '">' +
        '<div class="mk-order-top"><b>' + esc(name(o)) + '</b>' + (c.phone ? ' <a class="mk-tel" href="tel:' + esc(c.phone) + '">' + icon('phone') + esc(c.phone) + '</a>' : '') +
        '<span class="mk-total">' + esc(fmtMoney(Number(o.total), 'MKD')) + '</span></div>' +
        '<div class="mk-order-items">' + esc(items) + '</div>' +
        '<small class="muted">' + esc(fmtDate(o.day, 'short')) + ' · ' + where + '</small>' +
        '<div class="mk-order-acts">' + acts + '</div></div>';
    }).join('');
    const n = this.orders.filter(o => o.status === 'requested').length;
    return '<section class="card mk-orders"><h3 class="card-title">' + icon('store') + esc(t('mk_orders')) + (n ? ' <span class="count-pill">' + n + '</span>' : '') + '</h3>' + rows + '</section>';
  },
  async setStatus(id, status) {
    const r = await this.sb().from('orders').update({ status }).eq('id', id);
    if (r.error) throw r.error;
  },
  async accept(id) {
    const o = this.orders.find(x => x.id === id);
    if (!o) return;
    try { await this.setStatus(id, 'accepted'); } catch (e) { return toast(t('mk_err', { e: e.message })); }
    // into the calendar as reservations, for the products the farm keeps stock of
    const name = (this.people[o.customer_id] || {}).name || t('mk_customer');
    const byListing = Object.fromEntries(this.listings.map(x => [x.id, x]));
    const acts = (o.order_items || []).map(i => ({ i, l: byListing[i.listing_id] })).filter(x => x.l && x.l.item)
      .map(({ i, l }) => ({ type: 'reservation', item: l.item, qty: Math.round(Number(i.qty) * Number(l.item_qty || 1) * 100) / 100, date: o.day, newPerson: name, note: 'Ferma Market' }));
    let inCal = false;
    if (acts.length && window.FermaActions) {
      const before = new Set(Store.state.reservations.map(r => r.id));
      try { await FermaActions.apply(acts, { source: 'market' }); inCal = true; } catch (e) { console.warn('Ferma Market: reservation not made', e); }
      // remember which order they belong to, so "Handed over" can give them
      const made = Store.state.reservations.filter(r => !before.has(r.id));
      if (made.length) { made.forEach(r => { r.orderId = o.id; }); Store.save(); }
    }
    toast(t(inCal ? 'mk_accepted' : 'mk_acceptedOnly'));
    o.status = 'accepted';
    this.refresh(true);
    App.render();
  },
  async decline(id) {
    const o = this.orders.find(x => x.id === id);
    if (!o || !(await confirmDlg(t('mk_declineAsk', { name: (this.people[o.customer_id] || {}).name || t('mk_customer') }), t('mk_decline'), true))) return;
    try { await this.setStatus(id, 'declined'); } catch (e) { return toast(t('mk_err', { e: e.message })); }
    this.orders = this.orders.filter(x => x.id !== id);
    App.render(); this.refresh(true);
  },
  // the order's reservations (made when it was accepted); orders accepted before orderId was kept: by name, day and product
  orderRes(o, any) {
    const own = Store.state.reservations.filter(r => r.orderId === o.id);
    if (own.length) return own;
    const name = ((this.people[o.customer_id] || {}).name || '').trim().toLowerCase();
    const byListing = Object.fromEntries(this.listings.map(x => [x.id, x]));
    const items = (o.order_items || []).map(i => (byListing[i.listing_id] || {}).item).filter(Boolean);
    return Store.state.reservations.filter(r => (any || r.status === 'open') && !r.orderId && r.date === o.day && items.includes(r.item) && /Ferma Market/.test(r.note || '') &&
      name && (((Store.state.people.find(p => p.id === r.personId) || {}).name || '').trim().toLowerCase() === name));
  },
  async done(id) {
    const o = this.orders.find(x => x.id === id);
    try { await this.setStatus(id, 'done'); } catch (e) { return toast(t('mk_err', { e: e.message })); }
    // handed over: its reservations are given, so the sale is written and the stock goes down; the customer paid the shop price
    if (o) {
      const rs = this.orderRes(o);
      rs.forEach(r => this.settle(o, r));
      if (rs.length) Store.save();
    }
    this.orders = this.orders.filter(x => x.id !== id);
    toast(t('mk_done'));
    App.render(); this.refresh(true);
  },
  // the shop price of an order's product, per unit the farm counts (a listing can be a pack of item_qty)
  shopPrice(o, item) {
    const byListing = Object.fromEntries(this.listings.map(x => [x.id, x]));
    const it = (o.order_items || []).find(i => (byListing[i.listing_id] || {}).item === item);
    const l = it && byListing[it.listing_id];
    return it ? Math.round(Number(it.price) / Number((l && l.item_qty) || 1) * 100) / 100 : null;
  },
  // a shop order's reservation handed over: given (sale written, stock down), at the shop price and paid
  settle(o, r) {
    r.orderId = o.id;
    const sale = giveReservation(r);
    if (Store.state.ledger.some(e => e.type === 'pay' && e.ref === sale.id)) return;   // already paid in the sale form
    const p = this.shopPrice(o, r.item);
    if (p != null) { sale.price = p; sale.cur = itemInfo(r.item).cur || S().cur; }
    if (r.personId) Store.state.ledger.push({ id: uid(), type: 'pay', personId: r.personId, date: D.today(), amount: saleTotal(sale), cur: sale.cur, dir: 'in', ref: sale.id, note: 'Ferma Market' });
  },
  // a reservation given in the app (Give now, the sale form, or "Given" in its form): when it came from a shop
  // order, the order is paid and, once all its reservations are given, handed over for the customer too
  async given(r) {
    if (!this.on()) return;
    try { await this.load(); } catch (e) { /* offline: the order stays in the Today card */ }
    const o = (this.orders || []).find(x => x.status === 'accepted' && (r.orderId ? x.id === r.orderId : this.orderRes(x, true).includes(r)));
    if (!o) return;
    this.settle(o, r); Store.save();
    if (this.orderRes(o, true).every(x => x.status !== 'open')) {
      try { await this.setStatus(o.id, 'done'); this.orders = this.orders.filter(x => x.id !== o.id); } catch (e) { return toast(t('mk_err', { e: e.message })); }
    }
    App.render(); this.refresh(true);
  },
  // given back to waiting (Undo, or the status in its form): the shop order is open again
  async ungiven(r) {
    if (!r.orderId || !this.on()) return;
    try { await this.setStatus(r.orderId, 'accepted'); } catch (e) { return toast(t('mk_err', { e: e.message })); }
    App.render(); this.refresh(true);
  }
};

/* Leaflet (the map) is only loaded when the farmer opens the shop form: a local copy in vendor/leaflet. */
let leafletLoading = null;
function loadLeaflet() {
  if (window.L && window.L.map && window.L.tileLayer) return Promise.resolve();
  if (leafletLoading) return leafletLoading;
  leafletLoading = new Promise((ok, bad) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet/leaflet.css'; document.head.appendChild(css);
    const s = document.createElement('script'); s.src = 'vendor/leaflet/leaflet.js';
    s.onload = () => (window.L && window.L.map ? ok() : bad(new Error('leaflet'))); s.onerror = () => { leafletLoading = null; bad(new Error('leaflet')); };
    document.head.appendChild(s);
  });
  return leafletLoading;
}

Actions['market.edit'] = () => Market.edit();
Actions['market.gps'] = () => Market.gps(false);
Actions['market.addProd'] = (d, el) => {
  const i = +d.i, x = i >= 0 ? Market._sugg[i] : { type: 'honey', name: '', unit: 'kg', price: '' };
  const box = $('.mk-prods', el.closest('form'));
  box.insertAdjacentHTML('beforeend', Market.prodRow(x));
  if (i >= 0) el.remove(); else $('.mk-prod:last-child [name=name]', box).focus();
};
Actions['market.rmProd'] = (d, el) => el.closest('.mk-prod').remove();
Actions['market.accept'] = d => Market.accept(d.id);
Actions['market.decline'] = d => Market.decline(d.id);
Actions['market.done'] = d => Market.done(d.id);

/* The cards: Settings (under the Account card) and Today (orders, at the top) */
(function addMarketCards() {
  const set = Views.settings && Views.settings.render;
  if (set) Views.settings.render = function (el, arg) {
    set.call(this, el, arg);
    if (!Market.on()) return;
    const acc = $('.account-card', el);
    if (acc) acc.insertAdjacentHTML('afterend', Market.card()); else el.insertAdjacentHTML('afterbegin', Market.card());
    Market.refresh();
  };
  const today = Views.today && Views.today.render;
  if (today) Views.today.render = function (el, arg) {
    today.call(this, el, arg);
    if (!Market.on()) return;
    const html = Market.ordersCard();
    const at = $('.today-date', el);
    if (html) { if (at) at.insertAdjacentHTML('afterend', html); else el.insertAdjacentHTML('afterbegin', html); }
    Market.refresh();
  };
})();
document.addEventListener('ferma:login', () => { Market.ready = null; Market.lastLoad = 0; Market.refresh(true); });
document.addEventListener('ferma:logout', () => { Object.assign(Market, { ready: null, profile: null, listings: [], orders: [], people: {}, sig: '' }); });
// new orders while Today is open
setInterval(() => { if (document.visibilityState === 'visible' && App.route && App.route.tab === 'today') Market.refresh(true); }, 60000);
