/* Ferma Market - customer template. Frontend only: farms come from farms.js, the login and orders stay in this browser.
   Where the backend plugs in: search for "BACKEND" in this file, and see ../README.md. */
'use strict';

// ---------------------------------------------------------------- words [English, Shqip]
const W = {
  market: ['Market', 'Tregu'],
  demoTag: ['DEMO · example farms', 'DEMO · ferma shembull'],
  heroTitle: ['Local <em>Produce</em>', 'Prodhime <em>Vendore</em>'],
  heroSub: ['Fresh milk, cheese, eggs and meat straight from the farms around you. Order ahead, pick it up warm from the farm.',
            'Qumësht, djathë, vezë dhe mish të freskët direkt nga fermat rreth teje. Porosit dhe merre direkt në fermë.'],
  search: ['Search farms, villages or products', 'Kërko ferma, fshatra ose prodhime'],
  nearMe: ['Near me', 'Afër meje'],
  showingNear: ['Showing farms near', 'Po shfaqen fermat afër'],
  you: ['you', 'teje'],
  all: ['All', 'Të gjitha'],
  sortNear: ['Nearest', 'Më afër'],
  sortTop: ['Top rated', 'Më të vlerësuarat'],
  farms1: ['farm', 'fermë'], farmsN: ['farms', 'ferma'],
  nearby: ['nearby', 'afër'],
  none: ['No farm sells this nearby yet.', 'Ende asnjë fermë afër nuk e shet këtë.'],
  from: ['from', 'nga'],
  den: ['den', 'den'],
  delivers: ['Delivers', 'Dërgon'],
  pickupOnly: ['Pickup only', 'Vetëm marrje'],
  since: ['Farming since', 'Fermë që nga'],
  away: ['away', 'larg'],
  products: ['What you can buy', 'Çfarë mund të blesh'],
  soldOut: ['Sold out today', 'Mbaroi për sot'],
  reviews: ['What customers say', 'Çfarë thonë blerësit'],
  reviewsN: ['reviews', 'vlerësime'],
  otherFarm: ['Your basket is from %s. Adding from this farm starts a new basket.', 'Shporta jote është nga %s. Nëse shton nga kjo fermë, fillon një shportë e re.'],
  newBasket: ['New basket started for %s', 'U nis një shportë e re për %s'],
  added: ['Added to basket', 'U shtua në shportë'],
  viewBasket: ['View basket', 'Shiko shportën'],
  basket: ['Your basket', 'Shporta jote'],
  howGet: ['How do you get it?', 'Si e merr?'],
  pickup: ['Pickup at the farm', 'Merre në fermë'],
  delivery: ['Delivery', 'Dërgesë'],
  deliveryNo: ['This farm doesn\'t deliver', 'Kjo fermë nuk dërgon'],
  deliveryFee: ['+100 den, same day', '+100 den, po atë ditë'],
  when: ['Which day?', 'Cila ditë?'],
  today: ['Today', 'Sot'], tomorrow: ['Tomorrow', 'Nesër'],
  total: ['Total', 'Gjithsej'],
  payNote: ['You pay the farmer in cash when you get it. The farmer confirms your order in the Ferma app.',
            'I paguan fermerit me para në dorë kur e merr. Fermeri e konfirmon porosinë në aplikacionin Ferma.'],
  send: ['Send order request', 'Dërgo kërkesën për porosi'],
  sentTitle: ['Order request sent', 'Kërkesa u dërgua'],
  sentText: ['%s will confirm it soon. You\'ll see the status under your account.', '%s do ta konfirmojë së shpejti. Statusin e sheh te llogaria jote.'],
  demoNote: ['Demo: nothing was sent. Real orders come with the Supabase backend.', 'Demo: asgjë nuk u dërgua. Porositë e vërteta vijnë me Supabase.'],
  ok: ['OK', 'Në rregull'],
  login: ['Log in', 'Hyr'],
  signup: ['Create account', 'Krijo llogari'],
  name: ['Your name', 'Emri yt'],
  email: ['Email', 'Email'],
  phone: ['Phone (for the farmer)', 'Telefoni (për fermerin)'],
  password: ['Password', 'Fjalëkalimi'],
  loginNote: ['Demo login: stays in this browser, no account is created.', 'Hyrje demo: mbetet në këtë shfletues, nuk krijohet llogari.'],
  loginFirst: ['Log in to send your order', 'Hyr për ta dërguar porosinë'],
  hi: ['Hi, %s', 'Përshëndetje, %s'],
  myOrders: ['My orders', 'Porositë e mia'],
  noOrders: ['No orders yet.', 'Ende pa porosi.'],
  waiting: ['Waiting for the farmer', 'Në pritje të fermerit'],
  logout: ['Log out', 'Dil'],
  needName: ['Write your name and email', 'Shkruaj emrin dhe emailin'],
  locating: ['Finding where you are…', 'Po gjej ku je…'],
  locDenied: ['Location not shared: showing Tetovo', 'Vendndodhja nuk u nda: po shfaqet Tetova'],
  tooFar: ['The demo farms are around Tetovo: showing Tetovo', 'Fermat demo janë rreth Tetovës: po shfaqet Tetova'],
  close: ['Close', 'Mbyll']
};

