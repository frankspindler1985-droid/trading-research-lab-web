"""Offline Chromium checks. Requires Python Playwright and a Chromium executable."""
import json
import os
import re
from pathlib import Path
import shutil
import unittest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT if (ROOT / 'index.html').exists() else ROOT / 'app/src/main/assets'
ORIGIN = 'http://localhost:3000/'
ORDER_KEY = 'trading-lab-exchange-orders-v1'
LEDGER_KEY = 'trading-lab-futures-ledger-v1'
ORDERS = ('Order No.,Time(Asia/Shanghai),Pair,Type,Fee,Fee Coin,Realized PNL,Quote Asset\n'
          + '1,2026-01-01 03:00:00,BTC-USDT,Close Long,-2,USDT,1,USDT\n' * 2)
LEDGER = ('Time(Asia/Shanghai),type,Details,Amount,Assets,Futures\n'
          '2026-01-01 03:00:00,Trading fee,fee,-2,USDT,BTC-USDT\n')

class Dashboard(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
    def setUp(self):
        self.page = self.browser.new_page(viewport={'width':390,'height':844}, service_workers='block')
        self.addCleanup(self.page.context.close)
        self.errors = []
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.on('dialog', lambda d: d.accept())
        self.page.route_web_socket('**/*', lambda ws: None)
        def route(req):
            name = req.request.url.removeprefix(ORIGIN)
            if '/' not in name and (ASSETS / name).is_file():
                req.fulfill(path=ASSETS / name)
            else:
                req.fulfill(status=503, body='offline')
        self.page.route('**/*', route)
        self.page.goto(ORIGIN+'index.html')
    def put(self, selector, text):
        self.page.locator(selector).set_input_files({'name':'test.csv','mimeType':'text/csv','buffer':text.encode()})
        self.page.wait_for_function("s => !document.querySelector(s).value", arg=selector)
    def rows(self, key):
        return json.loads(self.page.evaluate('k => localStorage.getItem(k)',key) or '[]')
    def test_journal_starts_and_backup_button_works(self):
        self.assertEqual(self.errors, [])
        self.assertEqual(self.page.locator('#metricAssets').text_content(), '4')
        with self.page.expect_download():
            self.page.locator('#export').dispatch_event('click')
    def test_order_duplicates_and_net_wins(self):
        self.put('#exchangeCSV', ORDERS)
        self.assertEqual(len(self.rows(ORDER_KEY)),1)
        self.assertIn('0.0',self.page.locator('#exchangePairs').inner_text())
    def test_storage_failure_is_retryable(self):
        self.page.evaluate("""() => {window.originalSet = Storage.prototype.setItem;
          Storage.prototype.setItem = function(k,v) {
            if(k.includes('orders') || k.includes('ledger')) throw Error('quota');
            originalSet.call(this,k,v);
          }}""")
        self.put('#exchangeCSV',ORDERS)
        self.put('#ledgerCSV',LEDGER)
        self.page.evaluate('() => {Storage.prototype.setItem = originalSet}')
        self.put('#exchangeCSV',ORDERS)
        self.put('#ledgerCSV',LEDGER)
        self.assertEqual(len(self.rows(ORDER_KEY)),1)
        self.assertEqual(len(self.rows(LEDGER_KEY)),1)
    def test_backup_round_trip_and_legacy_import(self):
        self.put('#ledgerCSV',LEDGER)
        with self.page.expect_download() as downloaded:
            self.page.locator('#export').dispatch_event('click')
        raw=Path(downloaded.value.path()).read_bytes()
        backup=json.loads(raw)
        self.assertEqual(len(backup['ledger']),1)
        self.assertNotIn('trl-cloud-session-v1',backup)
        self.page.evaluate('localStorage.clear()')
        with self.page.expect_navigation(wait_until='load'):
            self.page.locator('#importfile').set_input_files({'name':'test.json','mimeType':'application/json','buffer':raw})
        self.page.wait_for_function("key=>JSON.parse(localStorage.getItem(key)||'[]').length===1",arg=LEDGER_KEY)
        legacy={key:backup[key] for key in ('assets','events','trades')}
        legacy['version']=1
        with self.page.expect_navigation(wait_until='load'):
            self.page.locator('#importfile').set_input_files({'name':'legacy.json','mimeType':'application/json','buffer':json.dumps(legacy).encode()})
        self.page.wait_for_function("key=>!!localStorage.getItem(key)",arg='trading-research-lab-v1')
        self.assertEqual(len(self.rows(LEDGER_KEY)),1)
    def test_ledger_overlap_retains_occurrences(self):
        self.put('#ledgerCSV',LEDGER)
        self.put('#ledgerCSV',LEDGER+LEDGER.splitlines(keepends=True)[1])
        self.assertEqual(len(self.rows(LEDGER_KEY)),2)
    def test_bad_amount_and_malformed_backup_leave_existing_data(self):
        self.put('#ledgerCSV',LEDGER)
        self.put('#ledgerCSV',LEDGER.replace(',-2,',',,'))
        before=self.rows(LEDGER_KEY)
        self.assertEqual(len(before),1)
        bad={'version':2,'assets':[],'events':[],'trades':[],'orders':[],'ledger':[{}],'metrics':{}}
        self.page.locator('#importfile').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':json.dumps(bad).encode()})
        self.page.wait_for_function("!document.querySelector('#importfile').value")
        self.assertEqual(self.rows(LEDGER_KEY),before)
    def test_snapshot_cannot_replace_live_quote(self):
        self.page.add_init_script("""class FeedSocket {
          static OPEN=1;
          constructor(){this.readyState=1;window.testSocket=this;setTimeout(()=>this.onopen?.(),0)}
          send(){} close(){this.readyState=3}
        } window.WebSocket=FeedSocket;""")
        self.page.route('**/market_snapshot.json*',lambda route: route.fulfill(json={
            'status':'ok','analysis_mode':'closed_candles_only','generated_at':self.now(),
            'markets':[{'symbol':'BTC-USDT','price':10,'change24h':None}]}))
        self.page.reload()
        price=self.page.locator('.tickerCoin[data-symbol="BTC-USDT"] .tickerPrice').first
        self.page.wait_for_function("document.querySelector('.tickerPrice')?.textContent.includes('10,00')")
        self.assertEqual(self.page.locator('.tickerCoin em').first.text_content(),'–')
        self.page.evaluate("""() => testSocket.onmessage({data:JSON.stringify({dataType:'BTC-USDT@ticker',data:{c:'20',P:'2',E:Date.now()}})})""")
        with self.page.expect_response('**/market_snapshot.json*'):
            self.page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        self.assertIn('20,00',price.text_content())
        self.page.evaluate("""() => testSocket.onmessage({data:JSON.stringify({dataType:'BTC-USDT@ticker',data:{c:'15',P:'1',E:Date.now()-40000}})})""")
        self.assertIn('20,00',price.text_content())

    @staticmethod
    def now():
        from datetime import datetime,timezone
        return datetime.now(timezone.utc).isoformat()

    def test_calendar_refresh_uses_current_rows(self):
        from datetime import datetime,timedelta,timezone
        batch=0
        def calendar(route):
            nonlocal batch
            batch+=1
            date=(datetime.now(timezone.utc)+timedelta(days=1)).isoformat()
            items=[{'date':date,'currency':'USD','impact':'High','title':f'Batch {batch} / {i}'} for i in range(7)]
            route.fulfill(json={'status':'ok','weekly_status':'unavailable','generated_at':self.now(),'events':[],'upcoming':items})
        self.page.route('**/us_events.json*',calendar)
        self.page.locator('#labTab-calendar').click()
        self.page.wait_for_selector('.econUpcomingRow')
        self.page.locator('#labTab-calendar').click()
        self.page.wait_for_function("document.querySelector('#econUpcoming')?.textContent.includes('Batch 2')")
        self.page.locator('#econShowAll').click()
        self.assertEqual(self.page.locator('.econUpcomingRow').count(),7)
        self.assertIn('Batch 2 / 6',self.page.locator('#econUpcoming').inner_text())
        self.assertIn('teilweise',self.page.locator('#econCalendar').inner_text())

    def test_stale_calendar_keeps_future_events_with_age_warning(self):
        from datetime import datetime, timedelta, timezone
        now = datetime.now(timezone.utc)
        slot = {"currency": "USD", "impact": "High"}
        self.page.route("**/us_events.json*", lambda route: route.fulfill(json={
            "status": "ok", "weekly_status": "ok",
            "generated_at": (now - timedelta(hours=4)).isoformat(),
            "upcoming": [{**slot, "date": (now + timedelta(days=2)).isoformat(), "title": "Scheduled FOMC"}],
            "events": [{**slot, "date": now.isoformat(), "title": "Stale result", "actual": "99"}],
        }))
        self.page.locator("#labTab-calendar").click()
        self.page.wait_for_selector(".econUpcomingRow")
        self.assertIn("Scheduled FOMC", self.page.locator("#econUpcoming").inner_text())
        self.assertIn("nicht aktuell", self.page.locator("#econCalendar").inner_text())
        self.assertNotIn("Stale result", self.page.locator("#econCalendar").inner_text())

    def test_unavailable_calendar_does_not_claim_there_are_no_events(self):
        self.page.route("**/us_events.json*", lambda route: route.fulfill(status=503, body="offline"))
        self.page.locator("#labTab-calendar").click()
        self.page.wait_for_function(
            "document.querySelector('#econUpcoming')?.textContent.includes('nicht verlässlich prüfbar')"
        )
        self.assertIn("nicht verfügbar", self.page.locator("#econCalendar").inner_text())

    def test_confirmed_cloud_download_rolls_back_on_quota(self):
        self.put('#ledgerCSV',LEDGER)
        self.page.evaluate("""() => {
          const set=Storage.prototype.setItem;
          Storage.prototype.setItem=function(k,v){
            if(k.includes('ledger'))throw Error('quota');
            set.call(this,k,v);
          };
        }""")
        with self.assertRaisesRegex(Exception,'quota'):
            self.page.evaluate("() => storeDocuments({orders:[],ledger:[]})")
        self.assertIsNone(self.page.evaluate('key=>localStorage.getItem(key)',ORDER_KEY))
        self.assertEqual(len(self.rows(LEDGER_KEY)),1)

    def test_berlin_year_boundary_and_fees(self):
        self.put('#ledgerCSV',LEDGER.replace('2026-01-01','2027-01-01'))
        self.page.locator('#labTab-taxes').click()
        self.page.locator('#pTaxYear').select_option('2026')
        self.assertTrue(self.page.locator('#pTaxApply').is_enabled())
        self.assertIn('Verlust',self.page.locator('#pTaxPreview').text_content())
        self.page.locator('#pTaxYear').select_option('2027')
        self.assertFalse(self.page.locator('#pTaxApply').is_enabled())
    def test_project_change_discards_old_session(self):
        self.page.evaluate("""() => {
         sessionStorage.setItem('trl-cloud-session-v1',JSON.stringify({access_token:'test-session',expires_at:Date.now()+3600000}));
         localStorage.setItem('trl-cloud-ws-v1','test-workspace');
        }""")
        self.page.reload()
        self.page.locator('#openSettings').click()
        self.page.locator('#labCloudPanel details summary').click()
        self.page.locator('#cUrl').fill('https://audit-fixture.supabase.co')
        self.page.locator('#cKey').fill('sb_publishable_testfixture')
        self.page.locator('#cCfg').click()
        self.assertIsNone(self.page.evaluate("sessionStorage.getItem('trl-cloud-session-v1')"))
        self.assertIsNone(self.page.evaluate("localStorage.getItem('trl-cloud-ws-v1')"))
        self.page.reload()
        self.assertEqual(self.page.locator('#cUrl').input_value(),'https://audit-fixture.supabase.co')

    def test_year_switch_preserves_manual_tax_inputs(self):
        self.page.locator('#labTab-taxes').click()
        self.page.locator('#taxCapital').fill('725')
        self.page.locator('#taxYear').select_option('2027')
        self.assertEqual(self.page.locator('#taxCapital').input_value(),'0')
        self.page.locator('#taxCapital').fill('80')
        self.page.locator('#taxYear').select_option('2026')
        self.assertEqual(self.page.locator('#taxCapital').input_value(),'725')

    def test_automatic_trigger_zones_run_without_user_input(self):
        from datetime import datetime, timezone
        from urllib.parse import parse_qs,urlsplit
        from playwright.sync_api import expect
        self.page.set_viewport_size({"width": 320, "height": 800})
        now = datetime(2026, 12, 7, 11, 30, 20, tzinfo=timezone.utc)
        self.page.clock.set_fixed_time(now)
        end = int(now.timestamp()*1000)//300000*300000
        def respond(route):
            symbol=parse_qs(urlsplit(route.request.url).query)["m5"][0]
            if symbol=="HYPE-USDT":
                route.fulfill(status=503,body="offline")
                return
            bars=[{"time":end-(72-i)*300000,"open":100.2,"high":100.3,"low":100.14,"close":100.2} for i in range(72)]
            if symbol=="BTC-USDT":
                bars[-1]["low"]=100.12  # Hits the upper FVG edge, not the block.
            if symbol=="NCSKNVDA2USD-USDT":
                bars[-1]["low"]=100.03  # Both edges in one closed M5 bar.
            def frame(step):
                close_at = (end // step)*step
                result=[{"time":close_at-(60-i)*step,"open":100.3,"high":100.8,"low":100.1,"close":100.4,"volume":10} for i in range(60)]
                if symbol in ("BTC-USDT","NCSKNVDA2USD-USDT","ETH-USDT") and step==14400000:
                    result[-5]["high"]=100.9
                    result[-2]["volume"]=25
                    for b,(o,h,l,c) in zip(result[-3:],[(100.05,100.05,99.7,100),(100.4,101.4,100.25,101.15),(101.15,101.25,100.04 if symbol=="ETH-USDT" else 100.12,100.2)]):
                        b.update(open=o,high=h,low=l,close=c)
                return result
            route.fulfill(json={"status":"ok","symbol":symbol,"timeframe":"5m","analysis_mode":"closed_candles_only",
                                "generated_at":now.isoformat(),"bars":bars,"htf":{"h1":frame(3600000),"h4":frame(14400000)}})
        payload={"status":"ok","analysis_mode":"closed_candles_only","fetch_mode":"live_request",
                 "generated_at":now.isoformat(),
                 "markets":[{"symbol":sym+"-USDT","price":100} for sym in ["BTC","SOL","ETH","HYPE"]]}
        self.page.route("**/live-market?v=*",lambda route:route.fulfill(json=payload))
        self.page.route("**/live-market?m5=*",respond)
        self.page.reload()
        box=self.page.locator("#marketScanner")
        expect(box.get_by_text("Kein klarer Orderblock",exact=True)).to_have_count(10)
        expect(box.get_by_text("Aktuelle Kerzendaten fehlen",exact=True)).to_have_count(1)
        btc=box.locator('.scanCard[data-symbol="BTC-USDT"]')
        expect(btc.get_by_text("FVG-Kante erreicht",exact=True)).to_be_visible()
        expect(btc.locator('.zonePreview [data-band="fvg"]')).to_have_count(1)
        expect(btc.locator('.zonePreview [data-fvg-edge="proximal"]')).to_have_count(1)
        expect(btc.get_by_text("Orderblock erreicht",exact=True)).to_have_count(0)
        expect(box.locator('#scanGrid [data-symbol="ETH-USDT"] .scanZone')).to_contain_text("Kein klarer Orderblock")
        expect(box.locator('#scanGrid [data-symbol="NCSKNVDA2USD-USDT"] .scanZone')).to_contain_text("FVG und Orderblock erreicht")
        expect(btc.locator('.zonePreview[data-minutes="240"] rect[fill="#f6bf66"]')).to_have_count(1)
        btc.get_by_role("button",name="Reaktion ansehen").click()
        expect(btc.locator('.zonePreview[data-minutes="5"]')).to_be_visible()
        btc.get_by_role("button",name="Orderblock ansehen").click()
        expect(btc.locator('.zonePreview[data-minutes="240"]')).to_be_visible()
        expect(btc.locator('.zoneOrigin')).to_contain_text("Long-Orderblock · Kerzenöffnung")
        expect(btc.locator('.zoneOrigin time')).to_have_attribute("datetime","2026-12-06T20:00:00.000Z")
        expect(btc.locator('.zoneOrigin time')).to_have_text(re.compile(r"06\.12\.2026,?\s+21:00 Uhr"))
        expect(btc.locator('.zoneOrigin .zoneFrame')).to_have_text('H4')
        expect(btc.locator('.zoneFrame')).to_have_count(1)
        expect(btc.locator('.zoneFrame')).to_have_attribute('aria-label','4-Stunden-Orderblock')
        self.assertNotRegex(btc.inner_text(),r"99,7 bis 100,05|Details zum Orderblock|\b(?:H1|M5)\b")
        expect(btc.locator('.scan-amount')).to_contain_text("100,00 USDT")
        expect(box.locator("#scanAutoM5")).to_have_count(0)
        expect(box.locator('#scanGrid [data-symbol="NCSISP5002USD-USDT"] .scanZone')).to_contain_text("Kein klarer Orderblock")
        expect(box.locator('#scanGrid [data-symbol="NCSKNVDA2USD-USDT"] .zonePreview')).to_be_visible()
        expect(box.locator("#scanGrid .scanCard > .scanZone")).to_have_count(13)
        expect(box.locator("#scanTradFi")).to_have_count(0)
        self.assertEqual(self.page.locator("#scanM5").count(),0)
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"))
        self.assertEqual(self.errors,[])

    def test_h1_contact_precedes_new_m5_fvg_confirmation(self):
        from datetime import datetime, timezone
        from playwright.sync_api import expect
        now = datetime(2026, 12, 7, 11, 50, 20, tzinfo=timezone.utc)
        self.page.clock.set_fixed_time(now)
        end = int(now.timestamp()*1000)//300000*300000
        def frame(step):
            at = end//step*step
            result=[{"time":at-(60-i)*step,"open":100.3,"high":100.8,"low":100.1,"close":100.4} for i in range(60)]
            if step==3600000:
                result[-5]["high"]=100.9
                for b,(o,h,l,c) in zip(result[-3:],[(100.05,100.05,99.7,100),(100.4,101.4,100.25,101.15),(101.15,101.25,100.12,100.2)]):
                    b.update(open=o,high=h,low=l,close=c)
            return result
        bars=[{"time":end-(72-i)*300000,"open":100.3,"high":100.8,"low":100.16,"close":100.4} for i in range(72)]
        bars[-7].update(low=100.025)
        bars[-5].update(high=100.9)
        for b,(o,h,l,c) in zip(bars[-3:],[(100.05,100.05,99.7,100),(100.4,101.4,100.25,101.15),(101.15,101.25,100.12,100.2)]):
            b.update(open=o,high=h,low=l,close=c)
        payload={"status":"ok","symbol":"BTC-USDT","timeframe":"5m","analysis_mode":"closed_candles_only",
                 "generated_at":now.isoformat(),"bars":bars,"htf":{"h1":frame(3600000),"h4":frame(14400000)}}
        self.page.route("**/live-market?m5=BTC-USDT&*",lambda route:route.fulfill(json=payload))
        self.page.reload()
        btc=self.page.locator('.scanCard[data-symbol="BTC-USDT"]')
        expect(btc.locator('.zoneFrame')).to_have_text('H1')
        expect(btc.locator('.zoneFrame')).to_have_attribute('aria-label','1-Stunden-Orderblock')
        expect(btc.locator('[data-m5-confirmation="confirmed"]')).to_contain_text("M5 bestätigt · neuer Orderblock mit FVG")
        expect(btc.locator('[data-m5-confirmation="confirmed"] time')).to_have_attribute("datetime","2026-12-07T11:50:00.000Z")
        btc.get_by_role("button",name="Reaktion ansehen").click()
        expect(btc.get_by_text("┄ Neues M5-FVG",exact=True)).to_be_visible()
        expect(btc.locator('.zonePreview circle')).to_have_count(1)
        self.assertEqual(self.errors,[])

    def test_real_btc_h4_closed_confirmation_shows_one_short_entry(self):
        from datetime import datetime
        from urllib.parse import parse_qs, urlsplit
        from playwright.sync_api import expect
        fixture = json.loads((Path(__file__).parent / "fixtures/btc_h1_h4_dec09.json").read_text())
        now = datetime.fromisoformat("2026-12-09T20:10:20+01:00")
        self.page.clock.set_fixed_time(now)
        t = int(now.timestamp()*1000)
        def closed(key, step, limit):
            end = (t-10000)//step*step
            return [x for x in fixture[key] if x["time"]+step <= end][-limit:]
        def response(route):
            self.assertEqual(parse_qs(urlsplit(route.request.url).query)["history"], ["extended"])
            route.fulfill(json={"status":"ok","symbol":"BTC-USDT","timeframe":"5m",
                                "analysis_mode":"closed_candles_only","generated_at":now.isoformat(),
                                "bars":closed("m5",300000,105),
                                "htf":{"h1":closed("h1",3600000,190),"h4":closed("h4",14400000,105)}})
        self.page.route("**/live-market?m5=BTC-USDT&*", response)
        self.page.reload()
        btc = self.page.locator('.scanCard[data-symbol="BTC-USDT"]')
        expect(btc.locator('.zoneFrame')).to_have_text("H4")
        expect(btc.locator('.zoneOrigin time')).to_have_attribute("datetime","2026-12-04T12:00:00.000Z")
        signal = btc.locator('[data-m5-confirmation="confirmed"]')
        expect(signal).to_have_count(1)
        expect(signal).to_contain_text("Einstiegssignal Short")
        expect(signal.locator("time")).to_have_attribute("datetime","2026-12-09T19:10:00.000Z")
        btc.get_by_role("button", name="Reaktion ansehen").click()
        expect(btc.get_by_text("┄ Neues M5-FVG",exact=True)).to_be_visible()

    def test_btc_long_confirmed_then_shown_as_historical_not_waiting(self):
        from datetime import datetime
        from playwright.sync_api import expect
        fixture = json.loads((Path(__file__).parent / "fixtures/btc_long_dec10.json").read_text())
        dashboard_url = self.page.url
        def at(hour):
            now = datetime.fromisoformat("2026-12-10T"+hour+":20+01:00")
            t = int(now.timestamp()*1000)
            def closed(key, step, limit):
                end = (t-10000)//step*step
                return [x for x in fixture[key] if x["time"]+step <= end][-limit:]
            self.page.goto("about:blank")
            self.page.clock.set_fixed_time(now)
            self.page.unroute("**/live-market?m5=BTC-USDT&*")
            self.page.route("**/live-market?m5=BTC-USDT&*",lambda route:route.fulfill(json={
                "status":"ok","symbol":"BTC-USDT","timeframe":"5m","analysis_mode":"closed_candles_only",
                "generated_at":now.isoformat(),"bars":closed("m5",300000,105),
                "htf":{"h1":closed("h1",3600000,190),"h4":closed("h4",14400000,105)}}))
            self.page.goto(dashboard_url)
            return self.page.locator('.scanCard[data-symbol="BTC-USDT"]')
        live = at("10:55")
        expect(live.locator('[data-m5-confirmation="confirmed"]')).to_contain_text("Einstiegssignal Long")
        past = at("11:10")
        marker = past.locator('[data-m5-confirmation="past"]')
        expect(marker).to_contain_text("bestätigt · nicht mehr frisch")
        expect(marker.locator("time")).to_have_attribute("datetime","2026-12-10T09:45:00.000Z")
        expect(past.get_by_text("Einstiegssignal Long",exact=False)).to_have_count(0)
        expect(past.get_by_text("Warten auf neuen M5-Orderblock",exact=False)).to_have_count(0)

    def test_scanner_price_structure_on_all_markets_and_targeted_retry(self):
        from collections import Counter
        from datetime import datetime, timezone
        from urllib.parse import parse_qs,urlsplit
        from playwright.sync_api import expect
        dashboard_url=self.page.url
        self.page.goto('about:blank')
        now=datetime(2026,12,7,13,35,20,tzinfo=timezone.utc)
        self.page.clock.set_fixed_time(now)
        t=int(now.timestamp()*1000)
        calls=Counter()
        def series(step,count,drift):
            end=t//step*step
            seq=[100,103,105,103,100,98,96,98]
            out=[]
            for i in range(count):
                c=seq[i%8]+drift*(i//8)
                out.append({"time":end-(count-i)*step,"open":c,"high":c+1,"low":c-1,"close":c})
            return out
        def respond(route):
            symbol=parse_qs(urlsplit(route.request.url).query)["m5"][0]
            calls[symbol]+=1
            h1=series(3600000,64,-2 if symbol in ("SOL-USDT","XRP-USDT") else 2 if symbol=="BTC-USDT" else 0)
            h4=series(14400000,64,-2 if symbol=="SOL-USDT" else 2 if symbol in ("BTC-USDT","XRP-USDT") else 0)
            # Two complementary responses for the same candle closes.
            if symbol=="BTC-USDT":
                if calls[symbol]==1:h4=None
                else:h1=None
            if symbol=="ADA-USDT":h4=None
            route.fulfill(json={"status":"ok","symbol":symbol,"timeframe":"5m","analysis_mode":"closed_candles_only",
                                "generated_at":now.isoformat(),"bars":series(300000,64,0),"htf":{"h1":h1,"h4":h4}})
        self.page.route("**/live-market?m5=*",respond)
        def second(symbol):
            return self.page.expect_response(lambda response: calls[symbol]>=2 and
                parse_qs(urlsplit(response.url).query).get("m5")==[symbol])
        with second("BTC-USDT"), second("ADA-USDT"):
            self.page.goto(dashboard_url)
        def badge(sym):
            return self.page.locator(f'.scanCard[data-symbol="{sym}"] .scanBias')
        expect(badge("BTC-USDT")).to_have_text("↑ Long-Bias")
        expect(badge("SOL-USDT")).to_have_text("↓ Short-Bias")
        expect(badge("XRP-USDT")).to_have_text("Keine klare Richtung")
        expect(badge("NCCO1OILBRENT2USD-USDT")).to_have_text("↔ Konsolidierung")
        expect(badge("ADA-USDT")).to_have_text("↔ Konsolidierung")
        expect(self.page.locator('[data-symbol=ADA-USDT] .scanZone')).to_contain_text("Prüfung unvollständig")
        self.page.wait_for_function("document.querySelector('[data-symbol=BTC-USDT] .scanBias').textContent === '↑ Long-Bias'")
        self.assertEqual(calls["BTC-USDT"],2)
        self.assertEqual(calls["ADA-USDT"],2)
        self.assertEqual(calls["SOL-USDT"],1)
        self.assertEqual(calls["NCCO1OILBRENT2USD-USDT"],1)
        self.assertEqual(self.errors,[])

    def test_brent_reaction_alone_does_not_substitute_for_an_impulse_fvg(self):
        from datetime import datetime, timezone
        from playwright.sync_api import expect
        self.page.set_viewport_size({"width": 320, "height": 800})
        now=datetime(2026,12,7,13,30,20,tzinfo=timezone.utc)
        self.page.clock.set_fixed_time(now)
        fixture=json.loads((ROOT/'tests/fixtures/brent_m5_structure.json').read_text())
        fixture["generated_at"]=now.isoformat()
        fixture["bars"]=[b for b in fixture["bars"] if b["time"]+300000<=int(now.timestamp()*1000)]
        self.page.route("**/live-market?m5=NCCO1OILBRENT2USD-USDT&*",lambda route:route.fulfill(json=fixture))
        self.page.reload()
        brent=self.page.locator('.scanCard[data-symbol="NCCO1OILBRENT2USD-USDT"]')
        # The extended rule can identify the H1 impulse's own FVG, but the
        # subsequent bare M5 structure break is not an entry signal.
        expect(brent.locator('.zoneOrigin time[datetime="2026-12-06T23:00:00.000Z"]')).to_have_count(1)
        expect(brent.locator('.zonePreview [data-band="fvg"]')).to_have_count(1)
        expect(brent.locator('[data-m5-confirmation="confirmed"]')).to_have_count(0)
        expect(brent.get_by_text("Einstiegssignal",exact=False)).to_have_count(0)
        expect(brent.locator('.zonePreview circle')).to_have_count(0)
        expect(brent.get_by_text("Details zum Orderblock",exact=True)).to_have_count(0)
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"))
        self.assertEqual(self.errors,[])

    def test_scanner_only_uses_automatic_orderblocks(self):
        from playwright.sync_api import expect
        self.page.set_viewport_size({"width": 320, "height": 800})
        stored='{"BTC-USDT":{"low":100,"high":101,"side":"long","start":1796652000000}}'
        self.page.evaluate('(data) => localStorage.setItem("trl-m5-zones-v1",data)',stored)
        self.page.reload()
        box=self.page.locator("#marketScanner")
        expect(box.get_by_text("Eigene Zone prüfen",exact=False)).to_have_count(0)
        expect(box.locator("#scanM5")).to_have_count(0)
        expect(box.locator("#scanGrid .scanCard > .scanZone")).to_have_count(13)
        self.assertEqual(self.page.evaluate('localStorage.getItem("trl-m5-zones-v1")'),stored)
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"))
        self.assertEqual(self.errors,[])

    def test_scanner_shows_verified_context_without_ranking_or_fake_zones(self):
        now=self.now()
        def market(sym,price,up):
            h4={'ema20':price-2 if up else price-1,'ema50':price-4 if up else price+1,
                'rsi14':57 if up else 50,'rvol':1.8 if up else 0.6}
            h1={'ema20':price-1 if up else price+1,'ema50':price-2 if up else price-1,
                'rsi14':55 if up else 50,'rvol':1.4 if up else 0.7}
            return {'symbol':sym,'price':price,'change24h':2 if up else -1,
                    'h4':h4,'h1':h1,'closed_h1_at':now,'closed_h4_at':now,
                    'funding_rate':0.0001,'liquidity':{
                        'collected_at':now,
                        'bids':[{'low':price*0.99,'high':price*0.995,'notional_quote':10000,
                                 'levels':2,'distance_pct':0.75}],
                        'asks':[{'low':price*1.005,'high':price*1.01,'notional_quote':9000,
                                 'levels':2,'distance_pct':0.75}]}}
        zec=market('ZEC-USDT',938.00,True)
        zec['liquidity']['bids'][0].update(low=934.32,high=935.53,distance_pct=0.33)
        zec['liquidity']['asks'][0].update(low=938.49,high=939.83,distance_pct=0.12)
        btc=market('BTC-USDT',100,True)
        del btc['liquidity']
        btc['change24h']=0
        sol=market('SOL-USDT',1.6,False)
        sol['change24h']=None
        payload={'status':'ok','analysis_mode':'closed_candles_only','fetch_mode':'live_request',
                 'generated_at':now,'markets':[sol,btc,zec]}
        self.page.route('**/functions/v1/live-market*',lambda route:route.fulfill(json=payload))
        self.page.route('**/macro_research.json*',lambda route:route.fulfill(json={
            'status':'ok','generated_at':now,'series':{},'fed_releases':[]}))
        self.page.route('**/us_events.json*',lambda route:route.fulfill(json={
            'status':'ok','weekly_status':'ok','generated_at':now,'upcoming':[],'events':[]}))
        self.page.locator('#scanRefresh').wait_for(state='visible')
        self.page.wait_for_function("!document.querySelector('#scanRefresh').disabled")
        self.page.locator('#scanRefresh').click()
        self.page.wait_for_function("document.querySelector('#scanStatus').textContent.includes('3/13 Kurse')")
        cards=self.page.locator('#scanGrid .scanCard[data-symbol]')
        self.assertEqual(cards.evaluate_all("(cards) => cards.map(c => c.dataset.symbol)"),
                         ['BTC-USDT','SOL-USDT','HYPE-USDT','ETH-USDT','XRP-USDT','ADA-USDT','ZEC-USDT','BNB-USDT','NCSISP5002USD-USDT','NCSINASDAQ1002USD-USDT','NCSKNVDA2USD-USDT','NCSKMSFT2USD-USDT','NCCO1OILBRENT2USD-USDT'])
        from playwright.sync_api import expect
        for sym in ['BTC-USDT','ZEC-USDT','SOL-USDT']:
            card=self.page.locator(f'#scanGrid [data-symbol="{sym}"]')
            expect(card.locator('.scanBias')).to_have_text('Strukturdaten fehlen')
        sol_card=self.page.locator('#scanGrid [data-symbol="SOL-USDT"]')
        self.assertNotRegex(sol_card.inner_text(),r'(?i)balance|seitwärts|konsolidierung')
        expect(self.page.locator('#scannerHeat, #scannerMacro, .scan-sources')).to_have_count(0)
        btc_card=self.page.locator('#scanGrid [data-symbol="BTC-USDT"]')
        self.assertIn('24 h 0,00 %',btc_card.inner_text())
        self.assertNotIn('0,00 %',sol_card.inner_text())
        self.assertIn('24 h –',sol_card.inner_text())
        grid=self.page.locator('#scanGrid').inner_text()
        scanner=self.page.locator('#marketScanner').inner_text()
        for misleading in ['Kauflimit-Bereich','Verkaufslimit-Bereich','934,32','935,53',
                           '938,49','939,83','nahe Orderbuch-Liquiditätszone']:
            self.assertNotIn(misleading,grid)
        self.assertNotRegex(scanner,r'(?i)prüfpriorität|markt-ranking|\brang\b|\bpunkte\b')
        self.assertNotIn('H1- und H4-Orderblöcke für alle Märkte.',scanner)
        self.assertNotIn('Keine belastbare Intraday-Zone',grid)
        self.assertNotIn('EMA20',grid)
        self.assertEqual(self.page.locator('#pVolumeTotal').count(),0)
        self.assertEqual(self.errors,[])

    def test_watchlist_distinguishes_bnb_and_tradfi_from_missing_prices(self):
        from playwright.sync_api import expect
        now=self.now()
        def market(sym,price):
            return {'symbol':sym,'price':price,'change24h':-2}
        tradfi=[market('NCSISP5002USD-USDT',7289),market('NCSINASDAQ1002USD-USDT',26862),
                market('NCSKNVDA2USD-USDT',137.49),market('NCSKMSFT2USD-USDT',451.11),
                market('NCCO1OILBRENT2USD-USDT',91.50)]
        payload={'status':'ok','analysis_mode':'closed_candles_only','fetch_mode':'live_request',
                 'generated_at':now,'markets':[market('BTC-USDT',48000)],
                 'additional_markets':[market('BNB-USDT',475)],'watchlist':tradfi}
        self.page.route('**/functions/v1/live-market*',lambda route:route.fulfill(json=payload))
        button=self.page.locator('#scanRefresh')
        expect(button).to_be_enabled()
        button.click()
        expect(self.page.locator('#scanGrid [data-symbol="BNB-USDT"]')).to_contain_text('475,00')
        rows=self.page.locator('#scanGrid .scanCard').filter(has_text=re.compile(r'S&P 500|Nasdaq 100|Nvidia|Microsoft|Brent-Öl'))
        self.assertEqual(rows.count(),5)
        for label in ('S&P 500','Nasdaq 100','Nvidia','Microsoft','Brent-Öl'):
            self.assertTrue(rows.get_by_text(label,exact=False).is_visible())
        self.assertIn('S&P 500',self.page.locator('#scanGrid').inner_text())
        self.assertNotIn('Kein bestätigter Kurs',' '.join(rows.all_inner_texts()))
        payload.pop('additional_markets')
        payload['watchlist']=[market('SPX-USDT',0.17)]
        expect(button).to_be_enabled()
        button.click()
        expect(rows.get_by_text('Kein bestätigter Kurs')).to_have_count(5)
        self.assertNotIn('0,17',' '.join(rows.all_inner_texts()))
        self.assertEqual(self.errors,[])

    def test_scanner_no_longer_polls_undisplayed_macro_footer(self):
        from playwright.sync_api import expect
        requests=[]
        def record(route):
            requests.append(route.request.url)
            route.fulfill(json={'status':'ok','generated_at':self.now(),'series':{}})
        self.page.route('**/macro_research.json*',record)
        self.page.reload()
        button=self.page.locator('#scanRefresh')
        expect(button).to_be_enabled()
        button.click()
        expect(button).to_be_enabled()
        expect(self.page.locator('#scannerMacro, #scanMarketDetails')).to_have_count(0)
        self.assertEqual(requests,[])
        self.assertEqual(self.errors,[])

    def test_market_scanner_hides_manual_setup_without_dropping_saved_state(self):
        self.page.locator('#marketScanner').wait_for(state='visible')
        self.assertEqual(self.page.locator('#scanOpenPlan').count(),0)
        self.assertEqual(self.page.get_by_text('Eigene ICT-/AMT-Zonen und Setup-Checklisten',exact=True).count(),0)
        self.assertEqual(self.page.locator('#legacyManualSetup').count(),1)
        self.assertFalse(self.page.locator('#legacyManualSetup').is_visible())
        key='trading-research-lab-v1'
        saved={'assets':[{'id':'saved-1','symbol':'TEST','name':'Test saved list','type':'Future',
                           'status':'watch','side':'neutral','checks':{'zone':True},'zones':'a saved zone'}],
               'events':[],'trades':[{'id':'trade-1','date':'2026-12-01','market':'TEST','side':'long','r':1.5}]}
        self.page.evaluate('(data)=>localStorage.setItem(data.key,JSON.stringify(data.saved))',{'key':key,'saved':saved})
        self.page.evaluate("sessionStorage.setItem('labSelectedTab','overview')")
        self.page.reload()
        self.assertFalse(self.page.locator('#legacyManualSetup').is_visible())
        self.assertEqual(self.page.evaluate('key=>JSON.parse(localStorage.getItem(key))',key),saved)
        self.assertTrue(self.page.locator('#marketScanner').is_visible())
        self.assertEqual(self.page.locator('#labTab-overview').count(),0)
        self.page.locator('#labTab-performance').click()
        self.assertTrue(self.page.locator('#performanceHome').is_visible())
        self.assertFalse(self.page.locator('#journalSection').is_visible())
        self.assertFalse(self.page.locator('#legacyJournalMetric').is_visible())
        self.assertEqual(self.errors,[])

    def test_banner_icons_load_locally_and_keep_live_price_placeholders(self):
        symbols=['BTC','SOL','HYPE','ETH','XRP','ADA','ZEC','BNB']
        self.page.locator('#labTab-performance').click()
        ticker=self.page.locator('#labCryptoTicker')
        self.assertTrue(ticker.is_visible())
        primary=ticker.locator('.tickerGroup').first
        self.assertEqual(primary.locator('.tickerCoin b').all_text_contents(),symbols)
        logos=ticker.locator('img.tickerCoinIcon')
        self.assertEqual(logos.count(),16)
        self.page.wait_for_function("""() => [...document.querySelectorAll('#tickerTrack img')]
            .every(img=>img.complete && img.naturalWidth===48 && img.naturalHeight===48)""")
        self.assertEqual(len(set(logos.evaluate_all('(items)=>items.map(img=>img.getAttribute("src"))'))),8)
        self.assertTrue(logos.evaluate_all("""items=>items.every(img=>
           img.getAttribute('src').startsWith('data:image/png;base64,') &&
           img.getAttribute('alt')==='' && img.width===18)"""))
        self.assertEqual(primary.locator('.tickerPrice').all_text_contents(),['–']*8)
        self.assertEqual(ticker.locator('.tickerGroup').last.get_attribute('aria-hidden'),'true')
        self.assertEqual(self.errors,[])

    def test_default_learning_mix_changes_interaction_and_works_offline(self):
        from datetime import datetime, timezone
        from playwright.sync_api import expect
        self.page.set_viewport_size({'width':320,'height':840})
        self.page.clock.set_fixed_time(datetime(2026,12,6,23,55,tzinfo=timezone.utc))
        self.page.reload()
        self.page.get_by_role('tab',name='◇ Lernen').click()
        self.mix=self.page.get_by_role('region',name='Übungsmix')
        self.page.context.set_offline(True)
        expect(self.mix).to_be_visible()
        expect(self.page.locator('#learnExercises')).to_be_hidden()
        expect(self.mix.get_by_text('Übungsmix · 07.12.2026')).to_be_visible()
        expect(self.mix.locator('#learnMixResult')).to_be_hidden()
        expect(self.mix.get_by_role('img')).to_have_accessible_name(re.compile(r'Schluss .+ Marke: '))
        self.mix.locator('svg [data-mix-mark="1"] rect').last.click()
        expect(self.mix.locator('#learnMixResult')).to_be_visible()

        ids=[]
        for i in range(10):
            ids.append(self.mix.get_attribute('data-exercise'))
            self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'))
            if ids[-1]=='risk':
                prompt=self.mix.locator('p').first.inner_text()
                entry,stop,point_value,cost,slippage,budget,cap=map(int,re.findall(r'\d+',prompt)[:7])
                max_contracts=min(cap,budget//((abs(entry-stop)+slippage)*point_value+cost))
                self.mix.get_by_label('Ganze Kontrakte').fill(str(max_contracts))
                self.mix.get_by_role('button',name='Prüfen').click()
                expect(self.mix.locator('#learnMixResult')).to_contain_text('Richtig')
                expect(self.mix.locator('#learnMixResult')).to_contain_text('je Kontrakt')
            elif ids[-1]=='flow':
                self.mix.locator('[data-mix-action="step"]').first.click()
                expect(self.mix.locator('.learnMixOrder > li')).to_have_count(1)
                self.mix.get_by_role('button',name='Reihenfolge zurücksetzen').click()
                expect(self.mix.locator('.learnMixOrder > li')).to_have_count(0)
                for step in (0,1,2):
                    self.mix.locator(f'[data-mix-action="step"][data-mix-value="{step}"]').click()
                expect(self.mix.locator('#learnMixResult')).to_contain_text('Richtig')
            elif ids[-1]=='orders':
                block=self.mix.inner_text()
                self.assertNotRegex(block,r'\b(?:M5|H1|H4)\b')
                expect(self.mix.locator('[data-mix-action="choose"]')).to_have_count(3)
            elif ids[-1]=='gap':
                expect(self.mix.locator('svg [data-mix-mark]')).to_have_count(3)
            self.mix.get_by_role('button',name='Neu starten' if i==9 else 'Nächste Übung').click()
        self.assertEqual(len(set(ids)),10)
        expect(self.mix.get_by_text('Übung 1 / 10',exact=True)).to_be_visible()
        expect(self.mix.locator('#learnMixResult')).to_be_hidden()
        self.page.get_by_role('button',name='Chart-Training',exact=True).click()
        expect(self.mix).to_be_hidden()
        expect(self.page.locator('#learnExercises').get_by_text('Einstieg im M5:',exact=True)).to_be_visible()
        self.assertEqual(self.errors,[])

    def test_learning_mix_berlin_rollover_on_active_panel(self):
        from datetime import datetime, timezone
        from playwright.sync_api import expect
        self.mix=self.page.get_by_role('region',name='Übungsmix')
        self.page.clock.set_fixed_time(datetime(2026,12,7,22,55,tzinfo=timezone.utc))
        self.page.reload()
        self.page.get_by_role('tab',name='◇ Lernen').click()
        expect(self.mix.get_by_text('Übungsmix · 07.12.2026')).to_be_visible()
        initial=self.mix.get_by_role('img').get_attribute('aria-label')
        self.mix.get_by_role('button',name='Nächste Übung').click()
        self.page.clock.set_fixed_time(datetime(2026,12,7,23,5,tzinfo=timezone.utc))
        self.mix.get_by_role('button',name='Nächste Übung').click()
        expect(self.mix.get_by_text('Übungsmix · 08.12.2026')).to_be_visible()
        expect(self.mix.get_by_text('Übung 1 / 10',exact=True)).to_be_visible()
        self.assertNotEqual(initial,self.mix.get_by_role('img').get_attribute('aria-label'))
        self.assertEqual(self.errors,[])

    def test_learning_tab_reveals_explanations_only_after_choice(self):
        from playwright.sync_api import expect
        self.page.set_viewport_size({'width':320,'height':800})
        self.page.get_by_role('tab',name='◇ Lernen').click()
        self.page.get_by_role('button',name='Chart-Training',exact=True).click()
        view=self.page.locator('#labView-lernen')
        view.get_by_role('button',name='Archiv öffnen').click()
        expect(view.get_by_role('img')).to_be_visible()
        expect(view.locator('#learnResult')).to_be_hidden()
        view.get_by_role('button',name='Abwarten',exact=True).click()
        expect(view.locator('#learnResult')).to_contain_text('Passt zu den Übungsregeln')
        expect(view.locator('#learnResult')).to_contain_text('Der Alarm allein reicht nicht')
        expect(view.get_by_text('Alarm im H1:',exact=True)).to_be_visible()
        expect(view.get_by_text('Einstieg im M5:',exact=True)).to_be_visible()
        expect(view.get_by_role('img')).to_have_accessible_name(re.compile('Fiktiver M5-Chart'))
        view.get_by_role('button',name='Nächster Fall').click()
        expect(view.get_by_text('Solana · M5')).to_be_visible()
        expect(view.locator('#learnResult')).to_be_hidden()
        view.get_by_role('button',name='Nächster Fall').click()
        expect(view.get_by_text('Brent-Öl · M5')).to_be_visible()
        view.get_by_role('button',name='Einsteigen',exact=True).click()
        expect(view.locator('#learnResult')).to_contain_text('Auslassen')
        view.get_by_role('button',name='Neu starten').click()
        expect(view.get_by_text('Bitcoin · M5')).to_be_visible()
        expect(view.locator('#learnResult')).to_be_hidden()
        self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'))
        self.assertEqual(self.errors,[])

    def test_daily_learning_uses_berlin_date_and_distinct_chart_decisions(self):
        from datetime import datetime, timezone
        from playwright.sync_api import expect

        def day_cases(instant, display_date):
            self.page.clock.set_fixed_time(instant)
            self.page.reload()
            self.page.get_by_role('tab',name='◇ Lernen').click()
            self.page.get_by_role('button',name='Chart-Training',exact=True).click()
            view=self.page.locator('#labView-lernen')
            expect(view.get_by_text('Tagestraining · '+display_date)).to_be_visible()
            cases={}
            for i in range(1,11):
                expect(view.get_by_text('Fall '+str(i)+' / 10',exact=True)).to_be_visible()
                expect(view.locator('#learnResult')).to_be_hidden()
                title=view.locator('#learnTitle').inner_text()
                chart=view.locator('#learnExercises .learnChart').inner_html()
                prompt=view.locator('#learnExercises .learnChart + p').inner_text()
                self.assertIn('Einstieg im M5:',prompt)
                expect(view.get_by_text(re.compile(r'^Alarm im (?:H[14]|M15|M30|D1):$'))).to_be_visible()
                view.get_by_role('button',name='Abwarten',exact=True).click()
                expect(view.locator('#learnResult')).to_be_visible()
                cases[title]=(chart,prompt,view.locator('#learnResult').inner_text())
                view.get_by_role('button',name='Nächster Fall' if i<10 else 'Neu starten').click()
            self.assertEqual(len(cases),10)
            self.assertEqual(len({chart for chart,_,_ in cases.values()}),10)
            expect(view.get_by_text('Fall 1 / 10',exact=True)).to_be_visible()
            return cases

        before=datetime(2026,12,4,22,55,tzinfo=timezone.utc)
        after=datetime(2026,12,4,23,5,tzinfo=timezone.utc)
        first=day_cases(before,'04.12.2026')
        self.assertEqual(first,day_cases(before,'04.12.2026'))
        second=day_cases(after,'05.12.2026')
        self.assertNotEqual(list(first),list(second))
        for title in first.keys() & second.keys():
            self.assertNotEqual(first[title][0],second[title][0])
        self.assertEqual(self.errors,[])

    def test_daily_learning_varies_weekly_topics_and_decisions(self):
        from datetime import date, timedelta
        src=self.page.locator('#labTabScript').text_content()
        start=src.index('function dailyLearningCases(')
        stop=src.index('function initLearning(',start)
        days=[(date(2026,12,5)+timedelta(days=i)).isoformat() for i in range(366)]
        sets=self.page.evaluate('(days) => { '+src[start:stop]+' return days.map(day=>dailyLearningCases(day)); }',days)
        keys=[]
        topics=[]
        by_topic={}
        for cases in sets:
            self.assertEqual(len(cases),10)
            self.assertEqual(len({c['title'] for c in cases}),10)
            self.assertEqual({c['answer'] for c in cases},{0,1,2})
            keys.append(tuple(c['answer'] for c in cases))
            topics.append(frozenset(c['title'] for c in cases))
            for c in cases:
                self.assertIn(c['alarmTf'], {'H1','H4','M15','M30','D1'})
                self.assertIn(' · M5', c['market'])
                self.assertIn('Punkten', c['entryRule'])
                self.assertIn('M5-Kerze', c['invalidationRule'])
                self.assertIn('Punkten', c['invalidationRule'])
                self.assertTrue(c['why'])
                prices=dict((label,price) for price,label in c['levels'])
                last=c['bars'][-1][-1]
                side=1 if c['direction']=='Long' else -1
                if c['answer']==0:
                    self.assertGreater((last-prices['M5-Einstiegsmarke'])*side,0)
                if c['answer']==2 and not c['riskRule']:
                    self.assertLess((last-prices['Idee ungültig'])*side,0)
                self.assertTrue(all(low<=min(op,cl)<=max(op,cl)<=high for op,high,low,cl in c['bars']))
                self.assertTrue(all(a[3]==b[0] for a,b in zip(c['bars'],c['bars'][1:])))
                by_topic.setdefault(c['title'],set()).add(c['answer'])
        for i in range(len(sets)-6):
            self.assertGreaterEqual(len(set(keys[i:i+7])),6)
            self.assertGreaterEqual(len(set(topics[i:i+7])),4)
        self.assertGreaterEqual(len(by_topic),14)
        self.assertGreaterEqual(sum(len(v)==3 for v in by_topic.values()),4)

    def test_scanner_coin_logos_match_ticker_and_load_locally(self):
        from playwright.sync_api import expect
        self.page.set_viewport_size({'width':320,'height':800})
        scanner=self.page.locator('#marketScanner')
        expect(scanner.locator('img.scanCoinIcon')).to_have_count(8)
        expect(scanner.locator('.scanCard[data-symbol="NCCO1OILBRENT2USD-USDT"] img')).to_have_count(0)
        for ticker in ('BTC','SOL','HYPE','ETH','XRP','ADA','ZEC','BNB'):
            card=scanner.locator(f'.scanCard[data-symbol="{ticker}-USDT"]')
            logo=card.locator('img.scanCoinIcon')
            shared=self.page.locator(f'#labCryptoTicker .tickerCoin[data-symbol="{ticker}-USDT"] img').first
            self.assertTrue(logo.get_attribute('src').startswith('data:image/png;base64,'))
            self.assertEqual(logo.get_attribute('src'),shared.get_attribute('src'))
            self.assertTrue(logo.evaluate('node=>node.complete&&node.naturalWidth>0'))
            expect(card.get_by_text(f'{ticker}-USDT',exact=True)).to_be_visible()
        self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'))
        self.assertEqual(self.errors,[])

    def test_scanner_marks_only_recent_sourced_market_news(self):
        from datetime import datetime, timedelta
        from zoneinfo import ZoneInfo
        from playwright.sync_api import expect
        berlin=datetime.now(ZoneInfo('Europe/Berlin'))
        today=berlin.date().isoformat()
        candle=berlin.isoformat()
        payload={'generated_at':candle,'status':'ok','fetch_mode':'live_request',
            'analysis_mode':'closed_candles_only','markets':[{'symbol':'BTC-USDT','price':48500},{'symbol':'SOL-USDT','price':62}],
            'watchlist':[{'symbol':'NCCO1OILBRENT2USD-USDT','price':91}]}
        brief={'date':today,'items':[
            {'kind':'news','markets':['BRENT'],'published_at':candle,'text':'EIA-Meldung für Brent.',
             'source_url':'https://www.eia.gov/petroleum/supply/weekly/','source_name':'EIA'},
            {'kind':'calendar','markets':['BTC'],'published_at':candle,'text':'Fed-Termin.',
             'source_url':'https://www.federalreserve.gov/','source_name':'Fed'},
            {'kind':'news','markets':['SOL'],'published_at':(berlin-timedelta(days=1)).isoformat(),'text':'Alter Artikel.',
             'source_url':'https://www.sec.gov/','source_name':'SEC'}]}
        self.page.route('**/functions/v1/live-market*',lambda route:route.fulfill(json=payload))
        self.page.route('**/market_briefing.json*',lambda route:route.fulfill(json=brief))
        expect(self.page.locator('#scanRefresh')).to_be_enabled()
        self.page.locator('#scanRefresh').click()
        badge=self.page.locator('.marketBulletin summary')
        expect(badge).to_have_count(1)
        expect(badge).to_have_attribute('aria-label','Marktnachricht zu BRENT')
        badge.click()
        expect(self.page.get_by_text('EIA-Meldung für Brent.')).to_be_visible()
        self.assertNotIn('Fed-Termin',self.page.locator('#marketScanner').inner_text())
        self.assertNotIn('Alter Artikel',self.page.locator('#marketScanner').inner_text())
        self.assertEqual(self.errors,[])

    def test_visual_lessons_are_offline_clear_and_keep_chart_training(self):
        from playwright.sync_api import expect
        self.page.set_viewport_size({'width':320,'height':800})
        self.page.context.set_offline(True)
        self.page.get_by_role('tab',name='◇ Lernen').click()
        self.page.get_by_role('button',name='Chart-Training',exact=True).click()
        view=self.page.locator('#labView-lernen')
        practice=view.locator('#learnExercises')
        expect(practice.get_by_text('Fall 1 / 10')).to_be_visible()
        view.get_by_role('button',name='Schaubilder',exact=True).click()
        lessons=view.get_by_role('region',name='Schaubilder und Lektionen')
        expect(practice).to_be_hidden()
        picker=lessons.get_by_role('combobox',name='Lektion')
        self.assertGreaterEqual(picker.locator('option').count(),8)
        for i,sample in enumerate(['45, 80 und 60','50 und rechts 150','Der POC liegt bei Kursmarke 101','A sticht mit dem Docht','40 US-Dollar für einen MES']):
            picker.select_option(str(i))
            expect(lessons.get_by_role('img')).to_have_accessible_name(re.compile(re.escape(sample)))
            expect(lessons.locator('details > p')).to_be_hidden()
            self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'))
        lessons.get_by_text('Antwort anzeigen',exact=True).click()
        expect(lessons.locator('details > p')).to_contain_text('schon vor Kosten über dem Limit')
        expect(lessons.get_by_role('link',name=re.compile('Kontraktdaten'))).to_have_attribute('rel','noopener noreferrer')
        for label,answer in [("Doji erkennen","Eröffnung und Schluss"),
                             ("Doji am Level","Nur B bestätigt"),
                             ("Hammer und Engulfing","Hoch des Dochtes")]:
            option=picker.locator('option').filter(has_text=label)
            expect(option).to_have_count(1)
            picker.select_option(option.get_attribute('value'))
            expect(lessons.get_by_role('img')).to_be_visible()
            expect(lessons.locator('details > p')).to_be_hidden()
            lessons.get_by_text('Antwort anzeigen',exact=True).click()
            expect(lessons.locator('details > p')).to_contain_text(answer)
            self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'))
        expect(view.get_by_role('button',name='Marktbriefing',exact=True)).to_have_count(0)
        view.get_by_role('button',name='Chart-Training',exact=True).click()
        expect(practice.get_by_text('Fall 1 / 10')).to_be_visible()
        expect(practice.get_by_text('Einstieg im M5:',exact=True)).to_be_visible()
        self.assertEqual(self.errors,[])

    def test_briefing_has_own_tab_and_only_accepts_current_berlin_day(self):
        from datetime import datetime, timezone
        from playwright.sync_api import expect
        self.page.clock.set_fixed_time(datetime(2026,12,7,22,55,tzinfo=timezone.utc))
        self.page.set_viewport_size({"width":320,"height":800})
        requests=[]
        rows=[{'label':f'Thema {i}', 'text':f'Belegter Fakt {i}.',
               'source_name':'Testquelle','source_url':'https://example.org/source'}
              for i in range(1,7)]
        rows[0].update(category='crypto',metric='BTC +2 %',story_type='fact_check',
                       impact='Ein Kursanstieg allein ist kein bestätigter Markttrend.',
                       watch='Achte darauf, ob Ether und Solana mitziehen. Wenn nicht, bleibt die Erholung fragil.',
                       stance='fragil',
                       related_sources=[
                           {'source_name':'Originalbericht','source_url':'https://example.net/report'},
                           {'source_name':'Ungültig','source_url':'javascript:alert(1)'},
                       ])
        rows[1].update(category='constructor',metric='Hinweis',impact='<b>Nicht als HTML rendern</b>')
        payload={'date':'2026-12-07','updated_at':'2026-12-07T21:30:00Z',
                 'items':rows[:4],'extra_items':rows[4:]}
        failing=False
        def respond(route):
            requests.append(route.request.url)
            if failing: route.fulfill(status=503,body='Unavailable')
            else: route.fulfill(json=payload)
        self.page.route('**/market_briefing.json*',respond)
        self.page.reload()
        brief=self.page.get_by_role('region',name='Marktbriefing')
        expect(brief).to_be_hidden()
        tab=self.page.get_by_role('tab',name='Marktbriefing')
        expect(tab).to_be_visible()
        expect(tab).to_have_attribute('aria-controls','labView-briefing')
        expect(self.page.locator('#marketScanner #scanBriefing')).to_have_count(0)
        tab.click()
        expect(tab).to_have_attribute('aria-selected','true')
        expect(brief).to_be_visible()
        expect(self.page.locator('#marketScanner')).to_be_hidden()
        expect(brief.locator('.brief-item')).to_have_count(6)
        expect(brief.locator('.brief-item:visible')).to_have_count(6)
        expect(brief.locator('.brief-thumb svg').first).to_be_visible()
        expect(brief.locator('.brief-item').first).to_have_attribute('data-category','crypto')
        expect(brief.locator('.brief-item').nth(1)).to_have_attribute('data-category','market')
        expect(brief.get_by_text('Krypto · Faktencheck')).to_be_visible()
        expect(brief.get_by_text('BTC +2 %')).to_have_count(0)
        expect(brief.locator('.brief-stance').first).to_have_text('Erholung fragil')
        expect(brief.get_by_text('Achte darauf, ob Ether und Solana mitziehen. Wenn nicht, bleibt die Erholung fragil.')).to_be_visible()
        expect(self.page.locator('#labCryptoTicker')).to_be_hidden()
        expect(brief.get_by_text('So ordne ich das ein').first).to_be_visible()
        expect(brief.get_by_text('Ein Kursanstieg allein ist kein bestätigter Markttrend.')).to_be_visible()
        expect(brief.get_by_text('<b>Nicht als HTML rendern</b>',exact=False)).to_be_visible()
        expect(brief.get_by_role('link',name='Originalbericht ↗')).to_have_attribute('href','https://example.net/report')
        expect(brief.get_by_role('link',name='Ungültig ↗')).to_have_count(0)
        self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'))
        expect(brief.locator('[role=status]')).to_have_text('07.12.2026 · 22:30 Uhr')
        expect(brief.locator('details')).to_have_count(0)
        expect(brief.get_by_text('Weitere Meldungen',exact=False)).to_have_count(0)
        for width in (320,1150):
            self.page.set_viewport_size({'width':width,'height':800})
            cards=brief.locator('.brief-item')
            extents=cards.evaluate_all('cards=>cards.map(n=>{const r=n.getBoundingClientRect();return [r.top,r.bottom]})')
            self.assertTrue(all(b[0]>=a[1] for a,b in zip(extents,extents[1:])))
            self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'))
        self.page.set_viewport_size({'width':320,'height':800})
        expect(brief.get_by_text('Belegter Fakt 6.')).to_be_visible()
        expect(brief.get_by_role('link').first).to_have_attribute('rel','noopener noreferrer')
        expect(self.page.locator('#labView-briefing #scanBriefing')).to_have_count(1)
        expect(self.page.locator('#briefingRefresh')).to_be_enabled()
        self.assertEqual(len(requests),1)
        self.page.get_by_role('tab',name='◇ Lernen').click()
        learn=self.page.locator('#labView-lernen')
        expect(learn.get_by_role('button',name='Marktbriefing')).to_have_count(0)
        expect(brief).to_be_hidden()
        self.assertEqual(len(requests),1)
        tab.click()
        expect(self.page.locator('#briefingRefresh')).to_be_enabled()
        failing=True
        self.page.locator('#briefingRefresh').click()
        expect(brief.locator('[role=status]')).to_contain_text('Letzter Abruf fehlgeschlagen')
        expect(brief.locator('.brief-item')).to_have_count(6)
        failing=False
        expect(self.page.locator('#briefingRefresh')).to_be_enabled()
        self.page.clock.set_fixed_time(datetime(2026,12,7,23,5,tzinfo=timezone.utc))
        self.page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        expect(brief.locator('.brief-item')).to_have_count(0)
        expect(brief.locator('[role=status]')).to_have_text('Für heute liegt noch kein Marktbriefing vor.')
        self.assertEqual(self.errors,[])

    def test_open_orderblock_market_focuses_only_allowlisted_scanner_card(self):
        from playwright.sync_api import expect
        learn=self.page.locator('#labView-lernen')
        self.page.get_by_role('tab',name='◇ Lernen').click()
        expect(learn).to_be_visible()
        for unknown in ['BTC','SPX-USDT','https://example.org','BTC-USDT"]']:
            self.assertFalse(self.page.evaluate('symbol=>openOrderblockMarket(symbol)',unknown))
            expect(learn).to_be_visible()
        self.assertTrue(self.page.evaluate("openOrderblockMarket('NCCO1OILBRENT2USD-USDT')"))
        expect(self.page.locator('#labView-setups')).to_be_visible()
        expect(self.page.locator('#scanRefresh')).to_be_enabled()
        expect(self.page.locator('.scanCard[data-symbol="NCCO1OILBRENT2USD-USDT"]')).to_be_focused()
        self.assertEqual(self.errors,[])

    def test_mobile_navigation_and_chart_origin(self):
        for tab in ['setups','calendar','taxes','performance']:
            self.page.locator('#labTab-'+tab).click()
            self.assertTrue(self.page.locator('#labView-'+tab).is_visible())
        self.assertEqual(self.page.locator('#labTab-markets').count(),0)
        self.assertEqual(self.page.locator('#labTab-cloud').count(),0)
        self.page.locator('#openSettings').click()
        self.assertTrue(self.page.locator('#labView-settings').is_visible())
        self.assertTrue(self.page.locator('#export').is_visible())
        self.assertEqual(self.page.locator('#marketScanner').count(),1)
        self.assertEqual(self.page.locator('#labCryptoTicker').count(),1)
        self.assertEqual(self.page.locator('#scanBriefing').count(),1)
        self.assertEqual(self.errors,[])
    def test_two_device_upload_and_first_download(self):
        # Exercise the actual buttons and request bodies with a local transport fixture.
        # PostgreSQL tests independently execute the corresponding RPCs and policies.
        saved={key:{'doc_key':key,'payload':[] if key in ['orders','ledger'] else {},'version':0}
               for key in ['orders','ledger','journal','metrics']}
        members=set()
        writes=[]
        def backend(route):
            request=route.request
            path=request.url.split('.supabase.co')[-1].split('?')[0]
            args=request.post_data_json if request.post_data else {}
            who=request.headers.get('authorization','').removeprefix('Bearer ')
            if path=='/auth/v1/token':
                result={'access_token':args['email'],'refresh_token':'fixture','expires_in':3600}
            elif path.endswith('lab_my_workspaces'):
                result=[{'workspace_id':'unit'}] if who in members else []
            elif path.endswith('lab_create_workspace') or path.endswith('lab_join_workspace'):
                members.add(who)
                result='unit'
            elif who not in members:
                route.fulfill(status=403,body='fixture: membership required')
                return
            elif path.endswith('lab_make_invite'):
                result='a'*36
            elif path.endswith('lab_docs'):
                result=list(saved.values())
            elif path.endswith('lab_save_snapshot'):
                self.assertEqual(args['expected'],{'orders':0,'ledger':0,'journal':0})
                result={}
                for key,value in args['documents'].items():
                    saved[key].update(payload=value,version=1)
                    result[key]=1
                writes.append(who)
            else:
                raise AssertionError(path)
            route.fulfill(content_type='application/json',body=json.dumps(result))
        self.page.route('https://*.supabase.co/**',backend)
        def login(email):
            self.page.locator('#openSettings').click()
            self.page.locator('#cEmail').fill(email)
            self.page.locator('#cPass').fill('local-test-only')
            self.page.locator('#cLogin').click()
            self.page.wait_for_function("document.querySelector('#cloudStatus').textContent.includes('keinen gemeinsamen Bereich')")
        self.put('#ledgerCSV',LEDGER)
        login('first@example.test')
        self.page.locator('#cCreate').click()
        self.page.wait_for_function("document.querySelector('#cloudStatus').textContent.includes('erstellt')")
        self.page.locator('#cPush').click()
        self.page.wait_for_function("document.querySelector('#cloudStatus').textContent.includes('hochgeladen')")
        self.assertEqual(writes,['first@example.test'])
        self.page.locator('#cInvite').click()
        self.page.wait_for_function("document.querySelector('#cloudStatus').textContent.includes('Einladungscode')")
        self.page.evaluate('() => {localStorage.clear();sessionStorage.clear()}')
        self.page.reload()
        login('second@example.test')
        self.page.locator('#cCode').fill('a'*36)
        with self.page.expect_navigation(wait_until='load'):
            self.page.locator('#cJoin').click()
        self.assertEqual(self.rows(LEDGER_KEY),saved['ledger']['payload'])
        self.assertEqual(len(self.rows(LEDGER_KEY)),1)
        self.assertEqual(len(writes),1)

if __name__ == '__main__':
    unittest.main()
