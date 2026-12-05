'use strict';
/* Animals tab: cows, bulls and calves, with a page for each animal. */

// texts for buying an animal (kept here, not in the shared i18n.js)
Object.assign(L, {
  boughtAnimal: ['Bought (not born here)', 'E blerë (jo e lindur këtu)'],
  bought: ['Bought', 'E blerë'],
  buyPriceOpt: ['Price paid (if you know it)', 'Çmimi i blerjes (nëse e di)'],
  buyDate: ['Date bought', 'Data e blerjes'],
  fin_animals: ['Buying animals', 'Blerje kafshësh']
});

const Herd = { filter: 'all' };
const TYPE_COLOR = { cow: 'var(--pri)', bull: 'var(--c-bull)', calf: 'var(--c-note)' };

function ageText(birth) {
  if (!D.valid(birth)) return '';
  const days = D.diff(D.today(), birth);
  if (days < 0) return '';
  if (days < 31) return days + ' ' + tn('day', days);
  const b = D.parse(birth), n = new Date();
  let months = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth() - (n.getDate() < b.getDate() ? 1 : 0);
  if (months < 12) return months + ' ' + tn('monthAge', months);
  const y = Math.floor(months / 12); months = months % 12;
  return y + ' ' + tn('year', y) + (months ? ' ' + months + ' ' + tn('monthAge', months) : '');
}

function animalBadges(a) {
  let html = '';
  const status = a.status || 'active';
  if (status !== 'active') html += '<span class="badge gray">' + esc(t('status_' + status)) + '</span>';
  const preg = pregnancyOf(a.id);
  if (preg && status === 'active') html += '<span class="badge pink">' + esc(t('pregnant')) + '</span>';
  if (openSickness(a.id) && status === 'active') html += '<span class="badge red">' + esc(t('sick')) + '</span>';
  return html;
}

function animalRow(a) {
  const sub = [t('type_' + a.type)];
  if (a.tag) sub.push('№ ' + a.tag);
  const age = ageText(a.birthDate); if (age) sub.push(age);
  return '<button class="row" data-act="go" data-to="animals/' + a.id + '"><span class="avatar" style="--c:' + TYPE_COLOR[a.type] + '">' + icon('cow') + '</span>' +
    '<span class="row-main"><b>' + esc(a.name || '—') + '</b><small>' + esc(sub.join(' · ')) + '</small></span>' +
    '<span class="row-badges">' + animalBadges(a) + '</span>' + icon('chev', 'row-chev') + '</button>';
}

