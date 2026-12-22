'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const CATS = ['Rice & Atta', 'Pulses', 'Oil & Ghee', 'Spices', 'Sugar & Salt', 'Tea & Coffee', 'Snacks & Biscuits', 'Beverages', 'Dairy', 'Personal Care', 'Cleaning', 'Other'];
const EXPC = ['Rent', 'Salary', 'Electricity', 'Transport', 'Packaging', 'Repairs', 'Tea & Snacks', 'Other'];
let cfg = { url: localStorage.kUrl || 'https://script.google.com/macros/s/AKfycbzs9TDrn7GL-_Z5W1V2buKdGh_WxiKxTIt-8O7hYmM22W7vBDuRpnhazkvkprHahH9Qcw/exec', token: localStorage.kToken || '' }, D = null, P = [];

const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const money = n => '₹' + (Math.round((+n || 0) * 100) / 100).toLocaleString('en-IN');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const prod = n => P.find(p => p.name.toLowerCase() === String(n).trim().toLowerCase());
const need = p => { if (!p) throw new Error('Pick the product from the list'); return p; };

function toast(m, bad) {
  const t = $('#toast'); t.textContent = m; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', 3500);
}
async function api(action, data = {}) {
  if (!cfg.url) { $('#dCfg').showModal(); throw new Error('Connect your Google Sheet first'); }
  const r = await fetch(cfg.url, { method: 'POST', body: JSON.stringify({ token: cfg.token, action, data }) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error);
  return j.data;
}

/* ---------- navigation ---------- */
function go(v) {
  $$('.view').forEach(x => x.classList.toggle('hide', x.id !== v));
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  if (v === 'rep') report();
  scrollTo(0, 0);
}
$$('nav button').forEach(b => b.onclick = () => go(b.dataset.v));

/* ---------- load + draw dashboard ---------- */
async function loadAll() {
  try {
    D = await api('dashboard', { today: today() }); P = D.all;
    try { localStorage.kCache = JSON.stringify({ day: today(), D }); } catch {}
    applyName();
    draw();
  } catch (e) { toast(e.message, 1); }
}
function draw() {
  const c = ([l, v, s = '', k = '']) => `<div class="card ${k}"><small>${l}</small><b>${v}</b><small>${s}</small></div>`;
  $('#cards').innerHTML = [
    ["Today's Sales", money(D.todaySales)], ["Today's Profit", money(D.todayProfit)],
    ['Expenses Today', money(D.todayExpenses), 'This month ' + money(D.monthExpenses)],
    ['Total Products', D.products], ['Stock Value', money(D.stockValue)],
    ['Low Stock', D.low.length, '', D.low.length ? 'warn' : ''], ['Out of Stock', D.out.length, '', D.out.length ? 'bad' : ''],
    ['Monthly Sales', money(D.monthSales)], ['Monthly Profit', money(D.monthProfit)]
  ].map(c).join('');
  const mx = Math.max(1, ...D.chart.map(d => d.sales));
  $('#chart').innerHTML = D.chart.map(d => `<div class="day"><div class="bars"><i style="height:${d.sales / mx * 100}%"></i><b style="height:${Math.max(0, d.profit) / mx * 100}%"></b></div><small>${d.date.slice(8)}/${d.date.slice(5, 7)}</small></div>`).join('') || '<p class="muted">Charts appear after your first sale.</p>';
  const ex = P.filter(p => p.exp && p.exp <= addDays(today(), 30));
  const al = (t, a, f) => a.length ? `<div class="alert"><b>${t}</b>${a.map(p => `<div>${esc(p.name)} ${f(p)}</div>`).join('')}</div>` : '';
  $('#alerts').innerHTML = al('🔴 Out of stock', D.out, () => '') + al('🟠 Low stock', D.low, p => `– ${p.stock} left (alert at ${p.min})`) + al('⏰ Expiring within 30 days', ex, p => '– ' + p.exp);
  $('#plist').innerHTML = P.map(p => `<option value="${esc(p.name)}">`).join('');
  $('#eSum').textContent = `Today ${money(D.todayExpenses)} · This month ${money(D.monthExpenses)}`;
  drawStock();
}

/* ---------- products ---------- */
function drawStock() {
  const q = $('#q').value.trim().toLowerCase();
  $('#plistBox').innerHTML = P.filter(p => !q || (p.name + ' ' + p.cat).toLowerCase().includes(q)).map(p => {
    const st = p.stock <= 0 ? ['Out', 'bad'] : p.stock <= p.min ? ['Low', 'warn'] : ['OK', 'ok'];
    return `<div class="item"><div><b>${esc(p.name)}</b> <span class="tag ${st[1]}">${st[0]}</span><br><small>${esc(p.cat)} · Stock <b>${p.stock}</b> · Buy ${money(p.buy)} · Sell ${money(p.sell)}${p.exp ? ' · Exp ' + p.exp : ''}</small></div>
      <div class="acts"><button data-a="buy" data-id="${p.id}" aria-label="Add stock">➕</button><button data-a="edit" data-id="${p.id}" aria-label="Edit">✏️</button><button data-a="del" data-id="${p.id}" aria-label="Delete">🗑</button></div></div>`;
  }).join('') || '<p class="muted">No products yet. Tap “+ Add product”.</p>';
  addPhotos();
}
let qT;
$('#q').oninput = () => { clearTimeout(qT); qT = setTimeout(drawStock, 150); };
$('#addProd').onclick = () => openProd();
$('#plistBox').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  const p = P.find(x => x.id === b.dataset.id); if (!p) return;
  if (b.dataset.a === 'edit') openProd(p);
  if (b.dataset.a === 'buy') { go('buy'); const f = $('#fBuy'); f.elements.product.value = p.name; f.elements.price.value = p.buy; prev(f); }
  if (b.dataset.a === 'del' && confirm(`Delete "${p.name}"? Past sales stay in your records.`)) {
    const row = b.closest('.item'); row.classList.add('bye');
    try { await api('deleteProduct', { id: p.id }); toast('Deleted'); loadAll(); } catch (x) { row.classList.remove('bye'); toast(x.message, 1); }
  }
};
function openProd(p) {
  const f = $('#fProd'); f.reset(); $('#pErr').textContent = '';
  Object.entries({ pid: p?.id || '', pname: p?.name || '', cat: p?.cat || CATS[0], buy: p?.buy ?? '', sell: p?.sell ?? '', open: p?.open ?? '', min: p?.min ?? 5, exp: p?.exp || '' })
    .forEach(([k, v]) => f.elements[k].value = v);
  picked = null; oldName = key(p?.name); preview(imgs[oldName]);
  $('#dProd').showModal();
}
$('#pCancel').onclick = () => $('#dProd').close();
$('#fProd').onsubmit = async e => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target)), b = e.target.querySelector('.big'); b.disabled = true;
  try {
    await api('saveProduct', { id: v.pid, name: v.pname, cat: v.cat, buy: +v.buy, sell: +v.sell, open: +v.open || 0, min: +v.min || 0, exp: v.exp });
    const pic = picked || imgs[oldName];
    if (pic) { imgs[key(v.pname)] = pic; store('kImgs', imgs); }
    $('#dProd').close(); toast('Product saved ✔'); loadAll();
  } catch (x) { $('#pErr').textContent = x.message; }
  b.disabled = false;
};

