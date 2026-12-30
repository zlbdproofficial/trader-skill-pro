"use strict";
/* Trader Skill Pro v3 — les 11 compétences. Circuit : propositions -> contrôle de risque -> ticket -> simulation. */
TS.tools = {};
function pnum(t) {
  t = String(t ?? "").trim().replace(/[\s $€%]/g, ""); if (!t) return NaN;
  if (t.includes(",") && t.includes(".")) t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (t.includes(",")) t = (t.match(/,/g).length === 1 && /,\d{1,2}$/.test(t)) ? t.replace(",", ".") : t.replace(/,/g, "");
  const n = parseFloat(t); return isFinite(n) ? n : NaN;
}
const val = id => { const e = document.getElementById(id); return e ? e.value : ""; };
const tick = s => String(s || "").trim().toUpperCase();
const priceOf = s => lastPx(s) ?? (S.holdings.find(h => h.s === s)?.cost) ?? null;
function setOrders(src, list) { S.orders = S.orders.filter(o => !(o.src === src && ["proposed", "pass", "block"].includes(o.status))).concat(list); save(); }
const mkOrder = (s, side, amount, src, price) => ({ id: uid(), s, side, usd: amount, px: price ?? priceOf(s), qty: (price ?? priceOf(s)) ? amount / (price ?? priceOf(s)) : null, src, status: "proposed", reasons: [], t: Date.now() });
function table(head, rows, empty) { return `<div class="tw"><table><thead><tr>${head.map((h, i) => `<th class="${i ? "r" : ""}">${h}</th>`).join("")}</tr></thead><tbody>${rows.join("") || `<tr><td colspan="${head.length}" class="empty">${empty}</td></tr>`}</tbody></table></div>`; }
function parseHold(text) {
  const m = new Map();
  String(text || "").split(/\r?\n/).forEach(line => { const r = line.trim().match(/^([A-Za-z][A-Za-z.\-]{0,9})[\s,;:\t]+(-?[\d\s.,$€]+%?)\s*$/); if (!r) return; const v = pnum(r[2]); if (isFinite(v) && v > 0) m.set(r[1].toUpperCase(), (m.get(r[1].toUpperCase()) || 0) + v); });
  const tot = [...m.values()].reduce((s, v) => s + v, 0); return [...m].map(([s, v]) => ({ s, v, w: tot ? v / tot * 100 : 0 })).sort((a, b) => b.v - a.v);
}

/* 1 · Copycat */
const musd = v => (v == null || !isFinite(v)) ? "—" : nf(v / 1e6, v >= 1e8 ? 0 : 1) + " M$";
const cpPick = d => d.gerants[Math.min(S.cpAuto || 0, d.gerants.length - 1)];
function copycatAuto() {
  const s = autoState("copycat"); let h = `<div class="card"><h3>Données automatiques (13F)</h3>${autoBanner("copycat")}`;
  if (!s.ok) return h + "</div>";
  const G = s.d.gerants, g = cpPick(s.d), late = Math.round((new Date(g.depose_le) - new Date(g.periode)) / 864e5), known = g.lignes.filter(x => x.ticker).length;
  return h + `<div class="f"><div class="full"><label for="cpa-g">Gérant</label><select id="cpa-g">${G.map((x, j) => `<option value="${j}" ${x === g ? "selected" : ""}>${esc(x.nom)}</option>`).join("")}</select></div></div>
    <div class="tiny" style="margin-top:8px"><b>${esc(g.nom_sec)}</b> · CIK ${g.cik} · trimestre clos le ${esc(g.periode)} · déposé le ${esc(g.depose_le)} (${late} jours après ; délai légal : 45 jours) · ${g.nb_lignes} lignes · total ${musd(g.valeur_totale)} · <a href="${esc(g.lien)}" target="_blank" rel="noopener">dépôt SEC</a></div>
    ${(Date.now() - Date.parse(g.periode)) / 864e5 > 200 ? `<div class="notice">Portefeuille ancien : trimestre clos le ${esc(g.periode)}. Aucun 13F-HR plus récent trouvé sous ce numéro CIK.</div>` : ""}
    ${g.milliers_convertis ? '<div class="tiny">Ce gérant a déclaré ses montants en milliers de dollars : ils sont convertis ici en dollars (× 1 000).</div>' : ""}
    <div class="tiny">${esc(s.d.note)}</div>
    <div style="margin-top:8px">${table(["Titre", "Symbole", "Valeur", "Actions", "% portef."], g.lignes.slice(0, 25).map(x => `<tr><td><b>${esc(x.name)}</b><div class="tiny">${esc(x.title)}${x.put_call ? " · " + esc(x.put_call) : ""}</div></td><td class="r">${x.ticker ? esc(x.ticker) : '<span class="mut">?</span>'}</td><td class="r">${musd(x.value)}</td><td class="r">${nf(x.shares, 0)}</td><td class="r">${nf(x.pct, 2)} %</td></tr>`), "Aucune ligne.")}</div>
    <div class="tiny">25 premières lignes sur ${g.nb_lignes} (le fichier garde les ${g.lignes.length} plus grosses). « ? » = symbole pas trouvé avec certitude dans la liste officielle SEC.</div>
    ${known ? `<button class="btn pri full" data-act="cpa-use">Copier les ${known} lignes avec symbole dans le calculateur ↓</button>` : ""}</div>`;
}
TS.tools.copycat = {
  title: "Copycat", sub: "Reproduire un portefeuille 13F", short: "Copycat", icon: "copy", desc: "Reproduire les portefeuilles", data: true,
  render() {
    const c = S.copy, cur = parseHold(c.cur), prev = parseHold(c.prev), n = Math.max(1, Math.min(50, S.copyN || 10)), top = cur.slice(0, n), tt = top.reduce((s, x) => s + x.w, 0);
    const pm = new Map(prev.map(x => [x.s, x.w])), cm = new Map(cur.map(x => [x.s, x.w]));
    const ch = [...cm].map(([s, w]) => { const p = pm.get(s); return !prev.length ? null : p == null ? [s, "Nouveau", w] : Math.abs(w - p) < 0.2 ? null : [s, w > p ? "Augmenté" : "Réduit", w - p]; }).filter(Boolean).concat([...pm].filter(([s]) => !cm.has(s)).map(([s, w]) => [s, "Vendu", -w]));
    return copycatAuto() + `<div class="card"><h3>Saisie manuelle</h3><div class="f"><div class="full"><label for="cp-f">Investisseur ou gestionnaire (nom ou CIK)</label><input id="cp-f" value="${esc(c.filer)}" placeholder="ex. Berkshire Hathaway · CIK 1067983"></div></div>
    <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><a class="btn sm" id="cp-a" style="text-decoration:none" target="_blank" rel="noopener" href="${esc(cpHref(c.filer || "13F"))}">Ouvrir SEC EDGAR (13F-HR)</a></div>
    <div class="tiny" style="margin-top:8px">Sur EDGAR, ouvre le dernier dépôt 13F-HR, puis recopie « ticker valeur » ligne par ligne. Le 13F est publié avec retard et ne contient que les positions longues cotées aux États-Unis : pas de ventes à découvert ni de liquidités.</div></div>
    <div class="card f"><div class="full"><label for="cp-c">Trimestre actuel (une ligne par titre : TICKER valeur ou poids)</label><textarea id="cp-c" placeholder="AAPL 91 000 000&#10;BAC 31 000 000">${esc(c.cur)}</textarea></div><div class="full"><label for="cp-p">Trimestre précédent (facultatif, pour voir les changements)</label><textarea id="cp-p">${esc(c.prev)}</textarea></div><div><label for="cp-n">Nombre de titres à copier</label><input id="cp-n" inputmode="numeric" value="${n}"></div><div style="display:flex;align-items:end"><button class="btn pri full" style="margin:0" data-act="cp-run">Calculer</button></div></div>
    <div class="card"><h3>Poids à copier (top ${top.length}, renormalisés à 100 %)</h3>${table(["Titre", "Poids copié", "Poids 13F"], top.map(x => `<tr><td><b>${esc(x.s)}</b></td><td class="r">${nf(tt ? x.w / tt * 100 : 0, 1)} %</td><td class="r mut">${nf(x.w, 1)} %</td></tr>`), "Colle les lignes du trimestre actuel puis touche Calculer.")}
    ${top.length ? `<button class="btn pri full" data-act="cp-targets">Utiliser comme cibles › Budget</button>` : ""}</div>
    ${prev.length ? `<div class="card"><h3>Changements depuis le trimestre précédent</h3>${table(["Titre", "Mouvement", "Écart"], ch.map(x => `<tr><td><b>${esc(x[0])}</b></td><td class="r ${x[1] === "Réduit" || x[1] === "Vendu" ? "dn" : "up"}">${x[1]}</td><td class="r">${pct(x[2], 1)}</td></tr>`), "Aucun changement notable.")}</div>` : ""}`;
  }
};

