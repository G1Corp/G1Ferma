'use strict';
/* Milk tab: how much was milked, shown as bottles. */

const Milk = { mode: 'day', cursor: D.today() };
const MAX_BOTTLES_SHOWN = 36;

function milkRange() {
  const c = Milk.cursor;
  if (Milk.mode === 'week') { const f = D.weekStart(c); return { from: f, to: D.add(f, 6) }; }
  if (Milk.mode === 'month') return { from: D.monthStart(c), to: D.monthEnd(c) };
  return { from: c, to: c };
}

function bottleShelf(liters) {
  const size = S().bottleSize > 0 ? S().bottleSize : 1.5;
  const exact = liters / size;
  const full = Math.floor(exact + 1e-9);
  const part = exact - full;
  const showFull = Math.min(full, MAX_BOTTLES_SHOWN);
  let html = '<div class="shelf" role="img" aria-label="' + esc(fmtNum(exact, 1) + ' ' + tn('bottle', exact)) + '">';
  for (let i = 0; i < showFull; i++) html += bottleSvg(1);
  if (part > 0.02 && full <= MAX_BOTTLES_SHOWN) html += bottleSvg(part);
  if (!full && part <= 0.02) html += bottleSvg(0);
  if (full > MAX_BOTTLES_SHOWN) html += '<span class="shelf-more">+' + fmtNum(full - MAX_BOTTLES_SHOWN, 0) + '</span>';
  return html + '</div>';
}

Views.milk = {
  title: () => t('nav_milk'),
  fab: () => ({ label: t('add_milking'), act: 'milk.add' }),
  render(el) {
    const today = D.today(), r = milkRange(), mode = Milk.mode;
    const size = S().bottleSize > 0 ? S().bottleSize : 1.5;
    const liters = milkLiters(r.from, r.to);
    const bottles = liters / size;
    const label = mode === 'day' ? (r.from === today ? t('today') + ', ' + fmtDate(r.from, 'short') : fmtDate(r.from, 'full'))
      : mode === 'week' ? fmtRange(r.from, r.to) : fmtMonth(r.from);
    const isNow = today >= r.from && today <= r.to;

    // bottles we have now (milked − sold − used for dairy − corrections): not tied to the date switch below
    const inStock = stockBottles(), reserved = reservedOf('milk');
    const stockHtml = '<button type="button" class="card milk-stock" data-act="sale.stock" data-item="milk">' +
      '<span class="ms-ic">' + icon('bottle') + '</span><span class="ms-main"><small>' + esc(t('inStock')) + '</small>' +
      '<b>' + fmtNum(inStock, 0) + ' <em>' + esc(tn('bottle', inStock)) + '</em></b>' +
      '<span class="ms-sub">= ' + fmtNum(round2(Math.max(0, stockLiters())), 1) + ' L' + (reserved > 0 ? ' · ' + esc(t('reservedSummary', { l: fmtNum(reserved, 0) })) : '') + '</span></span>' +
      '<span class="btn small">' + icon('edit') + '<span>' + esc(t('countStock')) + '</span></span></button>';

    let html = stockHtml + '<div class="toolbar">' + periodNav(label, 'milk', isNow) +
      segHtml('milk.mode', [{ value: 'day', label: t('day') }, { value: 'week', label: t('week') }, { value: 'month', label: t('month') }], mode) + '</div>';

    html += '<section class="card milk-hero"><div class="milk-nums"><div><small>' + esc(t('milked')) + '</small><b>' + fmtNum(liters) + ' L</b></div>' +
      '<div><small>' + esc(t('bottlesFilled')) + '</small><b>' + fmtNum(Math.floor(bottles + 1e-9), 0) + '</b></div></div>' +
      bottleShelf(liters) +
      '<div class="milk-foot"><span>' + esc(t('oneBottle')) + ' = <b>' + fmtNum(size, 2) + ' L</b></span>' +
      '<button class="btn small" data-act="milk.size">' + icon('edit') + '<span>' + esc(t('changeSize')) + '</span></button></div></section>';

    // chart
    let cFrom = r.from, cTo = r.to;
    if (mode === 'day') { cTo = r.to; cFrom = D.add(cTo, -13); }
    const groups = [];
    const perDay = {};
    Store.state.events.forEach(e => { if (e.type === 'milking' && e.date >= cFrom && e.date <= cTo) perDay[e.date] = (perDay[e.date] || 0) + (e.liters || 0); });
    for (let d = cFrom; d <= cTo; d = D.add(d, 1)) {
      const v = perDay[d] || 0;
      groups.push({
        label: mode === 'week' ? dayShort(D.wd(d)) : String(Number(d.slice(8))),
        values: [v], hl: d === Milk.cursor && mode === 'day',
        tip: fmtDate(d, 'short') + ': ' + fmtNum(v) + ' L · ' + fmtNum(v / size, 1) + ' ' + tn('bottle', v / size)
      });
    }
    html += '<section class="card"><h3 class="card-title">' + esc(mode === 'day' ? t('last14days') : t('litersPerDay')) + '</h3>' +
      barChart({ groups, series: [{ name: t('nav_milk'), color: 'var(--c-milk)' }] }) + '</section>';

    // per cow
    const perCow = {};
    const evs = Store.state.events.filter(e => e.type === 'milking' && e.date >= r.from && e.date <= r.to);
    evs.forEach(e => { if (e.animalId) perCow[e.animalId] = (perCow[e.animalId] || 0) + (e.liters || 0); });
    const cows = Object.keys(perCow).sort((a, b) => perCow[b] - perCow[a]);
    if (cows.length) {
      const maxC = perCow[cows[0]] || 1;
      html += '<section class="card"><h3 class="card-title">' + esc(t('perCow')) + '</h3><div class="hbars">' + cows.map(id =>
        '<div class="hbar"><span>' + esc(animalName(id)) + '</span><div class="hbar-track"><i style="width:' + (perCow[id] / maxC * 100) + '%"></i></div><b>' + fmtNum(perCow[id]) + ' L</b></div>').join('') + '</div></section>';
    }

    // list
    evs.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.session === 'evening' ? -1 : 1)));
    html += '<section class="card"><h3 class="card-title">' + esc(t('milkings')) + '</h3>' +
      (evs.length ? '<div class="rows">' + evs.slice(0, 80).map(ev => evRow({ kind: 'milking', ev }, mode !== 'day')).join('') + '</div>'
        : '<p class="muted pad">' + esc(t('noMilkings')) + '</p>') + '</section>';
    el.innerHTML = html;
  }
};

function milkShift(dir) {
  const c = Milk.cursor;
  Milk.cursor = Milk.mode === 'day' ? D.add(c, dir) : Milk.mode === 'week' ? D.add(c, 7 * dir) : D.addMonths(c, dir);
  App.refresh();
}
Actions['milk.prev'] = () => milkShift(-1);
Actions['milk.next'] = () => milkShift(1);
Actions['milk.now'] = () => { Milk.cursor = D.today(); App.refresh(); };
Actions['milk.mode'] = d => { Milk.mode = d.v; App.refresh(); };
Actions['milk.add'] = () => EvForms.open('milking', { date: Milk.mode === 'day' ? Milk.cursor : D.today() });
Actions['milk.size'] = () => openForm({
  title: t('bottleSize'),
  values: { bottleSize: S().bottleSize },
  fields: [{ key: 'bottleSize', label: t('bottleSizeLabel'), type: 'stepper', step: 0.5, min: 0.5, unit: 'L', required: true, positive: true, hint: t('bottleSizeHint') }],
  onSave(v) { S().bottleSize = v.bottleSize; }
});
