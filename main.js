"use strict";
/* Trader Skill Pro v3 — actions, alertes, démarrage. */
const A = {};
const keepScroll = fn => { const y = window.scrollY; fn(); window.scrollTo(0, y); };
const redraw = () => keepScroll(render);
const arm = (el, text, fn) => { if (TS.arm !== text) { TS.arm = text; const old = el.textContent; el.textContent = "Touche encore pour confirmer"; setTimeout(() => { TS.arm = null; if (el.isConnected) el.textContent = old; }, 4000); return; } TS.arm = null; fn(); };

/* --- Accueil / Analyse / Portefeuille --- */
A.open = el => { S.an.s = el.dataset.s; save(); go("analysis"); };
A.refresh = async () => { TS.cache = {}; TS.q = {}; TS.tried = {}; toast("Actualisation…"); await refreshQuotes([...S.watch.map(w => w.s), ...S.holdings.map(h => h.s)], true); redraw(); };
A.iv = el => { S.an.iv = el.dataset.iv; save(); render(); };
A["watch-add"] = el => { const s = el.dataset.s; if (!S.watch.some(w => w.s === s)) { S.watch.push({ s, n: s }); save(); toast(s + " ajouté à la liste"); } else toast(s + " est déjà dans la liste"); };
A["to-risk"] = el => { const p = +el.dataset.p, a = +el.dataset.a || p * 0.01; S.calc = { s: el.dataset.s, entry: +p.toFixed(pd(p)), stop: +(p - 1.5 * a).toFixed(pd(p)), tp: +(p + 3 * a).toFixed(pd(p)), cap: S.limits.budget, unit: 1 }; save(); go("tools", "risk"); };
A["h-add"] = () => {
  const s = tick(val("h-s")), q = pnum(val("h-q")), c = pnum(val("h-c")), t = pnum(val("h-t"));
  if (!s || !(q > 0) || !(c >= 0)) return toast("Symbole, quantité et prix de revient valides requis");
  if (S.example) { S.holdings = []; S.example = false; }
  const h = { s, qty: q, cost: c, target: isFinite(t) ? t : 0 }, i = S.holdings.findIndex(x => x.s === s); i >= 0 ? S.holdings[i] = h : S.holdings.push(h);
  save(); TS.q = {}; TS.tried = {}; redraw();
};
A["h-del"] = el => { S.holdings = S.holdings.filter(h => h.s !== el.dataset.s); if (!S.holdings.length) S.example = false; save(); redraw(); };

/* --- Menu --- */
A.real = () => { S.real = !S.real; TS.cache = {}; TS.q = {}; TS.tried = {}; save(); render(); toast(S.real ? "Données réelles activées" : "Mode démo activé"); };
A["key-save"] = () => { S.key = val("m-key").trim(); if (S.key) S.real = true; save(); TS.cache = {}; TS.q = {}; render(); toast(S.key ? "Clé enregistrée" : "Champ vide"); };
A["key-del"] = () => { S.key = ""; save(); render(); toast("Clé effacée"); };
A["watch-new"] = () => { const s = tick(val("w-s")); if (!s) return; if (!S.watch.some(w => w.s === s)) S.watch.push({ s, n: val("w-n").trim() || s }); save(); redraw(); };
A["watch-del"] = el => { S.watch = S.watch.filter(w => w.s !== el.dataset.s); save(); redraw(); };
const exportJSON = () => { const d = { ...S }; delete d.key; return JSON.stringify(d, null, 2); };
A.export = () => { try { const u = URL.createObjectURL(new Blob([exportJSON()], { type: "application/json" })), a = document.createElement("a"); a.href = u; a.download = "trader-skill-sauvegarde.json"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000); toast("Sauvegarde créée (sans la clé API)"); } catch (e) { A["copy-json"](); } };
A["copy-json"] = async () => { try { await navigator.clipboard.writeText(exportJSON()); toast("JSON copié (sans la clé API)"); } catch (e) { const t = $("#imp"); if (t) { t.value = exportJSON(); t.select(); toast("Copie manuelle : le JSON est dans la zone de texte"); } } };
const importText = txt => { try { const d = JSON.parse(txt); if (typeof d !== "object" || !d) throw 0; const k = S.key; const mine = S.opps; S = { ...defaults(), ...d, key: k }; S.opps = Array.isArray(d.opps) ? opClean(d.opps) : mine; save(); render(); toast("Sauvegarde importée"); } catch (e) { toast("JSON invalide"); } };
A.import = () => importText(val("imp"));
A.reset = el => arm(el, "reset", () => { try { localStorage.removeItem(KEY); } catch (e) { } S = defaults(); TS.q = {}; TS.cache = {}; render(); toast("Données effacées"); });

