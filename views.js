"use strict";
/* Trader Skill Pro v3 — écrans : Accueil, Analyse, Portefeuille, Outils (grille), Menu. */
const IC = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  pie: '<path d="M12 3v9h9a9 9 0 1 1-9-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  tools: '<path d="M14 6a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3l9-9a4 4 0 0 1-2-2z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  copy: '<rect x="8" y="3" width="12" height="14" rx="2"/><path d="M4 8v11a2 2 0 0 0 2 2h9"/>',
  news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h10M7 17h6"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h2M16 12v4"/>',
  gov: '<path d="M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>',
  analyst: '<path d="M4 19l5-6 4 3 7-9"/><path d="M15 7h5v5"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l5 5"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  hand: '<path d="M3 12l4-4 4 2 4-3 6 5-5 5-4-1-3 2-6-4z"/>',
  scale: '<path d="M12 4v16M7 20h10M5 8h14M5 8l-3 7a3 3 0 0 0 6 0zM19 8l-3 7a3 3 0 0 0 6 0z"/>',
  bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21a2 2 0 0 0 4 0"/>',
  sync: '<path d="M20 8a8 8 0 0 0-14-2M4 4v4h4M4 16a8 8 0 0 0 14 2M20 20v-4h-4"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const LOGO = '<svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#0f2a46"/><rect x="8" y="22" width="5" height="10" rx="1.5" fill="#2f9bff"/><rect x="16" y="17" width="5" height="15" rx="1.5" fill="#1fd38a"/><rect x="24" y="11" width="5" height="21" rx="1.5" fill="#1fd38a"/><path d="M8 17l9-6 6 3 9-8" fill="none" stroke="#7cf0c2" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function toast(m) { const t = document.createElement("div"); t.className = "toast"; t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 2600); }