Views.animals = {
  title: arg => (arg && animalById(arg) ? animalById(arg).name || t('nav_animals') : t('nav_animals')),
  fab: arg => (arg ? null : { label: t('addAnimal'), act: 'animal.add' }),
  render(el, arg) {
    if (arg) return this.detail(el, arg);
    const all = Store.state.animals;
    if (!all.length) { el.innerHTML = emptyState('cow', t('noAnimals'), t('addAnimal'), 'animal.add') + flockCard(); return; }
    const count = ty => all.filter(a => a.type === ty && (a.status || 'active') === 'active').length;
    const opts = [{ value: 'all', label: t('all') + ' (' + all.filter(a => (a.status || 'active') === 'active').length + ')' }]
      .concat(['cow', 'bull', 'calf'].map(ty => ({ value: ty, label: t('types_' + ty) + ' (' + count(ty) + ')' })));
    const order = { cow: 0, bull: 1, calf: 2 };
    const list = all.filter(a => Herd.filter === 'all' || a.type === Herd.filter)
      .sort((a, b) => ((a.status || 'active') === 'active' ? 0 : 1) - ((b.status || 'active') === 'active' ? 0 : 1) || order[a.type] - order[b.type] || (a.name || '').localeCompare(b.name || ''));
    el.innerHTML = '<div class="toolbar">' + segHtml('animal.filter', opts, Herd.filter) + '</div>' + (Herd.filter === 'all' ? flockCard() : '') +
      '<section class="card"><div class="rows">' + (list.map(animalRow).join('') || '<p class="muted pad">' + esc(t('nothingHere')) + '</p>') + '</div></section>';
  },

  detail(el, id) {
    const a = animalById(id);
    if (!a) { el.innerHTML = emptyState('cow', t('notFound')); return; }
    const st = Store.state;
    const active = (a.status || 'active') === 'active';
    const facts = [];
    facts.push([t('type'), t('type_' + a.type) + (a.type === 'calf' && a.sex ? ' (' + t(a.sex === 'm' ? 'male' : 'female') + ')' : '')]);
    if (a.tag) facts.push([t('tagNumber'), a.tag]);
    if (a.breed) facts.push([t('breed'), a.breed]);
    if (D.valid(a.birthDate)) { const age = ageText(a.birthDate); facts.push([t('born'), fmtDate(a.birthDate, 'long') + (age ? ' (' + age + ')' : '')]); }
    if (a.motherId && animalById(a.motherId)) facts.push([t('mother'), animalName(a.motherId), 'animals/' + a.motherId]);
    if (a.fatherId && animalById(a.fatherId)) facts.push([t('father'), animalName(a.fatherId), 'animals/' + a.fatherId]);
    if (a.bought) facts.push([t('bought'), [D.valid(a.buyDate) ? fmtDate(a.buyDate, 'long') : '', a.buyPrice > 0 ? fmtMoney(a.buyPrice, a.cur) : ''].filter(Boolean).join(' · ') || t('bought')]);
    if (a.notes) facts.push([t('notes'), a.notes]);

    let html = '<section class="card hero"><span class="avatar big" style="--c:' + TYPE_COLOR[a.type] + '">' + icon('cow') + '</span>' +
      '<div class="hero-main"><h2>' + esc(a.name || '—') + '</h2><div class="row-badges">' + (animalBadges(a) || '<span class="badge soft">' + esc(t('status_active')) + '</span>') + '</div></div>' +
      '<button class="btn small" data-act="animal.edit" data-id="' + a.id + '">' + icon('edit') + '<span>' + esc(t('edit')) + '</span></button></section>';

    const preg = pregnancyOf(a.id);
    if (preg && active) {
      html += '<section class="card notice pink">' + icon('heart') + '<div><b>' + esc(t('pregnant')) + ' — ' + esc(countdownText(preg.due)) + '</b>' +
        '<p>' + esc(t('expectedCalving')) + ': ' + esc(fmtRange(preg.due.start, preg.due.end)) + '</p>' +
        '<button class="btn small" data-act="ev.edit" data-id="' + preg.ev.id + '">' + esc(t('updateBreeding')) + '</button></div></section>';
    }
    const sick = openSickness(a.id);
    if (sick && active) {
      html += '<section class="card notice red">' + icon('thermo') + '<div><b>' + esc(t('sick')) + (sick.what ? ' — ' + esc(sick.what) : '') + '</b>' +
        '<p>' + esc(t('since', { d: fmtDate(sick.date, 'long') })) + '</p>' +
        '<button class="btn small" data-act="ev.recover" data-id="' + sick.id + '">' + icon('check') + '<span>' + esc(t('markRecovered')) + '</span></button></div></section>';
    }

    if (active) {
      const qa = (type, show) => (show ? '<button class="qa" data-act="animal.event" data-type="' + type + '" data-id="' + a.id + '"><span style="--c:' + EV_META[type].color + '">' + icon(EV_META[type].icon) + '</span>' + esc(t('f_' + type)) + '</button>' : '');
      html += '<div class="qa-grid">' + qa('milking', a.type === 'cow') + qa('breeding', a.type === 'cow' || (a.type === 'calf' && a.sex !== 'm')) + qa('sickness', true) + qa('vet', true) + '</div>';
    }

    html += '<section class="card"><h3 class="card-title">' + esc(t('details')) + '</h3><dl class="facts">' +
      facts.map(f => '<div><dt>' + esc(f[0]) + '</dt><dd>' + (f[2] ? '<a href="#/' + f[2] + '" data-act="go" data-to="' + f[2] + '">' + esc(f[1]) + '</a>' : esc(f[1])) + '</dd></div>').join('') + '</dl></section>';

    // numbers
    const today = D.today();
    const milk30 = milkLiters(D.add(today, -29), today, a.id);
    let vetCost = 0;
    st.events.forEach(e => { if (e.type === 'vet' && e.animalId === a.id && e.cost) vetCost += conv(e.cost, e.cur); });
    const kids = st.animals.filter(x => x.motherId === a.id || x.fatherId === a.id);
    const tiles = [];
    if (a.type === 'cow') tiles.push(statTile(t('milk30'), fmtNum(milk30) + ' L'));
    tiles.push(statTile(t('vetCosts'), fmtMoney(vetCost)));
    if (a.type !== 'calf') tiles.push(statTile(t('offspring'), String(kids.length)));
    html += '<div class="stats">' + tiles.join('') + '</div>';

    if (kids.length) html += '<section class="card"><h3 class="card-title">' + esc(t('offspring')) + '</h3><div class="rows">' + kids.map(animalRow).join('') + '</div></section>';

    // history
    const items = [];
    st.events.forEach(ev => {
      if (ev.animalId !== a.id && ev.bullId !== a.id && ev.calfId !== a.id) return;
      if (ev.type === 'breeding') {
        items.push({ kind: 'breeding', ev, sort: ev.date });
        if (ev.status === 'calved' && ev.birthDate) items.push({ kind: 'birth', ev, sort: ev.birthDate });
      } else items.push({ kind: ev.type, ev, sort: ev.date });
    });
    items.sort((x, y) => (x.sort < y.sort ? 1 : x.sort > y.sort ? -1 : 0));
    html += '<section class="card"><h3 class="card-title">' + esc(t('history')) + '</h3>' +
      (items.length ? '<div class="rows">' + items.slice(0, 60).map(it => evRow(it, true)).join('') + '</div>' : '<p class="muted pad">' + esc(t('noHistory')) + '</p>') + '</section>';
    el.innerHTML = html;
  }
};

