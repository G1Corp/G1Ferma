'use strict';
/* Calendar tab (month + week) and the forms for everything that goes on the calendar. */

const EV_META = {
  milking: { icon: 'drop', color: 'var(--c-milk)' },
  eggs: { icon: 'egg', color: 'var(--c-egg)' },
  dairy: { icon: 'cheese', color: 'var(--c-dairy)' },
  sickness: { icon: 'thermo', color: 'var(--c-sick)' },
  breeding: { icon: 'heart', color: 'var(--c-breed)' },
  due: { icon: 'cow', color: 'var(--c-breed)' },
  birth: { icon: 'cow', color: 'var(--c-birth)' },
  vet: { icon: 'cross', color: 'var(--c-vet)' },
  feed: { icon: 'wheat', color: 'var(--c-feed)' },
  reserve: { icon: 'bottle', color: 'var(--c-res)' },
  note: { icon: 'note', color: 'var(--c-note)' }
};
const CAL_FILTERS = ['milking', 'eggs', 'dairy', 'sickness', 'breeding', 'vet', 'feed', 'reserve', 'note'];
// what opens when an entry is tapped (entries that are not calendar events live in other lists)
const EV_ACT = { feed: 'feed.edit', reserve: 'res.edit', dairy: 'dairy.edit' };
const Cal = { sel: D.today(), filters: false };   // filters: the kind chips are shown

function animalName(id) {
  const a = animalById(id);
  return a ? (a.name || a.tag || '—') : t('deletedAnimal');
}

function animalOpts(types, emptyLabel, includeId, filter) {
  const list = activeAnimals(types).filter(a => !filter || filter(a));
  const inc = animalById(includeId);
  if (inc && !list.includes(inc)) list.push(inc);
  const order = { cow: 0, bull: 1, calf: 2 };
  list.sort((a, b) => (order[a.type] - order[b.type]) || (a.name || '').localeCompare(b.name || ''));
  const opts = list.map(a => ({ value: a.id, label: (a.name || '—') + (a.tag ? ' (' + a.tag + ')' : '') + (types && types.length === 1 ? '' : ' · ' + t('type_' + a.type)) }));
  if (emptyLabel != null) opts.unshift({ value: '', label: emptyLabel });
  return opts;
}

/* Everything that should be drawn between two dates, grouped by day */
function calItems(from, to) {
  const f = S().calFilters;
  const map = {};
  const push = (d, it) => { if (d < from || d > to) return; it.date = d; (map[d] = map[d] || []).push(it); };
  for (const ev of Store.state.events) {
    if (ev.type === 'milking') { if (f.milking) push(ev.date, { kind: 'milking', ev }); }
    else if (ev.type === 'eggs') { if (f.eggs) push(ev.date, { kind: 'eggs', ev }); }
    else if (ev.type === 'sickness') {
      if (!f.sickness) continue;
      // no "recovered" date yet: keep showing it up to today (at most 30 days)
      let end = ev.endDate && ev.endDate >= ev.date ? ev.endDate : ev.date;
      if (!ev.endDate) { const cap = D.add(ev.date, 30), today = D.today(); end = today < ev.date ? ev.date : (today < cap ? today : cap); }
      const stop = end > to ? to : end;
      for (let d = ev.date < from ? from : ev.date; d <= stop; d = D.add(d, 1)) push(d, { kind: 'sickness', ev });
    } else if (ev.type === 'breeding') {
      if (!f.breeding) continue;
      push(ev.date, { kind: 'breeding', ev });
      if (ev.status === 'calved') { if (ev.birthDate) push(ev.birthDate, { kind: 'birth', ev }); }
      else if (ev.status !== 'failed') {
        const du = dueInfo(ev);
        const stop = du.end > to ? to : du.end;
        for (let d = du.start < from ? from : du.start; d <= stop; d = D.add(d, 1)) push(d, { kind: 'due', ev, mid: d === du.mid });
      }
    } else if (ev.type === 'vet') { if (f.vet) push(ev.date, { kind: 'vet', ev }); }
    else if (ev.type === 'note') { if (f.note) push(ev.date, { kind: 'note', ev }); }
  }
  // feed purchases are the same records as in the Feed tab
  if (f.feed) for (const x of Store.state.feed) push(x.date, { kind: 'feed', ev: x });
  if (f.dairy) for (const x of Store.state.dairy) push(x.date, { kind: 'dairy', ev: x });
  if (f.reserve) for (const r of Store.state.reservations) if (r.status !== 'cancelled') push(r.date, { kind: 'reserve', ev: r });
  return map;
}