/* 2 · News */
const NWS = { all: "Tout", mine: "Mes titres", eco: "Économie" };
const mySyms = () => [...new Set([...S.holdings.map(h => h.s), ...S.watch.map(w => w.s)])].filter(s => !isCrypto(s) && !s.includes("/"));
const nwLink = u => /^https:\/\//.test(u || "") ? u : "#";
function newsAuto() {
  const s = autoState("news"); let h = `<div class="card"><h3>Actualités officielles</h3>${autoBanner("news")}`;
  if (!s.ok) return h + "</div>";
  const src = new Map(s.d.sources.map(x => [x.id, x])), mine = mySyms(), sc = NWS[S.news.scope] ? S.news.scope : "all", hrs = S.news.hours, min = Date.now() - hrs * 36e5;
  const inScope = s.d.articles.filter(a => src.has(a.source) && (sc === "all" || (sc === "mine" ? mine.includes(a.ticker) : src.get(a.source).type === "eco")));
  const L = inScope.filter(a => Date.parse(a.date) >= min), show = L.length ? L.slice(0, 40) : inScope.slice(0, 5);
  const row = a => { const o = src.get(a.source); return `<a class="mk nw" href="${esc(nwLink(a.lien))}" target="_blank" rel="noopener noreferrer"><div class="nm"><b>${esc(a.titre)}</b><span>${esc(o.nom)} · ${frDate(a.date)}</span></div><span class="pill">${a.ticker ? esc(a.ticker) : "Éco"}</span></a>`; };
  const st = x => `<div class="nws"><b>${esc(x.nom)}</b> : ${x.updated ? `lu le ${frDate(x.updated)}, ${x.nb} titre(s)` : "aucune lecture réussie"}${x.erreur ? `<br><span class="dn">${esc(x.erreur)}</span>` : ""}</div>`;
  return h + `<div class="chips">${Object.entries(NWS).map(([k, l]) => `<button class="chip ${k === sc ? "on" : ""}" data-act="nw-s" data-k="${k}" aria-pressed="${k === sc}">${l}</button>`).join("")}</div>
    ${!L.length && show.length ? '<div class="tiny">Rien dans la période choisie. Voici les derniers titres, plus anciens :</div>' : ""}
    ${show.map(row).join("") || '<div class="empty">Aucun titre officiel pour ce choix.</div>'}
    ${L.length > show.length ? `<div class="tiny">${show.length} titres affichés sur ${L.length}.</div>` : ""}
    <div class="tiny" style="margin-top:8px">${esc(s.d.note)} Lecture une fois par jour : ce n'est pas du temps réel.</div>
    <details class="tiny" style="margin-top:8px"><summary>État des ${s.d.sources.length} sources</summary>${s.d.sources.map(st).join("")}</details></div>`;
}
TS.tools.news = {
  title: "Actualités", sub: "Sources officielles et dépôts 8-K", short: "Actualités", icon: "news", desc: "Suivre l'actualité", data: true,
  render() {
    const list = mySyms(), hrs = S.news.hours;
    return `<div class="card"><div class="f"><div class="full"><label for="nw-h">Période</label><select id="nw-h" data-act="nw-h"><option value="6" ${hrs == 6 ? "selected" : ""}>6 heures</option><option value="24" ${hrs == 24 ? "selected" : ""}>24 heures</option><option value="72" ${hrs == 72 ? "selected" : ""}>3 jours</option><option value="168" ${hrs == 168 ? "selected" : ""}>7 jours</option><option value="720" ${hrs == 720 ? "selected" : ""}>30 jours</option></select></div></div></div>
    ${newsAuto()}
    <div class="card"><h3>Recherche manuelle</h3><div class="tiny">Chaque ligne ouvre la recherche d'actualités et la liste des dépôts 8-K de la SEC. Aucun chemin vers un ordre.</div>${list.map(s => `<div class="mk"><div class="av">${esc(avTxt(s))}</div><div class="nm"><b>${esc(s)}</b></div><a class="btn sm" target="_blank" rel="noopener" href="https://news.google.com/search?q=${encodeURIComponent(s + " when:" + hrs + "h")}">Actualités</a><a class="btn sm" target="_blank" rel="noopener" href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${encodeURIComponent(s)}&type=8-K&owner=include&count=10">8-K</a></div>`).join("") || '<div class="empty">Ajoute des actions à ton portefeuille ou à ta liste de suivi.</div>'}</div>`;
  }
};