/* ---------- sale / purchase / expense forms ---------- */
function prev(f) {
  const p = prod(f.elements.product?.value || ''), q = +f.elements.qty?.value || 0, pr = +f.elements.price?.value || 0;
  if (f.querySelector('.hint')) f.querySelector('.hint').textContent = p ? `In stock: ${p.stock} · Cost ${money(p.buy)}` : '';
  if (f.querySelector('.total')) f.querySelector('.total').textContent = q && pr ? `Total ${money(q * pr)}` + (f.id === 'fSale' && p ? ` · Profit ${money((pr - p.buy) * q)}` : '') : '';
}
['fSale', 'fBuy'].forEach(id => {
  const f = $('#' + id);
  f.oninput = e => {
    if (e.target.name === 'product') { const p = prod(e.target.value); if (p) f.elements.price.value = id === 'fSale' ? p.sell : p.buy; }
    prev(f);
  };
});
function resetForm(f) { f.reset(); f.querySelectorAll('[type=date]').forEach(i => i.value = today()); f.querySelectorAll('.hint,.total').forEach(x => x.textContent = ''); }
async function save(e, action, build) { // the same id is re-sent on retry, so double taps never create duplicates
  e.preventDefault();
  const f = e.target, b = f.querySelector('.big'); b.disabled = true;
  try {
    const data = build(Object.fromEntries(new FormData(f)));
    f.dataset.id = f.dataset.id || 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const r = await api(action, { ...data, id: f.dataset.id });
    delete f.dataset.id; resetForm(f); toast(r && r.dup ? 'Already saved ✔' : 'Saved ✔'); loadAll();
  } catch (x) { toast(x.message, 1); }
  b.disabled = false;
}
$('#fSale').onsubmit = e => save(e, 'addSale', v => ({ pid: need(prod(v.product)).id, date: v.date, qty: +v.qty, price: +v.price, pay: v.pay }));
$('#fBuy').onsubmit = e => save(e, 'addPurchase', v => ({ pid: need(prod(v.product)).id, date: v.date, supplier: v.supplier, qty: +v.qty, price: +v.price }));
$('#fExp').onsubmit = e => save(e, 'addExpense', v => ({ date: v.date, cat: v.cat, desc: v.desc, amount: +v.amount }));

