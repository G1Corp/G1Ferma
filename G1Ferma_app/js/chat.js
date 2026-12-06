'use strict';
/* Chat tab: text box, mic button (MediaRecorder), message bubbles and the
   confirmation card. Sends the message to the n8n webhook and shows the answer.
   Owner: Person 1. Contract: docs/Farm-Voice-Log-Hackathon-Plan.md ("Data contract").
   How the other parts plug in (n8n, actions.js, sync.js): docs/chat-integration.md

   Flow:  farmer types / records  →  Chat.submit()  →  Chat.request() (n8n, or Chat.mock())
          →  bot bubble + confirmation card  →  Save  →  FermaActions.apply(actions)  (Person 4)
   Nothing is saved to the farm data until the farmer taps Save. */

ICONS.mic = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>';
ICONS.chat = '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z"/><path d="M8 9h8M8 12h5"/>';
ICONS.send = '<path d="M4.5 12L20 4l-5.5 16-3-6.5z"/><path d="M11.5 13.5L20 4"/>';
ICONS.speaker = '<path d="M4 9.5v5h4l5 4v-13l-5 4z"/><path d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>';
ICONS.undo = '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>';
ICONS.history = '<path d="M3.5 12a8.5 8.5 0 1 0 2.4-5.9"/><path d="M3 4v4.2h4.2"/><path d="M12 7.5V12l3 2"/>';
ICONS.newChat = '<path d="M20 11.5v3a1.5 1.5 0 0 1-1.5 1.5H9l-5 4V5.5A1.5 1.5 0 0 1 5.5 4H12"/><path d="M18 2.5v6M15 5.5h6"/>';
ICONS.refresh = '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>';

const CHAT_SESSIONS_KEY = 'ferma-chat-sessions';  // conversations, this device only (not farm data, not synced)
const CHAT_LOG_KEY = 'ferma-chat-log';      // the single conversation of older versions, moved into the list once
const CHAT_MAX_SESSIONS = 30;               // older conversations are dropped
const CHAT_NEW_AFTER_MS = 6 * 3600 * 1000;  // after this long without talking, a new conversation starts by itself
const CHAT_CFG_KEY = 'ferma-chat-config';   // per-device override of FERMA_CONFIG (testing)
const CHAT_MAX_LOG = 60;
const CHAT_MAX_REC_MS = 60000;
const CHAT_MIN_REC_MS = 700;

