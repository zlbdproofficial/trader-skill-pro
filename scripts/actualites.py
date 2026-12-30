"""Actualites: official press feeds + SEC 8-K filings -> data/actualites.json.

Sources: scripts/sources_actus.json (public institutions, company newsrooms) and, when the SEC
accepts the requests, the 8-K list of each ticker in scripts/tickers.json (submissions API).
Only the title, the link and the date given by the source are kept. An item without a readable
date is skipped, never dated by us. Each source has its own "updated": when one fails, its
previous items stay with their old date and the error is shown.
"""
import datetime as dt
import email.utils
import html
import json
import os
import re
import sys
import urllib.parse
import xml.etree.ElementTree as ET

from common import DATA, get, get_json, load_config, now_utc, safe_error, write_result

MAX_PER_SOURCE = 15
MAX_AGE_DAYS = 60
ATOM = "{http://www.w3.org/2005/Atom}"
SEC_ID = "sec8k"
# Official subjects of the 8-K items, short French wording
ITEMS = {
    "1.01": "accord important", "1.02": "fin d'un accord important", "1.03": "faillite ou redressement",
    "1.05": "incident de cybersécurité", "2.01": "acquisition ou cession terminée", "2.02": "résultats publiés",
    "2.03": "nouvelle dette importante", "2.05": "restructuration", "2.06": "dépréciation importante",
    "3.01": "avis sur la cotation", "3.02": "vente d'actions non enregistrée", "4.01": "changement d'auditeur",
    "4.02": "comptes passés non fiables", "5.01": "changement de contrôle", "5.02": "dirigeants ou administrateurs",
    "5.03": "statuts modifiés", "5.07": "votes des actionnaires", "7.01": "information Regulation FD",
    "8.01": "autre événement", "9.01": "pièces jointes",
}


def iso(d):
    return d.astimezone(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def parse_date(s):
    """RSS (RFC 822) or Atom (ISO) date -> UTC ISO string, or None."""
    s = (s or "").strip()
    if not s:
        return None
    try:
        d = dt.datetime.fromisoformat(s.replace("Z", "+00:00")) if re.match(r"\d{4}-", s) else email.utils.parsedate_to_datetime(s)
    except (ValueError, TypeError):
        return None
    return iso(d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc))


def text(el, *names):
    for n in names:
        for tag in (n, ATOM + n):
            c = el.find(tag)
            if c is not None and (c.text or "").strip():
                return c.text.strip()
    return ""


def link_of(el, base):
    raw = text(el, "link")
    if not raw:
        for c in el.findall(ATOM + "link"):
            if c.get("rel", "alternate") == "alternate" and c.get("href"):
                raw = c.get("href")
                break
    url = urllib.parse.urljoin(base, raw) if raw else ""
    return url if url.startswith("https://") else ""


def recent(items):
    now = dt.datetime.now(dt.timezone.utc)
    lo, hi = iso(now - dt.timedelta(days=MAX_AGE_DAYS)), iso(now + dt.timedelta(hours=1))
    seen, out = set(), []
    for a in sorted(items, key=lambda a: a["date"], reverse=True):
        if lo <= a["date"] <= hi and a["lien"] not in seen:
            seen.add(a["lien"])
            out.append(a)
    return out


def read_feed(src):
    root = ET.fromstring(get(src["url"]))
    nodes = root.findall(".//item") or root.findall(ATOM + "entry")
    if not nodes:
        raise RuntimeError("flux vide ou format inconnu")
    out, skipped = [], 0
    for n in nodes:
        title = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html.unescape(text(n, "title")))).strip()
        date, link = parse_date(text(n, "pubDate", "published", "updated")), link_of(n, src["url"])
        if not (title and date and link):
            skipped += 1
            continue
        out.append({"source": src["id"], "ticker": src.get("ticker"), "titre": title[:240], "lien": link, "date": date})
    if not out:
        raise RuntimeError("aucun titre avec date et lien lisibles")
    return recent(out)[:MAX_PER_SOURCE], skipped