/* --- 1 Copycat --- */
const cpHref = f => /^\d+$/.test(f.trim()) ? `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${f.trim()}&type=13F-HR&owner=include&count=10` : `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&company=${encodeURIComponent(f.trim())}&type=13F-HR&owner=include&count=10`;
A["cp-run"] = () => { S.copy = { filer: val("cp-f"), cur: val("cp-c"), prev: val("cp-p") }; S.copyN = Math.max(1, Math.min(50, parseInt(val("cp-n")) || 10)); save(); redraw(); };
A["cpa-use"] = () => { const s = autoState("copycat"); if (!s.ok) return toast("Données 13F indisponibles"); const g = cpPick(s.d), rows = g.lignes.filter(x => x.ticker);
  S.copy = { filer: g.nom_sec + " · CIK " + g.cik, cur: rows.map(x => x.ticker + " " + x.value).join("\n"), prev: "" }; save(); redraw(); toast(rows.length + " lignes copiées, " + (g.lignes.length - rows.length) + " sans symbole ignorées"); const c = $("#cp-c"); if (c) c.scrollIntoView({ block: "center" }); };
A["mta-fill"] = () => { const s = autoState("analyst"); if (!s.ok) return; const c = anPick(s.d), y = c.exercices[0], y0 = c.exercices[1], m = v => v == null ? "" : String(Math.round(v / 1e4) / 100), set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v ?? ""; };
  set("mt-s", c.ticker); set("mt-r", m(y.ca)); set("mt-r0", y0 ? m(y0.ca) : ""); set("mt-n", m(y.resultat_net)); set("mt-e", y.bpa_dilue ?? ""); set("mt-e0", y0 ? (y0.bpa_dilue ?? "") : ""); set("mt-p", "");
  const e = document.getElementById("mt-s"); if (e) e.scrollIntoView({ block: "center" }); toast("Exercice clos le " + y.fin + " (millions $). Vérifie, puis Enregistrer."); };
A["cp-targets"] = () => { const top = parseHold(S.copy.cur).slice(0, S.copyN || 10), t = top.reduce((s, x) => s + x.w, 0); S.targets = top.map(x => ({ s: x.s, w: x.w / t * 100 })); save(); toast(S.targets.length + " cibles enregistrées"); go("tools", "budget"); };

/* --- 3 Budget --- */
function budgetRows() {
  const L = S.limits, src = S.targets.length ? S.targets : S.holdings.filter(h => h.target).map(h => ({ s: h.s, w: h.target })), tw = src.reduce((s, x) => s + x.w, 0) || 1, inv = L.budget * (1 - L.buffer / 100), capUsd = L.budget * L.cap / 100;
  return src.map(x => { const want = inv * x.w / tw, amt = Math.min(want, capUsd); return { s: x.s, amt, p: priceOf(x.s) }; });
}
A["b-save"] = () => { const b = pnum(val("b-b")), f = pnum(val("b-f")), c = pnum(val("b-c")); if (!(b > 0) || !(f >= 0 && f < 100) || !(c > 0 && c <= 100)) return toast("Budget > 0, réserve 0–99 %, plafond 1–100 %"); S.limits.budget = b; S.limits.buffer = f; S.limits.cap = c; save(); redraw(); };
A["b-send"] = () => { setOrders("budget", budgetRows().filter(r => r.amt > 0).map(r => mkOrder(r.s, "BUY", r.amt, "budget", r.p))); go("tools", "risk"); toast("Propositions envoyées au contrôle de risque"); };