/* ---------- date-wise report ---------- */
let R = null;
async function report() {
  const d = $('#rDate').value || today(); $('#rDate').value = d;
  $('#rBox').innerHTML = '<p class="muted">Loading…</p>';
  try { R = await api('report', { from: d, to: d }); } catch (e) { $('#rBox').innerHTML = ''; return toast(e.message, 1); }
  const t = R.days[0] || { sales: 0, purchases: 0, expenses: 0, profit: 0 }, sold = {};
  R.sales.forEach(s => { const o = sold[s.name] ||= { q: 0, t: 0 }; o.q += s.qty; o.t += s.total; });
  const ent = (k, a, f) => a.map(x => `<div class="item"><div>${f(x)}</div><div class="acts"><button data-k="${k}" data-id="${x.id}" aria-label="Delete">🗑</button></div></div>`).join('') || '<p class="muted">None</p>';
  $('#rBox').innerHTML = `<div class="grid">
    <div class="card"><small>Total Sales</small><b>${money(t.sales)}</b></div><div class="card"><small>Total Purchases</small><b>${money(t.purchases)}</b></div>
    <div class="card"><small>Total Expenses</small><b>${money(t.expenses)}</b></div><div class="card"><small>Total Profit</small><b>${money(t.profit)}</b></div></div>
    <h3>Products sold</h3>${Object.entries(sold).map(([n, o]) => `<div class="item"><div><b>${esc(n)}</b></div><div>${o.q} · ${money(o.t)}</div></div>`).join('') || '<p class="muted">Nothing sold</p>'}
    <h3>Sales entries</h3>${ent('sale', R.sales, x => `${esc(x.name)} × ${x.qty}<br><small>${money(x.total)} · profit ${money(x.profit)} · ${esc(x.pay)}</small>`)}
    <h3>Purchases</h3>${ent('purchase', R.buys, x => `${esc(x.name)} × ${x.qty}<br><small>${money(x.total)} · ${esc(x.supplier || '')}</small>`)}
    <h3>Expenses</h3>${ent('expense', R.exps, x => `${esc(x.cat)} ${money(x.amount)}<br><small>${esc(x.desc || '')}</small>`)}
    <h3>Remaining stock at end of day</h3>${R.stock.map(s => `<div class="item"><div>${esc(s.name)}</div><div><b>${s.at}</b></div></div>`).join('') || '<p class="muted">No products</p>'}`;
}
$('#rDate').onchange = report;
$('#rBox').onclick = async e => {
  const b = e.target.closest('button[data-k]'); if (!b || !confirm('Delete this entry? Stock will be corrected.')) return;
  const row = b.closest('.item'); row.classList.add('bye');
  try { await api('deleteEntry', { kind: b.dataset.k, id: b.dataset.id }); toast('Deleted'); report(); loadAll(); } catch (x) { row.classList.remove('bye'); toast(x.message, 1); }
};