/* 3 · Budget */
TS.tools.budget = {
  title: "Budget", sub: "Dimensionner selon ton budget", short: "Budget", icon: "calc", desc: "Calculer les montants",
  render() {
    const L = S.limits, src = S.targets.length ? S.targets : S.holdings.filter(h => h.target).map(h => ({ s: h.s, w: h.target })), tw = src.reduce((s, x) => s + x.w, 0) || 1;
    const inv = L.budget * (1 - L.buffer / 100), capUsd = L.budget * L.cap / 100;
    const rows = src.map(x => { const want = inv * x.w / tw, amt = Math.min(want, capUsd), p = priceOf(x.s); return { s: x.s, w: x.w / tw * 100, want, amt, capped: want > capUsd, p, q: p ? amt / p : null }; });
    const used = rows.reduce((s, r) => s + r.amt, 0);
    return `<div class="card f"><div><label for="b-b">Budget ($)</label><input id="b-b" inputmode="decimal" value="${L.budget}"></div><div><label for="b-f">Réserve de liquidités (%)</label><input id="b-f" inputmode="decimal" value="${L.buffer}"></div><div><label for="b-c">Plafond par titre (% du budget)</label><input id="b-c" inputmode="decimal" value="${L.cap}"></div><div style="display:flex;align-items:end"><button class="btn pri full" style="margin:0" data-act="b-save">Recalculer</button></div></div>
    <div class="card"><h3>Propositions d'ordres</h3><div class="kpis"><div class="kpi"><span>Investissable</span><b>${usd(inv)}</b></div><div class="kpi"><span>Proposé</span><b>${usd(used)}</b></div><div class="kpi"><span>Reste en liquidités</span><b>${usd(L.budget - used)}</b></div></div>
    <div style="margin-top:10px">${table(["Titre", "Poids", "Montant", "Quantité"], rows.map(r => `<tr><td><b>${esc(r.s)}</b>${r.capped ? ' <span class="pill warn">plafonné</span>' : ""}</td><td class="r">${nf(r.w, 1)} %</td><td class="r">${usd(r.amt)}</td><td class="r">${r.q ? nf(r.q, 4) : "prix ?"}</td></tr>`), "Aucune cible. Utilise Copycat, Screener, ou donne des poids cibles dans Portefeuille.")}</div>
    ${rows.length ? `<button class="btn pri full" data-act="b-send">Envoyer au contrôle de risque ›</button>` : ""}<div class="tiny" style="margin-top:8px">Ce sont des propositions, pas des ordres.</div></div>`;
  }
};

