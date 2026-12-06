/* Ferma Market: the Supabase side (same project as the farmer app).
   Tables and functions: supabase-customer.sql. Everything here fails soft: when Supabase is not set up,
   the customer tables are not created yet, or there is no internet, the page keeps the example farms
   from js/farms.js and the demo login. */
'use strict';

const Backend = (() => {
  const cfg = typeof FERMA_CONFIG === 'object' ? FERMA_CONFIG : {};
  const lib = typeof supabase !== 'undefined' && supabase.createClient ? supabase : null;
  const sb = lib && cfg.supabaseUrl && cfg.supabaseAnonKey ? lib.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;
  const check = ({ data, error }) => { if (error) throw error; return data; };
  // "the table is not there yet" (supabase-customer.sql not run): not an error for the page, just no real farms
  const missing = e => e && (e.code === 'PGRST205' || e.code === '42P01' || /schema cache|does not exist/i.test(e.message || ''));
  const num = v => (v === null || v === undefined || v === '' ? null : Number(v));

  const api = {
    on: !!sb,            // Supabase configured and its library loaded
    ready: false,        // the customer tables exist (set by loadFarms)
    user: null,          // { id, email }
    profile: null,       // { name, phone, village, address, lat, lng }

    /* Published farms with their products and ratings, in the shape js/farms.js uses. null = not available. */
    async loadFarms() {
      if (!sb) return null;
      try {
        const [p, l, r] = await Promise.all([
          sb.from('farm_profiles').select('*').eq('published', true),
          sb.from('listings').select('*').eq('active', true),
          sb.from('farm_ratings').select('*')
        ]);
        const err = p.error || l.error || r.error;
        if (err) { if (missing(err)) return null; throw err; }
        api.ready = true;
        const rate = Object.fromEntries((r.data || []).map(x => [x.farm_id, x]));
        return (p.data || []).filter(f => f.lat != null && f.lng != null).map(f => ({
          id: f.farm_id, real: true, name: f.name || '—', village: f.village || '', address: f.address || '',
          lat: Number(f.lat), lng: Number(f.lng), about: f.about || '', pickup: f.pickup || '',
          delivers: !!f.delivers, deliveryFee: Number(f.delivery_fee || 0), since: f.since || '',
          rating: Number((rate[f.farm_id] || {}).rating || 0), reviews: Number((rate[f.farm_id] || {}).reviews || 0),
          photo: f.photo_url || '', logo: f.logo_url || '',
          products: (l.data || []).filter(x => x.farm_id === f.farm_id)
            .map(x => ({ id: x.id, type: x.type, name: x.name, unit: x.unit, price: Number(x.price), soldOut: !!x.sold_out }))
        })).filter(f => f.products.length);   // nothing to sell yet: not on the map
      } catch (e) {
        console.warn('Ferma Market: farms from Supabase not loaded', e);
        return null;
      }
    },

    /* ---------- accounts ---------- */
    async restore() {
      if (!sb) return null;
      try {
        const { data } = await sb.auth.getSession();
        const u = data && data.session && data.session.user;
        if (!u) return null;
        api.user = { id: u.id, email: u.email || '' };
        await api.loadProfile(u.user_metadata);
        return api.user;
      } catch (e) { return null; }
    },
    async loadProfile(meta) {
      let row = null;
      try { row = check(await sb.from('customers').select('*').eq('user_id', api.user.id).maybeSingle()); }
      catch (e) { if (!missing(e)) console.warn(e); }
      meta = meta || {};
      if (!row && api.ready) {
        // first login after a sign-up that needed the email confirmed: make the customer row now
        row = { user_id: api.user.id, name: meta.name || api.user.email.split('@')[0], phone: meta.phone || '' };
        try { await sb.from('customers').upsert(row); } catch (e) { /* shown as a toast when they order */ }
      }
      row = row || {};
      api.profile = { name: row.name || meta.name || api.user.email.split('@')[0], phone: row.phone || meta.phone || '',
        village: row.village || '', address: row.address || '', lat: num(row.lat), lng: num(row.lng) };
      return api.profile;
    },
    async signIn(email, password) {
      const d = check(await sb.auth.signInWithPassword({ email, password }));
      api.user = { id: d.user.id, email: d.user.email || email };
      await api.loadProfile(d.user.user_metadata);
      return api.user;
    },
    async signUp({ email, password, name, phone }) {
      const d = check(await sb.auth.signUp({ email, password, options: { data: { name, phone }, emailRedirectTo: location.origin + location.pathname } }));
      if (!d.session) return { needsConfirm: true };
      api.user = { id: d.user.id, email: d.user.email || email };
      if (api.ready) check(await sb.from('customers').upsert({ user_id: api.user.id, name, phone }));
      await api.loadProfile({ name, phone });
      return { user: api.user };
    },
    async signOut() { if (sb) await sb.auth.signOut({ scope: 'local' }); api.user = null; api.profile = null; },
    /* name, phone, village, address, lat, lng */
    async saveProfile(changes) {
      Object.assign(api.profile, changes);
      if (!api.ready) return api.profile;
      const p = api.profile;
      check(await sb.from('customers').upsert({ user_id: api.user.id, name: p.name, phone: p.phone, village: p.village || '',
        address: p.address || '', lat: p.lat, lng: p.lng }));
      return p;
    },

    /* ---------- orders ---------- */
    async placeOrder({ farmId, items, ship, day, note }) {
      return check(await sb.rpc('place_order', { p_farm: farmId, p_items: items, p_ship: ship, p_day: day, p_note: note || '' }));
    },
    async myOrders() {
      return check(await sb.from('orders').select('id, farm_id, status, ship, day, total, address, created_at, order_items(name, unit, qty, price)')
        .eq('customer_id', api.user.id).order('created_at', { ascending: false }).limit(20));
    },
    async cancelOrder(id) { check(await sb.from('orders').update({ status: 'cancelled' }).eq('id', id)); },
    async reviews(farmId) {
      try { return check(await sb.from('reviews').select('stars, body, created_at').eq('farm_id', farmId).order('created_at', { ascending: false }).limit(5)); }
      catch (e) { return []; }
    },
    async addReview({ orderId, farmId, stars, body }) {
      check(await sb.from('reviews').insert({ order_id: orderId, farm_id: farmId, customer_id: api.user.id, stars, body: body || '' }));
    }
  };
  return api;
})();
