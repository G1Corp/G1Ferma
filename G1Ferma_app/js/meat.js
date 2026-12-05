'use strict';
/* Meat tab: an animal slaughtered for meat, divided into parts, who took which part, kg and price per kg.

   Every part is a real piece of the animal, so it can only be taken once (sold or kept):
   - whole → half (left/right) → front or hind quarter → cuts (leg, loin… on the same side).
     A piece cannot be taken when it is already taken, when a bigger piece that holds it is taken
     (whole bull sold → no leg), or when a piece inside it is taken (left leg sold → no left half).
   - Minced, mixed, bones and "other" are not one piece: they are only limited by the kg left.
   - All parts together can never be more than the meat weight. */

/* Words of the meat tab that i18n.js does not have yet: [English, Shqip] */
Object.assign(L, {
  side_L: ['left', 'majtas'],
  side_R: ['right', 'djathtas'],
  side_both: ['both', 'të dyja'],
  whichSide: ['Which one?', 'Cila?'],
  meatWeHave: ['Meat we have', 'Mishi që kemi'],
  meatFromAnimals: ['Where the meat comes from', 'Nga vjen mishi'],
  slaughteredAnimals: ['Slaughtered animals', 'Kafshët e therura'],
  noMeatLeft: ['All the meat is sold or kept. Nothing is left.', 'I gjithë mishi është shitur ose mbajtur. Nuk ka mbetur gjë.'],
  meatWeightMissing: ['meat weight not written', 'pesha e mishit nuk është shënuar'],
  notSoldYet: ['Not sold yet', 'Ende pa shitur'],
  allTaken: ['Everything from this animal is already sold or kept.', 'Gjithçka nga kjo kafshë është shitur ose mbajtur tashmë.'],
  partTaken: ['Not possible: {p} was already taken ({who}, {date}).', 'Nuk mundet: {p} është marrë tashmë ({who}, {date}).'],
  meatBelowTaken: ['The parts written add up to {kg} kg, so the meat weight cannot be less.', 'Pjesët e shënuara bëjnë {kg} kg, prandaj pesha e mishit nuk mund të jetë më e vogël.'],
  freeNow: ['Still free: {list}', 'Ende të lira: {list}'],
  kgLeftShort: ['{kg} kg left', 'mbeten {kg} kg'],
  soldOut: ['Sold out', 'E shitur e gjitha'],
  partSoldOut: ['{p} — taken', '{p} — e marrë'],
  maxKg: ['You can sell at most {kg} kg', 'Mund të shesësh më së shumti {kg} kg'],
  maxKgLive: ['At most {kg} kg full weight ({m} kg meat)', 'Më së shumti {kg} kg peshë e gjallë ({m} kg mish)'],
  tooMuchKg: ['Too much: only {kg} kg is left from this animal', 'Shumë: nga kjo kafshë kanë mbetur vetëm {kg} kg'],
  needMeatWeight: ['First write the meat weight of this animal (Edit), so the app knows how much there is to sell.', 'Fillimisht shkruaj peshën e mishit të kësaj kafshe (Ndrysho), që aplikacioni të dijë sa ka për të shitur.'],
  takenTwice: ['Taken twice: {p} was already taken before ({who}, {date}). Delete or fix this one.', 'Marrë dy herë: {p} ishte marrë më parë ({who}, {date}). Fshije ose ndreqe këtë.'],
  overMeatWeight: ['The parts are {kg} kg more than the meat weight. Check the kg.', 'Pjesët janë {kg} kg më shumë se pesha e mishit. Kontrollo kg.']
});

const MEAT_PARTS = ['whole', 'half', 'frontQuarter', 'hindQuarter', 'leg', 'shoulder', 'ribs', 'neck', 'loin', 'fillet', 'brisket', 'flank', 'minced', 'mixed', 'offal', 'head', 'bones', 'other'];
const MEAT_PAIRED = ['half', 'frontQuarter', 'hindQuarter', 'leg', 'shoulder', 'ribs', 'loin', 'fillet', 'flank'];  // one left, one right
const MEAT_LOOSE = ['minced', 'mixed', 'bones', 'other'];                                                       // only limited by kg
const MEAT_PARENT = { half: 'whole', head: 'whole', offal: 'whole', frontQuarter: 'half', hindQuarter: 'half', shoulder: 'frontQuarter', ribs: 'frontQuarter', leg: 'hindQuarter', loin: 'hindQuarter', fillet: 'hindQuarter', flank: 'hindQuarter' };
const MEAT_EPS = 0.01;
const MEAT_BY_WEIGHT = { whole: 1, half: 0.5 };  // sold by the animal's weight: the share of it they are