const st = {
  lang: localStorage.getItem('fm.lang') || 'en',
  type: 'all', q: '', sort: 'near',
  home: { lat: DEFAULT_HOME.lat, lng: DEFAULT_HOME.lng, mine: false },
  cart: { farmId: null, items: {} },          // items: productId -> qty
  ship: 'pickup', day: 0,
  user: JSON.parse(localStorage.getItem('fm.user') || 'null'),
  orders: JSON.parse(localStorage.getItem('fm.orders') || '[]'),
  sel: null
};

const $ = s => document.querySelector(s);
const L1 = () => (st.lang === 'en' ? 0 : 1);
const t = (k, ...a) => { let s = (W[k] || [k, k])[L1()]; a.forEach(x => { s = s.replace('%s', x); }); return s; };
const tx = o => (o && typeof o === 'object' ? o[st.lang] : o);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => `${Math.round(n).toLocaleString('de-DE')} ${t('den')}`;
// BACKEND 1: FARMS (js/farms.js) becomes the published farms + their listings from Supabase, loaded once at start.
const byId = id => FARMS.find(f => f.id === id);

// ---------------------------------------------------------------- icons (24px stroke, same style as the farm app)
const IC = {
  milk: '<path d="M9 2h6M10 2v3L7.5 9v11a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2V9L14 5V2"/><path d="M7.5 13h9"/>',
  cheese: '<path d="M3 17V11l13-6 5 6v6z"/><path d="M3 11h18"/><circle cx="9" cy="14.5" r="1.2"/><circle cx="15" cy="15" r="1.4"/>',
  egg: '<path d="M12 3c3.5 0 6.5 5.4 6.5 10a6.5 6.5 0 0 1-13 0C5.5 8.4 8.5 3 12 3z"/>',
  meat: '<path d="M15.5 3.5a5.5 5.5 0 0 1 4 9.3l-6.7 6.7a3 3 0 0 1-4.2 0l-4.1-4.1a3 3 0 0 1 0-4.2l6.7-6.7a5.5 5.5 0 0 1 4.3-1z"/><circle cx="15" cy="9" r="1.6"/>',
  honey: '<path d="M8 3h8l4 7-4 7H8l-4-7z"/><path d="M12 8v5"/><path d="M10 13h4"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"/><path d="M5 19l8-8"/>',
  all: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  truck: '<path d="M2 6h11v10H2zM13 10h4l4 4v2h-8z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  basket: '<path d="M3 9h18l-2 11H5z"/><path d="M8 9l4-6 4 6"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  nav: '<path d="M3 11 21 3l-8 18-2-8z"/>'
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

// ---------------------------------------------------------------- drawn pictures (no photos needed for the demo)
function farmArt(f) {
  const a = f.art, [h1, h2] = a.hills, id = 'g' + f.id;
  let b = '';
  if (a.building === 'barn') b = `
    <rect x="132" y="70" width="70" height="48" fill="${a.roof}"/>
    <path d="M126 72 167 44l41 28z" fill="${a.roof}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
    <rect x="154" y="88" width="26" height="30" fill="#fff"/><path d="M154 88l26 30M180 88l-26 30" stroke="${a.roof}" stroke-width="3"/>
    <rect x="160" y="58" width="14" height="10" fill="#fff"/>`;
  if (a.building === 'house') b = `
    <rect x="136" y="76" width="60" height="42" fill="#f6efe0"/>
    <path d="M130 78 166 52l36 26z" fill="${a.roof}"/>
    <rect x="160" y="96" width="14" height="22" fill="${a.roof}"/><rect x="143" y="86" width="11" height="10" fill="#9cc6e6"/><rect x="180" y="86" width="11" height="10" fill="#9cc6e6"/>`;
  if (a.building === 'greenhouse') b = `
    <path d="M118 118v-26a32 26 0 0 1 64 0v26z" fill="rgba(255,255,255,.75)" stroke="#fff" stroke-width="3"/>
    <path d="M134 118V80M150 118V68M166 118V80" stroke="#cfe3d3" stroke-width="2"/>
    <rect x="186" y="84" width="34" height="34" fill="#f6efe0"/><path d="M182 86l21-16 21 16z" fill="#8a5a3c"/>`;
  if (a.building === 'hives') b = [0, 1, 2].map(i => `
    <g transform="translate(${120 + i * 34} ${96 - (i % 2) * 6})"><rect width="26" height="22" rx="2" fill="${i === 1 ? '#f6efe0' : '#f3d27a'}"/><rect x="-3" y="-4" width="32" height="6" rx="2" fill="${a.roof}"/><path d="M0 8h26M0 15h26" stroke="rgba(0,0,0,.15)" stroke-width="2"/></g>`).join('');
  let x = '';
  const cow = (cx, cy, s = 1) => `<g transform="translate(${cx} ${cy}) scale(${s})"><ellipse cx="0" cy="0" rx="13" ry="8" fill="#fff"/><circle cx="-4" cy="-2" r="3.5" fill="#1b231e"/><circle cx="6" cy="2" r="2.5" fill="#1b231e"/><circle cx="14" cy="-5" r="5" fill="#fff"/><ellipse cx="16.5" cy="-3" rx="3" ry="2" fill="#f6c6bd"/><path d="M-9 6v6M9 6v6" stroke="#fff" stroke-width="3"/></g>`;
  if (a.extra === 'cows') x = cow(70, 136) + cow(236, 142, .9) + cow(268, 128, .7);
  if (a.extra === 'sheep') x = [[60, 138], [84, 146], [240, 140], [262, 132]].map(([cx, cy]) => `<g transform="translate(${cx} ${cy})"><ellipse rx="11" ry="8" fill="#fbf8ef"/><circle cx="10" cy="-3" r="4.5" fill="#3b3b3b"/><path d="M-6 6v6M6 6v6" stroke="#3b3b3b" stroke-width="2.5"/></g>`).join('');
  if (a.extra === 'hens') x = [[64, 140], [86, 148], [246, 144], [226, 150]].map(([cx, cy], i) => `<g transform="translate(${cx} ${cy})"><ellipse rx="8" ry="7" fill="${i % 2 ? '#c46a2b' : '#fff'}"/><circle cx="7" cy="-6" r="4" fill="${i % 2 ? '#c46a2b' : '#fff'}"/><path d="M7 -11v2" stroke="#d33" stroke-width="3"/><path d="M11 -6h3" stroke="#e0a020" stroke-width="2"/></g>`).join('');
  if (a.extra === 'flowers') x = Array.from({ length: 16 }, (_, i) => `<circle cx="${30 + (i * 37) % 270}" cy="${132 + (i * 13) % 34}" r="3.5" fill="${['#f6d84a', '#fff', '#e58abb', '#f6d84a'][i % 4]}"/>`).join('');
  if (a.extra === 'rows') x = Array.from({ length: 5 }, (_, i) => `<path d="M${20 + i * 12} 170 L${80 + i * 22} 128" stroke="#3f7d36" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 9"/>`).join('') + Array.from({ length: 4 }, (_, i) => `<path d="M${330 - i * 14} 170 L${250 - i * 18} 130" stroke="#c5362c" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 10"/>`).join('');
  const sun = a.extra === 'sun' ? '<circle cx="262" cy="36" r="20" fill="#f6c453"/>' : '<circle cx="268" cy="34" r="14" fill="rgba(255,255,255,.85)"/>';
  return `<svg viewBox="0 0 320 170" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(f.name)}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a.sky}"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
    <rect width="320" height="170" fill="url(#${id})"/>${sun}
    <path d="M0 96 Q40 50 92 74 T200 60 T320 78 V170 H0z" fill="${h1}" opacity=".75"/>
    ${b}
    <path d="M0 118 Q80 98 160 116 T320 112 V170 H0z" fill="${h2}"/>
    ${x}
  </svg>`;
}

// The big dairy picture in the banner: the Ferma cow, a milk bottle, cheese and eggs.
function heroArt() {
  return `<svg viewBox="0 0 440 320">
    <circle cx="214" cy="160" r="150" fill="rgba(243,230,196,.14)"/>
    <circle cx="214" cy="160" r="112" fill="rgba(243,230,196,.12)"/>
    <g transform="translate(70 18) scale(.46)">
      <path d="M190 196C150 178 134 140 146 104c26 24 58 46 86 88z" fill="#f3e6c4"/>
      <path d="M322 196c40-18 56-56 44-92-26 24-58 46-86 88z" fill="#f3e6c4"/>
      <ellipse cx="122" cy="240" rx="42" ry="22" transform="rotate(-18 122 240)" fill="#fff"/>
      <ellipse cx="390" cy="240" rx="42" ry="22" transform="rotate(18 390 240)" fill="#fff"/>
      <path d="M176 190h160a36 36 0 0 1 36 36v70a116 116 0 0 1-232 0v-70a36 36 0 0 1 36-36z" fill="#fff"/>
      <path d="M200 196c20 4 40 22 30 50-8 22-40 18-52 2z" fill="#1b231e" opacity=".9"/>
      <ellipse cx="256" cy="356" rx="86" ry="56" fill="#f6c6bd"/>
      <ellipse cx="228" cy="356" rx="10" ry="14" fill="#4a3030"/>
      <ellipse cx="284" cy="356" rx="10" ry="14" fill="#4a3030"/>
      <circle cx="206" cy="262" r="14" fill="#1b231e"/>
      <circle cx="306" cy="262" r="14" fill="#1b231e"/>
    </g>
    <g transform="translate(272 92)">
      <path d="M22 0h36v10l14 26v150a14 14 0 0 1-14 14H22a14 14 0 0 1-14-14V36l14-26z" fill="#fff"/>
      <path d="M8 70h64v116a14 14 0 0 1-14 14H22a14 14 0 0 1-14-14z" fill="#eaf3fc"/>
      <rect x="18" y="-12" width="44" height="16" rx="5" fill="#f3e6c4"/>
      <rect x="14" y="96" width="52" height="44" rx="8" fill="#2a78d6"/>
      <path d="M40 104c7 9 11 15 11 21a11 11 0 0 1-22 0c0-6 4-12 11-21z" fill="#fff"/>
    </g>
    <g transform="translate(118 222)">
      <path d="M0 70V36L120 0l40 36v34z" fill="#f6c453"/>
      <path d="M0 36 120 0l40 36z" fill="#fbd97a"/>
      <circle cx="40" cy="52" r="8" fill="#e3a008"/><circle cx="92" cy="56" r="10" fill="#e3a008"/><circle cx="132" cy="50" r="6" fill="#e3a008"/>
    </g>
    <g transform="translate(330 262)">
      <ellipse cx="0" cy="18" rx="20" ry="26" fill="#f6efe0"/>
      <ellipse cx="34" cy="24" rx="18" ry="23" fill="#e9c9a0"/>
    </g>
    <path d="M60 300h330" stroke="rgba(243,230,196,.35)" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
}

// ---------------------------------------------------------------- distance and filtering
function km(a, b) {
  const R = 6371, r = d => d * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const fmtKm = d => (d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1).replace('.', st.lang === 'en' ? '.' : ',')} km`);

function matches(f) {
  if (st.type !== 'all' && !f.products.some(p => p.type === st.type)) return false;
  const q = st.q.trim().toLowerCase();
  if (!q) return true;
  const hay = [f.name, f.village, ...f.products.flatMap(p => [p.name.en, p.name.sq, TYPES[p.type].en, TYPES[p.type].sq])].join(' ').toLowerCase();
  return hay.includes(q);
}
function visibleFarms() {
  const out = FARMS.filter(matches).map(f => ({ f, d: km(st.home, f) }));
  out.sort((a, b) => (st.sort === 'top' ? b.f.rating - a.f.rating || a.d - b.d : a.d - b.d));
  return out;
}

// ---------------------------------------------------------------- page
function renderStatic() {
  document.documentElement.lang = st.lang;
  document.querySelectorAll('[data-t]').forEach(el => { el.innerHTML = t(el.dataset.t); });
  document.querySelectorAll('.lang [data-l]').forEach(el => el.classList.toggle('on', el.dataset.l === st.lang));
  $('#q').placeholder = t('search');
  $('#account').innerHTML = st.user
    ? `<span class="avatar">${esc(st.user.name.trim()[0] || '?').toUpperCase()}</span>${esc(st.user.name.split(' ')[0])}`
    : `${ic('user')}${t('login')}`;
  renderWhere();
}
function renderWhere() {
  $('#where').innerHTML = `${ic('pin')} ${t('showingNear')} <b>${st.home.mine ? t('you') : esc(DEFAULT_HOME[st.lang])}</b>`;
}

function renderFilters() {
  const chip = (key, label, icon, c) =>
    `<button class="chip${st.type === key ? ' on' : ''}" data-type="${key}" style="--c:${c}" aria-pressed="${st.type === key}"><span class="dot">${ic(icon)}</span>${esc(label)}</button>`;
  $('#filters').innerHTML = chip('all', t('all'), 'all', 'var(--pri)') +
    Object.entries(TYPES).map(([k, v]) => chip(k, v[st.lang], v.icon, v.c)).join('');
}

function cheapest(f) {
  const ps = f.products.filter(p => !p.soldOut && (st.type === 'all' || p.type === st.type));
  if (!ps.length) return '';
  const p = ps.reduce((a, b) => (b.price < a.price ? b : a));
  return `${esc(tx(p.name))} ${t('from')} <b>${money(p.price)}</b>`;
}

function renderList() {
  const rows = visibleFarms();
  $('#count').textContent = `${rows.length} ${rows.length === 1 ? t('farms1') : t('farmsN')} ${t('nearby')}`;
  document.querySelectorAll('[data-sort]').forEach(b => b.classList.toggle('on', b.dataset.sort === st.sort));
  $('#list').innerHTML = rows.length ? rows.map(({ f, d }) => {
    const types = [...new Set(f.products.map(p => p.type))];
    return `<button class="farm${st.sel === f.id ? ' on' : ''}" data-farm="${f.id}">
      <div class="farm-art">${farmArt(f)}</div>
      <div class="farm-main">
        <div class="farm-top"><span class="farm-name">${esc(f.name)}</span>
          <span class="rating">${ic('star')}${f.rating.toFixed(1)} <small>(${f.reviews})</small></span></div>
        <div class="farm-sub"><span>${ic('pin')}${esc(f.village)} · ${fmtKm(d)}</span><span>${ic(f.delivers ? 'truck' : 'clock')}${t(f.delivers ? 'delivers' : 'pickupOnly')}</span></div>
        <div class="farm-tags">${types.map(k => `<span class="badge tbadge" style="--c:${TYPES[k].c}">${ic(TYPES[k].icon)}${esc(TYPES[k][st.lang])}</span>`).join('')}</div>
        <div class="farm-from">${cheapest(f)}</div>
      </div>
    </button>`;
  }).join('') : `<div class="empty card">${t('none')}</div>`;
  renderPins(rows);
}

// ---------------------------------------------------------------- map
let map, pins = {}, meMarker;
function initMap() {
  map = L.map('map', { zoomControl: true, scrollWheelZoom: true }).setView([st.home.lat, st.home.lng], 11);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, className: 'tiles',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
  map.on('zoomend moveend', placeLabels);
  FARMS.forEach(f => {
    const icon = L.divIcon({ className: 'pin-wrap', iconSize: [0, 0], iconAnchor: [0, 0], html: '' });
    const m = L.marker([f.lat, f.lng], { icon, keyboard: true, title: f.name, riseOnHover: true });
    m.on('click', () => openFarm(f.id));
    m.on('mouseover', () => highlight(f.id, false));
    pins[f.id] = m;
  });
  placeMe();
}
function pinHtml(f) {
  const main = st.type !== 'all' ? st.type : f.products[0].type;
  return `<div class="pin${st.sel === f.id ? ' on' : ''}"><span class="pin-head">${ic(TYPES[main].icon)}</span><span class="pin-label">${esc(f.name)} <small>★ ${f.rating.toFixed(1)}</small></span></div>`;
}
function renderPins(rows, fit = false) {
  const show = new Set(rows.map(r => r.f.id));
  FARMS.forEach(f => {
    const m = pins[f.id];
    if (show.has(f.id)) {
      m.setIcon(L.divIcon({ className: 'pin-wrap', iconSize: [0, 0], iconAnchor: [0, 0], html: pinHtml(f) }));
      m.setZIndexOffset(st.sel === f.id ? 1000 : 0);
      if (!map.hasLayer(m)) m.addTo(map);
    } else if (map.hasLayer(m)) m.remove();
  });
  if (fit) fitMap(rows);
  placeLabels();
}
// Show a farm's name only where it doesn't cover another name: nearest (or best rated) farms first, the selected one always.
function placeLabels() {
  const rows = visibleFarms();
  const order = [...rows.filter(r => r.f.id === st.sel), ...rows.filter(r => r.f.id !== st.sel)];
  const taken = [];
  order.forEach(({ f }) => {
    const el = pins[f.id].getElement();
    const label = el && el.querySelector('.pin-label');
    if (!label) return;
    label.style.visibility = '';
    const r = label.getBoundingClientRect();
    const hit = taken.some(b => r.left < b.right + 4 && r.right > b.left - 4 && r.top < b.bottom + 2 && r.bottom > b.top - 2);
    if (hit) label.style.visibility = 'hidden'; else taken.push(r);
  });
}
function fitMap(rows) {
  const near = rows.slice(0, 6).map(r => [r.f.lat, r.f.lng]);
  const pts = [[st.home.lat, st.home.lng], ...near];
  const small = map.getSize().x < 600;   // room above each point for the pin and its name
  if (pts.length > 1) map.fitBounds(pts, { paddingTopLeft: small ? [40, 80] : [70, 100], paddingBottomRight: small ? [40, 20] : [70, 40], maxZoom: 13 });
  else map.setView(pts[0], 12);
}
function placeMe() {
  const icon = L.divIcon({ className: 'pin-wrap', iconSize: [18, 18], iconAnchor: [9, 9], html: '<div class="me-dot"></div>' });
  if (meMarker) meMarker.setLatLng([st.home.lat, st.home.lng]);
  else meMarker = L.marker([st.home.lat, st.home.lng], { icon, interactive: false, zIndexOffset: -100 }).addTo(map);
}
function highlight(id, pan) {
  if (st.sel === id) return;
  st.sel = id;
  document.querySelectorAll('.farm').forEach(el => el.classList.toggle('on', el.dataset.farm === id));
  renderPins(visibleFarms());
  if (pan) { const f = byId(id); map.panTo([f.lat, f.lng]); }
}

function locate() {
  if (!navigator.geolocation) return toast(t('locDenied'));
  toast(t('locating'));
  navigator.geolocation.getCurrentPosition(pos => {
    const me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    const nearest = Math.min(...FARMS.map(f => km(me, f)));
    if (nearest > 80) { toast(t('tooFar')); return; }
    st.home = { ...me, mine: true };
    st.sort = 'near';
    placeMe(); renderWhere(); renderList(); fitMap(visibleFarms());
  }, () => toast(t('locDenied')), { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 });
}

// ---------------------------------------------------------------- sheet
function openSheet(html) {
  $('#sheet').innerHTML = `<button class="sheet-close" data-act="close" aria-label="${t('close')}">${ic('x')}</button>${html}`;
  $('#sheet').hidden = false; $('#sheet-bg').hidden = false;
  document.body.classList.add('has-sheet');
  $('#sheet').scrollTop = 0;
}
function closeSheet() {
  $('#sheet').hidden = true; $('#sheet-bg').hidden = true;
  document.body.classList.remove('has-sheet');
  st.sheet = null;
}

// BACKEND 5: example reviews; load the farm's real reviews (table reviews) when its page opens.
const REVIEWS = [
  { n: 'Arta', s: 5, en: 'Everything tastes like when I was a child. Ready on time every time.', sq: 'Gjithçka ka shijen e fëmijërisë. Gati në kohë çdo herë.' },
  { n: 'Blerim', s: 5, en: 'Friendly family, fair prices. The cheese is excellent.', sq: 'Familje e mirë, çmime të drejta. Djathi është shkëlqyer.' },
  { n: 'Lindita', s: 4, en: 'Great quality. Pickup is a bit far for me but worth it.', sq: 'Cilësi e shkëlqyer. Pak larg për mua, por ia vlen.' }
];

function openFarm(id) {
  const f = byId(id);
  highlight(id, true);
  st.sheet = { kind: 'farm', id };
  const d = km(st.home, f);
  const other = st.cart.farmId && st.cart.farmId !== id && Object.keys(st.cart.items).length ? byId(st.cart.farmId) : null;
  const prods = f.products.slice().sort((a, b) => (st.type !== 'all' ? (b.type === st.type) - (a.type === st.type) : 0));
  openSheet(`
    <div class="fp-art">${farmArt(f)}</div>
    <div class="sheet-body">
      <div class="fp-head">
        <h2>${esc(f.name)}</h2>
        <div class="fp-facts">
          <span class="badge gray"><span class="rating">${ic('star')}${f.rating.toFixed(1)}</span>&nbsp;· ${f.reviews} ${t('reviewsN')}</span>
          <span class="badge gray">${ic('pin')}${esc(f.village)} · ${fmtKm(d)} ${t('away')}</span>
          <span class="badge">${ic(f.delivers ? 'truck' : 'clock')}${t(f.delivers ? 'delivers' : 'pickupOnly')}</span>
        </div>
      </div>
      <p class="fp-about">${esc(tx(f.about))}</p>
      <p class="note">${ic('clock')}<span>${esc(tx(f.pickup))} · ${t('since')} ${f.since}</span></p>
      ${other ? `<p class="note">${ic('info')}<span>${t('otherFarm', esc(other.name))}</span></p>` : ''}
      <h3 class="section-title">${t('products')}</h3>
      <div class="prods card">${prods.map(p => prodRow(f, p)).join('')}</div>
      <h3 class="section-title">${t('reviews')}</h3>
      <div class="reviews">${REVIEWS.slice(0, 2 + (f.reviews > 40)).map(r => `
        <div class="review card"><div class="review-top"><b>${r.n}</b><span class="stars">${'★'.repeat(r.s)}${'☆'.repeat(5 - r.s)}</span></div><p>${esc(r[st.lang])}</p></div>`).join('')}
      </div>
    </div>`);
}
function prodRow(f, p) {
  const ty = TYPES[p.type];
  const qty = st.cart.farmId === f.id ? (st.cart.items[p.id] || 0) : 0;
  const ctl = p.soldOut ? `<span class="badge gray">${t('soldOut')}</span>`
    : qty ? `<span class="stepper"><button data-dec="${p.id}" aria-label="−">−</button><span class="n">${qty}</span><button data-inc="${p.id}" aria-label="+">+</button></span>`
    : `<button class="add" data-inc="${p.id}" aria-label="${t('added')}">${ic('plus')}</button>`;
  return `<div class="prod${p.soldOut ? ' out' : ''}${st.type === p.type ? ' match' : ''}" style="--c:${ty.c}">
    <span class="prod-ic">${ic(ty.icon)}</span>
    <span class="prod-main"><b>${esc(tx(p.name))}</b><small>${esc(tx(p.unit))}</small></span>
    <span class="price">${money(p.price)}</span>${ctl}</div>`;
}

// ---------------------------------------------------------------- basket
function changeQty(farmId, prodId, delta) {
  if (st.cart.farmId !== farmId) {
    const had = Object.keys(st.cart.items).length;
    st.cart = { farmId, items: {} };
    st.ship = 'pickup'; st.day = 0;
    if (had) toast(t('newBasket', byId(farmId).name));
  }
  const n = Math.max(0, (st.cart.items[prodId] || 0) + delta);
  if (n) st.cart.items[prodId] = n; else delete st.cart.items[prodId];
  if (!Object.keys(st.cart.items).length) st.cart.farmId = null;
  renderCartBar();
}
function cartLines() {
  const f = byId(st.cart.farmId);
  if (!f) return { f: null, lines: [], sum: 0, n: 0 };
  const lines = Object.entries(st.cart.items).map(([pid, q]) => ({ p: f.products.find(p => p.id === pid), q }));
  const sum = lines.reduce((s, l) => s + l.p.price * l.q, 0) + (st.ship === 'delivery' ? 100 : 0);
  return { f, lines, sum, n: lines.reduce((s, l) => s + l.q, 0) };
}
function renderCartBar() {
  const c = cartLines();
  $('#cartbar').hidden = !c.n;
  if (c.n) $('#cartbar').innerHTML = `<span class="count">${c.n}</span><span>${t('viewBasket')} · ${esc(c.f.name)}</span><span class="total">${money(c.sum)}</span>`;
}
function dayLabel(i) {
  const d = new Date(); d.setDate(d.getDate() + i);
  if (i === 0) return [t('today'), d.getDate()];
  if (i === 1) return [t('tomorrow'), d.getDate()];
  return [d.toLocaleDateString(st.lang === 'en' ? 'en-GB' : 'sq', { weekday: 'short' }), d.getDate()];
}
function openCart() {
  const c = cartLines();
  if (!c.n) return closeSheet();
  st.sheet = { kind: 'cart' };
  openSheet(`<div class="sheet-body">
    <h2 class="sheet-title">${t('basket')}</h2>
    <p class="muted">${ic('pin')} ${esc(c.f.name)} · ${esc(c.f.village)}</p>
    <div class="lines card">${c.lines.map(({ p, q }) => `
      <div class="line"><span class="line-main"><b>${esc(tx(p.name))}</b><small>${esc(tx(p.unit))} · ${money(p.price)}</small></span>
        <span class="stepper"><button data-dec="${p.id}">−</button><span class="n">${q}</span><button data-inc="${p.id}">+</button></span>
        <span class="price">${money(p.price * q)}</span></div>`).join('')}
    </div>
    <h3 class="section-title">${t('howGet')}</h3>
    <div class="opts">
      <button class="opt${st.ship === 'pickup' ? ' on' : ''}" data-ship="pickup"><b>${t('pickup')}</b><small>${esc(tx(c.f.pickup))}</small></button>
      <button class="opt${st.ship === 'delivery' ? ' on' : ''}" data-ship="delivery" ${c.f.delivers ? '' : 'disabled'}><b>${t('delivery')}</b><small>${t(c.f.delivers ? 'deliveryFee' : 'deliveryNo')}</small></button>
    </div>
    <h3 class="section-title">${t('when')}</h3>
    <div class="days">${[0, 1, 2, 3, 4, 5].map(i => { const [a, b] = dayLabel(i); return `<button class="day${st.day === i ? ' on' : ''}" data-day="${i}"><small>${esc(a)}</small>${b}</button>`; }).join('')}</div>
    <div class="sum"><span>${t('total')}</span><span>${money(c.sum)}</span></div>
    <p class="note">${ic('info')}<span>${t('payNote')}</span></p>
    <button class="btn primary big" data-act="send">${t('send')}</button>
  </div>`);
}
// BACKEND 3: send the order with supabase.rpc('place_order', ...) instead of keeping it in localStorage.
function sendOrder() {
  if (!st.user) { toast(t('loginFirst')); return openLogin('cart'); }
  const c = cartLines();
  st.orders.unshift({ farm: c.f.name, n: c.n, sum: c.sum, day: dayLabel(st.day).join(' '), at: Date.now() });
  localStorage.setItem('fm.orders', JSON.stringify(st.orders.slice(0, 20)));
  st.cart = { farmId: null, items: {} };
  renderCartBar();
  st.sheet = { kind: 'sent' };
  openSheet(`<div class="sheet-body center">
    <div class="done-ic">${ic('check')}</div>
    <h2 class="sheet-title" style="padding:0">${t('sentTitle')}</h2>
    <p class="muted">${t('sentText', esc(c.f.name))}</p>
    <p class="note" style="justify-content:center">${ic('info')}<span>${t('demoNote')}</span></p>
    <button class="btn primary big" data-act="close">${t('ok')}</button>
  </div>`);
}

// ---------------------------------------------------------------- demo login
function openLogin(after, mode = 'login') {
  st.sheet = { kind: 'login', after, mode };
  openSheet(`<form class="sheet-body" id="login-form" novalidate>
    <h2 class="sheet-title">Ferma ${t('market')}</h2>
    <div class="tabs2"><button type="button" class="${mode === 'login' ? 'on' : ''}" data-mode="login">${t('login')}</button><button type="button" class="${mode === 'signup' ? 'on' : ''}" data-mode="signup">${t('signup')}</button></div>
    ${mode === 'signup' ? `<label class="field">${t('name')}<input name="name" autocomplete="name"></label>` : ''}
    <label class="field">${t('email')}<input name="email" type="email" autocomplete="email"></label>
    ${mode === 'signup' ? `<label class="field">${t('phone')}<input name="phone" type="tel" autocomplete="tel"></label>` : ''}
    <label class="field">${t('password')}<input name="password" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}"></label>
    <button class="btn primary big" type="submit">${t(mode === 'signup' ? 'signup' : 'login')}</button>
    <p class="note">${ic('info')}<span>${t('loginNote')}</span></p>
  </form>`);
  $('#login-form input').focus();
}
// BACKEND 2: log in / sign up with supabase.auth (signInWithPassword / signUp) instead of this demo login.
function doLogin(form) {
  const fd = new FormData(form);
  const email = (fd.get('email') || '').trim();
  const name = (fd.get('name') || '').trim() || email.split('@')[0];
  if (!email || !name) return toast(t('needName'));
  st.user = { name: name.charAt(0).toUpperCase() + name.slice(1), email };   // the password is never kept
  localStorage.setItem('fm.user', JSON.stringify(st.user));
  renderStatic();
  if (st.sheet && st.sheet.after === 'cart') return openCart();
  closeSheet();
  toast(t('hi', st.user.name));
}
// BACKEND 4: "My orders" reads the customer's orders (with their status) from Supabase.
function openAccount() {
  if (!st.user) return openLogin();
  st.sheet = { kind: 'account' };
  openSheet(`<div class="sheet-body">
    <h2 class="sheet-title">${t('hi', esc(st.user.name))}</h2>
    <p class="muted">${esc(st.user.email)}</p>
    <h3 class="section-title">${t('myOrders')}</h3>
    ${st.orders.length ? `<div class="lines card">${st.orders.map(o => `
      <div class="line"><span class="line-main"><b>${esc(o.farm)}</b><small>${o.n} × · ${esc(o.day)}</small></span>
      <span class="badge" style="background:#fdecc8;color:#7a4d00">${t('waiting')}</span><span class="price">${money(o.sum)}</span></div>`).join('')}</div>`
      : `<p class="muted">${t('noOrders')}</p>`}
    <button class="btn" data-act="logout">${t('logout')}</button>
  </div>`);
}

// ---------------------------------------------------------------- toast
let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------------------------------------------------------------- events
function rerenderSheet() {
  const s = st.sheet;
  if (!s) return;
  if (s.kind === 'farm') openFarmKeepScroll(s.id);
  else if (s.kind === 'cart') { const y = $('#sheet').scrollTop; openCart(); $('#sheet').scrollTop = y; }
  else if (s.kind === 'account') openAccount();
  else if (s.kind === 'login') openLogin(s.after, s.mode);
}
function openFarmKeepScroll(id) { const y = $('#sheet').scrollTop; openFarm(id); $('#sheet').scrollTop = y; }

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act],[data-type],[data-sort],[data-farm],[data-inc],[data-dec],[data-ship],[data-day],[data-mode]');
  if (!el) return;
  const d = el.dataset;
  if (d.type) { st.type = d.type; renderFilters(); renderList(); fitMap(visibleFarms()); return; }
  if (d.sort) { st.sort = d.sort; renderList(); return; }
  if (d.farm) { openFarm(d.farm); return; }
  if (d.inc || d.dec) {
    const farmId = st.sheet && st.sheet.kind === 'farm' ? st.sheet.id : st.cart.farmId;
    changeQty(farmId, d.inc || d.dec, d.inc ? 1 : -1);
    if (d.inc && st.sheet.kind === 'farm' && st.cart.items[d.inc] === 1) toast(t('added'));
    if (st.sheet.kind === 'cart' && !st.cart.farmId) return closeSheet();
    rerenderSheet(); return;
  }
  if (d.ship) { if (!el.disabled) { st.ship = d.ship; rerenderSheet(); renderCartBar(); } return; }
  if (d.day) { st.day = +d.day; rerenderSheet(); return; }
  if (d.mode) { st.sheet.mode = d.mode; rerenderSheet(); return; }
  switch (d.act) {
    case 'home': e.preventDefault(); closeSheet(); window.scrollTo({ top: 0, behavior: 'smooth' }); break;
    case 'lang':
      st.lang = st.lang === 'en' ? 'sq' : 'en'; localStorage.setItem('fm.lang', st.lang);
      renderStatic(); renderFilters(); renderList(); renderCartBar(); rerenderSheet(); break;
    case 'login': openAccount(); break;
    case 'logout': st.user = null; localStorage.removeItem('fm.user'); renderStatic(); closeSheet(); break;
    case 'locate': locate(); break;
    case 'cart': openCart(); break;
    case 'send': sendOrder(); break;
    case 'close': closeSheet(); break;
  }
});
document.addEventListener('submit', e => { if (e.target.id === 'login-form') { e.preventDefault(); doLogin(e.target); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
document.addEventListener('mouseover', e => { const c = e.target.closest('.farm'); if (c) highlight(c.dataset.farm, false); });
$('#q').addEventListener('input', e => { st.q = e.target.value; renderList(); });

// ---------------------------------------------------------------- start
$('#hero-art').innerHTML = heroArt();
renderStatic();
renderFilters();
initMap();
renderList();
fitMap(visibleFarms());
renderCartBar();
// index.html#farm=bjeshka opens that farm's page
const hashFarm = (location.hash.match(/farm=([\w-]+)/) || [])[1];
if (hashFarm && byId(hashFarm)) openFarm(hashFarm);
