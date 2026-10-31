# 🛣 Improvements — NETWORK.Switch (from the 2026-10-30 architecture audit)

What this repo should change to meet the standard, most valuable first. Source: [🔍Audits/ARCHITECTURE-AUDIT.md](../%F0%9F%94%8DAudits/ARCHITECTURE-AUDIT.md).
← [Roadmap](INDEX.md)

| # | Improvement | Category | Effort (S/M/L) | Evidence |
|---|---|---|---|---|
| 1 | `GET /api/netgear/switches` returns `vendors` (the page already adopts it); then re-record `SWITCH/test/fixtures/api_netgear_switches.json` from the server. **Waiting on WEB.OsApi (handoff filed).** | Duplication Control | S | `SWITCH/js/switches.js` `FALLBACK_VENDORS`, `js/boot.js` |
| 2 | Key switches by serial/MAC in the routes; then select/persist by serial in the page. **Waiting on WEB.OsApi (handoff filed).** | Boundary Integrity | M | `SWITCH/config/switches.json`, `/api/netgear/switches/<id>/…` |
| 3 | Move the runtime-written push log out of the tracked tree (server state volume), keep only a seed. **Waiting on WEB.OsApi (handoff filed).** | Coupling & Cohesion | S | `SWITCH/config/pushlog.json` |
| 4 | The shell declares `OS.switchBusVersion = 1` (the page's guard and the v1 contract are delivered). **Waiting on the OS / root repo (handoff filed).** | Coupling & Cohesion | S | `PODS/POD.THIN/OS/Network/switch-bus/switch-bus.js` |

Delivered items: see [🌍Publishing/DELIVERY.md](../%F0%9F%8C%8DPublishing/DELIVERY.md).