/* A piece is 'whole', 'neck', 'leg:L', 'half:R', or a loose part name like 'minced' */
function meatPieces(part, side) {
  if (!MEAT_PAIRED.includes(part)) return [part];
  return side === 'both' ? [part + ':L', part + ':R'] : [part + ':' + (side === 'R' ? 'R' : 'L')];
}
function meatParents(piece) {
  const [part, side] = piece.split(':');
  if (part === 'whole') return [];
  if (MEAT_LOOSE.includes(part)) return ['whole'];
  if (part === 'neck' || part === 'brisket') return ['frontQuarter:L', 'frontQuarter:R'];  // these run across both sides
  const p = MEAT_PARENT[part];
  return [MEAT_PAIRED.includes(p) ? p + ':' + side : p];
}
function meatAncestors(piece) {
  const out = new Set();
  const walk = x => meatParents(x).forEach(p => { if (!out.has(p)) { out.add(p); walk(p); } });
  walk(piece);
  return out;
}
function meatPiecesClash(a, b) {
  if (a === b) return !MEAT_LOOSE.includes(a);  // two minced-meat sales are fine, two left legs are not
  return meatAncestors(a).has(b) || meatAncestors(b).has(a);
}
function meatClash(pieces, taken) {
  for (const p of pieces) for (const x of taken) if (meatPiecesClash(p, x.piece)) return x;
  return null;
}
/* Sales written before parts had a side: give each the first side that is still free */
function meatGuessSide(part, taken) {
  return ['L', 'R'].find(sd => !meatClash(meatPieces(part, sd), taken)) || 'L';
}
/* Every piece already taken from an animal: [{ piece, sale }]; exceptId leaves out the sale being edited */
function meatTaken(butcherId, exceptId) {
  const sales = Store.state.meatSales.filter(s => s.butcherId === butcherId && s.id !== exceptId);
  const taken = [];
  const add = (s, side) => meatPieces(s.part || 'other', side).forEach(piece => taken.push({ piece, sale: s }));
  sales.filter(s => !MEAT_PAIRED.includes(s.part) || s.side).forEach(s => add(s, s.side));
  sales.filter(s => MEAT_PAIRED.includes(s.part) && !s.side)
    .sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0))
    .forEach(s => add(s, meatGuessSide(s.part, taken)));
  return taken;
}

/* kg of meat a sale takes; a whole animal sold by full weight counts as its meat weight */
function meatKgOf(s, b) {
  const y = b.liveKg > 0 && b.meatKg > 0 ? b.meatKg / b.liveKg : null;
  return s.basis === 'live' && y ? (s.kg || 0) * y : (s.kg || 0);
}
function meatUsedKg(b, exceptId) {
  return Store.state.meatSales.reduce((sum, s) => sum + (s.butcherId === b.id && s.id !== exceptId ? meatKgOf(s, b) : 0), 0);
}
const meatKgLeft = (b, exceptId) => (b.meatKg > 0 ? Math.max(0, b.meatKg - meatUsedKg(b, exceptId)) : null);  // null: weight not written

/* Biggest pieces still free, e.g. after the left leg is sold: right half, left front quarter, left loin… */
function meatPiecesLeft(b, taken) {
  taken = taken || meatTaken(b.id);
  const left = meatKgLeft(b);
  if (left != null && left < MEAT_EPS) return [];
  const all = [];
  MEAT_PARTS.filter(p => !MEAT_LOOSE.includes(p)).forEach(p => (MEAT_PAIRED.includes(p) ? all.push(p + ':L', p + ':R') : all.push(p)));
  const free = new Set(all.filter(p => !meatClash([p], taken)));
  const top = all.filter(p => free.has(p) && !meatParents(p).some(x => free.has(x)));
  const out = [];
  for (const piece of top) {
    const [part, side] = piece.split(':');
    if (side === 'R' && top.includes(part + ':L')) continue;
    out.push({ part, side: side === 'L' && top.includes(part + ':R') ? 'both' : (side || '') });
  }
  return out;
}

