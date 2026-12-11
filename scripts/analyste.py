"""Analyste: reported revenue, net income and diluted EPS -> data/analyste.json.

Source: SEC XBRL companyfacts API + SEC ticker -> CIK list. Only figures the company filed.
Q4 is rarely filed as a 3-month figure: Q4 revenue / net income are computed as
(fiscal year - 9 months), both filed, and flagged; Q4 EPS is left empty when not filed
(EPS is not additive). No analyst forecasts (not available for free): field left empty.
"""
import datetime as dt
import sys

from common import get_json, load_config, write_result

REV = ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet",
       "RevenueFromContractWithCustomerIncludingAssessedTax", "SalesRevenueGoodsNet"]
NI = ["NetIncomeLoss", "ProfitLoss"]
EPS = ["EarningsPerShareDiluted", "EarningsPerShareBasicAndDiluted"]
FORMS = ("10-Q", "10-K", "10-Q/A", "10-K/A", "20-F", "40-F")


def days(a, b):
    return (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days


def series(facts, concepts, unit):
    """Pick the concept with the most recent data; dedupe by period (latest filing wins)."""
    best = None
    for c in concepts:
        node = facts.get("us-gaap", {}).get(c)
        if not node or unit not in node["units"]:
            continue
        per = {}
        for f in node["units"][unit]:
            if f.get("form") not in FORMS or "start" not in f:
                continue
            k = (f["start"], f["end"])
            if k not in per or f["filed"] > per[k]["filed"]:
                per[k] = f
        if not per:
            continue
        last = max(k[1] for k in per)
        if best is None or last > best[2]:
            best = (c, per, last)
    return (best[0], best[1]) if best else (None, {})


def split(per):
    q, nine, fy = {}, {}, {}
    for (s, e), f in per.items():
        d = days(s, e)
        if 80 <= d <= 100:
            q[e] = f
        elif 260 <= d <= 285:
            nine[(s, e)] = f
        elif 350 <= d <= 380:
            fy[(s, e)] = f
    return q, nine, fy


def q4_calc(q, nine, fy):
    """Q4 = fiscal year - 9 months (same start), only when Q4 itself was not filed."""
    out = {}
    for (s, e), f in fy.items():
        if e in q:
            continue
        n = next((v for (ns, ne), v in nine.items() if ns == s and ne < e), None)
        if n:
            out[e] = {"start": (dt.date.fromisoformat(n["end"]) + dt.timedelta(days=1)).isoformat(),
                      "val": f["val"] - n["val"], "accn": f["accn"], "form": f["form"], "filed": f["filed"]}
    return out


def one(t, cik, title):
    facts = get_json(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json", sec=True)["facts"]
    rc, rper = series(facts, REV, "USD")
    nc, nper = series(facts, NI, "USD")
    ec, eper = series(facts, EPS, "USD/shares")
    rq, r9, rfy = split(rper)
    nq, n9, nfy = split(nper)
    eq, _, efy = split(eper)
    rq4, nq4 = q4_calc(rq, r9, rfy), q4_calc(nq, n9, nfy)
    ends = sorted(set(rq) | set(rq4), reverse=True)[:8]
    quarters = []
    for e in ends:
        r = rq.get(e) or rq4.get(e)
        n = nq.get(e) or nq4.get(e)
        ep = eq.get(e)
        quarters.append({
            "debut": r.get("start"), "fin": e,
            "ca": r["val"], "ca_calcule": e not in rq,
            "resultat_net": n["val"] if n else None, "rn_calcule": bool(n) and e not in nq,
            "bpa_dilue": ep["val"] if ep else None,
            "depot": r["accn"], "form": r["form"], "depose_le": r["filed"],
        })
    annual = []
    for (s, e) in sorted(rfy, key=lambda k: k[1], reverse=True)[:2]:
        n = nfy.get((s, e))
        ep = efy.get((s, e))
        annual.append({"debut": s, "fin": e, "ca": rfy[(s, e)]["val"], "resultat_net": n["val"] if n else None,
                       "bpa_dilue": ep["val"] if ep else None, "depot": rfy[(s, e)]["accn"], "depose_le": rfy[(s, e)]["filed"]})
    return {"ticker": t, "cik": cik, "nom": title, "concepts": {"ca": rc, "resultat_net": nc, "bpa": ec},
            "trimestres": quarters, "exercices": annual, "previsions": None,
            "lien": f"https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK={cik}&type=10-Q&owner=include&count=10"}


def main():
    tickers = [t.upper() for t in load_config("tickers.json")["tickers"]]
    try:
        m = {r["ticker"].upper(): (int(r["cik_str"]), r["title"]) for r in get_json("https://www.sec.gov/files/company_tickers.json", sec=True).values()}
    except Exception as e:
        write_result("analyste.json", {}, ok=False, error=f"SEC company_tickers.json: {e}")
        print("FAILED:", e)
        return 1
    out, errors = [], []
    for t in tickers:
        if t not in m:
            errors.append(f"{t}: absent de la liste SEC")
            continue
        try:
            out.append(one(t, *m[t]))
            print("ok", t, len(out[-1]["trimestres"]), "quarters")
        except Exception as e:
            errors.append(f"{t}: {e}")
            print("error", t, e)
    payload = {
        "source": "SEC XBRL companyfacts (chiffres déposés 10-Q / 10-K)",
        "unite": "dollars US (BPA en $ par action)",
        "note": "T4 : CA et résultat net calculés = exercice - 9 mois (marqués « calculé »). BPA du T4 vide s'il n'est pas déposé. Prévisions d'analystes : non disponibles gratuitement, à saisir à la main.",
        "societes": out,
    }
    write_result("analyste.json", payload, ok=bool(out), error="; ".join(errors) or None)
    return 0 if out else 1


if __name__ == "__main__":
    sys.exit(main())
