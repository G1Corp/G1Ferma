'use strict';
/* Sync with Supabase: the farm's data is shared by everyone in the farm, and still works offline.
   Owner: Person 5. Database: supabase/schema.sql. Design: docs/Farm-Voice-Log-Hackathon-Plan.md.

   How it works
   - The phone keeps saving everything locally, exactly as before (Store → IndexedDB).
   - After every Store.flush() this file compares the farm with "base" (the last version it knows the
     server has) and puts what changed in the "outbox". The outbox is sent to the `records` table when
     there is internet, and it survives closing the app.
     So no other file has to say what it changed: forms, chat actions and undo are all picked up.
   - Changes from the other phones arrive by realtime (and a pull every 30 s, on start, when the app
     comes back to the screen or the internet comes back), go into Store.state, and the screen updates.
   - Same record changed on two phones: the last one sent wins. Deletes are sent as deleted = true.
   - Each list record is one row (collection = the list's name, id = the record's id).
     The farm-wide settings are one row ('settings', 'farm'), the chickens one row ('flock', 'flock').
     Language, calendar view and the like stay on each phone.

   The login screens (js/login.js, Person 1) talk to window.FermaAuth, which is defined here. */

const SYNC_META_KEY = 'sync';                 // IndexedDB key next to the farm data (Store's 'kv' store)
const SYNC_LS_KEY = 'farm-app-sync';          // fallback when IndexedDB is missing
const SYNC_FARM_SETTINGS = ['cur', 'rate', 'bottleSize', 'bottlePrice', 'bottlePriceCur', 'eggPrice', 'eggPriceCur', 'gestation', 'dueRange'];
const SYNC_PAGE = 1000;                       // rows per read (the API returns at most 1000)
const SYNC_BATCH = 500;                       // rows per write
const SYNC_EVERY_MS = 30000;

const syncConfigured = () => typeof FERMA_CONFIG === 'object' && !!FERMA_CONFIG.supabaseUrl && !!FERMA_CONFIG.supabaseAnonKey;
const syncLib = () => (typeof supabase !== 'undefined' && supabase.createClient ? supabase : null);
function syncClient() {
  if (window.fermaSupabase) return window.fermaSupabase;
  const lib = syncLib();
  if (!lib || !syncConfigured()) return null;
  window.fermaSupabase = lib.createClient(FERMA_CONFIG.supabaseUrl, FERMA_CONFIG.supabaseAnonKey);
  return window.fermaSupabase;
}

/* The same JSON whatever order the keys are in (the database sorts them), so a record that
   comes back unchanged is not taken for a change. */
function stableJSON(v) {
  if (v === null || typeof v !== 'object') { const s = JSON.stringify(v); return s === undefined ? 'null' : s; }
  if (typeof v.toJSON === 'function') return stableJSON(v.toJSON());
  if (Array.isArray(v)) return '[' + v.map(stableJSON).join(',') + ']';
  return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined && typeof v[k] !== 'function')
    .map(k => JSON.stringify(k) + ':' + stableJSON(v[k])).join(',') + '}';
}
const syncKey = (collection, id) => collection + '/' + id;
const syncSplit = k => { const i = k.indexOf('/'); return [k.slice(0, i), k.slice(i + 1)]; };

/* Texts, kept here so i18n.js does not have to change. [English, Albanian] like i18n.js.
   The Albanian needs a check by a native speaker. */