/* --- 4 Pelosi --- */
A["pel-add"] = () => { const m = val("pl-m").trim(), s = tick(val("pl-s")), d = val("pl-d"), f = val("pl-f"); if (!m || !s || !d || !f) return toast("Membre, titre et deux dates requis"); if (f < d) return toast("La déclaration ne peut pas précéder la transaction"); S.pelosi.push({ id: uid(), m, s, type: val("pl-t"), amt: val("pl-a"), traded: d, filed: f }); save(); redraw(); };
A["pel-del"] = el => { S.pelosi = S.pelosi.filter(p => p.id !== el.dataset.id); save(); redraw(); };

/* --- 5 Analyste / 6 Screener --- */
A["mt-add"] = () => { const s = tick(val("mt-s")), m = { s, rev: pnum(val("mt-r")), rev0: pnum(val("mt-r0")), ni: pnum(val("mt-n")), eps: pnum(val("mt-e")), eps0: pnum(val("mt-e0")), price: pnum(val("mt-p")) };
  if (!s || !(m.rev > 0) || !(m.rev0 > 0) || !isFinite(m.ni) || !isFinite(m.eps)) return toast("Titre, CA, CA précédent, résultat net et BPA requis");
  if (!isFinite(m.eps0)) m.eps0 = null; if (!isFinite(m.price)) m.price = null; const i = S.metrics.findIndex(x => x.s === s); i >= 0 ? S.metrics[i] = m : S.metrics.push(m); save(); redraw(); };
A["mt-del"] = el => { S.metrics = S.metrics.filter(m => m.s !== el.dataset.s); save(); redraw(); };
A["sc-save"] = () => { const R = { minGrowth: pnum(val("sc-g")), minMargin: pnum(val("sc-m")), maxPE: pnum(val("sc-p")), minEPS: pnum(val("sc-e")) }; if (Object.values(R).some(v => !isFinite(v))) return toast("Toutes les règles doivent être des nombres"); S.rules = R; save(); redraw(); };
A["sc-send"] = () => { const w = screen().filter(r => r.ok).slice(0, 5); S.targets = w.map(r => ({ s: r.s, w: 100 / w.length })); save(); toast(w.length + " cibles à poids égaux"); go("tools", "budget"); };

/* --- 7 Risque --- */
A["r-save"] = () => { const o = pnum(val("r-o")), p = pnum(val("r-p")); if (!(o > 0 && o <= 100) || !(p > 0 && p <= 10)) return toast("Ordre max 1–100 %, risque par trade 0–10 %"); S.limits.maxOrder = o; S.limits.riskPct = p; S.limits.blocked = val("r-b"); save(); redraw(); toast("Limites enregistrées"); };
A["r-run"] = () => { runRisk(); redraw(); };
A["k-run"] = () => { const k = { s: tick(val("k-y")), cap: pnum(val("k-c")), unit: pnum(val("k-u")) || 1, entry: pnum(val("k-e")), stop: pnum(val("k-s")), tp: pnum(val("k-t")) };
  if (!(k.cap > 0) || !(k.entry > 0) || !(k.stop > 0) || k.entry === k.stop) return toast("Capital, entrée et stop valides requis (stop différent de l'entrée)"); if (!isFinite(k.tp)) k.tp = null; S.calc = k; save(); redraw(); };
