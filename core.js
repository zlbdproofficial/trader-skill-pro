"use strict";
/* Trader Skill Pro v3 — noyau : état, formats, indicateurs, calendrier NYSE, données. */
const TS = { route: "home", sub: null, q: {}, cache: {}, busy: false };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = (v, d = 2) => (v == null || !isFinite(v)) ? "—" : Number(v).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
const pd = v => v >= 100 ? 2 : v >= 10 ? 3 : v >= 1 ? 4 : 5;
const px = v => (v == null || !isFinite(v)) ? "—" : nf(v, pd(Math.abs(v)));
const usd = v => (v == null || !isFinite(v)) ? "—" : (v < 0 ? "−" : "") + Math.abs(Number(v)).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " $";
const pct = (v, d = 2) => (v == null || !isFinite(v)) ? "—" : (v >= 0 ? "+" : "") + nf(v, d) + " %";
const cls = v => v > 0 ? "up" : v < 0 ? "dn" : "";
const uid = () => Math.random().toString(36).slice(2, 9);
const num = v => { const n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : NaN; };
const today = () => new Date().toISOString().slice(0, 10);

/* ---------- Opportunités : fiches à étudier (exemples tant qu'il n'y a pas de source) ---------- */
const OPC = { a: "Actions", c: "Cryptos", b: "Idées de commerce" };
const OPL = { f: ["Faible", "good"], m: ["Moyen", "warn"], e: ["Élevé", "bad"] };
const opSrc = s => { try { const u = new URL(String(s || "").trim()); return /^https?:$/.test(u.protocol) && u.hostname.includes(".") ? u.href : ""; } catch (e) { return ""; } };
const opDefaults = () => [
  { cat: "a", n: "Apple (AAPL)", why: "Grande entreprise cotée qui publie ses comptes : utile pour apprendre à lire un chiffre d'affaires, une marge et un bénéfice par action.", risk: "Le cours peut baisser longtemps. Forte dépendance à quelques produits. Risque de change si ton argent n'est pas en dollars.", lvl: "m" },
  { cat: "a", n: "NVIDIA (NVDA)", why: "Permet d'étudier comment les attentes des investisseurs envers un secteur (les puces électroniques) influencent un cours.", risk: "Variations très fortes. Les attentes peuvent être déçues. Concurrence et restrictions à l'exportation.", lvl: "e" },
  { cat: "c", n: "Bitcoin (BTC)", why: "Permet de comprendre l'offre limitée, la conservation des clés et le rôle des plateformes.", risk: "Perte possible de tout l'argent placé. Vol ou perte des clés. Règles différentes selon les pays, à vérifier d'abord.", lvl: "e" },
  { cat: "c", n: "Ethereum (ETH)", why: "Permet d'étudier les contrats intelligents et les frais de réseau.", risk: "Prix très instable. Failles possibles dans les contrats et arnaques fréquentes. Règles locales à vérifier.", lvl: "e" },
  { cat: "b", n: "Traduction de documents", why: "Peu de matériel nécessaire au départ. Permet d'étudier la demande locale, les prix pratiqués et les délais.", risk: "Concurrence, commandes irrégulières, erreurs de traduction. Certains documents exigent un traducteur agréé.", lvl: "f" },
  { cat: "b", n: "Vente en ligne de produits artisanaux", why: "Permet d'étudier la marge qui reste après les frais de livraison, d'emballage, de publicité et de retour.", risk: "Stock invendu, retours, coûts de livraison sous-estimés, démarches administratives.", lvl: "m" }
].map((x, i) => ({ id: "ex" + (i + 1), ...x, date: "2026-12-30", src: "" }));
/* remet en ordre des fiches venues d'une sauvegarde */
const opClean = l => (Array.isArray(l) ? l : []).filter(x => x && typeof x === "object" && OPC[x.cat] && x.n).slice(0, 500).map(x => ({ id: String(x.id || uid()), cat: x.cat, n: String(x.n).slice(0, 80), why: String(x.why || "").slice(0, 600), risk: String(x.risk || "").slice(0, 600), lvl: OPL[x.lvl] ? x.lvl : "e", date: /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : today(), src: opSrc(x.src) }));

