/* =============================================
   FINANCIAL OS — APP LOGIC
   app.js
   ============================================= */

// ─── DEFAULT DATA ────────────────────────────────────────
const DEFAULTS = {
  income: 4400,
  checking: 1800,
  efBalance: 1200,
  efMonths: 6,
  passive: 0,
  liabilities: 12000,
  stocksTotal: 800,
  roth: 500,
  bizAssets: 0,
  realEstate: 0,
  vehicle: 8000,
  otherAssets: 0,
  expenses: [
    { name: 'Rent', amount: 1100 },
    { name: 'Car payment', amount: 380 },
    { name: 'Car insurance', amount: 150 },
    { name: 'Utilities', amount: 120 },
    { name: 'Groceries', amount: 300 },
    { name: 'Phone', amount: 60 },
    { name: 'Subscriptions', amount: 45 },
  ],
  buckets: [
    { name: 'Emergency Fund', current: 1200, target: 0, priority: 1 },
    { name: 'Tax Reserve', current: 500, target: 2000, priority: 2 },
    { name: 'Business Startup', current: 800, target: 5000, priority: 3 },
    { name: 'Wedding Fund', current: 200, target: 8000, priority: 4 },
    { name: 'House Down Payment', current: 0, target: 20000, priority: 5 },
    { name: 'Investments', current: 800, target: 50000, priority: 6 },
  ],
  allocBuckets: [
    { name: 'Business Startup', pct: 40 },
    { name: 'Investments', pct: 30 },
    { name: 'Wedding Fund', pct: 20 },
    { name: 'Fun Money', pct: 10 },
  ],
  stocks: [
    { ticker: 'VTI', name: 'Vanguard Total Market', shares: 2, basis: 220, price: 245 },
    { ticker: 'SCHD', name: 'Schwab Dividend ETF', shares: 5, basis: 72, price: 80 },
  ],
};

// ─── STATE ───────────────────────────────────────────────
let state = {};
let assetChart = null;
let prevLevel = null;

// ─── PERSISTENCE ─────────────────────────────────────────
function save() {
  localStorage.setItem('finOS_state', JSON.stringify(state));
}

function load() {
  const raw = localStorage.getItem('finOS_state');
  if (raw) {
    try { state = JSON.parse(raw); return; } catch(e) {}
  }
  loadDefaults();
}

function loadDefaults() {
  state = JSON.parse(JSON.stringify(DEFAULTS));
  save();
  syncInputs();
  renderAll();
}

function clearAll() {
  if (!confirm('Clear all data and start fresh? This cannot be undone.')) return;
  localStorage.removeItem('finOS_state');
  loadDefaults();
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'financial-os-data.json';
  a.click(); URL.revokeObjectURL(url);
}

function importData(e) {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      state = JSON.parse(ev.target.result);
      save(); syncInputs(); renderAll();
      alert('Data imported successfully!');
    } catch { alert('Invalid JSON file.'); }
  };
  reader.readAsText(file);
  e.target.value = '';
}

// ─── HELPERS ─────────────────────────────────────────────
const fmt = n => '$' + Math.round(n).toLocaleString();
const fmtD = n => n < 0 ? '-$' + Math.round(Math.abs(n)).toLocaleString() : '$' + Math.round(n).toLocaleString();
const pct = (a, b) => b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0;

function totalExpenses() {
  return (state.expenses || []).reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
}

function efTarget() {
  return totalExpenses() * (state.efMonths || 6);
}

function totalAssets() {
  const ef = parseFloat(state.efBalance) || 0;
  return (
    (parseFloat(state.checking) || 0) +
    ef +
    (parseFloat(state.stocksTotal) || 0) +
    (parseFloat(state.roth) || 0) +
    (parseFloat(state.bizAssets) || 0) +
    (parseFloat(state.realEstate) || 0) +
    (parseFloat(state.vehicle) || 0) +
    (parseFloat(state.otherAssets) || 0)
  );
}

function netWorth() {
  return totalAssets() - (parseFloat(state.liabilities) || 0);
}

function getActiveBucket() {
  const buckets = [...(state.buckets || [])].sort((a, b) => a.priority - b.priority);
  // Patch EF target from formula
  for (const b of buckets) {
    if (b.priority === 1 || b.name.toLowerCase().includes('emergency')) {
      b.target = efTarget();
    }
  }
  return buckets.find(b => (parseFloat(b.current) || 0) < (parseFloat(b.target) || 0));
}

