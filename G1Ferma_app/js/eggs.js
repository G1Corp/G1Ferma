'use strict';
/* Eggs tab: how many chickens we have, eggs collected, egg price and stock. Selling happens in Sales. */

const Eggs = { cursor: D.today() };

function flockText() {
  const f = Store.state.flock;
  return f.hens + ' ' + tn('hen', f.hens) + ' · ' + f.roosters + ' ' + tn('rooster', f.roosters);
}
const hasFlock = () => Store.state.flock.hens > 0 || Store.state.flock.roosters > 0;

// the chickens line shown in the Animals tab
function flockCard() {
  return '<section class="card"><button class="row" data-act="flock.edit"><span class="row-ic" style="--c:var(--c-egg)">' + icon('hen') + '</span>' +
    '<span class="row-main"><b>' + esc(t('chickens')) + '</b><small>' + esc(hasFlock() ? flockText() : t('flockEmpty')) + '</small></span>' +
    icon('edit', 'row-chev') + '</button></section>';
}

// one day's collection: the date is the title, the count on the right
function eggRow(ev) {
  return '<button class="row" data-act="ev.edit" data-id="' + ev.id + '"><span class="row-ic" style="--c:var(--c-egg)">' + icon('egg') + '</span>' +
    '<span class="row-main"><b>' + esc(fmtDate(ev.date, 'long')) + '</b>' + (ev.note ? '<small>' + esc(ev.note) + '</small>' : '') + '</span>' +
    '<span class="row-end">' + esc(qtyText(ev.count || 0, 'egg')) + '</span>' + icon('chev', 'row-chev') + '</button>';
}

Views.eggs = {
  title: () => t('nav_eggs'),
  fab: () => ({ label: t('addEggs'), act: 'egg.add' }),
  render(el) {
    const s = S(), st = Store.state, today = D.today();
    const from = D.monthStart(Eggs.cursor), to = D.monthEnd(Eggs.cursor);
    const isNow = today >= from && today <= to;
    const stock = eggStock();

    let html = '<div class="stats three">' +
      statTile(t('chickens'), hasFlock() ? esc(st.flock.hens) + ' <em>' + esc(tn('hen', st.flock.hens)) + '</em> ' + esc(st.flock.roosters) + ' <em>' + esc(tn('rooster', st.flock.roosters)) + '</em>' : '—', hasFlock() ? '' : 'todo', 'flock.edit') +
      statTile(t('eggPrice'), s.eggPrice > 0 ? fmtMoney(s.eggPrice, s.eggPriceCur, true) : esc(t('setPrice')), s.eggPrice > 0 ? '' : 'todo', 'egg.price') +
      statTile(t('eggsWeHave'), fmtNum(stock, 0) + ' <em>' + esc(tn('egg', stock)) + '</em>', '', 'egg.stock') + '</div>';

    html += '<div class="btn-row"><button class="btn primary grow" data-act="egg.add">' + icon('egg') + '<span>' + esc(t('addEggs')) + '</span></button>' +
      '<button class="btn grow" data-act="sale.add" data-item="eggs">' + icon('coin') + '<span>' + esc(t('sellEggs')) + '</span></button></div>';

    // the month in view
    const n = eggsCollected(from, to);
    const days = isNow ? Number(today.slice(8)) : D.diff(to, from) + 1;
    const perDay = days > 0 ? n / days : 0;
    const sold = st.ledger.filter(e => isSale(e) && e.item === 'eggs' && inRange(e.date, from, to));
    const soldN = sold.reduce((a, e) => a + (e.qty || 0), 0);
    html += '<div class="toolbar">' + periodNav(fmtMonth(from), 'eggs', isNow) + '</div>';
    html += '<section class="card"><div class="milk-nums"><div><small>' + esc(t('collected')) + '</small><b>' + fmtNum(n, 0) + '</b></div>' +
      '<div><small>' + esc(t('perDay')) + '</small><b>' + fmtNum(perDay, 1) + '</b></div>' +
      (st.flock.hens > 0 ? '<div><small>' + esc(t('perHenDay')) + '</small><b>' + fmtNum(perDay / st.flock.hens, 2) + '</b></div>' : '') +
      '<div><small>' + esc(t('soldThisMonth')) + '</small><b>' + fmtNum(soldN, 0) + '</b></div></div></section>';

    // chart: eggs per day
    const perD = {};
    st.events.forEach(e => { if (e.type === 'eggs' && inRange(e.date, from, to)) perD[e.date] = (perD[e.date] || 0) + (e.count || 0); });
    const groups = [];
    for (let d = from; d <= to; d = D.add(d, 1)) groups.push({ label: String(Number(d.slice(8))), values: [perD[d] || 0], hl: d === today, tip: fmtDate(d, 'short') + ': ' + qtyText(perD[d] || 0, 'egg') });
    if (n) html += '<section class="card"><h3 class="card-title">' + esc(t('eggsPerDay')) + '</h3>' + barChart({ groups, series: [{ name: t('nav_eggs'), color: 'var(--c-egg)' }] }) + '</section>';

    html += reservationsCard(null, 'eggs');

    const evs = st.events.filter(e => e.type === 'eggs' && inRange(e.date, from, to)).sort((a, b) => (a.date < b.date ? 1 : -1));
    html += '<div class="two-col"><section class="card"><h3 class="card-title">' + icon('egg') + esc(t('collected')) + '</h3>' +
      (evs.length ? '<div class="rows">' + evs.map(eggRow).join('') + '</div>' : '<p class="muted pad">' + esc(t('noEggs')) + '</p>') + '</section>';
    sold.sort((a, b) => (a.date < b.date ? 1 : -1));
    html += '<section class="card"><h3 class="card-title">' + icon('coin') + esc(t('sold')) + '</h3>' +
      (sold.length ? '<div class="rows">' + sold.map(e => saleRow(e, true)).join('') + '</div>' : '<p class="muted pad">' + esc(t('nothingHere')) + '</p>') + '</section></div>';
    el.innerHTML = html;
  }
};

const FlockForm = {
  open() {
    const f = Store.state.flock;
    openForm({
      title: t('chickens'),
      values: { hens: f.hens, roosters: f.roosters, note: f.note || '' },
      fields: [
        { key: 'hens', label: t('howManyHens'), type: 'stepper', min: 0 },
        { key: 'roosters', label: t('howManyRoosters'), type: 'stepper', min: 0 },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      onSave(v) { f.hens = Math.round(v.hens || 0); f.roosters = Math.round(v.roosters || 0); f.note = v.note || ''; }
    });
  }
};

function eggsShift(dir) { Eggs.cursor = D.addMonths(Eggs.cursor, dir); App.refresh(); }
Actions['eggs.prev'] = () => eggsShift(-1);
Actions['eggs.next'] = () => eggsShift(1);
Actions['eggs.now'] = () => { Eggs.cursor = D.today(); App.refresh(); };
Actions['egg.add'] = () => EvForms.open('eggs', { date: D.today() });
Actions['egg.price'] = () => SaleForms.price('eggs');
Actions['egg.stock'] = () => SaleForms.stock('eggs');
Actions['flock.edit'] = () => FlockForm.open();