/* ---------- Graphiques ---------- */
function spark(cv, v, up) {
  const dpr = window.devicePixelRatio || 1, w = cv.clientWidth || 64, h = cv.clientHeight || 26; cv.width = w * dpr; cv.height = h * dpr;
  const g = cv.getContext("2d"); g.scale(dpr, dpr); if (!v || v.length < 2) return;
  const lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1; g.lineWidth = 1.6; g.strokeStyle = up ? "#27d98f" : "#ff5a72"; g.beginPath();
  v.forEach((x, i) => { const X = 1 + (w - 2) * i / (v.length - 1), Y = h - 3 - (x - lo) / r * (h - 6); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke();
  g.lineTo(w - 1, h); g.lineTo(1, h); g.closePath(); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, up ? "rgba(39,217,143,.25)" : "rgba(255,90,114,.25)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fill();
}
function drawChart(cv, c, an) {
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext("2d"); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  const padR = 52, N = Math.min(c.length, Math.max(30, Math.floor((W - padR - 6) / 6))), off = c.length - N, cw = (W - padR - 6) / N;
  const X = i => 6 + (i - off + 0.5) * cw;
  const P = { y: 8, h: H * 0.54 }, R = { y: H * 0.62, h: H * 0.14 }, M = { y: H * 0.80, h: H * 0.17 };
  g.font = "10px system-ui"; g.textBaseline = "middle";
  const grid = (y, h, lo, hi, n, f) => { g.strokeStyle = "#162b44"; g.lineWidth = 1; g.fillStyle = "#6f87a6"; for (let k = 0; k <= n; k++) { const v = lo + (hi - lo) * k / n, yy = y + h - (v - lo) / (hi - lo) * h; g.beginPath(); g.moveTo(6, yy); g.lineTo(W - padR, yy); g.stroke(); g.fillText(f(v), W - padR + 4, yy); } };
  /* prix */
  let lo = Infinity, hi = -Infinity; for (let i = off; i < c.length; i++) { lo = Math.min(lo, c[i].l); hi = Math.max(hi, c[i].h); } const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
  const Y = v => P.y + P.h - (v - lo) / (hi - lo) * P.h; grid(P.y, P.h, lo, hi, 4, px);
  const vmax = Math.max(...c.slice(off).map(x => x.v), 1);
  for (let i = off; i < c.length; i++) { const x = c[i], up = x.c >= x.o, col = up ? "#27d98f" : "#ff5a72", cx = X(i), bh = x.v / vmax * P.h * 0.16; g.fillStyle = up ? "rgba(39,217,143,.28)" : "rgba(255,90,114,.28)"; if (x.v) g.fillRect(cx - cw * 0.35, P.y + P.h - bh, cw * 0.7, bh);
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, Y(x.h)); g.lineTo(cx, Y(x.l)); g.stroke(); const y1 = Y(Math.max(x.o, x.c)), y2 = Y(Math.min(x.o, x.c)); g.fillRect(cx - cw * 0.33, y1, cw * 0.66, Math.max(1, y2 - y1)); }
  const line = (arr, col, f = Y) => { g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); let s = false; for (let i = off; i < c.length; i++) { if (arr[i] == null) continue; const x = X(i), y = f(arr[i]); s ? g.lineTo(x, y) : (g.moveTo(x, y), s = true); } g.stroke(); };
  line(an.s7, "#2f9bff"); line(an.s20, "#f2a93b");
  const lastY = Y(c.at(-1).c); g.setLineDash([3, 3]); g.strokeStyle = "#6f87a6"; g.beginPath(); g.moveTo(6, lastY); g.lineTo(W - padR, lastY); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#1fd38a"; g.fillRect(W - padR, lastY - 8, padR - 2, 16); g.fillStyle = "#04170f"; g.fillText(px(c.at(-1).c), W - padR + 3, lastY);
  /* RSI */
  g.fillStyle = "#8ea5c2"; g.fillText("RSI 14", 8, R.y - 3); const RY = v => R.y + R.h - v / 100 * R.h;
  [30, 70].forEach(v => { g.setLineDash([2, 3]); g.strokeStyle = "#2a4468"; g.beginPath(); g.moveTo(6, RY(v)); g.lineTo(W - padR, RY(v)); g.stroke(); g.setLineDash([]); g.fillStyle = "#6f87a6"; g.fillText(v, W - padR + 4, RY(v)); });
  line(an.r, "#a58bff", RY); if (an.R != null) { g.fillStyle = "#a58bff"; g.fillText(nf(an.R, 1), W - padR + 4, Math.min(Math.max(RY(an.R), R.y + 6), R.y + R.h - 6)); }
  /* MACD */
  g.fillStyle = "#8ea5c2"; g.fillText("MACD 12·26·9", 8, M.y - 3);
  let mm = 0; for (let i = off; i < c.length; i++) for (const a of [an.m.line[i], an.m.sig[i], an.m.hist[i]]) if (a != null) mm = Math.max(mm, Math.abs(a)); mm = mm || 1;
  const MY = v => M.y + M.h / 2 - v / mm * (M.h / 2 - 2); g.strokeStyle = "#2a4468"; g.beginPath(); g.moveTo(6, MY(0)); g.lineTo(W - padR, MY(0)); g.stroke();
  for (let i = off; i < c.length; i++) { const h = an.m.hist[i]; if (h == null) continue; g.fillStyle = h >= 0 ? "rgba(39,217,143,.7)" : "rgba(255,90,114,.7)"; g.fillRect(X(i) - cw * 0.3, Math.min(MY(0), MY(h)), cw * 0.6, Math.abs(MY(h) - MY(0)) || 1); }
  line(an.m.line, "#2f9bff", MY); line(an.m.sig, "#f2a93b", MY);
  g.fillStyle = "#6f87a6"; g.fillText(px(mm), W - padR + 4, M.y + 6); g.fillText("-" + px(mm), W - padR + 4, M.y + M.h - 6);
}

/* ---------- En-tête et navigation ---------- */
const TABS = [["home", "Accueil", "home"], ["analysis", "Analyse", "chart"], ["portfolio", "Portefeuille", "pie"], ["tools", "Outils", "tools"], ["menu", "Menu", "menu"]];
function header() {
  const inTool = TS.route === "tools" && TS.sub, t = inTool ? TS.tools[TS.sub] : null;
  const inOpp = TS.route === "opps";
  const left = inOpp ? `<button class="ico back" data-go="${TS.from || "home"}" aria-label="Retour">‹</button>` : inTool ? `<button class="ico back" data-go="tools" aria-label="Retour aux outils">‹</button>` : LOGO;
  const title = inOpp ? `<h1>Opportunités<small>Fiches à étudier, aucun conseil d'achat</small></h1>` : inTool ? `<h1>${esc(t.title)}<small>${esc(t.sub)}</small></h1>` : `<h1>TRADER SKILL <b>PRO</b><small>Analyse · Risque · Simulation</small></h1>`;
  return `<div class="top">${left}${title}<button class="ico" data-go="menu" aria-label="Réglages">${svg("gear").replace("<svg", '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"')}</button></div>` +
    (S.real ? "" : `<div class="demo"><b>DÉMO</b><span>Prix fictifs pour tester l'interface. Active les données réelles dans Menu.</span></div>`);
}
function bar() { return `<div class="bar"><div>${TABS.map(([r, l, i]) => `<button class="tab ${(TS.route === "opps" ? TS.from || "home" : TS.route) === r ? "on" : ""}" data-go="${r}" aria-label="${l}">${svg(i)}${l}</button>`).join("")}</div></div>`; }