def read_8k(tickers):
    """8-K filings of every ticker. The first refusal stops everything (no point insisting)."""
    m = {r["ticker"].upper(): int(r["cik_str"]) for r in get_json("https://www.sec.gov/files/company_tickers.json", sec=True).values()}
    out, errors = [], []
    for t in tickers:
        if t not in m:
            errors.append(t + " absent de la liste SEC")
            continue
        try:
            r = get_json(f"https://data.sec.gov/submissions/CIK{m[t]:010d}.json", sec=True)["filings"]["recent"]
        except Exception as e:
            errors.append(f"{t}: {safe_error(e)}")
            continue
        rows = []
        for i, form in enumerate(r["form"]):
            if form not in ("8-K", "8-K/A"):
                continue
            date = parse_date(r["acceptanceDateTime"][i])
            if not date:
                continue
            codes = [c for c in (r["items"][i] or "").split(",") if c]
            sujets = [ITEMS.get(c, "rubrique " + c) for c in codes if c != "9.01"] or ["pièces jointes" if codes else "sujet non indiqué"]
            acc = r["accessionNumber"][i]
            rows.append({"source": SEC_ID, "ticker": t, "titre": f"{t} · {form} : " + ", ".join(sujets), "date": date,
                         "lien": f"https://www.sec.gov/Archives/edgar/data/{m[t]}/{acc.replace('-', '')}/{acc}-index.htm"})
        out += recent(rows)[:MAX_PER_SOURCE]
    if errors and len(errors) == len(tickers):
        raise RuntimeError("; ".join(errors))
    return out, errors


def previous():
    try:
        with open(os.path.join(DATA, "actualites.json"), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def main():
    old = previous()
    old_src = {s["id"]: s for s in old.get("sources", [])}
    cfg = load_config("sources_actus.json")["sources"]
    tickers = [t.upper() for t in load_config("tickers.json")["tickers"]]
    jobs = [(s, lambda s=s: read_feed(s)) for s in cfg]
    jobs.append(({"id": SEC_ID, "nom": "SEC EDGAR (dépôts 8-K)", "type": "societe", "url": "https://www.sec.gov/edgar/search/"}, lambda: read_8k(tickers)))
    sources, articles, good, errors = [], [], 0, []
    for s, job in jobs:
        attempt = now_utc()
        info = {"id": s["id"], "nom": s["nom"], "type": s["type"], "ticker": s.get("ticker"), "url": s["url"],
                "updated": old_src.get(s["id"], {}).get("updated"), "last_attempt": attempt, "erreur": None}
        try:
            items, extra = job()
            info["updated"] = attempt
            if isinstance(extra, list) and extra:
                info["erreur"] = "; ".join(extra)
            good += 1
            print("ok", s["id"], len(items), "items", extra or "")
        except Exception as e:
            info["erreur"] = safe_error(e)
            errors.append(s["nom"])
            items = recent([a for a in old.get("articles", []) if a["source"] == s["id"]])
            print("error", s["id"], info["erreur"])
        info["nb"] = len(items)
        sources.append(info)
        articles += items
    payload = {
        "source": "Flux officiels (Fed, BCE, BEA, EIA, sociétés) et dépôts 8-K de la SEC",
        "note": "Titres dans la langue de la source, avec le lien officiel. Un communiqué d'entreprise est écrit par l'entreprise elle-même : ce n'est pas une analyse indépendante.",
        "sources": sources, "articles": sorted(articles, key=lambda a: a["date"], reverse=True),
    }
    if good:
        write_result("actualites.json", payload, ok=True, error=("Sans réponse : " + ", ".join(errors)) if errors else None)
        return 0
    write_result("actualites.json", payload, ok=False, error="Aucune source n'a répondu")
    return 1


if __name__ == "__main__":
    sys.exit(main())