const Chat = {
  msgs: [],     // the open conversation: { id, who:'me'|'bot'|'err', text, at, voice?, actions?, unclear?, status?, raw?, audio? }
  sessions: [], // conversations with at least one message, newest first: { id, at, openedAt?, msgs }
  cur: null,    // the open conversation (not in sessions until its first message)
  busy: false,
  draft: '',
  rec: null,    // active recording
  _loaded: false,
  _undo: {},    // msgId → undo function from FermaActions (memory only)
  _retry: {},   // msgId → payload to send again (memory only, may hold an audio Blob)

  /* ---------- Settings ---------- */
  config() {
    let o = {};
    try { o = JSON.parse(localStorage.getItem(CHAT_CFG_KEY) || '{}') || {}; } catch (e) { o = {}; }
    const c = Object.assign({}, typeof FERMA_CONFIG === 'object' ? FERMA_CONFIG : {});
    for (const k of Object.keys(o)) if (o[k] !== '' && o[k] != null) c[k] = o[k];
    const q = new URLSearchParams(location.search);
    c.mock = !c.webhookUrl || q.has('mock');
    c.debug = q.has('debug') || !!o.debug;
    c.timeoutMs = c.timeoutMs > 0 ? c.timeoutMs : 45000;
    return c;
  },

  /* ---------- Conversations (localStorage, this device only) ----------
     Each conversation has its own memory: the AI only sees the open one (see conversation()).
     New one: the button, or by itself after CHAT_NEW_AFTER_MS when there is no unsaved context. */
  load() {
    if (this._loaded) return;
    this._loaded = true;
    let list = null, current = null;
    try { const d = JSON.parse(localStorage.getItem(CHAT_SESSIONS_KEY) || 'null'); if (d && Array.isArray(d.list)) { list = d.list; current = d.current; } } catch (e) { list = null; }
    if (!list) {
      let old = [];
      try { old = JSON.parse(localStorage.getItem(CHAT_LOG_KEY) || '[]') || []; } catch (e) { old = []; }
      list = old.length ? [{ id: uid(), at: old[0].at || Date.now(), msgs: old }] : [];
      current = list.length ? list[0].id : null;
    }
    // a request that was running when the app closed will never answer
    list.forEach(s => { s.msgs = (s.msgs || []).filter(m => m.status !== 'waiting'); });
    this.sessions = list.filter(s => s.msgs.length);
    const cur = this.sessions.find(s => s.id === current);
    const active = cur && (chatMemoryStart(cur) < cur.msgs.length ||
      Date.now() - Math.max(chatLastAt(cur), cur.openedAt || 0) < CHAT_NEW_AFTER_MS);
    this.use(active ? cur : null);
    this._write();
    try { localStorage.removeItem(CHAT_LOG_KEY); } catch (e) { /* blocked */ }
  },
  // open a conversation (null = a new, empty one)
  use(s) {
    this.cur = s || { id: uid(), at: Date.now(), msgs: [] };
    this.msgs = this.cur.msgs;
    this.draft = '';
  },
  persist() {
    const s = this.cur;
    if (!s) return;
    s.msgs = this.msgs;
    const i = this.sessions.indexOf(s);
    if (this.msgs.length && i < 0) this.sessions.push(s);
    if (!this.msgs.length && i >= 0) this.sessions.splice(i, 1);
    this._write();
  },
  _write() {
    this.sessions.sort((a, b) => chatLastAt(b) - chatLastAt(a));
    while (this.sessions.length > CHAT_MAX_SESSIONS) {
      const last = this.sessions.length - 1;
      this.sessions.splice(this.sessions[last] === this.cur ? last - 1 : last, 1);
    }
    const strip = m => { const c = Object.assign({}, m); delete c.raw; delete c.audio; return c; };
    const data = {
      current: this.cur && this.sessions.includes(this.cur) ? this.cur.id : null,
      list: this.sessions.map(s => ({
        id: s.id, at: s.at, openedAt: s.openedAt, memoryAfterId: s.memoryAfterId,
        msgs: s.msgs.slice(chatLogStart(s)).map(strip)
      }))
    };
    try { localStorage.setItem(CHAT_SESSIONS_KEY, JSON.stringify(data)); } catch (e) { /* full or blocked */ }
  },
  canSwitch() {
    if (this.busy || this.rec || this._saving) { toast(t('chat_waitFirst')); return false; }
    return true;
  },
  newSession() {
    if (!this.canSwitch()) return;
    Sheets.close();
    if (!this.msgs.length) return;
    this.use(null);
    this.persist();
    this.render();
    toast(t('chat_newStarted'));
  },
  openSession(id) {
    const s = this.sessions.find(x => x.id === id);
    if (!s || !this.canSwitch()) return;
    s.openedAt = Date.now();
    this.use(s);
    this._write();
    Sheets.close();
    this.render();
  },
  async deleteSession(id) {
    const s = this.sessions.find(x => x.id === id);
    if (!s || (s === this.cur && !this.canSwitch())) return;
    if (!(await confirmDlg(t('chat_deleteAsk'), t('delete'), true))) return;
    this.sessions = this.sessions.filter(x => x !== s);
    if (s === this.cur) this.use(null);
    this._write();
    this.render();
    this.paintHistory();
  },
  async deleteAll() {
    if (!this.sessions.length || !this.canSwitch()) return;
    if (!(await confirmDlg(t('chat_deleteAllAsk'), t('delete'), true))) return;
    this.sessions = [];
    this.use(null);
    this._write();
    Sheets.close();
    this.render();
  },
  openHistory() {
    Sheets.open({ title: t('chat_history'), html: '<div class="chat-hist"></div>', onMount: () => this.paintHistory() });
  },
  paintHistory() {
    const box = $$('.chat-hist').pop();
    if (!box) return;
    const rows = this.sessions.map(s => {
      const first = s.msgs.find(m => m.who === 'me');
      const title = first ? (first.text || t('chat_voiceMsg')) : t('chat_voiceMsg');
      const last = new Date(chatLastAt(s)), day = D.fmt(last);
      const when = (day === D.today() ? t('today') : day === D.add(D.today(), -1) ? t('chat_yesterday') : fmtDate(day, 'short')) + ' ' + pad2(last.getHours()) + ':' + pad2(last.getMinutes());
      const waiting = s.msgs.filter(m => m.status === 'pending').length;
      const sub = [when, t('chat_turnsN', { n: s.msgs.filter(m => m.who === 'me').length })].concat(waiting ? [t('chat_waitingN', { n: waiting })] : []).join(' · ');
      const now = s === this.cur;
      return '<div class="hist-row' + (now ? ' now' : '') + (waiting ? ' waiting' : '') + '">' +
        '<button type="button" class="hist-open" data-act="chat.openSession" data-id="' + s.id + '"><b>' + esc(title.length > 70 ? title.slice(0, 68) + '…' : title) + '</b>' +
        '<small>' + (now ? '<span class="badge soft">' + esc(t('chat_openNow')) + '</span> ' : '') + esc(sub) + '</small></button>' +
        '<button type="button" class="iconbtn" data-act="chat.deleteSession" data-id="' + s.id + '" aria-label="' + esc(t('delete')) + '">' + icon('trash') + '</button></div>';
    }).join('');
    box.innerHTML = '<button type="button" class="btn primary wide" data-act="chat.new"' + (this.msgs.length ? '' : ' disabled') + '>' + icon('newChat') + '<span>' + esc(t('chat_new')) + '</span></button>' +
      (rows ? '<div class="hist-list">' + rows + '</div>' : '<p class="muted pad">' + esc(t('chat_noHistory')) + '</p>') +
      (this.sessions.length > 1 ? '<button type="button" class="btn danger-ghost wide" data-act="chat.deleteAll">' + icon('trash') + '<span>' + esc(t('chat_deleteAll')) + '</span></button>' : '');
  },
  add(m) {
    m.id = m.id || uid();
    m.at = m.at || Date.now();
    this.msgs.push(m);
    if (this.cur) this.msgs.splice(0, chatLogStart({ memoryAfterId: this.cur.memoryAfterId, msgs: this.msgs }));
    this.persist();
    return m;
  },
  find(id) { return this.msgs.find(m => m.id === id); },

  /* ---------- What the AI needs to know about this farm (contract: request.context) ---------- */
  context() {
    const st = Store.state;
    return {
      cows: st.animals.filter(a => (a.status || 'active') === 'active').map(a => ({ id: a.id, name: a.name || '', tag: a.tag || '', type: a.type })),
      people: st.people.map(p => ({ id: p.id, name: p.name || '' })),
      products: st.products.filter(p => p.active !== false).map(p => ({ id: p.id, name: productName(p), unit: p.unit, stock: productStock(p.id), price: p.price || 0, cur: p.cur || S().cur })),
      butchers: st.butchers.map(batch => {
        const taken = meatTaken(batch.id);
        const kgLeft = meatKgLeft(batch);
        const availableParts = {};
        if (kgLeft !== null && kgLeft >= MEAT_EPS) {
          for (const part of MEAT_PARTS) {
            if (MEAT_PAIRED.includes(part)) {
              const sides = ['L', 'R'].filter(side => !meatClash(meatPieces(part, side), taken));
              if (sides.length) availableParts[part] = sides;
            } else if (!meatClash(meatPieces(part), taken)) {
              availableParts[part] = [];
            }
          }
        }
        return {
          id: batch.id, name: butcherName(batch), animalId: batch.animalId || null,
          date: batch.date, liveKg: batch.liveKg || null, meatKg: batch.meatKg || null,
          kgLeft, availableParts
        };
      }),
      stock: { milkBottles: stockBottles(), eggs: eggStock() },
      prices: {
        milk: { price: S().bottlePrice, cur: S().bottlePriceCur },
        eggs: { price: S().eggPrice, cur: S().eggPriceCur }
      },
      currency: S().cur,
      bottleSize: bottleSize()
    };
  },

  /* ---------- Talking to n8n ---------- */
  /* The visible conversation stays in History. Only turns after the last
     successful Save are sent to the AI. */
  conversation(skip) {
    const active = this.msgs.slice(chatMemoryStart(this.cur || { msgs: this.msgs }));
    const turns = active.filter(m => !skip.includes(m) &&
      ((m.who === 'me' && m.text) || (m.who === 'bot' && m.status !== 'waiting')));
    const history = turns.map(m => ({
      role: m.who === 'me' ? 'user' : 'assistant',
      text: m.who === 'me' ? m.text : assistantTurn(m)
    })).filter(turn => turn.text);
    const newest = turns.slice().reverse().find(m => m.who === 'bot' && (m.actions || []).length);
    const pendingMsg = newest && newest.status === 'pending' ? newest : null;
    const lastReply = turns.slice().reverse().find(m => m.who === 'bot');
    return { history, pending: pendingMsg ? pendingMsg.actions : [], pendingMsg, overview: lastReply?.overview };
  },

  async request(payload, convo) {
    const cfg = this.config();
    convo = convo || { history: [], pending: [] };
    const base = { lang: S().lang || 'sq', today: D.today(), context: this.context(), history: convo.history, pending: convo.pending };
    if (!payload.audio && mixedOverviewRequest(payload.text, base.today, base.context.people)) {
      return normalizeAnswer({ transcript: payload.text, reply: t('chat_overviewSeparate') });
    }
    const overview = !payload.audio && parseOverview(payload.text, base.today, base.context.people, convo.overview, base.context.products);
    if (overview) return normalizeAnswer({ transcript: payload.text, overview });
    if (cfg.mock) return this.mock(payload, base);

    const headers = { Accept: 'application/json' };
    if (cfg.webhookSecret) headers['X-Ferma-Secret'] = cfg.webhookSecret;
    let body;
    if (payload.audio) {
      // multipart/form-data: the audio file + the same fields as the JSON request (context as a JSON string)
      body = new FormData();
      body.append('audio', payload.audio, 'voice.' + audioExt(payload.audio.type));
      body.append('lang', base.lang);
      body.append('today', base.today);
      body.append('context', JSON.stringify(base.context));
      body.append('history', JSON.stringify(base.history));
      body.append('pending', JSON.stringify(base.pending));
    } else {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(Object.assign({ text: payload.text }, base));
    }

    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), cfg.timeoutMs);
    let res, txt;
    try {
      res = await fetch(cfg.webhookUrl, { method: 'POST', headers, body, signal: ctl.signal });
      txt = await res.text();
    } catch (e) {
      throw chatError(e.name === 'AbortError' ? 'chat_errTimeout' : navigator.onLine === false ? 'chat_errOffline' : 'chat_errNetwork', e.message);
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 401 || res.status === 403) throw chatError('chat_errSecret', res.status + ' ' + txt.slice(0, 200));
    if (!res.ok) throw chatError('chat_errServer', res.status + ' ' + txt.slice(0, 200));
    let json;
    try { json = JSON.parse(txt); } catch (e) { throw chatError('chat_errFormat', txt.slice(0, 200)); }
    const answer = normalizeAnswer(json);
    if (mixedOverviewRequest(answer.transcript, base.today, base.context.people)) {
      return normalizeAnswer({ transcript: answer.transcript, reply: t('chat_overviewSeparate') });
    }
    const localReport = parseOverview(answer.transcript, base.today, base.context.people, convo.overview, base.context.products);
    const localTakesPriority = localReport && (
      ['payables', 'receivables', 'reservations', 'overdue'].includes(localReport.topic) ||
      (localReport.topic === 'sales' && localReport.personId)
    );
    const report = localTakesPriority ? localReport : answer.overview || localReport;
    return report ? normalizeAnswer({ transcript: answer.transcript, overview: report }) : answer;
  },

  /* ---------- Fake n8n: lets the app side work before the backend exists ----------
     Understands a few simple sentences in English and Albanian. Not the real AI. */
  async mock(payload, base) {
    await new Promise(r => setTimeout(r, payload.audio ? 1200 : 600));
    const text = payload.audio ? (base.lang === 'en' ? 'milked 14 liters this morning' : 'mola 14 litra sot në mëngjes') : payload.text;
    const s = text.toLowerCase(), date = base.today, cur = base.context.currency;
    const num = re => { const m = s.match(re); return m ? parseNum(m[1]) : null; };
    const actions = [];

    // Mock mode cannot schedule sales or reservations. A quantity in a
    // scheduling request must never become a production record.
    if (/\b(?:reserv\w*|tomorrow|weekly|every\s+(?:week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|next\s+(?:week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|nesër|neser|rezerv\w*|çdo javë|cdo jave)\b/iu.test(s)) {
      const question = t('chat_mockReservation');
      return normalizeAnswer({ transcript: text, reply: question, actions: [], unclear: [], _mock: true });
    }

    const liters = num(/(\d+(?:[.,]\d+)?)\s*(?:l\b|lit|litra|litër)/);
    if (liters != null) {
      actions.push({ type: 'milking', date, session: /evening|mbrëmje|darkë|darke/.test(s) ? 'evening' : /morning|mëngjes|mengjes/.test(s) ? 'morning' : null, liters, animalId: null });
    }
    let sold = s.match(/(?:sold|shita|shiti)\s+(\d+(?:[.,]\d+)?)\s*(bottles?|shishe|eggs?|vezë|veze)?/);
    // kilos / meat / cheese: the fake can't tell what was sold, so it asks instead of guessing bottles
    if (sold && !sold[2] && /^\s*(kg|kilo|kile|kilogram)|\b(meat|mish|cheese|djath|yogurt|kos)/.test(s.slice(sold.index + sold[0].length))) sold = null;
    const eggs = num(/(\d+)\s*(?:eggs?|vezë|veze)/);
    if (eggs != null && !(sold && /egg|vez/.test(sold[2] || ''))) actions.push({ type: 'eggs', date, count: eggs });

    const who = text.match(/(?:\bto|\bte|\bpër|\bpaid by)\s+([a-zçë]+(?:\s+[a-zçë]+)?)/i);
    const w = who ? who[1].toLowerCase() : '';
    const first = w.split(/\s+/)[0];
    const person = who ? base.context.people.find(p => p.name.toLowerCase() === w) || base.context.people.find(p => p.name.toLowerCase().split(/\s+/)[0] === first) : null;
    if (who) who[1] = who[1].replace(/\b\p{L}/gu, c => c.toUpperCase());  // "besar iseini" → "Besar Iseini" for a new buyer
    const paid = num(/(?:paid|pagoi|pagoj|dha)\s+(\d+(?:[.,]\d+)?)/);
    if (sold) {
      const a = { type: 'sale', date, item: /egg|vez/.test(sold[2] || '') ? 'eggs' : 'milk', qty: parseNum(sold[1]), price: null, cur, paid: paid || 0 };
      if (person) a.personId = person.id; else if (who) a.newPerson = who[1];
      actions.push(a);
    } else if (paid != null && who) {
      const a = { type: 'payment', date, amount: paid, cur, dir: 'in' };
      if (person) a.personId = person.id; else a.newPerson = who[1];
      actions.push(a);
    }

    const correcting = /^\s*(no|jo|nuk)\b/.test(s) && (base.pending || []).length > 0 && actions.length > 0;
    const unclear = actions.length ? [] : [t('chat_mockUnclear')];
    const reply = actions.length ? t('chat_mockReply', { n: actions.length }) : '';
    return normalizeAnswer({ transcript: text, reply, actions, unclear, replacesPrevious: correcting, _mock: true });
  },

  /* ---------- Sending ---------- */
  async submit(payload) {
    if (this.busy || this._saving) return;
    const cfg = this.config();
    let mine;
    if (payload.retryOf !== undefined) {
      mine = this.find(payload.retryOf);
      this.msgs = this.msgs.filter(m => m.id !== payload.errId);
      delete this._retry[payload.errId];
      payload = payload.payload;
    } else {
      // Do not start a fresh conversation on a timeout while a draft is active.
      if (this.msgs.length && chatMemoryStart(this.cur) === this.msgs.length &&
          Date.now() - chatLastAt(this.cur) > CHAT_NEW_AFTER_MS) { this.use(null); this.persist(); }
      mine = this.add(payload.audio
        ? { who: 'me', voice: true, secs: payload.secs || 0, text: '' }
        : { who: 'me', text: payload.text });
    }
    this.busy = true;
    const wait = this.add({ who: 'bot', status: 'waiting', text: '' });
    const convo = this.conversation([mine, wait]);
    this.render();

    try {
      const ans = await this.request(payload, convo);
      // the AI said this answer corrects the card that was waiting: retire the old one
      if (ans.replacesPrevious && convo.pendingMsg && convo.pendingMsg.status === 'pending') convo.pendingMsg.status = 'replaced';
      if (mine && mine.voice && ans.transcript) mine.text = ans.transcript;
      Object.assign(wait, {
        status: ans.actions.length ? 'pending' : 'info',
        text: ans.reply || (ans.actions.length ? t('chat_checkThis') : ''),
        transcript: ans.transcript,
        overview: ans.overview,
        actions: ans.actions,
        unclear: ans.unclear,
        mock: ans.mock,
        raw: cfg.debug ? ans.raw : undefined,
        audio: ans.audio || undefined
      });
      // a sale we don't have the stock for: if the AI did not already ask about it,
      // say it ourselves and offer the reservation (its spoken reply would be wrong)
      const shortAsk = chatShortReply(ans.actions);
      if (shortAsk && !/\?/.test(ans.reply || '')) { wait.text = shortAsk; wait.audio = undefined; }
      // the spoken reply plays by itself after a voice message; after typing, the 🔊 button plays it
      if (wait.audio && mine && mine.voice) playAudio(wait.audio);
      else if (shortAsk && !wait.audio && mine && mine.voice) speakText(wait.text);
    } catch (e) {
      this.msgs = this.msgs.filter(m => m !== wait);
      const err = this.add({ who: 'err', text: t(e.key || 'chat_errNetwork'), detail: cfg.debug ? String(e.detail || e.message || '') : '' });
      this._retry[err.id] = { retryOf: mine ? mine.id : null, errId: err.id, payload };
      if (window.console) console.warn('[chat]', e.key, e.detail || e);
    } finally {
      this.busy = false;
      this.persist();
      this.render();
    }
  },

  sendText() {
    const ta = $('#chat-input');
    const text = (ta ? ta.value : this.draft).trim();
    if (!text || this.busy || this._saving) return;
    this.draft = '';
    if (ta) ta.value = '';
    this.submit({ text });
  },

  /* ---------- Saving (Person 4's actions.js does the real work) ---------- */
  async save(id) {
    const m = this.find(id);
    if (!m || m.status !== 'pending' || this._saving) return;   // a second tap while saving does nothing
    if (this.busy) { toast(t('chat_waitFirst')); return; }
    const api = window.FermaActions;
    if (!api || typeof api.apply !== 'function') { toast(t('chat_noApply')); return; }
    this._saving = true;
    try {
      const res = await api.apply(m.actions, { source: 'chat', transcript: m.transcript || '' });
      if (res && res.ok === false) throw new Error(res.error || 'apply failed');
      m.status = 'saved';
      if (this.cur) this.cur.memoryAfterId = this.msgs[this.msgs.length - 1].id;
      Habits.note(this.askedFor(m), 1);
      if (res && typeof res.undo === 'function') this._undo[id] = res.undo;
      this.persist();
      toast(t('saved'));
      this.render();
    } catch (e) {
      if (window.console) console.error('[chat] FermaActions.apply failed', e);
      toast(t('chat_saveFailed') + (e && e.message ? ': ' + e.message : ''));
    } finally {
      this._saving = false;
    }
  },
  // the farmer's sentence that led to this card
  // (empty when that sentence only answered the helper's question, e.g. "Left ribs": not a request to suggest)
  askedFor(m) {
    const i = this.msgs.indexOf(m);
    for (let j = i - 1; j >= 0; j--) {
      if (this.msgs[j].who !== 'me') continue;
      let k = j - 1;
      while (k >= 0 && this.msgs[k].who !== 'bot') k--;
      const before = k >= 0 ? this.msgs[k] : null;
      if (before && (before.unclear || []).length) return '';
      return this.msgs[j].text || '';
    }
    return '';
  },
  cancel(id) {
    const m = this.find(id);
    if (!m || m.status !== 'pending') return;
    m.status = 'cancelled';
    this.persist();
    this.render();
  },
  async undo(id) {
    const m = this.find(id), fn = this._undo[id];
    if (!m || !fn) return;
    try {
      await fn();
      delete this._undo[id];
      m.status = 'pending';
      Habits.note(this.askedFor(m), -1);
      this.persist();
      toast(t('chat_undone'));
      this.render();
    } catch (e) { toast(t('chat_saveFailed')); }
  },

  /* ---------- Voice recording ---------- */
  async startRec() {
    if (this.rec || this.busy || this._saving) return;
    stopAudio();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { toast(t('chat_noMic')); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { toast(t('chat_micDenied')); return; }
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    const type = types.find(x => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)) || '';
    let mr;
    try { mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined); } catch (e) { stream.getTracks().forEach(tr => tr.stop()); toast(t('chat_noMic')); return; }
    const rec = this.rec = { mr, stream, chunks: [], started: Date.now(), cancelled: false };
    mr.ondataavailable = e => { if (e.data && e.data.size) rec.chunks.push(e.data); };
    mr.onstop = () => {
      stream.getTracks().forEach(tr => tr.stop());
      clearInterval(rec.tick); clearTimeout(rec.limit);
      this.rec = null;
      const ms = Date.now() - rec.started;
      const blob = new Blob(rec.chunks, { type: mr.mimeType || type || 'audio/webm' });
      if (rec.cancelled) { this.render(); return; }
      if (ms < CHAT_MIN_REC_MS || !blob.size) { toast(t('chat_tooShort')); this.render(); return; }
      this.submit({ audio: blob, secs: Math.round(ms / 1000) });
    };
    mr.start(250);
    rec.tick = setInterval(() => { const el = $('#chat-rec-time'); if (el) el.textContent = fmtSecs((Date.now() - rec.started) / 1000); }, 250);
    rec.limit = setTimeout(() => this.stopRec(), CHAT_MAX_REC_MS);
    if (navigator.vibrate) navigator.vibrate(30);
    this.render();
  },
  stopRec(cancel) {
    if (!this.rec) return;
    this.rec.cancelled = !!cancel;
    if (this.rec.mr.state !== 'inactive') this.rec.mr.stop();
  },

  /* ---------- Connection settings (this device only) ---------- */
  openSettings() {
    let o = {};
    try { o = JSON.parse(localStorage.getItem(CHAT_CFG_KEY) || '{}') || {}; } catch (e) { o = {}; }
    openForm({
      title: t('chat_connection'),
      values: { webhookUrl: o.webhookUrl || '', webhookSecret: o.webhookSecret || '', debug: !!o.debug },
      fields: [
        { key: 'info', type: 'info', render: () => esc(this.config().mock ? t('chat_modeMock') : t('chat_modeLive')) },
        { key: 'webhookUrl', label: t('chat_webhookUrl'), type: 'text', inputType: 'url', placeholder: FERMA_CONFIG.webhookUrl || 'https://….app.n8n.cloud/webhook/…', hint: t('chat_webhookHint') },
        { key: 'webhookSecret', label: t('chat_secret'), type: 'text', placeholder: FERMA_CONFIG.webhookSecret ? '••••••' : '' },
        { key: 'debug', label: t('chat_debug'), type: 'toggle' }
      ],
      onSave: v => {
        const out = { webhookUrl: (v.webhookUrl || '').trim(), webhookSecret: (v.webhookSecret || '').trim(), debug: !!v.debug };
        try { localStorage.setItem(CHAT_CFG_KEY, JSON.stringify(out)); } catch (e) { /* blocked */ }
      },
      noStore: true
    });
  },
  // empty the open conversation (it leaves History); saved records stay
  async clear() {
    if (!this.msgs.length || !this.canSwitch()) return;
    if (!(await confirmDlg(t('chat_clearAsk'), t('chat_clear'), true))) return;
    this.msgs = [];
    this.persist();
    Sheets.close();
    this.render();
  },

  /* ---------- Drawing ---------- */
  render() {
    document.body.classList.toggle('chat-rec', !!this.rec);
    if (App.route.tab === 'chat') Views.chat.render($('#view'));
  }
};