if (typeof L === 'object') Object.assign(L, {
  sync_title: ['Shared with the farm', 'E ndarë me fermën'],
  sync_ok: ['Everything is saved on the farm.', 'Gjithçka është ruajtur në fermë.'],
  sync_waiting: ['{n} changes are waiting. They are sent when there is internet.', '{n} ndryshime presin. Dërgohen kur të ketë internet.'],
  sync_waiting1: ['1 change is waiting. It is sent when there is internet.', '1 ndryshim pret. Dërgohet kur të ketë internet.'],
  sync_sending: ['Sending…', 'Po dërgohet…'],
  sync_error: ['Could not reach the farm. Trying again soon.', 'Nuk u lidh me fermën. Provon përsëri së shpejti.'],
  sync_last: ['Last update {time}', 'Përditësimi i fundit {time}'],
  sync_now: ['Update now', 'Përditëso tani'],
  sync_from: ['{who} saved {n} changes', '{who} ruajti {n} ndryshime'],
  sync_from1: ['{who} saved a change', '{who} ruajti një ndryshim'],
  sync_someone: ['Someone on the farm', 'Dikush në fermë'],
  sync_replaceAsk: ['This phone already has its own data. To open "{farm}", it is replaced by the farm\'s data. A backup file of this phone\'s data is saved first.',
    'Ky telefon ka të dhënat e veta. Për të hapur "{farm}", ato zëvendësohen me të dhënat e fermës. Së pari ruhet një kopje e të dhënave të këtij telefoni.'],
  sync_replaceOk: ['Save backup and continue', 'Ruaj kopjen dhe vazhdo'],
  sync_needNet: ['Connect to the internet once to load the farm.', 'Lidhu me internet një herë për të ngarkuar fermën.'],
  sync_onlyOwner: ['Only the farm\'s owner can do this.', 'Vetëm pronari i fermës mund ta bëjë këtë.'],
  sync_eraseAsk: ['This deletes ALL of the farm\'s data, on every phone of the farm. It cannot be undone.', 'Kjo fshin TË GJITHA të dhënat e fermës, në çdo telefon të fermës. Nuk kthehet më.'],
  sync_restoreAsk: ['The backup replaces the farm\'s data on every phone of the farm.', 'Kopja zëvendëson të dhënat e fermës në çdo telefon të fermës.']
});
const syncT = (k, v) => (typeof t === 'function' ? t(k, v) : k);

