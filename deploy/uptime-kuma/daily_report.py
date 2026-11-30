#!/usr/bin/env python3
"""Local aggregate history, explicit coverage gaps, one scheduled Telegram report.
No VPN endpoint addresses, user identities or credentials enter the report database.
"""
import argparse
from datetime import datetime, timedelta
import json
from html import escape
import os
from pathlib import Path
import sqlite3
import time
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

ROOT = Path('/opt/uptime-kuma')
SNAPSHOT = Path('/opt/nihongo-jouzu/monitor/status.json')
MSK = ZoneInfo('Europe/Moscow')
MAX_GAP = 90


def connect(path):
    db = sqlite3.connect(path)
    db.execute('CREATE TABLE IF NOT EXISTS samples (time REAL PRIMARY KEY, data TEXT NOT NULL)')
    db.execute('CREATE TABLE IF NOT EXISTS deliveries (period TEXT PRIMARY KEY, status TEXT NOT NULL)')
    return db


def sanitize(raw, now):
    if not 0 <= now - raw.get('generated_at', 0) <= 90:
        return {'services': {}}
    states = {}
    for service in raw.get('services', []):
        status = service.get('status')
        states[service['name']] = (None if status == 'unknown' else
            status == 'running' and service.get('health') not in ('unhealthy', 'starting'))
    states['Nihongo HTTPS'] = raw.get('web', {}).get('ok')
    memory, disk = raw.get('memory', {}), raw.get('disk', {})
    return {'services': states, 'cpu': raw.get('cpu_percent'),
            'memory': memory.get('used', 0) / memory['total'] * 100 if memory.get('total') else None,
            'disk': disk.get('used', 0) / disk['total'] * 100 if disk.get('total') else None,
            'latency': raw.get('web', {}).get('latency_ms'),
            'vpn': raw.get('vpn', {}).get('recent_count'),
            'banned': raw.get('security', {}).get('currently_banned')}


def current_data(now):
    try:
        raw = json.loads(SNAPSHOT.read_text())
    except (OSError, ValueError):
        raw = {}
    data = sanitize(raw, now)
    try:
        with urllib.request.urlopen('http://127.0.0.1:3001/api/entry-page', timeout=3) as response:
            data['services']['Uptime Kuma'] = response.status == 200
    except Exception:
        data['services']['Uptime Kuma'] = False
    try:
        remote = sanitize(json.loads((SNAPSHOT.parent / 'hostinger/status.json').read_text()), now)
    except (OSError, ValueError, TypeError):
        remote = {'services': {}}
    data['hostinger'] = remote
    data['services']['Hostinger · сбор метрик'] = bool(remote['services'])
    for name in ('VPN · AmneziaWG Docker', 'VPN · AmneziaWG awg0', 'HTTPS · Caddy'):
        data['services']['Hostinger · ' + name] = remote['services'].get(name)
    data['services']['Hostinger · HTTPS'] = remote['services'].get('Nihongo HTTPS')
    return data


def sample(db, now):
    data = current_data(now)
    db.execute('INSERT OR REPLACE INTO samples VALUES (?, ?)', (now, json.dumps(data)))
    db.execute('DELETE FROM samples WHERE time < ?', (now - 32 * 86400,))
    db.commit()
    config = ROOT / 'push-monitors.json'
    if config.exists():
        for name, token in json.loads(config.read_text()).items():
            state = data['services'].get(name)
            if state is None:
                continue  # Missing heartbeats become down in Kuma; never fake success.
            query = urllib.parse.urlencode({'status': 'up' if state else 'down', 'msg': 'Host collector check'})
            try:
                with urllib.request.urlopen('http://127.0.0.1:3001/api/push/' + token + '?' + query, timeout=3) as r:
                    if not json.load(r).get('ok'):
                        print('Kuma rejected a push check', flush=True)
            except Exception:
                print('Kuma push unavailable', flush=True)


def summarize(rows, start, end, name):
    up = down = incidents = 0
    last_state = None
    last_end = start
    for i, (stamp, data) in enumerate(rows):
        stop = min(end, stamp + MAX_GAP, rows[i + 1][0] if i + 1 < len(rows) else end)
        begin = max(start, stamp)
        if stop <= begin:
            continue
        state = data['services'].get(name)
        if begin > last_end:
            last_state = None
        if state is True:
            up += stop - begin
        elif state is False:
            down += stop - begin
            if last_state is not False:
                incidents += 1
        last_state, last_end = state, stop
    return up, down, max(0, end - start - up - down), incidents


def duration(seconds):
    return f'{seconds / 60:.1f} мин'


