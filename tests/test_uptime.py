import json
import sqlite3
import tempfile
import time
import unittest
from pathlib import Path
from server.app import create_app
from tools.collect_uptime import collect

class UptimeTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(); self.root=Path(self.temp.name)
        self.db=self.root/'kuma.db'; self.now=1795365000
        c=sqlite3.connect(self.db)
        c.executescript('''CREATE TABLE monitor(id INTEGER,name TEXT,type TEXT,active INTEGER,interval INTEGER,retry_interval INTEGER,token TEXT);
CREATE TABLE heartbeat(id INTEGER,monitor_id INTEGER,status INTEGER,time TEXT,important INTEGER,msg TEXT);
CREATE TABLE stat_minutely(monitor_id INTEGER,timestamp INTEGER,up INTEGER,down INTEGER,ping REAL);
CREATE TABLE stat_hourly(monitor_id INTEGER,timestamp INTEGER,up INTEGER,down INTEGER,ping REAL);
INSERT INTO monitor VALUES(1,'HTTPS','http',1,60,60,'NEVER-EXPORT-TOKEN');
INSERT INTO heartbeat VALUES(1,1,1,'2026-11-22 16:30:00',1,'NEVER-EXPORT-RESPONSE');''')
        for table in ['stat_minutely','stat_hourly']:
            c.execute('INSERT INTO '+table+' VALUES(1,?,3,1,52)',(self.now-60,))
        c.commit(); c.close()

    def tearDown(self): self.temp.cleanup()

    def test_percent_is_weighted_by_checks_and_secrets_are_excluded(self):
        data=collect(self.db,self.now); service=data['services'][0]
        self.assertEqual(service['periods']['24h']['percent'],75)
        self.assertEqual(service['periods']['7d']['checks'],4)
        self.assertNotIn('NEVER-EXPORT',json.dumps(data))
        self.assertEqual(service['latency'][0]['ping'],52)
        self.assertEqual(service['status'],1)

    def test_old_heartbeat_is_unknown_and_empty_period_is_not_100(self):
        service=collect(self.db,self.now+31*86400)['services'][0]
        self.assertIsNone(service['status'])
        self.assertIsNone(service['periods']['30d']['percent'])
        self.assertEqual(service['latency'],[])

    def test_missing_database_is_not_created(self):
        missing=self.root/'missing.db'
        with self.assertRaises(sqlite3.OperationalError): collect(missing)
        self.assertFalse(missing.exists())

    def test_api_auth_stale_and_logout(self):
        app=create_app({'TESTING':True,'DATABASE':str(self.root/'users.db'),'MONITOR_FILE':str(self.root/'status.json'),
                        'PUBLIC_ORIGIN':'http://localhost','TRUSTED_HOSTS':['localhost'],'MONITOR_ADMINS':set()})
        client=app.test_client(); url='/api/monitor/uptime'; headers={'X-Nihongo-Request':'1'}
        self.assertEqual(client.get(url).status_code,401)
        registered=client.post('/api/register',json={'login':'owner','code':'testcode'},headers=headers)
        self.assertEqual(client.get(url).status_code,403)
        app.config['MONITOR_ADMINS']={registered.json['user']['id']}
        self.assertEqual(client.get(url).status_code,503)
        snapshot=collect(self.db,self.now); snapshot['generated_at']=time.time()
        (self.root/'uptime.json').write_text(json.dumps(snapshot))
        response=client.get(url)
        self.assertEqual(response.status_code,200); self.assertFalse(response.json['stale'])
        self.assertEqual(response.headers['Cache-Control'],'no-store')
        snapshot['generated_at']-=120; (self.root/'uptime.json').write_text(json.dumps(snapshot))
        self.assertTrue(client.get(url).json['stale'])
        client.post('/api/logout',json={},headers=headers)
        self.assertEqual(client.get(url).status_code,401)

if __name__=='__main__': unittest.main()
