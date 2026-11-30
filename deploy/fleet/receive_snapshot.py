#!/usr/bin/env python3
"""Forced SSH command: accepts one bounded snapshot, never a shell command."""
import json
import os
from pathlib import Path
import sys
import time

def validate(raw):
    data = json.loads(raw)
    if not isinstance(data, dict) or not 0 <= time.time() - float(data['generated_at']) <= 90:
        raise ValueError('Invalid snapshot timestamp')
    for key in ('vpn', 'memory', 'disk', 'web'):
        if not isinstance(data.get(key), dict):
            raise ValueError('Invalid snapshot')
    for key in ('services', 'history'):
        if not isinstance(data.get(key), list):
            raise ValueError('Invalid snapshot')
    data.pop('geo_cache', None)
    return data

def main():
    raw = sys.stdin.buffer.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError('Snapshot too large')
    data = validate(raw)
    path = Path('/opt/nihongo-jouzu/monitor/hostinger/status.json')
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False))
    os.chmod(temp, 0o640)
    os.replace(temp, path)

if __name__ == '__main__':
    main()
