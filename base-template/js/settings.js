'use strict';
/* Settings tab (language, money, bottle, breeding, backup) and the "More" page for phones. */

Views.more = {
  title: () => t('nav_more'),
  render(el) {
    el.innerHTML = '<div class="tiles">' + MORE_TABS.map(id => {
      const n = NAV.find(x => x.id === id);
      return '<button class="tile" data-act="go" data-to="' + id + '"><span class="tile-ic">' + icon(n.icon) + '</span><b>' + esc(t('nav_' + id)) + '</b>' +
        (id === 'settings' && backupIsDue() ? '<span class="badge warn">' + esc(t('backup')) + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
};

function backupIsDue() {
  if (!hasAnyData()) return false;
  const lb = S().lastBackup;
  return !lb || D.diff(D.today(), lb) > 30;
}

function settingRow(label, value, act) {
  return '<button class="row" data-act="' + act + '"><span class="row-main"><b>' + esc(label) + '</b></span><span class="row-end">' + esc(value) + '</span>' + icon('chev', 'row-chev') + '</button>';
}

Views.settings = {
  title: () => t('nav_settings'),
  render(el) {
    const s = S();
    const canShare = !!(navigator.canShare && window.File);
    let html = '<section class="card"><h3 class="card-title">' + icon('globe') + esc(t('language')) + '</h3>' +
      segHtml('set.lang', [{ value: 'sq', label: 'Shqip' }, { value: 'en', label: 'English' }], s.lang) + '</section>';

    html += '<section class="card"><h3 class="card-title">' + icon('coin') + esc(t('mainCurrency')) + '</h3>' +
      segHtml('set.cur', [{ value: 'MKD', label: 'Denar (den)' }, { value: 'EUR', label: 'Euro (€)' }], s.cur) +
      '<p class="muted small">' + esc(t('mainCurrencyHint')) + '</p><div class="rows">' +
      settingRow(t('exchangeRate'), '€1 = ' + fmtNum(s.rate, 2) + ' den', 'set.rate') + '</div></section>';

    html += '<section class="card"><h3 class="card-title">' + icon('bottle') + esc(t('milkSection')) + '</h3><div class="rows">' +
      settingRow(t('bottleSize'), fmtNum(s.bottleSize, 2) + ' L', 'milk.size') +
      settingRow(t('bottlePrice'), s.bottlePrice > 0 ? fmtMoney(s.bottlePrice, s.bottlePriceCur, true) : '—', 'sale.price') + '</div></section>';

    html += '<section class="card"><h3 class="card-title">' + icon('heart') + esc(t('breedingSection')) + '</h3><div class="rows">' +
      settingRow(t('expectedCalving'), t('dueSummary', { g: s.gestation, r: s.dueRange }), 'set.due') + '</div></section>';

    html += '<section class="card' + (backupIsDue() ? ' notice-border' : '') + '"><h3 class="card-title">' + icon('download') + esc(t('backup')) + '</h3>' +
      '<p class="muted small">' + esc(t('backupExplain')) + '</p>' +
      '<p class="small"><b>' + esc(s.lastBackup ? t('lastBackup', { d: fmtDate(s.lastBackup, 'long') }) : t('neverBackedUp')) + '</b></p>' +
      '<div class="btn-col"><button class="btn primary" data-act="set.backup">' + icon('download') + '<span>' + esc(t('saveBackup')) + '</span></button>' +
      (canShare ? '<button class="btn" data-act="set.share">' + icon('upload') + '<span>' + esc(t('shareBackup')) + '</span></button>' : '') +
      '<button class="btn" data-act="set.restore">' + icon('upload') + '<span>' + esc(t('restoreBackup')) + '</span></button></div>' +
      '<input type="file" id="restore-file" accept=".json,application/json" hidden></section>';

    html += '<section class="card"><h3 class="card-title">' + esc(t('advanced')) + '</h3><div class="btn-col">' +
      (hasAnyData() ? '' : '<button class="btn" data-act="set.demo">' + esc(t('loadDemo')) + '</button>') +
      '<button class="btn danger-ghost" data-act="set.erase">' + icon('trash') + '<span>' + esc(t('eraseAll')) + '</span></button></div></section>';

    html += '<p class="muted pad small">' + esc(t('aboutText')) + ' ' + esc(t('version')) + ' ' + APP_VERSION + '</p>';
    el.innerHTML = html;
    $('#restore-file', el).addEventListener('change', restoreFromFile);
  }
};

Actions['set.lang'] = d => { S().lang = d.v; Store.save(); App.applyLang(); App.refresh(); };
Actions['set.cur'] = d => { S().cur = d.v; Store.save(); App.refresh(); };
Actions['set.rate'] = () => openForm({
  title: t('exchangeRate'),
  values: { rate: S().rate },
  fields: [{ key: 'rate', label: t('rateLabel'), type: 'number', unit: 'den', required: true, positive: true }],
  onSave(v) { S().rate = v.rate; }
});
Actions['set.due'] = () => openForm({
  title: t('breedingSection'),
  values: { gestation: S().gestation, dueRange: S().dueRange },
  fields: [
    { key: 'gestation', label: t('gestationDays'), type: 'stepper', min: 200, required: true, positive: true, hint: t('gestationHint') },
    { key: 'dueRange', label: t('dueRangeDays'), type: 'stepper', min: 0, required: true }
  ],
  validate: v => (v.gestation > 320 || v.dueRange > 30 ? t('fillRequired') : null),
  onSave(v) { S().gestation = Math.round(v.gestation); S().dueRange = Math.round(v.dueRange); }
});

function backupBlob() {
  S().lastBackup = D.today();
  Store.flush();
  const data = { app: 'ferma', version: APP_VERSION, exported: new Date().toISOString(), state: Store.state };
  return new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
}
const backupName = () => 'ferma-' + D.today() + '.json';

Actions['set.backup'] = () => {
  const url = URL.createObjectURL(backupBlob());
  const a = document.createElement('a');
  a.href = url; a.download = backupName();
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  App.refresh(); toast(t('saved'));
};
Actions['set.share'] = async () => {
  const before = S().lastBackup;
  try {
    const file = new File([backupBlob()], backupName(), { type: 'application/json' });
    if (!navigator.canShare({ files: [file] })) throw new Error('no file sharing');
    await navigator.share({ files: [file], title: backupName() });
    App.refresh();
  } catch (e) {
    S().lastBackup = before; Store.save();
    if (e && e.name === 'AbortError') return;
    Actions['set.backup']();
  }
};
Actions['set.restore'] = () => $('#restore-file').click();

async function restoreFromFile(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let data = null;
  try { data = JSON.parse(await file.text()); } catch (err) { data = null; }
  const state = data && (data.state || data);
  if (!state || !Array.isArray(state.animals) || !Array.isArray(state.events) || !state.settings) { toast(t('badFile')); return; }
  if (!(await confirmDlg(t('confirmRestore'), t('restoreBackup')))) return;
  const lang = S().lang;
  Store.replace(state);
  if (!S().lang) S().lang = lang;
  App.applyLang(); App.refresh(); toast(t('restoreDone'));
}

Actions['set.demo'] = () => { loadDemoData(); Store.save(); App.refresh(); toast(t('demoLoaded')); };
Actions['set.erase'] = async () => {
  if (!(await confirmDlg(t('confirmErase'), t('eraseAll'), true))) return;
  const keep = S();
  Store.replace({ settings: { lang: keep.lang, cur: keep.cur, rate: keep.rate } });
  App.refresh(); toast(t('erased'));
};