/* ---------- État ---------- */
const KEY = "tspro3";
const defaults = () => ({
  v: 3, real: false, key: "",
  watch: [{ s: "AAPL", n: "Apple Inc." }, { s: "NVDA", n: "NVIDIA Corp." }, { s: "BTC/USD", n: "Bitcoin" }, { s: "EUR/USD", n: "Euro / Dollar" }],
  holdings: [{ s: "AAPL", qty: 10, cost: 180, target: 40 }, { s: "NVDA", qty: 3, cost: 800, target: 30 }, { s: "BTC/USD", qty: 0.02, cost: 60000, target: 30 }],
  example: true,
  targets: [], orders: [],
  paper: { start: 10000, cash: 10000, pos: [], journal: [] },
  limits: { budget: 10000, buffer: 10, cap: 25, maxOrder: 20, blocked: "", riskPct: 1 },
  pelosi: [], metrics: [], rules: { minGrowth: 5, minMargin: 10, maxPE: 35, minEPS: 0 },
  lots: [], alerts: [], copy: { filer: "", cur: "", prev: "" }, rebal: { band: 5 }, news: { hours: 168, scope: "all" }, opps: opDefaults(),
  an: { s: "AAPL", iv: "1day" }
});
function loadState() {
  let d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const s = JSON.parse(raw); d = { ...d, ...s }; for (const k of ["paper", "limits", "rules", "copy", "rebal", "news", "an"]) d[k] = { ...defaults()[k], ...(s[k] || {}) }; if (s.opps) d.opps = opClean(s.opps); }
    else {
      const old = JSON.parse(localStorage.getItem("tspro_complete_v1") || "null");
      if (old) {
        if (Array.isArray(old.lots)) d.lots = old.lots.map(l => ({ id: uid(), s: l.asset, date: l.date, qty: l.qty, cost: l.cost, fees: l.fees || 0 }));
        if (Array.isArray(old.alerts)) d.alerts = old.alerts.map(a => ({ id: uid(), s: a.sym, cond: a.cond, price: a.price, active: a.active }));
        if (Array.isArray(old.watch) && old.watch.length) d.watch = old.watch.map(s => ({ s, n: s }));
      }
      const k = localStorage.getItem("tspro_api_key"); if (k) { d.key = k; d.real = true; }
    }
  } catch (e) { }
  return d;
}
let S = loadState();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } }

/* ---------- Indicateurs ---------- */
const IND = {
  sma(a, n) { return a.map((_, i) => i + 1 < n ? null : a.slice(i + 1 - n, i + 1).reduce((s, v) => s + v, 0) / n); },
  ema(a, n) {
    const out = Array(a.length).fill(null); if (a.length < n) return out;
    const k = 2 / (n + 1); let v = a.slice(0, n).reduce((s, x) => s + x, 0) / n; out[n - 1] = v;
    for (let i = n; i < a.length; i++) { v = a[i] * k + v * (1 - k); out[i] = v; } return out;
  },
  rsi(a, n = 14) {
    const out = Array(a.length).fill(null); if (a.length <= n) return out;
    let g = 0, l = 0; for (let i = 1; i <= n; i++) { const d = a[i] - a[i - 1]; d > 0 ? g += d : l -= d; }
    g /= n; l /= n; out[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    for (let i = n + 1; i < a.length; i++) {
      const d = a[i] - a[i - 1]; g = (g * (n - 1) + (d > 0 ? d : 0)) / n; l = (l * (n - 1) + (d < 0 ? -d : 0)) / n;
      out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    } return out;
  },
  macd(a, f = 12, s = 26, sg = 9) {
    const ef = IND.ema(a, f), es = IND.ema(a, s);
    const line = a.map((_, i) => ef[i] == null || es[i] == null ? null : ef[i] - es[i]);
    const first = line.findIndex(v => v != null), sig = Array(a.length).fill(null);
    if (first >= 0) { const e = IND.ema(line.slice(first), sg); e.forEach((v, j) => { sig[first + j] = v; }); }
    return { line, sig, hist: line.map((v, i) => v == null || sig[i] == null ? null : v - sig[i]) };
  },
  atr(c, n = 14) {
    const tr = c.map((x, i) => i === 0 ? x.h - x.l : Math.max(x.h - x.l, Math.abs(x.h - c[i - 1].c), Math.abs(x.l - c[i - 1].c)));
    const out = Array(c.length).fill(null); if (c.length < n) return out;
    let v = tr.slice(0, n).reduce((s, x) => s + x, 0) / n; out[n - 1] = v;
    for (let i = n; i < c.length; i++) { v = (v * (n - 1) + tr[i]) / n; out[i] = v; } return out;
  },
  bands(a, n = 20, k = 2) {
    return a.map((_, i) => { if (i + 1 < n) return null; const w = a.slice(i + 1 - n, i + 1), m = w.reduce((s, v) => s + v, 0) / n; const sd = Math.sqrt(w.reduce((s, v) => s + (v - m) ** 2, 0) / n); return { m, u: m + k * sd, l: m - k * sd }; });
  },
  /* supports / résistances : pivots (3 bougies de chaque côté), regroupés à 0,5 ATR */
  levels(c, atr) {
    const piv = []; for (let i = 3; i < c.length - 3; i++) {
      let hi = true, lo = true; for (let j = 1; j <= 3; j++) { if (c[i].h <= c[i - j].h || c[i].h <= c[i + j].h) hi = false; if (c[i].l >= c[i - j].l || c[i].l >= c[i + j].l) lo = false; }
      if (hi) piv.push(c[i].h); if (lo) piv.push(c[i].l);
    }
    const tol = (atr || (c.at(-1).c * 0.005)) * 0.5, groups = [];
    piv.sort((a, b) => a - b).forEach(p => { const g = groups.at(-1); if (g && p - g.at(-1) <= tol) g.push(p); else groups.push([p]); });
    const lv = groups.map(g => ({ p: g.reduce((s, v) => s + v, 0) / g.length, n: g.length }));
    const last = c.at(-1).c;
    return { res: lv.filter(l => l.p > last).slice(0, 2), sup: lv.filter(l => l.p < last).slice(-2).reverse() };
  },
  analyse(c) {
    const cl = c.map(x => x.c), last = cl.at(-1);
    const s7 = IND.sma(cl, 7), s20 = IND.sma(cl, 20), e20 = IND.ema(cl, 20), e50 = IND.ema(cl, 50), e200 = IND.ema(cl, 200);
    const r = IND.rsi(cl), m = IND.macd(cl), a = IND.atr(c), bb = IND.bands(cl);
    const R = r.at(-1), M = m.line.at(-1), MS = m.sig.at(-1), A = a.at(-1), lv = IND.levels(c, A);
    let score = 0; const why = [];
    if (e20.at(-1) != null && e50.at(-1) != null) { if (e20.at(-1) > e50.at(-1)) { score++; why.push("EMA 20 au-dessus de l'EMA 50"); } else { score--; why.push("EMA 20 sous l'EMA 50"); } }
    if (R != null) { if (R >= 70) why.push("RSI en surachat"); else if (R <= 30) why.push("RSI en survente"); else if (R > 50) { score++; why.push("RSI au-dessus de 50"); } else { score--; why.push("RSI sous 50"); } }
    if (M != null && MS != null) { if (M > MS) { score++; why.push("MACD au-dessus de son signal"); } else { score--; why.push("MACD sous son signal"); } }
    const signal = score >= 2 ? "ACHAT POTENTIEL" : score <= -2 ? "VENTE POTENTIELLE" : "NEUTRE";
    return { last, s7, s20, e20, e50, e200, r, m, a, bb, R, M, MS, A, lv, score, why, signal };
  }
};

/* ---------- Calendrier NYSE (indicatif) ---------- */
const NYSE = {
  easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(Date.UTC(y, mo - 1, da)); },
  nth(y, mo, dow, n) { const d = new Date(Date.UTC(y, mo, 1)); let c = 0; while (true) { if (d.getUTCDay() === dow && ++c === n) return d; d.setUTCDate(d.getUTCDate() + 1); } },
  last(y, mo, dow) { const d = new Date(Date.UTC(y, mo + 1, 0)); while (d.getUTCDay() !== dow) d.setUTCDate(d.getUTCDate() - 1); return d; },
  obs(y, mo, da, satRule) { const d = new Date(Date.UTC(y, mo, da)), w = d.getUTCDay(); if (w === 6) return satRule ? new Date(Date.UTC(y, mo, da - 1)) : null; if (w === 0) return new Date(Date.UTC(y, mo, da + 1)); return d; },
  holidays(y) {
    const e = NYSE.easter(y); e.setUTCDate(e.getUTCDate() - 2);
    const L = [["Jour de l'An", NYSE.obs(y, 0, 1, false)], ["Martin Luther King", NYSE.nth(y, 0, 1, 3)], ["Presidents Day", NYSE.nth(y, 1, 1, 3)], ["Vendredi saint", e], ["Memorial Day", NYSE.last(y, 4, 1)], ["Juneteenth", NYSE.obs(y, 5, 19, true)], ["Fête nationale", NYSE.obs(y, 6, 4, true)], ["Labor Day", NYSE.nth(y, 8, 1, 1)], ["Thanksgiving", NYSE.nth(y, 10, 4, 4)], ["Noël", NYSE.obs(y, 11, 25, true)]];
    return L.filter(x => x[1]).map(x => [x[0], x[1].toISOString().slice(0, 10)]);
  },
  early(y) { const t = NYSE.nth(y, 10, 4, 4); t.setUTCDate(t.getUTCDate() + 1); const out = [t.toISOString().slice(0, 10)]; for (const [m, d] of [[11, 24], [6, 3]]) { const x = new Date(Date.UTC(y, m, d)); if (x.getUTCDay() % 6 !== 0) out.push(x.toISOString().slice(0, 10)); } return out; },
  clock(now = new Date()) {
    const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" }).formatToParts(now).reduce((o, x) => (o[x.type] = x.value, o), {});
    const date = `${p.year}-${p.month}-${p.day}`, mins = (+p.hour % 24) * 60 + +p.minute, wk = ["Sat", "Sun"].includes(p.weekday);
    const hol = NYSE.holidays(+p.year).find(h => h[1] === date), early = NYSE.early(+p.year).includes(date), close = early ? 13 * 60 : 16 * 60;
    let open = !wk && !hol && mins >= 9 * 60 + 30 && mins < close, why = open ? (early ? "Séance écourtée (fermeture 13:00 New York)" : "Séance ouverte (9:30–16:00 New York)") : wk ? "Week-end" : hol ? "Férié : " + hol[0] : mins < 9 * 60 + 30 ? "Avant l'ouverture (9:30 New York)" : "Après la clôture";
    return { open, why, ny: `${p.hour}:${p.minute}`, date };
  }
};