// ─── TAB SWITCHING ────────────────────────────────────────
function switchTab(name) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.getElementById('tab-' + name).classList.add('active');
  document.getElementById('tab-dash-btn').classList.toggle('active-tab', name === 'dashboard');
  document.getElementById('tab-set-btn').classList.toggle('active-tab', name === 'settings');
}

function toggleDark() {
  document.body.classList.toggle('light');
  document.body.classList.toggle('dark');
}

// ─── SYNC INPUTS FROM STATE ────────────────────────────────
function syncInputs() {
  const fields = ['income','checking','efBalance','efMonths','passive','liabilities',
    'stocksTotal','roth','bizAssets','realEstate','vehicle','otherAssets'];
  for (const f of fields) {
    const el = document.getElementById('s-' + f.replace(/([A-Z])/g, '-$1').toLowerCase().replace('--','-'));
    if (el) el.value = state[f] || '';
  }
  // EF months toggle
  document.querySelectorAll('#ef-months-toggle button').forEach(b => {
    b.classList.remove('active-mo');
    if (parseInt(b.textContent) === state.efMonths) b.classList.add('active-mo');
  });
  renderExpenseItems();
  renderBucketItems();
  renderAllocItems();
  renderStockItems();
}

function saveAndRender() {
  // Pull all simple fields
  const map = {
    's-income': 'income',
    's-checking': 'checking',
    's-ef-balance': 'efBalance',
    's-passive': 'passive',
    's-liabilities': 'liabilities',
    's-stocks-total': 'stocksTotal',
    's-roth': 'roth',
    's-biz-assets': 'bizAssets',
    's-real-estate': 'realEstate',
    's-vehicle': 'vehicle',
    's-other-assets': 'otherAssets',
  };
  for (const [id, key] of Object.entries(map)) {
    const el = document.getElementById(id);
    if (el) state[key] = parseFloat(el.value) || 0;
  }
  save(); renderAll();
}

// ─── EXPENSE ITEMS ────────────────────────────────────────
function renderExpenseItems() {
  const container = document.getElementById('expense-items');
  if (!container) return;
  container.innerHTML = (state.expenses || []).map((e, i) => `
    <div class="expense-item">
      <div>
        <div class="item-label">Name</div>
        <input class="settings-input" type="text" value="${e.name}" oninput="state.expenses[${i}].name=this.value;save();renderAll()">
      </div>
      <div>
        <div class="item-label">Amount ($)</div>
        <input class="settings-input" type="number" value="${e.amount}" oninput="state.expenses[${i}].amount=parseFloat(this.value)||0;save();renderAll()">
      </div>
      <button class="del-btn" onclick="state.expenses.splice(${i},1);save();renderExpenseItems();renderAll()">×</button>
    </div>
  `).join('');
}

function addExpense() {
  state.expenses = state.expenses || [];
  state.expenses.push({ name: 'New expense', amount: 0 });
  save(); renderExpenseItems(); renderAll();
}

// ─── BUCKET ITEMS ─────────────────────────────────────────
function renderBucketItems() {
  const container = document.getElementById('bucket-items');
  if (!container) return;
  container.innerHTML = (state.buckets || []).map((b, i) => `
    <div class="bucket-item">
      <div>
        <div class="item-label">Name</div>
        <input class="settings-input" type="text" value="${b.name}" oninput="state.buckets[${i}].name=this.value;save();renderAll()">
      </div>
      <div>
        <div class="item-label">Current ($)</div>
        <input class="settings-input" type="number" value="${b.current}" oninput="state.buckets[${i}].current=parseFloat(this.value)||0;save();renderAll()">
      </div>
      <div>
        <div class="item-label">Target ($)</div>
        <input class="settings-input" type="number" value="${b.target}" oninput="state.buckets[${i}].target=parseFloat(this.value)||0;save();renderAll()">
      </div>
      <div>
        <div class="item-label">Priority</div>
        <input class="settings-input" type="number" min="1" value="${b.priority}" oninput="state.buckets[${i}].priority=parseInt(this.value)||1;save();renderAll()">
      </div>
      <button class="del-btn" onclick="state.buckets.splice(${i},1);save();renderBucketItems();renderAll()">×</button>
    </div>
  `).join('');
}

