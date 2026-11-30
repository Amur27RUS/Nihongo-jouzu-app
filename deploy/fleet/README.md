# Two-server monitoring

Deployed 2026-11-24 (Europe/Moscow).

- Primary VPS: `78.17.240.144`, existing Nihongo app, accounts, Kuma, reports.
- Hostinger: `147.93.72.85`, `https://amuru.tech/status`, Caddy HTTPS gateway.
- Both panel URLs use the same accounts and administrator roles. Cookies are separate per domain.
- The gateway exposes only the monitor page/assets, session, login/logout and monitor APIs. The existing Japanese app stays on the primary VPS.

## Data flow

Hostinger runs `collect_hostinger.py` plus `tools/collect_monitor.py` in `/opt/amuru-monitor`. The systemd timer runs every 30 seconds. Both the Docker AmneziaWG instance and host `awg0` are observed without exporting configuration/private keys. The existing consented ipwho.is geolocation is used for peer locations.

The root-only `push_key` connects to `amuru-metrics@78.17.240.144`. Its authorized key uses `restrict`, a source restriction to the Hostinger IP, and a forced `/usr/local/bin/amuru-receive-snapshot` command. No shell, forwarding or root access is granted. The old server's host key is pinned in `known_hosts`.

The receiver validates a bounded snapshot and atomically writes `/opt/nihongo-jouzu/monitor/hostinger/status.json`, mode 0640, group 10001. The web container mounts the monitor directory read-only. The API uses an explicit two-value server allowlist and requires an existing administrator session; no caller-controlled paths.

`MONITOR_ORIGIN=https://amuru.tech` in the primary `.env` permits this origin on login/logout and monitor mutations. The additional `APP_ORIGINS=https://amuru.tech` explicitly permits registration and progress writes for the shared-progress frontend described below. Other origins are still rejected and no CORS access is enabled.

## Secondary Japanese frontend with shared progress

Both `https://amuru.tech/nihongo` and `/nihongo/` directly return the app (200, without a trailing-slash redirect). Caddy serves the independently deployed `index.html` from `/opt/nihongo-frontend` on Hostinger. API requests under `/nihongo/api/` are stripped to `/api/` and forwarded over verified HTTPS to the existing primary backend. Only session, login, logout, register and progress endpoints are exposed through this route. Both addresses therefore use the same accounts, revisions and progress, with no periodic copying or divergent databases. Sessions on the new domain are shared with `/status`; authorization still determines dashboard access.

The frontend explicitly selects `/nihongo/api/` for the `/nihongo` path and its descendants, and `/api/` at the main deployment. This supports the address without a trailing slash. Existing anonymous local progress stays in each browser origin until the app's normal account import/synchronization takes place.

## Fleet overview

The default dashboard tab is Overview, showing both VPS cards. The administrator-only `/api/monitor/overview` returns a small allowlisted summary with CPU, RAM, disk, recent VPN configurations, service counts, uptime and snapshot timestamps; it does not expose peer addresses, geo cache or credentials. Missing/corrupt snapshots affect only their respective card. Snapshots older than 90 seconds or in the future are stale, and the browser masks stale metrics and downgrades status even between polls. Loss of the API connection never leaves green status indicators visible. Initial load and refresh are every 30 seconds; clearing the session also invalidates in-flight responses.

CPU/RAM at 90% or disk usage at 85% triggers a visual warning from the latest sample only, not a new Telegram alert or a sustained-load determination. The detailed Server and VPN, Nihongo users and availability tabs remain available, with keyboard navigation across all four tabs.

The primary VPS is displayed as **AdminVPS** in the overview, server selector and daily Telegram report; the internal `primary` identifier is unchanged. `monitor-theme.css` supplies a Taiga-inspired native CSS appearance (no Angular dependency), with light mode by default and a persistent light/dark switch. The pre-paint theme choice and toggle both tolerate unavailable local storage. Chart colors, badges, tables, controls and mobile layouts share theme tokens; the 3D scene retains its dark background.

The digital globe uses a single 1,000-point star field, a transparent unlit shell without ocean fill or atmosphere, dotted land generated once from the bundled Natural Earth GeoJSON, and cyan connection arcs. The additive, double-sided land texture has a transparent background, so stars and far-side connections remain visible; picking targets markers rather than an opaque globe. Star rotation and traffic animation respect reduced-motion preferences. Rendering remains capped at roughly 30 fps with pixel ratio capped at 1.5 and pauses while hidden. Geolocation privacy, marker picking and the keyboard-accessible location selector are retained. Scene construction, private labels, preserved arcs and logout cleanup were exercised with real Three.js geometry and a mocked renderer; GPU rendering is not covered by that check.

This is a second frontend deployment, not automatic database failover. If the primary VPS fails, the Hostinger page can still load, but account login and server progress synchronization cannot work until the shared backend recovers. Shared-progress writes and reads through both public URLs were verified using a temporary account which was removed afterward. Deploy later frontend updates to `/opt/nihongo-frontend/index.html` as well as the primary app.

## Alerts and reports

`add-monitors.cjs` runs inside the existing Kuma container, reads the existing admin credentials locally, and adds six Hostinger checks idempotently. Five are pushes (collection freshness, Docker VPN, host VPN, Caddy, HTTPS); one is a direct HTTPS probe from the primary VPS. The duplicate HTTPS push has no Telegram alert. Checks have one retry and no periodic reminder spam. No destructive outage test is performed.

The existing report/sampling timers remain in place. Reports include two groups of services and separate load summaries; the schedule remains 22:00 Europe/Moscow. Missing remote observations remain unknown; stale/missing collection is explicitly down. New-server history starts at installation, with previous periods shown as unobserved.

VPN checks confirm the interface/service/container state, not end-to-end client connectivity. The dashboard, history and Telegram scheduler currently depend on the primary VPS. If it is fully offline, no independent alert can be emitted by this setup; independent external monitoring would be a separate step.

## Deployment and verification

Caddy was installed from Ubuntu's repository, UFW TCP 80/443 allowed, existing VPN rules preserved. Hostinger DNS apex A changed from `2.57.91.91` to `147.93.72.85`; the `www` CNAME was preserved. No DNS snapshots were available at deployment. A Let's Encrypt certificate was issued automatically.

Primary files were backed up in `/opt/amuru-fleet-backup` and the app database via `deploy/backup.sh`. The original new-server Caddy config is `/opt/amuru-monitor/Caddyfile.before`. Collector and Caddy start automatically; existing VPN instances were not restarted.

Tests: `python -m unittest discover -s tests`, inline JavaScript syntax, authenticated smoke test against both mounted snapshots using a temporary database, HTTPS page/session checks and unauthenticated monitor rejection. New Kuma checks were inspected for successful status and Telegram bindings. Production user records were not modified by tests.

To remove the remote collector, stop/disable `amuru-monitor.timer` on Hostinger and revoke its specific authorized key on the primary. Restore app/compose/report files from the backup and rebuild only the app for a full code rollback. Restore DNS only if deliberately moving the domain back; the former address is not this VPS.
