# AdminVPS monitoring

Since 2026-12-23 the [dashboard](https://78-17-240-144.sslip.io/status), Uptime Kuma and Telegram reports monitor AdminVPS alone. The website and its account API run on the same origin. Leave the optional MONITOR_ORIGIN and APP_ORIGINS settings empty for this deployment.

The dashboard reads the local status snapshot and the Kuma uptime export. The overview API retains its servers array for compatibility with existing clients. It contains one entry with the stable ID `primary`. The detail endpoint accepts the default request and the explicit primary ID. Unknown IDs return 404 for administrators.

The previous remote metrics SSH key and forced command have been retired on AdminVPS. No external collector or secondary frontend is required. Historical aggregate samples can still contain retired checks until the 32-day retention window expires. The daily report excludes them from both the service list and the overall health calculation.

## Verification

- Use `python3 /opt/uptime-kuma/daily_report.py preview` to check the last 24 hours without posting to Telegram.
- Check the overview, server details, applications and availability tabs as an administrator. The uptime table omits the duplicate HTTPS push check.
- Keep the AdminVPS sampling, uptime export and report timers active. The daily report runs at 22:00 Europe/Moscow.
- Both the dashboard and the alert sender depend on this VPS. A complete host outage can interrupt notifications.

See [deployment notes](../DEPLOYMENT.md) and [Uptime Kuma configuration](../uptime-kuma/README.md).