/* One line in a list of calendar entries */
function evRow(it, showDate) {
  const ev = it.ev, m = EV_META[it.kind];
  const an = ev.animalId ? animalName(ev.animalId) : '';
  let title = '', sub = [], end = '';
  switch (it.kind) {
    case 'milking':
      title = t('milking') + (ev.session ? ' · ' + t(ev.session) : '');
      sub.push(ev.animalId ? an : t('allCows'));
      if (ev.unit === 'bottle') { end = ev.bottles + ' ' + tn('bottle', ev.bottles); sub.push(fmtNum(ev.liters) + ' L'); }
      else end = fmtNum(ev.liters) + ' L';
      break;
    case 'sickness':
      title = t('sickness') + ' — ' + an;
      if (ev.what) sub.push(ev.what);
      sub.push(ev.endDate ? t('recoveredOn', { d: fmtDate(ev.endDate, 'short') }) : t('stillSick'));
      break;
    case 'breeding':
      title = t('breeding') + ' — ' + an;
      sub.push(ev.method === 'ai' ? t('method_ai') : (ev.bullId ? t('withBull', { n: animalName(ev.bullId) }) : t('method_natural')));
      if (ev.status === 'calved') sub.push(t('st_calved'));
      else if (ev.status === 'failed') sub.push(t('st_failed'));
      else sub.push(t('dueShort', { r: fmtRange(dueInfo(ev).start, dueInfo(ev).end) }));
      break;
    case 'due':
      title = t('expectedCalving') + ' — ' + an;
      sub.push(fmtRange(dueInfo(ev).start, dueInfo(ev).end));
      if (it.mid) sub.push(t('mostLikelyDay'));
      break;
    case 'birth':
      title = t('birth') + ' — ' + an;
      if (ev.calfId && animalById(ev.calfId)) sub.push(t('type_calf') + ': ' + animalName(ev.calfId));
      break;
    case 'vet':
      title = t('vet_' + (ev.kind || 'visit')) + ' — ' + (an || t('wholeHerd'));
      if (ev.what) sub.push(ev.what);
      if (ev.meds) sub.push(ev.meds);
      end = ev.cost ? fmtMoney(ev.cost, ev.cur) : '';
      break;
    case 'eggs':
      title = t('eggsCollected');
      end = qtyText(ev.count || 0, 'egg');
      break;
    case 'dairy': {
      const p = productById(ev.productId);
      title = t('dairyMade') + ' — ' + productName(p);
      if (ev.milkUsed) sub.push(t('fromMilk', { l: fmtNum(ev.milkUsed, 2) }));
      end = qtyText(ev.qty || 0, p ? p.unit : 'kg');
      break;
    }
    case 'feed':
      title = t('feedBought') + ' — ' + feedName(ev);
      if (ev.qty) sub.push(fmtNum(ev.qty, 2) + ' ' + tn('unit_' + (ev.unit || 'kg'), ev.qty));
      if (ev.supplier) sub.push(ev.supplier);
      if (ev.paid === false) sub.push(t('notPaidYet'));
      end = fmtMoney(ev.total, ev.cur);
      break;
    case 'reserve':
      title = t('reservation') + ' — ' + personName(ev.personId);
      sub.push(itemInfo(ev.item).name, t(ev.status === 'done' ? 'res_done' : 'res_open'));
      end = qtyText(ev.qty || 0, itemInfo(ev.item).unit);
      break;
    case 'note':
      title = ev.title || t('note');
      if (ev.note) sub.push(ev.note);
      break;
  }
  if (showDate) sub.unshift(fmtDate(it.kind === 'birth' ? ev.birthDate : ev.date, 'short'));
  if (ev.note && it.kind !== 'note') sub.push(ev.note);
  return '<button class="row' + (it.kind === 'reserve' && ev.status === 'done' ? ' done' : '') + '" data-act="' + (EV_ACT[it.kind] || 'ev.edit') + '" data-id="' + ev.id + '">' +
    '<span class="row-ic" style="--c:' + m.color + '">' + icon(m.icon) + '</span>' +
    '<span class="row-main"><b>' + esc(title) + '</b><small>' + esc(sub.join(' · ')) + '</small></span>' +
    (end ? '<span class="row-end">' + esc(end) + '</span>' : '') + icon('chev', 'row-chev') + '</button>';
}

