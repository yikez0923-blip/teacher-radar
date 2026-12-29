import unittest
from datetime import datetime
from unittest.mock import patch
from scripts.scan_plan import plan, decide, BEIJING, PRIMARY


class ScanPlan(unittest.TestCase):
    def choose(self, event, time, last, cron=PRIMARY):
        now = datetime.fromisoformat('2026-12-29T'+time).replace(tzinfo=BEIJING)
        return plan(event, cron, last, now)

    def test_missed_noon(self):
        morning='2026-12-29T09:05+08:00'
        self.assertEqual(self.choose('schedule','12:15',morning),'scheduled')
        self.assertEqual(self.choose('push','19:30',morning),'push-recovery')
        for fallback in ['35 4 * * *','45 5 * * *','57 11 * * *']:
            self.assertEqual(self.choose('schedule','19:58',morning,fallback),'scheduled-recovery')

    @patch('scripts.scan_plan.matches')
    def test_recover_missing_publication(self, live):
        now=datetime(2026,12,29,12,35,tzinfo=BEIJING)
        stale={'lastSuccess':'2026-12-29T09:05+08:00'}
        fresh={'lastSuccess':'2026-12-29T12:21+08:00'}
        self.assertEqual(decide('schedule','35 4 * * *',stale,now),'scheduled-recovery')
        self.assertEqual(decide('push','',stale,now),'push-recovery')
        live.assert_not_called()
        live.return_value=False
        self.assertEqual(decide('schedule','35 4 * * *',fresh,now),'publish')
        live.return_value=True
        self.assertEqual(decide('schedule','35 4 * * *',fresh,now),'skip')
        live.assert_called_with(status=fresh)

    def test_no_duplicate_and_manual_override(self):
        last='2026-12-29T04:16Z'
        self.assertEqual(self.choose('schedule','13:45',last,'45 5 * * *'),'skip')
        self.assertEqual(self.choose('push','13:45',last),'publish')
        self.assertEqual(self.choose('workflow_dispatch','13:45',last),'manual')
        self.assertEqual(self.choose('push','11:30','2026-12-28T12:18+08:00'),'publish')
        self.assertEqual(self.choose('schedule','00:20','2026-12-28T09:25+08:00'),'scheduled')
        for invalid in [None,'', '2026-12-30T12:16+08:00','2026-12-29T12:16']:
            self.assertEqual(self.choose('schedule','14:00',invalid),'scheduled')
