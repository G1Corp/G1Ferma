/* Ferma Market - the customer side. Farms published in the farmer app come from Supabase (js/backend.js);
   the example farms in js/farms.js are shown next to them. Without Supabase (or before supabase-customer.sql
   is run) the page still works with the example farms, a demo login, and orders kept in this browser. */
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
  close: ['Close', 'Mbyll'],
  // real farms, accounts and locations
  liveTag: ['Farms near Tetovo', 'Ferma rreth Tetovës'],
  example: ['Example', 'Shembull'],
  exampleNote: ['An example farm: orders to it are not sent anywhere.', 'Fermë shembull: porositë për të nuk dërgohen askund.'],
  newFarm: ['New', 'E re'],
  change: ['Change', 'Ndrysho'],
  whereTitle: ['Where are you?', 'Ku je?'],
  whereText: ['Move the map so the pin is on your home. Farms are sorted by distance from here, and deliveries come here.',
              'Lëviz hartën që kunja të jetë te shtëpia jote. Fermat renditen sipas largësisë nga këtu, dhe dërgesat vijnë këtu.'],
  useMine: ['Use my location', 'Përdor vendndodhjen time'],
  village: ['Village or town', 'Fshati ose qyteti'],
  villagePh: ['e.g. Tetovo', 'p.sh. Tetovë'],
  address: ['Street and number (for delivery)', 'Rruga dhe numri (për dërgesë)'],
  addressPh: ['e.g. Rr. Ilindenska 12', 'p.sh. Rr. Ilindenska 12'],
  saveLoc: ['Save location', 'Ruaj vendndodhjen'],
  locSaved: ['Location saved', 'Vendndodhja u ruajt'],
  locSavedCheck: ['Location saved. Check the address, then Save.', 'Vendndodhja u ruajt. Kontrollo adresën, pastaj Ruaj.'],
  myPlace: ['your place', 'vendi yt'],
  location: ['Your location', 'Vendndodhja jote'],
  noLocation: ['Not set yet', 'Ende pa caktuar'],
  deliverTo: ['Deliver to', 'Dërgo te'],
  addAddress: ['Add your address for delivery', 'Shto adresën për dërgesë'],
  listView: ['List', 'Lista'], mapView: ['Map', 'Harta'],
  directions: ['Directions', 'Udhëzime'],
  st_requested: ['Waiting for the farmer', 'Në pritje të fermerit'],
  st_accepted: ['Accepted', 'U pranua'],
  st_declined: ['Declined', 'U refuzua'],
  st_done: ['Picked up', 'U mor'],
  st_delivered: ['Delivered', 'U dorëzua'],
  st_cancelled: ['Cancelled', 'U anulua'],
  step_sent: ['Sent', 'U dërgua'],
  step_accepted: ['Accepted', 'U pranua'],
  hint_requested: ['The farm has not answered yet. You can still cancel.', 'Ferma ende nuk është përgjigjur. Mund ta anulosh ende.'],
  hint_accepted_delivery: ['The farm accepted. They bring it on the day.', 'Ferma e pranoi. Do ta sjellin në atë ditë.'],
  hint_accepted_pickup: ['The farm accepted. Pick it up at the farm on the day.', 'Ferma e pranoi. Merre te ferma në atë ditë.'],
  hint_declined: ['The farm can\'t do this order. Try another day or another farm.', 'Ferma nuk mund ta bëjë këtë porosi. Provo një ditë ose fermë tjetër.'],
  hint_cancelled: ['You cancelled this order.', 'E anulove këtë porosi.'],
  cancel: ['Cancel', 'Anulo'],
  cancelAsk: ['Cancel this order request?', 'Ta anulosh këtë kërkesë?'],
  rate: ['Rate the farm', 'Vlerëso fermën'],
  rateTitle: ['How was %s?', 'Si ishte %s?'],
  rateBody: ['A few words for other customers (optional)', 'Disa fjalë për blerësit e tjerë (s\'është e detyrueshme)'],
  rateSend: ['Send', 'Dërgo'],
  thanks: ['Thank you!', 'Faleminderit!'],
  noReviews: ['No reviews yet. Be the first after your order.', 'Ende pa vlerësime. Bëhu i pari pas porosisë.'],
  checkEmail: ['Open the email we sent to %s, then log in.', 'Hap emailin që të dërguam te %s, pastaj hyr.'],
  errLogin: ['Wrong email or password.', 'Email ose fjalëkalim i gabuar.'],
  errExists: ['This email already has an account. Log in instead.', 'Ky email ka llogari. Hyr me të.'],
  errShort: ['The password needs at least 6 characters.', 'Fjalëkalimi duhet të ketë të paktën 6 shenja.'],
  errNet: ['No internet. Try again.', 'Nuk ka internet. Provo përsëri.'],
  errOther: ['Something went wrong: %s', 'Diçka shkoi keq: %s'],
  sentReal: ['%s gets it in the Ferma app now. You\'ll see their answer under My orders.', '%s e merr tani në aplikacionin Ferma. Përgjigjen e sheh te Porositë e mia.'],
  demoLoginNote: ['Example farms only: the login stays in this browser.', 'Vetëm ferma shembull: hyrja mbetet në këtë shfletues.']
};