function marksHtml(items) {
  const groups = {};
  (items || []).forEach(it => { if (it.kind !== 'due' || it.mid) (groups[it.kind] = groups[it.kind] || []).push(it); });
  let html = '';
  for (const kind of ['milking', 'eggs', 'dairy', 'sickness', 'breeding', 'due', 'birth', 'vet', 'reserve', 'feed', 'note']) {
    const g = groups[kind];
    if (!g) continue;
    let txt;
    if (kind === 'milking') txt = fmtNum(g.reduce((s, it) => s + (it.ev.liters || 0), 0)) + ' L';
    else if (kind === 'note') txt = g[0].ev.title || t('note');
    else if (kind === 'feed') txt = feedName(g[0].ev);
    else if (kind === 'reserve') txt = personName(g[0].ev.personId);
    else if (kind === 'eggs') txt = fmtNum(g.reduce((s, it) => s + (it.ev.count || 0), 0), 0);
    else if (kind === 'dairy') txt = productName(productById(g[0].ev.productId));
    else txt = (g[0].ev.animalId ? animalName(g[0].ev.animalId) : t('wholeHerd'));
    if (g.length > 1 && kind !== 'milking') txt += ' +' + (g.length - 1);
    html += '<i class="mk" style="--c:' + EV_META[kind].color + '">' + icon(EV_META[kind].icon) + '<em>' + esc(txt) + '</em></i>';
  }
  return html;
}

function dayPanel(date, items) {
  const isToday = date === D.today();
  let html = '<div class="day-head"><div><small>' + (isToday ? esc(t('today')) : '&nbsp;') + '</small><h3>' + esc(fmtDate(date, 'full')) + '</h3></div>' +
    '<button class="btn primary small" data-act="cal.add" data-d="' + date + '">' + icon('plus') + '<span>' + esc(t('add')) + '</span></button></div>';
  if (!items || !items.length) html += '<p class="muted pad">' + esc(t('nothingThisDay')) + '</p>';
  else html += '<div class="rows">' + items.map(it => evRow(it)).join('') + '</div>';
  return html;
}

function countdownText(du) {
  const today = D.today();
  if (today > du.end) return t('overdueBy', { n: D.diff(today, du.end) });
  if (today >= du.start) return t('anyDayNow');
  return t('inDays', { n: D.diff(du.start, today) });
}

function upcomingCard() {
  const list = pendingBreedings();
  if (!list.length) return '';
  return '<section class="card"><h3 class="card-title">' + icon('cow') + esc(t('upcomingBirths')) + '</h3><div class="rows">' +
    list.slice(0, 6).map(p => {
      const now = D.today() >= p.due.start;
      return '<button class="row" data-act="ev.edit" data-id="' + p.ev.id + '"><span class="row-ic" style="--c:var(--c-breed)">' + icon('cow') + '</span>' +
        '<span class="row-main"><b>' + esc(animalName(p.ev.animalId)) + '</b><small>' + esc(fmtRange(p.due.start, p.due.end)) + '</small></span>' +
        '<span class="badge ' + (now ? 'warn' : 'soft') + '">' + esc(countdownText(p.due)) + '</span>' + icon('chev', 'row-chev') + '</button>';
    }).join('') + '</div></section>';
}