function addBucket() {
  state.buckets = state.buckets || [];
  const maxP = state.buckets.reduce((m, b) => Math.max(m, b.priority), 0);
  state.buckets.push({ name: 'New bucket', current: 0, target: 1000, priority: maxP + 1 });
  save(); renderBucketItems(); renderAll();
}

// ─── ALLOC ITEMS ──────────────────────────────────────────
function renderAllocItems() {
  const container = document.getElementById('alloc-items');
  if (!container) return;
  const buckets = state.allocBuckets || [];
  container.innerHTML = buckets.map((b, i) => `
    <div class="alloc-item">
      <div>
        <div class="item-label">Bucket</div>
        <input class="settings-input" type="text" value="${b.name}" oninput="state.allocBuckets[${i}].name=this.value;save();renderAllocItems()">
      </div>
      <div>
        <div class="item-label">%</div>
        <input class="settings-input" type="number" min="0" max="100" value="${b.pct}" oninput="state.allocBuckets[${i}].pct=parseFloat(this.value)||0;save();renderAlloc();renderAllocItems()">
      </div>
      <button class="del-btn" onclick="state.allocBuckets.splice(${i},1);save();renderAllocItems();renderAll()">×</button>
    </div>
  `).join('');
  const total = buckets.reduce((s, b) => s + (b.pct || 0), 0);
  const el = document.getElementById('alloc-total');
  if (el) {
    el.textContent = 'Total: ' + total + '%' + (Math.abs(total - 100) < 1 ? ' ✓' : ' — must equal 100%');
    el.className = 'alloc-total ' + (Math.abs(total - 100) < 1 ? 'ok' : 'bad');
  }
}

function addAllocBucket() {
  state.allocBuckets = state.allocBuckets || [];
  state.allocBuckets.push({ name: 'New bucket', pct: 0 });
  save(); renderAllocItems();
}

// ─── STOCK ITEMS ──────────────────────────────────────────
function renderStockItems() {
  const container = document.getElementById('stock-items');
  if (!container) return;
  container.innerHTML = (state.stocks || []).map((s, i) => `
    <div class="stock-item">
      <div>
        <div class="item-label">Ticker</div>
        <input class="settings-input" type="text" value="${s.ticker}" oninput="state.stocks[${i}].ticker=this.value.toUpperCase();save();renderStockTable()">
      </div>
      <div>
        <div class="item-label">Name</div>
        <input class="settings-input" type="text" value="${s.name}" oninput="state.stocks[${i}].name=this.value;save()">
      </div>
      <div>
        <div class="item-label">Shares</div>
        <input class="settings-input" type="number" value="${s.shares}" oninput="state.stocks[${i}].shares=parseFloat(this.value)||0;save();renderStockTable()">
      </div>
      <div>
        <div class="item-label">Cost/sh ($)</div>
        <input class="settings-input" type="number" value="${s.basis}" oninput="state.stocks[${i}].basis=parseFloat(this.value)||0;save();renderStockTable()">
      </div>
      <div>
        <div class="item-label">Price ($)</div>
        <input class="settings-input" type="number" value="${s.price}" oninput="state.stocks[${i}].price=parseFloat(this.value)||0;save();renderStockTable()">
      </div>
      <button class="del-btn" onclick="state.stocks.splice(${i},1);save();renderStockItems();renderStockTable()">×</button>
    </div>
  `).join('');

  /* ─── STOCK PRICE API HOOK ─────────────────────────────────
     To auto-fetch prices, replace the manual price inputs with
     an API call. Example using Twelve Data (free tier):

     async function fetchLivePrices() {
       const tickers = state.stocks.map(s => s.ticker).join(',');
       const API_KEY = 'YOUR_TWELVEDATA_KEY'; // store in env for security
       const url = `https://api.twelvedata.com/price?symbol=${tickers}&apikey=${API_KEY}`;
       const resp = await fetch(url);
       const data = await resp.json();
       state.stocks.forEach(s => {
         if (data[s.ticker]) s.price = parseFloat(data[s.ticker].price);
       });
       save(); renderStockTable();
     }
     fetchLivePrices(); // call on load and set interval

     ⚠️  GitHub Pages is frontend-only — your API key will be
     visible in source. For production, use a serverless function
     (Netlify Functions, Vercel, Cloudflare Workers) to proxy requests.
  ─────────────────────────────────────────────────────────── */
}