const Sync = {
  active: false,      // linked to a farm and syncing
  farmId: null, userId: null, farm: null, user: null,
  base: {},           // key → stableJSON of the version the server has (as far as this phone knows)
  outbox: {},         // key → { d: JSON, del: bool, v: number }  changes not sent yet
  cursor: null,       // newest updated_at pulled from the server
  seq: 0,
  members: {},        // user_id → display name
  lastOk: null, err: null,
  _cachedSession: null,

  pending() { return Object.keys(this.outbox).length; },

  /* ---------- kept on the phone next to the farm data ---------- */
  async loadMeta() {
    if (Store._db) {
      try {
        return await new Promise((res, rej) => {
          const rq = Store._db.transaction(IDB_STORE).objectStore(IDB_STORE).get(SYNC_META_KEY);
          rq.onsuccess = () => res(rq.result || null); rq.onerror = () => rej(rq.error);
        });
      } catch (e) { /* fall back */ }
    }
    try { return JSON.parse(localStorage.getItem(SYNC_LS_KEY) || 'null'); } catch (e) { return null; }
  },
  saveMeta() {
    this._putMeta({ v: 1, farmId: this.farmId, userId: this.userId, farm: this.farm, user: this.user,
      base: this.base, outbox: this.outbox, cursor: this.cursor, seq: this.seq });
  },
  clearMeta() { this._putMeta(null); },
  _putMeta(m) {
    // Store.flush() writes the farm first, to the same object store; IndexedDB keeps the order,
    // so the meta on disk is never newer than the farm data.
    if (Store._db) {
      try {
        const os = Store._db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE);
        if (m) os.put(JSON.parse(JSON.stringify(m)), SYNC_META_KEY); else os.delete(SYNC_META_KEY);
        return;
      } catch (e) { /* fall through */ }
    }
    try { if (m) localStorage.setItem(SYNC_LS_KEY, JSON.stringify(m)); else localStorage.removeItem(SYNC_LS_KEY); } catch (e) { /* full */ }
  },

  /* The last login on this phone, to open the farm without internet */
  async cachedSession() {
    if (this._cachedSession) return this._cachedSession;
    const m = await this.loadMeta();
    return m && m.user && m.farm ? { user: m.user, farm: m.farm } : null;
  },

  /* ---------- what is on this phone ---------- */
  farmSettings() {
    const s = Store.state.settings, o = {};
    for (const k of SYNC_FARM_SETTINGS) if (s[k] !== undefined) o[k] = s[k];
    return o;
  },
  snapshot() {
    const st = Store.state, snap = new Map();
    for (const c of Object.keys(st)) {
      if (!Array.isArray(st[c]) || !/^[A-Za-z]{1,40}$/.test(c)) continue;
      for (const r of st[c]) if (r && r.id != null && String(r.id).length <= 100) snap.set(syncKey(c, r.id), r);
    }
    snap.set('settings/farm', this.farmSettings());
    snap.set('flock/flock', st.flock || {});
    return snap;
  },
  /* Compare the farm with base; what differs goes into the outbox. Returns how many. */
  diff() {
    if (!this.active) return 0;
    const snap = this.snapshot();
    let n = 0;
    for (const [k, r] of snap) {
      const j = stableJSON(r);
      if (this.base[k] !== j) { this.base[k] = j; this.outbox[k] = { d: j, del: false, v: ++this.seq }; n++; }
    }
    for (const k of Object.keys(this.base)) {
      if (!snap.has(k)) { this.outbox[k] = { d: this.base[k], del: true, v: ++this.seq }; delete this.base[k]; n++; }
    }
    return n;
  },
  afterFlush() {
    if (!this.active) return;
    const n = this.diff();
    if (n || this._metaDirty) { this._metaDirty = false; this.saveMeta(); }
    if (n) { this.status(); this.pushSoon(); }
  },

  /* ---------- send ---------- */
  pushSoon() { clearTimeout(this._pushTimer); this._pushTimer = setTimeout(() => this.push(), 400); },
  async push() {
    if (!this.active || this._pushing || !this.pending()) return;
    const sb = syncClient(), farm = this.farmId;
    if (!sb || !navigator.onLine) { this.status(); return; }
    this._pushing = true; this.status();
    try {
      while (this.active && this.farmId === farm && this.pending()) {
        const keys = Object.keys(this.outbox).slice(0, SYNC_BATCH);
        const sent = keys.map(k => [k, this.outbox[k].v]);
        // every row has the same fields: the API refuses a batch where they differ
        const rows = keys.map(k => {
          const [collection, id] = syncSplit(k), o = this.outbox[k];
          return { farm_id: farm, collection, id, data: JSON.parse(o.d), deleted: !!o.del };
        });
        const { error } = await sb.from('records').upsert(rows, { onConflict: 'farm_id,collection,id' });
        if (error) throw error;
        if (this.farmId !== farm) break;
        // a record that changed again while it was being sent stays in the outbox
        for (const [k, v] of sent) if (this.outbox[k] && this.outbox[k].v === v) delete this.outbox[k];
        this.lastOk = Date.now(); this.err = null;
        this.saveMeta();
      }
    } catch (e) {
      this.err = e;
      if (window.console) console.warn('[sync] send', e);
      this.retrySoon();
    } finally {
      this._pushing = false;
      this.status();
    }
  },
  retrySoon() { clearTimeout(this._retryTimer); this._retryTimer = setTimeout(() => { this.push(); this.pull(); }, 10000); },

  /* ---------- receive ---------- */
  async fetchRows(farm, since) {
    const sb = syncClient();
    let rows = [];
    for (let from = 0; ; from += SYNC_PAGE) {
      let q = sb.from('records').select('collection,id,data,deleted,updated_at,updated_by').eq('farm_id', farm);
      if (since) q = q.gt('updated_at', since);
      const { data, error } = await q.order('updated_at').order('collection').order('id').range(from, from + SYNC_PAGE - 1);
      if (error) throw error;
      rows = rows.concat(data || []);
      if (!data || data.length < SYNC_PAGE) return rows;
    }
  },
  async pull() {
    if (!this.active) return 0;
    if (this._pulling) return this._pulling;
    const farm = this.farmId;
    this._pulling = (async () => {
      // 5 s overlap: a row saved just before the last pull can carry a slightly older time
      const since = this.cursor ? new Date(Date.parse(this.cursor) - 5000).toISOString() : null;
      const rows = await this.fetchRows(farm, since);
      if (!this.active || this.farmId !== farm) return 0;
      this.lastOk = Date.now(); this.err = null;
      return this.applyRows(rows, { cursor: true, tell: !!since });
    })();
    try { return await this._pulling; }
    catch (e) { this.err = e; if (window.console) console.warn('[sync] receive', e); this.retrySoon(); return 0; }
    finally { this._pulling = null; this.status(); }
  },

  /* Put rows from the server into the farm. A record with a change waiting on this phone is skipped:
     this phone's version is sent next and wins. */
  applyRows(rows, opt) {
    opt = opt || {};
    this.diff();   // first catch edits from the last moments, so they are not overwritten
    let changed = 0;
    const who = {};
    for (const r of rows) {
      if (opt.cursor && (!this.cursor || Date.parse(r.updated_at) > Date.parse(this.cursor))) { this.cursor = r.updated_at; this._metaDirty = true; }
      if (this.applyRow(r)) {
        changed++;
        if (r.updated_by && r.updated_by !== this.userId) who[r.updated_by] = (who[r.updated_by] || 0) + 1;
      }
    }
    if (changed) { this._metaDirty = true; Store.flush(); this.refreshSoon(); }
    else if (this._metaDirty && this.active) { this._metaDirty = false; this.saveMeta(); }
    if (opt.tell) this.tell(who);
    return changed;
  },
  applyRow(r) {
    const k = syncKey(r.collection, r.id), st = Store.state;
    if (this.outbox[k]) return false;
    const data = r.data && typeof r.data === 'object' ? r.data : {};
    if (r.collection === 'settings' || r.collection === 'flock') {
      if (r.deleted || r.id !== (r.collection === 'settings' ? 'farm' : 'flock')) return false;
      if (this.base[k] === stableJSON(data)) return false;
      if (r.collection === 'settings') {
        for (const f of SYNC_FARM_SETTINGS) if (data[f] !== undefined) st.settings[f] = data[f];
        this.base[k] = stableJSON(this.farmSettings());
      } else {
        st.flock = Object.assign(st.flock || {}, data);
        this.base[k] = stableJSON(st.flock);
      }
      return true;
    }
    const list = st[r.collection];
    if (!Array.isArray(list)) return false;   // a list this version of the app does not have
    const i = list.findIndex(x => x && String(x.id) === r.id);
    if (r.deleted) {
      delete this.base[k];
      if (i < 0) return false;
      list.splice(i, 1);
      return true;
    }
    if (data.id == null) data.id = r.id;
    const j = stableJSON(data);
    if (i >= 0 && stableJSON(list[i]) === j) { this.base[k] = j; return false; }
    if (i >= 0) {
      // change the record in place, so a form that has it open keeps working on the right object
      const old = list[i];
      for (const f of Object.keys(old)) delete old[f];
      Object.assign(old, data);
    } else list.push(data);
    this.base[k] = j;
    return true;
  },
  refreshSoon() {
    clearTimeout(this._refreshTimer);
    this._refreshTimer = setTimeout(() => { if (typeof App === 'object' && App.refresh) App.refresh(); }, 250);
  },
  tell(who) {
    const ids = Object.keys(who);
    if (!ids.length || typeof toast !== 'function') return;
    const n = ids.reduce((s, id) => s + who[id], 0);
    const name = (ids.length === 1 && this.members[ids[0]]) || syncT('sync_someone');
    toast(n === 1 ? syncT('sync_from1', { who: name }) : syncT('sync_from', { who: name, n }));
  },

  /* ---------- realtime ---------- */
  subscribe() {
    const sb = syncClient(), farm = this.farmId;
    if (!sb || this._channel) return;
    this._channel = sb.channel('farm-' + farm)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: 'farm_id=eq.' + farm }, p => {
        const row = p && p.new;
        if (!row || row.farm_id !== this.farmId) return;
        (this._rtQueue = this._rtQueue || []).push(row);
        clearTimeout(this._rtTimer);
        this._rtTimer = setTimeout(() => { const rows = this._rtQueue.splice(0); if (this.active) this.applyRows(rows, { tell: true }); }, 200);
      })
      .subscribe(status => {
        this.rt = status;
        if (status === 'SUBSCRIBED') this.pull();   // catch what happened before the channel was open
      });
  },
  async loadMembers() {
    try {
      const { data } = await syncClient().from('farm_members').select('user_id, display_name').eq('farm_id', this.farmId);
      for (const m of data || []) this.members[m.user_id] = m.display_name || '';
    } catch (e) { /* only used for "Agim saved a change" */ }
  },

  /* ---------- start and stop ---------- */
  async begin(user, farm) {
    if (!farm || !farm.id || !syncClient()) return;
    this.stop();
    const meta = await this.loadMeta();
    this.user = { id: user.id, email: user.email || '' };
    this.farm = { id: farm.id, name: farm.name || '', inviteCode: farm.inviteCode || '', role: farm.role || 'worker' };
    this.userId = user.id; this.farmId = farm.id;
    this._cachedSession = { user: this.user, farm: this.farm };
    if (meta && meta.farmId === farm.id) {
      // this phone already holds this farm: carry on where it stopped
      this.base = meta.base || {}; this.outbox = meta.outbox || {}; this.cursor = meta.cursor || null; this.seq = meta.seq || 0;
      this.active = true;
      this.diff();
      this.saveMeta();
    } else if (!(await this.link(meta))) {
      return;
    }
    this.loadMembers();
    this.subscribe();
    this._timer = setInterval(() => { if (!document.hidden) { this.push(); this.pull(); } }, SYNC_EVERY_MS);
    this.push();
    this.pull();
    this.refreshSoon();
  },

  /* The first time this farm opens on this phone */
  async link(meta) {
    let rows;
    try { rows = await this.fetchRows(this.farmId, null); }
    catch (e) {
      if (typeof toast === 'function') toast(syncT('sync_needNet'));
      const again = () => { window.removeEventListener('online', again); this.begin(this.user, this.farm); };
      window.addEventListener('online', again);
      return false;
    }
    const otherFarm = !!(meta && meta.farmId && meta.farmId !== this.farmId);
    if (rows.length || otherFarm) {
      // the farm already has data (or this phone holds another farm's): this phone takes the farm's data
      if (!otherFarm && typeof hasAnyData === 'function' && hasAnyData()) {
        const ok = typeof confirmDlg === 'function' ? await confirmDlg(syncT('sync_replaceAsk', { farm: this.farm.name }), syncT('sync_replaceOk')) : true;
        if (!ok) {
          try { await syncClient().auth.signOut({ scope: 'local' }); } catch (e) { /* reload anyway */ }
          location.reload();
          return false;
        }
        try { Actions['set.backup'](); } catch (e) { /* the download is a courtesy */ }
      }
      Store.state = migrate({ settings: Store.state.settings });
      // the farm's own products, not this phone's defaults
      if (rows.some(r => r.collection === 'products')) Store.state.products = [];
    }
    // put the farm's rows in first, then compare: what the server does not have yet is sent
    // (an empty farm: everything on this phone becomes the farm's data)
    this.base = {}; this.outbox = {}; this.cursor = null; this.seq = 0;
    this.active = false;
    this.applyRows(rows, { cursor: true });
    this.active = true;
    Store.flush();
    this.saveMeta();
    if (typeof App === 'object' && App.render) App.render(true);
    return true;
  },

  stop() {
    this.active = false;
    clearInterval(this._timer); clearTimeout(this._pushTimer); clearTimeout(this._retryTimer); clearTimeout(this._rtTimer);
    if (this._channel) { try { syncClient().removeChannel(this._channel); } catch (e) { /* closed */ } this._channel = null; }
  },

  /* Logged out: this phone forgets the farm (the next person to log in here must not see it) */
  forget() {
    this.stop();
    const keep = Store.state.settings;
    this.base = {}; this.outbox = {}; this.cursor = null; this.farmId = this.userId = this.farm = this.user = null;
    this._cachedSession = null; this.members = {};
    Store.replace({ settings: { lang: keep.lang, cur: keep.cur, rate: keep.rate } });
    this.clearMeta();
  },

  /* ---------- status line in Settings ---------- */
  statusText() {
    const n = this.pending();
    if (this._pushing) return syncT('sync_sending');
    if (n) return n === 1 ? syncT('sync_waiting1') : syncT('sync_waiting', { n });
    if (this.err && navigator.onLine) return syncT('sync_error');
    return syncT('sync_ok');
  },
  lastText() { return this.lastOk ? syncT('sync_last', { time: new Date(this.lastOk).toTimeString().slice(0, 5) }) : ''; },
  status() {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('sync-status'), last = document.getElementById('sync-last');
    if (el) el.textContent = this.statusText();
    if (last) last.textContent = this.lastText();
  }
};