/* 4 · Pelosi */
const RANGES = ["1 001 – 15 000 $", "15 001 – 50 000 $", "50 001 – 100 000 $", "100 001 – 250 000 $", "250 001 – 500 000 $", "500 001 – 1 000 000 $", "Plus de 1 000 000 $"];
function pelosiAuto(f) {
  const s = autoState("pelosi"); let h = `<div class="card"><h3>Données automatiques (Chambre)</h3>${autoBanner("pelosi")}`;
  if (!s.ok) return h + "</div>";
  const d = s.d, st = d.stats, q = f.trim().toLowerCase();
  const tx = d.transactions.filter(t => !q || t.elu.toLowerCase().includes(q) || t.titre.toLowerCase() === q).sort((a, b) => b.depose_le.localeCompare(a.depose_le));
  const rows = tx.slice(0, 80).map(t => { const delay = Math.round((new Date(t.depose_le) - new Date(t.date_transaction)) / 864e5);
    return `<tr><td>${esc(t.elu)}</td><td><b>${esc(t.titre)}</b><div class="tiny">${esc(t.actif)}${t.proprietaire ? " · " + esc(t.proprietaire) : ""}</div></td><td>${esc(t.sens)}</td><td>${esc(t.tranche)}</td><td>${esc(t.date_transaction)}</td><td>${esc(t.depose_le)}</td><td class="r ${delay > 45 ? "dn" : ""}">${delay} j</td><td><a href="${esc(t.pdf)}" target="_blank" rel="noopener">PDF</a></td></tr>`; });
  const todo = d.declarations.filter(x => !(x.transactions_trouvees > 0 && x.transactions_lues === x.transactions_trouvees)).filter(x => !q || x.elu.toLowerCase().includes(q));
  return h + `<div class="tiny">Depuis le ${esc(d.depuis)} : ${st.declarations} déclarations, ${st.lignes_publiees} transactions lues sur ${st.lignes_trouvees} lignes trouvées, ${st.pdf_scannes} PDF scannés. ${esc(d.note)}</div>
    <div style="margin-top:8px">${table(["Membre", "Titre", "Sens", "Tranche", "Transaction", "Déclaré", "Délai", ""], rows, "Aucune transaction lue pour ce filtre.")}</div>${tx.length > 80 ? `<div class="tiny">80 premières sur ${tx.length} : filtre par membre ou symbole.</div>` : ""}
    <details style="margin-top:8px"><summary class="tiny">Déclarations à ouvrir soi-même (${todo.length}) : lignes non lues ou PDF scannés</summary>${todo.slice(0, 80).map(x => `<div class="tiny">${esc(x.depose_le)} · ${esc(x.elu)} · ${esc(x.lecture)} · <a href="${esc(x.pdf)}" target="_blank" rel="noopener">PDF</a></div>`).join("")}</details></div>`;
}
TS.tools.pelosi = {
  title: "Déclarations du Congrès", sub: "Transactions déclarées (PTR)", short: "Pelosi", icon: "gov", desc: "Suivre le Congrès", data: true,
  render() {
    const f = S.pelF ?? "", rows = S.pelosi.filter(p => !f || p.m.toLowerCase().includes(f.toLowerCase())).sort((a, b) => b.filed.localeCompare(a.filed)).map(p => {
      const delay = Math.round((new Date(p.filed) - new Date(p.traded)) / 864e5), isNew = (Date.now() - new Date(p.filed)) / 864e5 <= 7;
      return `<tr><td>${esc(p.m)}${isNew ? ' <span class="pill good">nouveau</span>' : ""}</td><td><b>${esc(p.s)}</b></td><td>${p.type}</td><td>${esc(p.amt)}</td><td>${p.traded}</td><td>${p.filed}</td><td class="r ${delay > 45 ? "dn" : ""}">${delay} j ${delay > 45 ? "(> 45 j)" : ""}</td><td><button class="btn sm red" data-act="pel-del" data-id="${p.id}" aria-label="Supprimer">×</button></td></tr>`; });
    return `<div class="card"><a class="btn pri full" style="display:block;text-align:center;text-decoration:none;margin:0" target="_blank" rel="noopener" href="https://disclosures-clerk.house.gov/FinancialDisclosure">Ouvrir les déclarations officielles (Chambre)</a>
    <div class="tiny" style="margin-top:8px">Chaque jour, les déclarations électroniques des 45 derniers jours sont lues automatiquement (ci-dessous). Les PDF scannés et les lignes incertaines ne sont pas lus : ouvre le dépôt officiel et saisis-les ici. L'application calcule le délai de déclaration (la loi STOCK Act prévoit 45 jours) et signale les dépôts récents. Les montants restent des tranches déclarées. Une déclaration n'est pas un signal d'achat.</div></div>
    <div class="card"><div class="f"><div class="full"><label for="pl-q">Filtrer par membre (ou symbole exact)</label><input id="pl-q" value="${esc(f)}" placeholder="Nom ou NVDA"></div></div></div>
    ${pelosiAuto(f)}
    <div class="card f"><h3 class="full">Ajouter une transaction (saisie manuelle)</h3><div><label for="pl-m">Membre</label><input id="pl-m" placeholder="Nom"></div><div><label for="pl-s">Titre</label><input id="pl-s" placeholder="NVDA" autocapitalize="characters"></div><div><label for="pl-t">Sens</label><select id="pl-t"><option>Achat</option><option>Vente</option></select></div><div><label for="pl-a">Tranche</label><select id="pl-a">${RANGES.map(r => `<option>${r}</option>`).join("")}</select></div><div><label for="pl-d">Date de la transaction</label><input id="pl-d" type="date"></div><div><label for="pl-f">Date de déclaration</label><input id="pl-f" type="date" value="${today()}"></div><button class="btn pri full" data-act="pel-add">Ajouter</button></div>
    <div class="card"><h3>Mes saisies</h3>${table(["Membre", "Titre", "Sens", "Tranche", "Transaction", "Déclaré", "Délai", ""], rows, "Aucune transaction saisie.")}</div>`;
  }
};

/* 5 · Analyste */
const anPick = d => d.societes.find(x => x.ticker === S.anAuto) || d.societes[0];
function analystAuto() {
  const s = autoState("analyst"); let h = `<div class="card"><h3>Données automatiques (SEC)</h3>${autoBanner("analyst")}`;
  if (!s.ok) return h + "</div>";
  const C = s.d.societes, c = anPick(s.d), M = v => v == null ? "—" : nf(v / 1e6, 0), E = v => v == null ? "—" : nf(v, 2), cm = b => b ? "<sup>c</sup>" : "";
  return h + `<div class="f"><div class="full"><label for="an-a">Société</label><select id="an-a">${C.map(x => `<option value="${esc(x.ticker)}" ${x === c ? "selected" : ""}>${esc(x.ticker)} · ${esc(x.nom)}</option>`).join("")}</select></div></div>
    <div class="tiny" style="margin-top:8px"><b>${esc(c.nom)}</b> · CIK ${c.cik} · <a href="${esc(c.lien)}" target="_blank" rel="noopener">dépôts SEC</a></div>
    <div style="margin-top:8px">${table(["Trimestre clos", "CA (M$)", "Résultat net (M$)", "BPA dilué ($)"], c.trimestres.map(q => `<tr><td>${esc(q.fin)}<div class="tiny">${esc(q.form)} du ${esc(q.depose_le)}</div></td><td class="r">${M(q.ca)}${cm(q.ca_calcule)}</td><td class="r">${M(q.resultat_net)}${cm(q.rn_calcule)}</td><td class="r">${E(q.bpa_dilue)}</td></tr>`), "Aucun trimestre déposé.")}</div>
    <div class="tiny">c = calculé : exercice annuel − 9 mois (les deux chiffres sont déposés). BPA du 4e trimestre vide quand la société ne le dépose pas (le BPA ne s'additionne pas).</div>
    <div style="margin-top:8px">${table(["Exercice clos", "CA (M$)", "Résultat net (M$)", "BPA dilué ($)"], c.exercices.map(y => `<tr><td>${esc(y.fin)}</td><td class="r">${M(y.ca)}</td><td class="r">${M(y.resultat_net)}</td><td class="r">${E(y.bpa_dilue)}</td></tr>`), "Aucun exercice déposé.")}</div>
    <div class="tiny">Prévisions d'analystes : non disponibles gratuitement, champ vide. Saisis-les à la main si tu les as.</div>
    ${c.exercices.length ? `<button class="btn pri full" data-act="mta-fill">Pré-remplir le formulaire avec les 2 derniers exercices ↓</button>` : ""}</div>`;
}
TS.tools.analyst = {
  title: "Analyste résultats", sub: "Chiffres publiés d'une société", short: "Analyste", icon: "analyst", desc: "Analyser les résultats", data: true,
  render() {
    const rows = S.metrics.map(m => { const mg = m.ni / m.rev * 100, g = (m.rev / m.rev0 - 1) * 100, eg = m.eps0 ? (m.eps / m.eps0 - 1) * 100 : null, p = m.price || lastPx(m.s), pe = p && m.eps > 0 ? p / m.eps : null;
      return `<tr><td><b>${esc(m.s)}</b></td><td class="r">${nf(m.rev, 0)}</td><td class="r ${cls(g)}">${pct(g, 1)}</td><td class="r">${nf(mg, 1)} %</td><td class="r">${nf(m.eps, 2)}</td><td class="r ${cls(eg)}">${eg == null ? "—" : pct(eg, 1)}</td><td class="r">${pe ? nf(pe, 1) : "—"}</td><td><button class="btn sm red" data-act="mt-del" data-s="${esc(m.s)}" aria-label="Supprimer ${esc(m.s)}">×</button></td></tr>`; });
    return analystAuto() + `<div class="card"><div class="tiny">Saisie manuelle : recopie ici les valeurs (ou pré-remplis-les ci-dessus), l'application calcule marges, croissance et P/E. Unités libres, mais les mêmes pour toutes les lignes (le pré-remplissage utilise les millions de $).</div><a class="btn sm" style="display:inline-block;margin-top:8px;text-decoration:none" target="_blank" rel="noopener" href="https://www.sec.gov/edgar/search/">Ouvrir SEC EDGAR</a></div>
    <div class="card f"><h3 class="full">Ajouter une société</h3><div><label for="mt-s">Titre</label><input id="mt-s" placeholder="AAPL" autocapitalize="characters"></div><div><label for="mt-p">Cours ($, facultatif)</label><input id="mt-p" inputmode="decimal"></div><div><label for="mt-r">Chiffre d'affaires</label><input id="mt-r" inputmode="decimal"></div><div><label for="mt-r0">CA an précédent</label><input id="mt-r0" inputmode="decimal"></div><div><label for="mt-n">Résultat net</label><input id="mt-n" inputmode="decimal"></div><div><label for="mt-e">BPA dilué</label><input id="mt-e" inputmode="decimal"></div><div class="full"><label for="mt-e0">BPA an précédent</label><input id="mt-e0" inputmode="decimal"></div><button class="btn pri full" data-act="mt-add">Enregistrer</button></div>
    <div class="card"><h3>Comparatif</h3>${table(["Titre", "CA", "Crois.", "Marge nette", "BPA", "Crois. BPA", "P/E", ""], rows, "Aucune société.")}</div>`;
  }
};

