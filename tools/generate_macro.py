#!/usr/bin/env python3
"""Verified macro context for the public futures scanner. Data, not unsourced narratives."""
import csv
import io
import zipfile
import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from xml.etree import ElementTree

FRED_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS2,DGS10,DFEDTARU,DTWEXBGS"
FED_RSS = "https://www.federalreserve.gov/feeds/press_monetary.xml"
SERIES = {
    "DGS2": "US-Staatsanleihe 2 Jahre (%)",
    "DGS10": "US-Staatsanleihe 10 Jahre (%)",
    "DFEDTARU": "Fed-Leitzins-Zielkorridor: Obergrenze (%)",
    "DTWEXBGS": "Breiter handelsgewichteter US-Dollar-Index",
}

def download(url):
    req = urllib.request.Request(url, headers={
        "User-Agent": "TradingDashboardResearch/1.0",
        "Accept": "text/csv,application/rss+xml,application/xml,text/xml;q=0.8"})
    with urllib.request.urlopen(req, timeout=14) as res:
        if res.status != 200:
            raise RuntimeError(f"HTTP {res.status}")
        return res.read(1400000)

def parse_fred(data):
    # FRED sometimes ZIP-packages multiple frequencies into separate CSV files
    # even when the graph download path ends in .csv. Do not decode ZIP as text.
    if data.startswith(b"PK\\x03\\x04"):
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            members = [name for name in archive.namelist() if name.lower().endswith(".csv")]
            if not members or len(members) > 30:
                raise ValueError("Unexpected FRED archive layout")
            rows_by_date = {}
            for name in members:
                if archive.getinfo(name).file_size > 3000000:
                    raise ValueError("FRED archive member oversized")
                chunk = archive.read(name).decode("utf-8-sig")
                for row in csv.DictReader(io.StringIO(chunk)):
                    date = row.get("observation_date") or row.get("DATE") or ""
                    merged = rows_by_date.setdefault(date, {"observation_date": date})
                    for key in SERIES:
                        if row.get(key) not in (None, ""):
                            merged[key] = row[key]
            rows = list(rows_by_date.values())
    else:
        rows = list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))
    out = {}
    today = datetime.now(timezone.utc).date()
    for key, title in SERIES.items():
        valid = []
        for row in rows:
            date = row.get("observation_date") or row.get("DATE") or ""
            try:
                dt = datetime.strptime(date, "%Y-%m-%d").date()
                value = float(row.get(key) or "")
                if 0 <= (today - dt).days <= 90 and abs(value) < 10000:
                    valid.append((dt.isoformat(), value))
            except (TypeError, ValueError):
                continue
        if not valid:
            continue
        latest = valid[-1]
        previous = valid[max(0, len(valid)-6)]
        if (today - datetime.strptime(latest[0], "%Y-%m-%d").date()).days > 14:
            continue
        out[key] = {"label":title, "value":latest[1], "date":latest[0],
                    "change_5_observations":round(latest[1]-previous[1], 4),
                    "previous_date":previous[0],
                    "source": "FRED / Federal Reserve Bank of St. Louis",
                    "source_url":f"https://fred.stlouisfed.org/series/{key}"}
    return out

def parse_fed(data):
    root=ElementTree.fromstring(data)
    items=[]
    for item in root.findall(".//item")[:20]:
        title=(item.findtext("title") or "").strip()
        link=(item.findtext("link") or "").strip()
        published=(item.findtext("pubDate") or "").strip()
        if not title or not link.startswith("https://www.federalreserve.gov/"):
            continue
        items.append({"title":title[:170], "url":link, "published":published,
                      "source": "Federal Reserve / offizielle Pressemitteilung"})
    return items[:5]

def main():
    report={"generated_at":datetime.now(timezone.utc).isoformat(),
            "policy_tone":"unverified", "policy_tone_note":"Hawkish/dovish wird ohne geprüftes Originalzitat und Erwartungsvergleich nicht klassifiziert.",
            "series":{}, "fed_releases":[], "sources_ok":[], "sources_failed":[]}
    try:
        report["series"]=parse_fred(download(FRED_URL))
        if report["series"]:
            report["sources_ok"].append("FRED")
        else:
            report["sources_failed"].append("FRED: keine ausreichend aktuellen Werte")
    except Exception as exc:
        report["sources_failed"].append("FRED: "+str(exc)[:100])
    try:
        report["fed_releases"]=parse_fed(download(FED_RSS))
        if report["fed_releases"]:
            report["sources_ok"].append("Federal Reserve RSS")
        else:
            report["sources_failed"].append("Federal Reserve RSS: leer")
    except Exception as exc:
        report["sources_failed"].append("Federal Reserve RSS: "+str(exc)[:100])
    report["status"]="ok" if report["sources_ok"] else "unavailable"
    Path("macro_research.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Macro research:",report["status"],"series",len(report["series"]),"Fed notices",len(report["fed_releases"]),"errors",report["sources_failed"])
if __name__=="__main__":
    main()