/* ---------- Accueil ---------- */
function holdValue() { let v = 0, c = 0; S.holdings.forEach(h => { const p = lastPx(h.s); v += h.qty * (p ?? h.cost); c += h.qty * h.cost; }); return { v, c }; }
function viewHome() {
  const { v, c } = holdValue(), gain = v - c, gp = c ? gain / c * 100 : 0;
  const rows = S.watch.map(w => { const q = TS.q[w.s], ch = q ? (q.p / q.prev - 1) * 100 : null;
    return `<button class="mk" data-act="open" data-s="${esc(w.s)}"><div class="av">${esc(avTxt(w.s))}</div><div class="nm"><b>${esc(w.s)}</b><span>${esc(w.n)}</span></div><canvas data-spark="${esc(w.s)}"></canvas><div class="pr"><b>${q ? px(q.p) : "…"}</b><span class="${cls(ch)}">${q ? pct(ch) : ""}</span></div></button>`; }).join("");
  const news = S.watch.filter(w => !isCrypto(w.s) && !w.s.includes("/")).slice(0, 3).map(w => `<a class="mk" href="https://www.google.com/search?q=${encodeURIComponent(w.s + " stock news")}&tbm=nws" target="_blank" rel="noopener"><div class="nm"><b>${esc(w.s)} · actualités</b><span>Recherche Google Actualités (lien externe)</span></div><span class="mut">›</span></a>`).join("");
  return `<div class="card"><div class="tiny">Valeur du portefeuille${S.example ? " · exemple" : ""}</div><div class="row sb"><div class="big">${usd(v)}</div><canvas id="pf" style="width:120px;height:46px"></canvas></div>
  <div class="${cls(gain)}" style="font-weight:700">${gain >= 0 ? "▲" : "▼"} ${pct(gp)} (${usd(gain)}) <span class="mut" style="font-weight:400">depuis l'achat</span></div></div>
  ${opCard()}
  <div class="sec"><h2>Mes marchés</h2><button class="btn sm" data-act="refresh">Actualiser</button></div><div class="card" style="padding:4px 12px" id="mk">${rows}</div>
  <div class="sec"><h2>Actualités clés</h2></div><div class="card" style="padding:4px 12px">${news || '<div class="empty">Ajoute une action à ta liste pour voir ses liens d\'actualités.</div>'}</div>
  <div class="tiny" id="qerr"></div><div class="notice">Les signaux sont des calculs techniques, pas des prédictions. Rien n'est envoyé à un courtier : tout est simulation.</div>`;
}
async function postHome() {
  const draw = () => { $$("[data-spark]").forEach(cv => { const q = TS.q[cv.dataset.spark]; if (q) spark(cv, q.spark, q.p >= q.prev); });
    const pf = $("#pf"); if (pf) { const hs = S.holdings.filter(h => TS.q[h.s]); if (hs.length) { const L = Math.min(...hs.map(h => TS.q[h.s].spark.length)); const v = Array.from({ length: L }, (_, i) => hs.reduce((s, h) => s + h.qty * TS.q[h.s].spark.at(i - L), 0)); spark(pf, v, v.at(-1) >= v[0]); } } };
  draw();
  TS.tried = TS.tried || {}; const need = [...new Set([...S.watch.map(w => w.s), ...S.holdings.map(h => h.s)])].filter(s => !TS.q[s] && !TS.tried[s]);
  if (!need.length || TS.route !== "home") return; need.forEach(s => { TS.tried[s] = 1; });
  const err = await refreshQuotes(need); if (TS.route !== "home") return;
  const keep = window.scrollY; render(); window.scrollTo(0, keep); if (err) { const e = $("#qerr"); if (e) e.textContent = "Certaines données n'ont pas pu être chargées : " + err; }
}