/* 6 · Screener */
function screen() {
  const R = S.rules; return S.metrics.map(m => { const mg = m.ni / m.rev * 100, g = (m.rev / m.rev0 - 1) * 100, p = m.price || lastPx(m.s), pe = p && m.eps > 0 ? p / m.eps : null, why = [];
    if (g < R.minGrowth) why.push("croissance < " + R.minGrowth + " %"); if (mg < R.minMargin) why.push("marge < " + R.minMargin + " %"); if (m.eps <= R.minEPS) why.push("BPA ≤ " + R.minEPS); if (pe != null && pe > R.maxPE) why.push("P/E > " + R.maxPE);
    return { s: m.s, g, mg, pe, ok: !why.length, why, score: g + mg }; }).sort((a, b) => b.ok - a.ok || b.score - a.score);
}
TS.tools.screener = {
  title: "Screener", sub: "Tes règles, ton classement", short: "Screener", icon: "search", desc: "Filtrer les actions",
  render() {
    const R = S.rules, res = screen(), win = res.filter(r => r.ok);
    return `<div class="card f"><h3 class="full">Tes règles</h3><div><label for="sc-g">Croissance CA min (%)</label><input id="sc-g" inputmode="decimal" value="${R.minGrowth}"></div><div><label for="sc-m">Marge nette min (%)</label><input id="sc-m" inputmode="decimal" value="${R.minMargin}"></div><div><label for="sc-p">P/E max</label><input id="sc-p" inputmode="decimal" value="${R.maxPE}"></div><div><label for="sc-e">BPA supérieur à</label><input id="sc-e" inputmode="decimal" value="${R.minEPS}"></div><button class="btn pri full" data-act="sc-save">Appliquer</button></div>
    <div class="card"><h3>Classement (${win.length} / ${res.length} passent)</h3>${table(["Titre", "Crois.", "Marge", "P/E", "Résultat"], res.map(r => `<tr><td><b>${esc(r.s)}</b></td><td class="r">${pct(r.g, 1)}</td><td class="r">${nf(r.mg, 1)} %</td><td class="r">${r.pe ? nf(r.pe, 1) : "—"}</td><td class="r">${r.ok ? '<span class="pill good">passe</span>' : `<span class="pill bad">${esc(r.why[0])}</span>`}</td></tr>`), "Ajoute des sociétés dans Analyste.")}
    ${win.length ? `<button class="btn pri full" data-act="sc-send">Les ${Math.min(5, win.length)} meilleurs comme cibles › Budget</button>` : ""}</div>`;
  }
};

