#!/usr/bin/env python3
"""Public read-only market/calendar data snapshot. Never uses personal Binance/BingX credentials."""
from datetime import datetime, timezone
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
    if latest_timestamp < (now_ms - (interval_ms + 2 * 3600000)) or latest_timestamp > now_ms:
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


markets, errors = [], []
for sym in SYMBOLS:
    try:
        h1_data = candles(sym, "1h")
        h1 = h1_data["closes"]
        time.sleep(1.2)  # BingX klines endpoint: at most 1 req/s per IP
        h4_data = candles(sym, "4h")
        h4 = h4_data["closes"]
        price = h1_data["latest_price"] or h1[-1]
        change24 = (price / h1[-24] - 1) * 100 if len(h1) >= 24 else None
        markets.append({
            "symbol": sym, "price": price, "price_source": "BingX latest available 1h candle close (may be forming)",
            "change24h": round(change24, 3) if change24 is not None else None,
            "h1": indicators(h1), "h4": indicators(h4), "closed_h1_at": h1_data["last_closed_at"], "closed_h4_at": h4_data["last_closed_at"],
            "analysis_mode": "closed_candles_only", "source": "BingX public perpetual klines"
        })
    except Exception as exc:
        errors.append({"symbol": sym, "error": str(exc)[:140]})
    time.sleep(1.2)
Path("market_snapshot.json").write_text(json.dumps({
    "generated_at": NOW, "markets": markets, "errors": errors,
    "status": "ok" if markets else "unavailable", "source": "BingX public market API", "analysis_mode": "closed_candles_only"
}, ensure_ascii=False), encoding="utf-8")
print("BingX verified markets:", len(markets), "errors:", len(errors))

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
    status, calendar_error = "ok", ""
except Exception as exc:
    events, status, calendar_error = [], "unavailable", str(exc)[:180]
Path("us_events.json").write_text(json.dumps({
    "generated_at": NOW, "status": status, "events": events,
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
