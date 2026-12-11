"""Pelosi: recent House Periodic Transaction Reports (PTR) -> data/congres.json.

Source: Office of the Clerk, U.S. House of Representatives only (annual index ZIP + PTR PDFs).
Electronic PTRs are text PDFs: a transaction is published only when the whole line was read
(asset with its ticker, type, transaction date, notification date, amount range).
Scanned (handwritten) PTRs have no text: only member, filing date and PDF link are published.
"""
import datetime as dt
import io
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

from pypdf import PdfReader

from common import get, write_result

BASE = "https://disclosures-clerk.house.gov/public_disc"
DAYS = 45       # filings of the last 45 days
MAX_PDF = 150   # politeness cap
TYPES = {"P": "Achat", "S": "Vente", "S (partial)": "Vente partielle", "E": "Échange"}
TX = re.compile(r"(?P<type>S \(partial\)|P|S|E)\s+(?P<d1>\d{2}/\d{2}/\d{4})\s+(?P<d2>\d{2}/\d{2}/\d{4})\s+"
                r"(?P<amt>\$[\d,]+\s*-\s*\$[\d,]+|Spouse/DC Over\s+\$[\d,]+|Over\s+\$[\d,]+)")
ASSET = re.compile(r"\((?P<tick>[A-Z][A-Z0-9.\-]{0,7})\)\s*\[(?P<code>[A-Z]{2,4})\]\s*$")
OWNER = re.compile(r"^(SP|JT|DC)\s+")
META = re.compile(r"^([A-Z]( [A-Z])?:|\$200\?|Gains|ID Owner|Filing ID|\*)")


def iso(mdy):
    return dt.datetime.strptime(mdy, "%m/%d/%Y").date().isoformat()


def index(year):
    z = zipfile.ZipFile(io.BytesIO(get(f"{BASE}/financial-pdfs/{year}FD.zip")))
    root = ET.fromstring(z.read(f"{year}FD.xml"))
    rows = []
    for m in root.findall("Member"):
        if m.findtext("FilingType") != "P":
            continue
        name = " ".join(x for x in [m.findtext("Prefix"), m.findtext("First"), m.findtext("Last"), m.findtext("Suffix")] if x)
        rows.append({"elu": name, "circonscription": m.findtext("StateDst"), "depose_le": iso(m.findtext("FilingDate")),
                     "doc_id": m.findtext("DocID"), "annee": int(m.findtext("Year")),
                     "pdf": f"{BASE}/ptr-pdfs/{m.findtext('Year')}/{m.findtext('DocID')}.pdf"})
    return rows


def parse_pdf(data):
    """Return (transactions, lines_found). Only fully read lines are returned."""
    text = "\n".join((p.extract_text() or "") for p in PdfReader(io.BytesIO(data)).pages).replace("\x00", "")
    text = re.sub(r"\$([\d,]+)\s*-\s*\n\s*\$", r"$\1 - $", text)  # amount split on two lines
    found, out, prev = 0, [], 0
    for m in TX.finditer(text):
        found += 1
        before = text[prev:m.start()].rstrip()
        prev = m.end()
        lines = [l.strip() for l in before.split("\n") if l.strip()]
        if not lines:
            continue
        # asset text = lines just before the transaction, back to a label line (F S:, D: ...) or an owner code
        keep = []
        for l in reversed(lines[-4:]):
            if META.match(l):
                break
            keep.insert(0, l)
            if OWNER.match(l):
                break
        if not keep:
            continue
        tail = " ".join(keep)
        a = ASSET.search(tail)
        if not a:
            continue  # no ticker (bond, fund...) or unusual layout: not published
        name = tail[:a.start()].strip()
        owner = None
        o = OWNER.match(name)
        if o:
            owner, name = o.group(1), name[o.end():]
        out.append({"titre": a.group("tick"), "actif": name.strip(" -"), "type_actif": a.group("code"),
                    "proprietaire": owner, "sens": TYPES[m.group("type")],
                    "date_transaction": iso(m.group("d1")), "date_notification": iso(m.group("d2")),
                    "tranche": re.sub(r"\s+", " ", m.group("amt")).replace("Spouse/DC ", "")})
    return out, found


def main():
    today = dt.date.today()
    since = (today - dt.timedelta(days=DAYS)).isoformat()
    try:
        years = {today.year, (today - dt.timedelta(days=DAYS)).year}
        filings = [f for y in sorted(years) for f in index(y) if f["depose_le"] >= since]
    except Exception as e:
        write_result("congres.json", {}, ok=False, error=f"Clerk index: {e}")
        print("FAILED:", e)
        return 1
    filings.sort(key=lambda f: f["depose_le"], reverse=True)
    filings = filings[:MAX_PDF]
    tx, errors = [], []
    stats = {"declarations": len(filings), "pdf_texte": 0, "pdf_scannes": 0, "lignes_trouvees": 0, "lignes_publiees": 0}
    for f in filings:
        f["lecture"] = "non lue"
        try:
            rows, found = parse_pdf(get(f["pdf"]))
        except Exception as e:
            errors.append(f"{f['doc_id']}: {e}")
            continue
        if found == 0:
            stats["pdf_scannes"] += 1
            f["lecture"] = "PDF scanné ou illisible : ouvrir le PDF"
        else:
            stats["pdf_texte"] += 1
            f["lecture"] = f"{len(rows)} / {found} lignes lues"
        f["transactions_lues"] = len(rows)
        f["transactions_trouvees"] = found
        stats["lignes_trouvees"] += found
        stats["lignes_publiees"] += len(rows)
        for r in rows:
            r.update({"elu": f["elu"], "circonscription": f["circonscription"], "depose_le": f["depose_le"], "pdf": f["pdf"]})
            tx.append(r)
        print(f["depose_le"], f["elu"], f["lecture"])
    payload = {
        "source": "Clerk de la Chambre des représentants (disclosures-clerk.house.gov), déclarations PTR",
        "note": f"Déclarations des {DAYS} derniers jours. Une transaction n'est publiée que si toute la ligne a été lue (titre avec symbole, sens, dates, tranche). Les autres lignes (obligations, fonds, PDF scannés) : ouvrir le PDF officiel. Sénat non inclus.",
        "depuis": since, "stats": stats, "declarations": filings, "transactions": tx,
    }
    write_result("congres.json", payload, ok=True, error="; ".join(errors) or None)
    return 0


if __name__ == "__main__":
    sys.exit(main())