/* ---------- Analyse ---------- */
const IVS = [["15min", "15 min"], ["1h", "1 h"], ["4h", "4 h"], ["1day", "1 j"], ["1week", "1 sem"]];
function viewAnalysis() {
  const sel = S.watch.map(w => `<option value="${esc(w.s)}" ${w.s === S.an.s ? "selected" : ""}>${esc(w.s)} · ${esc(w.n)}</option>`).join("") + (S.watch.some(w => w.s === S.an.s) ? "" : `<option selected>${esc(S.an.s)}</option>`);
  return `<div class="f card"><div><label for="an-s">Actif</label><select id="an-s">${sel}</select></div><div><label for="an-c">Autre symbole</label><input id="an-c" placeholder="ex. MSFT, ETH/USD" autocapitalize="characters"></div></div>
  <div class="chips" id="ivs">${IVS.map(([k, l]) => `<button class="chip ${S.an.iv === k ? "on" : ""}" data-act="iv" data-iv="${k}">${l}</button>`).join("")}</div>
  <div class="card"><div class="row sb"><div><b style="font-size:18px">${esc(S.an.s)}</b> <span class="mut" id="an-t"></span><div class="big" id="an-p" style="font-size:26px">…</div></div><div style="text-align:right"><span class="pill" id="an-sig">…</span><div class="tiny" id="an-ch"></div></div></div>
  <div class="legend"><span><i style="background:#2f9bff"></i>SMA 7</span><span><i style="background:#f2a93b"></i>SMA 20</span></div><div class="chartbox"><canvas id="chart"></canvas></div><div class="tiny" id="an-st"></div></div>
  <div id="an-out"></div>`;
}
async function postAnalysis() {
  const st = $("#an-st"); st.textContent = "Chargement…";
  try {
    const c = await getSeries(S.an.s, S.an.iv, 200), an = IND.analyse(c); if (TS.route !== "analysis") return;
    drawChart($("#chart"), c, an); const l = c.at(-1), p = c.at(-2);
    $("#an-p").textContent = px(l.c); $("#an-ch").innerHTML = `<span class="${cls(l.c - p.c)}">${pct((l.c / p.c - 1) * 100)}</span> sur la dernière bougie`;
    const sg = $("#an-sig"); sg.textContent = an.signal; sg.className = "pill " + (an.score >= 2 ? "good" : an.score <= -2 ? "bad" : "warn");
    st.textContent = (S.real ? "Données réelles" : "DÉMO : données fictives") + " · " + c.length + " bougies · dernière : " + new Date(l.t).toLocaleString("fr-FR");
    const lv = (a, k) => a.map(x => `<div class="lvl ${k}"><span>${k === "r" ? "Résistance" : "Support"}</span><b>${px(x.p)} <small class="mut">(${x.n} contacts)</small></b></div>`).join("") || `<div class="empty">Aucun niveau net ${k === "r" ? "au-dessus" : "en dessous"}.</div>`;
    $("#an-out").innerHTML = `<div class="card"><h3>Supports et résistances</h3>${lv(an.lv.res, "r")}${lv(an.lv.sup, "s")}<div class="tiny">Pivots sur 3 bougies, regroupés à 0,5 ATR. Niveaux indicatifs.</div></div>
    <div class="card"><h3>Indicateurs</h3><div class="kpis"><div class="kpi"><span>RSI 14</span><b>${nf(an.R, 1)}</b></div><div class="kpi"><span>MACD</span><b>${nf(an.M, pd(Math.abs(an.last)) + 1)}</b></div><div class="kpi"><span>ATR 14</span><b>${px(an.A)}</b></div><div class="kpi"><span>EMA 20</span><b>${px(an.e20.at(-1))}</b></div><div class="kpi"><span>EMA 50</span><b>${px(an.e50.at(-1))}</b></div><div class="kpi"><span>EMA 200</span><b>${px(an.e200.at(-1))}</b></div><div class="kpi"><span>Boll. haut</span><b>${px(an.bb.at(-1)?.u)}</b></div><div class="kpi"><span>Boll. bas</span><b>${px(an.bb.at(-1)?.l)}</b></div><div class="kpi"><span>SMA 20</span><b>${px(an.s20.at(-1))}</b></div></div>
    <div class="tiny" style="margin-top:8px">Score ${an.score} · ${an.why.map(esc).join(" · ")}</div>
    <div class="row" style="margin-top:10px;gap:8px"><button class="btn sm" data-act="watch-add" data-s="${esc(S.an.s)}">+ Liste de suivi</button><button class="btn sm" data-act="to-risk" data-s="${esc(S.an.s)}" data-p="${an.last}" data-a="${an.A || 0}">Calculer une position</button></div></div>`;
  } catch (e) { st.innerHTML = `<span class="dn">${esc(e.message)}</span>`; $("#an-p").textContent = "—"; }
}