function addStock() {
  state.stocks = state.stocks || [];
  state.stocks.push({ ticker: 'TICK', name: 'Fund name', shares: 0, basis: 0, price: 0 });
  save(); renderStockItems(); renderStockTable();
}

// ─── EF MONTHS ────────────────────────────────────────────
function setEfMonths(n) {
  state.efMonths = n;
  document.querySelectorAll('#ef-months-toggle button').forEach(b => {
    b.classList.toggle('active-mo', parseInt(b.textContent) === n);
  });
  save(); renderAll();
}

// ─── RENDER: SNAPSHOT ─────────────────────────────────────
function renderSnapshot() {
  const monthly = totalExpenses();
  const income = parseFloat(state.income) || 0;
  const checking = parseFloat(state.checking) || 0;
  const ef = parseFloat(state.efBalance) || 0;
  const fcf = income - monthly;
  const assets = totalAssets();
  const liabilities = parseFloat(state.liabilities) || 0;
  const nw = netWorth();
  const efCoverage = monthly > 0 ? (ef / monthly).toFixed(1) : '0.0';

  const cards = [
    { label: 'Cash', value: fmt(checking), sub: 'checking', cls: '' },
    { label: 'Monthly Income', value: fmt(income), sub: 'gross', cls: '' },
    { label: 'Monthly Expenses', value: fmt(monthly), sub: 'fixed', cls: 'negative' },
    { label: 'Free Cash Flow', value: fmtD(fcf), sub: 'income − expenses', cls: fcf >= 0 ? 'positive' : 'negative' },
    { label: 'Total Assets', value: fmt(assets), sub: '', cls: '' },
    { label: 'Liabilities', value: fmt(liabilities), sub: '', cls: 'negative' },
    { label: 'Net Worth', value: fmtD(nw), sub: 'assets − liabilities', cls: nw >= 0 ? 'positive highlight' : 'negative highlight' },
    { label: 'EF Coverage', value: efCoverage + ' mo', sub: `of ${state.efMonths || 6} month target`, cls: '' },
  ];

  document.getElementById('snap-grid').innerHTML = cards.map(c => `
    <div class="snap-card ${c.cls}">
      <div class="snap-card-label">${c.label}</div>
      <div class="snap-card-value">${c.value}</div>
      ${c.sub ? `<div class="snap-card-sub">${c.sub}</div>` : ''}
    </div>
  `).join('');
}

// ─── RENDER: CHECK ENGINE ─────────────────────────────────
function renderCheckEngine() {
  const paycheck = parseFloat(document.getElementById('paycheck-amount').value) || 0;
  const monthly = totalExpenses();
  const perCheck = monthly / 2;
  const surplus = Math.max(0, paycheck - perCheck);

  document.getElementById('check-breakdown').innerHTML = `
    <div class="check-bd-item">
      <div class="check-bd-label">Expenses (÷2)</div>
      <div class="check-bd-value minus">−${fmt(perCheck)}</div>
    </div>
    <div class="check-bd-item">
      <div class="check-bd-label">Surplus</div>
      <div class="check-bd-value plus">${fmt(surplus)}</div>
    </div>
  `;

  renderAlloc(paycheck, perCheck, surplus);
}

