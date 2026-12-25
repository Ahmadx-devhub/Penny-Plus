'use strict';
const {
  categories,
  pad,
  localDate,
  dateObj,
  dim,
  shift,
  cents,
  check,
  compute,
  csv,
  parseCsv,
  newRows,
} = PennyMath;
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const KEY = 'penny.entries.v1',
  SETTINGS_KEY = 'penny.settings.v1';
const symbols = { PKR: 'Rs', USD: '$', GBP: '£', EUR: '€', INR: '₹', AED: 'AED' };
const palette = {
  Food: '#1a8165',
  Transport: '#f1ae55',
  Shopping: '#9385d5',
  Bills: '#619bc4',
  Health: '#e58d92',
  Entertainment: '#e6cb55',
  Education: '#5db6b9',
  Other: '#8c9d91',
  Income: '#2f9369',
};
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const ico = (name, size = 20) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9">${paths[name]}</svg>`;
$$('[data-ico]').forEach((i) => (i.outerHTML = ico(i.dataset.ico)));
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random();
const fmt = (str, opts) => dateObj(str).toLocaleDateString('en-GB', opts);
const monthName = (m) => fmt(m + '-01', { month: 'long', year: 'numeric' });
const monthDay = (day) => fmt(day, { day: 'numeric', month: 'short' });
const names = { overview: 'Overview', transactions: 'Activity', insights: 'Insights', ask: 'Ask Penny' };
let today = localDate(),
  thisMonth = today.slice(0, 7),
  month = thisMonth;
let dataError = false,
  saved = [],
  settings = { currency: 'PKR' },
  demo = null,
  view = 'overview',
  selectedDay = null,
  span = 7;
let filters = {},
  chat = [],
  draft = null,
  noticeTimer,
  installEvent;
const sheet = $('#sheet'),
  screenEl = $('#screen');
