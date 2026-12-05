'use strict';
/* Today: the home screen. Big buttons for the daily jobs, today's three numbers,
   and only the things that need the farmer's attention. Everything else is one tap away in the tabs.
   Owner: Person 1. */

function todayMoney(date) {
  const cur = S().cur;
  const st = Store.state;
  return st.ledger.reduce((s, e) => s + (isSale(e) && e.date === date ? conv(saleTotal(e), e.cur, cur) : 0), 0) +
    st.meatSales.reduce((s, m) => s + (!m.kept && m.date === date ? conv(meatTotal(m), m.cur, cur) : 0), 0);
}

function hasChickens() {
  const f = Store.state.flock;
  return (f.hens || 0) + (f.roosters || 0) > 0 || Store.state.events.some(e => e.type === 'eggs');
}

/* Things that need doing now: reservations due, calvings due, sick animals, an old backup. */
function attentionItems() {
  const today = D.today(), tomorrow = D.add(today, 1), out = [];
  for (const r of openReservations()) {
    if (r.date > tomorrow) break;
    const info = itemInfo(r.item);
    out.push({
      act: 'res.give', id: r.id, icon: info.icon, color: info.color,
      title: personName(r.personId) + ' · ' + qtyText(r.qty || 0, info.unit) + (info.kind === 'dairy' ? ' ' + info.name : ''),
      sub: r.date < today ? t('overdueBy', { n: D.diff(today, r.date) }) : r.date === today ? t('today') : t('tomorrow'),
      btn: t('giveShort'), warn: r.date < today
    });
  }
  for (const p of pendingBreedings()) {
    if (today < p.due.start) continue;
    out.push({ act: 'ev.edit', id: p.ev.id, icon: 'cow', color: 'var(--c-breed)', title: t('calvingSoon', { name: animalName(p.ev.animalId) }), sub: countdownText(p.due), warn: today > p.due.end });
  }
  for (const a of activeAnimals()) {
    const s = openSickness(a.id);
    if (s) out.push({ act: 'go', to: 'animals/' + a.id, icon: 'thermo', color: 'var(--c-sick)', title: t('isSick', { name: a.name }), sub: s.what || fmtDate(s.date, 'short') });
  }
  if (backupIsDue()) out.push({ act: 'go', to: 'settings', icon: 'download', color: 'var(--c-exp)', title: t('backupDue'), sub: t('backupDueSub') });
  return out;
}

function bigAction(act, ic, color, label, sub, extra) {
  return '<button class="big-act" data-act="' + act + '"' + (extra || '') + ' style="--c:' + color + '"><span class="big-act-ic">' + icon(ic) + '</span>' +
    '<b>' + esc(label) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</button>';
}

Views.today = {
  title: () => t('nav_today'),
  render(el) {
    const today = D.today();
    const liters = milkLiters(today, today);
    const eggs = eggsCollected(today, today);
    const money = todayMoney(today);
    const chickens = hasChickens();

    let html = '<p class="today-date">' + esc(fmtDate(today, 'full')) + '</p>';

    // talk: the easiest way to log anything
    html += '<button class="talk-cta" data-act="go" data-to="chat"><span class="talk-cta-ic">' + icon('mic') + '</span>' +
      '<span><b>' + esc(t('talkCta')) + '</b><small>' + esc(t('talkCtaSub')) + '</small></span>' + icon('chev') + '</button>';

    // the daily jobs
    html += '<div class="big-acts">' +
      bigAction('milk.add', 'bottle', 'var(--c-milk)', t('addMilk'), liters ? t('todaySoFar', { v: fmtNum(liters) + ' L' }) : '') +
      (chickens ? bigAction('egg.add', 'egg', 'var(--c-egg)', t('addEggs'), eggs ? t('todaySoFar', { v: fmtNum(eggs, 0) }) : '') : '') +
      bigAction('sale.add', 'coin', 'var(--good)', t('addSale'), money ? t('todaySoFar', { v: fmtMoney(money) }) : '') +
      bigAction('pay.add', 'wallet', 'var(--c-inc)', t('addPayment'), '') +
      (chickens ? '' : bigAction('cal.add', 'plus', 'var(--ink2)', t('addOther'), '')) +
      '</div>';
    if (chickens) html += '<button class="link-btn" data-act="cal.add">' + icon('plus') + '<span>' + esc(t('addOtherLong')) + '</span></button>';

    // needs attention
    const att = attentionItems();
    html += '<section class="card"><h3 class="card-title">' + esc(t('needsAttention')) + '</h3>';
    if (!att.length) html += '<p class="all-good">' + icon('check') + '<span>' + esc(t('allGood')) + '</span></p>';
    else {
      html += '<div class="rows">' + att.slice(0, 6).map(a =>
        '<button class="row" data-act="' + a.act + '"' + (a.id ? ' data-id="' + a.id + '"' : '') + (a.to ? ' data-to="' + a.to + '"' : '') + '>' +
        '<span class="row-ic" style="--c:' + a.color + '">' + icon(a.icon) + '</span>' +
        '<span class="row-main"><b>' + esc(a.title) + '</b><small' + (a.warn ? ' class="red-t"' : '') + '>' + esc(a.sub || '') + '</small></span>' +
        (a.btn ? '<span class="badge soft">' + esc(a.btn) + '</span>' : icon('chev', 'row-chev')) + '</button>').join('') + '</div>';
      if (att.length > 6) html += '<p class="muted small pad">+' + (att.length - 6) + '</p>';
    }
    html += '</section>';

    // what was written down today (tap to fix)
    // only entries made for today (not a sickness or calving range that started earlier: those are above)
    const items = (calItems(today, today)[today] || []).filter(it => it.ev.date === today && it.kind !== 'sickness' && it.kind !== 'breeding');
    if (items.length) {
      html += '<section class="card"><h3 class="card-title">' + esc(t('loggedToday')) + '</h3><div class="rows">' + items.slice(0, 8).map(it => evRow(it)).join('') + '</div>' +
        '<button class="btn small" data-act="go" data-to="calendar">' + icon('calendar') + '<span>' + esc(t('openCalendar')) + '</span></button></section>';
    }
    el.innerHTML = html;
  }
};
