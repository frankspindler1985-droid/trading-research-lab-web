from datetime import datetime, timedelta, timezone
from hashlib import sha256
import json
import unittest

from tools import check_dashboard_health as health


class DashboardHealth(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 4, 21, 0, tzinfo=timezone.utc)
        self.assets = {health.BASE + name: name.encode() for name in health.FILES}
        self.manifest = {"version":45,"files":{name:sha256(name.encode()).hexdigest() for name in health.FILES}}
        self.market = {"status":"ok","fetch_mode":"live_request","analysis_mode":"closed_candles_only",
                       "generated_at":self.now.isoformat(),"markets":[]}
        valid = {"ema20":1,"ema50":1,"rsi14":50,"rvol":1.2}
        for symbol in sorted(health.SYMBOLS):
            self.market["markets"].append({"symbol":symbol,"price":2.5,"h1":dict(valid),"h4":dict(valid),
                    "closed_h1_at":self.now.isoformat(),"closed_h4_at":self.now.isoformat(),"funding_rate":None})
        self.feeds = {name:{"status":"ok","generated_at":self.now.isoformat()} for name in
                      ("market_snapshot.json","macro_research.json","us_events.json")}
        self.origin = health.ORIGIN

    def fake_get(self,url,**kwargs):
        if url in self.assets:
            return self.assets[url], None
        if url == health.LIVE:
            self.assertEqual(kwargs.get("origin"),health.ORIGIN)
            return json.dumps(self.market).encode(),self.origin
        if url == health.BASE + "manifest.json":
            return json.dumps(self.manifest).encode(),None
        if url in {health.BASE + name for name in self.feeds}:
            return json.dumps(self.feeds[url.removeprefix(health.BASE)]).encode(),None
        self.fail("Unexpected URL: " + url)

    def verify(self,expected=None):
        return health.check(self.fake_get,lambda:self.now,expected=expected)

    def test_healthy_market_missing_funding_is_visible_without_an_outage(self):
        check=self.verify(expected=self.manifest)
        self.assertTrue(all(result["severity"]=="ok" for result in check.values()))
        self.assertIn("funding 0/7",check["live_market"]["detail"])

    def test_package_mismatch_is_critical(self):
        self.assets[health.BASE+"index.html"]=b"not the deployed HTML"
        check=self.verify()
        self.assertEqual(check["package"]["severity"],"critical")
        self.assertIn("index.html",check["package"]["detail"])

    def test_invalid_package_paths_are_not_fetched(self):
        self.manifest["files"]["../../other"]="0"*64
        self.assertEqual(self.verify()["package"]["severity"],"critical")

    def test_old_release_and_stale_live_are_critical(self):
        expected={"version":46,"files":self.manifest["files"]}
        self.market["generated_at"]=(self.now-timedelta(minutes=6)).isoformat()
        check=self.verify(expected)
        self.assertEqual(check["package"]["severity"],"critical")
        self.assertEqual(check["live_market"]["severity"],"critical")

    def test_bad_origin_is_critical(self):
        self.origin="https://invalid.example"
        self.assertEqual(self.verify()["live_market"]["severity"],"critical")

    def test_missing_market_or_invalid_bar_is_degraded(self):
        del self.market["markets"][0]
        self.market["markets"][0]["h4"]["rsi14"] = "missing"
        check=self.verify()
        self.assertEqual(check["live_market"]["severity"],"warning")
        self.assertIn("prices 6/7; H1/H4 + H4 RVOL 5/7",check["live_market"]["detail"])

    def test_fallback_staleness_is_a_warning_not_an_outage(self):
        self.feeds["market_snapshot.json"]["generated_at"]=(self.now-timedelta(minutes=36)).isoformat()
        check=self.verify()
        self.assertEqual(check["live_market"]["severity"],"ok")
        self.assertEqual(check["market_snapshot.json"]["severity"],"warning")


if __name__ == "__main__":
    unittest.main()