function renderAlloc(paycheck, perCheck, surplus) {
  if (!paycheck) paycheck = parseFloat(document.getElementById('paycheck-amount').value) || 0;
  const monthly = totalExpenses();
  if (!perCheck) perCheck = monthly / 2;
  if (!surplus) surplus = Math.max(0, paycheck - perCheck);

  const el = document.getElementById('allocation-result');
  if (paycheck <= 0) { el.innerHTML = ''; return; }

  const buckets = [...(state.buckets || [])].sort((a, b) => a.priority - b.priority);
  // Patch EF target
  buckets.forEach(b => {
    if (b.priority === 1 || b.name.toLowerCase().includes('emergency')) b.target = efTarget();
  });

  let remaining = surplus;
  const rows = [];

  // First: expenses
  rows.push({ name: 'Fixed Expenses', amount: perCheck, note: 'bills covered', color: '#ff5a5a', mission: false });

  // Then: fill buckets in priority order
  for (const b of buckets) {
    if (remaining <= 0) break;
    const need = Math.max(0, (parseFloat(b.target) || 0) - (parseFloat(b.current) || 0));
    if (need <= 0) continue;
    const alloc = Math.min(remaining, need);
    rows.push({ name: b.name, amount: alloc, note: `P${b.priority} — ${fmt(need)} needed`, color: '#4f8cff', mission: true });
    remaining -= alloc;
  }

  // If still remaining after all buckets
  if (remaining > 0) {
    const allocBuckets = state.allocBuckets || [];
    const totalPct = allocBuckets.reduce((s, b) => s + (b.pct || 0), 0);
    if (totalPct > 0) {
      for (const b of allocBuckets) {
        const amount = remaining * ((b.pct || 0) / 100);
        if (amount > 0) rows.push({ name: b.name, amount, note: b.pct + '% of overflow', color: '#22c98a', mission: false });
      }
    } else {
      rows.push({ name: 'Overflow / Invest', amount: remaining, note: 'set allocation % in settings', color: '#22c98a', mission: false });
    }
  }

  el.innerHTML = `
    <div class="alloc-title">Recommended allocation</div>
    <div class="alloc-rows">
      ${rows.map(r => `
        <div class="alloc-row ${r.mission ? 'mission-row' : ''}">
          <div class="alloc-dot" style="background:${r.color}"></div>
          <div class="alloc-name">${r.name}</div>
          <div class="alloc-pct">${r.note}</div>
          <div class="alloc-amount">${fmt(r.amount)}</div>
        </div>
      `).join('')}
    </div>
  `;
}

// ─── RENDER: BUCKETS ──────────────────────────────────────
function renderBuckets() {
  const active = getActiveBucket();
  const buckets = [...(state.buckets || [])].sort((a, b) => a.priority - b.priority);
  buckets.forEach(b => {
    if (b.priority === 1 || b.name.toLowerCase().includes('emergency')) b.target = efTarget();
  });

  document.getElementById('buckets-grid').innerHTML = buckets.map(b => {
    const cur = parseFloat(b.current) || 0;
    const tgt = parseFloat(b.target) || 0;
    const p = pct(cur, tgt);
    const done = cur >= tgt && tgt > 0;
    const isActive = b === active;
    const fillClass = done ? 'fill-complete' : isActive ? 'fill-active' : 'fill-queued';
    const badgeClass = done ? 'badge-complete' : isActive ? 'badge-active' : 'badge-queued';
    const badgeText = done ? '✓ Complete' : isActive ? '⬤ Active' : '○ Queued';
    const cardClass = done ? 'complete' : isActive ? 'active' : '';
    return `
      <div class="bucket-card ${cardClass}">
        <div class="bucket-header">
          <span class="bucket-priority">P${b.priority}</span>
          <span class="bucket-name">${b.name}</span>
          <span class="bucket-badge ${badgeClass}">${badgeText}</span>
        </div>
        <div class="bucket-progress-bg">
          <div class="bucket-progress-fill ${fillClass}" style="width:${p}%"></div>
        </div>
        <div class="bucket-footer">
          <span>${fmt(cur)} / ${fmt(tgt)}</span>
          <span>${p}%${done ? '' : ' · ' + fmt(tgt - cur) + ' to go'}</span>
        </div>
      </div>
    `;
  }).join('');
}

// ─── RENDER: MISSION BANNER ────────────────────────────────
function renderMission() {
  const active = getActiveBucket();
  if (!active) {
    document.getElementById('mission-text').textContent = 'ALL MISSIONS COMPLETE — WEALTH BUILDING MODE';
    document.getElementById('mission-sub').textContent = 'Allocate surplus per your post-mission buckets';
    document.getElementById('mission-pct').textContent = '✓';
    return;
  }
  const cur = parseFloat(active.current) || 0;
  const tgt = parseFloat(active.target) || 0;
  const p = pct(cur, tgt);
  document.getElementById('mission-text').textContent = active.name.toUpperCase();
  document.getElementById('mission-sub').textContent = fmt(cur) + ' saved · ' + fmt(tgt - cur) + ' to go · target ' + fmt(tgt);
  document.getElementById('mission-pct').textContent = p + '%';
}

