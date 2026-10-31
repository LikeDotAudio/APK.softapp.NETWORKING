# 🔍 Architecture audit — NETWORK.Switch (2026-10-30)

Audited against the APK.audio multi-repo architecture standard: coupling, boundaries, duplication, contracts.
← [Audits](INDEX.md) · Improvements: [🛣Roadmap/IMPROVEMENTS.md](../%F0%9F%9B%A3Roadmap/IMPROVEMENTS.md)

## Bounded context
The one switch UI of APK.audio: Netgear M4350 views (ports, PoE, LAG, VLANs, QoS, push log…) over one switch or the fleet, plus a MIB-driven read/write view for any SNMP switch via the PLUGIN.SNMP engine. Vanilla JS, classic `<script>` globals, no build step, ~3.7 k lines. Sampled: both `display.json`s, `README.md`, `SWITCH/index.html`, `js/state.js`, `js/api.js`, `js/bus.js`, `js/boot.js`, `js/push.js`, `js/switches.js`, `js/tabs/mib.js`, `check_vendor_sets.mjs`, `config/switches.json`.

## Context map
| Talks to | How (topic / endpoint / file / import) | Relationship |
|---|---|---|
| WEB.OsApi (`netgear_switches.py`) | HTTP `/api/netgear/switches[/<id>/<action>|/set]`, `/api/network/candidates` | Customer–Supplier |
| PLUGIN.NETGEAR (`apkaudio-netgear`) | indirectly: OsApi runs `netgear-cli`; retained leaves read through the shell | Customer–Supplier (via OsApi / bus) |
| OS shell (`OS/Network/switch-bus/switch-bus.js`) | `window.parent.OS.switchBus*`, contract v1 in CONTRACTS.md, version-guarded in `js/bus.js` | Conformist to a documented, versioned API |
| PLUGIN.SNMP | HTTP `/plugins/snmp/…` (`SNMP_BASE`, overridable by `window.APK_SNMP_BASE`) — schema, WALK, SET, `/api/pushlog` | Customer–Supplier via the plugin gateway (house rule) |
| SheetJS CE 0.20.3 | vendored at `SWITCH/vendor/sheetjs/` (sha256 pinned) | Conformist |

## Scorecard
| Category | Score (0–3) | Finding |
|---|---|---|
| Coupling & Cohesion | 2 | Runtime goes through HTTP, the plugin gateway and a versioned shell API; nothing reads another repo's source. Gap: the push log is still written into this tracked tree by OsApi (handoff). |
| Boundary Integrity | 2 | One request funnel and one write path; no credential reaches the browser; no script off the internet. Gap: routes keyed by inventory id, not serial/MAC (handoff to OsApi). |
| Duplication Control | 2 | The server's vendor list wins when sent; the static fallback is held to the contract fixture. One manifest. Gap: the server does not send `vendors` yet (handoff). |
| Testing & Contracts | 3 | `node --test SWITCH/test/*.test.js`: recorded-response contract tests for `/api/netgear` and `/plugins/snmp`, `apiCall` routing, simulator, shell-bus version. |
| Change management | 2 | The shell API is versioned; the HTTP shapes are pinned by recorded fixtures. Gap: no version field on the netgear routes or the SNMP schema. |
Score key: 3 meets the standard · 2 minor gaps · 1 significant gaps · 0 absent / violated.

## Findings
1. **Good — one funnel for reads.** [`SWITCH/js/api.js`](../../SWITCH/js/api.js) is the only place a tab asks a question; assumed switches are answered by `simulator.js` and marked `simulated: true`; a live row is never simulated (explicit comment, now tested).
2. **Good — plugin, not a port.** The MIB view talks to PLUGIN.SNMP at same-origin `/plugins/snmp/` (`js/state.js`) — matches the one-gateway house rule; the plugin serves no page.
3. **Waiting on WEB.OsApi (handoff filed) — identity by id.** Routes key on `"id": "switch-1"`; rows carry `serial` and `mac` (asserted by `contract.test.js`). House rule: identity = serial/MAC. The MIB view reading each switch at its host is transport, not identity.
4. **Waiting on WEB.OsApi (handoff filed) — vendor list in the response.** The page adopts `vendors` from `/api/netgear/switches`; the server does not send it yet, so the fallback still answers.
5. **Waiting on WEB.OsApi (handoff filed) — tracked file as server state.** `SWITCH/config/pushlog.json` is tracked yet written by OsApi at runtime.
6. **Waiting on the OS (handoff filed) — shell declares its bus version.** `js/bus.js` checks `OS.switchBusVersion`; the shell does not set it yet (absent reads as v1).
7. **Smoke page present** — [SMOKE.md](../%F0%9F%A7%A9Manual%20and%20Artifacts/SMOKE.md).