A["calc-order"] = () => { const k = S.calc, L = S.limits, d = Math.abs(k.entry - k.stop), q = (k.cap * L.riskPct / 100) / (d * (k.unit || 1)), usdv = q * k.entry * (k.unit || 1), s = k.s; if (!s) return toast("Saisis le symbole puis recalcule"); setOrders("calc", [mkOrder(s, "BUY", usdv, "calc", k.entry)]); toast("Ordre proposé : " + usd(usdv)); redraw(); };

/* --- 8 Broker --- */
const journal = (txt, status) => { S.paper.journal.unshift({ t: Date.now(), txt, status }); S.paper.journal = S.paper.journal.slice(0, 200); };
A["bk-pick"] = el => { TS.pick = el.dataset.id; redraw(); };
A["bk-ok"] = el => {
  const o = S.orders.find(x => x.id === el.dataset.id); if (!o || o.status !== "pass") return;
  if (val("bk-y").trim().toUpperCase() !== "OUI") return toast("Tape OUI pour confirmer cet ordre exact");
  const p = o.px ?? priceOf(o.s) ?? pnum(val("bk-p")); if (!(p > 0)) return toast("Saisis le prix du titre");
  const P = S.paper, qty = o.qty && o.px ? o.qty : o.usd / p;
  if (o.side === "BUY") { if (P.cash < o.usd) return toast("Liquidités simulées insuffisantes : " + usd(P.cash)); P.cash -= o.usd; P.pos.push({ id: uid(), s: o.s, qty: o.usd / p, entry: p, t: Date.now() }); journal(`Achat ${o.s} ${usd(o.usd)} à ${px(p)}`, "simulé"); }
  else { const pos = P.pos.find(x => x.s === o.s); if (pos) { const q = Math.min(qty, pos.qty); P.cash += q * p; pos.qty -= q; P.pos = P.pos.filter(x => x.qty > 1e-9); journal(`Vente ${o.s} ${nf(q, 4)} à ${px(p)}`, "simulé"); } else journal(`Vente ${o.s} ${usd(o.usd)} (hors compte de simulation, sans effet sur tes positions réelles)`, "simulé"); }
  o.status = "approved"; TS.q[o.s] = TS.q[o.s] || { p, prev: p, spark: [p, p], demo: !S.real }; save(); redraw(); toast("Ordre simulé exécuté");
};
A["bk-no"] = el => { const o = S.orders.find(x => x.id === el.dataset.id); if (!o) return; o.status = "refused"; journal(`${o.side === "BUY" ? "Achat" : "Vente"} ${o.s} ${usd(o.usd)}`, "refusé"); save(); redraw(); };
A["bk-close"] = el => { const p = S.paper.pos.find(x => x.id === el.dataset.id); if (!p) return; const c = lastPx(p.s) ?? p.entry; setOrders("broker", [{ ...mkOrder(p.s, "SELL", p.qty * c, "broker", c), qty: p.qty }]); go("tools", "risk"); toast("Ordre de vente proposé : passe-le au contrôle de risque"); };
A["bk-reset"] = el => arm(el, "bk", () => { S.paper = { start: S.paper.start, cash: S.paper.start, pos: [], journal: [] }; S.orders = S.orders.filter(o => !["approved", "refused"].includes(o.status)); save(); redraw(); });