/* 7 · Risque */
function runRisk() {
  const L = S.limits, blocked = L.blocked.split(",").map(tick).filter(Boolean); let spent = 0;
  S.orders.filter(o => ["proposed", "pass", "block"].includes(o.status)).forEach(o => {
    const r = [], held = S.holdings.find(h => h.s === o.s), heldUsd = held ? held.qty * (priceOf(o.s) ?? held.cost) : 0;
    if (blocked.includes(o.s)) r.push("titre dans la liste bloquée");
    if (!(o.usd > 0)) r.push("montant invalide");
    if (o.usd > L.budget * L.maxOrder / 100) r.push(`ordre > ${L.maxOrder} % du budget`);
    if (o.side === "BUY") { if (heldUsd + o.usd > L.budget * L.cap / 100) r.push(`position après exécution > ${L.cap} % du budget`); spent += o.usd; if (spent > L.budget * (1 - L.buffer / 100)) r.push(`réserve de liquidités de ${L.buffer} % non respectée`); }
    else { const have = o.src === "broker" ? S.paper.pos.filter(p => p.s === o.s).reduce((s, p) => s + p.qty, 0) : (held ? held.qty : 0); if (!have || (o.qty != null && o.qty > have + 1e-9)) r.push("quantité à vendre supérieure à la position"); }
    if (!o.px) r.push("prix inconnu : saisis-le dans le Broker");
    o.reasons = r; o.status = r.filter(x => !x.startsWith("prix inconnu")).length ? "block" : "pass";
  }); save();
}
TS.tools.risk = {
  title: "Gestionnaire de risque", sub: "Chaque ordre contre tes limites", short: "Risque", icon: "shield", desc: "Contrôler le risque",
  render() {
    const L = S.limits, k = S.calc || {}, os = S.orders.filter(o => ["proposed", "pass", "block"].includes(o.status));
    let calc = "";
    if (k.entry) { const cap = k.cap ?? L.budget, rm = cap * L.riskPct / 100, d = Math.abs(k.entry - k.stop), q = d > 0 ? rm / (d * (k.unit || 1)) : null, not = q ? q * k.entry * (k.unit || 1) : null;
      calc = `<div class="kpis" style="margin-top:10px"><div class="kpi"><span>Risque max</span><b>${usd(rm)}</b></div><div class="kpi"><span>Quantité</span><b>${q ? nf(q, 4) : "—"}</b></div><div class="kpi"><span>R / R</span><b>${k.tp && d ? nf(Math.abs(k.tp - k.entry) / d, 2) : "—"}</b></div></div><div class="tiny" style="margin-top:6px">Valeur de la position : ${usd(not)}${not && not > L.budget * L.cap / 100 ? ' <span class="dn">(dépasse le plafond par titre)</span>' : ""}. Pour forex et CFD, mets la valeur monétaire d'un point de prix de ton courtier.</div>${q && not ? `<button class="btn full" data-act="calc-order">Créer l'ordre d'achat correspondant</button>` : ""}`; }
    return `<div class="card f"><h3 class="full">Mes limites</h3><div><label for="r-o">Ordre max (% budget)</label><input id="r-o" inputmode="decimal" value="${L.maxOrder}"></div><div><label for="r-p">Risque par trade (%)</label><input id="r-p" inputmode="decimal" value="${L.riskPct}"></div><div class="full"><label for="r-b">Titres bloqués (virgules)</label><input id="r-b" value="${esc(L.blocked)}" placeholder="TSLA, XYZ"></div><button class="btn full" style="margin-top:0" data-act="r-save">Enregistrer les limites</button><div class="tiny full">Budget, réserve et plafond par titre se règlent dans Budget. Options, marge, vente à découvert et levier sont refusés : cette application ne les gère pas.</div></div>
    <div class="card"><h3>Ordres à contrôler</h3>${os.length ? os.map(o => `<div class="row sb" style="padding:9px 0;border-bottom:1px solid #16304a;align-items:flex-start"><div><b>${o.side === "BUY" ? "Achat" : "Vente"} ${esc(o.s)}</b> <span class="mut">${usd(o.usd)}</span><div class="tiny">${o.reasons.map(esc).join(" · ") || (o.status === "proposed" ? "pas encore contrôlé" : "aucune règle enfreinte")}</div></div><span class="pill ${o.status === "pass" ? "good" : o.status === "block" ? "bad" : ""}">${o.status === "pass" ? "PASS" : o.status === "block" ? "BLOCK" : "en attente"}</span></div>`).join("") : '<div class="empty">Aucun ordre. Les propositions viennent de Budget et Rééquilibrage.</div>'}
    ${os.length ? `<div class="row" style="gap:8px;margin-top:10px"><button class="btn pri" style="flex:1" data-act="r-run">Contrôler</button><button class="btn" style="flex:1" data-go="tools" data-sub="broker">Vers le Broker ›</button></div>` : ""}</div>
    <div class="card f"><h3 class="full">Taille de position</h3><div class="full"><label for="k-y">Symbole</label><input id="k-y" value="${esc(k.s ?? "")}" placeholder="AAPL" autocapitalize="characters"></div><div><label for="k-c">Capital ($)</label><input id="k-c" inputmode="decimal" value="${k.cap ?? L.budget}"></div><div><label for="k-u">Valeur d'un point de prix</label><input id="k-u" inputmode="decimal" value="${k.unit ?? 1}"></div><div><label for="k-e">Prix d'entrée</label><input id="k-e" inputmode="decimal" value="${k.entry ?? ""}"></div><div><label for="k-s">Stop</label><input id="k-s" inputmode="decimal" value="${k.stop ?? ""}"></div><div class="full"><label for="k-t">Objectif (facultatif)</label><input id="k-t" inputmode="decimal" value="${k.tp ?? ""}"></div><button class="btn pri full" data-act="k-run">Calculer</button><div class="full">${calc}</div></div>`;
  }
};