/* ---------- hook into Store: after every save to the phone, look for changes ---------- */
(function hookStore() {
  const flush = Store.flush;
  Store.flush = function () {
    const r = flush.apply(this, arguments);
    try { Sync.afterFlush(); } catch (e) { if (window.console) console.warn('[sync]', e); }
    return r;
  };
})();

/* ---------- FermaAuth: what the login screens (login.js) use ---------- */
if (syncConfigured()) {
  const sb = () => {
    const c = syncClient();
    if (!c) throw new Error('network: Supabase library not loaded');
    return c;
  };
  const check = ({ data, error }) => { if (error) throw error; return data; };
  const farmOf = (row, role) => (row ? { id: row.id, name: row.name, inviteCode: row.invite_code, role } : null);
  const myName = () => ((Sync.user && Sync.user.email) || '').split('@')[0];

  window.FermaAuth = {
    available: () => !!syncLib(),
    async session() {
      const cached = await Sync.cachedSession();
      let ses = null;
      try {
        const { data, error } = await sb().auth.getSession();
        ses = data && data.session;
        if (!ses) return error && cached ? cached : null;   // error: the login could not be renewed offline
      } catch (e) { if (cached) return cached; throw e; }
      const user = { id: ses.user.id, email: ses.user.email || '' };
      Sync.user = user;
      try {
        const rows = check(await sb().from('farm_members').select('role, farms(id, name, invite_code)').eq('user_id', user.id).limit(1));
        const m = rows && rows[0];
        return { user, farm: m && m.farms ? farmOf(m.farms, m.role) : null };
      } catch (e) {
        // no internet: open the farm this phone had last
        if (cached && cached.user.id === user.id) return cached;
        throw e;
      }
    },
    async signIn(email, password) { check(await sb().auth.signInWithPassword({ email, password })); },
    async signUp(email, password) {
      const data = check(await sb().auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } }));
      return { needsConfirm: !data.session };
    },
    async resetPassword(email) { check(await sb().auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
    async signOut() {
      // send what is still waiting first: logging out clears this phone's copy
      if (Sync.active) Store.flush();   // a save from the last moment (Store.save waits 120 ms)
      if (Sync.active && Sync.pending()) {
        await Sync.push();
        if (Sync.pending()) throw new Error('network: changes still waiting to be sent');
      }
      check(await sb().auth.signOut({ scope: 'local' }));
    },
    async createFarm(name) {
      const r = check(await sb().rpc('create_farm', { farm_name: name, my_name: myName() }));
      return farmOf(Array.isArray(r) ? r[0] : r, 'owner');
    },
    async joinFarm(code) {
      const r = check(await sb().rpc('join_farm', { code, my_name: myName() }));
      return farmOf(Array.isArray(r) ? r[0] : r, 'worker');
    }
  };

  document.addEventListener('ferma:login', e => { const d = e.detail || {}; if (d.user && d.farm) Sync.begin(d.user, d.farm); });
  document.addEventListener('ferma:logout', () => Sync.forget());
  window.addEventListener('online', () => { Sync.push(); Sync.pull(); });
  window.addEventListener('offline', () => Sync.status());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { Sync.push(); Sync.pull(); } });
}