// ─── RENDER: RAT RACE ─────────────────────────────────────
function renderRatRace() {
  const passive = parseFloat(state.passive) || 0;
  const expenses = totalExpenses();
  const coverage = expenses > 0 ? Math.min(100, Math.round((passive / expenses) * 100)) : 0;
  const gap = Math.max(0, expenses - passive);

  document.getElementById('passive-income-display').textContent = fmt(passive);
  document.getElementById('expenses-display').textContent = fmt(expenses);
  document.getElementById('freedom-pct').textContent = coverage + '%';
  document.getElementById('freedom-gap').textContent = gap > 0 ? fmt(gap) + '/mo' : 'FREE!';
  document.getElementById('freedom-bar').style.width = coverage + '%';
  document.getElementById('freedom-status-label').textContent = coverage + '% Free';
}

// ─── RENDER: WEALTH LEVEL ─────────────────────────────────
const LEVELS = [
  { lv: 1, name: 'Starting Out', threshold: 0 },
  { lv: 2, name: '1-Month Safety', threshold: () => totalExpenses() },
  { lv: 3, name: '3-Month Safety', threshold: () => totalExpenses() * 3 },
  { lv: 4, name: '6-Month Safety', threshold: () => totalExpenses() * 6 },
  { lv: 5, name: '$25k Net Worth', threshold: 25000 },
  { lv: 6, name: '$50k Net Worth', threshold: 50000 },
  { lv: 7, name: '$100k Net Worth', threshold: 100000 },
  { lv: 8, name: '$250k Net Worth', threshold: 250000 },
  { lv: 9, name: '$500k Net Worth', threshold: 500000 },
  { lv: 10, name: '$1M Net Worth', threshold: 1000000 },
  { lv: 11, name: '$5M Net Worth', threshold: 5000000 },
  { lv: 12, name: 'Financial Freedom', threshold: 20000000 },
];

function getThreshold(l) {
  return typeof l.threshold === 'function' ? l.threshold() : l.threshold;
}

function renderWealthLevel() {
  const nw = netWorth();
  let currentLv = LEVELS[0];
  for (const l of LEVELS) {
    if (nw >= getThreshold(l)) currentLv = l;
  }

  const nextLv = LEVELS.find(l => l.lv === currentLv.lv + 1);
  const curThresh = getThreshold(currentLv);
  const nextThresh = nextLv ? getThreshold(nextLv) : curThresh;
  const progressToNext = nextLv
    ? pct(nw - curThresh, nextThresh - curThresh)
    : 100;

  // Level-up animation
  if (prevLevel !== null && currentLv.lv > prevLevel) {
    showLevelToast(currentLv);
  }
  prevLevel = currentLv.lv;
  document.getElementById('nav-level-badge').textContent = 'Lv ' + currentLv.lv;

  document.getElementById('level-card').innerHTML = `
    <div class="level-current">
      <div class="level-num">${currentLv.lv}</div>
      <div>
        <div class="level-name-big">${currentLv.name}</div>
        <div class="level-next">${nextLv ? 'Next: ' + nextLv.name + ' — ' + fmt(nextThresh - nw) + ' away' : '🏆 Max Level'}</div>
      </div>
    </div>
    <div class="level-progress-bg">
      <div class="level-progress-fill" style="width:${progressToNext}%"></div>
    </div>
  `;

  document.getElementById('level-list').innerHTML = LEVELS.map(l => {
    const thresh = getThreshold(l);
    const done = nw >= thresh;
    const isCurr = l.lv === currentLv.lv;
    return `
      <div class="level-row ${done && !isCurr ? 'done' : ''} ${isCurr ? 'current' : ''}">
        <span class="level-lv">Lv ${l.lv}</span>
        <span class="level-lname">${l.name}</span>
        <span class="level-lamt">${done ? '' : fmt(thresh)}</span>
        <span class="level-check">${done ? '✓' : isCurr ? '→' : ''}</span>
      </div>
    `;
  }).join('');
}

