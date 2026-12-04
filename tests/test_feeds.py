import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch
from tools import generate_feeds as feeds

class FeedTests(unittest.TestCase):
    def test_closed_candles(self):
        for interval,hours in [('1h',1),('4h',4)]:
            step=hours*3600000
            opened=500000*step
            rows=[{'time':opened-i*step,'close':100+i} for i in range(60)]
            with patch.object(feeds.time,'time',return_value=(opened+60000)/1000), patch.object(feeds,'httpjson',return_value={'data':rows+[rows[1],{'time':opened+step,'close':999}]}):
                result=feeds.candles('BTC-USDT',interval)
                self.assertEqual(result['closes'],list(range(159,100,-1)))
                self.assertEqual(result['latest_price'],100)
                self.assertEqual(datetime.fromisoformat(result['last_closed_at']).timestamp()*1000,opened)
            with patch.object(feeds.time,'time',return_value=(opened+60000)/1000), patch.object(feeds,'httpjson',return_value={'data':rows[:20]+rows[21:]}):
                with self.assertRaises(ValueError):feeds.candles('BTC-USDT',interval)
    def test_indicators(self):
        self.assertEqual(feeds.indicators([5]*60),{'ema20':5,'ema50':5,'rsi14':50})
        self.assertEqual(feeds.rsi(list(range(60))),100)
        self.assertEqual(feeds.rsi(list(reversed(range(60)))),0)
        self.assertAlmostEqual(feeds.ema(list(range(1,61)),20),50.5)
    def test_actual_only_after_release(self):
        now=datetime.now(timezone.utc)
        event={'title':'Unemployment Rate','date':(now+timedelta(minutes=1)).isoformat(),'actual':''}
        with patch.object(feeds,'official_bls_employment',return_value=(now.date().isoformat(),{'Unemployment Rate':'4%'})):
            feeds.fill_official_results([event])
            self.assertEqual(event['actual'],'')
            event['date']=(now-timedelta(seconds=1)).isoformat()
            feeds.fill_official_results([event])
            self.assertEqual(event['actual'],'4%')
    def test_offset_ordering(self):
        now=datetime.now(timezone.utc)
        def event(offset,minutes):
            time=(now+timedelta(minutes=minutes)).astimezone(timezone(timedelta(hours=offset)))
            return {'date':time.isoformat(),'title':'Test'}
        first,second=event(2,30),event(-5,40)
        self.assertEqual(feeds.merge_upcoming([second,first],[]),[first,second])
