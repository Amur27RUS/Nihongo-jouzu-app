# VPS network recovery — 2026-11-19

After container recreation, `amnezia-awg2` was attached only to Docker's `bridge`, while `amnezia-dns` lived on `amnezia-dns-net` at `172.29.172.254`. A DNS lookup from the VPN container timed out.

Applied without restarting either container:

```sh
docker network connect --gw-priority -1 amnezia-dns-net amnezia-awg2
```

Verified: DNS lookups for example.com and teamspeak.com succeed from the VPN container. The default route remains via `172.17.0.1` on eth0. The DNS network is reachable on eth1 and the existing VPN NAT rules cover eth1. Docker retains this attachment across container restarts; a full container recreation must include both networks with the DNS gateway priority below the primary network.

TeamSpeak currently runs version 6.0.0-beta13.1, exposing UDP 9987 and TCP 30033. Its startup at 2026-11-18 22:43 UTC generated a new admin privilege key, indicating fresh provisioning. No TeamSpeak settings were changed during this diagnosis. Screen-sharing functionality requires a test with actual clients; functioning voice ports alone cannot validate it.

## 2026-11-22: missing Docker networks after reboot

All custom Docker networks were absent while existing containers still referenced
old network IDs. Docker reported `failed to set up container networking: network
... not found`. TeamSpeak, using the default bridge, started. Docker.service was
also disabled (it had been activated through dependencies/socket access).
The surviving evidence does not identify who or what removed the network state.

Recovery preserved all containers and data: recreate `amnezia-dns-net`
(172.29.172.0/24, gateway .1) and `nihongo-jouzu_default` (172.18.0.0/16),
disconnect stale endpoints on stopped containers, then reconnect to current IDs.
DNS keeps 172.29.172.254. AWG uses the default bridge for its default route and
amnezia-dns-net with gateway priority -1. Both eth0 and eth1 have NAT rules.
Application network aliases are app, web, and uptime-kuma.

Docker and containerd are now enabled at boot. `nihongo-vps-startup.service`
runs `restore-vps-services.py` after Docker starts, checks expected network
subnets, restores missing networks, and starts the six existing containers.
It refuses to disconnect a running container with mismatched networks, and never
recreates containers or changes VPN credentials. Install the unit in
/etc/systemd/system and enable it. Unexpected subnet/configuration mismatches
require operator investigation; check the unit journal rather than pruning Docker.

Verified: app and Kuma HTTPS 200, app/Kuma/DNS Docker health checks, AWG DNS lookup,
default route, NAT rules, startup service execution, and Telegram report delivery.
A full VPS reboot was not performed during recovery.