/* ---------- Helpers ---------- */
// how a card is described to the AI in history (English tags: they are for the AI, not shown to the farmer)
function cardText(m) { return (m.actions || []).map(a => describeAction(a).text).join('; '); }
function cardState(status) { return { saved: 'saved', cancelled: 'cancelled by the farmer', replaced: 'replaced by a correction' }[status] || 'waiting for Save'; }
function assistantTurn(m) {
  const parts = [m.text].concat(m.unclear || []);
  if ((m.actions || []).length) parts.push('[' + cardState(m.status) + ': ' + cardText(m) + ']');
  return parts.filter(Boolean).join(' ');
}

function chatMemoryStart(session) {
  for (let i = session.msgs.length - 1; i >= 0; i--) {
    const m = session.msgs[i];
    if (session.memoryAfterId ? m.id === session.memoryAfterId : m.status === 'saved') return i + 1;
  }
  return 0;
}

function chatLogStart(session) {
  // Preserve all unsaved context even when the visible archive exceeds the usual limit.
  return Math.min(chatMemoryStart(session), Math.max(0, session.msgs.length - CHAT_MAX_LOG));
}

function chatLastAt(s) { const m = s.msgs[s.msgs.length - 1]; return (m && m.at) || s.at || 0; }

function chatError(key, detail) { const e = new Error(detail || key); e.key = key; e.detail = detail; return e; }
function audioExt(mime) { return /mp4|m4a|aac/.test(mime || '') ? 'm4a' : /ogg/.test(mime || '') ? 'ogg' : /mpeg|mp3/.test(mime || '') ? 'mp3' : 'webm'; }
function fmtSecs(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + pad2(s % 60); }

