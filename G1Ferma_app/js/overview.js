'use strict';

/* Talk overviews use saved farm records on this device. */
const OVERVIEW_TOPICS = ['all', 'sales', 'animals', 'eggs', 'milk', 'feed', 'dairy', 'reservations', 'health', 'finance', 'slaughter', 'cuts', 'receivables', 'payables', 'overdue', 'stockMoves'];

const OVERVIEW_SALE_ITEMS = ['milk', 'eggs', 'dairy', 'meat'];
const PICKUP_FILTERS = ['unfulfilled', 'done', 'cancelled', 'open', 'upcoming'];

function validOverview(query) {
  const validDate = date => D.valid(date) && D.fmt(D.parse(date)) === date;
  return !!query && OVERVIEW_TOPICS.includes(query.topic) &&
    (query.saleItem == null || (query.topic === 'sales' && OVERVIEW_SALE_ITEMS.includes(query.saleItem))) &&
    (query.pickupStatus == null || (query.topic === 'reservations' && PICKUP_FILTERS.includes(query.pickupStatus))) &&
    (query.stockItem == null || (query.topic === 'stockMoves' && ['milk', 'eggs'].includes(query.stockItem))) &&
    (query.cutStatus == null || (query.topic === 'cuts' && ['sold', 'kept'].includes(query.cutStatus))) &&
    (query.personId == null || (query.topic === 'sales' && typeof query.personId === 'string' && !!query.personId)) &&
    ((query.from == null && query.to == null) ||
      (validDate(query.from) && validDate(query.to) && query.from <= query.to));
}

function limitOverview(query, today) {
  const earliest = D.addMonths(D.monthStart(today), -1);
  const upcoming = query.topic === 'reservations' && query.pickupStatus === 'upcoming';
  const lower = upcoming ? today : earliest;
  const from = query.from && query.from > lower ? query.from : lower;
  const includesFuture = query.topic === 'reservations' &&
    !['unfulfilled', 'done'].includes(query.pickupStatus);
  let to = query.to && query.to < today ? query.to : today;
  if (includesFuture && query.to) {
    to = query.to;
  } else if (includesFuture) {
    for (const entry of Store.state.reservations) {
      if (D.valid(entry.date) && entry.date > to && pickupMatches(entry, query, today)) to = entry.date;
    }
  }
  return from <= to ? { ...query, from, to } : null;
}

