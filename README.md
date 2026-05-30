# ⚡ Financial OS — Personal Capital Allocation System

A modern, dopamine-friendly financial dashboard built with plain HTML/CSS/JS. No frameworks, no build tools, no dependencies except Chart.js (loaded from CDN).

---

## 🚀 Deploy to GitHub Pages (5 minutes)

### Step 1 — Create a GitHub repo
1. Go to [github.com](https://github.com) → click **New repository**
2. Name it `financial-os` (or anything you like)
3. Set it to **Public** (required for free GitHub Pages)
4. Click **Create repository**

### Step 2 — Upload your files
In your new repo, click **Add file → Upload files** and upload:
- `index.html`
- `styles.css`
- `app.js`
- `README.md`

Then click **Commit changes**.

### Step 3 — Enable GitHub Pages
1. Go to **Settings → Pages** in your repo
2. Under **Source**, select `Deploy from a branch`
3. Choose `main` branch, `/ (root)` folder
4. Click **Save**

Your site will be live at:
```
https://YOUR-USERNAME.github.io/financial-os/
```
(Allow 1–2 minutes for first deploy)

---

## 💾 Data Storage

All your data is saved automatically in your browser's `localStorage`.

This means:
- Data persists between sessions on the same browser/device
- Data does NOT sync across devices automatically
- Use **Export JSON** → **Import JSON** to move data between devices

---

## 📈 Adding Live Stock Prices

GitHub Pages is frontend-only, so API keys will be visible in source.

### Option 1 — Frontend only (simple, key exposed)
Add this to `app.js` inside `renderStockItems()`:

```javascript
async function fetchLivePrices() {
  const API_KEY = 'YOUR_TWELVEDATA_KEY'; // get free key at twelvedata.com
  for (const s of state.stocks) {
    try {
      const resp = await fetch(
        `https://api.twelvedata.com/price?symbol=${s.ticker}&apikey=${API_KEY}`
      );
      const data = await resp.json();
      if (data.price) s.price = parseFloat(data.price);
    } catch (e) { console.warn('Price fetch failed:', s.ticker); }
  }
  save();
  renderStockTable();
}
// Call on load:
fetchLivePrices();
// Refresh every 5 minutes:
setInterval(fetchLivePrices, 5 * 60 * 1000);
```

**Free API options:**
| Service | Free Tier | Docs |
|---------|-----------|------|
| Twelve Data | 800 req/day | twelvedata.com |
| Finnhub | 60 req/min | finnhub.io |
| Alpha Vantage | 25 req/day | alphavantage.co |
| Polygon.io | Delayed data free | polygon.io |

### Option 2 — Serverless proxy (key hidden, recommended)
Deploy a Cloudflare Worker or Netlify Function that holds your API key server-side and proxies requests. Then call your worker URL from `app.js` instead of the API directly.

---

## 🎮 Features

- **Every Check Engine** — Enter any paycheck; get exact allocation instructions
- **Priority Bucket System** — Money flows to highest-priority incomplete goal automatically
- **Emergency Fund Logic** — Target auto-calculates from expenses × months; re-activates if expenses rise
- **Rat Race Tracker** — Visual progress toward passive income covering expenses
- **Wealth Level System** — 12-level game-like progression toward $20M net worth
- **Asset Allocation Chart** — Donut chart of where your net worth lives
- **Stock Holdings** — Manual tracker with gain/loss calculation, API-ready
- **Export / Import JSON** — Take your data anywhere
- **Dark/Light mode** — Toggle in navbar
- **localStorage** — Auto-saves everything, zero backend needed

---

## 🛠 Customization

Everything lives in `app.js`. Key areas:

- **`DEFAULTS`** object at top — change demo data
- **`LEVELS`** array — customize wealth level thresholds
- **`renderCheckEngine()`** — modify allocation logic
- **`renderAssetChart()`** — add/remove asset categories

---

## 📁 File Structure

```
financial-os/
├── index.html   — structure & layout
├── styles.css   — all visual styles + dark/light mode
├── app.js       — all logic, state, rendering
└── README.md    — this file
```

---

Built for a $20M net worth journey. Ship it. 🚀