/* 8 · Broker (simulation) */
function paperEquity() { const P = S.paper; return P.cash + P.pos.reduce((s, p) => s + p.qty * (lastPx(p.s) ?? p.entry), 0); }
TS.tools.broker = {
  title: "Broker (simulation)", sub: "Ticket et confirmation", short: "Broker", icon: "hand", desc: "Préparer les ordres",
  render() {
    const P = S.paper, ok = S.orders.filter(o => o.status === "pass"), o = ok.find(x => x.id === TS.pick) || ok[0], eq = paperEquity();
    let tk = "";
    if (o) { const p = o.px ?? priceOf(o.s); tk = `<div class="tick">${o.side === "BUY" ? "ACHETER" : "VENDRE"} ${usd(o.usd)} de ${esc(o.s)}\nType : au marché · Durée : jour\nCompte : SIMULATION (aucun ordre réel)\nPrix estimé : ${p ? px(p) : "à saisir"}${p ? "\nQuantité estimée : " + nf(o.usd / p, 4) : ""}</div>
      ${p ? "" : `<div class="f"><div class="full"><label for="bk-p">Prix du titre ($)</label><input id="bk-p" inputmode="decimal"></div></div>`}
      <div class="f" style="margin-top:8px"><div class="full"><label for="bk-y">Pour exécuter cet ordre exact, tape OUI</label><input id="bk-y" autocapitalize="characters" autocomplete="off" placeholder="OUI"></div></div><div class="row" style="gap:8px;margin-top:10px"><button class="btn pri" style="flex:1" data-act="bk-ok" data-id="${o.id}">Confirmer la simulation</button><button class="btn red" style="flex:1" data-act="bk-no" data-id="${o.id}">Refuser</button></div>`; }
    return `<div class="card"><h3>Compte de simulation</h3><div class="kpis"><div class="kpi"><span>Valeur totale</span><b>${usd(eq)}</b></div><div class="kpi"><span>Liquidités</span><b>${usd(P.cash)}</b></div><div class="kpi"><span>Résultat</span><b class="${cls(eq - P.start)}">${usd(eq - P.start)}</b></div></div></div>
    <div class="card"><h3>Ticket${ok.length > 1 ? ` (${ok.length} ordres validés)` : ""}</h3>${ok.length > 1 ? `<div class="chips">${ok.map(x => `<button class="chip ${x.id === o.id ? "on" : ""}" data-act="bk-pick" data-id="${x.id}">${x.side === "BUY" ? "Achat" : "Vente"} ${esc(x.s)}</button>`).join("")}</div>` : ""}${tk || '<div class="empty">Aucun ordre validé. Seul un ordre au statut PASS arrive ici : passe par Risque.</div>'}<div class="tiny">Il n'existe aucun chemin vers un vrai courtier dans cette application. Pour du réel, utilise le service de ton courtier, en mode « confirmation requise ».</div></div>
    <div class="card"><h3>Positions simulées</h3>${table(["Titre", "Qté", "Entrée", "Valeur", "+/−", ""], P.pos.map(p => { const c = lastPx(p.s) ?? p.entry; return `<tr><td><b>${esc(p.s)}</b></td><td class="r">${nf(p.qty, 4)}</td><td class="r">${px(p.entry)}</td><td class="r">${usd(p.qty * c)}</td><td class="r ${cls(c - p.entry)}">${pct((c / p.entry - 1) * 100)}</td><td><button class="btn sm" data-act="bk-close" data-id="${p.id}">Clôturer</button></td></tr>`; }), "Aucune position.")}</div>
    <div class="card"><h3>Journal</h3>${table(["Date", "Ordre", "Résultat"], P.journal.slice(0, 30).map(j => `<tr><td>${new Date(j.t).toLocaleDateString("fr-FR")}</td><td>${esc(j.txt)}</td><td class="r ${j.status === "refusé" ? "dn" : "up"}">${j.status}</td></tr>`), "Journal vide.")}<button class="btn red full" data-act="bk-reset">Remettre le compte de simulation à zéro</button></div>`;
  }
};

/* 9 · Fiscalité */
function fifo(s, qty, price, fees, apply) {
  const lots = S.lots.filter(l => l.s === s && l.qty > 1e-9).sort((a, b) => a.date.localeCompare(b.date)); let rem = qty, cost = 0; const used = [];
  for (const l of lots) { if (rem <= 1e-9) break; const take = Math.min(rem, l.qty), fs = l.fees * take / l.qty; cost += take * l.cost + fs; used.push({ l, take, fs }); rem -= take; }
  if (rem > 1e-8) return { err: "Quantité insuffisante : il te manque " + nf(rem, 4) + " " + s + ". Aucun lot modifié." };
  if (apply) used.forEach(u => { u.l.qty -= u.take; u.l.fees -= u.fs; });
  const proceeds = qty * price - fees; return { proceeds, cost, gain: proceeds - cost, used: used.map(u => `${u.l.date} (${nf(u.take, 4)})`) };
}
TS.tools.tax = {
  title: "Fiscalité", sub: "Lots, plus-values, pertes à réaliser", short: "Fiscalité", icon: "scale", desc: "Optimiser les impôts", data: true,
  render() {
    S.sales = S.sales || []; const minL = S.taxMin ?? 100, cand = [];
    S.lots.filter(l => l.qty > 1e-9).forEach(l => { const p = priceOf(l.s); if (p == null) return; const pl = (p - l.cost) * l.qty - l.fees; if (pl <= -minL) { const near = S.lots.filter(o => o.id !== l.id && o.s === l.s && Math.abs((new Date(o.date) - Date.now()) / 864e5) <= 30); cand.push({ l, pl, wash: near.length }); } });
    return `<div class="card f"><h3 class="full">Ajouter un lot d'achat</h3><div><label for="tx-s">Titre</label><input id="tx-s" placeholder="AAPL" autocapitalize="characters"></div><div><label for="tx-d">Date d'achat</label><input id="tx-d" type="date"></div><div><label for="tx-q">Quantité</label><input id="tx-q" inputmode="decimal"></div><div><label for="tx-c">Coût unitaire</label><input id="tx-c" inputmode="decimal"></div><div class="full"><label for="tx-f">Frais ($)</label><input id="tx-f" inputmode="decimal" value="0"></div><button class="btn pri full" data-act="tx-add">Enregistrer le lot</button></div>
    <div class="card f"><h3 class="full">Simuler une vente (FIFO)</h3><div><label for="sl-s">Titre</label><input id="sl-s" autocapitalize="characters"></div><div><label for="sl-q">Quantité</label><input id="sl-q" inputmode="decimal"></div><div><label for="sl-p">Prix unitaire</label><input id="sl-p" inputmode="decimal"></div><div><label for="sl-f">Frais ($)</label><input id="sl-f" inputmode="decimal" value="0"></div><button class="btn full" data-act="sl-run" data-apply="0">Calculer sans enregistrer</button><button class="btn pri full" style="margin-top:0" data-act="sl-run" data-apply="1">Calculer et enregistrer la vente</button><div class="full tiny" id="sl-out">${S.slOut ? esc(S.slOut) : "Aucune vente calculée."}</div></div>
    <div class="card"><h3>Pertes à réaliser (≥ <input id="tx-min" inputmode="decimal" value="${minL}" style="width:70px;background:#091526;border:1px solid #2a4468;border-radius:8px;padding:4px;color:inherit"> $)</h3>${table(["Lot", "Perte", "Vente à perte"], cand.map(c => `<tr><td><b>${esc(c.l.s)}</b> ${c.l.date}</td><td class="r dn">${usd(c.pl)}</td><td class="r">${c.wash ? '<span class="pill warn">wash sale possible</span>' : '<span class="pill good">aucun achat ±30 j</span>'}</td></tr>`), "Aucun candidat (il faut des lots et un prix connu).")}<div class="tiny">Wash sale : un achat du même titre dans les 30 jours avant ou après la vente peut annuler la perte (règle américaine). Calcul arithmétique, pas un conseil fiscal.</div><button class="btn sm" style="margin-top:8px" data-act="tx-min">Actualiser</button></div>
    ${S.lots.length ? "" : `<div class="card"><h3>Exemple</h3><p class="tiny">Charge 3 lots fictifs (AAPL, NVDA) pour voir le calcul FIFO et les pertes à réaliser. Tu pourras les supprimer ensuite.</p><button class="btn pri full" data-act="tx-demo">Charger un exemple</button></div>`}
    <div class="card"><h3>Lots</h3>${table(["Lot", "Qté restante", "Coût", "Frais", ""], S.lots.filter(l => l.qty > 1e-9).map(l => `<tr><td><b>${esc(l.s)}</b> ${l.date}</td><td class="r">${nf(l.qty, 4)}</td><td class="r">${px(l.cost)}</td><td class="r">${nf(l.fees, 2)}</td><td><button class="btn sm red" data-act="tx-del" data-id="${l.id}" aria-label="Supprimer">×</button></td></tr>`), "Aucun lot.")}</div>
    <div class="card"><h3>Ventes enregistrées</h3>${table(["Date", "Titre", "Gain / perte"], S.sales.slice().reverse().map(s => `<tr><td>${s.date}</td><td><b>${esc(s.s)}</b> ${nf(s.qty, 4)}</td><td class="r ${cls(s.gain)}">${usd(s.gain)}</td></tr>`), "Aucune vente.")}</div>`;
  }
};