Views.calendar = {
  title: () => t('nav_calendar'),
  fab: () => ({ label: t('add'), act: 'cal.add' }),
  render(el) {
    const mode = S().calMode === 'week' ? 'week' : 'month';
    const sel = Cal.sel, today = D.today();
    let label, from, to, isNow;
    if (mode === 'month') {
      label = fmtMonth(sel);
      from = D.weekStart(D.monthStart(sel));
      to = D.add(D.weekStart(D.monthEnd(sel)), 6);
      isNow = sel.slice(0, 7) === today.slice(0, 7);
    } else {
      from = D.weekStart(sel); to = D.add(from, 6);
      label = fmtRange(from, to);
      isNow = D.weekStart(today) === from;
    }
    const map = calItems(from, to);
    const f = S().calFilters;

    let html = '<div class="toolbar">' + periodNav(label, 'cal', isNow) +
      segHtml('cal.mode', [{ value: 'month', label: t('month') }, { value: 'week', label: t('week') }], mode);
    const hidden = CAL_FILTERS.filter(k => !f[k]).length;
    html += '<button class="btn small filter-btn' + (Cal.filters ? ' on' : '') + '" data-act="cal.filters" aria-expanded="' + Cal.filters + '">' + icon('settings') + '<span>' + esc(t('filter')) + (hidden ? ' · ' + esc(t('hiddenN', { n: hidden })) : '') + '</span></button></div>';
    if (Cal.filters) html += '<div class="chips">' + CAL_FILTERS.map(k =>
      '<button class="chip' + (f[k] ? ' on' : '') + '" data-act="cal.filter" data-k="' + k + '" aria-pressed="' + !!f[k] + '" style="--c:' + EV_META[k].color + '"><i></i>' + esc(t('f_' + k)) + '</button>').join('') + '</div>';

    if (mode === 'month') {
      html += '<div class="cal-layout"><section class="card cal-card"><div class="cal-head">' +
        [0, 1, 2, 3, 4, 5, 6].map(i => '<span>' + esc(dayShort(i)) + '</span>').join('') + '</div><div class="cal-grid">';
      const month = sel.slice(0, 7);
      for (let d = from; d <= to; d = D.add(d, 1)) {
        const items = map[d] || [];
        const due = items.some(it => it.kind === 'due');
        html += '<button class="cal-cell' + (d.slice(0, 7) !== month ? ' out' : '') + (d === today ? ' today' : '') + (d === sel ? ' sel' : '') + (due ? ' due' : '') +
          '" data-act="cal.pick" data-d="' + d + '" aria-label="' + esc(fmtDate(d, 'long')) + '"><span class="cal-num">' + Number(d.slice(8)) + '</span><span class="cal-marks">' + marksHtml(items) + '</span></button>';
      }
      html += '</div><div class="cal-legend"><i></i>' + esc(t('dueLegend')) + '</div></section>' +
        '<section class="card day-card">' + dayPanel(sel, map[sel]) + '</section></div>';
    } else {
      html += '<div class="week">';
      for (let d = from; d <= to; d = D.add(d, 1)) {
        const items = map[d] || [];
        html += '<section class="card week-day' + (d === today ? ' today' : '') + '"><div class="week-head"><b>' + esc(dayShort(D.wd(d))) + ' ' + Number(d.slice(8)) + '</b>' +
          (d === today ? '<span class="badge">' + esc(t('today')) + '</span>' : '') +
          '<button class="iconbtn add" data-act="cal.add" data-d="' + d + '" aria-label="' + esc(t('add')) + '">' + icon('plus') + '</button></div>' +
          (items.length ? '<div class="rows">' + items.map(it => {
            // a calving window covers many days: show it in full once, then as a thin strip
            if (it.kind === 'due' && !it.mid && d !== from && d !== dueInfo(it.ev).start) {
              return '<button class="due-strip" data-act="ev.edit" data-id="' + it.ev.id + '">' + icon('cow') + '<span>' + esc(t('expectedCalving') + ' — ' + animalName(it.ev.animalId)) + '</span></button>';
            }
            return evRow(it);
          }).join('') + '</div>' : '<p class="muted pad small">—</p>') + '</section>';
      }
      html += '</div>';
    }
    html += upcomingCard();
    if (!Store.state.animals.length) {
      html += '<section class="card hintcard">' + icon('info') + '<div><b>' + esc(t('startHintTitle')) + '</b><p>' + esc(t('startHint')) + '</p>' +
        '<button class="btn primary" data-act="go" data-to="animals">' + icon('cow') + '<span>' + esc(t('nav_animals')) + '</span></button></div></section>';
    }
    el.innerHTML = html;
  }
};

