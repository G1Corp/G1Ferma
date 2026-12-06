'use strict';
/* App shell: navigation between tabs, the Back button, language, start-up. */

// Milk, eggs, dairy and meat are grouped in the Produce tab (produce.js, PRODUCE_TABS).
const NAV = [
  { id: 'today', icon: 'home' }, { id: 'chat', icon: 'chat' }, { id: 'produce', icon: 'produce' },
  { id: 'sales', icon: 'users' }, { id: 'store', icon: 'store' }, { id: 'calendar', icon: 'calendar' }, { id: 'animals', icon: 'cow' },
  { id: 'feed', icon: 'wheat' }, { id: 'finance', icon: 'chart' }, { id: 'settings', icon: 'settings' }
];
// Phone tab bar: Today (home) · Produce · Talk (middle, big mic) · Sales · More.
const MOBILE_TABS = ['today', 'produce', 'chat', 'sales', 'more'];
const MORE_TABS = ['store', 'calendar', 'animals', 'feed', 'finance', 'settings'];
// the nav button that is lit for a tab (e.g. a slaughtered animal's page lights Produce)
const navOf = tab => (PRODUCE_TABS.includes(tab) ? 'produce' : tab);

const App = {
  route: { tab: 'calendar', arg: null },

  parse() {
    const m = location.hash.replace(/^#\/?/, '').split('/');
    // #/milk, #/eggs, #/dairy, #/meat open the Produce tab on that part (a page inside, like meat/<id>, stays)
    if (PRODUCE_TABS.includes(m[0]) && !m[1]) { Produce.set(m[0]); return { tab: 'produce', arg: null }; }
    return { tab: Views[m[0]] ? m[0] : 'today', arg: m[1] ? decodeURIComponent(m[1]) : null };
  },

  go(path) {
    if (Sheets.stack.length) Sheets.close();
    if (Sheets.busy()) { Sheets._after.push(() => this.go(path)); return; }
    history.pushState({ depth: 0 }, '', '#/' + path);
    this.render(true);
  },

  // change the page without adding a step to the Back button
  replaceRoute(path) {
    if (Sheets.stack.length || Sheets.busy()) { Sheets._after.push(() => this.replaceRoute(path)); return; }
    history.replaceState({ depth: 0 }, '', '#/' + path);
    this.render(true);
  },

  applyLang() {
    document.documentElement.lang = S().lang || 'sq';
    const navBtn = (id, ic, cls) => '<button data-act="go" data-to="' + id + '" data-nav="' + id + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + icon(ic) + '<span>' + esc(t('nav_' + id)) + '</span></button>';
    $('#side-nav').innerHTML = NAV.map(n => navBtn(n.id, n.icon)).join('');
    $('#tabs').innerHTML = MOBILE_TABS.map(id => id === 'chat' ? navBtn(id, 'mic', 'tab-talk') : navBtn(id, id === 'more' ? 'grid' : NAV.find(n => n.id === id).icon)).join('');
    $('#brand-sub').textContent = t('appSub');
    $('#back').setAttribute('aria-label', t('back'));
  },

  render(resetScroll) {
    const r = this.route = this.parse();
    const view = Views[r.tab];
    const title = view.title(r.arg);
    $('#title').textContent = title;
    document.title = title + ' · Ferma';

    const back = $('#back');
    back.hidden = !(r.arg || MORE_TABS.includes(r.tab));
    back.classList.toggle('mobile-only', !r.arg);

    const mobileTab = MORE_TABS.includes(r.tab) ? 'more' : navOf(r.tab);
    $$('#side-nav [data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === navOf(r.tab)));
    $$('#tabs [data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === mobileTab));
    const due = backupIsDue();
    $$('[data-nav="settings"], [data-nav="more"]').forEach(b => b.classList.toggle('dot', due));

    const fab = $('#fab');
    const f = view.fab ? view.fab(r.arg) : null;
    fab.hidden = !f;
    if (f) { fab.dataset.act = f.act; $('span', fab).textContent = f.label; }
    document.body.classList.toggle('has-fab', !!f);
    document.body.classList.toggle('chat-on', r.tab === 'chat');
    // on the Talk screen the big middle button records instead of navigating
    const talk = $('#tabs .tab-talk');
    if (talk) talk.dataset.act = r.tab === 'chat' ? 'chat.talk' : 'go';

    const y = window.scrollY;
    view.render($('#view'), r.arg);
    window.scrollTo(0, resetScroll ? 0 : y);
  },

  refresh() { this.render(false); },

  askLanguage(done) {
    const el = document.createElement('div');
    el.className = 'welcome';
    el.innerHTML = '<div class="welcome-box"><img src="icons/icon.svg" alt="" width="96" height="96"><h1>Ferma</h1>' +
      '<p>Zgjidh gjuhën · Choose your language</p>' +
      '<button class="btn primary big" data-lang="sq">Shqip</button><button class="btn big" data-lang="en">English</button></div>';
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-lang]');
      if (!b) return;
      S().lang = b.dataset.lang;
      Store.save();
      el.remove();
      this.applyLang();
      this.render(true);
      if (done) done();
    });
    document.body.appendChild(el);
  },

  async start() {
    await Store.init();
    const q = new URLSearchParams(location.search);
    if (q.get('lang') && LANGS.includes(q.get('lang')) && !S().lang) S().lang = q.get('lang');
    if (q.has('demo') && !hasAnyData()) { if (!S().lang) S().lang = 'sq'; loadDemoData(); Store.save(); }

    history.replaceState({ depth: 0 }, '');
    this.applyLang();
    this.render(true);
    // accounts (login.js): when Supabase is set up, log in and pick the farm before it opens
    const login = () => (typeof Login !== 'undefined' ? Login.gate().then(() => this.render(true)) : null);
    if (!S().lang) this.askLanguage(login); else login();
    document.body.classList.add('ready');

    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
    }
  }
};

Actions.go = d => App.go(d.to);
Actions['nav.back'] = () => {
  const r = App.route;
  App.replaceRoute(r.arg ? r.tab : 'more');
};

window.addEventListener('popstate', e => {
  if (Sheets._ignorePop > 0) {
    Sheets._ignorePop--;
    Sheets._after.splice(0).forEach(fn => fn());
    return;
  }
  Sheets._remove((e.state && e.state.depth) || 0);
  const before = App.route, now = App.parse();
  App.render(before.tab !== now.tab || before.arg !== now.arg);
});
window.addEventListener('hashchange', () => {
  const now = App.parse();
  if (now.tab !== App.route.tab || now.arg !== App.route.arg) App.render(true);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) Store.flush(); });
window.addEventListener('pagehide', () => Store.flush());
document.addEventListener('keydown', e => { if (e.key === 'Escape' && Sheets.stack.length && !$('.confirm-wrap')) Sheets.close(); });

App.start();