/* 10 · Alertes */
TS.tools.alerts = {
  title: "Alertes de prix", sub: "Cibles, stops, ouverture NYSE", short: "Alertes", icon: "bell", desc: "Surveiller les prix",
  render() {
    const c = NYSE.clock(), nextH = NYSE.holidays(new Date().getFullYear()).concat(NYSE.holidays(new Date().getFullYear() + 1)).find(h => h[1] >= c.date);
    return `<div class="card"><div class="row sb"><div><b>NYSE</b> <span class="pill ${c.open ? "good" : "bad"}">${c.open ? "OUVERT" : "FERMÉ"}</span><div class="tiny">${esc(c.why)} · ${c.ny} à New York</div></div><label class="tiny"><input type="checkbox" id="al-bell" ${S.bell ? "checked" : ""} data-act="al-bell"> Alerte à l'ouverture</label></div><div class="tiny" style="margin-top:6px">Prochain jour férié : ${nextH ? nextH[0] + " (" + nextH[1] + ")" : "—"} · calendrier indicatif.</div></div>
    <div class="card f"><h3 class="full">Nouvelle alerte</h3><div><label for="al-s">Symbole</label><input id="al-s" placeholder="BTC/USD" autocapitalize="characters"></div><div><label for="al-c">Condition</label><select id="al-c"><option value="above">Prix ≥ (objectif)</option><option value="below">Prix ≤ (stop)</option></select></div><div class="full"><label for="al-p">Prix</label><input id="al-p" inputmode="decimal"></div><button class="btn pri full" data-act="al-add">Créer l'alerte</button></div>
    <div class="card"><h3>Alertes</h3>${table(["Titre", "Condition", "Prix", "État", ""], S.alerts.map(a => `<tr><td><b>${esc(a.s)}</b></td><td class="r">${a.cond === "above" ? "≥" : "≤"}</td><td class="r">${px(a.price)}</td><td class="r">${a.active ? '<span class="pill">active</span>' : '<span class="pill good">déclenchée</span>'}</td><td><button class="btn sm red" data-act="al-del" data-id="${a.id}" aria-label="Supprimer">×</button></td></tr>`), "Aucune alerte.")}
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn sm" data-act="al-check">Vérifier maintenant</button><button class="btn sm" data-act="al-notif">Autoriser les notifications</button></div><div class="tiny" style="margin-top:8px">Contrôle toutes les 60 secondes tant que l'application est ouverte à l'écran. Android suspend les pages en arrière-plan : une alerte fiable quand l'application est fermée demande un serveur.</div></div>`;
  }
};

/* 11 · Rééquilibrage */
function drift() {
  const { v } = holdValue(), tw = S.holdings.reduce((s, h) => s + (+h.target || 0), 0) || 1, band = S.rebal.band;
  return S.holdings.filter(h => h.target).map(h => { const p = priceOf(h.s), val = h.qty * (p ?? h.cost), w = v ? val / v * 100 : 0, t = h.target / tw * 100, d = w - t, out = Math.abs(d) > band, usdT = (t - w) / 100 * v; return { s: h.s, w, t, d, out, usdT, p }; });
}
TS.tools.rebalance = {
  title: "Rééquilibrage", sub: "Revenir aux poids cibles", short: "Rééquilibrage", icon: "sync", desc: "Ajuster le portefeuille",
  render() {
    const rows = drift(), outs = rows.filter(r => r.out);
    return `<div class="card f"><div><label for="rb-b">Seuil de dérive (points de %)</label><input id="rb-b" inputmode="decimal" value="${S.rebal.band}"></div><div style="display:flex;align-items:end"><button class="btn pri full" style="margin:0" data-act="rb-save">Appliquer</button></div></div>
    <div class="card"><h3>Dérive du portefeuille</h3>${table(["Titre", "Actuel", "Cible", "Écart", "À faire"], rows.map(r => `<tr><td><b>${esc(r.s)}</b></td><td class="r">${nf(r.w, 1)} %</td><td class="r">${nf(r.t, 1)} %</td><td class="r ${r.out ? "dn" : ""}">${pct(r.d, 1)}</td><td class="r">${r.out ? (r.usdT > 0 ? "Acheter " : "Vendre ") + usd(Math.abs(r.usdT)) : '<span class="pill good">dans la bande</span>'}</td></tr>`), "Donne des poids cibles dans Portefeuille.")}
    ${outs.length ? `<button class="btn pri full" data-act="rb-send">Envoyer ${outs.length} ordre(s) au contrôle de risque ›</button>` : rows.length ? '<div class="notice ok">Tout est dans la bande : rien à faire.</div>' : ""}<div class="tiny" style="margin-top:8px">Propositions seulement. Elles passent par Risque puis Broker.</div></div>`;
  }
};
