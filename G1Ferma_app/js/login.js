'use strict';
/* Login: the screens before the farm opens, when accounts are switched on.
     1. Log in / New account (email + password, "forgot password")
     2. First time only: create a farm, or join one with the invite code the owner shares
   Plus an Account card at the top of Settings (farm, invite code, log out).

   Accounts are ON only when FERMA_CONFIG.supabaseUrl + supabaseAnonKey are set. Without them the app
   opens as before and keeps everything on this phone.

   The screens only talk to window.FermaAuth (contract in docs/chat-integration.md, "Person 5").
   sync.js may define its own FermaAuth; if it doesn't, the default below uses Supabase directly and
   shares its client as window.fermaSupabase, so sync.js can reuse it (one login, one client).
   After login: document event 'ferma:login' { user, farm }; after log out: 'ferma:logout'.
   Owner: Person 1 (screens). Person 5: accounts, farms and sync. */

const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

const authConfigured = () => typeof FERMA_CONFIG === 'object' && !!FERMA_CONFIG.supabaseUrl && !!FERMA_CONFIG.supabaseAnonKey;

/* Load the Supabase library only when accounts are on (a few seconds at most; offline it fails). */
function loadSupabase() {
  if (window.supabase && window.supabase.createClient) return Promise.resolve(true);
  return new Promise(resolve => {
    const s = document.createElement('script');
    const done = ok => { clearTimeout(timer); resolve(ok && !!(window.supabase && window.supabase.createClient)); };
    const timer = setTimeout(() => done(false), 8000);
    s.src = SUPABASE_JS; s.async = true;
    s.onload = () => done(true); s.onerror = () => done(false);
    document.head.appendChild(s);
  });
}

/* ---------- Default FermaAuth on Supabase (tables and functions: supabase/schema.sql; sync.js brings its own FermaAuth, so this one is a fallback) ---------- */
function defaultFermaAuth() {
  let client = null;
  const sb = () => {
    if (!client) client = window.fermaSupabase || (window.fermaSupabase = window.supabase.createClient(FERMA_CONFIG.supabaseUrl, FERMA_CONFIG.supabaseAnonKey));
    return client;
  };
  const check = ({ data, error }) => { if (error) throw error; return data; };
  const farmOf = row => (row ? { id: row.id, name: row.name, inviteCode: row.invite_code, role: row.role } : null);
  return {
    available: () => !!(window.supabase && window.supabase.createClient),
    async session() {
      const { session } = check(await sb().auth.getSession());
      if (!session) return null;
      const user = { id: session.user.id, email: session.user.email };
      const rows = check(await sb().from('farm_members').select('role, farms(id, name, invite_code)').eq('user_id', user.id).limit(1));
      const m = rows && rows[0];
      return { user, farm: m && m.farms ? farmOf(Object.assign({ role: m.role }, m.farms)) : null };
    },
    async signIn(email, password) { check(await sb().auth.signInWithPassword({ email, password })); },
    async signUp(email, password) {
      const data = check(await sb().auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } }));
      return { needsConfirm: !data.session };
    },
    async resetPassword(email) { check(await sb().auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
    async signOut() { check(await sb().auth.signOut()); },
    async createFarm(name) { const r = check(await sb().rpc('create_farm', { farm_name: name })); return farmOf(Object.assign({ role: 'owner' }, Array.isArray(r) ? r[0] : r)); },
    async joinFarm(code) { const r = check(await sb().rpc('join_farm', { code })); return farmOf(Object.assign({ role: 'worker' }, Array.isArray(r) ? r[0] : r)); }
  };
}

/* What went wrong, in words the farmer understands */
function authErrorText(e) {
  const m = String((e && (e.message || e.error_description)) || e || '').toLowerCase();
  if (!navigator.onLine || /failed to fetch|network|load failed/.test(m)) return t('auth_errOffline');
  if (/invalid login|invalid credentials/.test(m)) return t('auth_errWrong');
  if (/not confirmed/.test(m)) return t('auth_errConfirm');
  if (/already registered|already exists/.test(m)) return t('auth_errExists');
  if (/password.*(6|short|least)/.test(m)) return t('auth_errShort');
  if (/invite|not found|code/.test(m)) return t('auth_errCode');
  if (/rate|too many|seconds/.test(m)) return t('auth_errSlow');
  return t('auth_errOther');
}