function showLevelToast(level) {
  const toast = document.getElementById('level-toast');
  document.getElementById('toast-sub').textContent = 'Level ' + level.lv + ': ' + level.name;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3500);
}

// ─── RENDER: ASSET CHART ──────────────────────────────────
function renderAssetChart() {
  const checking = parseFloat(state.checking) || 0;
  const ef = parseFloat(state.efBalance) || 0;
  const stocks = parseFloat(state.stocksTotal) || 0;
  const roth = parseFloat(state.roth) || 0;
  const biz = parseFloat(state.bizAssets) || 0;
  const re = parseFloat(state.realEstate) || 0;
  const vehicle = parseFloat(state.vehicle) || 0;
  const other = parseFloat(state.otherAssets) || 0;

  const data = [
    { label: 'Cash', value: checking, color: '#4f8cff' },
    { label: 'Emergency Fund', value: ef, color: '#22c98a' },
    { label: 'Stocks', value: stocks, color: '#7c5cfc' },
    { label: 'Roth IRA', value: roth, color: '#f5c542' },
    { label: 'Business', value: biz, color: '#ff8c42' },
    { label: 'Real Estate', value: re, color: '#ff5a5a' },
    { label: 'Vehicle', value: vehicle, color: '#5ab4ff' },
    { label: 'Other', value: other, color: '#8b93a8' },
  ].filter(d => d.value > 0);

  const total = data.reduce((s, d) => s + d.value, 0);
  const canvas = document.getElementById('asset-chart');

  if (assetChart) { assetChart.destroy(); }
  if (data.length === 0) {
    canvas.parentElement.innerHTML = '<div style="text-align:center;color:var(--text3);padding:2rem;font-size:13px;">Add assets in Settings</div>';
    return;
  }

  assetChart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: data.map(d => d.label),
      datasets: [{
        data: data.map(d => d.value),
        backgroundColor: data.map(d => d.color),
        borderWidth: 2,
        borderColor: 'var(--bg2)',
      }]
    },
    options: {
      cutout: '72%',
      plugins: { legend: { display: false }, tooltip: {
        callbacks: { label: ctx => ' ' + ctx.label + ': ' + fmt(ctx.parsed) }
      }},
      animation: { animateRotate: true, duration: 600 },
    }
  });

  document.getElementById('asset-legend').innerHTML = data.map(d => `
    <div class="legend-row">
      <div class="legend-dot" style="background:${d.color}"></div>
      <span class="legend-name">${d.label}</span>
      <span class="legend-pct">${total > 0 ? Math.round((d.value / total) * 100) : 0}%</span>
      <span class="legend-val">${fmt(d.value)}</span>
    </div>
  `).join('');
}

// ─── RENDER: STOCK TABLE ──────────────────────────────────
function renderStockTable() {
  const stocks = state.stocks || [];
  let totalValue = 0;
  let totalGL = 0;

  document.getElementById('stocks-tbody').innerHTML = stocks.map(s => {
    const value = (s.shares || 0) * (s.price || 0);
    const cost = (s.shares || 0) * (s.basis || 0);
    const gl = value - cost;
    const glPct = cost > 0 ? ((gl / cost) * 100).toFixed(1) : '0.0';
    totalValue += value;
    totalGL += gl;
    return `
      <tr>
        <td><strong>${s.ticker}</strong></td>
        <td>${s.shares}</td>
        <td>${fmt(s.basis)}</td>
        <td>${fmt(s.price)}</td>
        <td>${fmt(value)}</td>
        <td class="${gl >= 0 ? 'gain' : 'loss'}">${fmtD(gl)} (${glPct}%)</td>
      </tr>
    `;
  }).join('');

  document.getElementById('stocks-total').textContent =
    `Total value: ${fmt(totalValue)} · Total G/L: ${fmtD(totalGL)}`;
}

// ─── RENDER ALL ───────────────────────────────────────────
function renderAll() {
  renderSnapshot();
  renderMission();
  renderCheckEngine();
  renderBuckets();
  renderRatRace();
  renderWealthLevel();
  renderAssetChart();
  renderStockTable();
}

// ─── INIT ─────────────────────────────────────────────────
load();
syncInputs();
renderAll();

// Activate correct tab btns on load
document.getElementById('tab-dash-btn').classList.add('active-tab');