/* --- 9 Fiscalité --- */
A["tx-demo"] = () => { const y = new Date(); const d = n => new Date(y - n * 864e5).toISOString().slice(0, 10); S.lots.push({ id: uid(), s: "AAPL", date: d(200), qty: 10, cost: 380, fees: 1 }, { id: uid(), s: "AAPL", date: d(40), qty: 5, cost: 330, fees: 1 }, { id: uid(), s: "NVDA", date: d(120), qty: 4, cost: 250, fees: 1 }); save(); render(); toast("Exemple chargé (fictif)"); };
A["tx-add"] = () => { const l = { id: uid(), s: tick(val("tx-s")), date: val("tx-d"), qty: pnum(val("tx-q")), cost: pnum(val("tx-c")), fees: pnum(val("tx-f")) || 0 }; if (!l.s || !l.date || !(l.qty > 0) || !(l.cost >= 0)) return toast("Titre, date, quantité et coût valides requis"); S.lots.push(l); save(); redraw(); };
A["tx-del"] = el => { S.lots = S.lots.filter(l => l.id !== el.dataset.id); save(); redraw(); };
A["tx-min"] = () => { const v = pnum(val("tx-min")); if (v >= 0) S.taxMin = v; save(); redraw(); };
A["sl-run"] = el => {
  const s = tick(val("sl-s")), q = pnum(val("sl-q")), p = pnum(val("sl-p")), f = pnum(val("sl-f")) || 0; if (!s || !(q > 0) || !(p > 0)) return toast("Titre, quantité et prix valides requis");
  const apply = el.dataset.apply === "1", r = fifo(s, q, p, f, apply);
  if (r.err) S.slOut = r.err; else { S.slOut = `FIFO : produit net ${usd(r.proceeds)} · coût de revient ${usd(r.cost)} · ${r.gain >= 0 ? "gain" : "perte"} ${usd(r.gain)} · lots : ${r.used.join(", ")}${apply ? " · vente enregistrée" : " · simulation, rien enregistré"}`; if (apply) { S.sales = S.sales || []; S.sales.push({ date: today(), s, qty: q, gain: r.gain }); } }
  save(); redraw();
};

/* --- 10 Alertes --- */
function notify(msg) { toast(msg); try { if ("Notification" in window && Notification.permission === "granted") new Notification("Trader Skill Pro", { body: msg }); } catch (e) { } }
async function checkAlerts(manual) {
  const act = S.alerts.filter(a => a.active); if (!act.length) { if (manual) toast("Aucune alerte active"); return; }
  let hit = 0, err = null;
  for (let i = 0; i < act.length; i++) { const a = act[i];
    try { const p = await getPrice(a.s); if (a.cond === "above" ? p >= a.price : p <= a.price) { a.active = false; hit++; notify(`${a.s} ${a.cond === "above" ? "a atteint" : "est passé sous"} ${px(a.price)} (prix ${px(p)})`); } } catch (e) { err = e.message; }
    if (S.real && !isCrypto(a.s) && i < act.length - 1) await sleep(7700); }
  save(); if (TS.route === "tools" && TS.sub === "alerts") redraw(); if (manual) toast(err ? "Erreur : " + err : hit ? hit + " alerte(s) déclenchée(s)" : "Aucune alerte déclenchée");
}
A["al-add"] = () => { const a = { id: uid(), s: tick(val("al-s")), cond: val("al-c"), price: pnum(val("al-p")), active: true }; if (!a.s || !(a.price > 0)) return toast("Symbole et prix valides requis"); S.alerts.push(a); save(); redraw(); };
A["al-del"] = el => { S.alerts = S.alerts.filter(a => a.id !== el.dataset.id); save(); redraw(); };
A["al-check"] = () => checkAlerts(true);
A["al-notif"] = async () => { if (!("Notification" in window)) return toast("Notifications non prises en charge ici"); const p = await Notification.requestPermission(); toast("Notifications : " + p); };
A["al-bell"] = el => { S.bell = el.checked; save(); };

/* --- 11 Rééquilibrage --- */
A["rb-save"] = () => { const b = pnum(val("rb-b")); if (!(b >= 0 && b < 100)) return toast("Seuil entre 0 et 99"); S.rebal.band = b; save(); redraw(); };
A["rb-send"] = () => { const L = drift().filter(r => r.out).map(r => { const p = r.p ?? priceOf(r.s), amt = Math.abs(r.usdT), side = r.usdT > 0 ? "BUY" : "SELL"; return mkOrder(r.s, side, amt, "rebalance", p); }); setOrders("rebalance", L); go("tools", "risk"); toast(L.length + " ordre(s) envoyé(s) au contrôle de risque"); };
A["nw-s"] = el => { S.news.scope = el.dataset.k; save(); redraw(); };
A["nw-h"] = el => { S.news.hours = +el.value; save(); redraw(); };

