"""Read-only production checks for the public Trading Dashboard."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from hashlib import sha256
import json
import math
from pathlib import Path
import re
from time import sleep
from urllib.request import HTTPRedirectHandler, Request, build_opener

ORIGIN = "https://frankspindler1985-droid.github.io"
BASE = ORIGIN + "/trading-research-lab-web/"
LIVE = "https://pgtolcxkbzbbhvhfzehb.supabase.co/functions/v1/live-market"
FILES = frozenset({"index.html", "exchange-import.js", "ledger-import.js",
                   "bingx-live.js", "performance-home.js", "manifest.webmanifest"})
SYMBOLS = frozenset(f"{s}-USDT" for s in ("BTC", "SOL", "HYPE", "ETH", "XRP", "ADA", "ZEC"))
MAX_BYTES = 2_000_000


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def get(url, timeout=12, origin=None):
    headers = {"Accept": "*/*", "Cache-Control": "no-cache",
               "User-Agent": "TradingDashboardHealth/1.0"}
    if origin:
        headers["Origin"] = origin
    # Fixed first-party URLs only, without cookies, authentication, or redirects.
    stamp = str(int(datetime.now(timezone.utc).timestamp()))
    with build_opener(NoRedirect()).open(Request(url + "?health=" + stamp, headers=headers),
                                         timeout=timeout) as response:
        payload = response.read(MAX_BYTES + 1)
        if response.status != 200 or len(payload) > MAX_BYTES:
            raise ValueError("unexpected status or response size")
        return payload, response.headers.get("Access-Control-Allow-Origin")


def number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def recent(value, at, seconds, future=120):
    try:
        dt = datetime.fromisoformat(value)
        if dt.tzinfo is None:
            return False
        elapsed = (at - dt).total_seconds()
        return -future <= elapsed <= seconds
    except (TypeError, ValueError):
        return False


def public_json(fetch, path, **kwargs):
    body, cors = fetch(path, **kwargs)
    result = json.loads(body)
    if not isinstance(result, dict):
        raise ValueError("expected object")
    return result, cors


def valid_manifest(value):
    hashes = value.get("files")
    return (
        type(value.get("version")) is int and 0 < value["version"] <= 100000
        and isinstance(hashes, dict) and set(hashes) == FILES
        and all(isinstance(h, str) and re.fullmatch(r"[a-f0-9]{64}", h)
                for h in hashes.values())
    )


def package(fetch, expected=None):
    try:
        manifest, _ = public_json(fetch, BASE + "manifest.json")
        if not valid_manifest(manifest):
            return "critical", "invalid update manifest"
        if expected and (not valid_manifest(expected)
                         or manifest["version"] < expected["version"]
                         or manifest["version"] == expected["version"] and manifest != expected):
            return "critical", "published update does not match expected release"
        files = manifest["files"]
        def verify(name):
            body, _ = fetch(BASE + name)
            return name if sha256(body).hexdigest() != files[name] else None
        with ThreadPoolExecutor(max_workers=6) as pool:
            mismatches = [name for name in pool.map(verify, sorted(FILES)) if name]
        if mismatches:
            return "critical", "checksum mismatch: " + ", ".join(mismatches)
        return "ok", f"v{manifest['version']}; 6/6 files verified"
    except (OSError, ValueError, TypeError) as err:
        return "critical", "update package unavailable or invalid (" + type(err).__name__ + ")"


def live(fetch, now):
    try:
        payload, cors = public_json(fetch, LIVE, timeout=48, origin=ORIGIN)
        markets = payload.get("markets")
        if (cors != ORIGIN or payload.get("status") != "ok"
                or payload.get("fetch_mode") != "live_request"
                or payload.get("analysis_mode") != "closed_candles_only"
                or not recent(payload.get("generated_at"), now(), 300)
                or not isinstance(markets, list)):
            return "critical", "live response status, origin, freshness or schema invalid"
        quotes = {}
        for market in markets:
            if not isinstance(market, dict):
                continue
            symbol, price = market.get("symbol"), market.get("price")
            if not isinstance(symbol, str) or symbol not in SYMBOLS or not number(price) or price <= 0:
                continue
            if symbol in quotes:
                return "critical", "duplicate watchlist symbol in live response"
            quotes[symbol] = market
        if not quotes:
            return "critical", "no verified BingX prices"
        at = now()
        def valid_analysis(row):
            h1, h4 = row.get("h1"), row.get("h4")
            return (isinstance(h1, dict) and isinstance(h4, dict)
                    and recent(row.get("closed_h1_at"), at, 110*60)
                    and recent(row.get("closed_h4_at"), at, 350*60)
                    and all(number(bar.get(key)) for bar in (h1, h4)
                            for key in ("ema20", "ema50", "rsi14"))
                    and number(h4.get("rvol")) and h4["rvol"] >= 0)
        analysis = sum(valid_analysis(row) for row in quotes.values())
        funding = sum(number(row.get("funding_rate")) for row in quotes.values())
        message = f"prices {len(quotes)}/7; H1/H4 + H4 RVOL {analysis}/7; funding {funding}/7"
        return ("ok" if len(quotes) == analysis == 7 else "warning"), message
    except (OSError, ValueError, TypeError) as err:
        return "critical", "BingX live feed unavailable or invalid (" + type(err).__name__ + ")"


def published_feed(fetch, path, limit, now):
    try:
        data, _ = public_json(fetch, BASE + path)
        stamp = data.get("generated_at")
        if data.get("status") != "ok" or not recent(stamp, now(), limit):
            return "warning", "unavailable or stale"
        # This verifies the export, not the completeness of its upstream calendar.
        if path == "us_events.json" and (data.get("error") or data.get("weekly_status") == "unavailable"):
            return "warning", "calendar upstream incomplete"
        return "ok", "export within age limit"
    except (OSError, ValueError, TypeError) as err:
        return "warning", "published feed unavailable (" + type(err).__name__ + ")"


def check(fetch=get, now=lambda: datetime.now(timezone.utc), expected=None):
    with ThreadPoolExecutor(max_workers=5) as pool:
        jobs = {"package": pool.submit(package, fetch, expected),
                "live_market": pool.submit(live, fetch, now)}
        for path, limit in (("market_snapshot.json", 35*60),
                            ("macro_research.json", 8*3600), ("us_events.json", 3*3600)):
            jobs[path] = pool.submit(published_feed, fetch, path, limit, now)
        return {key: dict(zip(("severity", "detail"), future.result()))
                for key, future in jobs.items()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--expected-manifest", type=Path)
    parser.add_argument("--attempts", type=int, choices=(1, 2), default=1)
    args = parser.parse_args()
    expected = json.loads(args.expected_manifest.read_text()) if args.expected_manifest else None
    for attempt in range(args.attempts):
        report = check(expected=expected)
        critical = any(result["severity"] == "critical" for result in report.values())
        if not critical or attempt == args.attempts - 1:
            break
        sleep(12)
    print(json.dumps(report, indent=2))
    return int(critical)


if __name__ == "__main__":
    raise SystemExit(main())