let ledgerVersion = 0;
function nativeCall(action,arg={}) {
  const result=JSON.parse(window.PennyNative.call(action, JSON.stringify(arg)));
  if(result.error)throw Error(result.error);
  return result;
}
try {
  const db=window.PennyNative?nativeCall('read'):null;
  ledgerVersion=db?.version||0;
  let old=db?.entries||JSON.parse(localStorage.getItem(KEY)||'[]');
  if(db && !db.version && !old.length && localStorage.getItem(KEY)){
    old=JSON.parse(localStorage.getItem(KEY));
  }
  if (
    !Array.isArray(old) ||
    old.some((e) => !check(e) || typeof e.id !== 'string') ||
    new Set(old.map((e) => e.id)).size !== old.length
  )
    throw Error();
  compute(old, month, today);
  if(db && !db.version && old.length)ledgerVersion=nativeCall('save',{entries:old,version:0}).version;
  saved = old;
  const prefs = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  if (Object.prototype.hasOwnProperty.call(symbols, prefs.currency)) settings = prefs;
  if(window.PennyNative)nativeCall('currency',settings);
} catch {
  dataError = true;
}
const entries = () => demo || saved;
function persist(next,receipt=undefined) {
  try {
    compute(next, month, today);
    if (demo) demo = next;
    else {
      if (dataError) throw Error('Saved data unavailable. Nothing has been overwritten.');
      if(window.PennyNative)ledgerVersion=nativeCall('save',{version:ledgerVersion,entries:next,receipt}).version;
      else localStorage.setItem(KEY, JSON.stringify(next));
      saved = next;
    }
    chat = [];
    return true;
  } catch (err) {
    say(err.message || 'Could not save on this device.');
    return false;
  }
}
function money(n) {
  const s = symbols[settings.currency];
  return (
    (n < 0 ? '−' : '') +
    s +
    (s.length > 1 ? ' ' : '') +
    (Math.abs(n) / 100).toLocaleString('en-US', {
      minimumFractionDigits: n % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}
function say(msg) {
  const out = sheet.open ? $('#problem') : $('#toast');
  out.hidden = false;
  out.textContent = msg;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    out.hidden = true;
  }, 3400);
}
function makeDemo() {
  const base = dateObj(today);
  return [
    [0, 550, 'Campus lunch', 'Food'],
    [0, 280, 'Ride home', 'Transport'],
    [1, 1650, 'Groceries', 'Food'],
    [1, 800, 'Mobile bundle', 'Bills'],
    [2, 480, 'Coffee with friends', 'Food'],
    [3, 1750, 'New backpack', 'Shopping'],
    [3, 350, 'Bus fare', 'Transport'],
    [4, 920, 'Dinner', 'Food'],
    [5, 1500, 'Fuel', 'Transport'],
    [5, 1350, 'Internet', 'Bills'],
    [6, 790, 'Breakfast', 'Food'],
    [9, 2100, 'Weekly groceries', 'Food'],
    [10, 750, 'Train tickets', 'Transport'],
    [12, 1400, 'Groceries', 'Food'],
    [14, 2000, 'Shoes', 'Shopping'],
    [17, 750, 'Lunch', 'Food'],
    [21, 1500, 'Fuel', 'Transport'],
    [25, 1050, 'Groceries', 'Food'],
  ]
    .map(([back, amount, description, category], index) => {
      const date = new Date(base);
      date.setDate(date.getDate() - back);
      return {
        id: uid(),
        date: localDate(date),
        description,
        amount,
        category,
        type: 'expense',
        createdAt: Date.now() - index,
      };
    })
    .concat(
      [
        ['01', thisMonth, 40000, 'Monthly allowance'],
        ['01', shift(thisMonth, -1), 18000, 'Freelance work'],
      ].map(([d, m, amount, description]) => ({
        id: uid(),
        type: 'income',
        date: m + '-' + d,
        amount,
        category: 'Income',
        description,
        createdAt: 1,
      })),
    );
}
function row(e) {
  const cat = e.category;
  return `<button class="row plain" data-edit="${esc(e.id)}"><span class="chip ${cat}">${ico(cat, 19)}</span>
    <span class="rowtext"><strong>${esc(e.description || cat)}</strong><small>${cat} · ${e.date === today ? 'Today' : monthDay(e.date)}</small></span>
    <b class="amt ${e.type}">${e.type === 'income' ? '+' : '−'}${money(cents(e.amount))}</b>${ico('right', 16)}</button>`;
}
function empty(text, detail, action = '') {
  return `<div class="empty"><strong>${text}</strong><p>${detail}</p>${action}</div>`;
}
function listCard(s) {
  return `<article class="paper recent"><div class="between"><h2>Recent activity</h2><button class="link" data-view="transactions">View all</button></div>
  ${s.current.length ? s.current.slice(0, 5).map(row).join('') : empty('No entries this month', 'Record a purchase or money received.', '<button data-add="expense" class="soft">Add entry</button>')}</article>`;
}
function hero(s) {
  const percent = s.available > 0 ? (s.spent / s.available) * 100 : 0;
  const ratio = percent > 0 && percent < 1 ? '&lt;1' : Math.round(percent);
  const caption = s.balance < 0 ? 'Overdrawn' : month === thisMonth ? 'Balance left' : 'Closing balance';
  return `<article class="hero">
    <button data-breakdown class="balance plain"><span>${caption}${ico('info', 16)}</span>
    <strong class="${money(s.balance).length > 13 ? 'shrink' : ''}">${money(s.balance)}</strong>
    <small>${s.available > 0 ? ratio + '% of ' + money(s.available) + ' spent' : s.spent || s.opening ? 'Started with ' + money(s.opening) : 'Tap money in to get started'}</small></button>
    <div class="cash">
      ${[
        ['in', 'Money in', s.income, 'income'],
        ['out', 'Spent', s.spent, 'expense'],
      ]
        .map(
          ([ic, label, n, type]) =>
            `<button class="plain" data-add="${type}" aria-label="Add ${type}"><span class="circle ${ic}">${ico(ic, 19)}</span><span>${label}<b>${money(n)}</b></span></button>`,
        )
        .join('')}
    </div></article>`;
}
function chart(s) {
  const day = selectedDay || s.through,
    limit = span === 7 ? Math.min(7, s.days.length) : s.days.length;
  const start = span === 7 ? Math.min(s.days.length - limit, Math.max(0, s.through - limit)) : 0;
  const range = s.days.slice(start, start + limit);
  const scale = Math.max(100, ...range),
    activeDate = month + '-' + pad(day);
  return `<article class="paper chart">
  <div class="between"><h2>Daily spending</h2><div class="toggle">${[7, 31].map((n) => `<button data-span="${n}" aria-pressed="${n === span}">${n === 7 ? '7 days' : 'Month'}</button>`).join('')}</div></div>
  <div class="reading"><button class="plain" data-filterday="${activeDate}"><strong>${money(s.days[day - 1])}</strong> <span>${activeDate === today ? 'Today' : monthDay(activeDate)} ${ico('right', 15)}</span></button></div>
  <div class="bars ${span === 7 ? 'week' : 'month'}">
  ${range
    .map((n, i) => {
      const index = i + start + 1,
        d = month + '-' + pad(index),
        txt =
          span === 7
            ? fmt(d, { weekday: 'short' })
            : index === 1 || (index % 5 === 0 && index !== 30) || index === limit
              ? index
              : '';
      return `<button aria-label="${monthDay(d)}, ${money(n)}" title="${monthDay(d)} · ${money(n)}" aria-pressed="${day === index}" class="plain barbtn" data-day="${index}" ${index > s.through ? 'disabled' : ''}><span class="stem"><i style="height:${n ? Math.max(3, (n / scale) * 100) : 0}%"></i></span><span>${txt}</span></button>`;
    })
    .join('')}</div></article>`;
}
function categoryCard(s) {
  let start = 0;
  const arcs = s.ranked
    .map(([cat, n]) => {
      const share = (n / s.spent) * 100,
        gap = s.ranked.length === 1 ? 0 : Math.min(0.8, share / 6);
      const mark = `<circle cx="60" cy="60" r="50" pathLength="100" stroke="${palette[cat]}" fill="none" stroke-width="15" stroke-dasharray="${share - gap} ${100 - share + gap}" stroke-dashoffset="${-start}" transform="rotate(-90 60 60)" />`;
      start += share;
      return mark;
    })
    .join('');
  return `<article class="paper breakdown"><div class="between"><h2>By category</h2><button class="link" data-view="${view === 'insights' ? 'transactions' : 'insights'}">${view === 'insights' ? 'Activity' : 'Details'}</button></div>
  <div class="categories ${s.ranked.length ? '' : 'blank'}">
  <div class="donut"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" stroke="#e7eee9" stroke-width="15" fill="none"/>${arcs}</svg><div><strong>${s.count}</strong><span>${s.count === 1 ? 'expense' : 'expenses'}</span></div></div>
  <div class="key">${s.ranked.map(([cat, n]) => `<button class="plain" data-category="${cat}"><i style="background:${palette[cat]}"></i><span>${cat}</span><b>${money(n)}</b></button>`).join('') || '<p>Your first expense will appear here.</p>'}</div>
  </div></article>`;
}
function note(s) {
  const top = s.ranked[0];
  return `<button class="plain note" data-view="ask">${ico('chat', 25)}<span><strong>Ask Penny</strong>
  ${top ? top[0] + ' accounts for ' + Math.round((top[1] / s.spent) * 100) + '% of your spending.' : 'Ask about your spending in English or Roman Urdu.'}</span>${ico('right', 18)}</button>`;
}
function overview(s) {
  return `<div class="grid"><div class="stack">${hero(s)}${listCard(s)}</div><div class="stack">${chart(s)}${categoryCard(s)}${note(s)}</div></div>`;
}
function totalsTable(s) {
  const pair = (l, n) => `<div class="between line"><span>${l}</span><b>${money(n)}</b></div>`;
  return `<div class="ledger">${pair('Opening balance', s.opening)}${pair('Money in', s.income)}${pair('Total available', s.available)}${pair('Spending', -s.spent)}${pair(month === thisMonth ? 'Balance left' : 'Closing balance', s.balance)}</div>`;
}
function insights(s) {
  const peak = Math.max(...s.days);
  return `<div class="grid"><div class="stack"><article class="paper"><h2>Monthly breakdown</h2>${totalsTable(s)}</article>
  <article class="paper"><h2>Daily patterns</h2>
  <div class="line between"><span>Per calendar day</span><b>${money(s.mean)}</b></div>
  <div class="line between"><span>Average expense</span><b>${s.count ? money(Math.round(s.spent / s.count)) : '—'}</b></div>
  <div class="line between"><span>Highest spending day</span><b>${peak ? monthDay(month + '-' + pad(s.days.indexOf(peak) + 1)) + ' · ' + money(peak) : '—'}</b></div>
  <p>${PennyAI.answer('compare', entries(), month, today, money)}</p></article></div>
  <div class="stack">${categoryCard(s)}${note(s)}
  <article class="paper"><h2>All time</h2>
  <div class="line between"><span>Money in</span><b>${money(s.allIn)}</b></div>
  <div class="line between"><span>Spent</span><b>${money(s.allOut)}</b></div>
  <div class="line between"><span>Current balance</span><b>${money(s.allIn - s.allOut)}</b></div></article></div></div>`;
}
function activity(s) {
  return `<article class="paper activity"><div class="filters">
    <div class="search">${ico('search')}<input type="search" id="find" aria-label="Search entries" placeholder="Search descriptions" value="${esc(filters.query || '')}"></div>
    <select id="filterType" aria-label="Type"><option value="">All types</option><option value="expense">Expenses</option><option value="income">Money in</option></select>
    <select id="filterCategory" aria-label="Category"><option value="">All categories</option>${categories.map((c) => '<option>' + c + '</option>').join('')}</select></div>
    <div id="results"></div></article>`;
}
function renderResults() {
  const s = compute(entries(), month, today);
  const matches = s.current.filter(
    (e) =>
      (!filters.query || e.description.toLowerCase().includes(filters.query.toLowerCase())) &&
      (!filters.cat || e.category === filters.cat) &&
      (!filters.type || e.type === filters.type) &&
      (!filters.date || e.date === filters.date),
  );
  const totals = compute(matches, month, today);
  $('#results').innerHTML =
    `<div class="between summary"><span>${filters.date ? monthDay(filters.date) + ' · ' : ''}${matches.length} ${matches.length === 1 ? 'entry' : 'entries'} · ${money(totals.spent)} spent${totals.income ? ' · ' + money(totals.income) + ' in' : ''}</span>${Object.values(filters).some(Boolean) ? '<button data-reset class="link">Clear filters</button>' : ''}</div>
    ${matches.map(row).join('') || empty('No matching entries', 'Try a different month or filter.')}`;
}
function ask(s) {
  return `<article class="paper assistant"><div class="ai-header"><span class="bot">${ico('chat', 30)}</span><h2>Where did your money go?</h2><p>Ask about your entries in English or Roman Urdu. Penny recognizes common spending questions offline.</p></div>
    <div aria-live="polite" id="messages">${chat.map(([q, a]) => `<div class="question">${esc(q)}</div><div class="answer">${esc(a)}</div>`).join('')}</div>
    <div class="questions">${['Monthly summary', 'Where did I spend the most?', 'Compare months', 'Aaj kitna kharcha hua?', 'How much on food?'].map((q) => `<button data-ask="${q}">${q}</button>`).join('')}</div>
    <form id="askForm"><input id="askInput" placeholder="Ask about your money…" aria-label="Question" maxlength="180" required><button class="primary" aria-label="Send question">${ico('send')}</button></form>
    <small class="local">${ico('lock', 14)} On-device assistant · No data uploaded</small></article>`;
}
function render() {
  $('#pageTitle').textContent = names[view];
  $('#monthLabel').innerHTML = `${ico('calendar', 17)} ${monthName(month)}`;
  $('[data-step="1"]').disabled = month === thisMonth;
  $('[data-step="-1"]').disabled = month <= '1000-01';
  $$('nav [data-view]').forEach((b) =>
    b.setAttribute('aria-current', b.dataset.view === view ? 'page' : 'false'),
  );
  $('[data-demo]').hidden = !!demo || saved.length > 0 || dataError;
  $('#notice').innerHTML = demo
    ? '<div class="demo">Sample wallet · Changes are temporary<button class="link" data-exit>Exit demo</button></div>'
    : dataError
      ? '<p role="alert">Unable to read your wallet. Saving is paused to protect existing entries. Check storage in this browser.</p>'
      : '';
  const s = compute(entries(), month, today);
  screenEl.innerHTML = { overview, transactions: activity, insights, ask }[view](s);
  if (view === 'transactions') {
    $('#filterType').value = filters.type || '';
    $('#filterCategory').value = filters.cat || '';
    renderResults();
  }
  if (view === 'ask') $('#messages').scrollTop = $('#messages').scrollHeight;
}
function go(next, params = {}) {
  view = Object.prototype.hasOwnProperty.call(names, next) ? next : 'overview';
  filters = params;
  if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
  render();
  window.scrollTo(0, 0);
}
function move(m) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m) || m > thisMonth || m < '1000-01') return;
  month = m;
  selectedDay = null;
  filters = {};
  chat = [];
  render();
}
function dialog(title, content) {
  sheet.innerHTML = `<div class="between"><h2 id="sheetTitle">${title}</h2><button class="ghost round" data-close aria-label="Close">${ico('close')}</button></div>
    <div id="problem" role="alert" hidden></div>${content}`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function startEdit(type, e) {
  draft = { id: e?.id || null, type, cat: e?.category || 'Food', picked: !!e };
  if (draft.cat === 'Income') draft.cat = 'Food';
  dialog(
    e ? 'Edit entry' : 'New entry',
    `
  <form id="entryForm">
    <div class="toggle wide"><button type="button" data-type="expense">Expense</button><button type="button" data-type="income">Money in</button></div>
    <label for="amount">Amount</label>
    <div class="moneyinput"><b>${symbols[settings.currency]}</b><input required id="amount" type="text" inputmode="decimal" autocomplete="off" maxlength="15" placeholder="0.00" value="${e ? e.amount : ''}"></div>
    <label for="description">Description</label><input required id="description" placeholder="What was it for?" maxlength="120" value="${esc(e?.description || '')}">
    <div id="categoryField"><label>Category</label><div class="choices">${categories.map((c) => `<button type="button" data-pick="${c}"><span class="chip ${c}">${ico(c, 19)}</span>${c}</button>`).join('')}</div></div>
    <label for="date">Date</label><input type="date" required id="date" min="1000-01-01" max="${today}" value="${e?.date || filters.date || (month === thisMonth ? today : month + '-' + dim(month))}">
    <div class="actions">${e ? '<button type="button" class="danger" data-delete aria-label="Delete entry">' + ico('trash') + '</button>' : ''}<button class="primary" type="submit" id="saveEntry"></button></div>
  </form>`,
  );
  updateEdit();
  $('#amount').focus();
  $('#amount').select();
}
function updateEdit() {
  const incoming = draft.type === 'income';
  $$('[data-type]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.type === draft.type));
  $$('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pick === draft.cat));
  $('#categoryField').hidden = incoming;
  $('#description').placeholder = incoming
    ? 'Salary, allowance or starting cash'
    : 'Lunch, bus fare or groceries';
  $('#saveEntry').textContent = draft.id ? 'Save changes' : incoming ? 'Add money' : 'Save expense';
}
function saveEntry() {
  const old = entries().find((e) => e.id === draft.id);
  const desc = $('#description').value.trim();
  if (!desc) return say('Add a short description.');
  const e = check({
    ...(old || {}),
    id: draft.id || uid(),
    type: draft.type,
    description: desc,
    manualDescription: !!old && (old.manualDescription || old.description!==desc),
    category: draft.type === 'income' ? 'Income' : draft.cat,
    amount: cents($('#amount').value) / 100,
    date: $('#date').value,
    createdAt: old?.createdAt || Date.now(),
  });
  if (e.date > today) throw Error('Choose today or an earlier date.');
  const rows = old ? entries().map((x) => (x.id === draft.id ? e : x)) : [...entries(), e];
  if (!persist(rows)) return;
  sheet.close();
  month = e.date.slice(0, 7);
  selectedDay = null;
  filters = {};
  render();
  say(old ? 'Changes saved.' : draft.type === 'income' ? 'Money added.' : 'Expense saved.');
}
function settingsSheet() {
  dialog(
    'Settings',
    `<p>${demo ? 'You’re exploring a separate sample wallet. Exit the demo to manage your records.' : 'Entries stay in this app or browser. Each device has its own wallet. Use CSV to move your records.'}</p>
    <label for="currency">Display currency</label><select id="currency" ${demo ? 'disabled' : ''}>
    ${Object.entries(symbols)
      .map(
        ([key, s]) =>
          `<option ${settings.currency === key ? 'selected' : ''} value="${key}">${key} · ${s}</option>`,
      )
      .join('')}</select>
    <p class="sub">This changes labels only. It does not convert amounts.</p>
    <div class="toolslist">
    ${!demo && window.PennyNative ? '<button data-sync>Automatic transactions</button>' : ""}
    ${!demo ? `<button data-export>${ico('download')} Export CSV</button><button data-import>${ico('upload')} Import Penny CSV</button>` : ''}
    ${installEvent ? '<button data-install>' + ico('download') + ' Install Penny</button>' : ''}
    <button ${demo ? 'data-exit' : 'data-demo'}>${ico('wallet')} ${demo ? 'Exit demo' : 'Explore a sample wallet'}</button>
    </div>`,
  );
}
let pending = [];
function previewImport(text) {
  try {
    const list = parseCsv(text);
    if (list.some((e) => e.date > today)) throw Error('Remove future dates before importing.');
    pending = newRows(saved, list);
    if (!pending.length) return say('No new entries to import.');
    dialog(
      'Review import',
      `<p>Import ${pending.length} new entries as ${settings.currency}? ${list.length - pending.length} matching entries will be skipped. Check that the currency matches.</p><button class="primary full" data-confirmimport>Import entries</button>`,
    );
  } catch (e) {
    say(e.message);
  }
}
function download() {
  if(window.PennyNative)return nativeCall('export',{csv:csv(saved)});
  const href = URL.createObjectURL(new Blob([csv(saved)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = 'Penny-' + today + '.csv';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 4000);
}
function askQuestion(q) {
  if (!q.trim()) return;
  chat.push([q.trim(), PennyAI.answer(q, entries(), month, today, money)]);
  chat = chat.slice(-10);
  render();
  $('#messages').scrollTop = $('#messages').scrollHeight;
  if (window.innerWidth < 700) $('#askForm').scrollIntoView({ block: 'nearest' });
}
function handleClick(b) {
  const d = b.dataset;
  if ('view' in d) return go(d.view);
  if ('step' in d) return move(shift(month, +d.step));
  if ('month' in d) {
    dialog(
      'Choose month',
      `<form id="monthForm"><label for="monthPick">Month</label><input type="month" id="monthPick" required min="1000-01" max="${thisMonth}" value="${month}"><div class="actions"><button type="button" class="soft" data-today>This month</button><button class="primary">View month</button></div></form>`,
    );
    return;
  }
  if ('today' in d) {
    sheet.close();
    return move(thisMonth);
  }
  if ('close' in d) return sheet.close();
  if ('demo' in d || 'exit' in d) {
    sheet.close();
    demo = 'demo' in d ? makeDemo() : null;
    month = thisMonth;
    selectedDay = null;
    chat = [];
    span = 7;
    return go('overview');
  }
  if ('settings' in d) return settingsSheet();
  if ('breakdown' in d)
    return dialog(
      monthName(month),
      totalsTable(compute(entries(), month, today)) +
        '<p>Opening balance carries forward all earlier money in minus expenses. If you just started tracking, record your starting cash as money in.</p><button class="primary full" data-add="income">Add money</button>',
    );
  if ('add' in d) return startEdit(d.add);
  if ('edit' in d) {
    const e = entries().find((x) => x.id === d.edit);
    if (e) return startEdit(e.type, e);
  }
  if ('type' in d) {
    draft.type = d.type;
    return updateEdit();
  }
  if ('pick' in d) {
    draft.cat = d.pick;
    draft.picked = true;
    return updateEdit();
  }
  if ('delete' in d) {
    const e = entries().find((x) => x.id === draft.id);
    return dialog(
      'Delete entry?',
      `<p>${esc(e.description)} · ${money(cents(e.amount))}</p><div class="actions"><button class="soft" data-close>Cancel</button><button class="danger" data-confirmdelete>Delete entry</button></div>`,
    );
  }
  if ('confirmdelete' in d && persist(entries().filter((x) => x.id !== draft.id))) {
    sheet.close();
    render();
    say('Entry removed.');
    return;
  }
  if ('span' in d || 'day' in d) {
    if (d.span) {
      span = +d.span;
      selectedDay = null;
    } else selectedDay = +d.day;
    $('.chart').outerHTML = chart(compute(entries(), month, today));
    $(d.day ? '[data-day="' + d.day + '"]' : '[data-span="' + span + '"]').focus({
      preventScroll: true,
    });
    return;
  }
  if ('category' in d) return go('transactions', { cat: d.category });
  if ('filterday' in d) return go('transactions', { date: d.filterday });
  if ('reset' in d) return go('transactions');
  if ('ask' in d) return askQuestion(d.ask);
  if ('export' in d) {
    if (!saved.length) return say('There are no entries to export.');
    return dialog(
      'Export CSV',
      `<p>All ${saved.length} entries · ${settings.currency}. Keep this file private. If your phone doesn’t support downloads, copy the text instead.</p>
      <textarea readonly id="exportText" aria-label="Penny CSV">${esc(csv(saved))}</textarea><div class="actions"><button class="soft" data-copy>Copy text</button><button class="primary" data-download>Download</button></div>`,
    );
  }
  if ('download' in d) return download();
  if ('copy' in d) {
    const field = $('#exportText');
    field.focus();
    field.select();
    if (navigator.clipboard?.writeText)
      navigator.clipboard
        .writeText(field.value)
        .then(() => say('CSV copied.'))
        .catch(() => say('Use Copy on the selected text.'));
    else say(document.execCommand('copy') ? 'CSV copied.' : 'Use Copy on the selected text.');
    return;
  }
  if ('import' in d)
    return dialog(
      'Import Penny CSV',
      `<p>Choose a file from Penny or paste the CSV below. You’ll review the count before adding entries.</p><input type="file" id="csvFile" accept=".csv,text/csv,text/plain"><textarea placeholder="Paste CSV here" id="rawCSV" aria-label="Paste CSV"></textarea><button class="primary full" data-readcsv>Review entries</button>`,
    );
  if ('readcsv' in d) return previewImport($('#rawCSV').value);
  if ('confirmimport' in d) {
    const now = Date.now();
    const merged = [...saved, ...pending.map((e, i) => ({ ...e, id: uid(), createdAt: now + i }))];
    if (persist(merged)) {
      sheet.close();
      month = pending
        .map((e) => e.date)
        .sort()
        .at(-1)
        .slice(0, 7);
      selectedDay = null;
      go('transactions');
      say('Imported ' + pending.length + ' entries.');
      pending = [];
    }
  }
  if ('install' in d && installEvent) {
    installEvent.prompt();
    installEvent = null;
    sheet.close();
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b && !b.disabled && (!b.form || b.type !== 'submit')) handleClick(b);
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  try {
    if (e.target.id === 'entryForm') saveEntry();
    if (e.target.id === 'askForm') askQuestion($('#askInput').value);
    if (e.target.id === 'monthForm') {
      const m = $('#monthPick').value;
      sheet.close();
      move(m);
    }
  } catch (err) {
    say(err.message);
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'find') {
    filters.query = e.target.value;
    renderResults();
  }
  if (e.target.id === 'description' && !draft.picked && draft.type === 'expense') {
    draft.cat = PennyAI.category(e.target.value) || 'Food';
    updateEdit();
  }
});
document.addEventListener('change', async (e) => {
  const val = e.target.value;
  if (e.target.id === 'filterType') {
    filters.type = val;
    if (val === 'income') {
      filters.cat = '';
      $('#filterCategory').value = '';
    }
    renderResults();
  }
  if (e.target.id === 'filterCategory') {
    filters.cat = val;
    if (val && filters.type === 'income') {
      filters.type = '';
      $('#filterType').value = '';
    }
    renderResults();
  }
  if (e.target.id === 'currency') {
    try {
      const next = { ...settings, currency: val };
      if(window.PennyNative)nativeCall('currency',next);
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      settings = next;
      chat = [];
      render();
    } catch {
      $('#currency').value = settings.currency;
      say('Cannot save currency preference.');
    }
  }
  if (e.target.id === 'csvFile') {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5000000) return say('CSV must be under 5 MB.');
    try {
      const text = await file.text();
      if ($('#rawCSV')) $('#rawCSV').value = text;
    } catch {
      say('Unable to read this file.');
    }
  }
});
sheet.addEventListener('click', (e) => {
  if (e.target !== sheet) return;
  const r = sheet.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    sheet.close();
});
function tick() {
  const next = localDate();
  if (today === next) return;
  const current = month === thisMonth;
  today = next;
  thisMonth = next.slice(0, 7);
  if (current) month = thisMonth;
  selectedDay = null;
  chat = [];
  render();
}
setInterval(tick, 60000);
document.addEventListener('visibilitychange', tick);
window.addEventListener('storage', (e) => {
  if (e.key === KEY || e.key === SETTINGS_KEY) location.reload();
});
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
});
if (
  'serviceWorker' in navigator &&
  !window.PennyNative &&
  location.protocol !== 'file:'
)
  navigator.serviceWorker.register('./sw.js').catch(() => {});
go(location.hash.slice(1));