/* ---------- Données ---------- */
const CRYPTO = /^(BTC|ETH|SOL|XRP|BNB|DOGE|ADA|LTC|AVAX|LINK|DOT|TRX)\/(USD|USDT)$/;
const isCrypto = s => CRYPTO.test(s) || /USDT$/.test(s);
const binSym = s => s.includes("/") ? s.split("/")[0] + "USDT" : s;
const BASE = { "AAPL": 195, "NVDA": 900, "MSFT": 420, "AMZN": 180, "GOOGL": 170, "TSLA": 240, "META": 500, "AMD": 160, "NFLX": 620, "KO": 62, "BTC/USD": 67000, "ETH/USD": 3400, "SOL/USD": 160, "XRP/USD": 0.6, "EUR/USD": 1.0874, "GBP/USD": 1.27, "USD/JPY": 150, "XAU/USD": 2350 };
const STEP = { "15min": 900, "1h": 3600, "4h": 14400, "1day": 86400, "1week": 604800 };
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function demoSeries(sym, iv, n = 200) {
  let h = 7; for (const ch of sym + iv) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const r = rng(h), base = BASE[sym] || 100, vol = isCrypto(sym) ? 0.018 : /\//.test(sym) ? 0.003 : 0.013, sc = Math.sqrt((STEP[iv] || 86400) / 86400);
  const step = STEP[iv] || 86400, endT = Math.floor(Date.now() / 1000 / step) * step, out = []; let p = base * (0.9 + r() * 0.1);
  for (let i = 0; i < n; i++) {
    const o = p, d = (r() - 0.48) * vol * sc * 2, c = o * (1 + d), hi = Math.max(o, c) * (1 + r() * vol * sc * 0.6), lo = Math.min(o, c) * (1 - r() * vol * sc * 0.6);
    out.push({ t: (endT - (n - 1 - i) * step) * 1000, o, h: hi, l: lo, c, v: Math.round(1e5 * (0.5 + r()) * (1 + Math.abs(d) * 30)) }); p = c;
  }
  const k = base / out.at(-1).c; out.forEach(x => { x.o *= k; x.h *= k; x.l *= k; x.c *= k; }); return out;
}
async function jget(url) {
  const res = await fetch(url); let data = null; try { data = await res.json(); } catch (e) { }
  if (!res.ok || (data && data.status === "error") || (data && data.code && data.msg)) throw new Error((data && (data.message || data.msg)) || "Erreur réseau " + res.status);
  return data;
}
const BINIV = { "15min": "15m", "1h": "1h", "4h": "4h", "1day": "1d", "1week": "1w" };
async function getSeries(sym, iv, n = 200, force = false) {
  const k = sym + "|" + iv + "|" + (S.real ? "r" : "d"), hit = TS.cache[k];
  if (!force && hit && Date.now() - hit.t < 60000) return hit.d;
  let d;
  if (!S.real) d = demoSeries(sym, iv, n);
  else if (isCrypto(sym)) {
    const a = await jget(`https://api.binance.com/api/v3/klines?symbol=${binSym(sym)}&interval=${BINIV[iv] || "1d"}&limit=${n}`);
    d = a.map(x => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5] }));
  } else {
    if (!S.key) throw new Error("Clé Twelve Data absente (Menu > Données). Les cryptos marchent sans clé.");
    const j = await jget(`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(tdSym(sym))}&interval=${iv}&outputsize=${n}&apikey=${encodeURIComponent(S.key)}`);
    if (!j.values) throw new Error(j.message || "Aucune donnée pour " + sym);
    d = j.values.slice().reverse().map(x => ({ t: new Date(x.datetime.replace(" ", "T") + "Z").getTime(), o: +x.open, h: +x.high, l: +x.low, c: +x.close, v: +(x.volume || 0) }));
  }
  if (d.length < 30) throw new Error("Historique insuffisant (" + d.length + " bougies).");
  TS.cache[k] = { t: Date.now(), d }; return d;
}
async function getPrice(sym) {
  if (!S.real) { const d = demoSeries(sym, "1day", 30); return d.at(-1).c; }
  if (isCrypto(sym)) { const j = await jget(`https://api.binance.com/api/v3/ticker/price?symbol=${binSym(sym)}`); return +j.price; }
  if (!S.key) throw new Error("Clé Twelve Data absente");
  const j = await jget(`https://api.twelvedata.com/price?symbol=${encodeURIComponent(tdSym(sym))}&apikey=${encodeURIComponent(S.key)}`);
  if (!j.price) throw new Error(j.message || "Prix indisponible"); return +j.price;
}
const FXC = /^(EUR|USD|GBP|JPY|CHF|AUD|NZD|CAD|XAU|XAG|XPT|XPD)(EUR|USD|GBP|JPY|CHF|AUD|NZD|CAD)$/;
const tdSym = s => { s = String(s).toUpperCase().replace(/\s/g, ""); return FXC.test(s) ? s.slice(0, 3) + "/" + s.slice(3) : s; };
/* texte de la pastille ronde : XAUUSD et XAU/USD donnent XAU */
const avTxt = s => tdSym(s).split("/")[0].slice(0, 4);
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function refreshQuotes(list, force = false) {
  const syms = [...new Set(list)]; let err = null;
  for (let i = 0; i < syms.length; i++) {
    const s = syms[i];
    try {
      const d = await getSeries(s, "1day", 60, force), l = d.at(-1), p = d.at(-2);
      TS.q[s] = { p: l.c, prev: p ? p.c : l.o, spark: d.slice(-30).map(x => x.c), demo: !S.real };
    } catch (e) { err = e.message; }
    if (S.real && !isCrypto(s) && i < syms.length - 1) await sleep(7700); // quota gratuit Twelve Data : 8 appels / minute
  }
  return err;
}
const lastPx = s => TS.q[s] ? TS.q[s].p : null;