Actions['cal.prev'] = () => { Cal.sel = S().calMode === 'week' ? D.add(Cal.sel, -7) : D.addMonths(Cal.sel, -1); App.refresh(); };
Actions['cal.next'] = () => { Cal.sel = S().calMode === 'week' ? D.add(Cal.sel, 7) : D.addMonths(Cal.sel, 1); App.refresh(); };
Actions['cal.now'] = () => { Cal.sel = D.today(); App.refresh(); };
Actions['cal.mode'] = d => { S().calMode = d.v; Store.save(); App.refresh(); };
Actions['cal.filters'] = () => { Cal.filters = !Cal.filters; App.refresh(); };
Actions['cal.filter'] = d => { S().calFilters[d.k] = !S().calFilters[d.k]; Store.save(); App.refresh(); };
Actions['cal.pick'] = d => { Cal.sel = d.d; App.refresh(); };
Actions['cal.add'] = d => EvForms.choose({ date: d.d || Cal.sel });
Actions['ev.edit'] = d => {
  const ev = byId('events', d.id);
  if (ev) EvForms.open(ev.type, { id: ev.id });
};
Actions['ev.recover'] = d => {
  const ev = byId('events', d.id);
  if (!ev) return;
  ev.endDate = D.today() >= ev.date ? D.today() : ev.date;
  Store.save(); App.refresh(); toast(t('saved'));
};

