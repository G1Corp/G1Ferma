'use strict';
/* Data layer: state, saving to the device, dates, money and all calculations. */

const APP_VERSION = '1.3.0';
const IDB_NAME = 'farm-app';
const IDB_STORE = 'kv';
const IDB_KEY = 'state';
const LS_KEY = 'farm-app-state';

function defaultSettings() {
  return {
    lang: null,              // 'sq' | 'en' (asked on first start)
    cur: 'MKD',              // main currency: 'MKD' | 'EUR'
    rate: 61.5,              // how many denars for 1 euro
    bottleSize: 1.5,         // liters per bottle
    bottlePrice: 0,
    bottlePriceCur: 'MKD',
    eggPrice: 0,             // price of one egg
    eggPriceCur: 'MKD',
    gestation: 283,          // days from breeding to calving
    dueRange: 7,             // +/- days around the expected day
    calFilters: { milking: true, eggs: true, dairy: true, sickness: true, breeding: true, vet: true, feed: true, reserve: true, note: true },
    calMode: 'month',
    milkUnit: 'L',  // last unit used for milkings: 'L' or 'bottle'
    lastBackup: null
  };
}

/* Dairy products the farm makes; built-in ones are named by `key` (translated), own ones by `name` */
function defaultProducts() {
  return [
    { id: 'cheese', key: 'cheese', name: '', unit: 'kg', price: 0, cur: 'MKD', active: true },
    { id: 'yogurt', key: 'yogurt', name: '', unit: 'kg', price: 0, cur: 'MKD', active: true },
    { id: 'butter', key: 'butter', name: '', unit: 'kg', price: 0, cur: 'MKD', active: true },
    { id: 'kajmak', key: 'kajmak', name: '', unit: 'kg', price: 0, cur: 'MKD', active: true }
  ];
}

function defaultState() {
  return {
    v: 2,
    settings: defaultSettings(),
    animals: [],    // {id,type,name,tag,birthDate,breed,sex,motherId,fatherId,status,notes}
    events: [],     // calendar entries, see calendar.js
    people: [],     // {id,name,phone,note}
    ledger: [],     // sales {type:'sale',item,qty,price,cur,personId,date,bottleSize?} and payments {type:'pay',...}
                    // item = 'milk' (qty in bottles) | 'eggs' | a dairy product id
    stockAdj: [],   // {id,date,item,amount,note}  taken out of stock by a correction (milk: liters)
    butchers: [],   // slaughtered animals
    meatSales: [],  // parts sold from a slaughtered animal
    feed: [],       // feed purchases
    reservations: [], // {id,personId,date,item,qty,status:'open'|'done'|'cancelled',saleId,note}  reserved for a day
    flock: { hens: 0, roosters: 0, note: '' }, // chickens are only counted
    products: defaultProducts(),
    dairy: [],      // {id,date,productId,qty,milkUsed,note}  dairy products made (milkUsed liters leave the milk stock)
    misc: [],       // other income / expenses
    storefront: []  // what customers see in the store, see storefront.js
  };
}

function migrate(s) {
  const d = defaultState();
  const out = Object.assign(d, s);
  out.settings = Object.assign(defaultSettings(), s.settings || {});
  out.settings.calFilters = Object.assign(defaultSettings().calFilters, (s.settings || {}).calFilters || {});
  ['animals', 'events', 'people', 'ledger', 'stockAdj', 'butchers', 'meatSales', 'feed', 'reservations', 'products', 'dairy', 'misc', 'storefront'].forEach(k => {
    if (!Array.isArray(out[k])) out[k] = [];
  });
  out.flock = Object.assign({ hens: 0, roosters: 0, note: '' }, out.flock || {});
  // version 1 only sold milk: {type:'milk', bottles} -> {type:'sale', item:'milk', qty}
  for (const e of out.ledger) if (e.type === 'milk') { e.type = 'sale'; e.item = 'milk'; e.qty = e.bottles || 0; delete e.bottles; }
  for (const r of out.reservations) if (!r.item) { r.item = 'milk'; r.qty = r.bottles || 0; delete r.bottles; }
  for (const a of out.stockAdj) if (!a.item) { a.item = 'milk'; a.amount = a.liters || 0; delete a.liters; }
  out.v = 2;
  return out;
}

