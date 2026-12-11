"""Shared helpers for the daily data scripts (run by GitHub Actions, no secret needed).

Rules: official sources only, never invent a value, always record the source and the date.
If a source fails, the previous good data is kept and the error is written beside it,
so the app can show "last successful update" and the error.
"""
import datetime as dt
import gzip
import json
import os
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
SCRIPTS = os.path.join(ROOT, "scripts")

# SEC fair-access policy: declare who you are (GitHub noreply address, never a personal one)
SEC_UA = "TraderSkillPro/1.2 350454707+zlbdproofficial@users.noreply.github.com"
SEC_MIN_GAP = 0.12  # seconds between SEC requests (< 10 requests / second)
_last = {"sec": 0.0, "other": 0.0}


def now_utc():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def get(url, sec=False, retries=3, timeout=60):
    """GET a URL and return bytes. SEC calls are throttled and carry the declared User-Agent."""
    key = "sec" if sec else "other"
    gap = SEC_MIN_GAP if sec else 0.5
    headers = {"User-Agent": SEC_UA, "Accept-Encoding": "gzip"}
    err = None
    for attempt in range(retries):
        wait = _last[key] + gap - time.time()
        if wait > 0:
            time.sleep(wait)
        _last[key] = time.time()
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                body = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    body = gzip.decompress(body)
                return body
        except urllib.error.HTTPError as e:
            err = f"HTTP {e.code} on {url}"
            if e.code in (403, 404):
                break  # no point retrying
        except Exception as e:  # network error, timeout
            err = f"{type(e).__name__} on {url}: {e}"
        time.sleep(2 * (attempt + 1))
    raise RuntimeError(err)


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
