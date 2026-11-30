import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch, MagicMock
from datetime import datetime

spec = importlib.util.spec_from_file_location('daily_report', Path(__file__).parents[1] / 'deploy/uptime-kuma/daily_report.py')
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)

class DailyReportTests(unittest.TestCase):
    def test_gaps_are_unknown_not_uptime(self):
        rows = [(0, {'services': {'app': True}}), (600, {'services': {'app': False}})]
        self.assertEqual(r.summarize(rows, 0, 660, 'app'), (90, 60, 510, 1))

    def test_incidents_merge_consecutive_failure_and_reset_after_gap(self):
        rows = [(t, {'services': {'app': state}}) for t, state in [(0, True), (60, False), (120, False), (180, True), (240, False)]]
        self.assertEqual(r.summarize(rows, 0, 300, 'app'), (120, 180, 0, 2))

    def test_stale_snapshot_is_unknown(self):
        self.assertEqual(r.sanitize({'generated_at': 10, 'services': [{'name': 'app', 'status': 'running'}]}, 200), {'services': {}})

    def test_remote_missing_snapshot_reports_collection_failure(self):
        response = MagicMock()
        response.__enter__.return_value.status = 200
        with patch.object(r.Path, 'read_text', side_effect=FileNotFoundError), patch.object(r.urllib.request, 'urlopen', return_value=response):
            data = r.current_data(100)
        self.assertFalse(data['services']['Hostinger · сбор метрик'])
        self.assertIsNone(data['services']['Hostinger · VPN · AmneziaWG awg0'])

    def test_two_server_report_fits_telegram_and_separates_hosts(self):
        db = r.connect(':memory:')
        names = ['HTTPS · Caddy','Nihongo HTTPS','Nihongo jouzu','TeamSpeak','Uptime Kuma','VPN · AmneziaWG','VPN · DNS',
                 'Hostinger · HTTPS','Hostinger · HTTPS · Caddy','Hostinger · VPN · AmneziaWG Docker',
                 'Hostinger · VPN · AmneziaWG awg0','Hostinger · сбор метрик']
        current = {'services':dict.fromkeys(names,False), 'hostinger': {'services': {'VPN':False}, 'disk': 80}}
        report = r.render(db,0,86400,current)
        self.assertIn('<b>AdminVPS</b>', report)
        self.assertIn('<b>HOSTINGER</b>', report)
        self.assertLess(len(report)+100,4096)

    def test_secret_and_ips_not_stored(self):
        result = r.sanitize({'generated_at': 10, 'vpn': {'peers': [{'endpoint':'secret'}], 'recent_count': 2}}, 11)
        self.assertNotIn('secret', str(result))
        self.assertEqual(result['vpn'], 2)

    def test_moscow_window(self):
        now = datetime(2026, 11, 20, 22, 0, 1, tzinfo=r.MSK).timestamp()
        start, end = r.report_window(now)
        self.assertEqual(end - start, 86400)
        self.assertEqual(datetime.fromtimestamp(end, r.MSK).hour, 22)
        self.assertEqual(datetime.fromtimestamp(start, r.MSK).day, 19)

    def test_delivery_is_once_per_period(self):
        db = r.connect(':memory:')
        response = MagicMock()
        response.__enter__.return_value.read.return_value = b'{"ok": true}'
        with patch.dict(r.os.environ, TELEGRAM_BOT_TOKEN='test', TELEGRAM_CHAT_ID='@test'), patch.object(r.urllib.request, 'urlopen', return_value=response) as request:
            r.send(db, 'report', 'period')
            r.send(db, 'report', 'period')
            self.assertEqual(request.call_count, 1)
            payload = r.json.loads(request.call_args.args[0].data)
            self.assertEqual(payload['parse_mode'], 'HTML')
        self.assertEqual(db.execute('SELECT status FROM deliveries').fetchone()[0], 'sent')

    def test_uncertain_delivery_does_not_retry_or_expose_token(self):
        db = r.connect(':memory:')
        with patch.dict(r.os.environ, TELEGRAM_BOT_TOKEN='secret', TELEGRAM_CHAT_ID='@test'), patch.object(r.urllib.request, 'urlopen', side_effect=OSError('secret')) as request:
            with self.assertRaises(SystemExit) as error:
                r.send(db, 'report', 'period')
            self.assertNotIn('secret', str(error.exception))
            r.send(db, 'report', 'period')
            self.assertEqual(request.call_count, 1)
        self.assertEqual(db.execute('SELECT status FROM deliveries').fetchone()[0], 'failed-or-uncertain')

    def test_html_escapes_service_names_and_separates_blocks(self):
        db = r.connect(':memory:')
        report = r.render(db, 0, 86400, {'services': {'App <test> & VPN': True}})
        self.assertIn('<b>App &lt;test&gt; &amp; VPN</b>', report)
        self.assertNotIn('<test>', report)
        self.assertIn('\n\n<b>НАГРУЗКА</b>', report)
        self.assertIn('https://78-17-240-144.sslip.io/status', report)
        self.assertLess(len(report), 4096)

    def test_empty_report_does_not_claim_success(self):
        db = r.connect(':memory:')
        report = r.render(db, 0, 86400, {'services': {}})
        self.assertIn('Нет данных', report)
        self.assertNotIn('Все проверки сейчас успешны', report)

if __name__ == '__main__':
    unittest.main()