const Store = {
  state: defaultState(),
  _db: null,
  _timer: null,

  async init() {
    let loaded = null;
    try {
      this._db = await new Promise((res, rej) => {
        const rq = indexedDB.open(IDB_NAME, 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore(IDB_STORE);
        rq.onsuccess = () => res(rq.result);
        rq.onerror = () => rej(rq.error);
      });
      loaded = await new Promise((res, rej) => {
        const rq = this._db.transaction(IDB_STORE).objectStore(IDB_STORE).get(IDB_KEY);
        rq.onsuccess = () => res(rq.result || null);
        rq.onerror = () => rej(rq.error);
      });
    } catch (e) {
      this._db = null;
    }
    if (!loaded) {
      try { loaded = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { loaded = null; }
    }
    if (loaded) this.state = migrate(loaded);
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* optional */ }
  },

  save() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), 120);
  },

  flush() {
    clearTimeout(this._timer);
    const data = JSON.parse(JSON.stringify(this.state));
    if (this._db) {
      try {
        this._db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(data, IDB_KEY);
        return;
      } catch (e) { /* fall through to localStorage */ }
    }
    try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch (e) { /* storage full or blocked */ }
  },

  replace(newState) {
    this.state = migrate(newState);
    this.flush();
  }
};

const S = () => Store.state.settings;

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* Weekly bookings preserve the start weekday and exclude the end date. */
function weeklyReservationDates(start, months) {
  if (!Number.isInteger(months) || months < 1 || months > 120 ||
      !D.valid(start) || D.fmt(D.parse(start)) !== start) return [];
  const end = D.addMonths(start, months);
  if (!D.valid(end)) return [];
  const dates = [];
  for (let date = start; date < end; date = D.add(date, 7)) dates.push(date);
  return dates;
}

/* ---------- Dates (always local 'YYYY-MM-DD' strings) ---------- */
const pad2 = n => (n < 10 ? '0' : '') + n;
const D = {
  fmt(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); },
  today() { return D.fmt(new Date()); },
  parse(s) { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); },
  add(s, n) { const d = D.parse(s); d.setDate(d.getDate() + n); return D.fmt(d); },
  diff(a, b) { return Math.round((D.parse(a) - D.parse(b)) / 864e5); },
  wd(s) { return (D.parse(s).getDay() + 6) % 7; },                 // 0 = Monday
  weekStart(s) { return D.add(s, -D.wd(s)); },
  monthStart(s) { return s.slice(0, 8) + '01'; },
  monthEnd(s) { const d = D.parse(s); return D.fmt(new Date(d.getFullYear(), d.getMonth() + 1, 0)); },
  yearStart(s) { return s.slice(0, 4) + '-01-01'; },
  yearEnd(s) { return s.slice(0, 4) + '-12-31'; },
  addMonths(s, n) {
    const d = D.parse(s);
    const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
    const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    t.setDate(Math.min(d.getDate(), last));
    return D.fmt(t);
  },
  valid(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
};

/* ---------- Numbers and money ---------- */
function parseNum(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (v == null) return null;
  const s = String(v).replace(/\s/g, '').replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}
const num0 = v => parseNum(v) || 0;
const round2 = n => Math.round(n * 100) / 100;

function numLocale() { return S().lang === 'en' ? 'en-GB' : 'de-DE'; }

function fmtNum(n, maxDec) {
  if (n == null || !isFinite(n)) return '0';
  return new Intl.NumberFormat(numLocale(), { maximumFractionDigits: maxDec == null ? 1 : maxDec }).format(n);
}

const CUR_SYMBOL = { EUR: '€', MKD: 'den' };

function fmtMoney(amount, cur, precise) {
  cur = cur || S().cur;
  let n = amount || 0;
  const dec = cur === 'EUR' || precise ? 2 : 0;
  const f = Math.pow(10, dec);
  n = Math.round(n * f) / f;
  if (Object.is(n, -0)) n = 0;
  const hasFrac = Math.abs(n % 1) > 1e-9;
  const s = new Intl.NumberFormat(numLocale(), {
    minimumFractionDigits: cur === 'EUR' && hasFrac ? 2 : 0,
    maximumFractionDigits: dec
  }).format(n);
  return cur === 'EUR' ? '€' + s : s + ' den';
}

