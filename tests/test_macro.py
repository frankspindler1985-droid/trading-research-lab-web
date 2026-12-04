from datetime import date
import unittest
from tools.generate_macro import parse_yoy, parse_fed, last_fomc_statement


class Macro(unittest.TestCase):
    def test_cpi_uses_the_same_month_prior_year(self):
        data = b'observation_date,CPIAUCNS\n2025-09-01,200\n2025-10-01,210\n2026-09-01,250\n2026-10-01,231\n'
        r = parse_yoy(data, date(2026, 12, 4))
        self.assertEqual((r['date'], r['value']), ('2026-10-01', 10.0))
        self.assertIsNone(parse_yoy(data, date(2027, 2, 1)))

    def test_missing_year_ago_cpi_not_interpolated(self):
        data = b'observation_date,CPIAUCNS\n2025-09-01,200\n2026-10-01,231\n'
        self.assertIsNone(parse_yoy(data, date(2026, 12, 4)))

    def test_fomc_statement_not_general_discount_rate_minutes(self):
        data = b'''<rss><channel>
        <item><title>Minutes of the Board's discount rate meetings</title>
        <link>https://www.federalreserve.gov/newsevents/pressreleases/monetary20261124a.htm</link>
        <pubDate>Tue, 24 Nov 2026 19:00:00 GMT</pubDate></item>
        <item><title>Federal Reserve issues FOMC statement</title>
        <link>https://www.federalreserve.gov/newsevents/pressreleases/monetary20200129a.htm</link>
        <pubDate>Wed, 29 Jan 2020 19:00:00 GMT</pubDate></item></channel></rss>'''
        self.assertTrue(last_fomc_statement(parse_fed(data))['url'].endswith('monetary20200129a.htm'))