/* Accepts the contract shape, plus what n8n often sends instead: [ {…} ], { output: {…} }, { json: {…} },
   or actions/unclear as a JSON string. Always returns { transcript, reply, actions[], unclear[], audio, raw }. */
function normalizeAnswer(json) {
  const raw = json;
  let a = Array.isArray(json) ? json[0] : json;
  if (a && typeof a === 'object' && !a.actions && !a.reply) a = a.output || a.json || a.data || a.body || a;
  if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { a = { reply: a }; } }
  a = a || {};
  const list = v => { if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = v ? [v] : []; } } return Array.isArray(v) ? v : []; };
  const actions = list(a.actions).filter(x => x && typeof x === 'object' && x.type);
  const unclear = list(a.unclear).map(x => (typeof x === 'string' ? x : x && (x.question || x.text || JSON.stringify(x)))).filter(Boolean);
  let audio = a.audioUrl || a.audio || null;
  if (audio && typeof audio === 'string' && !/^(data:|https?:|blob:)/.test(audio)) audio = 'data:' + (a.audioMime || 'audio/mpeg') + ';base64,' + audio;
  const overview = validOverview(a.overview) ? a.overview : null;
  return { overview, transcript: String(a.transcript || ''), reply: String(a.reply || ''), actions, unclear, audio, replacesPrevious: !!(a.replacesPrevious || a.replaces), mock: !!a._mock, raw };
}

let chatAudio = null;
function stopAudio() { if (chatAudio) { try { chatAudio.pause(); } catch (e) { /* gone */ } chatAudio = null; } }
function playAudio(src) {
  stopAudio();
  try { chatAudio = new Audio(src); chatAudio.play().catch(() => { /* autoplay blocked: the speaker button still works */ }); } catch (e) { /* no audio */ }
}

/* Does the reply say more than the card? A question, or a number the card doesn't show. */
function replyAddsInfo(m) {
  if (!m.text) return false;
  if ((m.unclear || []).length || /\?/.test(m.text)) return true;
  const nums = x => (x.match(/\d[\d.,]*/g) || []).map(n => n.replace(/[.,]/g, ''));   // 2.500 = 2,500 = 2500
  const onCard = new Set(nums(cardText(m)));
  return nums(m.text).some(n => !onCard.has(n));
}
const chatItemOk = item => item === 'milk' || item === 'eggs' || !!productById(item);

/* Sales on a card that ask for more than we have: { index: what is in stock }.
   Same order as FermaActions.apply: eggs collected, milkings and dairy made earlier on the card
   add to the stock, earlier sales take from it ("collected 30 eggs, sold 20" is fine). */
function chatShortSales(acts) {
  const have = {}, short = {};
  const stock = item => (item in have ? have[item] : (have[item] = itemStock(item)));
  acts.forEach((a, i) => {
    if (!a) return;
    if (a.type === 'eggs') have.eggs = stock('eggs') + num0(a.count);
    else if (a.type === 'milking') have.milk = Math.floor((stock('milk') * bottleSize() + num0(a.liters)) / bottleSize() + 1e-9);
    else if (a.type === 'dairy' && a.productId) have[a.productId] = stock(a.productId) + num0(a.qty);
    else if (a.type === 'sale') {
      const item = a.item || 'milk';
      if (!chatItemOk(item)) return;
      const left = stock(item), qty = num0(a.qty);
      if (qty > left + 1e-9) short[i] = left;
      else have[item] = left - qty;
    }
  });
  return short;
}

/* what the chat says when a sale asks for more than we have: "We only have 340 eggs… reserve instead?" */
function chatShortReply(acts) {
  const short = chatShortSales(acts || []);
  const lines = Object.keys(short).map(i => {
    const a = acts[i], info = itemInfo(a.item || 'milk'), left = short[i];
    return t('chat_notEnoughAsk', { q: qtyText(num0(a.qty), info.unit), x: info.name.toLowerCase(), n: fmtNum(left, 2), w: unitWord(info.unit, left) });
  });
  return lines.length ? lines.join(' ') + ' ' + t('chat_reserveAsk') : '';
}

/* read a reply aloud with the phone's own voice, when it has one for the app's language */
function speakText(text) {
  const synth = window.speechSynthesis;
  if (!synth || !text || typeof SpeechSynthesisUtterance !== 'function') return;
  const lang = (S().lang || 'sq') === 'en' ? 'en' : 'sq';
  const voice = synth.getVoices().find(v => (v.lang || '').toLowerCase().startsWith(lang));
  if (!voice && lang !== 'en') return;   // no Albanian voice: an English voice reading Albanian is worse than nothing
  try {
    stopAudio();
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice ? voice.lang : 'en';
    if (voice) u.voice = voice;
    synth.speak(u);
  } catch (e) { /* no speech */ }
}

/* a sale we cannot make: keep who, what, how much and the day, and turn it into a reservation */
function chatSaleToReservation(a) {
  const r = { type: 'reservation', item: a.item || 'milk', qty: a.qty, date: a.date && a.date >= D.today() ? a.date : D.today() };
  if (a.personId) r.personId = a.personId;
  else if (a.newPerson) r.newPerson = a.newPerson;
  return r;
}