/* Nothing left to sell or keep from this animal */
function meatDone(b) {
  const left = meatKgLeft(b);
  return (left != null && left < MEAT_EPS) || meatPiecesLeft(b).length === 0;
}
/* Sales written before the checks existed can take the same piece twice: { saleId: earlier sale + piece } */
function meatConflicts(b) {
  const sales = Store.state.meatSales.filter(s => s.butcherId === b.id)
    .sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  const taken = [], out = {};
  for (const s of sales) {
    const pieces = meatPieces(s.part || 'other', MEAT_PAIRED.includes(s.part) ? s.side || meatGuessSide(s.part, taken) : '');
    const x = meatClash(pieces, taken);
    if (x) out[s.id] = x;
    pieces.forEach(piece => taken.push({ piece, sale: s }));
  }
  return out;
}

function meatPieceName(part, side, partOther) {
  const n = part === 'other' && partOther ? partOther : t('part_' + (part || 'other'));
  return side ? n + ' (' + t('side_' + side) + ')' : n;
}
function partName(s) {
  return meatPieceName(s.part || 'other', MEAT_PAIRED.includes(s.part) ? s.side || '' : '', s.partOther);
}
function meatBuyer(s) {
  if (s.kept) return t('keptForUs');
  const p = personById(s.personId);
  return p ? p.name : t('cashSale');
}
const meatListNames = pieces => pieces.map(x => meatPieceName(x.part, x.side)).join(', ');