/* --- Opportunités --- */
A["op-cat"] = el => { S.opCat = el.dataset.k; save(); redraw(); };
A["op-new"] = () => { TS.opEdit = "new"; render(); window.scrollTo(0, 0); };
A["op-edit"] = el => { TS.opY = window.scrollY; TS.opEdit = el.dataset.id; render(); window.scrollTo(0, 0); };
A["op-cancel"] = () => { const y = TS.opEdit === "new" ? 0 : TS.opY || 0; TS.opEdit = null; render(); window.scrollTo(0, y); };
A["op-save"] = () => {
  const t = id => val(id).trim(), f = { cat: val("op-k"), n: t("op-n"), why: t("op-w"), risk: t("op-r"), lvl: val("op-l"), date: val("op-d"), src: opSrc(val("op-s")) };
  if (!f.n || !f.why || !f.risk) return toast("Nom, pourquoi l'étudier et risques requis");
  if (!f.lvl || !f.date) return toast("Niveau de risque et date requis");
  if (t("op-s") && !f.src) return toast("Source : adresse web complète requise (https://…), ou laisse vide");
  const old = S.opps, cat = S.opCat, i = old.findIndex(x => x.id === TS.opEdit);
  S.opps = i >= 0 ? old.map((x, j) => j === i ? { id: x.id, ...f } : x) : [{ id: uid(), ...f }, ...old]; S.opCat = f.cat;
  if (!save()) { S.opps = old; S.opCat = cat; return toast("Enregistrement impossible sur cet appareil (mémoire pleine ou bloquée)"); }
  A["op-cancel"](); toast("Fiche enregistrée sur ce téléphone");
};
A["op-del"] = el => arm(el, "op-" + el.dataset.id, () => { S.opps = S.opps.filter(x => x.id !== el.dataset.id); save(); redraw(); toast("Fiche retirée"); });

/* --- Événements --- */
document.addEventListener("click", e => {
  const t = e.target.closest("[data-go],[data-act]"); if (!t || t.tagName === "SELECT" || t.type === "checkbox") return;
  if (t.dataset.go) { go(t.dataset.go, t.dataset.sub); return; }
  const f = A[t.dataset.act]; if (f) f(t);
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.id === "an-s") { S.an.s = t.value; save(); render(); }
  else if (t.id === "an-c") { const s = tick(t.value); if (s) { S.an.s = s; save(); render(); } }
  else if (t.id === "nw-h") A["nw-h"](t);
  else if (t.id === "al-bell") A["al-bell"](t);
  else if (t.id === "pl-q") { S.pelF = t.value; redraw(); }
  else if (t.id === "cpa-g") { S.cpAuto = +t.value; save(); redraw(); }
  else if (t.id === "an-a") { S.anAuto = t.value; save(); redraw(); }
  else if (t.id === "cp-f") { S.copy.filer = t.value; save(); const a = $("#cp-a"); if (a) a.href = cpHref(t.value); }
  else if (t.id === "impf" && t.files[0]) t.files[0].text().then(importText);
});

/* --- Démarrage --- */
setInterval(() => {
  const o = NYSE.clock().open; if (S.bell && TS.wasOpen === false && o) notify("Ouverture du NYSE (9:30 à New York)"); TS.wasOpen = o;
  if (!document.hidden && !TS.polling) { TS.polling = true; checkAlerts(false).finally(() => { TS.polling = false; }); }
}, 60000);
TS.wasOpen = NYSE.clock().open;
window.addEventListener("resize", () => { clearTimeout(TS.rz); TS.rz = setTimeout(() => { if (TS.route === "analysis") postAnalysis(); }, 200); });
render();
loadAuto().then(() => { if (TS.route === "tools") redraw(); });
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(() => { });
