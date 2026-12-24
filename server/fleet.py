"""Small, privacy-preserving summaries of independently collected snapshots."""
import math


def number(value):
    return value if type(value) in (int, float) and math.isfinite(value) and value >= 0 else None


def percent(section):
    total, used = number(section.get('total')), number(section.get('used'))
    return round(100 * used / total, 1) if total and used is not None and used <= total else None


def summarize(data, now):
    stamp = number(data.get('generated_at'))
    if stamp is None:
        raise ValueError('Invalid snapshot timestamp')
    services = data['services']
    if not isinstance(services, list) or not services:
        raise ValueError('Missing service list')
    issues = [str(s['name'])[:100] for s in services
              if s.get('status') != 'running' or s.get('health') in ('unhealthy', 'starting')]
    if data['vpn'].get('available') is not True:
        issues.append('Нет показателей VPN')
    if data['web'].get('ok') is not True:
        issues.append('HTTPS не отвечает')
    stale = not 0 <= now - stamp <= 90
    metrics = dict(cpu=number(data.get('cpu_percent')), memory=percent(data['memory']),
                   disk=percent(data['disk']), disk_free=number(data['disk'].get('free')),
                   vpn=number(data['vpn'].get('recent_count')), uptime=number(data.get('uptime')))
    warnings = []
    for key, title, threshold in [('cpu', 'CPU', 90), ('memory', 'Память', 90), ('disk', 'Диск', 85)]:
        if metrics[key] is not None and metrics[key] >= threshold:
            warnings.append(f'{title}: {metrics[key]:.0f}%')
    return dict(generated_at=stamp, state='stale' if stale else 'degraded' if issues or warnings else 'healthy',
                services_total=len(services), services_up=sum(s.get('status') == 'running' and s.get('health') not in ('unhealthy', 'starting') for s in services),
                metrics=metrics, issues=issues, warnings=warnings)