/* ---------- Excel downloads ---------- */
$$('.dl button').forEach(b => b.onclick = () => exportXl(b.dataset.x));
async function exportXl(kind) {
  const d = $('#rDate').value || today(); let from = d, to = d, name = 'Daily_' + d;
  if (kind === 'week') { from = addDays(d, -6); name = `Weekly_${from}_to_${d}`; }
  if (kind === 'month' || kind === 'pl') {
    const [y, m] = d.split('-'); from = `${y}-${m}-01`; to = `${y}-${m}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
    name = (kind === 'pl' ? 'ProfitLoss_' : 'Monthly_') + `${y}-${m}`;
  }
  if (typeof XLSX === 'undefined') await new Promise(done => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload = s.onerror = done; document.head.append(s);
  });
  if (typeof XLSX === 'undefined') return toast('Excel tool did not load. Check internet and reload.', 1);
  const wb = XLSX.utils.book_new(), add = (n, rows) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), n);
  try {
    if (kind === 'stock') {
      name = 'Stock_' + today();
      add('Stock', [['Product', 'Category', 'Stock', 'Alert at', 'Purchase price', 'Selling price', 'Stock value', 'Expiry'],
        ...P.map(p => [p.name, p.cat, p.stock, p.min, p.buy, p.sell, p.stock * p.buy, p.exp])]);
    } else {
      const r = await api('report', { from, to }), sum = k => r.days.reduce((a, x) => a + x[k], 0);
      if (kind === 'pl') {
        const cat = {}; r.exps.forEach(x => cat[x.cat] = (cat[x.cat] || 0) + x.amount);
        add('Profit & Loss', [['Profit & Loss', from + ' to ' + to], ['Sales', sum('sales')], ['Cost of goods sold', sum('sales') - sum('gross')], ['Gross profit', sum('gross')], [],
          ['Expenses'], ...Object.entries(cat), ['Total expenses', sum('expenses')], [], ['NET PROFIT', sum('profit')]]);
      } else {
        add('Summary', [['Date', 'Sales', 'Purchases', 'Expenses', 'Gross Profit', 'Profit'], ...r.days.map(x => [x.date, x.sales, x.purchases, x.expenses, x.gross, x.profit]),
          ['TOTAL', sum('sales'), sum('purchases'), sum('expenses'), sum('gross'), sum('profit')]]);
        add('Sales', [['Date', 'Product', 'Qty', 'Price', 'Total', 'Profit', 'Payment'], ...r.sales.map(x => [x.date, x.name, x.qty, x.price, x.total, x.profit, x.pay])]);
        add('Purchases', [['Date', 'Product', 'Supplier', 'Qty', 'Price', 'Total'], ...r.buys.map(x => [x.date, x.name, x.supplier, x.qty, x.price, x.total])]);
        add('Expenses', [['Date', 'Category', 'Description', 'Amount'], ...r.exps.map(x => [x.date, x.cat, x.desc, x.amount])]);
        add('Stock on ' + to, [['Product', 'Category', 'Stock', 'Alert at'], ...r.stock.map(s => [s.name, s.cat, s.at, s.min])]);
      }
    }
    XLSX.writeFile(wb, name + '.xlsx');
  } catch (e) { toast(e.message, 1); }
}

/* ---------- settings + start ---------- */
$('#gear').onclick = () => { $('#fCfg').elements.url.value = cfg.url; $('#fCfg').elements.token.value = cfg.token; $('#dCfg').showModal(); };
$('#cCancel').onclick = () => $('#dCfg').close();
$('#fCfg').onsubmit = e => {
  e.preventDefault();
  localStorage.removeItem('kCache');
  cfg.url = e.target.elements.url.value.trim(); cfg.token = e.target.elements.token.value.trim();
  localStorage.kUrl = cfg.url; localStorage.kToken = cfg.token;
  $('#dCfg').close(); loadAll();
};
$$('select[name=cat]').forEach(s => (s.closest('#fExp') ? EXPC : CATS).forEach(c => s.add(new Option(c, c))));
$$('input[type=date]').forEach(i => { if (!i.closest('#fProd')) i.value = today(); });

/* ================= ADD-ONS ================= */
function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }
function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { alert('Phone storage is full'); } }
function key(x) { return String(x || '').trim().toLowerCase(); }

/* store name */
function applyName() {
  const n = load('kName', '') || D?.settings?.StoreName || 'MY KIRANA STORE';
  $('#store').textContent = '🛒 ' + n; document.title = n;
}
$('#fCfg').insertAdjacentHTML('beforeend', '<label>Store name<input id="sName"></label><button type="button" class="ghost" id="sSave">Save name</button><button type="button" class="ghost" id="lockNow">Log out</button>');
$('#sName').value = load('kName', '');
$('#sSave').onclick = () => { store('kName', $('#sName').value.trim()); applyName(); $('#dCfg').close(); toast('Store name saved'); };
$('#lockNow').onclick = () => { localStorage.removeItem('kIn'); localStorage.removeItem('kCache'); location.reload(); };
applyName();

/* product photos (kept on this phone) */
var imgs = load('kImgs', {}), picked = null, oldName = '';
$('#fProd h2').insertAdjacentHTML('afterend', '<label>Product photo<input type="file" id="pFile" accept="image/*"></label><img id="pPrev" class="pimg" alt="" hidden>');
function preview(src) { $('#pFile').value = ''; $('#pPrev').hidden = !src; if (src) $('#pPrev').src = src; }
$('#pFile').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const im = new Image();
  im.onload = () => {
    const c = document.createElement('canvas'), m = Math.min(im.width, im.height);
    c.width = c.height = 200;
    c.getContext('2d').drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, 200, 200);
    picked = c.toDataURL('image/jpeg', .7); $('#pPrev').src = picked; $('#pPrev').hidden = false;
    URL.revokeObjectURL(im.src);
  };
  im.src = URL.createObjectURL(f);
};
function addPhotos() {
  $$('#plistBox .item').forEach(row => {
    const src = imgs[key(row.querySelector('b').textContent)];
    if (src) row.insertAdjacentHTML('afterbegin', `<img class="pimg" alt="" src="${src}">`);
  });
}

/* email OTP login */
async function otpApi(data) {
  const r = await fetch('https://script.google.com/macros/s/AKfycbyLlv9Iqfj1LxGM26NJxToVMAIR1tbnCdWKOc8_7yty1MKhe1iA7PpPrw0TYYaSzx3Z/exec', { method: 'POST', body: JSON.stringify(data) });
  return r.json();
}
function showLock() {
  const d = document.createElement('div'); d.id = 'lock';
  d.innerHTML = `<form><h2>Log in</h2><p>OTP will be sent to the shop email.</p>
  <button type="button" id="send">Send OTP</button>
  <div class="otp"><input name="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" aria-label="6-digit OTP" required>${[0, 1, 2, 3, 4, 5].map(i => `<span style="--i:${i}" aria-hidden="true"></span>`).join('')}</div>
  <p class="err" role="status"></p><button id="ver">Verify and log in</button></form>`;
  document.body.append(d);
  const msg = t => d.querySelector('.err').textContent = t;
  async function run(data, btn) {
    btn.disabled = true; msg('Please wait...');
    try { const r = await otpApi(data); msg(r.msg); return r.ok; }
    catch (err) { msg('Could not connect: ' + err.message); return false; }
    finally { btn.disabled = false; }
  }
  const form = d.querySelector('form'), box = d.querySelector('.otp'), inp = box.querySelector('input'),
    cells = [...box.querySelectorAll('span')], ver = d.querySelector('#ver');
  let busy = false;
  const paint = () => cells.forEach((c, i) => {
    c.textContent = inp.value[i] || '';
    c.classList.toggle('full', i < inp.value.length);
    c.classList.toggle('cur', i === Math.min(inp.value.length, 5));
  });
  inp.oninput = () => {
    inp.value = inp.value.replace(/\D/g, '').slice(0, 6);
    box.classList.remove('bad'); paint();
    if (inp.value.length === 6) form.requestSubmit(ver);
  };
  paint();
  const send = d.querySelector('#send');
  box.insertAdjacentHTML('afterend', '<p id="timer" aria-live="off"></p>');
  const timer = d.querySelector('#timer');
  let tick;
  function startTimer() {
    const start = Date.now();
    clearInterval(tick);
    const update = () => {
      if (!d.isConnected) return clearInterval(tick);
      const gone = Math.floor((Date.now() - start) / 1000);
      const left = Math.max(0, 300 - gone), wait = Math.max(0, 30 - gone);
      timer.textContent = left
        ? `OTP valid: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
        : 'OTP expired. Tap Resend OTP.';
      send.disabled = wait > 0;
      send.textContent = wait ? `Resend OTP (${wait}s)` : 'Resend OTP';
      if (!left) clearInterval(tick);
    };
    update();
    tick = setInterval(update, 1000);
  }
  send.onclick = async () => {
    if (await run({ action: 'send' }, send)) {
      inp.value = ''; paint(); inp.focus();
      startTimer();
    }
  };
  form.onsubmit = async e => {
    e.preventDefault();
    if (busy) return;
    busy = true; inp.readOnly = true; box.classList.remove('bad'); box.classList.add('wait');
    const ok = await run({ action: 'verify', otp: inp.value }, ver);
    box.classList.remove('wait');
    const pause = ms => new Promise(r => setTimeout(r, ms));
    inp.blur();
    for (const c of cells) { // color boxes one by one
      c.classList.add(ok ? 'g' : 'r');
      await pause(120);
    }
    await pause(300);
    box.classList.add(ok ? 'good' : 'no'); // then ✓ or ✕
    if (ok) {
      store('kIn', Date.now() + 12 * 3600 * 1000);
      setTimeout(() => d.remove(), 1100);
      return;
    }
    await pause(1100);
    box.classList.remove('no');
    cells.forEach(c => c.classList.remove('r'));
    inp.value = ''; paint();
    busy = false; inp.readOnly = false; inp.focus();
  };
}
if (!(load('kIn', 0) > Date.now())) showLock();