const st = {
  lang: localStorage.getItem('fm.lang') || 'en',
  type: 'all', q: '', sort: 'near',
  home: JSON.parse(localStorage.getItem('fm.home') || 'null') || { lat: DEFAULT_HOME.lat, lng: DEFAULT_HOME.lng, mine: false },
  view: 'list',                               // phone: list or map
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
// FARMS: the real farms from Supabase first, then the example farms (js/farms.js); see start() at the end
const byId = id => FARMS.find(f => f.id === id);
const fee = f => (f.real ? f.deliveryFee : 100);
const real = () => Backend.on && Backend.ready;          // accounts and orders go to Supabase
const ratingHtml = (f, long) => (f.reviews ? `<span class="rating">${ic('star')}${f.rating.toFixed(1)}${long ? '' : ` <small>(${f.reviews})</small>`}</span>`
  : `<span class="rating new">${t('newFarm')}</span>`);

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
  nav: '<path d="M3 11 21 3l-8 18-2-8z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

// ---------------------------------------------------------------- drawn pictures (no photos needed for the demo)
function farmArt(f) {
  if (f.photo) return `<img src="${esc(f.photo)}" alt="" loading="lazy" decoding="async">`;
  const a = f.art || { sky: '#cfe6f5', hills: ['#7fb069', '#5a8f4e'], building: 'barn', roof: '#b5523b', extra: 'cows' };
  const [h1, h2] = a.hills, id = 'g' + String(f.id).replace(/[^\w-]/g, '');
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

// The banner picture: milk, cheese and eggs (img/hero-produce.png), the Ferma cow drawing as a fallback.
function heroArt() {
  return `<img class="hero-produce" src="img/hero-produce.png" alt="" decoding="async" onerror="this.outerHTML=heroCow()">`;
}
function heroCow() {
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
const logoHtml = f => (f.logo ? `<img class="logo" src="${esc(f.logo)}" alt="">` : '');
const fmtKm = d => (d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1).replace('.', st.lang === 'en' ? '.' : ',')} km`);

function matches(f) {
  if (st.type !== 'all' && !f.products.some(p => p.type === st.type)) return false;
  const q = st.q.trim().toLowerCase();
  if (!q) return true;
  const hay = [f.name, f.village, ...f.products.flatMap(p => [tx(p.name), typeof p.name === 'object' ? p.name.en : '', TYPES[p.type].en, TYPES[p.type].sq])].join(' ').toLowerCase();
  return hay.includes(q);
}
function visibleFarms() {
  const out = FARMS.filter(matches).map(f => ({ f, d: km(st.home, f) }));
  out.sort((a, b) => (st.sort === 'top' ? b.f.rating - a.f.rating || a.d - b.d : a.d - b.d));
  // real farms before the examples at the same distance band, so they are never buried
  if (st.sort === 'near') out.sort((a, b) => (b.f.real ? 1 : 0) - (a.f.real ? 1 : 0) || a.d - b.d);
  return out;
}

// ---------------------------------------------------------------- page
function renderStatic() {
  document.documentElement.lang = st.lang;
  document.querySelectorAll('[data-t]').forEach(el => { el.innerHTML = t(el.dataset.t); });
  document.querySelectorAll('.lang [data-l]').forEach(el => el.classList.toggle('on', el.dataset.l === st.lang));
  $('#q').placeholder = t('search');
  $('.demo-tag').textContent = FARMS.some(f => f.real) ? t('liveTag') : t('demoTag');
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === st.view));
  document.body.dataset.view = st.view;
  $('#account').innerHTML = st.user
    ? `<span class="avatar">${esc(st.user.name.trim()[0] || '?').toUpperCase()}</span>${esc(st.user.name.split(' ')[0])}`
    : `${ic('user')}${t('login')}`;
  renderWhere();
}
function homeName() {
  if (st.home.village) return esc(st.home.village);
  return st.home.mine ? t(st.home.set ? 'myPlace' : 'you') : esc(DEFAULT_HOME[st.lang]);
}
function renderWhere() {
  $('#where').innerHTML = `${ic('pin')} ${t('showingNear')} <b>${homeName()}</b> <button class="linkbtn" data-act="where">${t('change')}</button>`;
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
      <div class="farm-art">${farmArt(f)}${logoHtml(f)}</div>
      <div class="farm-main">
        <div class="farm-top"><span class="farm-name">${esc(f.name)}${f.real ? '' : ` <span class="ex-tag">${t('example')}</span>`}</span>
          ${ratingHtml(f)}</div>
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
  addPins();
  placeMe();
}
function addPins() {
  FARMS.filter(f => !pins[f.id]).forEach(f => {
    const icon = L.divIcon({ className: 'pin-wrap', iconSize: [0, 0], iconAnchor: [0, 0], html: '' });
    const m = L.marker([f.lat, f.lng], { icon, keyboard: true, title: f.name, riseOnHover: true });
    m.on('click', () => openFarm(f.id));
    m.on('mouseover', () => highlight(f.id, false));
    pins[f.id] = m;
  });
}
function pinHtml(f) {
  const main = st.type !== 'all' ? st.type : f.products[0].type;
  return `<div class="pin${st.sel === f.id ? ' on' : ''}${f.real ? ' real' : ''}"><span class="pin-head">${f.logo ? `<img src="${esc(f.logo)}" alt="">` : ic(TYPES[main].icon)}</span><span class="pin-label">${esc(f.name)} <small>${f.reviews ? '★ ' + f.rating.toFixed(1) : t('newFarm')}</small></span></div>`;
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

function gps(ok) {
  if (!navigator.geolocation) return toast(t('locDenied'));
  toast(t('locating'));
  navigator.geolocation.getCurrentPosition(pos => ok({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
    () => toast(t('locDenied')), { enableHighAccuracy: true, timeout: 10000, maximumAge: 120000 });
}
// village and street for a position, from OpenStreetMap (Nominatim). {} when it can't tell.
async function placeName(lat, lng) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat}&lon=${lng}&accept-language=${st.lang === 'en' ? 'en' : 'sq'}`);
    if (!r.ok) return {};
    const a = (await r.json()).address || {};
    return { village: a.village || a.town || a.city || a.hamlet || a.suburb || a.municipality || '',
      address: [a.road, a.house_number].filter(Boolean).join(' ') };
  } catch (e) { return {}; }
}
// "Near me": the phone's position becomes the saved location (account or this browser), with its village and street
function locate() {
  gps(async me => {
    const nearest = Math.min(...FARMS.map(f => km(me, f)));
    if (FARMS.length && nearest > 80) { toast(t('tooFar')); return; }
    setHome({ ...me, mine: true, village: '', address: '' }, true);
    toast(t('locSaved'));
    const n = await placeName(me.lat, me.lng);
    if (n.village || n.address) setHome(n, true);
  });
}
// the place farms are measured from; save = also keep it (account or this browser)
function setHome(h, save) {
  st.home = { ...st.home, ...h };
  if (save) {
    st.home.set = true;
    localStorage.setItem('fm.home', JSON.stringify(st.home));
    if (st.user && st.user.real) Backend.saveProfile({ village: st.home.village || '', address: st.home.address || '', lat: st.home.lat, lng: st.home.lng })
      .catch(e => toast(t('errOther', e.message)));
  }
  st.sort = 'near';
  placeMe(); renderWhere(); renderList(); fitMap(visibleFarms());
}
let pickMap;
function openWhere(after) {
  st.sheet = { kind: 'where', after };
  const h = st.home;
  openSheet(`<form class="sheet-body" id="where-form" novalidate>
    <h2 class="sheet-title">${t('whereTitle')}</h2>
    <p class="muted">${t('whereText')}</p>
    <div class="pick card"><div id="pickmap"></div><span class="pick-pin">${ic('pin')}</span></div>
    <button type="button" class="btn" data-act="pick-gps">${ic('nav')}${t('useMine')}</button>
    <label class="field">${t('village')}<input name="village" value="${esc(h.village || '')}" placeholder="${t('villagePh')}" autocomplete="address-level2"></label>
    <label class="field">${t('address')}<input name="address" value="${esc(h.address || '')}" placeholder="${t('addressPh')}" autocomplete="street-address"></label>
    <button class="btn primary big" type="submit">${t('saveLoc')}</button>
  </form>`);
  if (pickMap) { pickMap.remove(); pickMap = null; }
  pickMap = L.map('pickmap', { zoomControl: true, attributionControl: false }).setView([h.lat, h.lng], h.set || h.mine ? 15 : 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'tiles' }).addTo(pickMap);
  setTimeout(() => pickMap && pickMap.invalidateSize(), 60);
}
function saveWhere(form) {
  const fd = new FormData(form), c = pickMap.getCenter();
  setHome({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6), mine: true,
    village: (fd.get('village') || '').trim(), address: (fd.get('address') || '').trim() }, true);
  toast(t('locSaved'));
  const after = st.sheet && st.sheet.after;
  if (after === 'cart') return openCart();
  if (after === 'account') return openAccount();
  closeSheet();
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
  if (!f) return;
  highlight(id, true);
  st.sheet = { kind: 'farm', id };
  const d = km(st.home, f);
  const other = st.cart.farmId && st.cart.farmId !== id && Object.keys(st.cart.items).length ? byId(st.cart.farmId) : null;
  const prods = f.products.slice().sort((a, b) => (st.type !== 'all' ? (b.type === st.type) - (a.type === st.type) : 0));
  openSheet(`
    <div class="fp-art">${farmArt(f)}</div>
    <div class="sheet-body">
      <div class="fp-head">
        ${f.logo ? `<img class="fp-logo" src="${esc(f.logo)}" alt="">` : ''}
        <h2>${esc(f.name)}</h2>
        <div class="fp-facts">
          <span class="badge gray">${ratingHtml(f, true)}${f.reviews ? `&nbsp;· ${f.reviews} ${t('reviewsN')}` : ''}</span>
          <span class="badge gray">${ic('pin')}${esc(f.village)} · ${fmtKm(d)} ${t('away')}</span>
          <span class="badge">${ic(f.delivers ? 'truck' : 'clock')}${t(f.delivers ? 'delivers' : 'pickupOnly')}</span>
        </div>
      </div>
      <p class="fp-about">${esc(tx(f.about))}</p>
      ${f.pickup || f.since ? `<p class="note">${ic('clock')}<span>${[esc(tx(f.pickup)), f.since ? `${t('since')} ${f.since}` : ''].filter(Boolean).join(' · ')}</span></p>` : ''}
      <p class="note">${ic('pin')}<span>${esc([f.address, f.village].filter(Boolean).join(', '))} · <a href="https://www.openstreetmap.org/directions?route=${st.home.lat},${st.home.lng};${f.lat},${f.lng}" target="_blank" rel="noopener">${t('directions')}</a></span></p>
      ${f.real ? '' : `<p class="note">${ic('info')}<span>${t('exampleNote')}</span></p>`}
      ${other ? `<p class="note">${ic('info')}<span>${t('otherFarm', esc(other.name))}</span></p>` : ''}
      <h3 class="section-title">${t('products')}</h3>
      <div class="prods card">${prods.map(p => prodRow(f, p)).join('')}</div>
      <h3 class="section-title">${t('reviews')}</h3>
      <div class="reviews" id="reviews">${f.real ? reviewsHtml(st.revCache[f.id]) : reviewsHtml(REVIEWS.slice(0, 2 + (f.reviews > 40)).map(r => ({ n: r.n, stars: r.s, body: r[st.lang] })))}</div>
    </div>`);
  if (f.real && !st.revCache[f.id]) Backend.reviews(f.id).then(r => {
    st.revCache[f.id] = r;
    if (st.sheet && st.sheet.kind === 'farm' && st.sheet.id === id && $('#reviews')) $('#reviews').innerHTML = reviewsHtml(r);
  });
}
function reviewsHtml(list) {
  if (!list) return '';
  if (!list.length) return `<p class="muted">${t('noReviews')}</p>`;
  return list.map(r => `<div class="review card"><div class="review-top"><b>${esc(r.n || new Date(r.created_at).toLocaleDateString(st.lang === 'en' ? 'en-GB' : 'sq'))}</b><span class="stars">${'★'.repeat(r.stars)}${'☆'.repeat(5 - r.stars)}</span></div>${r.body ? `<p>${esc(r.body)}</p>` : ''}</div>`).join('');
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
  const sum = lines.reduce((s, l) => s + l.p.price * l.q, 0) + (st.ship === 'delivery' ? fee(f) : 0);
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
      <button class="opt${st.ship === 'delivery' ? ' on' : ''}" data-ship="delivery" ${c.f.delivers ? '' : 'disabled'}><b>${t('delivery')}</b><small>${c.f.delivers ? (fee(c.f) ? '+' + money(fee(c.f)) : '') : t('deliveryNo')}</small></button>
    </div>
    ${st.ship === 'delivery' ? `<button class="where-row card" data-act="where-cart">${ic('pin')}<span><small>${t('deliverTo')}</small><b>${st.home.set ? esc([st.home.address, st.home.village].filter(Boolean).join(', ') || t('myPlace')) : t('addAddress')}</b></span><span class="linkbtn">${t('change')}</span></button>` : ''}
    <h3 class="section-title">${t('when')}</h3>
    <div class="days">${[0, 1, 2, 3, 4, 5].map(i => { const [a, b] = dayLabel(i); return `<button class="day${st.day === i ? ' on' : ''}" data-day="${i}"><small>${esc(a)}</small>${b}</button>`; }).join('')}</div>
    <div class="sum"><span>${t('total')}</span><span>${money(c.sum)}</span></div>
    <p class="note">${ic('info')}<span>${t(c.f.real ? 'payNote' : 'exampleNote')}</span></p>
    <button class="btn primary big" data-act="send">${t('send')}</button>
  </div>`);
}
// Real farm: place_order() in Supabase (it reads the prices itself). Example farm: kept in this browser.
async function sendOrder() {
  if (!st.user) { toast(t('loginFirst')); return openLogin('cart'); }
  const c = cartLines();
  if (c.f.real) {
    if (!st.user.real) { toast(t('loginFirst')); return openLogin('cart'); }
    if (st.ship === 'delivery' && !st.home.set) { toast(t('addAddress')); return openWhere('cart'); }
    const d = new Date(); d.setDate(d.getDate() + st.day);
    const btn = $('[data-act="send"]'); if (btn) btn.disabled = true;
    try {
      await Backend.placeOrder({ farmId: c.f.id, items: c.lines.map(l => ({ listing_id: l.p.id, qty: l.q })), ship: st.ship, day: d.toLocaleDateString('sv') });
    } catch (e) { if (btn) btn.disabled = false; return toast(errText(e)); }
  } else {
    st.orders.unshift({ farm: c.f.name, n: c.n, sum: c.sum, day: dayLabel(st.day).join(' '), at: Date.now() });
    localStorage.setItem('fm.orders', JSON.stringify(st.orders.slice(0, 20)));
  }
  st.cart = { farmId: null, items: {} };
  renderCartBar();
  st.sheet = { kind: 'sent' };
  openSheet(`<div class="sheet-body center">
    <div class="done-ic">${ic('check')}</div>
    <h2 class="sheet-title" style="padding:0">${t('sentTitle')}</h2>
    <p class="muted">${t(c.f.real ? 'sentReal' : 'sentText', esc(c.f.name))}</p>
    ${c.f.real ? '' : `<p class="note" style="justify-content:center">${ic('info')}<span>${t('exampleNote')}</span></p>`}
    <button class="btn primary big" data-act="close">${t('ok')}</button>
  </div>`);
}

// ---------------------------------------------------------------- login (Supabase when the customer tables exist, else a demo login)
function errText(e) {
  const m = String((e && e.message) || e || '');
  if (/invalid login|invalid credentials/i.test(m)) return t('errLogin');
  if (/already registered|already exists/i.test(m)) return t('errExists');
  if (/at least 6|password should/i.test(m)) return t('errShort');
  if (/failed to fetch|network|load failed/i.test(m)) return t('errNet');
  return t('errOther', m);
}
function openLogin(after, mode = 'login') {
  st.sheet = { kind: 'login', after, mode };
  openSheet(`<form class="sheet-body" id="login-form" novalidate>
    <h2 class="sheet-title">Ferma ${t('market')}</h2>
    <div class="tabs2"><button type="button" class="${mode === 'login' ? 'on' : ''}" data-mode="login">${t('login')}</button><button type="button" class="${mode === 'signup' ? 'on' : ''}" data-mode="signup">${t('signup')}</button></div>
    ${mode === 'signup' ? `<label class="field">${t('name')}<input name="name" autocomplete="name"></label>` : ''}
    <label class="field">${t('email')}<input name="email" type="email" autocomplete="email"></label>
    ${mode === 'signup' ? `<label class="field">${t('phone')}<input name="phone" type="tel" autocomplete="tel"></label>` : ''}
    <label class="field">${t('password')}<input name="password" type="password" minlength="6" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}"></label>
    <button class="btn primary big" type="submit">${t(mode === 'signup' ? 'signup' : 'login')}</button>
    ${real() ? '' : `<p class="note">${ic('info')}<span>${t('demoLoginNote')}</span></p>`}
  </form>`);
  $('#login-form input').focus();
}
function userFromBackend() {
  const p = Backend.profile || {};
  st.user = { real: true, name: p.name || Backend.user.email.split('@')[0], email: Backend.user.email, phone: p.phone || '' };
  if (p.lat != null && p.lng != null) {   // the account's location wins over this browser's
    st.home = { lat: p.lat, lng: p.lng, mine: true, set: true, village: p.village || '', address: p.address || '' };
    localStorage.setItem('fm.home', JSON.stringify(st.home));
  }
}
async function doLogin(form) {
  const fd = new FormData(form);
  const email = (fd.get('email') || '').trim();
  const name = (fd.get('name') || '').trim() || email.split('@')[0];
  if (!email || !name) return toast(t('needName'));
  if (real()) {
    const mode = st.sheet.mode, password = fd.get('password') || '', phone = (fd.get('phone') || '').trim();
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      if (mode === 'signup') {
        const r = await Backend.signUp({ email, password, name: name.charAt(0).toUpperCase() + name.slice(1), phone });
        if (r.needsConfirm) { btn.disabled = false; st.sheet.mode = 'login'; rerenderSheet(); return toast(t('checkEmail', email)); }
        // keep a location already chosen in this browser
        if (st.home.set) await Backend.saveProfile({ village: st.home.village || '', address: st.home.address || '', lat: st.home.lat, lng: st.home.lng });
      } else await Backend.signIn(email, password);
    } catch (e) { btn.disabled = false; return toast(errText(e)); }
    const after = st.sheet && st.sheet.after;
    userFromBackend(); renderStatic(); renderList();
    toast(t('hi', st.user.name));
    if (!st.home.set) return openWhere(after === 'cart' ? 'cart' : null);   // new account: where are you?
    if (after === 'cart') return openCart();
    return closeSheet();
  }
  st.user = { name: name.charAt(0).toUpperCase() + name.slice(1), email };   // the password is never kept
  localStorage.setItem('fm.user', JSON.stringify(st.user));
  renderStatic();
  if (st.sheet && st.sheet.after === 'cart') return openCart();
  closeSheet();
  toast(t('hi', st.user.name));
}
function openAccount() {
  if (!st.user) return openLogin();
  st.sheet = { kind: 'account' };
  const h = st.home, where = h.set ? [h.address, h.village].filter(Boolean).join(', ') || `${h.lat.toFixed(4)}, ${h.lng.toFixed(4)}` : t('noLocation');
  const local = st.orders.map(o => ({ farm: o.farm, n: o.n, sum: o.sum, day: o.day, status: 'requested' }));
  openSheet(`<div class="sheet-body">
    <h2 class="sheet-title">${t('hi', esc(st.user.name))}</h2>
    <p class="muted">${esc(st.user.email)}</p>
    <button class="where-row card" data-act="where-account">${ic('pin')}<span><small>${t('location')}</small><b>${esc(where)}</b></span><span class="linkbtn">${t('change')}</span></button>
    <h3 class="section-title">${t('myOrders')}</h3>
    <div id="orders">${st.user.real ? '<p class="muted">…</p>' : ordersHtml(local)}</div>
    <button class="btn" data-act="logout">${t('logout')}</button>
  </div>`);
  if (st.user.real) loadMyOrders();
}
// the customer's real orders, with their status; refreshed every 20 s while the account is open
function loadMyOrders() {
  const local = st.orders.map(o => ({ farm: o.farm, n: o.n, sum: o.sum, day: o.day, status: 'requested' }));
  return Backend.myOrders().then(rows => {
    st.myOrders = rows.map(o => ({ id: o.id, farmId: o.farm_id, farm: (byId(o.farm_id) || {}).name || '—', status: o.status, ship: o.ship, sum: Number(o.total),
      n: (o.order_items || []).reduce((a, i) => a + Number(i.qty), 0),
      day: new Date(o.day + 'T12:00').toLocaleDateString(st.lang === 'en' ? 'en-GB' : 'sq', { weekday: 'short', day: 'numeric', month: 'short' }),
      items: (o.order_items || []).map(i => `${Number(i.qty)} × ${i.name}`).join(', ') }));
    if (st.sheet && st.sheet.kind === 'account' && $('#orders')) $('#orders').innerHTML = ordersHtml(st.myOrders.concat(local));
  }).catch(e => { if ($('#orders')) $('#orders').innerHTML = `<p class="muted">${esc(errText(e))}</p>`; });
}
setInterval(() => { if (st.user && st.user.real && st.sheet && st.sheet.kind === 'account' && document.visibilityState === 'visible') loadMyOrders(); }, 20000);

// status of an order: requested → accepted → done (delivered or picked up); or declined / cancelled
const ORDER_ST = {
  requested: { cls: 'wait', icon: 'clock' }, accepted: { cls: 'ok', icon: 'check' }, done: { cls: 'done', icon: 'check' },
  declined: { cls: 'bad', icon: 'x' }, cancelled: { cls: 'off', icon: 'x' }
};
const statusWord = o => o.status === 'done' ? t(o.ship === 'delivery' ? 'st_delivered' : 'st_done') : t('st_' + o.status);
function orderTrack(o) {
  if (o.status === 'declined' || o.status === 'cancelled') return '';
  const at = { requested: 0, accepted: 1, done: 2 }[o.status] || 0;
  const steps = [t('step_sent'), t('step_accepted'), t(o.ship === 'delivery' ? 'st_delivered' : 'st_done')];
  return `<div class="track">${steps.map((w, i) => `<span class="${i <= at ? 'on' : ''}${i === at ? ' now' : ''}"><i></i>${esc(w)}</span>`).join('')}</div>`;
}
function orderHint(o) {
  if (o.status === 'accepted') return t(o.ship === 'delivery' ? 'hint_accepted_delivery' : 'hint_accepted_pickup');
  return o.status === 'done' ? '' : t('hint_' + o.status);
}
function ordersHtml(list) {
  if (!list.length) return `<p class="muted">${t('noOrders')}</p>`;
  return `<div class="orders">${list.map(o => {
    const s = ORDER_ST[o.status] || ORDER_ST.requested, hint = orderHint(o);
    return `<div class="order-card card ${s.cls}">
      <div class="order-top"><b>${esc(o.farm)}</b><span class="ost ${s.cls}">${ic(s.icon)}${esc(statusWord(o))}</span></div>
      <small class="muted">${o.items ? esc(o.items) : o.n + ' ×'} · ${o.ship ? esc(t(o.ship === 'delivery' ? 'delivery' : 'pickup')) + ' · ' : ''}${esc(o.day)}</small>
      ${orderTrack(o)}
      ${hint ? `<p class="order-hint">${esc(hint)}</p>` : ''}
      <div class="order-bottom"><span class="price">${money(o.sum)}</span>
        ${o.id && o.status === 'requested' ? `<button class="linkbtn" data-cancel="${o.id}">${ic('x')}${t('cancel')}</button>` : ''}
        ${o.id && o.status === 'done' ? `<button class="linkbtn" data-rate="${o.id}">${ic('star')}${t('rate')}</button>` : ''}</div>
    </div>`;
  }).join('')}</div>`;
}
function openRate(id) {
  const o = (st.myOrders || []).find(x => x.id === id);
  if (!o) return;
  st.sheet = { kind: 'rate', id, stars: 5 };
  openSheet(`<form class="sheet-body" id="rate-form">
    <h2 class="sheet-title">${t('rateTitle', esc(o.farm))}</h2>
    <div class="rate-stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-star="${n}" class="on" aria-label="${n}">★</button>`).join('')}</div>
    <label class="field">${t('rateBody')}<textarea name="body" rows="3" maxlength="1000"></textarea></label>
    <button class="btn primary big" type="submit">${t('rateSend')}</button>
  </form>`);
}
async function sendRate(form) {
  const o = st.myOrders.find(x => x.id === st.sheet.id);
  try { await Backend.addReview({ orderId: o.id, farmId: o.farmId, stars: st.sheet.stars, body: new FormData(form).get('body') }); }
  catch (e) { return toast(errText(e)); }
  delete st.revCache[o.farmId];
  toast(t('thanks')); openAccount();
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
  const el = e.target.closest('[data-act],[data-type],[data-sort],[data-farm],[data-inc],[data-dec],[data-ship],[data-day],[data-mode],[data-view],[data-cancel],[data-rate],[data-star]');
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
  if (d.view) { st.view = d.view; renderStatic(); if (st.view === 'map') setTimeout(() => { map.invalidateSize(); fitMap(visibleFarms()); }, 30); return; }
  if (d.star) { st.sheet.stars = +d.star; document.querySelectorAll('[data-star]').forEach(b => b.classList.toggle('on', +b.dataset.star <= st.sheet.stars)); return; }
  if (d.rate) { openRate(d.rate); return; }
  if (d.cancel) {
    if (!confirm(t('cancelAsk'))) return;
    Backend.cancelOrder(d.cancel).then(openAccount).catch(err => toast(errText(err)));
    return;
  }
  switch (d.act) {
    case 'home': e.preventDefault(); closeSheet(); window.scrollTo({ top: 0, behavior: 'smooth' }); break;
    case 'lang':
      st.lang = st.lang === 'en' ? 'sq' : 'en'; localStorage.setItem('fm.lang', st.lang);
      renderStatic(); renderFilters(); renderList(); renderCartBar(); rerenderSheet(); break;
    case 'login': openAccount(); break;
    case 'logout':
      if (st.user && st.user.real) Backend.signOut();
      st.user = null; localStorage.removeItem('fm.user'); renderStatic(); closeSheet(); break;
    case 'where': openWhere(); break;
    case 'where-cart': openWhere('cart'); break;
    case 'where-account': openWhere('account'); break;
    case 'pick-gps': gps(async me => {
      // move the pin, fill village and street, and save straight away; the form stays open to correct it
      if (pickMap) pickMap.setView([me.lat, me.lng], 17);
      const form = $('#where-form'), n = await placeName(me.lat, me.lng);
      if (form) { if (n.village) form.village.value = n.village; if (n.address) form.address.value = n.address; }
      setHome({ lat: +me.lat.toFixed(6), lng: +me.lng.toFixed(6), mine: true,
        village: form ? form.village.value.trim() : n.village || '', address: form ? form.address.value.trim() : n.address || '' }, true);
      toast(t(form ? 'locSavedCheck' : 'locSaved'));
    }); break;
    case 'locate': locate(); break;
    case 'cart': openCart(); break;
    case 'send': sendOrder(); break;
    case 'close': closeSheet(); break;
  }
});
document.addEventListener('submit', e => {
  const id = e.target.id;
  if (id === 'login-form') { e.preventDefault(); doLogin(e.target); }
  if (id === 'where-form') { e.preventDefault(); saveWhere(e.target); }
  if (id === 'rate-form') { e.preventDefault(); sendRate(e.target); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
document.addEventListener('mouseover', e => { const c = e.target.closest('.farm'); if (c) highlight(c.dataset.farm, false); });
$('#q').addEventListener('input', e => { st.q = e.target.value; renderList(); });

// ---------------------------------------------------------------- start
st.revCache = {};
// index.html#farm=<id> opens that farm's page
function openHashFarm() {
  const id = (location.hash.match(/farm=([\w-]+)/) || [])[1];
  if (id && byId(id) && !st.sheet) { openFarm(id); return true; }
  return false;
}
// The page is drawn straight away with the example farms; the real farms and the login are added when
// Supabase answers (never wait for the network: offline or a slow line must still show a page).
function start() {
  $('#hero-art').innerHTML = heroArt();
  FARMS = EXAMPLE_FARMS.filter(() => SHOW_EXAMPLES);
  renderStatic();
  renderFilters();
  initMap();
  renderList();
  fitMap(visibleFarms());
  renderCartBar();
  openHashFarm();
  Backend.loadFarms().then(async live => {                // null: Supabase or the customer tables not there
    if (live && live.length) {
      // an example farm that is now published for real (same name) is not shown twice
      const same = f => live.some(l => l.name.trim().toLowerCase() === f.name.trim().toLowerCase());
      FARMS.filter(f => !f.real && same(f)).forEach(f => { if (pins[f.id]) { pins[f.id].remove(); delete pins[f.id]; } });
      FARMS = live.concat(FARMS.filter(f => !f.real && !same(f)));
      addPins(); renderStatic(); renderList(); fitMap(visibleFarms());
      if (st.sheet && st.sheet.kind === 'farm') rerenderSheet(); else openHashFarm();
    }
    if (real()) {
      localStorage.removeItem('fm.user');                  // the demo login is not used with real accounts
      st.user = null;
      if (await Backend.restore()) userFromBackend();
      renderStatic(); renderList();
    }
  });
}
start();
