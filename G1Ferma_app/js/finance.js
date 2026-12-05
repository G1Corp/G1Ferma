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

    html += '<div class="stats three">' +
      statTile(t('income'), money(f.income), 'inc') +
      statTile(t('expenses'), money(f.expense), 'exp') +
      statTile(f.profit >= 0 ? t('profit') : t('loss'), money(Math.abs(f.profit)), f.profit >= 0 ? 'profit' : 'loss') + '</div>';

    const breakdown = (title, rows, total, color) => {
      const max = Math.max(1, ...rows.map(x => x[1]));
      return '<section class="card"><div class="card-head"><h3 class="card-title">' + esc(title) + '</h3><b>' + money(total) + '</b></div><div class="hbars">' +
        rows.map(x => '<div class="hbar"><span>' + esc(x[0]) + '</span><div class="hbar-track"><i style="width:' + (x[1] / max * 100) + '%;background:' + color + '"></i></div><b>' + money(x[1]) + '</b></div>').join('') + '</div></section>';
    };
    html += '<div class="two-col">' +
      breakdown(t('income'), [[t('fin_milk'), f.inc.milk], [t('fin_eggs'), f.inc.eggs], [t('fin_dairy'), f.inc.dairy], [t('fin_meat'), f.inc.meat], [t('fin_otherInc'), f.inc.other]], f.income, 'var(--c-inc)') +
      breakdown(t('expenses'), [[t('fin_feed'), f.exp.feed], [t('fin_vet'), f.exp.vet], [t('fin_butcher'), f.exp.butcher], [t('fin_animals'), f.exp.animals], [t('fin_otherExp'), f.exp.other]], f.expense, 'var(--c-exp)') + '</div>';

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
    html += '<section class="card"><h3 class="card-title">' + esc(t('monthByMonth', { y: year })) + '</h3>' +
      barChart({ groups, series: [{ name: t('income'), color: 'var(--c-inc)' }, { name: t('expenses'), color: 'var(--c-exp)' }] }) + '</section>';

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
