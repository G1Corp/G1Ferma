'use strict';
/* Finances tab: everything from the other tabs added up - income, expenses, profit and debts. */

const Fin = { mode: 'month', cursor: D.today(), cur: null };

function finRange() {
  const c = Fin.cursor;
  if (Fin.mode === 'month') return { from: D.monthStart(c), to: D.monthEnd(c), label: fmtMonth(c) };
  if (Fin.mode === 'year') return { from: D.yearStart(c), to: D.yearEnd(c), label: c.slice(0, 4) };
  return { from: null, to: null, label: t('allTime') };
}

Views.finance = {
  title: () => t('nav_finance'),
  fab: () => ({ label: t('add'), act: 'fin.add' }),
  render(el) {
    const cur = Fin.cur || S().cur;
    const r = finRange(), today = D.today();
    const f = financeTotals(r.from, r.to, cur);
    const money = n => esc(fmtMoney(n, cur));
    const isNow = Fin.mode === 'all' || (today >= r.from && today <= r.to);

    let html = '<div class="toolbar">' +
      segHtml('fin.mode', [{ value: 'month', label: t('month') }, { value: 'year', label: t('year') }, { value: 'all', label: t('allTime') }], Fin.mode) +
      segHtml('fin.cur', [{ value: 'MKD', label: 'den' }, { value: 'EUR', label: '€' }], cur) + '</div>';
    if (Fin.mode !== 'all') html += '<div class="toolbar">' + periodNav(r.label, 'fin', isNow) + '</div>';

    // the four numbers, each with its change against the period before (the same days of it, for the current period)
    const pv = finPrev(r, isNow), p = pv ? financeTotals(pv.from, pv.to, cur) : null;
    const margin = f.income > 0 ? f.profit / f.income * 100 : null, pMargin = p && p.income > 0 ? p.profit / p.income * 100 : null;
    html += '<div class="stats four">' +
      finTile(t('income'), money(f.income), 'inc', p && finDelta(f.income, p.income, true, pv.vs)) +
      finTile(t('expenses'), money(f.expense), 'exp', p && finDelta(f.expense, p.expense, false, pv.vs)) +
      finTile(f.profit >= 0 ? t('profit') : t('loss'), money(Math.abs(f.profit)), f.profit >= 0 ? 'profit' : 'loss', p && finDelta(f.profit, p.profit, true, pv.vs)) +
      finTile(t('fin_margin'), margin == null ? '—' : esc(fmtNum(margin, 0)) + '<em>%</em>', 'margin', p && margin != null && pMargin != null && finDelta(margin, pMargin, true, pv.vs, true)) + '</div>';

    // trend of the last weeks (or months) and where it is heading
    html += finTrend(cur);

    const breakdown = (title, rows, total, color) => {
      const max = Math.max(1, ...rows.map(x => x[1]));
      return '<section class="card"><div class="card-head"><h3 class="card-title">' + esc(title) + '</h3><b>' + money(total) + '</b></div><div class="hbars">' +
        rows.map(x => '<div class="hbar"><span>' + esc(x[0]) + '</span><div class="hbar-track"><i style="width:' + (x[1] / max * 100) + '%;background:' + color + '"></i></div><b>' + money(x[1]) + '</b></div>').join('') + '</div></section>';
    };
    html += '<div class="two-col">' + finProducts(r, cur, f.income) + finCustomers(r, cur, f.income) + '</div>';
    const expRows = [[t('fin_feed'), f.exp.feed], [t('fin_vet'), f.exp.vet], [t('fin_butcher'), f.exp.butcher], [t('fin_animals'), f.exp.animals], [t('fin_otherExp'), f.exp.other]].sort((a, b) => b[1] - a[1]);

    // 12 months of the year in view
    const year = (Fin.mode === 'all' ? today : Fin.cursor).slice(0, 4);
    const groups = [];
    for (let m = 1; m <= 12; m++) {
      const from = year + '-' + pad2(m) + '-01';
      const ft = financeTotals(from, D.monthEnd(from), cur);
      groups.push({
        label: monthShort(m - 1), values: [ft.income, ft.expense], hl: Fin.mode === 'month' && Fin.cursor.slice(0, 7) === from.slice(0, 7),
        tip: fmtMonth(from) + '\n' + t('income') + ': ' + fmtMoney(ft.income, cur) + '\n' + t('expenses') + ': ' + fmtMoney(ft.expense, cur) + '\n' + t(ft.profit >= 0 ? 'profit' : 'loss') + ': ' + fmtMoney(Math.abs(ft.profit), cur)
      });
    }
    html += '<div class="two-col">' + breakdown(t('expenses'), expRows, f.expense, 'var(--c-exp)') +
      '<section class="card"><h3 class="card-title">' + esc(t('monthByMonth', { y: year })) + '</h3>' +
      barChart({ groups, series: [{ name: t('income'), color: 'var(--c-inc)' }, { name: t('expenses'), color: 'var(--c-exp)' }] }) + '</section></div>';

    // debts (always "right now", not for the chosen period)
    const st = Store.state;
    const debtors = [], creditors = [];
    st.people.forEach(p => { const b = personBalance(p.id, cur); if (b > 0) debtors.push([p, b]); else if (b < 0) creditors.push([p, -b]); });
    debtors.sort((a, b) => b[1] - a[1]); creditors.sort((a, b) => b[1] - a[1]);
    const d = debtTotals(cur);
    const pRow = x => '<button class="row" data-act="go" data-to="sales/' + x[0].id + '"><span class="row-main"><b>' + esc(x[0].name) + '</b></span><span class="row-end">' + money(x[1]) + '</span>' + icon('chev', 'row-chev') + '</button>';
    html += '<div class="two-col"><section class="card"><div class="card-head"><h3 class="card-title">' + esc(t('owedToUs')) + '</h3><b class="red-t">' + money(d.owedToUs) + '</b></div>' +
      (debtors.length ? '<div class="rows">' + debtors.map(pRow).join('') + '</div>' : '<p class="muted pad">' + esc(t('nobodyOwes')) + '</p>') + '</section>' +
      '<section class="card"><div class="card-head"><h3 class="card-title">' + esc(t('weOwe')) + '</h3><b class="blue-t">' + money(d.weOwe) + '</b></div>' +
      (creditors.length || d.unpaidFeed > 0 ? '<div class="rows">' + creditors.map(pRow).join('') +
        (d.unpaidFeed > 0 ? '<button class="row" data-act="go" data-to="feed"><span class="row-main"><b>' + esc(t('unpaidFeed')) + '</b></span><span class="row-end">' + money(d.unpaidFeed) + '</span>' + icon('chev', 'row-chev') + '</button>' : '') + '</div>'
        : '<p class="muted pad">' + esc(t('weOweNobody')) + '</p>') + '</section></div>';

    // other income / expenses
    const misc = st.misc.filter(m => inRange(m.date, r.from, r.to)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    html += '<section class="card"><div class="card-head"><h3 class="card-title">' + esc(t('otherMoney')) + '</h3>' +
      '<button class="btn small" data-act="fin.add">' + icon('plus') + '<span>' + esc(t('add')) + '</span></button></div>' +
      (misc.length ? '<div class="rows">' + misc.map(m =>
        '<button class="row" data-act="fin.edit" data-id="' + m.id + '"><span class="row-ic" style="--c:' + (m.kind === 'income' ? 'var(--c-inc)' : 'var(--c-exp)') + '">' + icon('wallet') + '</span>' +
        '<span class="row-main"><b>' + esc(m.title || t(m.kind === 'income' ? 'fin_otherInc' : 'fin_otherExp')) + '</b><small>' + esc(fmtDate(m.date, 'short') + ' · ' + t(m.kind === 'income' ? 'income' : 'expense')) + '</small></span>' +
        '<span class="row-end">' + (m.kind === 'income' ? '+' : '−') + esc(fmtMoney(m.amount, m.cur)) + '</span>' + icon('chev', 'row-chev') + '</button>').join('') + '</div>'
        : '<p class="muted pad">' + esc(t('otherMoneyHint')) + '</p>') + '</section>';

    html += '<p class="muted pad small">' + icon('info') + ' ' + esc(t('finExplain', { r: fmtNum(S().rate, 2) })) + '</p>';
    el.innerHTML = html;
  }
};

function finShift(dir) {
  Fin.cursor = Fin.mode === 'year' ? D.addMonths(Fin.cursor, 12 * dir) : D.addMonths(Fin.cursor, dir);
  App.refresh();
}
Actions['fin.prev'] = () => finShift(-1);
Actions['fin.next'] = () => finShift(1);
Actions['fin.now'] = () => { Fin.cursor = D.today(); App.refresh(); };
Actions['fin.mode'] = d => { Fin.mode = d.v; App.refresh(); };
Actions['fin.cur'] = d => { Fin.cur = d.v; App.refresh(); };
Actions['fin.add'] = () => MiscForm.open({});
Actions['fin.edit'] = d => MiscForm.open({ id: d.id });

const MiscForm = {
  open(init) {
    const existing = init.id ? byId('misc', init.id) : null;
    openForm({
      title: t(existing ? 'editOther' : 'addOther'),
      values: existing ? Object.assign({}, existing) : { kind: 'expense', title: '', amount: '', cur: S().cur, date: D.today(), note: '' },
      fields: [
        { key: 'kind', label: t('whatKind'), type: 'seg', options: [{ value: 'expense', label: t('expense') }, { value: 'income', label: t('income') }] },
        { key: 'title', label: t('whatFor'), type: 'text', required: true, placeholder: t('whatForPh') },
        { key: 'amount', label: t('amount'), type: 'money', required: true, positive: true },
        { key: 'cur', label: t('currency'), type: 'cur' },
        { key: 'date', label: t('date'), type: 'date', required: true },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      onSave(v) {
        const m = existing || { id: uid() };
        ['kind', 'title', 'amount', 'cur', 'date', 'note'].forEach(k => { m[k] = v[k]; });
        if (!existing) Store.state.misc.push(m);
      },
      onDelete: existing ? () => { Store.state.misc = Store.state.misc.filter(m => m.id !== existing.id); } : null
    });
  }
};

/* ---------- the business view: change vs before, trend + forecast, what sells, who buys ---------- */
Object.assign(L, {
  fin_margin: ['Margin', 'Marzha'],
  fin_vs: ['vs {p}', 'ndaj {p}'],
  fin_pts: ['{n} pts', '{n} pikë'],
  fin_trend: ['Trend and forecast', 'Trendi dhe parashikimi'],
  fin_trendW: ['Each point is a week (7 days). The dashed part is where the last weeks point to.', 'Çdo pikë është një javë (7 ditë). Pjesa me vija tregon ku po shkojnë javët e fundit.'],
  fin_trendM: ['Each point is a month. The dashed part is where the last months point to.', 'Çdo pikë është një muaj. Pjesa me vija tregon ku po shkojnë muajt e fundit.'],
  fin_expectW: ['Next 4 weeks, expected', '4 javët e ardhshme, pritet'],
  fin_expectM: ['Next 3 months, expected', '3 muajt e ardhshëm, pritet'],
  fin_forecast: ['Forecast', 'Parashikim'],
  fin_expected: ['expected', 'pritet'],
  fin_soFar: ['so far', 'deri tani'],
  fin_weekTo: ['Week to {d}', 'Java deri më {d}'],
  fin_trendEmpty: ['The trend shows once there are a few weeks of sales and costs.', 'Trendi shfaqet kur ka disa javë shitje dhe shpenzime.'],
  fin_topProducts: ['What sells most', 'Çfarë shitet më shumë'],
  fin_topCustomers: ['Biggest customers', 'Blerësit më të mëdhenj'],
  fin_shareOf: ['% = share of income', '% = pjesa e të ardhurave'],
  fin_walkIn: ['Sold without a name', 'Shitur pa emër'],
  fin_noSales: ['No sales in this period.', 'Asnjë shitje në këtë periudhë.'],
  fin_otherProducts: ['Other', 'Të tjera']
});

// the period to compare with: the one before; for the current month / year only the same number of days of it
function finPrev(r, isNow) {
  if (Fin.mode === 'all') return null;
  const months = Fin.mode === 'year' ? 12 : 1, from = D.addMonths(r.from, -months), end = D.add(D.addMonths(r.to, -months), 0);
  if (!isNow) return { from, to: Fin.mode === 'year' ? D.yearEnd(from) : D.monthEnd(from), vs: t('fin_vs', { p: Fin.mode === 'year' ? from.slice(0, 4) : fmtMonth(from) }) };
  let to = D.add(from, D.diff(D.today(), r.from)); if (to > end) to = end;
  // the same days of the period before: "vs 1–6 Nov"
  const span = Fin.mode === 'month' ? D.parse(from).getDate() + '–' + fmtDate(to) : fmtDate(from) + ' – ' + fmtDate(to);
  return { from, to, vs: t('fin_vs', { p: span }) };
}
function finTile(label, value, cls, delta) {
  return '<div class="stat ' + cls + '"><small>' + esc(label) + '</small><b>' + value + '</b>' + (delta || '') + '</div>';
}
// ▲ 12% vs …: green when the change is good (more income, less cost), red when not; arrow + words, never colour alone
function finDelta(now, before, upIsGood, vs, points) {
  if (!points && !(Math.abs(before) > 0)) return '';
  const d = points ? now - before : (now - before) / Math.abs(before) * 100;
  if (!isFinite(d)) return '';
  const flat = Math.abs(d) < 0.5, good = flat ? null : (d > 0) === upIsGood;
  const txt = points ? t('fin_pts', { n: fmtNum(Math.abs(d), 0) }) : fmtNum(Math.abs(d), 0) + '%';
  return '<span class="fin-delta ' + (flat ? 'flat' : good ? 'good' : 'bad') + '"><span aria-hidden="true">' + (flat ? '=' : d > 0 ? '▲' : '▼') + '</span> ' +
    esc(flat ? '0%' : txt) + ' <em>' + esc(vs) + '</em></span>';
}

// the first day anything with money was written (weeks for a young farm, months once there is enough history)
function finFirstDay() {
  const st = Store.state; let first = null;
  const see = d => { if (d && (!first || d < first)) first = d; };
  st.ledger.forEach(e => isSale(e) && see(e.date)); st.feed.forEach(e => see(e.date)); st.misc.forEach(e => see(e.date)); st.meatSales.forEach(e => see(e.date));
  return first;
}
// a straight line through the last points (least squares), never below zero
function finFit(ys) {
  const n = ys.length, mx = (n - 1) / 2, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0; ys.forEach((y, x) => { sxy += (x - mx) * (y - my); sxx += (x - mx) * (x - mx); });
  const b = sxx ? sxy / sxx : 0, a = my - b * mx;
  return x => Math.max(0, a + b * x);
}

function finTrend(cur) {
  const today = D.today(), first = finFirstDay();
  if (!first || D.diff(today, first) < 21) return '<section class="card"><h3 class="card-title">' + esc(t('fin_trend')) + '</h3><p class="muted pad">' + esc(t('fin_trendEmpty')) + '</p></section>';
  const monthly = D.diff(today, first) >= 180, money = n => fmtMoney(n, cur);
  const pts = [];
  if (!monthly) {          // up to 12 weeks of 7 days, the last one ending today (only whole weeks since the first record)
    for (let i = Math.min(11, Math.floor((D.diff(today, first) + 1) / 7) - 1); i >= 0; i--) {
      const to = D.add(today, -7 * i), from = D.add(to, -6), f = financeTotals(from, to, cur);
      pts.push({ label: fmtDate(to), title: t('fin_weekTo', { d: fmtDate(to) }), inc: f.income, exp: f.expense });
    }
  } else {                 // the 12 whole months before this one
    for (let i = 12; i >= 1; i--) {
      const from = D.addMonths(D.monthStart(today), -i);
      if (D.monthEnd(from) < first) continue;
      const f = financeTotals(from, D.monthEnd(from), cur);
      pts.push({ label: monthShort(D.parse(from).getMonth()), title: fmtMonth(from), inc: f.income, exp: f.expense });
    }
  }
  // forecast: the line through the last 8 points, carried on
  const ahead = monthly ? 3 : 4, base = pts.slice(-8), fi = finFit(base.map(p => p.inc)), fe = finFit(base.map(p => p.exp));
  const fc = [];
  for (let k = 1; k <= ahead; k++) {
    const x = base.length - 1 + k;
    if (!monthly) { const to = D.add(today, 7 * k); fc.push({ label: fmtDate(to), title: t('fin_weekTo', { d: fmtDate(to) }), inc: fi(x), exp: fe(x), fc: true }); }
    else {
      const from = D.addMonths(D.monthStart(today), k - 1), soFar = k === 1 ? financeTotals(from, today, cur) : null;
      fc.push({ label: monthShort(D.parse(from).getMonth()), title: fmtMonth(from), inc: fi(x), exp: fe(x), fc: true, soFar });
    }
  }
  const all = pts.concat(fc), N = all.length, sc = niceScale(Math.max(...all.map(p => Math.max(p.inc, p.exp))));
  const X = i => (i + 0.5) / N * 100, Y = v => 100 - v / sc.top * 100;
  const line = (key, from, to) => all.slice(from, to).map((p, j) => X(from + j).toFixed(2) + ',' + Y(p[key]).toFixed(2)).join(' ');
  const series = [{ key: 'inc', name: t('income'), color: 'var(--c-inc)' }, { key: 'exp', name: t('expenses'), color: 'var(--c-exp)' }];
  const nA = pts.length;
  let svg = '<svg class="lc-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">';
  series.forEach(s => {
    svg += '<polyline class="lc-line" points="' + line(s.key, 0, nA) + '" style="stroke:' + s.color + '"/>' +
      '<polyline class="lc-line fc" points="' + line(s.key, nA - 1, N) + '" style="stroke:' + s.color + '"/>';
  });
  svg += '</svg>';
  // direct labels at the right end, pushed apart when they would touch
  const endY = series.map(s => Y(all[N - 1][s.key])), gap = 11;
  if (Math.abs(endY[0] - endY[1]) < gap) { const mid = (endY[0] + endY[1]) / 2, up = endY[0] <= endY[1] ? 0 : 1; endY[up] = mid - gap / 2; endY[1 - up] = mid + gap / 2; }
  const ends = series.map((s, i) => '<span class="lc-end" style="top:' + Math.min(96, Math.max(4, endY[i])) + '%"><i style="background:' + s.color + '"></i>' + esc(s.name) + '</span>').join('');
  const cols = all.map((p, i) => {
    const tip = p.title + (p.fc ? ' · ' + t('fin_expected') : '') + '\n' + t('income') + ': ' + money(p.inc) + '\n' + t('expenses') + ': ' + money(p.exp) + '\n' +
      t(p.inc - p.exp >= 0 ? 'profit' : 'loss') + ': ' + money(Math.abs(p.inc - p.exp)) + (p.soFar ? '\n' + t('fin_soFar') + ': ' + money(p.soFar.income) + ' / ' + money(p.soFar.expense) : '');
    return '<div class="lc-col' + (p.fc ? ' fc' : '') + (i === nA - 1 ? ' last' : '') + '" tabindex="0" data-tip="' + esc(tip) + '">' +
      series.map(s => '<i class="lc-dot" style="bottom:' + (100 - Y(p[s.key])) + '%;background:' + s.color + '"></i>').join('') + '</div>';
  }).join('');
  const ticks = []; for (let v = 0; v <= sc.top + 1e-9; v += sc.step) ticks.push(v);
  const every = N > 12 ? 2 : 1, phoneEvery = Math.max(every, Math.ceil(N / 5));
  const sumI = fc.reduce((a, p) => a + p.inc, 0), sumE = fc.reduce((a, p) => a + p.exp, 0), sumP = sumI - sumE;
  return '<section class="card fin-trend"><div class="card-head"><h3 class="card-title">' + icon('chart') + esc(t('fin_trend')) + '</h3></div>' +
    '<div class="fin-expect"><small>' + esc(t(monthly ? 'fin_expectM' : 'fin_expectW')) + '</small><div>' +
      '<span><em>' + esc(t('income')) + '</em><b>' + esc(money(sumI)) + '</b></span>' +
      '<span><em>' + esc(t('expenses')) + '</em><b>' + esc(money(sumE)) + '</b></span>' +
      '<span class="' + (sumP >= 0 ? 'good-t' : 'red-t') + '"><em>' + esc(t(sumP >= 0 ? 'profit' : 'loss')) + '</em><b>' + esc(money(Math.abs(sumP))) + '</b></span></div></div>' +
    '<div class="chart-legend">' + series.map(s => '<span><i style="background:' + s.color + '"></i>' + esc(s.name) + '</span>').join('') +
      '<span><i class="lc-key-fc"></i>' + esc(t('fin_forecast')) + '</span></div>' +
    '<div class="lc"><div class="chart-plot lc-plot"><div class="chart-grid">' +
      ticks.map(v => '<div class="chart-tick" style="bottom:' + (v / sc.top * 100) + '%"><span>' + compactNum(v) + '</span></div>').join('') + '</div>' +
      '<div class="lc-fc" style="left:' + (nA / N * 100) + '%"><span>' + esc(t('fin_forecast')) + '</span></div>' +
      svg + '<div class="lc-cols">' + cols + '</div><div class="lc-ends">' + ends + '</div></div>' +
    '<div class="chart-x lc-x">' + all.map((p, i) => { const back = N - 1 - i, cls = [p.fc ? 'fc' : '', back % phoneEvery ? 'sm-hide' : ''].join(' ').trim();
      return '<span' + (cls ? ' class="' + cls + '"' : '') + '>' + (back % every === 0 ? esc(p.label) : '') + '</span>'; }).join('') + '</div></div>' +
    '<p class="muted small fin-note">' + esc(t(monthly ? 'fin_trendM' : 'fin_trendW')) + '</p></section>';
}

// colours of the products, by product (never by rank), in a fixed order: milk, eggs, the farm's products, meat
const FIN_SLOTS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
function finProducts(r, cur, total) {
  const st = Store.state, sums = {};
  const add = (k, v) => { if (v) sums[k] = (sums[k] || 0) + v; };
  st.ledger.forEach(e => { if (isSale(e) && inRange(e.date, r.from, r.to)) add(e.item, conv(saleTotal(e), e.cur, cur)); });
  st.meatSales.forEach(m => { if (inRange(m.date, r.from, r.to)) add('meat', conv(meatTotal(m), m.cur, cur)); });
  st.misc.forEach(m => { if (m.kind === 'income' && inRange(m.date, r.from, r.to)) add('other', conv(m.amount, m.cur, cur)); });
  const order = ['milk', 'eggs', ...st.products.map(p => p.id), 'meat'];
  const name = k => k === 'meat' ? t('fin_meat') : k === 'other' ? t('fin_otherInc') : k === '_rest' ? t('fin_otherProducts') : (itemInfo(k) || {}).name || k;
  let parts = order.map((k, i) => ({ k, v: sums[k] || 0, color: FIN_SLOTS[i] })).filter(x => x.v > 0 && x.color);
  const known = new Set(parts.map(x => x.k));
  const rest = Object.entries(sums).filter(([k]) => !known.has(k)).reduce((a, [, v]) => a + v, 0);
  if (rest > 0) parts.push({ k: rest === (sums.other || 0) && Object.keys(sums).filter(k => !known.has(k)).length === 1 ? 'other' : '_rest', v: rest, color: '#9aa19c' });
  const head = '<section class="card"><div class="card-head"><h3 class="card-title">' + esc(t('fin_topProducts')) + '</h3><b>' + esc(fmtMoney(total, cur)) + '</b></div>';
  if (!parts.length) return head + '<p class="muted pad">' + esc(t('fin_noSales')) + '</p></section>';
  const sum = parts.reduce((a, x) => a + x.v, 0), pct = v => Math.round(v / sum * 100);
  // one bar split into the products (in their fixed order), then the list from the biggest down
  const bar = '<div class="seg-bar" role="img" aria-label="' + esc(parts.map(x => name(x.k) + ' ' + pct(x.v) + '%').join(', ')) + '">' + parts.map(x =>
    '<i style="flex:' + x.v + ';background:' + x.color + '" data-tip="' + esc(name(x.k) + '\n' + fmtMoney(x.v, cur) + ' · ' + pct(x.v) + '%') + '" tabindex="0">' + (x.v / sum >= 0.09 ? '<span>' + pct(x.v) + '%</span>' : '') + '</i>').join('') + '</div>';
  const list = parts.slice().sort((a, b) => b.v - a.v).map(x =>
    '<div class="mix-row"><i style="background:' + x.color + '"></i><span>' + esc(name(x.k)) + '</span><em>' + pct(x.v) + '%</em><b>' + esc(fmtMoney(x.v, cur)) + '</b></div>').join('');
  return head + bar + '<div class="mix-list">' + list + '</div></section>';
}

function finCustomers(r, cur, total) {
  const st = Store.state, by = {}; let walk = 0;
  const add = (pid, v) => { if (!v) return; if (pid) by[pid] = (by[pid] || 0) + v; else walk += v; };
  st.ledger.forEach(e => { if (isSale(e) && inRange(e.date, r.from, r.to)) add(e.personId, conv(saleTotal(e), e.cur, cur)); });
  st.meatSales.forEach(m => { if (inRange(m.date, r.from, r.to)) add(m.personId, conv(meatTotal(m), m.cur, cur)); });
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const head = '<section class="card"><div class="card-head"><h3 class="card-title">' + esc(t('fin_topCustomers')) + '</h3></div>';
  if (!top.length && !walk) return head + '<p class="muted pad">' + esc(t('fin_noSales')) + '</p></section>';
  const max = Math.max(1, ...top.map(x => x[1]), walk), share = v => (total > 0 ? Math.round(v / total * 100) + '%' : '');
  const row = (label, v, act, muted) => '<' + (act ? 'button data-act="go" data-to="' + act + '"' : 'div') + ' class="hbar cust' + (muted ? ' muted-bar' : '') + '"><span>' + esc(label) + ' <em>' + esc(share(v)) + '</em></span>' +
    '<div class="hbar-track"><i style="width:' + (v / max * 100) + '%;background:' + (muted ? '#b9beb9' : 'var(--c-inc)') + '"></i></div><b>' + esc(fmtMoney(v, cur)) + '</b></' + (act ? 'button' : 'div') + '>';
  return head + '<div class="hbars">' + top.map(([pid, v]) => row(personName(pid), v, 'sales/' + pid)).join('') + (walk ? row(t('fin_walkIn'), walk, null, true) : '') + '</div><p class="muted small fin-note">' + esc(t('fin_shareOf')) + '</p></section>';
}