/* ---------- Données automatiques (v1.2) ----------
   data/*.json du même site, mis à jour 1 fois par jour par GitHub Actions depuis les sources officielles
   (SEC, Clerk de la Chambre, flux de presse officiels). Aucune clé. Si un fichier manque, échoue ou a plus de 3 jours : avertissement,
   et la saisie manuelle reste disponible. */
TS.auto = {};
const AUTO = {
  copycat: { f: "copycat.json", src: "SEC EDGAR (13F-HR)", has: d => d.gerants && d.gerants.length },
  pelosi: { f: "congres.json", src: "Clerk de la Chambre (PTR)", has: d => d.declarations && d.declarations.length },
  news: { f: "actualites.json", src: "flux officiels", alt: "Les liens manuels ci-dessous restent disponibles.", has: d => d.articles && d.articles.length },
  analyst: { f: "analyste.json", src: "SEC XBRL (10-Q / 10-K)", has: d => d.societes && d.societes.length }
};
async function loadAuto() {
  await Promise.all(Object.entries(AUTO).map(async ([k, a]) => {
    try {
      const r = await fetch("data/" + a.f, { cache: "no-cache" });
      if (!r.ok) throw new Error("fichier " + a.f + " absent (HTTP " + r.status + ")");
      TS.auto[k] = { d: await r.json() };
    } catch (e) { TS.auto[k] = { err: e.message || "lecture impossible" }; }
  }));
}
const frDate = iso => { const d = new Date(iso); return isNaN(d) ? "—" : d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
function autoState(k) {
  const a = TS.auto[k], cfg = AUTO[k];
  if (!a) return { ok: false, msg: "Chargement des données automatiques…" };
  if (a.err) return { ok: false, msg: "Données automatiques indisponibles : " + a.err + "." };
  const d = a.d;
  if (!d.updated || !cfg.has(d)) return { ok: false, msg: "Aucune mise à jour réussie de " + cfg.src + (d.last_error ? " (" + d.last_error + ")" : "") + "." };
  const age = (Date.now() - Date.parse(d.updated)) / 864e5;
  return { ok: true, fresh: age <= 3, age, d };
}
const autoOn = k => { const s = autoState(k); return s.ok && s.fresh; };
function autoBanner(k) {
  const s = autoState(k), src = AUTO[k].src;
  if (!s.ok) return `<div class="notice">${esc(s.msg)} ${AUTO[k].alt || "La saisie manuelle ci-dessous reste disponible."}</div>`;
  const fail = s.d.last_error ? `<div class="tiny">Dernière tentative ${frDate(s.d.last_attempt)} : ${esc(s.d.last_error)}</div>` : "";
  if (!s.fresh) return `<div class="notice">Source : ${esc(src)} — mis à jour le ${frDate(s.d.updated)}, il y a ${Math.floor(s.age)} jours (plus de 3 jours). Vérifie la source officielle. ${AUTO[k].alt || "La saisie manuelle reste disponible."}${fail}</div>`;
  return `<div class="notice ok">Source : ${esc(src)} — mis à jour le ${frDate(s.d.updated)}${fail}</div>`;
}
