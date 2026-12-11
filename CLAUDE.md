# CLAUDE.md - TRADER SKILL PRO (version 1.1.1)

Read the chief file `C:\Users\OFOQ\Desktop\logiciel\CLAUDE.md` first (owner rules: reply in French, one step at a time, never delete, never read secrets).

## What it is
- Smartphone PWA (static HTML / CSS / JS, no server, no build step) for **trading SIMULATION only**. UI text in French.
- 11 skills (tools.js): Copycat (13F), News, Budget, Pelosi (Congress PTR), Analyst, Screener, Risk, Broker (simulation), Tax (FIFO), Alerts, Rebalance. Flow: proposals -> Risk (PASS / BLOCK) -> Broker -> the owner types OUI -> simulated fill.
- **No real order, ever.** There is no broker connection in the code. Do not add one.
- Data: demo prices by default (DEMO badge). Real mode: crypto from the public Binance API (no key); stocks / forex from Twelve Data with the **user's own key, stored only on the device** (localStorage `tspro3`, field `key`); the JSON export removes the key. Never put a key in the code or in the repo.
- Separate project: it has nothing to do with AI_BRAIN_PROFESSIONAL.

## Files
`index.html` (loads core.js, views.js, tools.js, main.js), `style.css`, `core.js` (state, indicators, NYSE calendar, data), `views.js` (screens, chart), `tools.js` (the 11 skills), `main.js` (actions, alerts, start), `sw.js` (offline cache, `trader-skill-pro-v3-3`: change the name when files change), `manifest.webmanifest`, `icon-*.png`, `README_FR.txt`.
Note: the code comments say "v3" (the author's internal numbering); the project version is **1.1.1**.

## Deployment
- GitHub Pages, public repo `trader-skill-pro`, branch `main`, folder `/`. Address: `https://<account>.github.io/trader-skill-pro/`.
- Update: edit the files, change the cache name in `sw.js`, commit, push to `main`. Public repo: never commit a secret.

## Versions
- 1.0 (2026-12-11): unzipped from `Downloads\Trader_Skill_Pro.zip`, published to GitHub Pages. NOT tested by the owner. Not tested by Claude in a browser or on a phone.
- 1.1.1 (2026-12-11): new zip from the owner (`Downloads\Trader_Skill_Pro.zip`, checked: no secret). Tax (Fiscalité) screen: button "Charger un exemple" (3 fictitious lots AAPL / NVDA, only when there are no lots). Twelve Data symbol fix: forex / metals written without slash (XAUUSD, EURUSD) are sent as XAU/USD, EUR/USD (`tdSym` in core.js). Cache `trader-skill-pro-v3-3`. Backup of 1.0 in `_a_supprimer\avant_v1_1_1_TRADER_SKILL_PRO\` (ignored by git). Not tested by the owner.

## Credit
Independent implementation inspired by github.com/Jakeschincariol/trader-skill (MIT). Not financial advice.
