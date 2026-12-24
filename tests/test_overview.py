import json
import tempfile
import time
import unittest
from pathlib import Path
from server.app import create_app
from server.fleet import summarize


def snapshot(now):
    return dict(generated_at=now, cpu_percent=12, uptime=3600,
                memory={'total':100, 'used':30}, disk={'total':100,'used':50,'free':50},
                services=[{'name':'VPN','status':'running'}], web={'ok':True},
                vpn={'available':True,'recent_count':2,'peers':[{'endpoint':'PRIVATE'}]},
                geo_cache={'SECRET':1})


class OverviewTests(unittest.TestCase):
    def test_stale_future_and_failed_services_are_not_healthy(self):
        data=snapshot(100)
        self.assertEqual(summarize(data,110)['state'],'healthy')
        self.assertEqual(summarize(data,200)['state'],'stale')
        self.assertEqual(summarize(data,90)['state'],'stale')
        data['services'][0]['health']='starting'
        result=summarize(data,110)
        self.assertEqual(result['state'],'degraded')
        self.assertEqual(result['services_up'],0)
        self.assertNotIn('PRIVATE',json.dumps(result))
        self.assertNotIn('SECRET',json.dumps(result))

    def test_load_warning_and_invalid_numeric_metrics(self):
        data=snapshot(100);data['disk']['used']=95
        result=summarize(data,110)
        self.assertEqual(result['state'],'degraded')
        self.assertIn('Диск: 95%',result['warnings'])
        data['memory']['total']=0;data['cpu_percent']=float('nan')
        result=summarize(data,110)
        self.assertIsNone(result['metrics']['memory'])
        self.assertIsNone(result['metrics']['cpu'])

    def test_admin_auth_and_only_local_server(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            app=create_app({'TESTING':True,'DATABASE':str(root/'db.sqlite3'),
                            'MONITOR_FILE':str(root/'status.json'),'TRUSTED_HOSTS':['localhost'],
                            'MONITOR_ADMINS':set()})
            client=app.test_client();url='/api/monitor/overview';headers={'X-Nihongo-Request':'1'}
            self.assertEqual(client.get(url).status_code,401)
            user=client.post('/api/register',json={'login':'owner','code':'4321'},headers=headers).json['user']
            self.assertEqual(client.get(url).status_code,403)
            app.config['MONITOR_ADMINS']={user['id']}
            (root/'hostinger').mkdir()
            (root/'hostinger/status.json').write_text(json.dumps(snapshot(time.time())))
            response=client.get(url)
            self.assertEqual(response.status_code,200)
            self.assertEqual(response.headers['Cache-Control'],'no-store')
            self.assertEqual([s['state'] for s in response.json['servers']],['unavailable'])
            (root/'status.json').write_text('{bad')
            self.assertEqual(client.get(url).json['servers'][0]['state'],'unavailable')
            (root/'status.json').write_text(json.dumps(snapshot(time.time())))
            servers = client.get(url).json['servers']
            self.assertEqual([(s['id'],s['name'],s['state']) for s in servers],[('primary','AdminVPS','healthy')])
            with client.get('/status') as page:
                html = page.get_data(as_text=True)
            for retired in ('hostinger','amuru.tech','serverselect','два сервера'):
                self.assertNotIn(retired, html.lower())
            client.post('/api/logout',json={},headers=headers)
            self.assertEqual(client.get(url).status_code,401)