/* ---------- Portefeuille ---------- */
function viewPortfolio() {
  const { v, c } = holdValue(), tw = S.holdings.reduce((s, h) => s + (+h.target || 0), 0);
  const rows = S.holdings.map(h => { const p = lastPx(h.s) ?? h.cost, val = h.qty * p, w = v ? val / v * 100 : 0, d = h.target ? w - h.target : null, pl = (p / h.cost - 1) * 100;
    return `<tr><td><b>${esc(h.s)}</b></td><td class="r">${nf(h.qty, 4)}</td><td class="r">${usd(val)}</td><td class="r">${nf(w, 1)} %</td><td class="r">${h.target ? nf(h.target, 1) + " %" : "—"}</td><td class="r ${cls(-d)}">${d == null ? "—" : pct(d, 1)}</td><td class="r ${cls(pl)}">${pct(pl, 1)}</td><td><button class="btn sm red" data-act="h-del" data-s="${esc(h.s)}" aria-label="Supprimer ${esc(h.s)}">×</button></td></tr>`; }).join("");
  return `<div class="card"><div class="tiny">Valeur totale${S.example ? " · exemple" : ""}</div><div class="big">${usd(v)}</div><div class="${cls(v - c)}" style="font-weight:700">${pct(c ? (v / c - 1) * 100 : 0)} (${usd(v - c)})</div></div>
  ${S.example ? `<div class="notice">Ces positions sont un exemple. Entre les tiennes ci-dessous, l'exemple sera effacé.</div>` : ""}
  <div class="card"><h3>Positions</h3><div class="tw"><table><thead><tr><th>Actif</th><th class="r">Qté</th><th class="r">Valeur</th><th class="r">Poids</th><th class="r">Cible</th><th class="r">Écart</th><th class="r">+/−</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="8" class="empty">Aucune position.</td></tr>'}</tbody></table></div>
  <div class="tiny">Somme des cibles : ${nf(tw, 1)} %${Math.abs(tw - 100) > 0.01 && tw ? " (devrait faire 100 %)" : ""}</div></div>
  <div class="card f"><h3 class="full">Ajouter ou modifier</h3><div><label for="h-s">Symbole</label><input id="h-s" placeholder="AAPL" autocapitalize="characters"></div><div><label for="h-q">Quantité</label><input id="h-q" inputmode="decimal"></div><div><label for="h-c">Prix de revient</label><input id="h-c" inputmode="decimal"></div><div><label for="h-t">Poids cible (%)</label><input id="h-t" inputmode="decimal"></div><button class="btn pri full" data-act="h-add">Enregistrer la position</button></div>
  <button class="btn full" data-go="tools" data-sub="rebalance">Rééquilibrer le portefeuille ›</button>`;
}

/* ---------- Outils ---------- */
const ORDER = ["copycat", "news", "budget", "pelosi", "analyst", "screener", "risk", "broker", "tax", "alerts", "rebalance"];
function viewTools() {
  return `<div class="sec" style="margin-top:4px"><h2>11 compétences</h2><span>${S.orders.length} ordre(s) dans le circuit</span></div>
  <div class="mods">${ORDER.map((k, i) => { const t = TS.tools[k]; return `<button class="mod" data-go="tools" data-sub="${k}">${svg(t.icon)}<b>${i + 1}. ${esc(t.short)}</b><small>${esc(t.desc)}</small><em class="${t.data ? (autoOn(k) ? "a" : "m") : ""}">${t.data ? (autoOn(k) ? "automatique" : "données à saisir") : "calcul local"}</em></button>`; }).join("")}</div>
  <div class="card" style="margin-top:12px"><h3>Circuits</h3><div class="flow"><b>Copycat</b>›<b>Budget</b>›<b>Risque</b>›<b>Broker</b></div><div class="flow" style="margin-top:8px"><b>Analyste</b>›<b>Screener</b>›<b>Budget</b>›<b>Risque</b>›<b>Broker</b></div><div class="flow" style="margin-top:8px"><b>Rééquilibrage</b>›<b>Risque</b>›<b>Broker</b></div>
  <div class="tiny" style="margin-top:8px">Aucun ordre n'existe tant que tu n'as pas tapé OUI dans le Broker. Mode simulation uniquement.</div></div>`;
}

/* ---------- Menu ---------- */
function viewMenu() {
  const w = S.watch.map(x => `<div class="row sb" style="padding:6px 0;border-bottom:1px solid #16304a"><span><b>${esc(x.s)}</b> <span class="mut">${esc(x.n)}</span></span><button class="btn sm red" data-act="watch-del" data-s="${esc(x.s)}" aria-label="Retirer ${esc(x.s)}">×</button></div>`).join("");
  return `${opCard()}<div class="card"><h3>Données</h3><div class="row sb"><div><b>${S.real ? "Données réelles" : "Mode démo"}</b><div class="tiny">${S.real ? "Cryptos : Binance (sans clé). Actions et forex : Twelve Data (clé)." : "Prix fictifs, pour tester l'interface."}</div></div><button class="btn sm ${S.real ? "" : "pri"}" data-act="real">${S.real ? "Passer en démo" : "Activer le réel"}</button></div>
  <div class="f" style="margin-top:12px"><div class="full"><label for="m-key">Clé API Twelve Data (actions, forex, métaux)</label><input id="m-key" type="password" autocomplete="off" value="${esc(S.key)}" placeholder="Colle ta clé"></div></div><div class="row" style="gap:8px"><button class="btn sm pri" data-act="key-save">Enregistrer</button><button class="btn sm red" data-act="key-del">Effacer</button></div>
  <div class="tiny" style="margin-top:8px">La clé reste dans ce navigateur. Utilise une clé gratuite dédiée. Quota gratuit : 8 appels par minute.</div></div>
  <div class="card"><h3>Liste de suivi</h3>${w}<div class="f" style="margin-top:10px"><div><label for="w-s">Symbole</label><input id="w-s" placeholder="MSFT" autocapitalize="characters"></div><div><label for="w-n">Nom</label><input id="w-n" placeholder="Microsoft"></div></div><button class="btn full" data-act="watch-new">Ajouter à la liste</button></div>
  <div class="card"><h3>Sauvegarde</h3><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="export">Télécharger JSON</button><button class="btn sm" data-act="copy-json">Copier JSON</button></div><div class="f" style="margin-top:10px"><div class="full"><label for="imp">Importer : colle le JSON ou choisis un fichier</label><textarea id="imp" placeholder="{ … }"></textarea></div></div><div class="row" style="gap:8px"><button class="btn sm" data-act="import">Importer le texte</button><input type="file" id="impf" accept="application/json" style="font-size:12px;max-width:55%"></div>
  <button class="btn red full" data-act="reset">Tout effacer sur cet appareil</button></div>
  <div class="card"><h3>À propos</h3><div class="tiny">Trader Skill Pro v1.4.1 est une implémentation indépendante des 11 flux de travail décrits dans le dépôt Jakeschincariol/trader-skill (licence MIT). Ce n'est pas un portage de ses scripts. Les données automatiques (13F, Congrès, résultats, actualités) sont lues une fois par jour dans des sources officielles ; si une source ne répond pas, l'application le dit et la saisie manuelle ou les liens officiels restent disponibles.<br><br>Aucun ordre réel, aucune connexion courtier. Ce n'est pas un conseil financier : toute décision reste la tienne.</div></div>`;
}