/* One line of the confirmation card per action: { icon, color, text, warn } */
function describeAction(a) {
  const badPerson = !!a.personId && !personById(a.personId);   // the AI gave an id this farm does not have
  const who = () => badPerson ? '?' : a.personId ? personName(a.personId) : a.newPerson ? a.newPerson + ' (' + t('chat_newBuyer') + ')' : '';
  const day = a.date && a.date !== D.today() ? ' · ' + fmtDate(a.date, 'short') : '';
  const money = (n, c) => fmtMoney(num0(n), c || S().cur);
  const clean = s => s.replace(/\s+/g, ' ').trim();
  switch (a.type) {
    case 'milking': {
      const cow = a.animalId ? animalById(a.animalId) : null;
      return { icon: 'bottle', color: 'var(--c-milk)', text: t('chat_aMilking', { l: fmtNum(num0(a.liters)) }) + (a.session ? ' · ' + t(a.session) : '') + (cow ? ' · ' + cow.name : a.animalId ? ' · ?' : '') + day, warn: !!a.animalId && !cow };
    }
    case 'eggs':
      return { icon: 'egg', color: 'var(--c-egg)', text: t('chat_aEggs', { n: fmtNum(num0(a.count), 0) }) + day };
    case 'sale': {
      const info = itemInfo(a.item || 'milk');
      const price = a.price != null ? a.price : info.price;
      const total = num0(a.qty) * num0(price);
      let s = clean(t(who() ? 'chat_aSale' : 'chat_aSaleCash', { q: qtyText(num0(a.qty), info.unit), what: info.kind === 'dairy' ? info.name : '', who: who() }));
      if (total) s += ' · ' + money(total, a.price != null ? a.cur : info.cur);
      if (num0(a.paid)) s += ' · ' + t('chat_aPaid', { m: money(a.paid, a.cur) });
      return { icon: info.icon, color: info.color, text: s + day, warn: badPerson || !chatItemOk(a.item || 'milk') };
    }
    case 'payment':
      return { icon: 'coin', color: 'var(--good)', text: t(a.dir === 'out' ? 'chat_aPayOut' : 'chat_aPayIn', { who: who() || '—', m: money(a.amount, a.cur) }) + day, warn: badPerson || (!a.personId && !a.newPerson) };
    case 'dairy': {
      const p = productById(a.productId);
      return { icon: 'cheese', color: 'var(--c-dairy)', text: t('chat_aDairy', { q: qtyText(num0(a.qty), p ? p.unit : 'kg'), what: p ? productName(p) : '?' }) + (num0(a.milkUsed) ? ' · ' + fmtNum(num0(a.milkUsed)) + ' L' : '') + day, warn: !p };
    }
    case 'feed': {
      const kind = L['feed_' + a.kind] ? t('feed_' + a.kind) : (a.kind || '');
      const unit = a.unit && LN['unit_' + a.unit] ? tn('unit_' + a.unit, num0(a.qty)) : (a.unit || '');
      return { icon: 'wheat', color: 'var(--c-feed)', text: clean(t('chat_aFeed', { q: a.qty ? fmtNum(num0(a.qty)) + ' ' + unit : '', what: kind })) + (num0(a.total) ? ' · ' + money(a.total, a.cur) : '') + (a.supplier ? ' · ' + a.supplier : '') + day };
    }
    case 'expense':
    case 'income':
      return { icon: 'wallet', color: a.type === 'expense' ? 'var(--c-exp)' : 'var(--c-inc)', text: t(a.type === 'expense' ? 'chat_aExpense' : 'chat_aIncome') + ': ' + (a.title || '') + ' · ' + money(a.amount, a.cur) + day };
    case 'note':
      return { icon: 'note', color: 'var(--c-note)', text: t('chat_aNote') + ': ' + (a.title || '') + day };
    // ---- added with Person 3's expanded schema
    case 'slaughter': {
      const an = a.animalId ? animalById(a.animalId) : null;
      const name = an ? an.name : a.animalId ? '?' : (a.name || '');
      return { icon: 'meat', color: 'var(--c-bull)', text: t('chat_aSlaughter', { name }) + (num0(a.meatKg) ? ' · ' + fmtNum(num0(a.meatKg)) + ' kg' : num0(a.liveKg) ? ' · ' + fmtNum(num0(a.liveKg)) + ' kg' : '') + (num0(a.cost) ? ' · ' + money(a.cost, a.cur) : '') + day, warn: !!a.animalId && !an };
    }
    case 'meatSale':
    case 'meatKept': {
      const b = byId('butchers', a.butcherId);
      const part = typeof meatPieceName === 'function' ? meatPieceName(a.part || 'other', a.side && a.side !== 'both' ? a.side : '', a.partOther) : (a.part || '');
      const from = b ? ' · ' + butcherName(b) : ' · ?';
      if (a.type === 'meatKept') return { icon: 'meat', color: 'var(--c-bull)', text: t('chat_aMeatKept', { part, kg: fmtNum(num0(a.kg)) }) + from + day, warn: !b };
      let txt = t(who() ? 'chat_aMeatSale' : 'chat_aMeatSaleCash', { part, kg: fmtNum(num0(a.kg)), who: who() });
      if (num0(a.pricePerKg)) txt += ' · ' + money(num0(a.kg) * num0(a.pricePerKg), a.cur);
      if (num0(a.paid)) txt += ' · ' + t('chat_aPaid', { m: money(a.paid, a.cur) });
      return { icon: 'meat', color: 'var(--c-bull)', text: txt + from + day, warn: !b || badPerson };
    }
    case 'sickness': {
      const an = animalById(a.animalId);
      return { icon: 'thermo', color: 'var(--c-sick)', text: t('chat_aSick', { name: an ? an.name : '?', what: a.what || '' }) + day, warn: !an };
    }
    case 'breeding': {
      const an = animalById(a.animalId);
      const bull = a.bullId ? animalById(a.bullId) : null;
      return { icon: 'heart', color: 'var(--c-breed)', text: t('chat_aBreeding', { name: an ? an.name : '?' }) + (a.method === 'ai' ? ' · ' + t('chat_ai') : bull ? ' · ' + bull.name : a.bullId ? ' · ?' : '') + day, warn: !an || (!!a.bullId && !bull) };
    }
    case 'vet': {
      const an = a.animalId ? animalById(a.animalId) : null;
      return { icon: 'cross', color: 'var(--c-vet)', text: t('vet_' + (a.kind || 'visit')) + ': ' + (a.what || '') + (an ? ' · ' + an.name : '') + (num0(a.cost) ? ' · ' + money(a.cost, a.cur) : '') + day, warn: !!a.animalId && !an };
    }
    case 'reservation': {
      const info = itemInfo(a.item || 'milk');
      const dates = a.repeatMonths == null ? null : weeklyReservationDates(a.date, a.repeatMonths);
      const series = dates?.length ? ' · ' + t('chat_weeklyReservation', {
        n: dates.length, end: fmtDate(dates[dates.length - 1], 'short')
      }) : '';
      return { icon: info.icon, color: 'var(--c-res)', text: clean(t('chat_aReserve', { who: who() || '—', q: qtyText(num0(a.qty), info.unit), what: info.kind === 'dairy' ? info.name : '' })) + ' · ' + fmtDate(a.date, 'short') + series, warn: badPerson || (!a.personId && !a.newPerson) || !chatItemOk(a.item || 'milk') || (dates !== null && !dates.length) };
    }
    case 'stockCount': {
      const info = itemInfo(a.item || 'milk');
      return { icon: info.icon, color: info.color, text: clean(t('chat_aStock', { q: qtyText(num0(a.qty), info.unit), what: info.kind === 'dairy' ? info.name : '' })) + day, warn: !chatItemOk(a.item || 'milk') };
    }
    case 'animal':
      return { icon: 'cow', color: 'var(--c-bull)', text: t('chat_aAnimal', { type: t('type_' + (a.animalType || 'cow')).toLowerCase(), name: a.name || '' }) + (a.tag ? ' · ' + a.tag : '') + (a.purchaseCost != null ? ' · ' + t('chat_fPurchaseCost') + ': ' + money(a.purchaseCost, a.cur) : '') + (a.purchaseDue != null ? ' · ' + t('chat_fPurchaseDue') + ': ' + money(a.purchaseDue, a.cur) + ' · ' + (who() || '—') : ''), warn: (!!a.motherId && !animalById(a.motherId)) || (!!a.fatherId && !animalById(a.fatherId)) };
    case 'flockCount':
      return { icon: 'hen', color: 'var(--c-egg)', text: t('chat_aFlock', { h: fmtNum(num0(a.hens), 0), r: fmtNum(num0(a.roosters), 0) }) };
    case 'person':
      return { icon: 'user', color: 'var(--c-inc)', text: t('chat_aPerson', { name: a.name || '' }) + (a.phone ? ' · ' + a.phone : '') };
    case 'priceChange': {
      if (!chatItemOk(a.item)) return { icon: 'coin', color: 'var(--danger)', text: t('fa_unknownProduct'), warn: true };
      const info = itemInfo(a.item);
      return { icon: info.icon, color: info.color, text: t('chat_aPriceChange', {
        item: info.name, price: money(a.price, a.cur), unit: unitWord(info.unit, 1)
      }), warn: !(num0(a.price) > 0) };
    }
    case 'product':
      return { icon: 'cheese', color: 'var(--c-dairy)', text: t('chat_aProduct', { name: a.name || '' }) + ' · ' + (a.unit || 'kg') + (num0(a.price) ? ' · ' + money(a.price, a.cur) : '') };
    default:
      return { icon: 'info', color: 'var(--danger)', text: t('chat_aUnknown') + ': ' + JSON.stringify(a), warn: true };
  }
}

/* Habits: how often the farmer saved the same kind of request, kept on this device apart from the chat
   log (clearing the chat keeps them). Numbers don't count, so "sold 6 bottles to Agim" and
   "sold 4 bottles to Agim" are the same request; the suggestion uses the latest wording.
   A request only becomes a suggestion once it was saved HABIT_MIN times, so one-off sentences never show. */
