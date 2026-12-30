"""Copycat: latest 13F-HR of each manager in scripts/gerants.json -> data/copycat.json.

Source: SEC EDGAR only (submissions API + the filing's information table XML).
A 13F is filed up to 45 days after the quarter end: the positions are already old.
The 13F has no ticker: the ticker is matched on the issuer name against the SEC's own
company_tickers.json and left empty when the match is not exact or is ambiguous.
"""
import re
import statistics
import sys
import xml.etree.ElementTree as ET

from common import get, get_json, load_config, write_result

TOP = 50  # positions kept per manager (sorted by value)
SUFFIX = {"INCORPORATED": "INC", "CORPORATION": "CORP", "COMPANY": "CO", "LIMITED": "LTD", "HOLDINGS": "HLDGS", "HOLDING": "HLDG"}


def norm(name):
    s = re.sub(r"/[A-Z]{2,3}/?", " ", (name or "").upper())  # remove /DE/, /MD/ ...
    s = re.sub(r"[^A-Z0-9 ]", " ", s.replace("&", " AND "))
    words = [SUFFIX.get(w, w) for w in s.split()]
    if words and words[0] == "THE":
        words = words[1:]
    return " ".join(words)


def ticker_index():
    d = get_json("https://www.sec.gov/files/company_tickers.json", sec=True)
    idx = {}
    for row in d.values():
        idx.setdefault(norm(row["title"]), []).append(row["ticker"])
    return idx


def local(tag):
    return tag.split("}")[-1]


def child(el, name):
    for c in el.iter():
        if local(c.tag) == name:
            return (c.text or "").strip()
    return ""


def latest_13f(cik):
    sub = get_json(f"https://data.sec.gov/submissions/CIK{cik:010d}.json", sec=True)
    r = sub["filings"]["recent"]
    for i, form in enumerate(r["form"]):
        if form == "13F-HR":
            return sub["name"], {"accession": r["accessionNumber"][i], "filed": r["filingDate"][i], "period": r["reportDate"][i]}
    return sub["name"], None


def info_table(cik, accession):
    folder = f"https://www.sec.gov/Archives/edgar/data/{cik}/{accession.replace('-', '')}"
    items = get_json(folder + "/index.json", sec=True)["directory"]["item"]
    xmls = [it["name"] for it in items if it["name"].lower().endswith(".xml") and it["name"].lower() != "primary_doc.xml"]
    for name in xmls:
        body = get(f"{folder}/{name}", sec=True)
        if b"infoTable" in body:
            return ET.fromstring(body)
    raise RuntimeError("information table not found in " + folder)


def filed_in_thousands(rows):
    """Some managers still file values in thousands of $ (rule before 2023). Then the median
    value / share is far below 1 $ (e.g. 0.25 instead of 250). Needs 5 share lines to decide."""
    p = [a["value"] / a["shares"] for a in rows if a["share_type"] == "SH" and not a["put_call"] and a["shares"] > 0 and a["value"] > 0]
    return len(p) >= 5 and statistics.median(p) < 1


def one(g, tick_idx):
    cik = int(g["cik"])
    name_sec, f = latest_13f(cik)
    if not f:
        raise RuntimeError("no 13F-HR found")
    root = info_table(cik, f["accession"])
    in_thousands = f["filed"] < "2023-01-03"  # before 2023 values were reported in thousands of $
    agg = {}
    for it in [e for e in root.iter() if local(e.tag) == "infoTable"]:
        val = float(child(it, "value") or 0) * (1000 if in_thousands else 1)
        shares = float(child(it, "sshPrnamt") or 0)
        key = (child(it, "cusip"), child(it, "putCall"))
        a = agg.setdefault(key, {"name": child(it, "nameOfIssuer"), "title": child(it, "titleOfClass"), "cusip": key[0],
                                 "put_call": key[1] or None, "share_type": child(it, "sshPrnamtType"), "value": 0.0, "shares": 0.0})
        a["value"] += val
        a["shares"] += shares
    fixed = not in_thousands and filed_in_thousands(agg.values())
    if fixed:
        for a in agg.values():
            a["value"] *= 1000
    total = sum(a["value"] for a in agg.values())
    rows = sorted(agg.values(), key=lambda a: -a["value"])
    for a in rows:
        a["pct"] = round(a["value"] / total * 100, 3) if total else None
        cand = tick_idx.get(norm(a["name"]), [])
        a["ticker"] = cand[0] if len(cand) == 1 and not a["put_call"] else None
        a["ticker_candidates"] = cand if len(cand) > 1 else []
        a["value"] = round(a["value"])
        a["shares"] = round(a["shares"], 4)
    acc = f["accession"]
    return {
        "nom": g["nom"], "cik": cik, "nom_sec": name_sec, "form": "13F-HR", "accession": acc,
        "depose_le": f["filed"], "periode": f["period"],
        "lien": f"https://www.sec.gov/Archives/edgar/data/{cik}/{acc.replace('-', '')}/{acc}-index.htm",
        "valeur_totale": round(total), "milliers_convertis": fixed, "nb_lignes": len(rows), "lignes": rows[:TOP],
    }


def main():
    cfg = load_config("gerants.json")["gerants"]
    out, errors = [], []
    try:
        tick_idx = ticker_index()
    except Exception as e:
        write_result("copycat.json", {}, ok=False, error=f"SEC company_tickers.json: {e}")
        print("FAILED:", e)
        return 1
    for g in cfg:
        try:
            out.append(one(g, tick_idx))
            print("ok", g["nom"], out[-1]["periode"], out[-1]["nb_lignes"], "lines")
        except Exception as e:
            errors.append(f"{g['nom']} (CIK {g['cik']}): {e}")
            print("error", g["nom"], e)
    payload = {
        "source": "SEC EDGAR (13F-HR, submissions + information table)",
        "note": "Le 13F est déposé jusqu'à 45 jours après la fin du trimestre : positions longues américaines seulement, déjà anciennes. Symbole = correspondance exacte du nom avec la liste officielle SEC (vide si incertain).",
        "top_par_gerant": TOP, "gerants": out,
    }
    write_result("copycat.json", payload, ok=bool(out), error="; ".join(errors) or None)
    return 0 if out else 1


if __name__ == "__main__":
    sys.exit(main())