/* ---------- Settings: sync status; "erase" and "restore" must not wipe the farm by accident ---------- */
if (typeof Views === 'object' && Views.settings && Views.settings.render) {
  const base = Views.settings.render;
  Views.settings.render = function (el, arg) {
    base.call(this, el, arg);
    if (!Sync.active) return;
    el.insertAdjacentHTML('afterbegin', '<section class="card sync-card"><h3 class="card-title">' + icon('users') + esc(syncT('sync_title')) + '</h3>' +
      '<p class="pad" id="sync-status">' + esc(Sync.statusText()) + '</p>' +
      '<p class="muted small pad" id="sync-last">' + esc(Sync.lastText()) + '</p>' +
      '<button class="btn wide" data-act="sync.now">' + esc(syncT('sync_now')) + '</button></section>');
  };
}
if (typeof Actions === 'object') {
  Actions['sync.now'] = async () => { await Sync.push(); await Sync.pull(); Sync.status(); };

  // Once synced, "erase all" and "restore backup" change the farm for everyone: owner only, and said plainly.
  const erase = Actions['set.erase'], restore = Actions['set.restore'];
  Actions['set.erase'] = async d => {
    if (!Sync.active) return erase(d);
    if (Sync.farm.role !== 'owner') { toast(syncT('sync_onlyOwner')); return; }
    if (!(await confirmDlg(syncT('sync_eraseAsk'), t('eraseAll'), true))) return;
    const keep = S();
    Store.replace({ settings: { lang: keep.lang, cur: keep.cur, rate: keep.rate } });
    App.refresh(); toast(t('erased'));
  };
  Actions['set.restore'] = async d => {
    if (!Sync.active) return restore(d);
    if (Sync.farm.role !== 'owner') { toast(syncT('sync_onlyOwner')); return; }
    if (!(await confirmDlg(syncT('sync_restoreAsk'), t('restoreBackup'), true))) return;
    restore(d);
  };
}

window.Sync = Sync;
