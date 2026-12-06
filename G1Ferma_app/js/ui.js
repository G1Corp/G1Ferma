'use strict';
/* Shared UI building blocks: icons, pop-up sheets, forms, confirm, toast, charts. */

const Views = {};   // each tab adds itself here: { title(arg), render(el, arg), fab(arg) }

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const ICONS = {
  home: '<path d="M4 11l8-7 8 7v8.5a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19.5z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  chevl: '<path d="M15 6l-6 6 6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.5 3-5.5 6.5-5.5s6 2 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4 3.6-6.5 8-6.5s7.4 2.5 8 6.5"/>',
  chart: '<path d="M5 20V11M11 20V5M17 20v-6M2.5 20h19"/>',
  settings: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2.2"/><circle cx="9" cy="12" r="2.2"/><circle cx="17" cy="18" r="2.2"/>',
  drop: '<path d="M12 3c3.5 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2.5-6.5 6-11z"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  thermo: '<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z"/><path d="M12 9v8"/>',
  cross: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>',
  note: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4"/>',
  cow: '<path d="M7 6h10a2 2 0 0 1 2 2v5a7 7 0 0 1-14 0V8a2 2 0 0 1 2-2z"/><path d="M7 6C5 5 4 3.5 4.5 2M17 6c2-1 3-2.5 2.5-4M5 9L2 8.5c0 2 1 3.3 3 3M19 9l3-.5c0 2-1 3.3-3 3"/><ellipse cx="12" cy="16" rx="3.8" ry="2.4"/><path d="M9.5 11h.01M14.5 11h.01M10.8 16h.01M13.2 16h.01"/>',
  bottle: '<path d="M10 2h4v4c0 2 3 3 3 6v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-8c0-3 3-4 3-6z"/><path d="M7 13h10"/>',
  meat: '<path d="M5 10c0-4 4-6.5 8-6 5 .6 8 4.5 7 9-1 5-6 8-11 7-3-.6-5-3-4.5-6 .2-1.5.5-2.5.5-4z"/><circle cx="11" cy="11" r="2.2"/>',
  wheat: '<path d="M12 22V9M12 9c0-2.5 1-4.5 0-7-1 2.5 0 4.5 0 7zM12 13c-.5-2.5-2.5-3.5-5-3.5 0 2.5 2 4 5 3.5zM12 13c.5-2.5 2.5-3.5 5-3.5 0 2.5-2 4-5 3.5zM12 18c-.5-2.5-2.5-3.5-5-3.5 0 2.5 2 4 5 3.5zM12 18c.5-2.5 2.5-3.5 5-3.5 0 2.5-2 4-5 3.5z"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M15.5 15h2"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.5-1.5-3-1.5-2 0-3 1-3 2s1 1.8 3 2 3 1 3 2-1 2-3 2c-1.5 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  egg: '<path d="M12 3c3.8 0 7 6 7 10.5a7 7 0 0 1-14 0C5 9 8.2 3 12 3z"/>',
  cheese: '<path d="M3 11l13-6 5 6v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 11h18"/><circle cx="8" cy="15.5" r="1.3"/><circle cx="15" cy="15" r="1.8"/>',
  hen: '<path d="M8 6.5a2.5 2.5 0 0 1 5 0V10c2.5-.5 5.5-2 7-4 .5 5-1 9.5-5 11.5H10a5 5 0 0 1-5-5c0-1.5.8-3 2-3.5z"/><path d="M8 4.5C8 3 9 2 10.5 2.5M5.5 7.5L3.5 8.5l2 .8M10 17.5V21M14 17.5V21M8.5 21h3M12.5 21h3M10 7h.01"/>'
};

function icon(name, cls) {
  return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

/* ---------- Click actions: <button data-act="name"> ---------- */
const Actions = {};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = Actions[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el.dataset, el, e); }
});