const HABITS_KEY = 'ferma-chat-habits', HABIT_MIN = 3, HABIT_MAX_LEN = 60;
const Habits = {
  key(text) { return text.toLowerCase().replace(/\d+(?:[.,]\d+)?/g, '#').replace(/[^\p{L}#\s]/gu, ' ').replace(/\s+/g, ' ').trim(); },
  // corrections ("no, 12 liters") and one-word answers to the helper's questions ("Bardha") are not requests
  counts(text) { return text.split(' ').length >= 2 && !/^(no|not|jo|nuk|ne)\b/i.test(text); },
  all() {
    try {
      const raw = localStorage.getItem(HABITS_KEY);
      if (raw) return JSON.parse(raw) || {};
    } catch (e) { return {}; }
    // first time: learn from the chat history already on the device
    const h = {};
    (Chat.sessions.length ? Chat.sessions.map(s => s.msgs) : [Chat.msgs]).forEach(msgs => msgs.forEach((m, i) => { const next = msgs[i + 1]; if (m.who === 'me' && m.text && next && next.status === 'saved') this._bump(h, m.text, 1); }));
    this._write(h);
    return h;
  },
  _bump(h, text, step) {
    text = String(text || '').replace(/\s+/g, ' ').trim();
    if (!text || !this.counts(text)) return;
    const k = this.key(text), x = h[k] || { n: 0, text, at: 0 };
    x.n = Math.max(0, x.n + step);
    if (step > 0) { if (x.text !== text) x.prev = x.text; x.text = text; x.at = Date.now(); }
    else if (x.text === text && x.prev) { x.text = x.prev; delete x.prev; }  // undo: back to the wording before
    if (x.n) h[k] = x; else delete h[k];
  },
  _write(h) { try { localStorage.setItem(HABITS_KEY, JSON.stringify(h)); } catch (e) { /* storage full or blocked */ } },
  note(text, step) { const h = this.all(); this._bump(h, text, step); this._write(h); },
  top(n) {
    return Object.values(this.all()).filter(x => x.n >= HABIT_MIN && x.text.length <= HABIT_MAX_LEN)
      .sort((a, b) => b.n - a.n || b.at - a.at).slice(0, n).map(x => x.text);
  }
};

/* Suggestions to start from, built from this farm's own data (usual liters, regular buyers and what
   they usually take, who owes money) and from what the farmer says often (Habits).
   Tapping one only fills the box, with the first number selected, so it can be changed before sending. */
function chatSuggestions() {
  const st = Store.state, out = [];
  // skip near-copies: "Sold 7 bottles to Agim, paid 420" after the habit "sold 7 bottles to agim"
  const same = (a, b) => { const x = Habits.key(a), y = Habits.key(b); return x.startsWith(y) || y.startsWith(x); };
  const add = x => { x = String(x || '').replace(/\s+/g, ' ').trim(); if (x && !out.some(o => same(o, x))) out.push(x); };
  const first = name => String(name || '').split(/[\s(]/)[0];
  const newest = list => list.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  // what the farmer says often (saved at least HABIT_MIN times), most frequent first
  Habits.top(2).forEach(add);

  // milking for this time of day, with the usual amount
  const session = new Date().getHours() < 14 ? 'morning' : 'evening';
  const milks = newest(st.events.filter(e => e.type === 'milking' && e.liters > 0));
  const lastM = milks.find(e => e.session === session) || milks[0];
  add(t('sug_milk', { l: fmtNum(lastM ? Math.round(lastM.liters * 2) / 2 : 10, 1), s: t('sug_' + session) }));

  // regular buyers (last 60 days) and what they usually take
  const since = D.add(D.today(), -60), count = {}, last = {};
  for (const e of st.ledger) {
    if (!isSale(e) || !e.personId || e.date < since || !personById(e.personId)) continue;
    count[e.personId] = (count[e.personId] || 0) + 1;
    if (!last[e.personId] || e.date >= last[e.personId].date) last[e.personId] = e;
  }
  Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 2).forEach(pid => {
    const e = last[pid], info = itemInfo(e.item), who = first(personName(pid));
    const m = (e.cur || S().cur) === S().cur ? saleTotal(e) : 0;   // "paid 420" only in the farm's own currency
    if (info.kind === 'milk') add(t(m ? 'sug_saleMilkPaid' : 'sug_saleMilk', { q: String(Math.round(e.qty || 1)), who, m: String(Math.round(m)) }));
    else add(t('sug_saleOther', { q: qtyText(e.qty || 1, info.unit), what: info.kind === 'dairy' ? info.name.toLowerCase() : '', who }));
  });

  // eggs, with the usual count
  if (typeof hasChickens === 'function' && hasChickens()) {
    const le = newest(st.events.filter(e => e.type === 'eggs' && e.count > 0))[0];
    add(t('sug_eggs', { n: le ? le.count : 20 }));
  }

  // the person who owes the most pays part of it
  const debtor = st.people.map(p => ({ p, b: personBalance(p.id) })).filter(x => x.b > 0).sort((a, b) => b.b - a.b)[0];
  // plain digits in amounts: '12.800' could be read as 12.8
  const step = S().cur === 'EUR' ? 5 : 100;   // about half of the debt, rounded: 100s of denars, 5s of euros
  if (debtor) add(t('sug_pay', { who: first(debtor.p.name), m: String(Math.max(step, Math.floor(debtor.b / 2 / step) * step)) }));

  // dairy made, like last time
  const ld = newest(st.dairy)[0], prod = ld && productById(ld.productId);
  if (prod) add(t('sug_dairy', { q: qtyText(ld.qty || 1, prod.unit), what: productName(prod).toLowerCase() }));

  if (out.length < 3) [t('chat_ex1'), t('chat_ex2'), t('chat_ex3')].forEach(add);
  return out.slice(0, 6);
}

/* Fix one line of the confirmation card before saving: a small form with that action's fields.
   Removing the last line cancels the card. Nothing touches the farm data until "Yes, save". */
function itemOptions(current) {
  return [{ value: 'milk', label: t('item_milk') }, { value: 'eggs', label: t('item_eggs') }]
    .concat(Store.state.products.filter(p => p.active !== false || p.id === current).map(p => ({ value: p.id, label: productName(p) })));
}

function editChatAction(msgId, i) {
  const m = Chat.find(msgId), a = m && m.actions && m.actions[i];
  if (!a || m.status !== 'pending') return;
  const v = Object.assign({}, a);
  const byName = (x, y) => (x.name || '').localeCompare(y.name || '');
  const choose = [{ value: '', label: t('choose') }];
  const animalOptions = (types, empty) => [{ value: '', label: empty || t('choose') }].concat(activeAnimals(types).map(c => ({ value: c.id, label: c.name })));
  // ids the farm doesn't have are cleared, so the farmer picks again instead of saving a wrong one
  const keepAnimal = k => { if (v[k] && !animalById(v[k])) v[k] = ''; };

  // who: a person, a new person, or (for sales) nobody = cash
  const cashOk = a.type === 'sale' || a.type === 'meatSale';
  const needsWho = a.type === 'payment' || a.type === 'reservation';
  const people = [{ value: '', label: cashOk ? t('cashSale') : t('choosePerson') }]
    .concat(Store.state.people.slice().sort(byName).map(p => ({ value: p.id, label: p.name })))
    .concat([{ value: '__new', label: '+ ' + t('newPerson') }]);
  v.who = a.newPerson ? '__new' : (a.personId && personById(a.personId) ? a.personId : '');
  v.newName = a.newPerson || '';
  const whoFields = [
    { key: 'who', label: t('chat_fWho'), type: 'select', options: people, required: needsWho },
    { key: 'newName', label: t('personName'), type: 'text', show: x => x.who === '__new' }
  ];
  const cur = { key: 'cur', label: t('currency'), type: 'cur' };
  if (!v.cur) v.cur = S().cur;
  const itemSelect = () => {
    if (!chatItemOk(v.item || 'milk')) v.item = '';
    else if (!v.item) v.item = 'milk';
    return { key: 'item', label: t('chat_fWhat'), type: 'select', required: true, options: (v.item ? [] : choose).concat(itemOptions(v.item)) };
  };

  let fields;
  switch (a.type) {
    case 'milking':
      keepAnimal('animalId');
      if (v.session !== 'morning' && v.session !== 'evening') v.session = '';
      fields = [
        { key: 'liters', label: t('chat_fLiters'), type: 'number', unit: 'L', required: true, positive: true },
        { key: 'session', label: t('when'), type: 'seg', options: [{ value: '', label: t('chat_wholeDay') }, { value: 'morning', label: t('morning') }, { value: 'evening', label: t('evening') }] },
        { key: 'animalId', label: t('chat_fCow'), type: 'select', options: animalOptions(['cow'], t('allCows')) }
      ];
      break;
    case 'eggs':
      fields = [{ key: 'count', label: t('chat_fCount'), type: 'number', required: true, positive: true }];
      break;
    case 'sale':
      fields = [
        itemSelect(),
        { key: 'qty', label: t('chat_fQty'), type: 'number', required: true, positive: true, unit: x => unitWord(itemInfo(x.item || 'milk').unit, 2) },
        ...whoFields,
        { key: 'price', label: t('chat_fPrice'), type: 'money', hint: t('chat_fPriceHint') },
        { key: 'paid', label: t('chat_fPaid'), type: 'money' },
        cur
      ];
      break;
    case 'payment':
      fields = [...whoFields,
        { key: 'amount', label: t('amount'), type: 'money', required: true, positive: true },
        { key: 'dir', label: t('chat_fDir'), type: 'seg', options: [{ value: 'in', label: t('chat_fDirIn') }, { value: 'out', label: t('chat_fDirOut') }] },
        cur];
      if (!v.dir) v.dir = 'in';
      break;
    case 'dairy':
      if (!productById(v.productId)) v.productId = '';
      fields = [
        { key: 'productId', label: t('chat_fWhat'), type: 'select', required: true, options: (v.productId ? [] : choose).concat(Store.state.products.filter(p => p.active !== false || p.id === v.productId).map(p => ({ value: p.id, label: productName(p) }))) },
        { key: 'qty', label: t('chat_fQty'), type: 'number', required: true, positive: true },
        { key: 'milkUsed', label: t('chat_fMilkUsed'), type: 'number', unit: 'L' }
      ];
      break;
    case 'feed': {
      // kind and unit as the Feed form knows them; anything else is "other" with its own name
      const k = String(v.kind || '').toLowerCase();
      if (!FEED_TYPES.includes(k) || k === 'other') { v.kindOther = v.kindOther || (k === 'other' ? '' : v.kind || ''); v.kind = 'other'; } else v.kind = k;
      let u = String(v.unit || '').toLowerCase().replace(/s$/, '');
      u = { ton: 't', tonne: 't', kilo: 'kg', kilogram: 'kg', bag: 'sack' }[u] || u;
      v.unit = FEED_UNITS.includes(u) ? u : 'kg';
      v.paid = v.paid !== false;
      fields = [
        { key: 'kind', label: t('whatFeed'), type: 'select', options: FEED_TYPES.map(x => ({ value: x, label: t('feed_' + x) })) },
        { key: 'kindOther', label: t('name'), type: 'text', show: x => x.kind === 'other', required: true },
        { key: 'qty', label: t('chat_fQty'), type: 'number' },
        { key: 'unit', label: t('unit'), type: 'seg', options: FEED_UNITS.map(x => ({ value: x, label: tn('unit_' + x, 2) })) },
        { key: 'total', label: t('total'), type: 'money' }, cur,
        { key: 'supplier', label: t('boughtFrom'), type: 'text' },
        { key: 'paid', label: t('alreadyPaid'), type: 'toggle' }
      ];
      break;
    }
    case 'expense':
    case 'income':
      fields = [{ key: 'title', label: t('chat_fTitle'), type: 'text', required: true }, { key: 'amount', label: t('amount'), type: 'money', required: true, positive: true }, cur];
      break;
    case 'note':
      fields = [{ key: 'title', label: t('chat_fTitle'), type: 'textarea', required: true }];
      break;
    case 'slaughter':
      keepAnimal('animalId');
      fields = [
        { key: 'animalId', label: t('chat_fAnimal'), type: 'select', options: animalOptions(null, t('chat_notInList')) },
        { key: 'name', label: t('name'), type: 'text', show: x => !x.animalId },
        { key: 'liveKg', label: t('chat_fLiveKg'), type: 'number', unit: 'kg' },
        { key: 'meatKg', label: t('chat_fMeatKg'), type: 'number', unit: 'kg' },
        { key: 'cost', label: t('chat_fCost'), type: 'money' }, cur];
      break;
    case 'meatSale':
    case 'meatKept': {
      // which slaughtered animal, which part and side: the save checks what is still free
      if (!byId('butchers', v.butcherId)) v.butcherId = '';
      if (!MEAT_PARTS.includes(v.part)) v.part = 'other';
      if (!['L', 'R', 'both'].includes(v.side)) v.side = '';
      const bOf = x => byId('butchers', x.butcherId);
      const butchers = Store.state.butchers.slice().sort((x, y) => (x.date < y.date ? 1 : -1)).map(b => ({ value: b.id, label: butcherName(b) + ' · ' + fmtDate(b.date, 'short') }));
      fields = [
        { key: 'butcherId', label: t('chat_fFromAnimal'), type: 'select', required: true, options: (v.butcherId ? [] : choose).concat(butchers) },
        { key: 'part', label: t('whichPart'), type: 'select', options: MEAT_PARTS.map(x => ({ value: x, label: t('part_' + x) })) },
        { key: 'partOther', label: t('partNameLabel'), type: 'text', show: x => x.part === 'other' },
        { key: 'side', label: t('whichSide'), type: 'seg', show: x => MEAT_PAIRED.includes(x.part), options: ['L', 'R', 'both'].map(x => ({ value: x, label: t('side_' + x) })) },
        { key: 'basis', label: t('soldBy'), type: 'seg', show: x => !!MEAT_BY_WEIGHT[x.part] && !!bOf(x) && bOf(x).liveKg > 0, options: [{ value: 'live', label: t('byLive') }, { value: 'meat', label: t('byMeat') }] },
        { key: 'kg', label: t('chat_fKg'), type: 'number', unit: 'kg', required: true, positive: true }];
      if (a.type === 'meatSale') fields.push({ key: 'pricePerKg', label: t('chat_fPricePerKg'), type: 'money', required: true, positive: true }, ...whoFields, { key: 'paid', label: t('chat_fPaid'), type: 'money' }, cur);
      break;
    }
    case 'sickness':
      keepAnimal('animalId');
      fields = [{ key: 'animalId', label: t('chat_fAnimal'), type: 'select', required: true, options: animalOptions(null) },
        { key: 'what', label: t('chat_fWhatWrong'), type: 'text', required: true }];
      break;
    case 'breeding':
      keepAnimal('animalId'); keepAnimal('bullId');
      if (v.method !== 'ai') v.method = 'natural';
      fields = [
        { key: 'animalId', label: t('chat_fAnimal'), type: 'select', required: true, options: animalOptions(['cow', 'calf']) },
        { key: 'method', label: t('how'), type: 'seg', options: [{ value: 'natural', label: t('method_natural') }, { value: 'ai', label: t('method_ai') }] },
        { key: 'bullId', label: t('whichBull'), type: 'select', show: x => x.method === 'natural', options: animalOptions(['bull'], t('notKnown')) }];
      break;
    case 'vet':
      keepAnimal('animalId');
      if (!v.kind) v.kind = 'visit';
      fields = [
        { key: 'kind', label: t('chat_fWhat'), type: 'seg', options: ['visit', 'med', 'vaccine'].map(k => ({ value: k, label: t('vet_' + k) })) },
        { key: 'animalId', label: t('chat_fAnimal'), type: 'select', options: animalOptions(null, t('wholeHerd')) },
        { key: 'what', label: t('chat_fTitle'), type: 'text', required: true },
        { key: 'cost', label: t('chat_fCost'), type: 'money' }, cur];
      break;
    case 'reservation':
    case 'stockCount':
      fields = [itemSelect(), { key: 'qty', label: t('chat_fQty'), type: 'number', required: true, unit: x => unitWord(itemInfo(x.item || 'milk').unit, 2) }];
      if (a.type === 'reservation') fields.push(
        ...whoFields,
        { key: 'date', label: t('chat_fForDay'), type: 'date', required: true, future: true },
        { key: 'repeatMonths', label: t('chat_repeatMonths'), type: 'number', positive: true }
      );
      break;
    case 'animal':
      keepAnimal('motherId'); keepAnimal('fatherId');
      fields = [
        { key: 'animalType', label: t('chat_fWhat'), type: 'seg', options: ['cow', 'bull', 'calf'].map(k => ({ value: k, label: t('type_' + k) })) },
        { key: 'name', label: t('name'), type: 'text', required: true },
        { key: 'tag', label: t('chat_fTag'), type: 'text' },
        { key: 'motherId', label: t('mother'), type: 'select', options: animalOptions(['cow'], t('notKnown')) },
        { key: 'purchaseCost', label: t('chat_fPurchaseCost'), type: 'money', positive: true },
        { key: 'purchaseDue', label: t('chat_fPurchaseDue'), type: 'money', positive: true },
        { ...whoFields[0], label: t('chat_fPurchaseSeller'), show: x => num0(x.purchaseDue) > 0 },
        { ...whoFields[1], show: x => num0(x.purchaseDue) > 0 && x.who === '__new' },
        { ...cur, show: x => num0(x.purchaseCost) > 0 || num0(x.purchaseDue) > 0 }];
      break;
    case 'flockCount':
      fields = [{ key: 'hens', label: t('chat_fHens'), type: 'number', required: true }, { key: 'roosters', label: t('chat_fRoosters'), type: 'number', required: true }];
      break;
    case 'person':
      fields = [{ key: 'name', label: t('name'), type: 'text', required: true }, { key: 'phone', label: t('chat_fPhone'), type: 'text' }];
      break;
    case 'priceChange':
      fields = [itemSelect(), { key: 'price', label: t('chat_fPrice'), type: 'money', required: true, positive: true }, cur];
      break;
    case 'product':
      fields = [
        { key: 'name', label: t('name'), type: 'text', required: true },
        { key: 'unit', label: t('chat_fUnit'), type: 'seg', options: ['kg', 'L', 'pc', 'jar'].map(u => ({ value: u, label: u === 'pc' ? tn('piece', 2) : u === 'jar' ? tn('jar', 2) : u })) },
        { key: 'price', label: t('chat_fPrice'), type: 'money' }, cur];
      break;
    default:
      fields = [];
  }
  if (a.type !== 'priceChange' && !fields.some(f => f.key === 'date')) fields.push({ key: 'date', label: t('date'), type: 'date', required: true, future: a.type === 'note' });
  if (!D.valid(v.date)) v.date = D.today();

  openForm({
    title: describeAction(a).text,
    values: v,
    fields,
    saveLabel: t('chat_apply'),
    savedMsg: t('chat_changed'),
    deleteMsg: t('chat_removeAsk'),
    noStore: true,   // only the card changes; the farm data waits for "Yes, save"
    validate: out => {
      if (a.type === 'animal' && num0(out.purchaseDue) > 0 && !out.who) return t('fillRequired');
      if (fields.some(f => f.key === 'who') && out.who === '__new' && !(out.newName || '').trim()) return t('fillRequired');
      if (a.type === 'slaughter' && !out.animalId && !(out.name || '').trim()) return t('fillRequired');
      return null;
    },
    onSave: out => {
      const na = Object.assign({}, a);
      for (const f of fields) if (f.key !== 'who' && f.key !== 'newName') na[f.key] = out[f.key] === '' ? null : out[f.key];
      if (fields.some(f => f.key === 'who')) {
        delete na.personId; delete na.newPerson;
        if (out.who === '__new') na.newPerson = (out.newName || '').trim();
        else if (out.who) na.personId = out.who;
      }
      for (const k of ['animalId', 'bullId', 'motherId', 'fatherId']) if (k in na && !na[k]) delete na[k];
      if (na.fatherId && !animalById(na.fatherId)) delete na.fatherId;   // no field for it: drop a wrong id
      if (a.type === 'milking' && !na.session) delete na.session;
      if (a.type === 'feed') { if (na.kind === 'other') { na.kind = (na.kindOther || '').trim() || 'other'; } delete na.kindOther; }
      if (!MEAT_PAIRED.includes(na.part)) delete na.side;
      m.actions[i] = na;
      Chat.persist();
    },
    onDelete: () => {
      m.actions.splice(i, 1);
      if (!m.actions.length) m.status = 'cancelled';
      Chat.persist();
    }
  });
}

function chatBubble(m) {
  if (m.who === 'me') {
    const body = m.voice ? icon('mic') + '<span>' + (m.text ? esc(m.text) : '<i>' + esc(t('chat_voiceMsg')) + ' · ' + fmtSecs(m.secs || 0) + '</i>') + '</span>' : esc(m.text);
    return m.text
      ? '<button type="button" class="msg me' + (m.voice ? ' voice' : '') + '" data-act="chat.reuse" data-id="' + m.id + '" title="' + esc(t('chat_tapToEdit')) + '">' + body + '</button>'
      : '<div class="msg me voice">' + body + '</div>';
  }
  if (m.who === 'err') {
    return '<div class="msg err">' + icon('info') + '<div><p>' + esc(m.text) + '</p>' + (m.detail ? '<code>' + esc(m.detail) + '</code>' : '') +
      (Chat._retry[m.id] ? '<button class="btn small" data-act="chat.retry" data-id="' + m.id + '">' + icon('refresh') + '<span>' + esc(t('chat_retry')) + '</span></button>' : '') + '</div></div>';
  }
  if (m.status === 'waiting') return '<div class="msg bot waiting" role="status" aria-label="' + esc(t('chat_thinking')) + '"><i></i><i></i><i></i></div>';

  if (m.overview) return renderOverview(m.overview);

  let html = '';
  // the card already shows what was understood: hide the reply only when it adds nothing (P1),
  // keep it for questions and for extra facts like "you have 18 bottles in stock"
  const cardSaysIt = (m.actions || []).length > 0 && !replyAddsInfo(m);
  if ((m.text && !cardSaysIt) || m.audio) {
    html += '<div class="msg bot' + (cardSaysIt ? ' audio-only' : '') + '">' + (m.text && !cardSaysIt ? '<p>' + esc(m.text) + '</p>' : '') +
      (m.audio ? '<button class="iconbtn speak" data-act="chat.play" data-id="' + m.id + '" aria-label="' + esc(t('chat_listen')) + '">' + icon('speaker') + '</button>' : '') + '</div>';
  }

  const acts = m.actions || [], unclear = m.unclear || [];
  if (acts.length || unclear.length) {
    html += '<div class="confirm-card ' + (m.status || '') + '">';
    if (acts.length) {
      const head = { saved: 'chat_savedTitle', cancelled: 'chat_cancelledTitle', replaced: 'chat_replacedTitle' }[m.status] || 'chat_willSave';
      const editable = m.status === 'pending';
      const short = editable ? chatShortSales(acts) : {};
      html += '<h3>' + esc(t(head)) + '</h3><ul>' + acts.map((a, i) => {
        const d = describeAction(a);
        const inner = '<span class="act-ic" style="--c:' + d.color + '">' + icon(d.icon) + '</span><span class="act-txt">' + esc(d.text) + '</span>';
        return '<li' + (d.warn || i in short ? ' class="warn"' : '') + '>' + (editable
          ? '<button type="button" class="act-line" data-act="chat.edit" data-id="' + m.id + '" data-i="' + i + '" aria-label="' + esc(t('edit') + ': ' + d.text) + '">' + inner + icon('edit', 'act-edit') + '</button>'
          : inner) + '</li>';
      }).join('') + '</ul>';
      // not enough in stock: we cannot sell it, but it can be reserved for when we have it
      for (const i of Object.keys(short)) {
        const a = acts[i], info = itemInfo(a.item || 'milk'), left = short[i];
        html += '<div class="unclear short">' + icon('info') + '<div><p>' + esc(t('chat_notEnoughStock', {
          q: qtyText(num0(a.qty), info.unit), x: info.name.toLowerCase(), n: fmtNum(left, 2), w: unitWord(info.unit, left)
        })) + '</p><button class="btn small" data-act="chat.reserveInstead" data-id="' + m.id + '" data-i="' + i + '">' + icon('calendar') + '<span>' + esc(t('chat_reserveInstead')) + '</span></button></div></div>';
      }
    }
    if (unclear.length) html += '<div class="unclear">' + icon('info') + '<div><b>' + esc(t('chat_unclearTitle')) + '</b>' + unclear.map(u => '<p>' + esc(u) + '</p>').join('') + '</div></div>';
    if (m.status === 'pending') {
      const blocked = Object.keys(chatShortSales(acts)).length > 0;   // fix or reserve the short sale first
      html += '<div class="confirm-btns"><button class="btn" data-act="chat.cancel" data-id="' + m.id + '">' + icon('x') + '<span>' + esc(t('cancel')) + '</span></button>' +
        '<button class="btn primary grow" data-act="chat.save" data-id="' + m.id + '"' + (blocked ? ' disabled' : '') + '>' + icon('check') + '<span>' + esc(t('chat_saveAll')) + '</span></button></div>';
    } else if (m.status === 'saved' && Chat._undo[m.id]) {
      html += '<div class="confirm-btns"><button class="btn small" data-act="chat.undo" data-id="' + m.id + '">' + icon('undo') + '<span>' + esc(t('chat_undo')) + '</span></button></div>';
    }
    html += '</div>';
  }
  if (m.raw) html += '<details class="raw"><summary>' + esc(t('chat_raw')) + '</summary><pre>' + esc(JSON.stringify(m.raw, null, 2)) + '</pre></details>';
  return html;
}

Views.chat = {
  title: () => t('nav_chat'),
  render(el) {
    Chat.load();
    const cfg = Chat.config(), rec = Chat.rec;
    const sugs = chatSuggestions();
    const sugBtn = x => '<button type="button" class="chip" data-act="chat.fill" data-text="' + esc(x) + '">' + esc(x) + '</button>';

    let html = '<div class="chat">';
    html += '<div class="chat-status"><span class="badge ' + (cfg.mock ? 'warn' : 'soft') + '">' + esc(cfg.mock ? t('chat_badgeMock') : t('chat_badgeLive')) + '</span>' +
      '<span class="chat-tools">' +
      '<button class="iconbtn" data-act="chat.history" aria-label="' + esc(t('chat_history')) + '" title="' + esc(t('chat_history')) + '">' + icon('history') + (Chat.sessions.length > 1 ? '<i class="tool-n">' + Chat.sessions.length + '</i>' : '') + '</button>' +
      '<button class="iconbtn" data-act="chat.new" aria-label="' + esc(t('chat_new')) + '" title="' + esc(t('chat_new')) + '"' + (Chat.msgs.length ? '' : ' disabled') + '>' + icon('newChat') + '</button>' +
      '<button class="iconbtn" data-act="chat.settings" aria-label="' + esc(t('chat_connection')) + '" title="' + esc(t('chat_connection')) + '">' + icon('settings') + '</button></span></div>';

    // a card in another conversation still waits for Save: don't let it be forgotten
    const elsewhere = Chat.sessions.filter(s => s !== Chat.cur && s.msgs.some(m => m.status === 'pending'))[0];
    if (elsewhere) {
      const d = D.fmt(new Date(chatLastAt(elsewhere)));
      html += '<button type="button" class="chat-elsewhere" data-act="chat.openSession" data-id="' + elsewhere.id + '">' + icon('info') +
        '<span>' + esc(t('chat_pendingElsewhere', { d: d === D.today() ? t('today').toLowerCase() : d === D.add(D.today(), -1) ? t('chat_yesterday').toLowerCase() : fmtDate(d, 'short') })) + '</span><b>' + esc(t('chat_open')) + '</b></button>';
    }

    html += '<div class="chat-log" aria-live="polite">';
    if (!Chat.msgs.length) {
      html += '<div class="chat-hello"><span class="chat-hello-ic">' + icon('mic') + '</span><h2>' + esc(t('chat_helloTitle')) + '</h2><p>' + esc(t('chat_helloText')) + '</p>' +
        '<p class="chat-sug-title">' + esc(t('chat_sugTitle')) + '</p><div class="chat-examples">' + sugs.map(sugBtn).join('') + '</div></div>';
    } else {
      let lastDay = '';
      for (const m of Chat.msgs) {
        const day = D.fmt(new Date(m.at || Date.now()));
        if (day !== lastDay) {
          const today = D.today();
          html += '<div class="chat-day"><span>' + esc(day === today ? t('today') : day === D.add(today, -1) ? t('chat_yesterday') : fmtDate(day, 'full')) + '</span></div>';
          lastDay = day;
        }
        html += chatBubble(m);
      }
    }
    html += '</div>';

    // composer: text box + big mic; while recording: cancel · timer · send
    if (rec) {
      html += '<div class="chat-bar recording"><button class="iconbtn" data-act="chat.recCancel" aria-label="' + esc(t('cancel')) + '">' + icon('trash') + '</button>' +
        '<div class="rec-info"><i class="rec-dot"></i><span>' + esc(t('chat_listening')) + '</span><b id="chat-rec-time">' + fmtSecs((Date.now() - rec.started) / 1000) + '</b></div>' +
        '<button class="mic-btn on" data-act="chat.recStop" aria-label="' + esc(t('chat_stopSend')) + '">' + icon('send') + '</button></div>';
    } else {
      const has = !!Chat.draft.trim(), dis = Chat.busy ? ' disabled' : '';
      const row = Chat.msgs.length && !has && !Chat.busy ? '<div class="chat-sugs">' + sugs.map(sugBtn).join('') + '</div>' : '';
      // two rows: suggestions on top, the text box and buttons below (never side by side)
      html += '<form class="chat-bar" id="chat-form">' + row + '<div class="chat-input-row"><textarea id="chat-input" class="inp" rows="1" placeholder="' + esc(t('chat_placeholder')) + '"' + dis + '>' + esc(Chat.draft) + '</textarea>' +
        '<button type="submit" class="mic-btn send-btn" aria-label="' + esc(t('chat_send')) + '"' + (has ? '' : ' hidden') + dis + '>' + icon('send') + '</button>' +
        '<button type="button" class="mic-btn" data-act="chat.rec" aria-label="' + esc(t('chat_speak')) + '"' + (has ? ' hidden' : '') + dis + '>' + icon('mic') + '</button></div></form>';
    }
    html += '</div>';
    el.innerHTML = html;

    const form = $('#chat-form', el), ta = $('#chat-input', el);
    if (form) {
      const sync = () => {
        Chat.draft = ta.value;
        const has = !!ta.value.trim();
        $('.send-btn', form).hidden = !has;
        $('[data-act="chat.rec"]', form).hidden = has;
        const row = $('.chat-sugs', form); if (row) row.hidden = has;
        ta.style.height = 'auto';
        ta.style.height = Math.min(ta.scrollHeight, 140) + 'px';
        fitBar();
      };
      ta.addEventListener('input', sync);
      ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); Chat.sendText(); } });
      form.addEventListener('submit', e => { e.preventDefault(); Chat.sendText(); });
      if (Chat.draft) sync();
    }
    fitBar();
    requestAnimationFrame(() => window.scrollTo(0, document.documentElement.scrollHeight));
  }
};

