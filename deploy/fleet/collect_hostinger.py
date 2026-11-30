#!/usr/bin/env python3
"""Hostinger snapshot, using public VPN metadata only; no configuration exports."""
import json
import os
from pathlib import Path
import subprocess
import sys
sys.path.insert(0, '/opt/amuru-monitor')
import collect_monitor as collector

def main():
    path = Path('/opt/amuru-monitor/status.json')
    try:
        previous = json.loads(path.read_text())
    except (OSError, ValueError):
        previous = {}
    collector.SERVICES = {'amnezia-awg2': 'VPN · AmneziaWG Docker'}
    data = collector.collect(previous, 'https://amuru.tech')
    for unit, label in [('awg-quick@awg0', 'VPN · AmneziaWG awg0'), ('caddy', 'HTTPS · Caddy')]:
        active = subprocess.run(['systemctl', 'is-active', '--quiet', unit]).returncode == 0
        data['services'].append({'name': label, 'status': 'running' if active else 'stopped'})
    try:
        outputs = [collector.command(['awg', 'show', 'all', field])
                   for field in ('latest-handshakes', 'transfer', 'endpoints')]
        peers = collector.peers_from(*outputs, data['generated_at'])
        for peer in peers:
            peer['id'] = 'host-' + peer['id']
        data['geo_cache'] = data['geo_cache'] | collector.locate_peers(peers, data, data['generated_at'])
        data['vpn']['peers'].extend(peers)
        data['vpn']['recent_count'] = sum(p['recent'] for p in data['vpn']['peers'])
        data['vpn']['available'] = True
    except (subprocess.SubprocessError, ValueError):
        pass
    data['history'][-1]['vpn_recent'] = data['vpn']['recent_count']
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False))
    os.chmod(temp, 0o600)
    os.replace(temp, path)
    # Retain geo cache locally; send only the dashboard snapshot over SSH.
    data.pop('geo_cache', None)
    subprocess.run(['ssh', '-T', '-i', '/opt/amuru-monitor/push_key', '-o', 'BatchMode=yes',
                    '-o', 'ConnectTimeout=8', '-o', 'StrictHostKeyChecking=yes',
                    '-o', 'UserKnownHostsFile=/opt/amuru-monitor/known_hosts',
                    'amuru-metrics@78.17.240.144'],
                   input=json.dumps(data), text=True, timeout=15, check=True)

if __name__ == '__main__':
    main()