/* ---------- Toast ---------- */
let toastTimer = null;
let toastUndo = null;
// toast(msg) or toast(msg, { undo: fn }): an Undo button that runs fn
function toast(msg, opts) {
  const el = $('#toast');
  toastUndo = (opts && opts.undo) || null;
  // the X closes it at once; otherwise it goes away by itself (longer messages stay longer)
  el.innerHTML = '<span class="toast-msg"></span>' + (toastUndo ? '<button type="button" class="toast-undo" data-act="toast.undo">' + esc(t('undo')) + '</button>' : '') +
    '<button type="button" class="toast-x" data-act="toast.close" aria-label="' + esc(t('close')) + '">' + icon('x') + '</button>';
  el.firstChild.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, Math.max(toastUndo ? 6000 : 2600, msg.length * 55));
}
function hideToast() {
  clearTimeout(toastTimer);
  $('#toast').classList.remove('show');
}
Actions['toast.close'] = hideToast;
Actions['toast.undo'] = () => { const f = toastUndo; toastUndo = null; hideToast(); if (f) f(); };

/* ---------- Sheets (pop-ups that slide up; the phone Back button closes them) ---------- */
const Sheets = {
  stack: [],
  _ignorePop: 0,
  _toGo: 0,
  _sched: false,
  _after: [],   // things to do once the browser history has caught up with a closed sheet

  busy() { return this._sched || this._ignorePop > 0; },

  _build(cfg) {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.innerHTML =
      '<div class="sheet-backdrop" data-act="sheet.close"></div>' +
      '<div class="sheet" role="dialog" aria-modal="true">' +
      '<div class="sheet-head"><h2>' + esc(cfg.title) + '</h2>' +
      '<button type="button" class="iconbtn" data-act="sheet.close" aria-label="' + esc(t('close')) + '">' + icon('x') + '</button></div>' +
      '<div class="sheet-body">' + cfg.html + '</div></div>';
    return wrap;
  },

  open(cfg) {
    const wrap = this._build(cfg);
    document.body.appendChild(wrap);
    this.stack.push({ wrap });
    history.pushState({ depth: this.stack.length }, '');
    document.body.classList.add('has-sheet');
    requestAnimationFrame(() => wrap.classList.add('open'));
    if (cfg.onMount) cfg.onMount(wrap);
    return wrap;
  },

  // swap the content of the top sheet (used for "choose, then fill in")
  replace(cfg) {
    if (!this.stack.length) return this.open(cfg);
    const top = this.stack[this.stack.length - 1];
    const wrap = this._build(cfg);
    wrap.classList.add('open', 'noanim');
    top.wrap.replaceWith(wrap);
    top.wrap = wrap;
    if (cfg.onMount) cfg.onMount(wrap);
    return wrap;
  },

  _remove(n) {
    while (this.stack.length > n) {
      const s = this.stack.pop();
      s.wrap.classList.remove('open');
      setTimeout(() => s.wrap.remove(), 220);
    }
    if (!this.stack.length) document.body.classList.remove('has-sheet');
  },

  close() {
    if (!this.stack.length) return;
    this._remove(this.stack.length - 1);
    this._toGo++;
    if (!this._sched) {
      this._sched = true;
      setTimeout(() => {
        const n = this._toGo;
        this._toGo = 0; this._sched = false;
        this._ignorePop++;
        history.go(-n);
      }, 0);
    }
  }
};
Actions['sheet.close'] = () => Sheets.close();

/* ---------- Confirm ---------- */
function confirmDlg(message, okLabel, danger) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'confirm-wrap';
    wrap.innerHTML =
      '<div class="confirm" role="alertdialog" aria-modal="true"><p>' + esc(message) + '</p><div class="confirm-btns">' +
      '<button type="button" class="btn" data-c="no">' + esc(t('cancel')) + '</button>' +
      '<button type="button" class="btn ' + (danger ? 'danger' : 'primary') + '" data-c="yes">' + esc(okLabel || t('ok')) + '</button></div></div>';
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-c]');
      if (!b && e.target !== wrap) return;
      wrap.remove();
      resolve(!!b && b.dataset.c === 'yes');
    });
    document.body.appendChild(wrap);
    $('[data-c="no"]', wrap).focus();
  });
}

/* ---------- Forms ----------
   openForm({ title, fields, values, onSave(values), onDelete(), saveLabel, replace, validate(values), noStore })
   field: { key, label, type, required, options, show(vals), hint, unit, render(vals), ... }
   types: text | textarea | number | money | cur | date | select | seg | stepper | toggle | person | info */
function curLabel(c) { return c === 'EUR' ? '€ Euro' : 'Denar'; }