// the composer's height changes (suggestions, long text): keep the conversation clear of it
function fitBar() {
  const bar = $('.chat-bar');
  if (bar) document.body.style.setProperty('--chatbar-h', bar.offsetHeight + 'px');
}

// fill the box with a suggestion and select its first number, so typing replaces the amount
Actions['chat.fill'] = d => {
  Chat.draft = d.text;
  Chat.render();
  const ta = $('#chat-input');
  if (!ta) return;
  ta.focus();
  const m = /\d+(?:[.,]\d+)?/.exec(ta.value);
  if (m) ta.setSelectionRange(m.index, m.index + m[0].length); else ta.setSelectionRange(ta.value.length, ta.value.length);
};
Actions['chat.save'] = d => Chat.save(d.id);
Actions['chat.edit'] = d => editChatAction(d.id, Number(d.i));
// tap my own message: put it back in the box to fix and send again
Actions['chat.reuse'] = d => { const m = Chat.find(d.id); if (m && m.text && !Chat.busy && !Chat.rec) Actions['chat.fill']({ text: m.text }); };
Actions['chat.reserveInstead'] = d => {
  const m = Chat.find(d.id), i = Number(d.i);
  if (!m || m.status !== 'pending' || !m.actions[i] || m.actions[i].type !== 'sale') return;
  m.actions[i] = chatSaleToReservation(m.actions[i]);
  Chat.persist();
  Chat.render();
  // a reservation needs a person: open the line so the farmer can choose who
  if (!m.actions[i].personId && !m.actions[i].newPerson) editChatAction(m.id, i);
};
Actions['chat.cancel'] = d => Chat.cancel(d.id);
Actions['chat.undo'] = d => Chat.undo(d.id);
Actions['chat.retry'] = d => { const p = Chat._retry[d.id]; if (p) Chat.submit(p); };
Actions['chat.play'] = d => { const m = Chat.find(d.id); if (m && m.audio) playAudio(m.audio); };
Actions['chat.rec'] = () => Chat.startRec();
Actions['chat.talk'] = () => (Chat.rec ? Chat.stopRec(false) : Chat.startRec());   // middle tab button on phones
Actions['chat.recStop'] = () => Chat.stopRec(false);
Actions['chat.recCancel'] = () => Chat.stopRec(true);
Actions['chat.settings'] = () => Chat.openSettings();
Actions['chat.history'] = () => Chat.openHistory();
Actions['chat.new'] = () => Chat.newSession();
Actions['chat.openSession'] = d => Chat.openSession(d.id);
Actions['chat.deleteSession'] = d => Chat.deleteSession(d.id);
Actions['chat.deleteAll'] = () => Chat.deleteAll();
Actions['chat.clear'] = () => Chat.clear();