const Login = {
  state: null,   // { user, farm } once logged in
  mode: 'in',    // 'in' | 'up' (the two tabs of the first screen)
  el: null,

  on() { return authConfigured(); },

  /* Called at start-up: resolves when the farm can open (logged in with a farm, or accounts are off). */
  async gate() {
    if (!this.on()) return;
    if (typeof FermaAuth === 'undefined') {   // sync.js did not bring its own
      // library missing (offline on first open, CDN down): the app still works on this phone
      if (!(await loadSupabase())) { this.offline = true; return; }
      window.FermaAuth = defaultFermaAuth();
    }
    let s = null;
    try { s = await FermaAuth.session(); } catch (e) { if (!navigator.onLine) { this.offline = true; return; } }
    if (s && s.farm) { this.done(s); return; }
    await new Promise(resolve => { this._resolve = resolve; this.show(s); });
  },

  done(s) {
    this.state = s;
    if (this.el) { this.el.remove(); this.el = null; }
    document.dispatchEvent(new CustomEvent('ferma:login', { detail: s }));
    if (this._resolve) { const r = this._resolve; this._resolve = null; r(); }
  },

  show(s) {
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.className = 'welcome login';
      this.el.addEventListener('submit', e => { e.preventDefault(); this.submit(e.target); });
      this.el.addEventListener('click', e => this.click(e));
      document.body.appendChild(this.el);
    }
    this.state = s || null;
    this.paint();
  },

  paint(err, info) {
    const s = this.state, busy = !!this._busy;
    const msg = (err ? '<p class="login-msg bad" role="alert">' + esc(err) + '</p>' : '') + (info ? '<p class="login-msg ok" role="status">' + esc(info) + '</p>' : '');
    const lang = '<div class="login-lang">' + LANGS.map(l => '<button type="button" data-login="lang" data-v="' + l + '" class="' + (S().lang === l ? 'on' : '') + '">' + (l === 'sq' ? 'Shqip' : 'English') + '</button>').join('') + '</div>';
    let html = '<div class="welcome-box login-box"><img src="icons/icon.svg" alt="" width="72" height="72"><h1>Ferma</h1>';
    if (!s || !s.user) {
      const up = this.mode === 'up';
      html += '<div class="seg login-tabs" role="tablist">' +
        '<button type="button" role="tab" data-login="mode" data-v="in" class="' + (up ? '' : 'on') + '" aria-selected="' + !up + '">' + esc(t('auth_signIn')) + '</button>' +
        '<button type="button" role="tab" data-login="mode" data-v="up" class="' + (up ? 'on' : '') + '" aria-selected="' + up + '">' + esc(t('auth_newAccount')) + '</button></div>' +
        '<p>' + esc(t(up ? 'auth_upText' : 'auth_inText')) + '</p>' + msg +
        '<form class="login-form" data-form="auth" novalidate>' +
        '<label class="field"><span class="flabel">' + esc(t('auth_email')) + '</span><input class="inp" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" required value="' + esc(this._email || '') + '"></label>' +
        '<label class="field"><span class="flabel">' + esc(t('auth_password')) + '</span><span class="pw-wrap"><input class="inp" name="password" type="password" autocomplete="' + (up ? 'new-password' : 'current-password') + '" minlength="6" required>' +
        '<button type="button" class="iconbtn pw-eye" data-login="eye" aria-label="' + esc(t('auth_showPw')) + '">' + icon('eye') + '</button></span>' +
        (up ? '<small class="fhint">' + esc(t('auth_pwHint')) + '</small>' : '') + '</label>' +
        '<button type="submit" class="btn primary big wide"' + (busy ? ' disabled' : '') + '>' + esc(busy ? t('auth_wait') : t(up ? 'auth_create' : 'auth_signIn')) + '</button>' +
        (up ? '' : '<button type="button" class="linkbtn" data-login="forgot">' + esc(t('auth_forgot')) + '</button>') + '</form>';
    } else {
      // logged in, but not on a farm yet
      html += '<p>' + esc(t('auth_farmText', { email: s.user.email || '' })) + '</p>' + msg +
        '<form class="login-form card" data-form="create" novalidate><h3>' + icon('home') + esc(t('auth_createFarm')) + '</h3>' +
        '<label class="field"><span class="flabel">' + esc(t('auth_farmName')) + '</span><input class="inp" name="name" autocomplete="organization" required placeholder="' + esc(t('auth_farmNamePh')) + '"></label>' +
        '<button type="submit" class="btn primary wide"' + (busy ? ' disabled' : '') + '>' + esc(t('auth_createFarmBtn')) + '</button></form>' +
        '<div class="login-or"><span>' + esc(t('auth_or')) + '</span></div>' +
        '<form class="login-form card" data-form="join" novalidate><h3>' + icon('users') + esc(t('auth_joinFarm')) + '</h3>' +
        '<label class="field"><span class="flabel">' + esc(t('auth_code')) + '</span><input class="inp code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" required maxlength="12" placeholder="ABC123"></label>' +
        '<small class="fhint">' + esc(t('auth_codeHint')) + '</small>' +
        '<button type="submit" class="btn wide"' + (busy ? ' disabled' : '') + '>' + esc(t('auth_joinBtn')) + '</button></form>' +
        '<button type="button" class="linkbtn" data-login="out">' + esc(t('auth_otherAccount')) + '</button>';
    }
    html += lang + '</div>';
    this.el.innerHTML = html;
    const first = $('input:not([value]), input[value=""]', this.el) || $('input', this.el);
    if (first && !busy) setTimeout(() => first.focus(), 50);
  },

  async run(fn) {
    if (this._busy) return;
    this._busy = true; this.paint();
    let err = null, info = null;
    try { info = await fn(); } catch (e) { err = authErrorText(e); if (window.console) console.warn('[login]', e); }
    this._busy = false;
    if (this.el) this.paint(err, info);
  },

  submit(form) {
    const v = Object.fromEntries(new FormData(form).entries());
    const kind = form.dataset.form;
    if (kind === 'auth') {
      const email = (v.email || '').trim(), pw = v.password || '';
      this._email = email;
      if (!/^\S+@\S+\.\S+$/.test(email)) return this.paint(t('auth_errEmail'));
      if (pw.length < 6) return this.paint(t('auth_errShort'));
      return this.run(async () => {
        if (this.mode === 'up') {
          const r = await FermaAuth.signUp(email, pw);
          if (r && r.needsConfirm) { this.mode = 'in'; return t('auth_checkEmail', { email }); }
        } else await FermaAuth.signIn(email, pw);
        const s = await FermaAuth.session();
        if (s && s.farm) { this.done(s); return null; }
        this.state = s;
        return null;
      });
    }
    if (kind === 'create') {
      const name = (v.name || '').trim();
      if (!name) return this.paint(t('auth_errFarmName'));
      return this.run(async () => { const farm = await FermaAuth.createFarm(name); this.done(Object.assign({}, this.state, { farm })); return null; });
    }
    if (kind === 'join') {
      const code = (v.code || '').trim().toUpperCase().replace(/\s+/g, '');
      if (!code) return this.paint(t('auth_errCode'));
      return this.run(async () => { const farm = await FermaAuth.joinFarm(code); this.done(Object.assign({}, this.state, { farm })); return null; });
    }
  },

  click(e) {
    const b = e.target.closest('[data-login]');
    if (!b) return;
    const what = b.dataset.login;
    if (what === 'mode') { this.mode = b.dataset.v; this.paint(); }
    else if (what === 'lang') { S().lang = b.dataset.v; Store.save(); App.applyLang(); App.render(true); this.paint(); }
    else if (what === 'eye') { const i = $('input[name="password"]', this.el); if (i) { i.type = i.type === 'password' ? 'text' : 'password'; b.classList.toggle('on', i.type === 'text'); } }
    else if (what === 'forgot') {
      const email = ($('input[name="email"]', this.el) || {}).value || '';
      this._email = email.trim();
      if (!/^\S+@\S+\.\S+$/.test(this._email)) { this.paint(t('auth_errEmailFirst')); return; }
      this.run(async () => { await FermaAuth.resetPassword(this._email); return t('auth_resetSent', { email: this._email }); });
    } else if (what === 'out') this.run(async () => { await FermaAuth.signOut(); this.state = null; this.mode = 'in'; return null; });
  },

  async logout() {
    if (!(await confirmDlg(t('auth_logoutAsk'), t('auth_logout'), true))) return;
    try { await FermaAuth.signOut(); } catch (e) { toast(authErrorText(e)); return; }
    this.state = null; this.mode = 'in';
    document.dispatchEvent(new CustomEvent('ferma:logout'));
    await new Promise(resolve => { this._resolve = resolve; this.show(null); });
    App.render(true);
  }
};