Views.meat = {
  title: arg => (arg && byId('butchers', arg) ? butcherName(byId('butchers', arg)) : t('nav_meat')),
  fab: arg => (arg ? (byId('butchers', arg) && !meatDone(byId('butchers', arg)) ? { label: t('addPart'), act: 'meat.sale' } : null) : { label: t('addButcher'), act: 'meat.add' }),
  render(el, arg) {
    if (arg) return this.detail(el, arg);
    const list = Store.state.butchers.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const done = new Set(list.filter(meatDone).map(b => b.id));
    let html = '<div class="btn-row"><button class="btn grow" data-act="meat.calc">' + icon('calc') + '<span>' + esc(t('priceCalculator')) + '</span></button></div>';
    if (!list.length) { el.innerHTML = html + emptyState('meat', t('noButchers'), t('addButcher'), 'meat.add'); return; }
    html += this.stock(list);
    const ordered = list.filter(b => !done.has(b.id)).concat(list.filter(b => done.has(b.id)));
    html += '<section class="card"><h3 class="card-title">' + esc(t('slaughteredAnimals')) + '</h3><div class="rows">' + ordered.map(b => {
      const s = butcherStats(b);
      const sub = [fmtDate(b.date, 'short')];
      if (done.has(b.id)) sub.push(t('soldOut'));
      if (s.meat) sub.push(t('soldOf', { a: fmtNum(s.soldKg + s.keptKg, 1), b: fmtNum(s.meat, 1) }));
      return '<button class="row" data-act="go" data-to="meat/' + b.id + '"' + (done.has(b.id) ? ' style="opacity:.5;filter:grayscale(1)"' : '') + '><span class="avatar" style="--c:var(--c-bull)">' + icon('meat') + '</span>' +
        '<span class="row-main"><b>' + esc(butcherName(b)) + '</b><small>' + esc(sub.join(' · ')) + '</small></span>' +
        '<span class="row-end">' + esc(fmtMoney(s.income)) + '</span>' + icon('chev', 'row-chev') + '</button>';
    }).join('') + '</div></section>';
    el.innerHTML = html;
  },

  /* How much meat the farm has now, and from which animal each part comes */
  stock(list) {
    const rows = list.map(b => ({ b, kg: meatKgLeft(b), pieces: meatPiecesLeft(b) }))
      .filter(x => (x.kg == null ? x.pieces.length > 0 : x.kg >= MEAT_EPS));
    const total = rows.reduce((sum, x) => sum + (x.kg || 0), 0);
    let html = '<section class="card"><div class="card-head"><h3 class="card-title">' + icon('meat') + esc(t('meatWeHave')) + '</h3><b>' + fmtNum(total, 1) + ' kg</b></div>';
    if (!rows.length) return html + '<p class="muted pad">' + esc(t('noMeatLeft')) + '</p></section>';
    html += '<small class="muted">' + esc(t('meatFromAnimals')) + '</small><div class="rows">' + rows.map(x =>
      '<button class="row" data-act="go" data-to="meat/' + x.b.id + '"><span class="avatar" style="--c:var(--c-bull)">' + icon('meat') + '</span>' +
      '<span class="row-main"><b>' + esc(butcherName(x.b)) + '</b><small>' + esc(fmtDate(x.b.date, 'short') + (x.kg == null ? ' · ' + t('meatWeightMissing') : '')) + '</small>' +
      (x.pieces.length ? '<small>' + esc(t('notSoldYet') + ': ' + meatListNames(x.pieces)) + '</small>' : '') + '</span>' +
      '<span class="row-end">' + (x.kg == null ? '—' : esc(fmtNum(x.kg, 1) + ' kg')) + '</span>' + icon('chev', 'row-chev') + '</button>').join('') + '</div></section>';
    return html;
  },

  detail(el, id) {
    const b = byId('butchers', id);
    if (!b) { el.innerHTML = emptyState('meat', t('notFound')); return; }
    const s = butcherStats(b);
    const done = meatDone(b), conflicts = meatConflicts(b);
    const warn = msg => '<small style="color:var(--danger);font-weight:600">' + icon('info') + ' ' + esc(msg) + '</small>';
    let html = '<section class="card hero"' + (done ? ' style="filter:grayscale(1)"' : '') + '><span class="avatar big" style="--c:var(--c-bull)">' + icon('meat') + '</span>' +
      '<div class="hero-main"><h2>' + esc(butcherName(b)) + '</h2><small class="muted">' + esc(fmtDate(b.date, 'long')) + (done ? ' · ' + esc(t('soldOut')) : '') + (b.note ? ' · ' + esc(b.note) : '') + '</small></div>' +
      '<button class="btn small" data-act="meat.edit" data-id="' + b.id + '">' + icon('edit') + '<span>' + esc(t('edit')) + '</span></button></section>';

    html += '<div class="stats">' +
      statTile(t('liveWeight'), s.live ? fmtNum(s.live, 1) + ' kg' : '—') +
      statTile(t('meatWeight'), s.meat ? fmtNum(s.meat, 1) + ' kg' : '—') +
      statTile(t('yield'), s.yieldRatio ? fmtNum(s.yieldRatio * 100, 0) + '%' : '—') + '</div>';

    if (s.meat > 0) {
      const pc = v => Math.max(0, Math.min(100, v / s.meat * 100));
      html += '<section class="card"><h3 class="card-title">' + esc(t('meatDivision')) + '</h3>' +
        '<div class="meter" role="img" aria-label="' + esc(t('meatDivision')) + '"><i class="m-sold" style="width:' + pc(s.soldKg) + '%"></i><i class="m-kept" style="width:' + pc(s.keptKg) + '%"></i></div>' +
        '<div class="meter-legend"><span><i class="m-sold"></i>' + esc(t('sold')) + ' <b>' + fmtNum(s.soldKg, 1) + ' kg</b></span>' +
        '<span><i class="m-kept"></i>' + esc(t('kept')) + ' <b>' + fmtNum(s.keptKg, 1) + ' kg</b></span>' +
        '<span><i class="m-left"></i>' + esc(t('remaining')) + ' <b>' + fmtNum(s.remainKg, 1) + ' kg</b></span></div>' +
        (s.soldKg + s.keptKg > s.meat + MEAT_EPS ? warn(t('overMeatWeight', { kg: fmtNum(s.soldKg + s.keptKg - s.meat, 1) })) : '') + '</section>';
    } else html += '<section class="card"><p class="pad">' + warn(t('needMeatWeight')) + '</p></section>';

    const left = meatPiecesLeft(b);
    html += '<section class="card"><h3 class="card-title">' + esc(t('notSoldYet')) + '</h3><p class="pad">' +
      esc(left.length ? meatListNames(left) : t('allTaken')) + '</p></section>';

    html += '<section class="card"><h3 class="card-title">' + icon('coin') + esc(t('money')) + '</h3><dl class="facts">' +
      '<div><dt>' + esc(t('incomeFromMeat')) + '</dt><dd><b>' + esc(fmtMoney(s.income)) + '</b></dd></div>' +
      '<div><dt>' + esc(t('avgPerKgSold')) + '</dt><dd>' + esc(s.soldKg ? fmtMoney(s.avgPerKg) + ' / kg' : '—') + '</dd></div>' +
      '<div><dt>' + esc(t('perLiveKg')) + '</dt><dd>' + esc(s.live && s.income ? fmtMoney(s.perLiveKg) + ' / kg' : '—') + '</dd></div>' +
      '<div><dt>' + esc(t('perMeatKg')) + '</dt><dd>' + esc(s.meat && s.income ? fmtMoney(s.perMeatKg) + ' / kg' : '—') + '</dd></div>' +
      (s.cost ? '<div><dt>' + esc(t('butcherCost')) + '</dt><dd>−' + esc(fmtMoney(s.cost)) + '</dd></div>' +
        '<div><dt>' + esc(t('afterCosts')) + '</dt><dd><b>' + esc(fmtMoney(s.profit)) + '</b></dd></div>' : '') +
      '</dl><button class="btn" data-act="meat.calc" data-id="' + b.id + '">' + icon('calc') + '<span>' + esc(t('priceCalculator')) + '</span></button></section>';

    const sales = s.sales.slice().sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
    html += '<section class="card"><div class="card-head"><h3 class="card-title">' + esc(t('partsSold')) + '</h3>' +
      '<button class="btn small primary" data-act="meat.sale"' + (done ? ' disabled style="opacity:.45;filter:grayscale(1)"' : '') + '>' + icon('plus') + '<span>' + esc(t('addPart')) + '</span></button></div>' +
      (sales.length ? '<div class="rows">' + sales.map(x =>
        '<button class="row" data-act="meat.sale.edit" data-id="' + x.id + '"><span class="row-ic" style="--c:' + (x.kept ? 'var(--c-note)' : 'var(--c-bull)') + '">' + icon('meat') + '</span>' +
        '<span class="row-main"><b>' + esc(partName(x)) + '</b><small class="strong">' + esc(meatBuyer(x)) + '</small><small>' + esc(fmtDate(x.date, 'short') + ' · ' + fmtNum(x.kg, 2) + ' kg' +
          (x.kept ? '' : ' × ' + fmtMoney(x.pricePerKg, x.cur, true)) + (MEAT_BY_WEIGHT[x.part] ? ' · ' + t(x.basis === 'live' ? 'byLive' : 'byMeat') : '')) + '</small>' +
          (conflicts[x.id] ? warn(t('takenTwice', { p: meatPieceName(conflicts[x.id].piece.split(':')[0], conflicts[x.id].piece.split(':')[1] || '', conflicts[x.id].sale.partOther), who: meatBuyer(conflicts[x.id].sale), date: fmtDate(conflicts[x.id].sale.date, 'short') })) : '') + '</span>' +
        '<span class="row-end">' + (x.kept ? '' : esc(fmtMoney(meatTotal(x), x.cur))) + '</span>' + icon('chev', 'row-chev') + '</button>').join('') + '</div>'
        : '<p class="muted pad">' + esc(t('noParts')) + '</p>') + '</section>';
    el.innerHTML = html;
  }
};