Actions['animal.filter'] = d => { Herd.filter = d.v; App.refresh(); };
Actions['animal.add'] = () => AnimalForm.open({ type: Herd.filter === 'all' ? 'cow' : Herd.filter });
Actions['animal.edit'] = d => AnimalForm.open({ id: d.id });
Actions['animal.event'] = d => EvForms.open(d.type, { animalId: d.id });

const AnimalForm = {
  open(init, replace) {
    const existing = init.id ? animalById(init.id) : null;
    const base = existing ? Object.assign({}, existing) : { type: init.type || 'cow', name: '', tag: '', birthDate: '', breed: '', sex: 'f', motherId: '', fatherId: '', status: 'active', notes: '' };
    if (!base.status) base.status = 'active';
    if (!base.sex) base.sex = 'f';
    base.bought = !!base.bought;
    if (!base.cur) base.cur = S().cur;
    if (base.bought && !base.buyDate) base.buyDate = D.today();
    const breeds = Array.from(new Set(Store.state.animals.map(a => a.breed).filter(Boolean)));
    const notSelf = a => !existing || a.id !== existing.id;
    openForm({
      title: t(existing ? 'editAnimal' : 'addAnimal'),
      replace,
      values: base,
      fields: [
        { key: 'type', label: t('type'), type: 'seg', options: ['cow', 'bull', 'calf'].map(v => ({ value: v, label: t('type_' + v) })) },
        { key: 'name', label: t('name'), type: 'text', required: true, placeholder: t('animalNamePh') },
        { key: 'tag', label: t('tagNumber'), type: 'text', hint: t('tagHint') },
        { key: 'sex', label: t('sex'), type: 'seg', options: [{ value: 'f', label: t('female') }, { value: 'm', label: t('male') }], show: v => v.type === 'calf' },
        { key: 'birthDate', label: t('birthDate'), type: 'date' },
        { key: 'breed', label: t('breed'), type: 'text', list: breeds, placeholder: t('breedPh') },
        { key: 'motherId', label: t('mother'), type: 'select', options: animalOpts(['cow'], t('notKnown'), base.motherId, notSelf) },
        { key: 'fatherId', label: t('father'), type: 'select', options: animalOpts(['bull'], t('notKnown'), base.fatherId, notSelf) },
        { key: 'bought', label: t('boughtAnimal'), type: 'toggle' },
        { key: 'buyPrice', label: t('buyPriceOpt'), type: 'money', show: v => !!v.bought },
        { key: 'cur', label: t('currency'), type: 'cur', advanced: false, show: v => !!v.bought },
        { key: 'buyDate', label: t('buyDate'), type: 'date', show: v => !!v.bought },
        existing && { key: 'status', label: t('status'), type: 'select', options: ['active', 'sold', 'slaughtered', 'died'].map(v => ({ value: v, label: t('status_' + v) })) },
        { key: 'notes', label: t('notes'), type: 'textarea' }
      ],
      onChange(v, key, api) {
        if (key === 'bought' && v.bought && !v.buyDate) api.set('buyDate', D.today());
      },
      validate: v => (v.bought && D.valid(v.buyDate) && D.valid(v.birthDate) && v.buyDate < v.birthDate ? t('boughtBeforeBorn') : null),
      onSave(v) {
        const a = existing || { id: uid() };
        ['type', 'name', 'tag', 'birthDate', 'breed', 'motherId', 'fatherId', 'notes'].forEach(k => { a[k] = v[k] || ''; });
        a.sex = v.type === 'calf' ? v.sex : (v.type === 'bull' ? 'm' : 'f');
        a.status = v.status || 'active';
        if (v.bought) {
          a.bought = true;
          a.buyPrice = v.buyPrice > 0 ? v.buyPrice : null;   // optional
          a.cur = v.cur || S().cur;
          a.buyDate = v.buyDate || D.today();
        } else ['bought', 'buyPrice', 'cur', 'buyDate'].forEach(k => { delete a[k]; });
        if (!existing) Store.state.animals.push(a);
      },
      deleteMsg: t('confirmDeleteAnimal'),
      onDelete: existing ? () => {
        Store.state.animals = Store.state.animals.filter(a => a.id !== existing.id);
        if (App.route.arg === existing.id) App.replaceRoute('animals');
      } : null
    });
  }
};