def render(db, start, end, current):
    rows = [(t, json.loads(d)) for t, d in db.execute(
        'SELECT time, data FROM samples WHERE time >= ? AND time <= ? ORDER BY time', (start - MAX_GAP, end))]
    names = sorted(set(current['services']).union(*(set(d['services']) for _, d in rows)),
                   key=lambda name: (name.startswith('Hostinger · '), name))
    lines = ['📊 <b>VPS · ежедневный отчёт</b>',
             datetime.fromtimestamp(start, MSK).strftime('%d.%m %H:%M') + ' — ' + datetime.fromtimestamp(end, MSK).strftime('%d.%m %H:%M МСК'), '']
    lines.append('<b>Сейчас:</b> ' + ('✅ все сервисы работают' if names and all(current['services'].get(n) is True for n in names) else '⚠️ есть сбои или нет свежих данных'))
    lines += ['', '<b>ДОСТУПНОСТЬ СЕРВИСОВ</b>', '']
    if not names:
        lines.append('⚪ Нет данных наблюдения за сервисами.')
    group = None
    for name in names:
        server = 'HOSTINGER' if name.startswith('Hostinger · ') else 'AdminVPS'
        if server != group:
            lines += [f'<b>{server}</b>', '']
            group = server
        up, down, unknown, incidents = summarize(rows, start, end, name)
        state = current['services'].get(name)
        icon = '✅' if state is True else '❌' if state is False else '⚪'
        availability = f'{100 * up / (up + down):.2f}%' if up + down else 'нет данных'
        status = 'работает' if state is True else 'недоступен' if state is False else 'нет свежих данных'
        lines.append(f'{icon} <b>{escape(name)}</b> — {status}')
        lines.append(f'<b>{availability}</b> · сбоев: {incidents} · простой: {duration(down)}')
        if unknown >= 60:
            lines.append(f'Без наблюдений: {duration(unknown)}')
        lines.append('')
    lines += ['<b>НАГРУЗКА</b>', '<i>Средняя / максимум за наблюдаемое время</i>']
    for key, title, unit in [('cpu', 'CPU', '%'), ('memory', 'RAM', '%'), ('latency', 'HTTPS', ' мс'), ('vpn', 'Активные VPN-клиенты', '')]:
        values = [d[key] for t, d in rows if t >= start and d.get(key) is not None]
        if values:
            lines.append(f'• {title}: <b>{sum(values)/len(values):.1f}{unit} / {max(values):.1f}{unit}</b>')
    if current.get('disk') is not None:
        lines.append(f'• Диск сейчас: <b>{current["disk"]:.1f}%</b> занят')
    if current.get('banned') is not None:
        lines.append(f'• Fail2ban: <b>{current["banned"]}</b> заблокированных IP сейчас')
    if 'hostinger' in current:
        lines += ['', '<b>HOSTINGER · НАГРУЗКА</b>']
        for key, title, unit in [('cpu', 'CPU', '%'), ('memory', 'RAM', '%'), ('vpn', 'Активные VPN-клиенты', '')]:
            values = [d['hostinger'][key] for t, d in rows if t >= start and d.get('hostinger', {}).get(key) is not None]
            if values:
                lines.append(f'• {title}: <b>{sum(values)/len(values):.1f}{unit} / {max(values):.1f}{unit}</b>')
        remote = current['hostinger']
        if remote.get('disk') is not None:
            lines.append(f'• Диск сейчас: <b>{remote["disk"]:.1f}%</b> занят')
        if not remote.get('services'):
            lines.append('⚪ Нет свежих данных с Hostinger.')
    lines += ['', '<i>Доступность рассчитана только за время наблюдений. VPN проверяется по состоянию интерфейса или контейнера, TeamSpeak — контейнера.</i>',
              '', '<a href="https://amuru.tech/status">Панель двух серверов →</a>',
              '<a href="https://78-17-240-144.sslip.io/status">Прямой адрес основной панели</a>']
    return '\n'.join(lines)


def report_window(now):
    end = datetime.fromtimestamp(now, MSK).replace(hour=22, minute=0, second=0, microsecond=0)
    if end.timestamp() > now:
        end -= timedelta(days=1)
    return end.timestamp() - 86400, end.timestamp()


def send(db, text, period):
    token, chat = os.environ.get('TELEGRAM_BOT_TOKEN'), os.environ.get('TELEGRAM_CHAT_ID')
    if not token or not chat:
        raise SystemExit('Telegram token or channel is not configured')
    if len(text) > 4096:
        raise SystemExit('Report exceeds Telegram message limit')
    # Reserve BEFORE sending: network ambiguity must not cause duplicate channel posts.
    try:
        db.execute('INSERT INTO deliveries VALUES (?, ?)', (period, 'pending'))
        db.commit()
    except sqlite3.IntegrityError:
        print('Report already attempted for this period; inspect deliveries before manual retry')
        return
    payload = json.dumps({'chat_id': chat, 'text': text, 'parse_mode': 'HTML', 'disable_web_page_preview': True}).encode()
    request = urllib.request.Request('https://api.telegram.org/bot' + token + '/sendMessage', data=payload,
                                     headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            if not json.load(response).get('ok'):
                raise ValueError('Telegram rejected report')
    except Exception:
        db.execute('UPDATE deliveries SET status=? WHERE period=?', ('failed-or-uncertain', period))
        db.commit()
        raise SystemExit('Telegram delivery failed or uncertain; inspect channel before retrying (credentials redacted)')
    db.execute('UPDATE deliveries SET status=? WHERE period=?', ('sent', period))
    db.commit()
    print('Daily report delivered')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['sample', 'preview', 'send'])
    args = parser.parse_args()
    os.umask(0o077)
    db = connect(ROOT / 'reports.sqlite3')
    now = time.time()
    if args.action == 'sample':
        sample(db, now)
        return
    current = current_data(now)
    start, end = report_window(now) if args.action == 'send' else (now - 86400, now)
    message = render(db, start, end, current)
    if args.action == 'preview':
        print(message)
    else:
        send(db, message, datetime.fromtimestamp(end, MSK).isoformat())


if __name__ == '__main__':
    main()
