import json
import tempfile
import time
import unittest
from pathlib import Path
from server.app import create_app


class FleetTests(unittest.TestCase):
    def test_selection_requires_admin_and_never_accepts_paths(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            app = create_app({'TESTING': True, 'DATABASE': str(root / 'users.db'),
                              'MONITOR_FILE': str(root / 'status.json'),
                              'PUBLIC_ORIGIN': 'http://localhost', 'TRUSTED_HOSTS': ['localhost'],
                              'MONITOR_ORIGIN': '', 'APP_ORIGINS': set(), 'MONITOR_ADMINS': set()})
            client = app.test_client()
            headers = {'X-Nihongo-Request': '1'}
            self.assertEqual(client.get('/api/monitor?server=hostinger').status_code, 401)
            registered = client.post('/api/register', json={'login': 'owner', 'code': '4321'}, headers=headers)
            self.assertEqual(client.get('/api/monitor?server=hostinger').status_code, 403)
            app.config['MONITOR_ADMINS'] = {registered.json['user']['id']}
            self.assertEqual(client.get('/api/monitor?server=../../users.db').status_code, 404)
            data = dict(generated_at=time.time()-120, vpn={}, memory={}, disk={}, history=[], services=[], geo_cache={'private': 1})
            (root / 'hostinger').mkdir()
            (root / 'hostinger/status.json').write_text(json.dumps(data))
            self.assertEqual(client.get('/api/monitor?server=hostinger').status_code, 404)
            self.assertEqual(client.get('/api/monitor').status_code, 503)
            (root / 'status.json').write_text(json.dumps(data))
            response = client.get('/api/monitor')
            self.assertEqual(client.get('/api/monitor?server=primary').status_code, 200)
            self.assertTrue(response.json['stale'])
            self.assertEqual(response.json['server_id'], 'primary')
            self.assertNotIn('geo_cache', response.json)
            self.assertEqual(client.post('/api/logout', json={}, headers={**headers, 'Origin': 'https://evil.example'}).status_code, 403)
            self.assertEqual(client.post('/api/logout', json={}, headers={**headers, 'Origin': 'https://amuru.tech'}).status_code, 403)
            self.assertEqual(client.post('/api/login', json={'login':'owner', 'code':'4321'}, headers={**headers, 'Origin':'https://amuru.tech'}).status_code, 403)
            self.assertEqual(client.post('/api/register', json={'login':'other', 'code':'4321'}, headers={**headers, 'Origin':'https://amuru.tech'}).status_code, 403)
