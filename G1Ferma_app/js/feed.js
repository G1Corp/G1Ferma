'use strict';
/* Feed tab: what was bought for the cattle (grain, hay, ...) and what it cost. */

const FEED_TYPES = ['hay', 'straw', 'grain', 'corn', 'silage', 'concentrate', 'bran', 'salt', 'chicken', 'other'];
const FEED_UNITS = ['kg', 't', 'bale', 'sack', 'load'];
const Feed = { year: D.today().slice(0, 4) };

function feedName(f) { return f.kind === 'other' && f.kindOther ? f.kindOther : t('feed_' + (f.kind || 'other')); }

Views.feed = {
  title: () => t('nav_feed'),
  fab: () => ({ label: t('addFeed'), act: 'feed.add' }),
  render(el) {
    const st = Store.state, today = D.today();
    if (!st.feed.length) { el.innerHTML = emptyState('wheat', t('noFeed'), t('addFeed'), 'feed.add'); return; }
    const y = Feed.year;
    const sum = (from, to) => st.feed.reduce((s, f) => s + (inRange(f.date, from, to) ? conv(f.total, f.cur) : 0), 0);
    const unpaid = st.feed.filter(f => f.paid === false).reduce((s, f) => s + conv(f.total, f.cur), 0);
    let html = '<div class="stats">' +
      statTile(t('thisMonth'), fmtMoney(sum(D.monthStart(today), D.monthEnd(today)))) +
      statTile(t('thisYear'), fmtMoney(sum(D.yearStart(today), D.yearEnd(today)))) +
      (unpaid > 0 ? statTile(t('notPaidYet'), fmtMoney(unpaid), 'blue') : '') + '</div>';

    html += '<div class="toolbar">' + periodNav(y, 'feed', y === today.slice(0, 4)) + '</div>';
    const list = st.feed.filter(f => f.date.slice(0, 4) === y).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

    // by kind
    const byKind = {};
    list.forEach(f => { const k = feedName(f); byKind[k] = (byKind[k] || 0) + conv(f.total, f.cur); });
    const kinds = Object.keys(byKind).sort((a, b) => byKind[b] - byKind[a]);
    if (kinds.length) {
      const max = byKind[kinds[0]] || 1;
      html += '<section class="card"><h3 class="card-title">' + esc(t('spentByKind', { y })) + '</h3><div class="hbars">' + kinds.map(k =>
        '<div class="hbar"><span>' + esc(k) + '</span><div class="hbar-track"><i style="width:' + (byKind[k] / max * 100) + '%;background:var(--c-feed)"></i></div><b>' + esc(fmtMoney(byKind[k])) + '</b></div>').join('') + '</div></section>';
    }

    let lastMonth = '';
    html += '<section class="card"><h3 class="card-title">' + esc(t('purchases')) + '</h3>';
    if (!list.length) html += '<p class="muted pad">' + esc(t('nothingHere')) + '</p>';
    else {
      html += '<div class="rows">';
      list.forEach(f => {
        const m = f.date.slice(0, 7);
        if (m !== lastMonth) { lastMonth = m; html += '<div class="rows-sep">' + esc(fmtMonth(f.date)) + '</div>'; }
        const sub = [fmtDate(f.date, 'short')];
        if (f.qty) sub.push(fmtNum(f.qty, 2) + ' ' + tn('unit_' + (f.unit || 'kg'), f.qty));
        if (f.supplier) sub.push(f.supplier);
        html += '<button class="row" data-act="feed.edit" data-id="' + f.id + '"><span class="row-ic" style="--c:var(--c-feed)">' + icon('wheat') + '</span>' +
          '<span class="row-main"><b>' + esc(feedName(f)) + '</b><small>' + esc(sub.join(' · ')) + '</small></span>' +
          '<span class="row-end">' + esc(fmtMoney(f.total, f.cur)) + (f.paid === false ? '<span class="badge blue">' + esc(t('notPaidYet')) + '</span>' : '') + '</span>' + icon('chev', 'row-chev') + '</button>';
      });
      html += '</div>';
    }
    html += '</section>';
    el.innerHTML = html;
  }
};

const FeedForm = {
  open(init) {
    const existing = init.id ? byId('feed', init.id) : null;
    const base = existing ? Object.assign({}, existing, { paid: existing.paid !== false }) : { date: init.date || D.today(), kind: 'hay', kindOther: '', qty: '', unit: 'bale', total: '', cur: S().cur, supplier: '', paid: true, note: '' };
    const suppliers = Array.from(new Set(Store.state.feed.map(f => f.supplier).filter(Boolean)));
    // price for one unit: only on the form, linked to the total (amount × price = total); the record keeps qty and total
    const numText = n => String(n).replace('.', numLocale() === 'de-DE' ? ',' : '.');
    base.unitPrice = num0(base.qty) > 0 && num0(base.total) > 0 ? numText(round2(num0(base.total) / num0(base.qty))) : '';
    openForm({
      title: t(existing ? 'editFeed' : 'addFeed'),
      replace: init.replace,
      values: base,
      fields: [
        { key: 'kind', label: t('whatFeed'), type: 'select', options: FEED_TYPES.map(k => ({ value: k, label: t('feed_' + k) })) },
        { key: 'kindOther', label: t('name'), type: 'text', show: v => v.kind === 'other' },
        { key: 'date', label: t('date'), type: 'date', required: true },
        { key: 'qty', label: t('howMuch'), type: 'number' },
        { key: 'unit', label: t('unit'), type: 'seg', options: FEED_UNITS.map(u => ({ value: u, label: tn('unit_' + u, 2) })) },
        { key: 'unitPrice', label: v => t('feedUnitPrice', { u: tn('unit_' + v.unit, 1) }), type: 'money' },
        { key: 'total', label: t('totalPaid'), type: 'money', required: true, positive: true },
        { key: 'cur', label: t('currency'), type: 'cur' },
        { key: 'supplier', label: t('boughtFrom'), type: 'text', list: suppliers },
        { key: 'paid', label: t('alreadyPaid'), type: 'toggle' },
        { key: 'note', label: t('noteOptional'), type: 'textarea' }
      ],
      onChange(v, key, api) {
        const q = num0(v.qty), p = num0(v.unitPrice), tot = num0(v.total);
        // amount or price changed → new total; total changed → new price for one
        if ((key === 'qty' || key === 'unitPrice') && q > 0 && p > 0) api.set('total', numText(round2(q * p)));
        else if (key === 'total' && q > 0 && tot > 0) api.set('unitPrice', numText(round2(tot / q)));
      },
      onSave(v) {
        const f = existing || { id: uid() };
        ['date', 'kind', 'kindOther', 'qty', 'unit', 'total', 'cur', 'supplier', 'note'].forEach(k => { f[k] = v[k] == null ? '' : v[k]; });
        f.paid = !!v.paid;
        if (!existing) { Store.state.feed.push(f); Feed.year = f.date.slice(0, 4); }
        if (App.route.tab === 'calendar') Cal.sel = f.date;
      },
      onDelete: existing ? () => { Store.state.feed = Store.state.feed.filter(f => f.id !== existing.id); } : null
    });
  }
};

Actions['feed.add'] = () => FeedForm.open({});
Actions['feed.edit'] = d => FeedForm.open({ id: d.id });
Actions['feed.prev'] = () => { Feed.year = String(Number(Feed.year) - 1); App.refresh(); };
Actions['feed.next'] = () => { Feed.year = String(Number(Feed.year) + 1); App.refresh(); };
Actions['feed.now'] = () => { Feed.year = D.today().slice(0, 4); App.refresh(); };