/* ---------- Account card at the top of Settings (only when accounts are on) ---------- */
ICONS.eye = '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>';
ICONS.logout = '<path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14"/><path d="M10 16l-4-4 4-4M6 12h10"/>';

(function addAccountCard() {
  const base = Views.settings && Views.settings.render;
  if (!base) return;
  Views.settings.render = function (el, arg) {
    base.call(this, el, arg);
    if (!Login.on()) return;
    const s = Login.state;
    let html = '<section class="card account-card"><h3 class="card-title">' + icon('user') + esc(t('auth_account')) + '</h3>';
    if (s && s.user) {
      html += '<div class="rows"><div class="row"><span class="row-main"><b>' + esc(s.user.email || '') + '</b><small>' + esc(s.farm ? s.farm.name + (s.farm.role === 'owner' ? ' · ' + t('auth_owner') : '') : '') + '</small></span></div>';
      if (s.farm && s.farm.inviteCode) {
        html += '<div class="row"><span class="row-main"><small>' + esc(t('auth_inviteLabel')) + '</small><b class="invite-code">' + esc(s.farm.inviteCode) + '</b></span>' +
          '<button class="btn small" data-act="auth.share">' + icon('users') + '<span>' + esc(t('auth_share')) + '</span></button></div>';
      }
      html += '</div><button class="btn danger-ghost wide" data-act="auth.logout">' + icon('logout') + '<span>' + esc(t('auth_logout')) + '</span></button>';
    } else {
      html += '<p class="muted pad">' + esc(Login.offline ? t('auth_offlineNote') : t('auth_notIn')) + '</p>';
    }
    el.insertAdjacentHTML('afterbegin', html + '</section>');
  };
})();

Actions['auth.logout'] = () => Login.logout();
Actions['auth.share'] = async () => {
  const f = Login.state && Login.state.farm;
  if (!f) return;
  const text = t('auth_shareText', { farm: f.name, code: f.inviteCode });
  try {
    if (navigator.share) { await navigator.share({ title: 'Ferma', text }); return; }
    await navigator.clipboard.writeText(f.inviteCode);
    toast(t('auth_copied'));
  } catch (e) { /* closed the share sheet */ }
};