const MeatForms = {
  butcher(init) {
    const existing = init.id ? byId('butchers', init.id) : null;
    const base = existing ? Object.assign({}, existing) : { animalId: '', name: '', date: D.today(), liveKg: '', meatKg: '', cost: '', cur: S().cur, note: '', markSlaughtered: true };
    if (base.animalId == null) base.animalId = '';
    openForm({
      title: t(existing ? 'editButcher' : 'addButcher'),
      values: base,
      fields: [
        { key: 'animalId', label: t('whichAnimal'), type: 'select', options: animalOpts(['bull', 'cow', 'calf'], t('otherAnimal'), base.animalId) },
        { key: 'name', label: t('name'), type: 'text', show: v => !v.animalId },
        { key: 'date', label: t('date'), type: 'date', required: true },
        { key: 'liveKg', label: t('liveWeightLong'), type: 'number', unit: 'kg' },
        { key: 'meatKg', label: t('meatWeightLong'), type: 'number', unit: 'kg', required: true, positive: true },
        { key: 'y_info', type: 'info', render: v => { const l = num0(v.liveKg), m = num0(v.meatKg); return l > 0 && m > 0 && m <= l ? '<span class="pill-info">' + icon('info') + esc(t('yield') + ': ' + fmtNum(m / l * 100, 0) + '%') + '</span>' : ''; } },
        { key: 'cost', label: t('butcherCost'), type: 'money' },
        { key: 'cur', label: t('currency'), type: 'cur' },
        !existing && { key: 'markSlaughtered', label: t('markSlaughtered'), type: 'toggle', virtual: true, show: v => !!v.animalId },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      validate(v) {
        if (!v.animalId && !v.name) return t('fillRequired');
        if (v.liveKg && v.meatKg && v.meatKg > v.liveKg) return t('meatMoreThanLive');
        if (existing && v.meatKg > 0) {
          const used = meatUsedKg(Object.assign({}, existing, { liveKg: v.liveKg, meatKg: v.meatKg }));
          if (used > v.meatKg + MEAT_EPS) return t('meatBelowTaken', { kg: fmtNum(used, 1) });
        }
        return null;
      },
      onSave(v) {
        const b = existing || { id: uid() };
        ['animalId', 'name', 'date', 'liveKg', 'meatKg', 'cost', 'cur', 'note'].forEach(k => { b[k] = v[k] == null ? '' : v[k]; });
        if (!existing) {
          Store.state.butchers.push(b);
          const a = animalById(b.animalId);
          if (a && v.markSlaughtered) a.status = 'slaughtered';
          App.go('meat/' + b.id);
        }
      },
      deleteMsg: t('confirmDeleteButcher'),
      onDelete: existing ? () => {
        const st = Store.state;
        const ids = st.meatSales.filter(s => s.butcherId === existing.id).map(s => s.id);
        st.meatSales = st.meatSales.filter(s => s.butcherId !== existing.id);
        st.ledger = st.ledger.filter(e => !ids.includes(e.ref));
        st.butchers = st.butchers.filter(b => b.id !== existing.id);
        if (App.route.arg === existing.id) App.replaceRoute('meat');
      } : null
    });
  },

  sale(init) {
    const existing = init.id ? byId('meatSales', init.id) : null;
    const b = byId('butchers', existing ? existing.butcherId : init.butcherId);
    if (!b) return;
    const canBasis = b.liveKg > 0 && b.meatKg > 0;
    const taken = meatTaken(b.id, existing && existing.id);
    const kgLeft = meatKgLeft(b, existing && existing.id);
    const sidesFree = part => (MEAT_PAIRED.includes(part) ? ['L', 'R'] : ['']).filter(sd => !meatClash(meatPieces(part, sd), taken));
    // only parts that can still be taken (and the one being edited)
    const partFree = p => (existing && existing.part === p) || (sidesFree(p).length > 0 && (kgLeft == null || kgLeft >= MEAT_EPS));
    const parts = MEAT_PARTS.filter(partFree);
    if (!existing && !(b.meatKg > 0)) { toast(t('needMeatWeight')); return; }
    if (!parts.length) { toast(t('allTaken')); return; }

    const firstPart = parts.includes('leg') ? 'leg' : parts[0];
    const base = existing ? Object.assign({}, existing, { personId: existing.kept ? '__kept' : (existing.personId || '') })
      : { part: firstPart, partOther: '', personId: '', date: D.today(), kg: '', basis: 'meat', pricePerKg: '', cur: S().cur, paid: 'none', note: '' };
    if (!base.side) base.side = MEAT_PAIRED.includes(base.part) ? (existing ? meatGuessSide(base.part, taken) : sidesFree(base.part)[0] || 'L') : 'L';
    const isKept = v => v.personId === '__kept';
    const basisOf = v => (MEAT_BY_WEIGHT[v.part] && canBasis ? (v.basis || 'meat') : 'meat');
    // whole or half: the kg follow from the weight it is sold by (a half is half of it, both halves all of it)
    const autoKg = v => {
      const share = v.part === 'half' && v.side === 'both' ? 1 : MEAT_BY_WEIGHT[v.part];
      return round2((basisOf(v) === 'live' ? b.liveKg : b.meatKg) * share);
    };
    const yieldR = canBasis ? b.meatKg / b.liveKg : 1;
    // the most kg that can be written: for a whole animal sold by full weight, counted in full weight
    const maxKg = v => (kgLeft == null ? null : basisOf(v) === 'live' ? kgLeft / yieldR : kgLeft);
    const tooMuch = v => { const m = maxKg(v); return m != null && num0(v.kg) > m + MEAT_EPS; };
    let formEl = null;
    // gray out what cannot be taken: sides that are gone, and the kg box when it is too much
    const paint = v => {
      if (!formEl) return;
      const free = sidesFree(v.part);
      const mine = existing && existing.part === v.part;
      $$('[data-seg="side"]', formEl).forEach(btn => {
        const ok = mine || (btn.dataset.val === 'both' ? free.length === 2 : free.includes(btn.dataset.val));
        btn.disabled = !ok;
        btn.style.opacity = ok ? '' : '.35';
        btn.style.textDecoration = ok ? '' : 'line-through';
      });
      const kgField = $('.field[data-key="kg"]', formEl);
      if (kgField) kgField.classList.toggle('err', tooMuch(v));
    };
    const kgInfo = v => {
      const m = maxKg(v);
      if (m == null) return '';
      if (tooMuch(v)) return '<span class="pill-info" style="color:var(--danger);font-weight:600">' + icon('info') + esc(t('tooMuchKg', { kg: fmtNum(m, 1) })) + '</span>';
      return '<span class="pill-info">' + icon('info') + esc(basisOf(v) === 'live' ? t('maxKgLive', { kg: fmtNum(m, 1), m: fmtNum(kgLeft, 1) }) : t('maxKg', { kg: fmtNum(m, 1) })) + '</span>';
    };
    const freeInfo = v => {
      const bits = [];
      if (MEAT_PAIRED.includes(v.part)) {
        const free = sidesFree(v.part);
        bits.push(t('freeNow', { list: free.length ? free.map(sd => t('side_' + sd)).join(', ') : '—' }));
      }
      if (kgLeft != null) bits.push(t('kgLeftShort', { kg: fmtNum(kgLeft, 1) }));
      return bits.length ? '<span class="pill-info">' + icon('info') + esc(bits.join(' · ')) + '</span>' : '';
    };
    const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
    openForm({
      title: t(existing ? 'editPart' : 'addPart'),
      values: base,
      fields: [
        { key: 'part', label: t('whichPart'), type: 'select', options: MEAT_PARTS.map(p => ({ value: p, label: partFree(p) ? t('part_' + p) : t('partSoldOut', { p: t('part_' + p) }) })) },
        { key: 'partOther', label: t('partNameLabel'), type: 'text', show: v => v.part === 'other' },
        { key: 'side', label: t('whichSide'), type: 'seg', show: v => MEAT_PAIRED.includes(v.part), options: ['L', 'R', 'both'].map(sd => ({ value: sd, label: cap(t('side_' + sd)) })) },
        { key: 'free_info', type: 'info', render: freeInfo },
        canBasis && { key: 'basis', label: t('soldBy'), type: 'seg', show: v => !!MEAT_BY_WEIGHT[v.part], options: [{ value: 'live', label: t('byLive') }, { value: 'meat', label: t('byMeat') }] },
        { key: 'personId', label: t('whoTookIt'), type: 'person', allowCash: true, allowKept: true },
        { key: 'date', label: t('date'), type: 'date', required: true },
        { key: 'kg', label: t('howManyKg'), type: 'number', unit: 'kg', required: true, positive: true },
        { key: 'kg_info', type: 'info', render: kgInfo },
        { key: 'pricePerKg', label: t('pricePerKg'), type: 'money', show: v => !isKept(v) },
        { key: 'cur', label: t('currency'), type: 'cur', show: v => !isKept(v) },
        { key: 'total_info', type: 'info', show: v => !isKept(v), render: v => '<div class="totalbox"><span>' + esc(t('total')) + '</span><b>' + esc(fmtMoney(num0(v.kg) * num0(v.pricePerKg), v.cur)) + '</b></div>' },
        ...(existing ? [] : paidFields()),
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      onMount(form, v) {
        formEl = form;
        $$('select[name="part"] option', form).forEach(o => {
          if (partFree(o.value)) return;
          o.disabled = true;           // taken parts stay in the list, grayed out
          o.style.color = '#9a968a';
        });
        paint(v);
      },
      onChange(v, key, api) {
        if (key === 'part' && MEAT_PAIRED.includes(v.part)) api.set('side', sidesFree(v.part)[0] || 'L');
        setTimeout(() => paint(v), 0);
        if (!MEAT_BY_WEIGHT[v.part] || !(b.meatKg > 0)) return;
        const dec = n => String(n).replace('.', numLocale() === 'de-DE' ? ',' : '.');
        if (key === 'part' && canBasis) api.set('basis', 'live');
        if (key === 'part' || key === 'basis' || key === 'side') api.set('kg', dec(autoKg(v)));
      },
      validate(v) {
        if (!isKept(v) && !(v.pricePerKg > 0)) return t('enterPrice');
        const x = meatClash(meatPieces(v.part, v.side), taken);
        if (x) {
          const [p, sd] = x.piece.split(':');
          return t('partTaken', { p: meatPieceName(p, sd || '', x.sale.partOther), who: meatBuyer(x.sale), date: fmtDate(x.sale.date, 'short') });
        }
        if (!(b.meatKg > 0)) return t('needMeatWeight');
        if (tooMuch(v)) return t('tooMuchKg', { kg: fmtNum(maxKg(v), 1) });
        return null;
      },
      onSave(v) {
        const s = existing || { id: uid(), butcherId: b.id };
        s.kept = isKept(v);
        s.personId = s.kept ? null : (v.personId || null);
        s.part = v.part; s.partOther = v.partOther || ''; s.date = v.date; s.kg = v.kg;
        s.side = MEAT_PAIRED.includes(v.part) ? v.side || 'L' : '';
        s.basis = basisOf(v);
        s.pricePerKg = s.kept ? 0 : (v.pricePerKg || 0); s.cur = v.cur; s.note = v.note || '';
        if (!existing) {
          Store.state.meatSales.push(s);
          if (!s.kept) recordPaidNow(Object.assign({}, v, { personId: s.personId }), meatTotal(s), s.id);
        }
      },
      deleteMsg: t('confirmDeleteSale'),
      onDelete: existing ? () => {
        Store.state.meatSales = Store.state.meatSales.filter(x => x.id !== existing.id);
        Store.state.ledger = Store.state.ledger.filter(e => e.ref !== existing.id);
      } : null
    });
  },

  calc(b) {
    const base = { liveKg: (b && b.liveKg) || '', meatKg: (b && b.meatKg) || '', mode: 'perKg', basis: 'live', amount: '', cur: S().cur };
    openForm({
      title: t('priceCalculator'),
      noSave: true,
      values: base,
      fields: [
        { key: 'liveKg', label: t('liveWeightLong'), type: 'number', unit: 'kg' },
        { key: 'meatKg', label: t('meatWeightLong'), type: 'number', unit: 'kg' },
        { key: 'mode', label: t('whatDoYouKnow'), type: 'seg', options: [{ value: 'perKg', label: t('knowPerKg') }, { value: 'total', label: t('knowTotal') }] },
        { key: 'basis', label: t('priceIsFor'), type: 'seg', show: v => v.mode === 'perKg', options: [{ value: 'live', label: t('byLive') }, { value: 'meat', label: t('byMeat') }] },
        { key: 'amount', label: t('price'), type: 'money' },
        { key: 'cur', label: t('currency'), type: 'cur' },
        {
          key: 'res', type: 'info', render(v) {
            const live = num0(v.liveKg), meat = num0(v.meatKg), amt = num0(v.amount);
            if (!amt || (!live && !meat)) return '<p class="muted">' + esc(t('calcHint')) + '</p>';
            let total;
            if (v.mode === 'total') total = amt;
            else {
              const w = v.basis === 'live' ? live : meat;
              if (!w) return '<p class="muted">' + esc(t('calcHint')) + '</p>';
              total = amt * w;
            }
            const line = (label, val, strong) => '<div class="' + (strong ? 'strong' : '') + '"><span>' + esc(label) + '</span><b>' + esc(val) + '</b></div>';
            return '<div class="calcbox">' +
              line(t('totalPrice'), fmtMoney(total, v.cur), true) +
              (live ? line(t('perLiveKgShort'), fmtMoney(total / live, v.cur) + ' / kg') : '') +
              (meat ? line(t('perMeatKgShort'), fmtMoney(total / meat, v.cur) + ' / kg') : '') +
              (live && meat && meat <= live ? line(t('yield'), fmtNum(meat / live * 100, 0) + '%') : '') + '</div>';
          }
        }
      ]
    });
  }
};

Actions['meat.add'] = () => MeatForms.butcher({});
Actions['meat.edit'] = d => MeatForms.butcher({ id: d.id });
Actions['meat.sale'] = () => MeatForms.sale({ butcherId: App.route.arg });
Actions['meat.sale.edit'] = d => MeatForms.sale({ id: d.id });
Actions['meat.calc'] = d => MeatForms.calc(d.id ? byId('butchers', d.id) : null);
