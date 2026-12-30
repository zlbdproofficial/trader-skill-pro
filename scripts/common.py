"""Shared helpers for the daily data scripts (run by GitHub Actions, no secret needed).

Rules: official sources only, never invent a value, always record the source and the date.
If a source fails, the previous good data is kept and the error is written beside it,
so the app can show "last successful update" and the error.
"""
import datetime as dt
import gzip
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
SCRIPTS = os.path.join(ROOT, "scripts")

# Identity sent to every site except the SEC (GitHub noreply address, never a personal one)
PUBLIC_UA = "TraderSkillPro/1.2 350454707+zlbdproofficial@users.noreply.github.com"
# SEC fair-access policy: declare a name and a contact address. The address comes from the GitHub
# secret SEC_CONTACT (environment variable). It is sent to sec.gov only, never printed nor written.
SEC_CONTACT = os.environ.get("SEC_CONTACT", "").strip()
SEC_MIN_GAP = 0.12  # seconds between SEC requests (< 10 requests / second)
_last = {"sec": 0.0, "other": 0.0}


def now_utc():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def safe_error(e):
    """Error text without the contact address (data/*.json and the logs are public)."""
    s = str(e)
    return re.sub(re.escape(SEC_CONTACT), "[contact]", s, flags=re.I) if SEC_CONTACT else s


def user_agent(url, sec):
    if not sec:
        return PUBLIC_UA
    host = urllib.parse.urlsplit(url).hostname or ""
    if not url.startswith("https://") or not (host == "sec.gov" or host.endswith(".sec.gov")):
        raise RuntimeError("sec=True is for https://*.sec.gov only")
    if not SEC_CONTACT:
        return PUBLIC_UA
    if not re.fullmatch(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", SEC_CONTACT):
        raise RuntimeError("secret SEC_CONTACT invalide : il doit contenir une seule adresse e-mail")
    return "Trader Skill Pro " + SEC_CONTACT


class SameSite(urllib.request.HTTPRedirectHandler):
    """A redirect from sec.gov to another site must not carry the contact address."""
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        new = super().redirect_request(req, fp, code, msg, headers, newurl)
        host = urllib.parse.urlsplit(newurl).hostname or ""
        if new and not (newurl.startswith("https://") and (host == "sec.gov" or host.endswith(".sec.gov"))):
            new.add_header("User-Agent", PUBLIC_UA)
        return new


_opener = urllib.request.build_opener(SameSite)


def get(url, sec=False, retries=3, timeout=60):
    """GET a URL and return bytes. SEC calls are throttled and carry the declared User-Agent."""
    key = "sec" if sec else "other"
    gap = SEC_MIN_GAP if sec else 0.5
    headers = {"User-Agent": user_agent(url, sec), "Accept-Encoding": "gzip"}
    err = None
    for attempt in range(retries):
        wait = _last[key] + gap - time.time()
        if wait > 0:
            time.sleep(wait)
        _last[key] = time.time()
        try:
            req = urllib.request.Request(url, headers=headers)
            with _opener.open(req, timeout=timeout) as r:
                body = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    body = gzip.decompress(body)
                return body
        except urllib.error.HTTPError as e:
            err = f"HTTP {e.code} on {url}"
            if sec and e.code == 403:
                err += " (accès refusé par la SEC" + (")" if SEC_CONTACT else ", secret SEC_CONTACT non configuré)")
            if e.code in (403, 404):
                break  # no point retrying
        except Exception as e:  # network error, timeout
            err = f"{type(e).__name__} on {url}: {e}"
        time.sleep(2 * (attempt + 1))
    raise RuntimeError(safe_error(err))


def get_json(url, sec=False):
    return json.loads(get(url, sec=sec).decode("utf-8"))


def load_config(name):
    with open(os.path.join(SCRIPTS, name), encoding="utf-8") as f:
        return json.load(f)


def write_result(name, payload, ok, error=None):
    """Write data/<name>. On failure keep the previous good data and only record the error."""
    os.makedirs(DATA, exist_ok=True)
    path = os.path.join(DATA, name)
    attempt = now_utc()
    error = safe_error(error) if error else None
    if ok:
        out = dict(payload)
        out["updated"] = attempt
        out["last_attempt"] = attempt
        out["last_error"] = error  # partial errors (one manager / one ticker) are listed here
    else:
        old = {}
        if os.path.exists(path):
            try:
                with open(path, encoding="utf-8") as f:
                    old = json.load(f)
            except Exception:
                old = {}
        out = old or dict(payload)
        out.setdefault("updated", None)  # no successful update yet
        out["last_attempt"] = attempt
        out["last_error"] = error
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    return out