function overviewWords(text) {
  return String(text || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

function mixedOverviewRequest(message, today, people) {
  const [first, ...commands] = String(message || '').split(
    /(?:[.!?;]\s*|\s+and\s+(?:also\s+)?)(?=(?:add|record|log|save|cancel|delete|reserve|sell|set)\b)/iu
  );
  return commands.length > 0 && !!parseOverview(first, today, people);
}

function parseOverview(message, today, people = [], previous = null) {
  let text = overviewWords(message)
    .replace(/\b(?:reseravations?|reservatons?)\b/gu, 'reservations')
    .replace(/\bupcomming\b/gu, 'upcoming')
    .replace(/\b(this|last|next)\s+(weeks|months)\b/gu, (_, period, unit) => period + ' ' + unit.slice(0, -1));
  const pickupFollowUp = /^(?:what about |and )?(?:today|tomorrow|yesterday|this day|(?:this|last|next) (?:week|month))\s*[.!?]?$/u;
  if (previous?.topic === 'reservations' && pickupFollowUp.test(text)) {
    text = 'show ' + (previous.pickupStatus === 'upcoming' ? 'upcoming ' : '') + 'reservations ' + text;
  }
  const asksForOverview = /\b(overview|summary|report|recap|pasqyre|permbledhje|raport)\b/u.test(text);
  const asksForSales = /\b(?:show|list|give)\b.*\bsales\b/u.test(text);
  const asksForRecords = /\b(what (?:did|have) i (?:sell|sold|do|done|buy|bought)|what i (?:sold|bought|did)|to whom i sold|who (?:did i sell|i sold)|which animals? (?:did i slaughter|(?:were|was) slaughtered)|what (?:animals? (?:did i slaughter|were slaughtered)|(?:meat )?(?:cuts?|parts?) did i (?:sell|keep|cut))|how much (?:meat|milk|cheese|dairy|feed|money)|how many (?:eggs|(?:animals|cows|bulls|calves) (?:did i buy|i bought))|sa (?:veze|kafshe bleva|lope bleva))\b/u.test(text);
  const asksForDate = /^(?:please )?(?:show me|give me) (?:last |previous )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|yesterday|this week|last week|this month|last month)\s*[.!?]?$/u.test(text);
  const asksWhoOwes = /\b(?:owes?|owns?) (?:me|us)(?: money)?\b|\b(?:unpaid|outstanding) sales\b|\bmoney (?:people|customers|buyers) owe (?:me|us)\b|\b(?:kush na ka borxh|kush me ka borxh)\b/u.test(text);
  const asksWhomWeOwe = /\b(whom? (?:do|does) (?:i|we) owe|what (?:do|does) (?:i|we) owe|how much (?:do|does) (?:i|we) owe|(?:i|we) owe money|unpaid (?:animal )?purchases|kujt i kemi borxh)\b/u.test(text) ||
    /\b(?:debts?|money) (?:that )?(?:i|we) (?:owe|own)\b|\bto whom (?:i|we) owe\b/u.test(text);
  const hasPickup = /\b(?:pickups?|reservations?|reserved|orders?)\b/u.test(text);
  const missedPickup = /\bmissed (?:pickups?|reservations?|orders?)\b/u.test(text) ||
    (hasPickup && /\b(?:didn['’]t|did not|never) (?:buy|pick up|collect|come|get picked up|get collected)\b|\b(?:not picked up|not collected|unfulfilled|no[ -]shows?)\b/u.test(text));
  const asksOverdue = /\b(?:overdue|late) (?:pickups?|reservations?|orders?)\b|\b(?:pickups?|reservations?) (?:are|were) overdue\b/u.test(text);
  const asksPickups = hasPickup && (/\b(?:which|what|who|how many|show|list|upcoming)\b/u.test(text) ||
    /^\s*(?:(?:my|our|today's)\s+)?reservations\b/u.test(text) || missedPickup);
  const asksStockMoves = /\b(?:stock|inventory) (?:changes?|movements?)\b|\b(?:stock|inventory) changed\b|\bchanges? (?:in|to) (?:milk |egg )?stock\b/u.test(text);
  if (!asksForOverview && !asksForRecords && !asksForSales && !asksForDate && !asksWhoOwes && !asksWhomWeOwe && !asksOverdue && !asksPickups && !asksStockMoves) return null;
  if (!asksStockMoves && /\b(in stock|in inventory|ne stok|left in stock)\b/u.test(text)) return null;
  // Let the live interpreter handle explicit ranges and compound requests.
  const isNextPickupPeriod = hasPickup && /\bnext (?:week|month)\b/u.test(text);
  if (/\b(between|from|ago|since|except|before|after|midis|nga|para|pas)\b/u.test(text) ||
      (/\bnext\b/u.test(text) && !isNextPickupPeriod)) return null;

  const isPurchase = /\b(buy|bought|purchase\w*|bleva|bler\w*)\b/u.test(text);
  const asksForCuts = /\b(meat cuts?|meat parts?|(?:cuts?|parts?) (?:sold|kept|slaughtered)|slaughtered (?:cuts?|parts?)|pjeset e mishit)\b/u.test(text) ||
    /\b(?:cuts?|parts?) did i (?:sell|keep|cut)\b/u.test(text);
  const topic = /\b(everything|all activity|gjithcka)\b/u.test(text) ? 'all'
    : asksWhoOwes ? 'receivables'
    : asksWhomWeOwe ? 'payables'
    : asksOverdue ? 'overdue'
    : asksPickups ? 'reservations'
    : asksStockMoves ? 'stockMoves'
    : asksForCuts ? 'cuts'
    : /\b(sales?|sold|sell|shit\w*)\b/u.test(text) ? 'sales'
    : /\b(slaughter\w*|butcher\w*|ther\w*)\b/u.test(text) ? 'slaughter'
    : isPurchase && /\b(animals?|cows?|bulls?|calves|calf|kafsh\w*|lop\w*)\b/u.test(text) ? 'animals'
    : /\b(eggs?|veze)\b/u.test(text) ? 'eggs'
    : /\b(milkings?|milked|mjel\w*)\b/u.test(text) ? 'milk'
    : /\b(feed|grain|hay|ushqim\w*)\b/u.test(text) ? 'feed'
    : /\b(dairy|cheese|yogurt|bulmet\w*|djath\w*)\b/u.test(text) ? 'dairy'
    : /\b(reserv\w*|pickups?)\b/u.test(text) ? 'reservations'
    : /\b(health|vet|sick\w*|breed\w*|vaccin\w*)\b/u.test(text) ? 'health'
    : /\b(financ\w*|expenses?|income|profit|spent|payments?)\b/u.test(text) ? 'finance' : 'all';
  const query = { topic };
  if (topic === 'reservations') {
    if (missedPickup) query.pickupStatus = 'unfulfilled';
    else if (/\bupcoming\b/u.test(text)) query.pickupStatus = 'upcoming';
    else if (/\b(?:cancelled|canceled|anuluar)\b/u.test(text)) query.pickupStatus = 'cancelled';
    else if (/\b(?:picked up|collected|fulfilled|completed|bought)\b/u.test(text)) query.pickupStatus = 'done';
    else if (/\b(?:waiting|open|pending)\b/u.test(text)) query.pickupStatus = 'open';
  }
  if (topic === 'stockMoves') {
    const milk = /\b(milk|bottles?|qumesht)\b/u.test(text);
    const eggs = /\b(eggs?|veze)\b/u.test(text);
    if (milk !== eggs) query.stockItem = milk ? 'milk' : 'eggs';
  }
  if (topic === 'cuts') {
    const sold = /\b(sell|sold)\b/u.test(text);
    const kept = /\b(keep|kept)\b/u.test(text);
    if (sold !== kept) query.cutStatus = sold ? 'sold' : 'kept';
  }
  if (topic === 'sales') {
    if (/\b(meat|mish)\b/u.test(text)) query.saleItem = 'meat';
    else if (/\b(milk|bottles?|qumesht|shishe)\b/u.test(text)) query.saleItem = 'milk';
    else if (/\b(eggs?|veze)\b/u.test(text)) query.saleItem = 'eggs';
    else if (/\b(dairy|cheese|yogurt|bulmet|djath\w*)\b/u.test(text)) query.saleItem = 'dairy';
    const buyer = text.match(/\b(?:sold|sell|sales?)\b.*?\bto\s+([\p{L}][\p{L}'-]*(?:\s+[\p{L}][\p{L}'-]*)*)/u);
    if (buyer) {
      const requested = buyer[1].split(/\s+/);
      if (!['whom', 'who', 'today', 'yesterday', 'last', 'this'].includes(requested[0])) {
        const contacts = people.filter(person => person.name).map(person => ({
          id: person.id, words: overviewWords(person.name.trim()).split(/\s+/)
        }));
        const exact = contacts.filter(contact => contact.words.every((word, i) => word === requested[i]));
        const longest = Math.max(0, ...exact.map(contact => contact.words.length));
        const matches = longest > 1 ? exact.filter(contact => contact.words.length === longest)
          : contacts.filter(contact => contact.words[0] === requested[0]);
        if (matches.length !== 1) return null;
        query.personId = matches[0].id;
      }
    }
  }

  if (/\b(all time|ever|gjithe kohen)\b/u.test(text)) return query;
  const rolling = text.match(/\b(?:last|past) (\d{1,2}|one|two|three|four) weeks?\b/u);
  if (rolling) {
    const weeks = Number(rolling[1]) || { one: 1, two: 2, three: 3, four: 4 }[rolling[1]];
    if (weeks > 0) return { ...query, from: D.add(today, -(weeks * 7 - 1)), to: today };
  }
  if (/\b(last|previous) week\b|\bjaven e kaluar\b/u.test(text)) {
    const start = D.weekStart(today);
    return { ...query, from: D.add(start, -7), to: D.add(start, -1) };
  }
  if (/\b(this|current) week\b|\bkete jave\b/u.test(text)) {
    const from = D.weekStart(today);
    return { ...query, from, to: D.add(from, 6) };
  }
  if (/\b(last|previous) month\b|\bmuajin e kaluar\b/u.test(text)) {
    const from = D.addMonths(D.monthStart(today), -1);
    return { ...query, from, to: D.monthEnd(from) };
  }
  if (/\b(this|current) month\b|\bkete muaj\b/u.test(text)) {
    return { ...query, from: D.monthStart(today), to: D.monthEnd(today) };
  }
  if (topic === 'reservations') {
    if (/\bnext week\b/u.test(text)) {
      const from = D.add(D.weekStart(today), 7);
      return { ...query, from, to: D.add(from, 6) };
    }
    if (/\bnext month\b/u.test(text)) {
      const from = D.addMonths(D.monthStart(today), 1);
      return { ...query, from, to: D.monthEnd(from) };
    }
    if (/\b(tomorrow|neser)\b/u.test(text)) {
      const date = D.add(today, 1);
      return { ...query, from: date, to: date };
    }
  }
  const weekday = text.match(/\b(?:(last|previous) )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/u);
  if (weekday) {
    const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const daysAgo = (D.wd(today) - weekdays.indexOf(weekday[2]) + 7) % 7;
    const date = D.add(today, -(daysAgo || (weekday[1] ? 7 : 0)));
    return { ...query, from: date, to: date };
  }
  const explicit = text.match(/\b\d{4}-\d{2}-\d{2}\b/u);
  if (explicit) {
    const dated = { ...query, from: explicit[0], to: explicit[0] };
    return validOverview(dated) ? dated : null;
  }
  if (/\b(yesterday|dje)\b/u.test(text)) {
    const date = D.add(today, -1);
    return { ...query, from: date, to: date };
  }
  if (/\b(today|sot|this day)\b/u.test(text)) return { ...query, from: today, to: today };
  if (/\b(last|past|previous|on|during|kaluar)\b|\bthis (?:year|quarter|season)\b/u.test(text)) return null;
  return (['animals', 'receivables', 'payables', 'overdue', 'reservations'].includes(topic) || query.pickupStatus) ? query : { ...query, from: today, to: today };
}

/* Allocate recorded payments before selecting the report period, using
   matching references first and then the oldest outstanding entries. */
function overviewDebts(query) {
  const payable = query.topic === 'payables';
  const currency = S().cur;
  const st = Store.state;
  const today = D.today();
  const entries = [], byId = new Map(), paid = new Map();
  const addDebt = (entry, total) => {
    if (!entry.personId || !D.valid(entry.date) || entry.date > today || !(total > 0)) return;
    const record = { id: entry.id, personId: entry.personId, date: entry.date, due: conv(total, entry.cur, currency) };
    entries.push(record);
    if (record.id) byId.set(record.id, record);
  };
  if (payable) {
    for (const e of st.ledger) if (e.type === 'purchaseDebt') addDebt(e, e.amount);
  } else {
    for (const sale of st.ledger) if (isSale(sale)) addDebt(sale, saleTotal(sale));
    for (const sale of st.meatSales) if (!sale.kept) addDebt(sale, meatTotal(sale));
  }
  for (const payment of st.ledger) {
    if (payment.type !== 'pay' || (payment.dir === 'out') !== payable || !payment.personId || !D.valid(payment.date) || payment.date > today) continue;
    let value = conv(payment.amount, payment.cur, currency);
    const invoice = byId.get(payment.ref);
    if (invoice && invoice.personId === payment.personId) {
      const applied = Math.min(invoice.due, value);
      invoice.due -= applied;
      value -= applied;
    }
    if (value > 0) paid.set(payment.personId, (paid.get(payment.personId) || 0) + value);
  }

  const dueByPerson = new Map();
  entries.sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
  for (const sale of entries) {
    const remainingPayment = paid.get(sale.personId) || 0;
    const applied = Math.min(sale.due, remainingPayment);
    paid.set(sale.personId, remainingPayment - applied);
    const due = sale.due - applied;
    if (due > 0 && inRange(sale.date, query.from, query.to)) {
      dueByPerson.set(sale.personId, (dueByPerson.get(sale.personId) || 0) + due);
    }
  }
  const threshold = currency === 'EUR' ? 0.005 : 0.5;
  const people = [...dueByPerson].filter(([, due]) => due >= threshold).sort((a, b) => b[1] - a[1]);
  const total = people.reduce((sum, [, due]) => sum + due, 0);
  return {
    rows: people.map(([id, due]) => ({ label: personName(id), amount: fmtMoney(due, currency) })),
    summary: [t('total') + ' · ' + fmtMoney(total, currency)]
  };
}

function overviewStockMoves(query) {
  const st = Store.state;
  const rows = [];
  const totals = { milk: 0, eggs: 0 };
  const add = (date, item, label, detail, change) => {
    if ((query.stockItem && query.stockItem !== item) || !D.valid(date) ||
        !inRange(date, query.from, query.to) || !change) return;
    totals[item] += change;
    rows.push({ date, label: t(label), detail: [itemInfo(item).name, detail].filter(Boolean).join(' · '),
      amount: (change > 0 ? '+' : '') + qtyText(change, item === 'milk' ? 'L' : 'egg') });
  };
  for (const e of st.events) {
    if (e.type === 'milking') add(e.date, 'milk', 'milking', e.animalId ? animalName(e.animalId) : '', Number(e.liters) || 0);
    if (e.type === 'eggs') add(e.date, 'eggs', 'eggsCollected', '', Number(e.count) || 0);
  }
  for (const e of st.ledger) if (isSale(e) && (e.item === 'milk' || e.item === 'eggs')) {
    const quantity = (e.qty || 0) * (e.item === 'milk' ? (e.bottleSize || bottleSize()) : 1);
    add(e.date, e.item, 'sold', e.personId ? personName(e.personId) : '', -quantity);
  }
  for (const e of st.dairy) add(e.date, 'milk', 'dairyMade', productName(productById(e.productId)), -(e.milkUsed || 0));
  for (const e of st.stockAdj) if (e.item === 'milk' || e.item === 'eggs') {
    add(e.date, e.item, 'chat_overviewStockCorrection', e.note, -(e.amount || 0));
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  const units = query.stockItem ? [query.stockItem] : ['milk', 'eggs'];
  const summary = units.map(item => {
    const change = round2(totals[item]);
    return itemInfo(item).name + ' · ' + (change > 0 ? '+' : '') + qtyText(change, item === 'milk' ? 'L' : 'egg');
  });
  return { rows, summary };
}

function pickupMatches(reservation, query, today) {
  const status = reservation.status || 'open';
  if (query.topic === 'overdue') return status === 'open' && reservation.date < today;
  if (query.pickupStatus === 'upcoming') return status === 'open' && reservation.date >= today;
  if (query.pickupStatus === 'unfulfilled') return status === 'cancelled' || (status === 'open' && reservation.date < today);
  return !query.pickupStatus || status === query.pickupStatus;
}

function overviewPickups(query) {
  const today = D.today();
  const counts = new Map();
  const quantities = new Map();
  const rows = [];
  for (const reservation of Store.state.reservations) {
    if (!D.valid(reservation.date) || !inRange(reservation.date, query.from, query.to)) continue;
    const status = reservation.status || 'open';
    const outcome = status === 'open' && reservation.date < today ? 'overdue' : status;
    if (!pickupMatches(reservation, query, today)) continue;

    counts.set(outcome, (counts.get(outcome) || 0) + 1);
    const item = itemInfo(reservation.item);
    const qty = Number(reservation.qty) || 0;
    quantities.set(reservation.item, (quantities.get(reservation.item) || 0) + qty);
    rows.push({ date: reservation.date, label: item.name, detail: personName(reservation.personId),
      quantity: qtyText(qty, item.unit), status: pickupOutcome(outcome) });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  const summary = [t('total') + ' · ' + fmtNum(rows.length)];
  for (const [status, count] of counts) summary.push(pickupOutcome(status) + ' · ' + fmtNum(count));
  for (const [item, qty] of quantities) {
    const info = itemInfo(item);
    summary.push(info.name + ' · ' + qtyText(qty, info.unit));
  }
  return { rows, summary };
}

function pickupOutcome(status) {
  return t(status === 'overdue' ? 'chat_overviewOverdue' : 'res_' + status);
}

function overviewReport(query) {
  if (query.topic === 'receivables' || query.topic === 'payables') return overviewDebts(query);
  if (query.topic === 'stockMoves') return overviewStockMoves(query);
  if (query.topic === 'reservations' || query.topic === 'overdue') return overviewPickups(query);
  const st = Store.state;
  const rows = [];
  let eggs = 0, liters = 0, animals = 0, sales = 0, slaughtered = 0, meatYield = 0;
  const salesTotals = new Map();
  const quantities = new Map();
  const inside = date => D.valid(date) && inRange(date, query.from, query.to);
  const add = (date, label, detail = '', amount = '') => rows.push({ date, label, detail, amount });
  const includes = topic => query.topic === 'all' || query.topic === topic;
  const contact = id => id ? personName(id) : '';
  const amount = (value, cur) => value == null || value === '' ? '' : fmtMoney(value, cur);

  if (includes('sales')) {
    const addSale = (date, label, personId, qty, total, cur, unit, quantity) => {
      if (query.personId && query.personId !== personId) return;
      sales++;
      quantities.set(unit, (quantities.get(unit) || 0) + quantity);
      const currency = cur || S().cur;
      salesTotals.set(currency, (salesTotals.get(currency) || 0) + (total || 0));
      if (query.topic === 'sales') {
        rows.push({ date, label, detail: contact(personId) || t('cashSale'), quantity: qty, amount: amount(total, currency) });
      } else {
        add(date, label, [contact(personId), qty].filter(Boolean).join(' · '), amount(total, currency));
      }
    };
    for (const e of st.ledger) {
      if (!isSale(e) || !inside(e.date)) continue;
      const item = itemInfo(e.item);
      if (query.saleItem && item.kind !== query.saleItem) continue;
      addSale(e.date, item.name, e.personId, qtyText(e.qty || 0, item.unit), saleTotal(e), e.cur, item.unit, e.qty || 0);
    }
    for (const e of st.meatSales) {
      if (e.kept || !inside(e.date) || (query.saleItem && query.saleItem !== 'meat')) continue;
      const batch = byId('butchers', e.butcherId);
      const kg = batch ? meatKgOf(e, batch) : e.kg || 0;
      const weight = e.basis === 'live' ? fmtNum(e.kg || 0) + ' kg (' + t('byLive') + ')' : fmtNum(kg) + ' kg';
      addSale(e.date, t('nav_meat') + ' · ' + partName(e), e.personId, weight, meatTotal(e), e.cur, 'kg', kg);
    }
  }
  if (includes('animals')) {
    for (const a of st.animals) {
      if (!a.bought || !inside(a.buyDate)) continue;
      animals++;
      add(a.buyDate, t('chat_overviewAnimals'), [a.name, t('type_' + a.type)].filter(Boolean).join(' · '), amount(a.buyPrice, a.cur));
    }
  }
  for (const e of st.events) {
    if (includes('health') && e.type === 'breeding' && e.status === 'calved' && inside(e.birthDate)) {
      add(e.birthDate, t('birth'), e.calfId ? animalName(e.calfId) : animalName(e.animalId));
    }
    if (!inside(e.date)) continue;
    if (e.type === 'eggs' && includes('eggs')) {
      eggs += e.count || 0;
      add(e.date, t('eggsCollected'), '', qtyText(e.count || 0, 'egg'));
    } else if (e.type === 'milking' && includes('milk')) {
      liters += e.liters || 0;
      add(e.date, t('milking'), [e.animalId ? animalName(e.animalId) : '', e.session ? t(e.session) : ''].filter(Boolean).join(' · '), fmtNum(e.liters || 0) + ' L');
    } else if ((includes('health') && ['sickness', 'breeding', 'vet'].includes(e.type)) || (query.topic === 'all' && e.type === 'note')) {
      add(e.date, t(e.type === 'vet' ? 'vet_' + (e.kind || 'visit') : e.type), [e.animalId ? animalName(e.animalId) : '', e.what || e.title || e.note].filter(Boolean).join(' · '), amount(e.cost, e.cur));
    }
  }
  if (includes('dairy')) for (const e of st.dairy) if (inside(e.date)) {
    const p = productById(e.productId);
    add(e.date, t('dairyMade'), productName(p), qtyText(e.qty || 0, p ? p.unit : 'kg'));
  }
  if (includes('feed')) for (const e of st.feed) if (inside(e.date)) {
    add(e.date, t('feedBought'), [feedName(e), e.qty ? fmtNum(e.qty, 2) + ' ' + tn('unit_' + (e.unit || 'kg'), e.qty) : '', e.supplier].filter(Boolean).join(' · '), amount(e.total, e.cur));
  }
  if (includes('reservations')) for (const e of st.reservations) {
    if (!inside(e.date) || e.status === 'cancelled') continue;
    const item = itemInfo(e.item);
    add(e.date, t('reservation'), [contact(e.personId), item.name, t(e.status === 'done' ? 'res_done' : 'res_open')].filter(Boolean).join(' · '), qtyText(e.qty || 0, item.unit));
  }
  if (includes('finance')) {
    for (const e of st.ledger) if (inside(e.date)) {
      if (e.type === 'pay') add(e.date, t('payment'), [contact(e.personId), t(e.dir === 'out' ? 'wePaidThem' : 'theyPaidUs')].filter(Boolean).join(' · '), amount(e.amount, e.cur));
      if (e.type === 'purchaseDebt') add(e.date, t('weOwe'), [contact(e.personId), e.title].filter(Boolean).join(' · '), amount(e.amount, e.cur));
    }
    for (const e of st.misc) if (inside(e.date)) add(e.date, t(e.kind === 'income' ? 'income' : 'expense'), e.title, amount(e.amount, e.cur));
  }
  if (includes('slaughter')) {
    for (const e of st.butchers) if (inside(e.date)) {
      slaughtered++;
      meatYield += Number(e.meatKg) || 0;
      const detail = [butcherName(e), e.liveKg ? t('liveWeight') + ' · ' + fmtNum(e.liveKg) + ' kg' : ''];
      add(e.date, t('status_slaughtered'), detail.filter(Boolean).join(' · '), e.meatKg ? fmtNum(e.meatKg) + ' kg' : '');
    }
  }
  if (includes('cuts')) {
    for (const e of st.meatSales) {
      if (!inside(e.date) || (query.topic === 'all' && !e.kept)) continue;
      if (query.cutStatus && query.cutStatus !== (e.kept ? 'kept' : 'sold')) continue;
      const batch = byId('butchers', e.butcherId);
      const details = [batch ? butcherName(batch) : '', e.kept ? '' : contact(e.personId)];
      const weight = fmtNum(batch ? meatKgOf(e, batch) : e.kg || 0) + ' kg';
      add(e.date, partName(e) + ' · ' + t(e.kept ? 'kept' : 'sold'), details.filter(Boolean).join(' · '), weight);
    }
  }
  if (query.topic === 'all') {
    for (const e of st.stockAdj) if (inside(e.date)) {
      const item = itemInfo(e.item);
      add(e.date, t('chat_overviewStockCorrection'), [item.name, e.note].filter(Boolean).join(' · '),
        qtyText(-(e.amount || 0), e.item === 'milk' ? 'L' : item.unit));
    }
  }

  const summary = [];
  if (query.topic === 'sales' || sales) {
    const totals = [...salesTotals].map(([cur, total]) => fmtMoney(total, cur)).join(' + ');
    const units = query.saleItem ? [...quantities].map(([unit, n]) => qtyText(n, unit)).join(' / ') : '';
    summary.push([t('chat_overviewSales'), units || fmtNum(sales), totals].filter(Boolean).join(' · '));
  }
  if (query.topic === 'animals' || animals) summary.push(t('chat_overviewAnimals') + ' · ' + fmtNum(animals));
  if (query.topic === 'eggs' || eggs) summary.push(t('eggsCollected') + ' · ' + qtyText(eggs, 'egg'));
  if (query.topic === 'slaughter') {
    summary.push(t('status_slaughtered') + ' · ' + fmtNum(slaughtered));
    if (meatYield) summary.push(t('meatWeight') + ' · ' + fmtNum(meatYield) + ' kg');
  }
  if (query.topic === 'finance') {
    const totals = financeTotals(query.from, query.to);
    summary.push(t('income') + ' · ' + fmtMoney(totals.income), t('expenses') + ' · ' + fmtMoney(totals.expense));
  }
  if (query.topic === 'milk' || liters) summary.push(t('nav_milk') + ' · ' + fmtNum(liters) + ' L');
  rows.sort((a, b) => a.date.localeCompare(b.date));
  return { rows, summary };
}

function renderOverview(query) {
  if (!validOverview(query)) return '';
  const period = limitOverview(query, D.today());
  const titles = { all: 'chat_overview', sales: 'chat_overviewSales', animals: 'chat_overviewAnimals',
    eggs: 'eggsCollected', milk: 'milkings', feed: 'nav_feed', dairy: 'nav_dairy',
    reservations: 'reservation', health: 'chat_overviewHealth', finance: 'nav_finance',
    slaughter: 'chat_overviewSlaughter', cuts: 'chat_overviewCuts', receivables: 'chat_overviewReceivables',
    payables: 'chat_overviewPayables', overdue: 'chat_overviewOverdue', stockMoves: 'chat_overviewStockMoves' };
  const title = t(query.pickupStatus === 'upcoming' ? 'chat_overviewUpcoming' : titles[query.topic]);
  if (!period) return '<section class="chat-overview"><h3>' + esc(title) + '</h3><p>' + esc(t(query.topic === 'reservations' ? 'chat_pickupDateLimit' : 'chat_overviewDateLimit')) + '</p></section>';

  const { rows, summary } = overviewReport(period);
  const range = period.from === period.to ? fmtDate(period.from, 'long') : fmtRange(period.from, period.to);
  const sales = query.topic === 'sales';
  const debt = ['receivables', 'payables'].includes(query.topic);
  const pickups = ['reservations', 'overdue'].includes(query.topic);
  const headers = debt ? (query.topic === 'receivables' ? ['chat_overviewBuyer', 'chat_overviewReceivables']
    : ['chat_fPurchaseSeller', 'chat_overviewPayables']) : sales ? ['date', 'chat_overviewEntry', 'chat_overviewBuyer', 'chat_fQty', 'amount']
    : pickups ? ['date', 'chat_overviewEntry', 'chat_overviewBuyer', 'chat_fQty', 'chat_overviewStatus']
    : ['date', 'chat_overviewEntry', 'details', 'amount'];
  return '<section class="chat-overview"><h3>' + esc(title) + '</h3><p>' + esc(range) + '</p>' +
    (summary.length ? '<p class="chat-overview-summary">' + esc(summary.join(' / ')) + '</p>' : '') +
    '<div class="chat-overview-scroll"><table><thead><tr>' + headers.map(key => '<th scope="col">' + esc(t(key)) + '</th>').join('') +
    '</tr></thead><tbody>' + (rows.length ? rows.map(row => {
      const cells = debt ? [row.label] : [fmtDate(row.date, 'short'), row.label, row.detail];
      if (sales || pickups) cells.push(row.quantity);
      cells.push(pickups ? row.status : row.amount);
      return '<tr>' + cells.map(cell => '<td>' + esc(cell || '—') + '</td>').join('') + '</tr>';
    }).join('') : '<tr><td colspan="' + headers.length + '">' + esc(t('chat_overviewEmpty')) + '</td></tr>') +
    '</tbody></table></div></section>';
}
