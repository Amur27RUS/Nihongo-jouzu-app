# Uptime Kuma and daily Telegram reports

This deployment runs separately in `/opt/uptime-kuma`, on the existing
`nihongo-jouzu_default` Docker network. Port 3001 binds only to localhost.
Caddy serves `https://uptime.78-17-240-144.sslip.io` through the `uptime-kuma`
network alias. Initialize the admin account **before** enabling the public proxy.
The official image is pinned to the tested 2.5.12 digest; update deliberately.
SQLite and Kuma history persist in `data/`.

`bootstrap.cjs` runs inside the Kuma container (where socket.io-client is already
installed). It initializes an `amur` account with a random password saved in
`data/.initial-admin.json`, six push monitors, and an independent HTTP check.
Copy `data/.push-monitors.json` to `push-monitors.json` in the deployment directory.
Both files are credentials: root-only, never commit them. Bootstrap is rerunnable
while the initial password remains valid; it does not reset an existing account.

`kuma-sample.timer` records sanitized snapshots every minute in `reports.sqlite3`
and pushes host service states to Kuma. Records are retained for 32 days.
Missing/stale collector snapshots are unknown, not successful. Intervals over
90 seconds without samples are gaps. CPU/RAM/latency averages are sample averages;
incidents and downtime are estimates at the sampling resolution. No client IPs,
locations, logins or secrets are included. VPN/TeamSpeak checks inspect container
state, not a complete tunnel or voice call. The HTTPS check calls `/api/session`.

`kuma-report.timer` sends one report at **22:00 Europe/Moscow**, for the preceding
24 hours (22:00–22:00). It does not send missed reports at an arbitrary reboot time.
`daily_report.py preview` prints a rolling-24-hour preview without contacting Telegram.
Reports include current state, uptime over observed time, gaps, outage episodes,
CPU/RAM mean and peak, HTTPS latency, active VPN peers, disk and current Fail2ban bans.

## Telegram setup

Create a bot with @BotFather, add it to the destination channel as administrator
with permission to post messages, and create `/opt/uptime-kuma/telegram.env`:

```
TELEGRAM_BOT_TOKEN=the-secret-token
TELEGRAM_CHAT_ID=@channel_username
```

For a private channel use its numeric chat ID. Set file mode 600. The service
loads credentials from this file; neither command arguments nor logs expose them.
Until this file exists, systemd skips the report service. Check the bot and channel
permissions using Telegram getMe/getChat/getChatMember before enabling delivery.
Do not put tokens in this repository or paste them into shell history.

Copy both `.service` and `.timer` files to `/etc/systemd/system/`, reload systemd,
and enable `kuma-sample.timer` and `kuma-report.timer`.
Kuma also sends incident and recovery notifications to the same channel.
The daily report remains independently scheduled at 22:00 Moscow. A SQLite delivery reservation prevents duplicate sends for a period.
If Telegram times out, delivery is marked `failed-or-uncertain`; check the channel
before manually clearing that reservation. There is intentionally no automatic
retry that could duplicate a message after an ambiguous network response.

## Operations and limits

Check `systemctl list-timers 'kuma-*'`, service journals, and `docker logs uptime-kuma`.
The full VPS outage cannot trigger an alert from software on that same VPS;
add an external monitor separately. No external monitoring account is provisioned
by this deployment. Back up Kuma's SQLite database using SQLite backup API (not a
live raw file copy), together with protected config and report history.


## Service alerts

Configured with `configure-alerts.cjs` through Kuma's authenticated Socket.IO API.
Six checks use the AmuruCompanion Telegram notification profile: AWG container,
DNS container, application container, Caddy container, TeamSpeak container, and
direct HTTPS. The duplicated HTTPS push monitor has no alert binding.
One retry is configured before DOWN, retry interval 60 seconds, repeating reminders
disabled (`resendInterval=0`). Recovery notifications are enabled by Kuma's normal
state-transition behavior. Push checks arrive every minute and have a 120-second
heartbeat timeout, so detection delay depends on failure type.

The notification profile is default for newly created monitors. Its Telegram token
is stored by Kuma in its protected database. Provisioning reads a temporary mode-600
`data/.telegram-alert.env` copied from the host Telegram config; remove that temporary
file after execution. Run with `--test` only when a labeled channel test is intended.
The initial admin credential file must still match the current admin password.

Verified six alert bindings, one notification profile, healthy monitor heartbeats,
and successful Telegram test delivery. No production service was stopped to test.
These alerts require Kuma and the VPS to run; complete VPS or Kuma failure needs
an independent external monitor. VPN/TeamSpeak checks still measure container state,
not end-to-end connectivity. Daily report outage history is collected separately.

## Availability tab in /status

The Nihongo admin panel now includes an Availability tab using existing owner and
administrator sessions. `GET /api/monitor/uptime` is authenticated and no-store.
`tools/collect_uptime.py` reads Kuma SQLite in read-only mode, exports only monitor
names/status, aggregate success counts, up to 40 state transitions per monitor,
and minute-level HTTP latency for 24 hours. It never exports notification config,
credentials, raw heartbeat responses, or monitor URLs/push tokens.

Install `deploy/nihongo-uptime.service` and `.timer` in systemd and enable the timer.
The exporter writes `/opt/nihongo-jouzu/monitor/uptime.json` atomically, mode 640,
group 10001, every 30 seconds. The existing application read-only monitor mount is
used; Kuma's database is not mounted into the web application. Missing exports
return 503, exports older than 90 seconds are marked stale, and old heartbeat
states display unknown rather than healthy.

Percentages match Kuma's successful/failed check aggregates, not elapsed uptime.
24 hours uses minute buckets; 7 and 30 days use hour buckets including the boundary
bucket. Unknown periods are excluded; startup/new monitors may have much less
history than the requested period. Source history is limited to Kuma's retention.
The duplicated HTTPS push check is omitted. This differs from the daily report,
which estimates durations using the separate host sampler and explicitly counts
unobserved gaps. Both are retained with their respective labels.

Validated with API authorization/logout tests, aggregate weighting and credential
exclusion tests, Chrome desktop/mobile checks, keyboard chart/tab navigation,
stale-state rendering, and a live authenticated smoke test with a temporary user
DB inside the deployed app container. No production accounts were added.

## Telegram formatting

Daily reports use Telegram HTML parse mode: bold titles and service names, blank
lines between service blocks, a separate load section, and a link to `/status`.
Dynamic service names are HTML-escaped. Incident/recovery messages use the same
layout with Liquid's `escape` filter for names and heartbeat messages.
`configure-alerts.cjs --template-only` updates only the notification profile,
without restarting or editing monitor checks. Formatting was verified locally
and by rendering the saved Kuma template for both DOWN and UP; no extra channel
message is required when changing layout.
