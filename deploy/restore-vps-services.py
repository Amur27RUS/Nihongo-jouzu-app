#!/usr/bin/env python3
"""Restore known Docker networks before starting existing VPS containers.
Never recreates containers, changes VPN keys, or disconnects running services.
"""
import json
import subprocess


def docker(*args):
    return subprocess.check_output(['docker', *args], text=True).strip()


def inspect(kind, name):
    return json.loads(docker(kind, 'inspect', name))[0]


def main():
    networks = {json.loads(line)['Name'] for line in docker('network', 'ls', '--format', 'json').splitlines()}
    specs = {
        'amnezia-dns-net': ('172.29.172.0/24', '172.29.172.1'),
        'nihongo-jouzu_default': ('172.18.0.0/16', '172.18.0.1'),
    }
    for name, (subnet, gateway) in specs.items():
        if name not in networks:
            labels = ['--label', 'com.docker.compose.network=default', '--label', 'com.docker.compose.project=nihongo-jouzu'] if name == 'nihongo-jouzu_default' else []
            docker('network', 'create', '--driver', 'bridge', '--subnet', subnet, '--gateway', gateway, *labels, name)
        info = inspect('network', name)
        if not any(c.get('Subnet') == subnet and c.get('Gateway') == gateway for c in info['IPAM']['Config']):
            raise RuntimeError('Unexpected subnet for ' + name + '; manual review required')
    expected = {
        'amnezia-dns': [('amnezia-dns-net', ['--ip', '172.29.172.254'])],
        'amnezia-awg2': [('bridge', []), ('amnezia-dns-net', ['--gw-priority', '-1'])],
        'nihongo-jouzu-app-1': [('nihongo-jouzu_default', ['--alias', 'app'])],
        'uptime-kuma': [('nihongo-jouzu_default', ['--alias', 'uptime-kuma'])],
        'nihongo-jouzu-web-1': [('nihongo-jouzu_default', ['--alias', 'web'])],
        'teamspeak-server': [('bridge', [])],
    }
    for name, connections in expected.items():
        container = json.loads(docker('inspect', name))[0]
        running = container['State']['Running']
        for network, options in connections:
            existing = container['NetworkSettings']['Networks'].get(network)
            current_id = inspect('network', network)['Id']
            if existing and existing['NetworkID'] == current_id:
                continue
            if running:
                raise RuntimeError('Network mismatch on running ' + name + '; manual review required')
            if existing:
                docker('network', 'disconnect', '-f', network, name)
            docker('network', 'connect', *options, network, name)
        if not running:
            docker('start', name)
        print(name + ': running')


if __name__ == '__main__':
    main()