// label and unit may be functions of the current values (e.g. "How many eggs?" / "How many kg?")
const dyn = (x, vals) => (typeof x === 'function' ? x(vals) : x);

function fieldHtml(f, vals) {
  const v = vals[f.key];
  const id = 'f_' + f.key;
  const req = f.required ? ' <span class="req">*</span>' : '';
  const label = f.label ? '<label class="flabel" for="' + id + '"><span class="flabel-t">' + esc(dyn(f.label, vals)) + '</span>' + req + '</label>' : '';
  const hint = f.hint ? '<div class="fhint">' + esc(f.hint) + '</div>' : '';
  let inner = '';
  switch (f.type) {
    case 'text':
      inner = '<input class="inp" id="' + id + '" name="' + f.key + '" type="' + (f.inputType || 'text') + '" value="' + esc(v) + '" placeholder="' + esc(f.placeholder || '') + '" autocomplete="off"' +
        (f.list ? ' list="' + id + '_l"' : '') + '>' +
        (f.list ? '<datalist id="' + id + '_l">' + f.list.map(o => '<option value="' + esc(o) + '">').join('') + '</datalist>' : '');
      break;
    case 'textarea':
      inner = '<textarea class="inp" id="' + id + '" name="' + f.key + '" rows="2" placeholder="' + esc(f.placeholder || '') + '">' + esc(v) + '</textarea>';
      break;
    case 'number':
    case 'money':
      inner = '<div class="inp-wrap"><input class="inp" id="' + id + '" name="' + f.key + '" type="text" inputmode="decimal" value="' + esc(v == null ? '' : String(v).replace('.', numLocale() === 'de-DE' ? ',' : '.')) + '" placeholder="0" autocomplete="off">' +
        '<span class="suffix"' + (f.type === 'money' ? ' data-cur-suffix' : '') + '>' + esc(f.type === 'money' ? CUR_SYMBOL[vals.cur || S().cur] : (dyn(f.unit, vals) || '')) + '</span></div>';
      break;
    case 'date':
      // things that already happened can't be in the future; fields that plan ahead say future: true
      inner = '<input class="inp" id="' + id + '" name="' + f.key + '" type="date" value="' + esc(v || '') + '"' + (f.future ? '' : ' max="' + D.today() + '"') + '>';
      break;
    case 'select':
      inner = '<select class="inp" id="' + id + '" name="' + f.key + '">' +
        f.options.map(o => '<option value="' + esc(o.value) + '"' + (String(o.value) === String(v == null ? '' : v) ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>';
      break;
    case 'cur':
      f.options = [{ value: 'MKD', label: curLabel('MKD') }, { value: 'EUR', label: curLabel('EUR') }];
    /* falls through */
    case 'seg':
      inner = '<div class="seg" role="radiogroup" id="' + id + '">' + f.options.map(o =>
        '<button type="button" role="radio" data-seg="' + f.key + '" data-val="' + esc(o.value) + '" class="' + (String(o.value) === String(v) ? 'on' : '') + '" aria-checked="' + (String(o.value) === String(v)) + '">' + esc(o.label) + '</button>').join('') + '</div>';
      break;
    case 'stepper':
      inner = '<div class="stepper"><button type="button" data-step="-1" data-for="' + f.key + '" aria-label="-">−</button>' +
        '<input class="inp" id="' + id + '" name="' + f.key + '" type="text" inputmode="numeric" value="' + esc(v == null ? '' : v) + '" autocomplete="off">' +
        '<button type="button" data-step="1" data-for="' + f.key + '" aria-label="+">+</button>' +
        (f.unit ? '<span class="stepper-unit">' + esc(dyn(f.unit, vals)) + '</span>' : '') + '</div>';
      break;
    case 'toggle':
      return '<div class="field" data-key="' + f.key + '"><label class="toggle"><input type="checkbox" name="' + f.key + '"' + (v ? ' checked' : '') + '><span class="toggle-ui"></span><span>' + esc(f.label) + '</span></label>' + hint + '</div>';
    case 'person': {
      const opts = [];
      opts.push({ value: '', label: f.allowCash ? t('cashSale') : t('choosePerson') });
      Store.state.people.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach(p => opts.push({ value: p.id, label: p.name }));
      if (f.allowKept) opts.push({ value: '__kept', label: t('keptForUs') });
      opts.push({ value: '__new', label: '+ ' + t('newPerson') });
      inner = '<select class="inp" id="' + id + '" name="' + f.key + '">' +
        opts.map(o => '<option value="' + esc(o.value) + '"' + (o.value === (v || '') ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>' +
        '<input class="inp newperson" name="' + f.key + '__name" type="text" placeholder="' + esc(t('personName')) + '" value="" autocomplete="off" hidden>';
      break;
    }
    case 'info':
      return '<div class="field" data-key="' + f.key + '"><div class="finfo" data-info="' + f.key + '"></div></div>';
  }
  return '<div class="field" data-key="' + f.key + '">' + label + inner + hint + '</div>';
}

/* Fields most people never change (date = today, currency, optional note) fold under "More details",
   so a form shows only what matters. A field can opt in or out with `advanced: true | false`. */
function isDetailField(f) {
  if (f.advanced != null) return !!f.advanced;
  return f.type === 'cur' || (f.key === 'note' && f.label === t('noteOptional')) || (f.key === 'date' && f.type === 'date' && f.label === t('date'));
}
function detailsSummary(fields, vals) {
  const parts = [];
  for (const f of fields) {
    const v = vals[f.key];
    if (f.type === 'date') parts.push(v === D.today() ? t('today') : D.valid(v) ? fmtDate(v, 'short') : '—');
    else if (f.type === 'cur') parts.push(curLabel(v || S().cur));
    else if (v && String(v).trim()) parts.push(t('withNote'));
  }
  return parts.join(' · ');
}

function openForm(cfg) {
  const fields = cfg.fields.filter(Boolean);
  const vals = Object.assign({}, cfg.values);
  const detail = fields.filter(isDetailField);
  const fold = detail.length > 0 && detail.length < fields.length;
  const mainHtml = fields.filter(f => !fold || !isDetailField(f)).map(f => fieldHtml(f, vals)).join('');
  const openAtStart = fold && detail.some(f => f.key === 'note' && vals.note && String(vals.note).trim());
  const html =
    '<form class="form" novalidate>' + mainHtml +
    (fold ? '<button type="button" class="more-toggle" data-more aria-expanded="' + openAtStart + '"><span>' + esc(t('moreDetails')) + '</span><small data-more-sum></small>' + icon('chev') + '</button>' +
      '<div class="form-more"' + (openAtStart ? '' : ' hidden') + '>' + detail.map(f => fieldHtml(f, vals)).join('') + '</div>' : '') +
    '<div class="form-actions">' +
    (cfg.onDelete ? '<button type="button" class="btn danger-ghost" data-fa="delete">' + icon('trash') + '<span>' + esc(t('delete')) + '</span></button>' : '') +
    (cfg.noSave ? '' : '<button type="submit" class="btn primary grow">' + icon('check') + '<span>' + esc(cfg.saveLabel || t('save')) + '</span></button>') +
    '</div></form>';

  const mount = wrap => {
    const form = $('form', wrap);
    const fieldEl = k => $('.field[data-key="' + k + '"]', form);

    const refresh = () => {
      for (const f of fields) {
        const el = fieldEl(f.key);
        if (!el) continue;
        if (f.show) el.hidden = !f.show(vals);
        if (f.type === 'info') $('.finfo', el).innerHTML = f.render(vals) || '';
        if (f.type === 'person') $('.newperson', el).hidden = vals[f.key] !== '__new';
        if (typeof f.label === 'function') { const l = $('.flabel-t', el); if (l) l.textContent = f.label(vals); }
        if (typeof f.unit === 'function') { const u = $('.suffix, .stepper-unit', el); if (u) u.textContent = f.unit(vals); }
      }
      $$('[data-cur-suffix]', form).forEach(s => { s.textContent = CUR_SYMBOL[vals.cur || S().cur]; });
      const sum = $('[data-more-sum]', form);
      if (sum) sum.textContent = detailsSummary(detail.filter(f => !f.show || f.show(vals)), vals);
    };
    const showMore = open => {
      const box = $('.form-more', form), btn = $('[data-more]', form);
      if (!box) return;
      box.hidden = !open;
      btn.setAttribute('aria-expanded', open);
    };

    const api = {
      set(k, v) {
        vals[k] = v;
        const el = fieldEl(k);
        if (!el) return;
        const inp = $('[name="' + k + '"]', el);
        if (inp && inp.type === 'checkbox') inp.checked = !!v;
        else if (inp) inp.value = v == null ? '' : v;
        $$('[data-seg="' + k + '"]', el).forEach(b => { const on = b.dataset.val === String(v); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
      }
    };

    const changed = key => {
      if (cfg.onChange) cfg.onChange(vals, key, api);
      refresh();
    };

    form.addEventListener('input', e => {
      const n = e.target.name;
      if (!n) return;
      vals[n] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      const fe = e.target.closest('.field'); if (fe) fe.classList.remove('err');
      changed(n);
    });
    // tapping a number selects it, so typing replaces the old value instead of adding to it
    form.addEventListener('focusin', e => {
      const el = e.target;
      if (el.matches && el.matches('input[inputmode]') && el.value) setTimeout(() => { try { el.select(); } catch (err) { /* not selectable */ } }, 0);
    });
    form.addEventListener('change', e => {
      const n = e.target.name;
      if (!n) return;
      vals[n] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      changed(n);
    });
    form.addEventListener('click', e => {
      if (e.target.closest('[data-more]')) { showMore($('.form-more', form).hidden); return; }
      const seg = e.target.closest('[data-seg]');
      if (seg) { api.set(seg.dataset.seg, seg.dataset.val); const fe = seg.closest('.field'); if (fe) fe.classList.remove('err'); changed(seg.dataset.seg); return; }
      const st = e.target.closest('[data-step]');
      if (st) {
        const k = st.dataset.for;
        const f = fields.find(x => x.key === k);
        const step = (f.step || 1) * Number(st.dataset.step);
        const next = Math.max(f.min == null ? 0 : f.min, round2(num0(vals[k]) + step));
        api.set(k, String(next).replace('.', numLocale() === 'de-DE' ? ',' : '.'));
        changed(k);
        return;
      }
      const fa = e.target.closest('[data-fa]');
      if (fa && fa.dataset.fa === 'delete') {
        confirmDlg(cfg.deleteMsg || t('confirmDelete'), t('delete'), true).then(ok => {
          if (!ok) return;
          cfg.onDelete();
          if (!cfg.noStore) Store.save();
          Sheets.close();
          App.refresh();
          toast(t('deleted'));
        });
      } else if (fa && cfg.onAction) {
        cfg.onAction(fa.dataset.fa, vals, api, fa);
        refresh();
      }
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (cfg.noSave) return;
      const out = Object.assign({}, vals);
      let firstErr = null, futureErr = false;
      for (const f of fields) {
        const el = fieldEl(f.key);
        if (!el || f.type === 'info') continue;
        const visible = !f.show || f.show(vals);
        let v = vals[f.key];
        if (f.type === 'number' || f.type === 'money' || f.type === 'stepper') {
          v = parseNum(v);
          if (v != null && v < 0) v = null;
        } else if (typeof v === 'string') v = v.trim();
        out[f.key] = v;
        let bad = false;
        if (visible) {
          if (f.type === 'person') {
            const nm = (vals[f.key + '__name'] || '').trim();
            if (v === '__new' && !nm) bad = true;
            if (f.required && !v) bad = true;
          } else if (f.required && (v == null || v === '' || (f.positive && !(v > 0)))) bad = true;
          if (f.type === 'date' && v && !D.valid(v)) bad = true;
          else if (f.type === 'date' && v && !f.future && v > D.today()) {
            bad = true;
            if (!firstErr) futureErr = true;
          }
        }
        el.classList.toggle('err', bad);
        if (bad && !firstErr) firstErr = el;
      }
      if (firstErr) {
        if (firstErr.closest('.form-more')) showMore(true);
        firstErr.scrollIntoView({ block: 'center', behavior: 'smooth' });
        toast(t(futureErr ? 'dateInFuture' : 'fillRequired'));
        return;
      }
      if (cfg.validate) {
        const msg = cfg.validate(out);
        if (msg) { toast(msg); return; }
      }
      // create a new person when "+ New person" was chosen
      for (const f of fields) {
        if (f.type !== 'person') continue;
        if (out[f.key] === '__new') {
          const p = { id: uid(), name: (vals[f.key + '__name'] || '').trim(), phone: '', note: '' };
          Store.state.people.push(p);
          out[f.key] = p.id;
        }
        delete out[f.key + '__name'];
      }
      const res = cfg.onSave(out);
      if (res === false) return;
      if (!cfg.noStore) Store.save();   // noStore: the sheet changed only the chat, not farm data
      Sheets.close();
      App.refresh();
      toast(cfg.savedMsg || t('saved'));
    });

    refresh();
    if (cfg.onMount) cfg.onMount(form, vals, api);
  };

  return (cfg.replace ? Sheets.replace : Sheets.open).call(Sheets, { title: cfg.title, html, onMount: mount });
}

/* A sheet with a few big buttons to choose from */
/* openChooser(title, options, { peek: n }): with peek, only the first n options show at first;
   swiping up on the sheet (or tapping "Show all") reveals the rest. */
function openChooser(title, options, opts) {
  const peek = opts && opts.peek && opts.peek < options.length ? opts.peek : 0;
  const html = '<div class="chooser' + (peek ? ' peek' : '') + '">' + options.map((o, i) =>
    '<button type="button" class="choice' + (peek && i >= peek ? ' extra' : '') + '" data-i="' + i + '"><span class="choice-ic" style="--c:' + (o.color || 'var(--pri)') + '">' + icon(o.icon) + '</span>' +
    '<span class="choice-txt"><b>' + esc(o.label) + '</b>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</span>' + icon('chev') + '</button>').join('') +
    (peek ? '<button type="button" class="chooser-more" data-more-choices><span class="grip"></span><span>' + esc(t('showAllOptions', { n: options.length - peek })) + '</span></button>' : '') + '</div>';
  Sheets.open({
    title, html,
    onMount(wrap) {
      const list = $('.chooser', wrap);
      const expand = () => { if (list.classList.contains('peek')) { list.classList.remove('peek'); list.classList.add('opened'); } };
      wrap.addEventListener('click', e => {
        if (e.target.closest('[data-more-choices]')) { expand(); return; }
        const b = e.target.closest('.choice');
        if (b) options[Number(b.dataset.i)].run();
      });
      if (peek) {
        const sheet = $('.sheet', wrap);
        let y0 = null;
        sheet.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
        sheet.addEventListener('touchmove', e => { if (y0 != null && y0 - e.touches[0].clientY > 30) { expand(); y0 = null; } }, { passive: true });
        sheet.addEventListener('wheel', e => { if (e.deltaY > 10) expand(); }, { passive: true });
      }
    }
  });
}

/* ---------- Small HTML helpers ---------- */
function emptyState(ic, text, btnLabel, act) {
  return '<div class="empty">' + icon(ic) + '<p>' + esc(text) + '</p>' +
    (btnLabel ? '<button class="btn primary" data-act="' + act + '">' + icon('plus') + '<span>' + esc(btnLabel) + '</span></button>' : '') + '</div>';
}
function statTile(label, value, cls, act) {
  const tag = act ? 'button' : 'div';
  return '<' + tag + ' class="stat ' + (cls || '') + '"' + (act ? ' data-act="' + act + '"' : '') + '><small>' + esc(label) + '</small><b>' + value + '</b>' + (act ? '<span class="stat-edit">' + icon('edit') + '</span>' : '') + '</' + tag + '>';
}
function periodNav(label, prefix, isNow) {
  return '<div class="pnav"><button class="iconbtn" data-act="' + prefix + '.prev" aria-label="' + esc(t('previous')) + '">' + icon('chevl') + '</button>' +
    '<b>' + esc(label) + '</b>' +
    '<button class="iconbtn" data-act="' + prefix + '.next" aria-label="' + esc(t('next')) + '">' + icon('chev') + '</button>' +
    (isNow ? '' : '<button class="btn small" data-act="' + prefix + '.now">' + esc(t('today')) + '</button>') + '</div>';
}
function segHtml(act, options, current) {
  return '<div class="seg">' + options.map(o => '<button data-act="' + act + '" data-v="' + esc(o.value) + '" class="' + (o.value === current ? 'on' : '') + '">' + esc(o.label) + '</button>').join('') + '</div>';
}

/* ---------- Bar chart ----------
   barChart({ groups:[{label, tip, values:[..]}], series:[{name,color}], unit }) */
function niceScale(max) {
  if (!(max > 0)) return { top: 1, step: 1 };
  const pow = Math.pow(10, Math.floor(Math.log10(max)));
  let step = pow;
  for (const m of [0.25, 0.5, 1, 2, 2.5, 5, 10]) { step = m * pow; if (max / step <= 4) break; }
  return { top: Math.ceil(max / step - 1e-9) * step, step };
}
function compactNum(n) {
  if (n >= 1e6) return fmtNum(n / 1e6, 1) + 'M';
  if (n >= 1e4) return fmtNum(n / 1e3, 1) + 'K';
  return fmtNum(n, 2);
}
function barChart(cfg) {
  const max = Math.max(0, ...cfg.groups.map(g => Math.max(...g.values)));
  const sc = niceScale(max);
  const ticks = [];
  for (let v = 0; v <= sc.top + 1e-9; v += sc.step) ticks.push(v);
  const n = cfg.groups.length;
  const every = n > 16 ? 5 : n > 8 ? 2 : 1;
  let html = '<div class="chart">';
  if (cfg.series.length > 1) {
    html += '<div class="chart-legend">' + cfg.series.map(s => '<span><i style="background:' + s.color + '"></i>' + esc(s.name) + '</span>').join('') + '</div>';
  }
  html += '<div class="chart-plot"><div class="chart-grid">' +
    ticks.map(v => '<div class="chart-tick" style="bottom:' + (v / sc.top * 100) + '%"><span>' + compactNum(v) + '</span></div>').join('') + '</div><div class="chart-cols">';
  cfg.groups.forEach(g => {
    html += '<div class="chart-col' + (g.hl ? ' hl' : '') + '" tabindex="0" data-tip="' + esc(g.tip || '') + '"><div class="chart-bars">' +
      g.values.map((v, si) => '<i style="height:' + (sc.top ? Math.max(v > 0 ? 1.5 : 0, v / sc.top * 100) : 0) + '%;background:' + cfg.series[si].color + '"></i>').join('') + '</div></div>';
  });
  html += '</div></div><div class="chart-x">' + cfg.groups.map((g, i) => '<span>' + ((i % every === 0) ? esc(g.label) : '') + '</span>').join('') + '</div></div>';
  return html;
}

/* tooltips for charts: hover on computer, tap on phone */
(function () {
  let cur = null;
  const show = el => {
    const tip = $('#tip');
    if (!el || !el.dataset.tip) { tip.classList.remove('show'); cur = null; return; }
    cur = el;
    tip.textContent = el.dataset.tip;
    tip.classList.add('show');
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2;
    x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
    let y = r.top - th - 8;
    if (y < 8) y = r.bottom + 8;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  document.addEventListener('pointerover', e => { const el = e.target.closest('[data-tip]'); if (el) show(el); else if (cur && e.pointerType === 'mouse') show(null); });
  document.addEventListener('click', e => { const el = e.target.closest('[data-tip]'); show(el && el !== cur ? el : (el || null)); });
  document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) show(el); });
  window.addEventListener('scroll', () => show(null), true);
})();

/* ---------- Milk bottle picture ---------- */
let bottleSeq = 0;
function bottleSvg(fill) {
  const id = 'bc' + (++bottleSeq);
  const top = 18, bottom = 86;
  const y = bottom - (bottom - top) * Math.max(0, Math.min(1, fill));
  const path = 'M15 10V22C15 30 6 30 6 40V80a6 6 0 0 0 6 6H28a6 6 0 0 0 6-6V40C34 30 25 30 25 22V10Z';
  return '<svg class="bottle' + (fill < 1 ? ' part' : '') + '" viewBox="0 0 40 90" aria-hidden="true">' +
    '<clipPath id="' + id + '"><path d="' + path + '"/></clipPath>' +
    '<path class="b-glass" d="' + path + '"/>' +
    '<rect class="b-milk" clip-path="url(#' + id + ')" x="0" y="' + y + '" width="40" height="' + (90 - y) + '"/>' +
    '<path class="b-line" d="' + path + '"/>' +
    '<rect class="b-cap" x="13" y="3" width="14" height="8" rx="2.5"/></svg>';
}
