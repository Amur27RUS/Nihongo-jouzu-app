#!/usr/bin/env python3
"""Export a credential-free read-only snapshot from Kuma 2 SQLite aggregates."""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import sqlite3
import time


def stamp(value):
    return datetime.fromisoformat(value).replace(tzinfo=timezone.utc).timestamp() if value else None


def collect(path, now=None):
    now = time.time() if now is None else now
    db = sqlite3.connect(Path(path).resolve().as_uri() + '?mode=ro', uri=True, timeout=5)
    db.row_factory = sqlite3.Row
    try:
        db.execute('BEGIN')
        services = []
        for m in db.execute('SELECT id,name,type,active,interval,retry_interval FROM monitor ORDER BY id'):
            # The direct HTTP probe already represents application HTTPS.
            if m['name'] == 'Nihongo HTTPS':
                continue
            last = db.execute('SELECT status,time FROM heartbeat WHERE monitor_id=? ORDER BY id DESC LIMIT 1', (m['id'],)).fetchone()
            last_time = stamp(last['time']) if last else None
            state = last['status'] if last else None
            if not m['active'] or last_time is None or now-last_time > max(180, m['interval']*2+60):
                state = None
            periods = {}
            for label, seconds, table, bucket in [('24h',86400,'stat_minutely',60),('7d',604800,'stat_hourly',3600),('30d',2592000,'stat_hourly',3600)]:
                start = int((now-seconds)//bucket)*bucket
                row = db.execute('SELECT SUM(up) AS up,SUM(down) AS down,MIN(timestamp) AS first FROM '+table+' WHERE monitor_id=? AND timestamp>=? AND timestamp<=?', (m['id'], start, now)).fetchone()
                up, down = row['up'] or 0, row['down'] or 0
                periods[label] = {'percent': round(100*up/(up+down),3) if up+down else None,
                                  'checks': up+down, 'failed': down, 'since': row['first']}
            events = [{'time': stamp(r['time']), 'status': r['status']} for r in db.execute(
                'SELECT time,status FROM heartbeat WHERE monitor_id=? AND important=1 AND time>=? ORDER BY id DESC LIMIT 40',
                (m['id'], datetime.fromtimestamp(now-2592000, timezone.utc).strftime('%Y-%m-%d %H:%M:%S')))]
            points = []
            if m['type'] == 'http':
                points = [{'time': r['timestamp'], 'ping': r['ping'] if r['up'] else None} for r in db.execute(
                    'SELECT timestamp,ping,up FROM stat_minutely WHERE monitor_id=? AND timestamp>=? AND timestamp<=? ORDER BY timestamp',
                    (m['id'], now-86400, now))]
            services.append({'id': m['id'], 'name': m['name'], 'kind': m['type'], 'active': bool(m['active']),
                             'status': state, 'last_check': last_time, 'periods': periods, 'events': events, 'latency': points})
        return {'generated_at': now, 'services': services}
    finally:
        db.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--database', default='/opt/uptime-kuma/data/kuma.db')
    parser.add_argument('--output', default='/opt/nihongo-jouzu/monitor/uptime.json')
    args = parser.parse_args()
    data = collect(args.database)
    output = Path(args.output)
    temporary = output.with_suffix('.tmp')
    with temporary.open('w') as file:
        os.chmod(temporary, 0o640)
        json.dump(data, file, ensure_ascii=False, allow_nan=False)
    os.replace(temporary, output)


if __name__ == '__main__':
    main()