function conv(amount, from, to) {
  amount = amount || 0;
  from = from || S().cur; to = to || S().cur;
  if (from === to) return amount;
  const r = S().rate > 0 ? S().rate : 61.5;
  return from === 'EUR' ? amount * r : amount / r;
}

/* ---------- Lookups ---------- */
const byId = (list, id) => (id ? Store.state[list].find(x => x.id === id) : null) || null;
const animalById = id => byId('animals', id);
const personById = id => byId('people', id);

function activeAnimals(types) {
  return Store.state.animals
    .filter(a => (!types || types.includes(a.type)) && (a.status || 'active') === 'active')
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

/* ---------- Breeding ---------- */
function dueInfo(ev) {
  const g = S().gestation || 283, r = S().dueRange == null ? 7 : S().dueRange;
  const mid = D.add(ev.date, g);
  return { start: D.add(mid, -r), mid, end: D.add(mid, r) };
}
const isPending = ev => ev.type === 'breeding' && (ev.status || 'waiting') === 'waiting';

function pendingBreedings() {
  return Store.state.events.filter(isPending)
    .map(ev => ({ ev, due: dueInfo(ev) }))
    .sort((a, b) => (a.due.mid < b.due.mid ? -1 : 1));
}
function pregnancyOf(animalId) {
  return pendingBreedings().find(p => p.ev.animalId === animalId) || null;
}
function openSickness(animalId) {
  return Store.state.events.filter(e => e.type === 'sickness' && e.animalId === animalId && !e.endDate)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null;
}

/* ---------- Milk ---------- */
const inRange = (d, from, to) => (!from || d >= from) && (!to || d <= to);

function milkLiters(from, to, animalId) {
  let sum = 0;
  for (const e of Store.state.events) {
    if (e.type !== 'milking' || !inRange(e.date, from, to)) continue;
    if (animalId && e.animalId !== animalId) continue;
    sum += e.liters || 0;
  }
  return sum;
}

const bottleSize = () => (S().bottleSize > 0 ? S().bottleSize : 1.5);
const isSale = e => e.type === 'sale';
const adjOf = item => Store.state.stockAdj.reduce((s, a) => s + (a.item === item ? a.amount || 0 : 0), 0);
const soldOf = item => Store.state.ledger.reduce((s, e) => s + (isSale(e) && e.item === item ? e.qty || 0 : 0), 0);

// liters left: milked - sold - used for dairy - corrections
function stockLiters() {
  const st = Store.state;
  let l = milkLiters();
  for (const e of st.ledger) if (isSale(e) && e.item === 'milk') l -= (e.qty || 0) * (e.bottleSize || bottleSize());
  for (const d of st.dairy) l -= d.milkUsed || 0;
  return l - adjOf('milk');
}
function stockBottles() {
  return Math.max(0, Math.floor(stockLiters() / bottleSize() + 1e-9));
}

/* ---------- Eggs and chickens ---------- */
function eggsCollected(from, to) {
  let n = 0;
  for (const e of Store.state.events) if (e.type === 'eggs' && inRange(e.date, from, to)) n += e.count || 0;
  return n;
}
const eggStock = () => Math.max(0, eggsCollected() - soldOf('eggs') - adjOf('eggs'));

/* ---------- Dairy products ---------- */
const productById = id => byId('products', id);
function productName(p) { return p ? (p.name || (p.key ? t('prod_' + p.key) : '—')) : t('deletedProduct'); }
function productMade(id, from, to) {
  let n = 0;
  for (const d of Store.state.dairy) if (d.productId === id && inRange(d.date, from, to)) n += d.qty || 0;
  return n;
}
// stock before rounding up to 0: a correction must start from this, or an oversold item ends up wrong
const rawStock = item => (item === 'milk' ? stockLiters() / bottleSize() : item === 'eggs' ? eggsCollected() - soldOf('eggs') - adjOf('eggs') : productMade(item) - soldOf(item) - adjOf(item));
const productStock = id => Math.max(0, round2(productMade(id) - soldOf(id) - adjOf(id)));

/* ---------- Things we sell: milk, eggs, dairy products ---------- */
// unit: 'bottle' | 'egg' | 'kg' | 'L' | 'pc' | 'jar'; whole = counted in whole pieces
function itemInfo(item) {
  const s = S();
  if (item === 'milk') return { item, kind: 'milk', name: t('item_milk'), unit: 'bottle', whole: true, icon: 'bottle', color: 'var(--c-milk)', price: s.bottlePrice || 0, cur: s.bottlePriceCur || s.cur };
  if (item === 'eggs') return { item, kind: 'eggs', name: t('item_eggs'), unit: 'egg', whole: true, icon: 'egg', color: 'var(--c-egg)', price: s.eggPrice || 0, cur: s.eggPriceCur || s.cur };
  const p = productById(item), unit = p ? p.unit : 'kg';
  return { item, kind: 'dairy', product: p, name: productName(p), unit, whole: unit === 'pc' || unit === 'jar', icon: 'cheese', color: 'var(--c-dairy)', price: p ? p.price || 0 : 0, cur: p ? p.cur || s.cur : s.cur };
}
function itemStock(item) { return item === 'milk' ? stockBottles() : item === 'eggs' ? eggStock() : productStock(item); }
// "3 bottles", "30 eggs", "2.5 kg", "4 jars"
function unitWord(unit, n) {
  if (unit === 'kg') return 'kg';
  if (unit === 'L') return 'L';
  return tn({ bottle: 'bottle', egg: 'egg', pc: 'piece', jar: 'jar' }[unit] || 'piece', n);
}
const qtyText = (n, unit) => fmtNum(n, 2) + ' ' + unitWord(unit, n);

function personName(id) { const p = personById(id); return p ? p.name : t('deletedPerson'); }

/* Reservations that are still waiting to be handed over */
function openReservations(pid) {
  return Store.state.reservations.filter(r => r.status === 'open' && (!pid || r.personId === pid))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
const reservedOf = item => openReservations().reduce((s, r) => s + (r.item === item ? r.qty || 0 : 0), 0);

/* ---------- Money owed ---------- */
const saleTotal = e => (e.qty || 0) * (e.price || 0);
const meatTotal = s => (s.kept ? 0 : (s.kg || 0) * (s.pricePerKg || 0));

function personBalance(pid, cur) {
  cur = cur || S().cur;
  const st = Store.state;
  let b = 0;
  for (const e of st.ledger) {
    if (e.personId !== pid) continue;
    if (isSale(e)) b += conv(saleTotal(e), e.cur, cur);
    else if (e.type === 'purchaseDebt') b -= conv(e.amount, e.cur, cur);
    else if (e.type === 'pay') b += (e.dir === 'out' ? 1 : -1) * conv(e.amount, e.cur, cur);
  }
  for (const s of st.meatSales) if (s.personId === pid) b += conv(meatTotal(s), s.cur, cur);
  const eps = cur === 'EUR' ? 0.005 : 0.5;
  return Math.abs(b) < eps ? 0 : b;
}

function debtTotals(cur) {
  cur = cur || S().cur;
  let owedToUs = 0, weOwe = 0;
  for (const p of Store.state.people) {
    const b = personBalance(p.id, cur);
    if (b > 0) owedToUs += b; else weOwe -= b;
  }
  let unpaidFeed = 0;
  for (const f of Store.state.feed) if (f.paid === false) unpaidFeed += conv(f.total, f.cur, cur);
  return { owedToUs, weOwePeople: weOwe, unpaidFeed, weOwe: weOwe + unpaidFeed };
}

/* ---------- Meat ---------- */
function butcherName(b) {
  const a = animalById(b.animalId);
  return (a && a.name) || b.name || '—';
}
function butcherStats(b, cur) {
  cur = cur || S().cur;
  const sales = Store.state.meatSales.filter(s => s.butcherId === b.id);
  const live = b.liveKg || 0, meat = b.meatKg || 0;
  const yieldRatio = live > 0 && meat > 0 ? meat / live : null;
  let soldKg = 0, keptKg = 0, income = 0;
  for (const s of sales) {
    // a sale "by live weight" counts as the matching share of the meat
    const kgMeat = s.basis === 'live' && yieldRatio ? (s.kg || 0) * yieldRatio : (s.kg || 0);
    if (s.kept) keptKg += kgMeat; else { soldKg += kgMeat; income += conv(meatTotal(s), s.cur, cur); }
  }
  const cost = conv(b.cost || 0, b.cur, cur);
  return {
    sales, live, meat, yieldRatio, soldKg, keptKg, income, cost,
    remainKg: meat > 0 ? Math.max(0, meat - soldKg - keptKg) : 0,
    avgPerKg: soldKg > 0 ? income / soldKg : 0,
    perLiveKg: live > 0 ? income / live : 0,
    perMeatKg: meat > 0 ? income / meat : 0,
    profit: income - cost
  };
}

/* ---------- Finances ---------- */
function financeTotals(from, to, cur) {
  cur = cur || S().cur;
  const st = Store.state;
  const inc = { milk: 0, eggs: 0, dairy: 0, meat: 0, other: 0 };
  const exp = { feed: 0, vet: 0, butcher: 0, animals: 0, other: 0 };
  for (const e of st.ledger) {
    if (!isSale(e) || !inRange(e.date, from, to)) continue;
    const k = e.item === 'milk' ? 'milk' : e.item === 'eggs' ? 'eggs' : 'dairy';
    inc[k] += conv(saleTotal(e), e.cur, cur);
  }
  for (const s of st.meatSales) if (inRange(s.date, from, to)) inc.meat += conv(meatTotal(s), s.cur, cur);
  for (const m of st.misc) {
    if (!inRange(m.date, from, to)) continue;
    if (m.kind === 'income') inc.other += conv(m.amount, m.cur, cur); else exp.other += conv(m.amount, m.cur, cur);
  }
  for (const f of st.feed) if (inRange(f.date, from, to)) exp.feed += conv(f.total, f.cur, cur);
  for (const e of st.events) if (e.type === 'vet' && e.cost && inRange(e.date, from, to)) exp.vet += conv(e.cost, e.cur, cur);
  for (const b of st.butchers) if (b.cost && inRange(b.date, from, to)) exp.butcher += conv(b.cost, b.cur, cur);
  for (const a of st.animals) if (a.bought && a.buyPrice > 0 && inRange(a.buyDate, from, to)) exp.animals += conv(a.buyPrice, a.cur, cur);
  // Outgoing payments settle purchase debt first. Count only the portion
  // that settles a purchase as an expense, on the date it was paid.
  const outstanding = new Map();
  const purchaseEntries = st.ledger.filter(e => e.type === 'purchaseDebt' || (e.type === 'pay' && e.dir === 'out'));
  purchaseEntries.sort((a, b) => a.date.localeCompare(b.date) ||
    Number(b.type === 'purchaseDebt') - Number(a.type === 'purchaseDebt'));
  for (const e of purchaseEntries) {
    const owed = outstanding.get(e.personId) || 0;
    const amount = conv(e.amount, e.cur, cur);
    if (e.type === 'purchaseDebt') {
      outstanding.set(e.personId, owed + amount);
    } else if (owed > 0) {
      const payment = Math.min(owed, amount);
      outstanding.set(e.personId, owed - payment);
      if (inRange(e.date, from, to)) exp.animals += payment;
    }
  }
  const income = inc.milk + inc.eggs + inc.dairy + inc.meat + inc.other;
  const expense = exp.feed + exp.vet + exp.butcher + exp.animals + exp.other;
  return { inc, exp, income, expense, profit: income - expense };
}

function hasAnyData() {
  const st = Store.state;
  return ['animals', 'events', 'people', 'ledger', 'butchers', 'meatSales', 'feed', 'reservations', 'dairy', 'misc'].some(k => st[k].length > 0) ||
    st.flock.hens > 0 || st.flock.roosters > 0;
}