/* ---------- Forms for calendar entries ---------- */
const EvForms = {
  choose(init) {
    const mk = (type, sub, run) => ({ icon: EV_META[type].icon, color: EV_META[type].color, label: t('add_' + type), sub: t(sub), run: run || (() => this.open(type, init, true)) });
    // a future day is selected: things that already happened start on today (they can't be in the future)
    const past = init.date && init.date > D.today() ? D.today() : init.date;
    openChooser(t('whatToAdd'), [
      mk('milking', 'add_milking_sub'), mk('eggs', 'add_eggs_sub'),
      mk('dairy', 'add_dairy_sub', () => DairyForm.open({ date: past, replace: true })),
      mk('sickness', 'add_sickness_sub'), mk('breeding', 'add_breeding_sub'),
      mk('vet', 'add_vet_sub'),
      mk('feed', 'add_feed_sub', () => FeedForm.open({ date: past, replace: true })),
      mk('reserve', 'add_reserve_sub', () => ResForm.open({ date: init.date, replace: true })),
      mk('note', 'add_note_sub')
    ], { peek: 2 });
  },

  open(type, init, replace) {
    init = init || {};
    const existing = init.id ? byId('events', init.id) : null;
    const needsAnimal = type === 'sickness' || type === 'breeding';
    if (!existing && needsAnimal && !activeAnimals(type === 'breeding' ? ['cow', 'calf'] : null).length) {
      toast(t('addAnimalFirst'));
      AnimalForm.open({ type: 'cow' }, replace);
      return;
    }
    const day = init.date && (type === 'note' || init.date <= D.today()) ? init.date : D.today();   // only notes may start on a future day
    const base = existing ? Object.assign({}, existing) : { type, date: day, animalId: init.animalId || '', cur: S().cur };
    const cfg = this[type](base, existing);
    cfg.values = base;
    cfg.replace = replace;
    cfg.title = t((existing ? 'edit_' : 'add_') + type);
    cfg.onSave = v => {
      const ev = existing || { id: uid(), type };
      cfg.fields.filter(Boolean).forEach(f => { if (f.type !== 'info' && !f.virtual) ev[f.key] = v[f.key]; });
      if (cfg.finish) cfg.finish(ev, v);
      if (!existing) Store.state.events.push(ev);
      if (D.valid(ev.date) && App.route.tab === 'calendar') Cal.sel = ev.date;
    };
    if (existing) cfg.onDelete = () => { Store.state.events = Store.state.events.filter(e => e.id !== existing.id); };
    openForm(cfg);
  },

  milking(base, existing) {
    if (base.session == null) base.session = new Date().getHours() < 14 ? 'morning' : 'evening';
    // counted in liters or in bottles; a new entry starts with whatever was used last time
    if (!base.unit) base.unit = existing ? 'L' : (S().milkUnit === 'bottle' ? 'bottle' : 'L');
    if (base.bottles == null) base.bottles = '';
    const size = existing && existing.bottleSize > 0 ? existing.bottleSize : (S().bottleSize > 0 ? S().bottleSize : 1.5);
    return {
      fields: [
        { key: 'date', label: t('date'), type: 'date', required: true },
        { key: 'session', label: t('when'), type: 'seg', options: [{ value: 'morning', label: t('morning') }, { value: 'evening', label: t('evening') }] },
        { key: 'unit', label: t('countIn'), type: 'seg', options: [{ value: 'L', label: t('inLiters') }, { value: 'bottle', label: t('inBottles', { s: fmtNum(size, 2) }) }] },
        { key: 'liters', label: t('howManyLiters'), type: 'number', unit: 'L', required: true, positive: true, show: v => v.unit !== 'bottle' },
        { key: 'bottles', label: t('howManyBottlesFilled'), type: 'stepper', min: 1, required: true, positive: true, show: v => v.unit === 'bottle' },
        { key: 'animalId', label: t('fromWhichCow'), type: 'select', options: animalOpts(['cow'], t('allCows'), base.animalId) },
        {
          key: 'liters_info', type: 'info', render: v => {
            if (v.unit === 'bottle') { const b = num0(v.bottles); return b > 0 ? '<span class="pill-info">' + icon('drop') + esc('= ' + fmtNum(round2(b * size), 2) + ' L') + '</span>' : ''; }
            const l = num0(v.liters); return l > 0 ? '<span class="pill-info">' + icon('bottle') + esc(bottlesText(l)) + '</span>' : '';
          }
        },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      onChange(v, key, api) {
        // switching keeps the amount: 12 L <-> 8 bottles
        if (key !== 'unit') return;
        const fmt = n => String(n).replace('.', numLocale() === 'de-DE' ? ',' : '.');
        if (v.unit === 'bottle' && num0(v.liters) > 0) api.set('bottles', fmt(Math.max(1, Math.round(num0(v.liters) / size))));
        if (v.unit !== 'bottle' && num0(v.bottles) > 0) api.set('liters', fmt(round2(num0(v.bottles) * size)));
      },
      finish(ev, v) {
        S().milkUnit = ev.unit;
        if (ev.unit === 'bottle') { ev.bottles = Math.round(v.bottles); ev.bottleSize = size; ev.liters = round2(ev.bottles * size); }
        else { delete ev.bottles; delete ev.bottleSize; }
      }
    };
  },

  sickness(base) {
    return {
      fields: [
        { key: 'animalId', label: t('whichAnimal'), type: 'select', required: true, options: animalOpts(null, t('choose'), base.animalId) },
        { key: 'date', label: t('sickSince'), type: 'date', required: true },
        { key: 'what', label: t('whatIsWrong'), type: 'text', required: true, placeholder: t('whatIsWrongPh') },
        { key: 'endDate', label: t('recoveredDate'), type: 'date', hint: t('recoveredHint') },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      validate: v => (v.endDate && v.endDate < v.date ? t('endBeforeStart') : null)
    };
  },

  breeding(base, existing) {
    if (!base.method) base.method = 'natural';
    if (!base.status) base.status = 'waiting';
    if (base.bullId == null) base.bullId = '';
    if (base.calfSex == null) base.calfSex = 'f';
    if (existing && !existing.calfId && base.addCalf == null) base.addCalf = true;
    const hasCalf = existing && existing.calfId && animalById(existing.calfId);
    return {
      fields: [
        { key: 'animalId', label: t('whichCow'), type: 'select', required: true, options: animalOpts(['cow', 'calf'], t('choose'), base.animalId, a => a.type === 'cow' || a.sex !== 'm') },
        { key: 'date', label: t('breedingDate'), type: 'date', required: true },
        { key: 'method', label: t('how'), type: 'seg', options: [{ value: 'natural', label: t('method_natural') }, { value: 'ai', label: t('method_ai') }] },
        { key: 'bullId', label: t('whichBull'), type: 'select', options: animalOpts(['bull'], t('notKnown'), base.bullId), show: v => v.method === 'natural' },
        {
          key: 'due_info', type: 'info', show: v => v.status === 'waiting', render: v => {
            if (!D.valid(v.date)) return '';
            const du = dueInfo(v);
            return '<div class="duebox">' + icon('calendar') + '<div><small>' + esc(t('expectedCalving')) + '</small><b>' + esc(fmtRange(du.start, du.end)) + '</b>' +
              '<small>' + esc(t('mostLikely', { d: fmtDate(du.mid, 'long') })) + '</small></div></div>';
          }
        },
        existing && { key: 'status', label: t('whatHappened'), type: 'seg', options: [{ value: 'waiting', label: t('st_waiting') }, { value: 'calved', label: t('st_calved') }, { value: 'failed', label: t('st_failed') }] },
        existing && { key: 'birthDate', label: t('birthDate'), type: 'date', show: v => v.status === 'calved' },
        existing && !hasCalf && { key: 'addCalf', label: t('addCalfToHerd'), type: 'toggle', virtual: true, show: v => v.status === 'calved' },
        existing && !hasCalf && { key: 'calfName', label: t('calfName'), type: 'text', virtual: true, show: v => v.status === 'calved' && v.addCalf },
        existing && !hasCalf && { key: 'calfSex', label: t('sex'), type: 'seg', virtual: true, options: [{ value: 'f', label: t('female') }, { value: 'm', label: t('male') }], show: v => v.status === 'calved' && v.addCalf },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      onChange(v, key, api) {
        if (key === 'status' && v.status === 'calved' && !v.birthDate) api.set('birthDate', D.today());
      },
      validate: v => (v.status === 'calved' && v.birthDate && v.birthDate < v.date ? t('endBeforeStart') : null),
      finish(ev, v) {
        if (ev.method !== 'natural') ev.bullId = '';
        if (ev.status !== 'calved') { ev.birthDate = ''; return; }
        if (!ev.birthDate) ev.birthDate = D.today();
        if (v.addCalf && !hasCalf) {
          const calf = { id: uid(), type: 'calf', name: v.calfName || t('calfOf', { n: animalName(ev.animalId) }), tag: '', birthDate: ev.birthDate, breed: (animalById(ev.animalId) || {}).breed || '', sex: v.calfSex || 'f', motherId: ev.animalId, fatherId: ev.bullId || '', status: 'active', notes: '' };
          Store.state.animals.push(calf);
          ev.calfId = calf.id;
        }
      }
    };
  },

  vet(base) {
    if (!base.kind) base.kind = 'visit';
    return {
      fields: [
        { key: 'kind', label: t('whatKind'), type: 'seg', options: [{ value: 'visit', label: t('vet_visit') }, { value: 'med', label: t('vet_med') }, { value: 'vaccine', label: t('vet_vaccine') }] },
        { key: 'animalId', label: t('whichAnimal'), type: 'select', options: animalOpts(null, t('wholeHerd'), base.animalId) },
        { key: 'date', label: t('date'), type: 'date', required: true },
        { key: 'what', label: t('vetWhat'), type: 'text', required: true, placeholder: t('vetWhatPh') },
        { key: 'meds', label: t('vetMeds'), type: 'text', placeholder: t('vetMedsPh') },
        { key: 'cost', label: t('howMuchPaid'), type: 'money' },
        { key: 'cur', label: t('currency'), type: 'cur' },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ]
    };
  },

  eggs(base) {
    if (base.count == null) base.count = '';
    return {
      fields: [
        { key: 'date', label: t('date'), type: 'date', required: true },
        { key: 'count', label: t('howManyEggs'), type: 'stepper', min: 1, required: true, positive: true },
        {
          key: 'hen_info', type: 'info', render: v => {
            const h = Store.state.flock.hens, n = num0(v.count);
            return h > 0 && n > 0 ? '<span class="pill-info">' + icon('hen') + esc(t('perHen', { n: fmtNum(n / h, 2) })) + '</span>' : '';
          }
        },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      finish(ev) { ev.count = Math.round(ev.count || 0); }
    };
  },

  note() {
    return {
      fields: [
        { key: 'date', label: t('date'), type: 'date', required: true, future: true },   // a note can be a reminder
        { key: 'title', label: t('noteTitle'), type: 'text', required: true, placeholder: t('noteTitlePh') },
        { key: 'note', label: t('details'), type: 'textarea' }
      ]
    };
  }
};

function bottlesText(liters) {
  const size = S().bottleSize > 0 ? S().bottleSize : 1.5;
  return '≈ ' + fmtNum(liters / size, 1) + ' ' + tn('bottle', liters / size) + ' (' + fmtNum(size, 2) + ' L)';
}