/* start */
const cache = load('kCache', null);
if (cfg.token && cache?.day === today()) { D = cache.D; P = D.all; applyName(); draw(); }
if (cfg.token) loadAll(); else toast('Tap ⚙️ and enter your secret token');

/* glass nav icons */
const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  sell: 'M7 4h11M7 9h11M7 4c9 0 9 10 0 10l8 7',
  buy: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  stock: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',
  exp: 'M3 6h18v13H3zM3 10h18M16 15h2',
  rep: 'M4 20h16M7 20v-7M12 20V5M17 20v-10'
};
$$('nav button').forEach(b => b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[b.dataset.v]}"/></svg><small>${b.querySelector('small').textContent}</small>`);

/* dark + glow toggle */
$('#gear').insertAdjacentHTML('beforebegin', '<button id="theme" type="button" aria-label="Dark mode"></button>');
function setTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  $('#theme').textContent = dark ? '☀️' : '🌙';
}
setTheme(load('kTheme', false));
$('#theme').onclick = e => {
  const dark = !document.documentElement.classList.contains('dark'), r = e.currentTarget.getBoundingClientRect(), s = document.documentElement.style;
  s.setProperty('--x', r.x + r.width / 2 + 'px'); s.setProperty('--y', r.y + r.height / 2 + 'px');
  store('kTheme', dark);
  document.startViewTransition ? document.startViewTransition(() => setTheme(dark)) : setTheme(dark);
};
