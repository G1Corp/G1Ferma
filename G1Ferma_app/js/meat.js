'use strict';
/* Meat tab: an animal slaughtered for meat, divided into parts, who took which part, kg and price per kg. */

const MEAT_PARTS = ['whole', 'half', 'frontQuarter', 'hindQuarter', 'leg', 'shoulder', 'ribs', 'neck', 'loin', 'fillet', 'brisket', 'flank', 'minced', 'mixed', 'offal', 'head', 'bones', 'other'];

function partName(s) {
  return s.part === 'other' && s.partOther ? s.partOther : t('part_' + (s.part || 'other'));
}
function meatBuyer(s) {
  if (s.kept) return t('keptForUs');
  const p = personById(s.personId);
  return p ? p.name : t('cashSale');
}

Views.meat = {
  title: arg => (arg && byId('butchers', arg) ? butcherName(byId('butchers', arg)) : t('nav_meat')),
  fab: arg => (arg ? { label: t('addPart'), act: 'meat.sale' } : { label: t('addButcher'), act: 'meat.add' }),
  render(el, arg) {
    if (arg) return this.detail(el, arg);
    const list = Store.state.butchers.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    let html = '<div class="btn-row"><button class="btn grow" data-act="meat.calc">' + icon('calc') + '<span>' + esc(t('priceCalculator')) + '</span></button></div>';
    if (!list.length) { el.innerHTML = html + emptyState('meat', t('noButchers'), t('addButcher'), 'meat.add'); return; }
    html += '<section class="card"><div class="rows">' + list.map(b => {
      const s = butcherStats(b);
      const sub = [fmtDate(b.date, 'short')];
      if (s.meat) sub.push(t('soldOf', { a: fmtNum(s.soldKg + s.keptKg, 1), b: fmtNum(s.meat, 1) }));
      return '<button class="row" data-act="go" data-to="meat/' + b.id + '"><span class="avatar" style="--c:var(--c-bull)">' + icon('meat') + '</span>' +
        '<span class="row-main"><b>' + esc(butcherName(b)) + '</b><small>' + esc(sub.join(' · ')) + '</small></span>' +
        '<span class="row-end">' + esc(fmtMoney(s.income)) + '</span>' + icon('chev', 'row-chev') + '</button>';
    }).join('') + '</div></section>';
    el.innerHTML = html;
  },

  detail(el, id) {
    const b = byId('butchers', id);
    if (!b) { el.innerHTML = emptyState('meat', t('notFound')); return; }
    const s = butcherStats(b);
    let html = '<section class="card hero"><span class="avatar big" style="--c:var(--c-bull)">' + icon('meat') + '</span>' +
      '<div class="hero-main"><h2>' + esc(butcherName(b)) + '</h2><small class="muted">' + esc(fmtDate(b.date, 'long')) + (b.note ? ' · ' + esc(b.note) : '') + '</small></div>' +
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
        '<span><i class="m-left"></i>' + esc(t('remaining')) + ' <b>' + fmtNum(s.remainKg, 1) + ' kg</b></span></div></section>';
    }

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
      '<button class="btn small primary" data-act="meat.sale">' + icon('plus') + '<span>' + esc(t('addPart')) + '</span></button></div>' +
      (sales.length ? '<div class="rows">' + sales.map(x =>
        '<button class="row" data-act="meat.sale.edit" data-id="' + x.id + '"><span class="row-ic" style="--c:' + (x.kept ? 'var(--c-note)' : 'var(--c-bull)') + '">' + icon('meat') + '</span>' +
        '<span class="row-main"><b>' + esc(partName(x)) + '</b><small class="strong">' + esc(meatBuyer(x)) + '</small><small>' + esc(fmtDate(x.date, 'short') + ' · ' + fmtNum(x.kg, 2) + ' kg' +
          (x.kept ? '' : ' × ' + fmtMoney(x.pricePerKg, x.cur, true)) + (x.part === 'whole' ? ' · ' + t(x.basis === 'live' ? 'byLive' : 'byMeat') : '')) + '</small></span>' +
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
        { key: 'meatKg', label: t('meatWeightLong'), type: 'number', unit: 'kg' },
        { key: 'y_info', type: 'info', render: v => { const l = num0(v.liveKg), m = num0(v.meatKg); return l > 0 && m > 0 && m <= l ? '<span class="pill-info">' + icon('info') + esc(t('yield') + ': ' + fmtNum(m / l * 100, 0) + '%') + '</span>' : ''; } },
        { key: 'cost', label: t('butcherCost'), type: 'money' },
        { key: 'cur', label: t('currency'), type: 'cur' },
        !existing && { key: 'markSlaughtered', label: t('markSlaughtered'), type: 'toggle', virtual: true, show: v => !!v.animalId },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      validate(v) {
        if (!v.animalId && !v.name) return t('fillRequired');
        if (v.liveKg && v.meatKg && v.meatKg > v.liveKg) return t('meatMoreThanLive');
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
    const base = existing ? Object.assign({}, existing, { personId: existing.kept ? '__kept' : (existing.personId || '') })
      : { part: 'leg', partOther: '', personId: '', date: D.today(), kg: '', basis: 'meat', pricePerKg: '', cur: S().cur, paid: 'none', note: '' };
    const isKept = v => v.personId === '__kept';
    openForm({
      title: t(existing ? 'editPart' : 'addPart'),
      values: base,
      fields: [
        { key: 'part', label: t('whichPart'), type: 'select', options: MEAT_PARTS.map(p => ({ value: p, label: t('part_' + p) })) },
        { key: 'partOther', label: t('partNameLabel'), type: 'text', show: v => v.part === 'other' },
        canBasis && { key: 'basis', label: t('soldBy'), type: 'seg', show: v => v.part === 'whole', options: [{ value: 'live', label: t('byLive') + ' (' + fmtNum(b.liveKg, 1) + ' kg)' }, { value: 'meat', label: t('byMeat') + ' (' + fmtNum(b.meatKg, 1) + ' kg)' }] },
        { key: 'personId', label: t('whoTookIt'), type: 'person', allowCash: true, allowKept: true },
        { key: 'date', label: t('date'), type: 'date', required: true },
        { key: 'kg', label: t('howManyKg'), type: 'number', unit: 'kg', required: true, positive: true },
        { key: 'pricePerKg', label: t('pricePerKg'), type: 'money', show: v => !isKept(v) },
        { key: 'cur', label: t('currency'), type: 'cur', show: v => !isKept(v) },
        { key: 'total_info', type: 'info', show: v => !isKept(v), render: v => '<div class="totalbox"><span>' + esc(t('total')) + '</span><b>' + esc(fmtMoney(num0(v.kg) * num0(v.pricePerKg), v.cur)) + '</b></div>' },
        ...(existing ? [] : paidFields()),
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      onChange(v, key, api) {
        if (!canBasis) return;
        const dec = n => String(n).replace('.', numLocale() === 'de-DE' ? ',' : '.');
        if (key === 'part' && v.part === 'whole') { api.set('basis', 'live'); api.set('kg', dec(b.liveKg)); }
        if (key === 'basis' && v.part === 'whole') api.set('kg', dec(v.basis === 'live' ? b.liveKg : b.meatKg));
      },
      validate: v => (!isKept(v) && !(v.pricePerKg > 0) ? t('enterPrice') : null),
      onSave(v) {
        const s = existing || { id: uid(), butcherId: b.id };
        s.kept = isKept(v);
        s.personId = s.kept ? null : (v.personId || null);
        s.part = v.part; s.partOther = v.partOther || ''; s.date = v.date; s.kg = v.kg;
        s.basis = v.part === 'whole' && canBasis ? (v.basis || 'meat') : 'meat';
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
