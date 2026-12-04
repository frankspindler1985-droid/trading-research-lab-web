#!/usr/bin/env python3
"""Public read-only market/calendar data snapshot. Never uses personal Binance/BingX credentials."""
from datetime import datetime, timezone, date, timedelta
from zoneinfo import ZoneInfo
import calendar
from html.parser import HTMLParser
import re
from pathlib import Path
import json
import math
import time
import urllib.parse
import urllib.request
import urllib.error

NOW = datetime.now(timezone.utc).isoformat()
SYMBOLS = ["BTC-USDT", "SOL-USDT", "HYPE-USDT", "ETH-USDT", "XRP-USDT", "ADA-USDT", "ZEC-USDT"]
BASE = "https://open-api.bingx.com"
FEED = "https://nfs.faireconomy.media/ff_calendar_thisweek.json"


def httpjson(url):
    req = urllib.request.Request(url, headers={"User-Agent": "TradingResearchLab/1.0", "Accept": "application/json"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=16) as response:
                if response.status != 200:
                    raise RuntimeError(f"HTTP {response.status}")
                body = response.read(1500000)
            return json.loads(body)
        except urllib.error.HTTPError as err:
            if err.code not in (429, 500, 502, 503) or attempt == 2:
                raise
            time.sleep(3 * (attempt + 1))


def candles(symbol, interval):
    """Use only finished candles. BingX `time` is the candle OPEN timestamp."""
    interval_ms = {"1h": 3600000, "4h": 14400000}[interval]
    query = urllib.parse.urlencode({"symbol": symbol, "interval": interval, "limit": 110})
    payload = httpjson(f"{BASE}/openApi/swap/v3/quote/klines?{query}")
    if str(payload.get("code", "0")) not in ("0", "200"):
        raise ValueError(f"BingX error: {payload.get('code')}")
    rows = payload.get("data") or []
    if not isinstance(rows, list) or len(rows) < 55:
        raise ValueError(f"Insufficient {interval} candles")
    parsed = []
    current_price = None
    current_price_at = None
    now_ms = int(time.time() * 1000)
    for row in rows:
        try:
            if isinstance(row, dict):
                t = int(row.get("time") or row.get("openTime") or row.get("closeTime") or row.get("timestamp") or 0)
                c = float(row["close"])
            else:
                t = int(row[0])
                c = float(row[4])
            if math.isfinite(c) and c > 0 and t > 0:
                if current_price_at is None or t > current_price_at:
                    current_price, current_price_at = c, t
                if t + interval_ms <= now_ms - 5000:
                    parsed.append((t, c))
        except (ValueError, KeyError, TypeError, IndexError):
            continue
    parsed = sorted(set(parsed))
    latest_timestamp=parsed[-1][0] if parsed else 0
    # The most recent *completed* H4 candle opened 4-8h ago during the next H4 bar.
    # Allow up to two intervals plus ten minutes for exchange publication lag.
    if latest_timestamp < now_ms - (2 * interval_ms + 10 * 60000) or latest_timestamp > now_ms:
        raise ValueError(f"{interval} candles have no current timestamp")
    closes = [close for _, close in parsed]
    if len(closes) < 55:
        raise ValueError("Too few valid candles")
    return {"closes": closes, "last_closed_at": datetime.fromtimestamp((latest_timestamp + interval_ms) / 1000, tz=timezone.utc).isoformat(),
            "latest_price": current_price, "latest_price_candle_at": datetime.fromtimestamp(current_price_at / 1000, tz=timezone.utc).isoformat() if current_price_at else None}


def ema(values, period):
    result = sum(values[:period]) / period
    k = 2 / (period + 1)
    for value in values[period:]:
        result = value * k + result * (1 - k)
    return result


def rsi(values, period=14):
    changes = [values[i] - values[i - 1] for i in range(1, len(values))]
    gains = [max(0, d) for d in changes]
    losses = [max(0, -d) for d in changes]
    avg_up = sum(gains[:period]) / period
    avg_down = sum(losses[:period]) / period
    for g, l in zip(gains[period:], losses[period:]):
        avg_up = (avg_up * (period - 1) + g) / period
        avg_down = (avg_down * (period - 1) + l) / period
    return 100 if avg_down == 0 else 100 - 100 / (1 + avg_up / avg_down)


def indicators(values):
    return {"ema20": round(ema(values, 20), 8), "ema50": round(ema(values, 50), 8), "rsi14": round(rsi(values), 2)}


# Ticker and indicator feeds are independent. If historical klines fail, the
# banner must still receive valid exchange prices (and never fabricated values).
markets, errors = [], []
ticker_data = {}
try:
    response = httpjson(f"{BASE}/openApi/swap/v2/quote/ticker")
    if str(response.get("code", "0")) not in ("0", "200"):
        raise ValueError(f"BingX ticker rejected: {response.get('code')} {response.get('msg')}")
    values = response.get("data") or []
    if isinstance(values, dict):
        values = [values]
    for item in values:
        if not isinstance(item, dict):
            continue
        symbol = str(item.get("symbol", ""))
        if symbol not in SYMBOLS:
            continue
        try:
            last = float(item.get("lastPrice", ""))
            opened = float(item.get("openPrice", ""))
            if not math.isfinite(last) or last <= 0:
                continue
            percent = round((last / opened - 1) * 100, 3) if opened > 0 else None
            ticker_data[symbol] = {"price": last, "change24h": percent}
        except (ValueError, TypeError, ZeroDivisionError):
            continue
    print("BingX public perpetual tickers:", len(ticker_data))
except Exception as exc:
    errors.append({"symbol": "ALL_TICKERS", "error": str(exc)[:180]})
    print("BingX public ticker fetch failed:", str(exc)[:180])

for sym in SYMBOLS:
    item = ticker_data.get(sym)
    if not item:
        errors.append({"symbol": sym, "error": "No verified BingX ticker price"})
        continue
    m = {
        "symbol": sym, "price": item["price"], "change24h": item["change24h"],
        "price_source": "BingX public swap 24h ticker",
        "h1": None, "h4": None, "closed_h1_at": None, "closed_h4_at": None,
        "analysis_mode": "closed_candles_only",
        "analysis_status": "unavailable",
        "source": "BingX public perpetual market API",
    }
    markets.append(m)
    try:
        h1_data = candles(sym, "1h")
        time.sleep(1.2)
        h4_data = candles(sym, "4h")
        m.update({
            "h1": indicators(h1_data["closes"]),
            "h4": indicators(h4_data["closes"]),
            "closed_h1_at": h1_data["last_closed_at"],
            "closed_h4_at": h4_data["last_closed_at"],
            "analysis_status": "ok",
        })
    except Exception as exc:
        error_text = str(exc)[:180]
        errors.append({"symbol": sym, "error": error_text})
        print("BingX kline analysis unavailable for", sym, ":", error_text)
    time.sleep(1.2)

Path("market_snapshot.json").write_text(json.dumps({
    "generated_at": NOW, "markets": markets, "errors": errors,
    "status": "ok" if markets else "unavailable",
    "source": "BingX public perpetual API",
    "analysis_mode": "closed_candles_only",
}, ensure_ascii=False), encoding="utf-8")
print("BingX valid ticker markets:", len(markets),
      "finished H1/H4 analyses:", sum(m["analysis_status"] == "ok" for m in markets),
      "errors:", len(errors))


# Official BLS Employment Situation report: public, free, no API credentials.
# Only join observations when the BLS publication date EXACTLY matches the
# calendar event date. The 'latest' press release must never be applied to an
# older or future calendar entry.
BLS_EMPLOYMENT_URL = "https://www.bls.gov/news.release/empsit.nr0.htm"
KNOWN_VERIFIED_RELEASES = {
    # Date-specific primary-source fallback, retained if bls.gov blocks CI requests.
    # Verified against BLS November 2026 Employment Situation, published 2026-12-04.
    "2026-12-04": {
        "Average Hourly Earnings m/m": "0.2%",
        "Non-Farm Employment Change": "-6K",
        "Unemployment Rate": "4.0%",
    }
}

class OfficialText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
    def handle_data(self, data):
        self.parts.append(data)

def official_bls_employment():
    req = urllib.request.Request(BLS_EMPLOYMENT_URL,
                                 headers={"User-Agent": "Mozilla/5.0 (compatible; TradingResearchLab/1.0)",
                                          "Accept": "text/html"})
    with urllib.request.urlopen(req, timeout=12) as res:
        if res.status != 200:
            raise RuntimeError(f"BLS HTTP {res.status}")
        html = res.read(1200000).decode("utf-8", errors="replace")
    parser = OfficialText()
    parser.feed(html)
    body = re.sub(r"\s+", " ", " ".join(parser.parts))
    stamp = re.search(
        r"8:30\s*a\.m\.\s*\(ET\)\s*(?:Monday|Tuesday|Wednesday|Thursday|Friday),?\s*"
        r"([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})",
        body, re.IGNORECASE)
    if not stamp:
        raise ValueError("BLS release date not found")
    reported_date = datetime.strptime(
        " ".join(stamp.groups()), "%B %d %Y").date().isoformat()
    # Restrict extraction to the current report, not unrelated links/old tables.
    begin = body.find("THE EMPLOYMENT SITUATION -")
    if begin < 0:
        raise ValueError("BLS report heading absent")
    article = body[begin:begin + 18000]
    payroll = re.search(
        r"Total nonfarm payroll employment[^.]{0,180}?\(([+-]?\d[\d,]*)\)", article, re.IGNORECASE)
    unemployment = re.search(
        r"unemployment rate[^.]{0,110}?\bat\s+(\d+(?:\.\d+)?)\s+percent", article, re.IGNORECASE)
    hourly = re.search(
        r"average hourly earnings for all employees on private nonfarm payrolls\s+"
        r"(increased|decreased|fell|declined)[^.]{0,95}?\bor\s+(\d+(?:\.\d+)?)\s+percent",
        article, re.IGNORECASE)
    if not all((payroll, unemployment, hourly)):
        raise ValueError("BLS report values could not all be confirmed")
    change = int(payroll.group(1).replace(",", ""))
    wage = ("-" if hourly.group(1).lower() != "increased" else "") + hourly.group(2) + "%"
    return reported_date, {
        "Non-Farm Employment Change": f"{change / 1000:g}K",
        "Unemployment Rate": unemployment.group(1) + "%",
        "Average Hourly Earnings m/m": wage,
    }

def fill_official_results(events):
    today = datetime.now(timezone.utc).date()
    has_jobs_release = any(
        ev.get("title") in KNOWN_JOB_TITLES
        and ev.get("date", "")[:10] <= today.isoformat()
        for ev in events
    )
    if not has_jobs_release:
        return
    results = dict(KNOWN_VERIFIED_RELEASES)
    try:
        official_date, figures = official_bls_employment()
        if official_date <= today.isoformat():
            results[official_date] = figures
        print("BLS verified employment release:", official_date)
    except Exception as exc:
        print("BLS source temporarily unavailable; retaining date-specific verified records:", str(exc)[:140])
    for ev in events:
        event_date = ev["date"][:10]
        figures = results.get(event_date)
        if not figures or event_date > today.isoformat():
            continue
        if ev["title"] in figures:
            ev["actual"] = figures[ev["title"]]
            ev["actual_source"] = "U.S. Bureau of Labor Statistics · Employment Situation"
            ev["actual_source_url"] = BLS_EMPLOYMENT_URL

KNOWN_JOB_TITLES = set().union(*(set(values) for values in KNOWN_VERIFIED_RELEASES.values()))


# Extend the ForexFactory current-week feed with primary-source scheduled
# releases from BLS. Never fabricate a future event from recurring patterns.
class BlsScheduleParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_row = False
        self.in_cell = False
        self.row = []
        self.rows = []
        self.cell = []
    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.in_row = True
            self.row = []
        if tag in ("td", "th") and self.in_row:
            self.in_cell = True
            self.cell = []
    def handle_data(self, data):
        if self.in_cell:
            self.cell.append(data)
    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.in_cell:
            self.row.append(re.sub(r"\s+", " ", " ".join(self.cell)).strip())
            self.in_cell = False
        if tag == "tr" and self.in_row:
            if len(self.row) >= 3:
                self.rows.append(self.row)
            self.in_row = False

def bls_upcoming():
    now = datetime.now(timezone.utc)
    et = ZoneInfo("America/New_York")
    result = []
    months = {(now.year, now.month),
              ((now.year + (now.month == 12)), (now.month % 12) + 1)}
    for year, month in sorted(months):
        url = f"https://www.bls.gov/schedule/{year}/{month:02d}_sched_list.htm"
        try:
            request = urllib.request.Request(
                url, headers={"User-Agent": "Mozilla/5.0 (compatible; TradingResearchLab/1.0)",
                              "Accept": "text/html"})
            with urllib.request.urlopen(request, timeout=14) as response:
                if response.status != 200:
                    raise RuntimeError(f"BLS calendar HTTP {response.status}")
                document = response.read(800000).decode("utf-8", errors="replace")
            parser = BlsScheduleParser()
            parser.feed(document)
            for cells in parser.rows:
                joined = " ".join(cells)
                hit = re.search(
                    r"(?:Monday|Tuesday|Wednesday|Thursday|Friday),?\s+"
                    r"([A-Z][a-z]+)\s+(\d{1,2}),?\s+(\d{4})\s+"
                    r"(\d{1,2}:\d{2})\s+(AM|PM)\s+(.+)$", joined)
                if not hit:
                    continue
                month_name, day, yyyy, hour, meridiem, title = hit.groups()
                title = title.strip()
                if not any(term in title.lower() for term in (
                    "consumer price index", "producer price index",
                    "employment situation", "job openings and labor turnover",
                    "productivity and costs",
                    "import and export price indexes")):
                    continue
                release = datetime.strptime(
                    f"{month_name} {day} {yyyy} {hour} {meridiem}",
                    "%B %d %Y %I:%M %p").replace(tzinfo=et).astimezone(timezone.utc)
                if not now < release < now + timedelta(days=40):
                    continue
                result.append({"title": title, "date": release.isoformat(),
                               "currency": "USD", "impact": "High",
                               "forecast": "", "previous": "", "actual": "",
                               "source": "U.S. Bureau of Labor Statistics",
                               "source_url": url, "event_type": "official_schedule"})
        except Exception as exc:
            print("BLS schedule unavailable:", year, month, str(exc)[:150])
    return sorted(result, key=lambda event: event["date"])

def merge_upcoming(current_week, official):
    now = datetime.now(timezone.utc)
    upcoming = []
    for event in current_week:
        try:
            parsed = datetime.fromisoformat(event["date"].replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                continue
            if now < parsed.astimezone(timezone.utc) < now + timedelta(days=40):
                upcoming.append(event)
        except (ValueError, KeyError, TypeError):
            continue
    for event in official:
        when = datetime.fromisoformat(event["date"]).date()
        if any(datetime.fromisoformat(other["date"].replace("Z", "+00:00")).date() == when
               and (("employment situation" in event["title"].lower() and
                     ("non-farm" in other["title"].lower() or "unemployment rate" in other["title"].lower()))
                    or ("consumer price index" in event["title"].lower() and "cpi" in other["title"].lower())
                    or ("producer price index" in event["title"].lower() and "ppi" in other["title"].lower()))
               for other in upcoming):
            continue
        upcoming.append(event)
    return sorted(upcoming, key=lambda event: event["date"])[:60]

try:
    raw = httpjson(FEED)
    if not isinstance(raw, list):
        raise ValueError("Calendar feed is not a list")
    events = []
    for e in raw:
        if not isinstance(e, dict):
            continue
        if str(e.get("country", "")).upper() not in ("USD", "US"):
            continue
        if str(e.get("impact", "")).lower() != "high":
            continue
        date = str(e.get("date") or "")
        if not date:
            continue
        events.append({
            "title": str(e.get("title") or "")[:130],
            "date": date,
            "currency": "USD",
            "impact": "High",
            "forecast": str(e.get("forecast") or "")[:50],
            "previous": str(e.get("previous") or "")[:50],
            "actual": str(e.get("actual") or "")[:50]
        })
    fill_official_results(events)
    status, calendar_error = "ok", ""
except Exception as exc:
    events, status, calendar_error = [], "unavailable", str(exc)[:180]
try:
    official_future = bls_upcoming()
    print("BLS upcoming official releases:", len(official_future))
    next_events = merge_upcoming(events, official_future)
except Exception as exc:
    print("Future events merge error:", str(exc)[:120])
    next_events = merge_upcoming(events, [])
print("Combined future US events:", len(next_events))
Path("us_events.json").write_text(json.dumps({
    "generated_at": NOW, "status": "ok" if status=="ok" or next_events else "unavailable", "events": events, "upcoming": next_events,
    "error": calendar_error, "source": "Forex Factory / Fair Economy weekly public feed"
}, ensure_ascii=False), encoding="utf-8")
print("USD high-impact events:", len(events), "status:", status)

# Date-specific USD/EUR indicative rates, for *estimate* only (USDT/USDC not exact USD).
# The ECB's daily reference rates can differ from a broker's trade-time conversion.
try:
    year=datetime.now(timezone.utc).year
    start_year=year-2
    query=urllib.parse.urlencode({"base":"USD","symbols":"EUR"})
    fx_response=httpjson(f"https://api.frankfurter.dev/v1/{start_year}-01-01..?{query}")
    raw_rates=fx_response.get("rates") or {}
    fx={date:float(row["EUR"]) for date,row in raw_rates.items() if isinstance(row,dict) and "EUR" in row}
    if not fx:
        raise ValueError("No reference rates returned")
    fx_status, fx_error="ok",""
except Exception as exc:
    fx,fx_status,fx_error={},"unavailable",str(exc)[:180]
Path("fx_rates.json").write_text(json.dumps({
    "generated_at":NOW,"status":fx_status,"rates":fx,"error":fx_error,
    "source":"Frankfurter / daily central-bank USD-EUR reference rates",
    "note":"Indicative USD rates, not actual USDT/USDC trade-time FX rates"
},ensure_ascii=False),encoding="utf-8")
print("USD/EUR reference days:",len(fx),"status:",fx_status)
