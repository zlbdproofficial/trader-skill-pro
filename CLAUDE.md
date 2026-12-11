# CLAUDE.md - TRADER SKILL PRO (version 1.2)

Read the chief file `C:\Users\OFOQ\Desktop\logiciel\CLAUDE.md` first (owner rules: reply in French, one step at a time, never delete, never read secrets).

## What it is
- Smartphone PWA (static HTML / CSS / JS, no server, no build step) for **trading SIMULATION only**. UI text in French.
- 11 skills (tools.js): Copycat (13F), News, Budget, Pelosi (Congress PTR), Analyst, Screener, Risk, Broker (simulation), Tax (FIFO), Alerts, Rebalance. Flow: proposals -> Risk (PASS / BLOCK) -> Broker -> the owner types OUI -> simulated fill.
- **No real order, ever.** There is no broker connection in the code. Do not add one.
- Data: demo prices by default (DEMO badge). Real mode: crypto from the public Binance API (no key); stocks / forex from Twelve Data with the **user's own key, stored only on the device** (localStorage `tspro3`, field `key`); the JSON export removes the key. Never put a key in the code or in the repo.
- Separate project: it has nothing to do with AI_BRAIN_PROFESSIONAL.
- **Absolute data rule (owner):** never an invented value; every value shows its source and update date; if a source fails the app says so and keeps manual entry.

## Automatic data (v1.2)
- `.github/workflows/data.yml`: daily 06:30 UTC + manual (`gh workflow run data.yml`). Runs `scripts/copycat.py`, `analyste.py`, `pelosi.py` (Python 3.12, `scripts/requirements.txt` = pypdf), commits `data/*.json` (permissions contents: write). No secret.
- SEC User-Agent = `TraderSkillPro/1.2 350454707+zlbdproofficial@users.noreply.github.com` (owner-approved GitHub noreply, never his real e-mail), max 10 req/s (`scripts/common.py`).
- `copycat.py` -> `data/copycat.json`: managers in `scripts/gerants.json` (editable, name + CIK), latest 13F-HR (submissions API + information table XML), top 50 lines: name, class, CUSIP, value $, shares, % portfolio, period, filed date, SEC link. 13F has no ticker: ticker = exact normalised name match with SEC `company_tickers.json`, else empty ("?"). 45-day delay shown.
- `analyste.py` -> `data/analyste.json`: tickers in `scripts/tickers.json`, SEC companyfacts XBRL: revenue / net income / diluted EPS for the last 8 quarters + last 2 fiscal years. Q4 revenue / net income = FY - 9M (flagged "calculé"); Q4 EPS empty when not filed. Forecasts = null (not free).
- `pelosi.py` -> `data/congres.json`: House Clerk annual index ZIP + PTR PDFs of the last 45 days (max 150). A transaction is published only if the full line is read (ticker, type, 2 dates, range); bonds / funds without ticker and scanned PDFs: only member, date, PDF link ("à ouvrir"). Senate not included.
- On failure a script keeps the previous good data and writes `last_error` / `last_attempt`; `updated` = last success (null if never).
- App (core.js `loadAuto` / `autoState` / `autoBanner`): fetches `data/*.json` same origin; banner "Source : ... — mis à jour le ..."; warning if missing, failed or older than 3 days; tool badge "automatique" only when data present and fresh, else "données à saisir". Copycat: button copies lines with ticker into the manual calculator (then Budget as before). Analyste: button pre-fills the manual form with the last 2 fiscal years (millions $). Pelosi: auto table + filter by member or exact ticker + list of filings to open by hand; manual entries kept in "Mes saisies".

## Files
`index.html` (loads core.js, views.js, tools.js, main.js), `style.css`, `core.js` (state, indicators, NYSE calendar, data), `views.js` (screens, chart), `tools.js` (the 11 skills), `main.js` (actions, alerts, start), `sw.js` (offline cache, `trader-skill-pro-v3-4`: change the name when files change), `manifest.webmanifest`, `icon-*.png`, `README_FR.txt`, `scripts/` (daily data scripts + config), `data/` (generated JSON, do not edit by hand), `.github/workflows/data.yml`.
Note: the code comments say "v3" (the author's internal numbering); the project version is **1.2**.

## Deployment
- GitHub Pages, public repo `trader-skill-pro`, branch `main`, folder `/`. Address: `https://<account>.github.io/trader-skill-pro/`.
- Update: edit the files, change the cache name in `sw.js`, commit, push to `main`. Public repo: never commit a secret.

## Versions
- 1.0 (2026-12-11): unzipped from `Downloads\Trader_Skill_Pro.zip`, published to GitHub Pages. NOT tested by the owner. Not tested by Claude in a browser or on a phone.
- 1.1.1 (2026-12-11): new zip from the owner (`Downloads\Trader_Skill_Pro.zip`, checked: no secret). Tax (Fiscalité) screen: button "Charger un exemple" (3 fictitious lots AAPL / NVDA, only when there are no lots). Twelve Data symbol fix: forex / metals written without slash (XAUUSD, EURUSD) are sent as XAU/USD, EUR/USD (`tdSym` in core.js). Cache `trader-skill-pro-v3-3`. Backup of 1.0 in `_a_supprimer\avant_v1_1_1_TRADER_SKILL_PRO\` (ignored by git). Not tested by the owner.

- 1.2 (2026-12-11): automatic data from official sources (see "Automatic data"). Backup of 1.1.1 in `_a_supprimer\avant_v1_2_TRADER_SKILL_PRO\`. Tested by Claude: pelosi.py run for real; copycat.py / analyste.py get HTTP 403 from the SEC on the owner's PC (SEC blocks this IP / tool), and ALSO in the GitHub Actions run of 2026-12-11 06:25 UTC (run 48728124152): SEC 403 "Undeclared Automated Tool" with this User-Agent. So copycat.json / analyste.json hold only the error (`updated`: null) and the app shows the warning + manual entry. congres.json OK (72 filings, 452 transactions read / 531 lines, 15 scanned PDFs). Headless Chrome test (local + live Pages) of the 3 screens: 0 console error. Not tested by the owner.
- OPEN ITEM (owner decides): make the SEC accept the requests. Claude was refused permission to try other User-Agent formats on its own. Options: owner approves testing a format like "Trader Skill Pro <address>", or gives a contact address of his choice for the SEC User-Agent (public in the repo). Then re-run `gh workflow run data.yml`.

## Credit
Independent implementation inspired by github.com/Jakeschincariol/trader-skill (MIT). Not financial advice.