/* ---------- Opportunités ---------- */
function opCard() { return `<button class="card opc" data-go="opps">${svg("bulb")}<span class="nm"><b>Opportunités</b><span>Actions, cryptos, idées de commerce à étudier</span></span><span class="mut">›</span></button>`; }
function viewOpps() {
  const c = OPC[S.opCat] ? S.opCat : "a", L = S.opps.filter(x => x.cat === c), e = TS.opEdit, o = e && e !== "new" ? S.opps.find(x => x.id === e) : null;
  const chips = `<div class="chips">${Object.entries(OPC).map(([k, l]) => `<button class="chip ${k === c ? "on" : ""}" data-act="op-cat" data-k="${k}" aria-pressed="${k === c}">${l}</button>`).join("")}</div>`;
  const warn = `<div class="notice">Des sujets à étudier, pas des conseils d'achat. Une fiche sans source reste marquée « exemple ».</div>`;
  if (e) {
    const v = o || { cat: c, n: "", why: "", risk: "", lvl: "", date: today(), src: "" };
    return `${warn}<div class="card f opf"><h3 class="full">${o ? "Modifier la fiche" : "Nouvelle fiche"}</h3>
    <div class="full"><label for="op-n">Nom</label><input id="op-n" maxlength="80" value="${esc(v.n)}"></div>
    <div class="full"><label for="op-k">Section</label><select id="op-k">${Object.entries(OPC).map(([k, l]) => `<option value="${k}" ${k === v.cat ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div class="full"><label for="op-w">Pourquoi l'étudier</label><textarea id="op-w" maxlength="600">${esc(v.why)}</textarea></div>
    <div class="full"><label for="op-r">Risques</label><textarea id="op-r" maxlength="600">${esc(v.risk)}</textarea></div>
    <div><label for="op-l">Niveau de risque</label><select id="op-l"><option value="">Choisir</option>${Object.entries(OPL).map(([k, l]) => `<option value="${k}" ${k === v.lvl ? "selected" : ""}>${l[0]}</option>`).join("")}</select></div>
    <div><label for="op-d">Date</label><input id="op-d" type="date" value="${esc(v.date)}"></div>
    <div class="full"><label for="op-s">Source : adresse web (facultatif)</label><input id="op-s" type="url" inputmode="url" autocapitalize="off" maxlength="500" placeholder="https://…" value="${esc(v.src)}"></div>
    <button class="btn pri full" data-act="op-save">Enregistrer la fiche</button><button class="btn full" data-act="op-cancel">Annuler</button></div>`;
  }
  const rows = L.map(x => { const [l, k] = OPL[x.lvl], s = opSrc(x.src);
    return `<div class="card op"><div class="row sb"><h3>${esc(x.n)}</h3>${s ? "" : '<span class="pill">exemple</span>'}</div>
    <div class="tiny">Pourquoi l'étudier</div><p>${esc(x.why)}</p><div class="tiny">Risques</div><p>${esc(x.risk)}</p>
    <div class="row sb"><span class="pill ${k}">Risque : ${l.toLowerCase()}</span><span class="tiny">${esc(x.date.split("-").reverse().join("/"))}</span></div>
    ${s ? `<div class="tiny src">Source : <a href="${esc(s)}" target="_blank" rel="noopener noreferrer">${esc(new URL(s).hostname)}</a></div>` : ""}
    <div class="row act"><button class="btn sm" data-act="op-edit" data-id="${esc(x.id)}">Modifier</button><button class="btn sm red" data-act="op-del" data-id="${esc(x.id)}">Retirer</button></div></div>`; }).join("");
  return `${chips}${warn}<div class="sec"><h2>${OPC[c]}</h2><button class="btn sm pri" data-act="op-new">+ Ajouter</button></div>${rows || '<div class="card empty">Aucune fiche dans cette section. Touche « Ajouter » pour créer la première.</div>'}<div class="tiny">Fiches enregistrées sur ce téléphone seulement. Pour les garder ailleurs : Menu, Sauvegarde.</div>`;
}

/* ---------- Routeur ---------- */
function render() {
  let body = "";
  if (TS.route === "home") body = viewHome();
  else if (TS.route === "analysis") body = viewAnalysis();
  else if (TS.route === "portfolio") body = viewPortfolio();
  else if (TS.route === "tools") body = TS.sub ? TS.tools[TS.sub].render() : viewTools();
  else if (TS.route === "opps") body = viewOpps();
  else body = viewMenu();
  $("#app").innerHTML = header() + `<main id="view">${body}</main>` + bar();
  if (TS.route === "home") postHome();
  else if (TS.route === "analysis") postAnalysis();
  else if (TS.route === "tools" && TS.sub && TS.tools[TS.sub].mount) TS.tools[TS.sub].mount();
}
function go(r, sub) { if (r === "opps" && TS.route !== "opps") TS.from = TS.route === "menu" ? "menu" : "home"; TS.opEdit = null; TS.route = r; TS.sub = sub || null; render(); window.scrollTo(0, 0); }
