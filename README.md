# NETWORK.Switch — Switch Manager

> 🔀 **Switch Manager** — the one switch UI of APK.audio: Netgear M4350 views over one switch or the whole fleet, and a MIB-driven view (read + write) for any SNMP switch through the PLUGIN.SNMP engine. Vanilla JS, no build step. APK:OS opens it as the **Network** display.
>
> **The plugin is the engine; this softapp is the only UI.** PLUGIN.SNMP serves no page (PLAN-3416.01).

---

## 🧩 Architectural Role
* **Family**: Soft App (`kind: web`, `class: execution`)
* **Category**: `HARDWARE_AND_NETWORK` — launcher group `Networking` › `Switch`
* **Pipeline Stage**: `07c` · Monitor
* **Talks to**: the OsApi server (`PODS/POD.THIN/WEB.OsApi/SRC/netgear_switches.py`), which runs `netgear-cli` from `PODS/POD.THICK/PLUGINS/PLUGIN.NETGEAR/SRC/apkaudio-netgear`; and, when framed by the shell, the shell's switch-bus store (`PODS/POD.THIN/OS/Network/switch-bus/switch-bus.js`). For any SNMP switch it talks to the PLUGIN.SNMP engine (`PODS/POD.THICK/PLUGINS/PLUGIN.SNMP`) at the same-origin `/plugins/snmp/` (`SNMP_BASE` in `js/state.js`). Nothing here speaks to a switch directly, and no switch credential reaches the browser.

---

**Docs:** [Manual](Documentation/%F0%9F%A7%A9Manual%20and%20Artifacts/MANUAL.md) · [Contracts](Documentation/%F0%9F%A4%9DStandards%20and%20Protocols/CONTRACTS.md) · [Character](Documentation/%F0%9F%8F%9BPhilosophy/CHARACTER.md) · [Development ideas](Documentation/%F0%9F%92%A1Notes%20and%20Ideas/DEVELOPMENT-IDEAS.md)

## ⚙️ Repository Overview
A standalone Git repository mounted at `PODS/POD.THIN/Softapps/HARDWARE_AND_NETWORK/NETWORK.Switch`.

| Path | What it is |
|---|---|
| `SWITCH/index.html` | The page: switch toggles, the nav, the push-confirmation modal. Loads the vendored SheetJS (`vendor/sheetjs/`) for `.xlsx` export. |
| `SWITCH/display.json` | The launcher manifest (`id: Networking_Switch`, `app: APK:Softapps/HARDWARE_AND_NETWORK/NETWORK.Switch/SWITCH/index.html`). |
| `SWITCH/js/state.js` | Shared state, `API_BASE = '/api/netgear'`, `SNMP_BASE = '/plugins/snmp/'` (PLUGIN.SNMP engine), the assumed-inventory paths, Refresh / Auto-refresh. |
| `SWITCH/js/boot.js` | Builds the switch toggles: live inventory → assumed inventory → candidates (below). |
| `SWITCH/js/api.js` | `apiCall` — the one place a tab asks a switch a question: simulator, then bus, then HTTP. |
| `SWITCH/js/bus.js` | Reads the retained `apkaudio-netgear` leaves through the parent shell (`window.parent.OS.switchBusRead`); speaks no MQTT itself. |
| `SWITCH/js/simulator.js` | Answers for an *assumed* switch: deterministic payloads built from the inventory row; documentation-range MACs/IPs only; every payload marked `simulated: true`. |
| `SWITCH/js/push.js` | The write path: the confirmation modal (old value, new value, simulated warning) and `POST /api/netgear/switches/<id>/set`. |
| `SWITCH/js/switches.js` | Manage Switches (add / remove), vendor handling (the server's `vendors` when `/api/netgear/switches` sends it, else `FALLBACK_VENDORS`). |
| `SWITCH/js/search.js` | Global search over every native switch — IPs, MACs, VLANs, ports, hostnames — plus MIB settings (label or value) on every switch with a host, via `mibSearch()`. |
| `SWITCH/js/tabs/*.js`, `SWITCH/js/editors/*.js` | One renderer per view; editors for device, ports and PoE. |
| `SWITCH/js/tabs/mib.js` | The MIB (SNMP) view: renders the engine's MIB-derived schema; reads by WALK, writes by SET after a confirmation. In All Switches mode it draws the chosen section once per switch, each read and written at its own host. |
| `SWITCH/config/switches.json` | The tracked inventory a technician edits (three M4350s today). |
| `SWITCH/config/pushlog.json` | The tracked audit trail of vendor-path writes, written by the server. MIB writes are logged by PLUGIN.SNMP and read from `/plugins/snmp/api/pushlog`. |
| `SWITCH/config/snapshots/` | Untracked: what each switch last answered, written by the server. |
| `SWITCH/test/` | `node --test SWITCH/test/*.test.js`: contract tests on recorded `/api/netgear/*` and `/plugins/snmp/*` responses (`fixtures/`), `apiCall` routing (simulator / bus / HTTP), `simulatedRead`, the shell-bus version guard, the vendored SheetJS pin. |
| `SWITCH/vendor/sheetjs/` | SheetJS CE 0.20.3, vendored (sha256 in `upstream.json`) so `.xlsx` export works offline. |

### The views
Visualize (port map, VLAN colours from the sorted set), Ports, MAC / Neighbors, PoE, LAG, VLANs, Trunks, QoS, MIB (SNMP), Push Log, Manage Switches, Switch Status.

### Where a switch list comes from — three answers, in order
1. **Live**: `GET /api/netgear/switches` — switches the server can reach.
2. **Assumed**: `config/switches.json` read as a static file — drawn dashed and answered by `simulator.js`. This is what makes the page work on the Storage-Portal nginx, on apk.audio and over `file://`, where `/api/netgear/` does not exist.
3. **Candidates**: `GET /api/network/candidates` — this host's own interfaces, drawn dimmed.

### Where a read comes from
An assumed switch is answered by the simulator and never over HTTP. A live one is first looked up on the bus (a bounded 2 s wait for the shell's retained leaves under `APK.audio/System/Protocols/netgear/Device/{host}/`); if no leaf carries it, `POST /api/netgear/switches/<id>/<action>`. A live switch is never simulated. The source of the last read is shown on the page.

### Server routes it uses (served by `netgear_switches.py`, OsApi)
```
GET    /api/netgear/switches
POST   /api/netgear/switches
DELETE /api/netgear/switches/<id>
POST   /api/netgear/switches/<id>/<command>
POST   /api/netgear/switches/<id>/set
GET    /api/netgear/pushlog
GET    /api/network/candidates
```

### Engine routes it uses (PLUGIN.SNMP, under `SNMP_BASE`)
```
GET    /plugins/snmp/api/schema
GET    /plugins/snmp/api/config
GET    /plugins/snmp/api/walk?oid=&host=
POST   /plugins/snmp/api/set   {oid, widget, value, host}
```

---

## 🚀 Usage & Integration
* **Web Portal Entry**: `SWITCH/display.json` → `APK:Softapps/HARDWARE_AND_NETWORK/NETWORK.Switch/SWITCH/index.html`; APK:OS also files it as the Network display (`PODS/POD.THIN/OS/Network/display.json`).
* **Declared topic**: `APK.audio/Gui/Softapps/Networking/Switch` (manifest only — the page publishes nothing).
* **Run**: inside the shell (served with the OsApi `server.py`) for live switches; open `SWITCH/index.html` from any static host or disk to get the assumed, simulated inventory.
* **Auto-refresh**: inside the shell it redraws when the bus says something new (no poll); elsewhere it falls back to a 5-second timer.
* **Tests**: `node --test SWITCH/test/*.test.js` (17). Contracts: [CONTRACTS](Documentation/%F0%9F%A4%9DStandards%20and%20Protocols/CONTRACTS.md).
* **After edits**: Soft Apps are baked into the `WEB.Frontend-Assets` (web-static) image; Storage-Portal (`:8080`) proxies `/APK:Softapps/` to it (PLAN-3421.01). Rebuild with `up-stack.sh WEB.Frontend-Assets` for a running bench to see a change.
* **Remote Repository**: `https://github.com/LikeDotAudio/APK.softapp.NETWORKING.git`

The only manifest is `SWITCH/display.json` (the stale root template card was removed 2026-10-30).

---

## 🏛 Philosophy
The principles the code follows, and where it shows them:

- **One switch UI; the plugin is the engine.** PLUGIN.SNMP keeps the MIB→schema engine, the live SNMP gateway and the API, and serves no page; this softapp is the only switch UI (owner decision 2026-10-30, PLAN-3416.01). The MIB tab renders whatever schema the engine returns and names no vendor, field or OID itself. — `SWITCH/js/tabs/mib.js`, `SNMP_BASE` in `SWITCH/js/state.js`
- **The window is never empty, and never lies about why.** Live → assumed → candidates; an empty list and an unreachable server are different sentences. — `SWITCH/js/boot.js`
- **A simulation is never mistaken for hardware.** Assumed switches are dashed, bannered and marked `simulated: true`; invented MACs and IPs come only from documentation ranges (RFC 7042, RFC 5737); identity comes from the inventory row, never invented. A live switch that is down stays an error. — `SWITCH/js/simulator.js`, `SWITCH/js/api.js`
- **A frame may not write to hardware.** Every Netgear write goes through a page-level modal, and a failed POST closes it with the error rather than leaving it on "Pushing..." that shows the old and new value and says *before* confirming when nothing will leave the browser; the server confirms and logs it to the push log. A MIB write asks for confirmation with the old and new value, the OID and the switch, shows the value the engine read back, and puts the control back on cancel or failure (`mibSet()` in `SWITCH/js/tabs/mib.js`); PLUGIN.SNMP logs every MIB write, and the Push Log tab merges its `/plugins/snmp/api/pushlog` with the vendor log, each row naming its path (`SWITCH/js/tabs/pushlog.js`). This is the path the doctrine `🏛Philosophy/Doctrine/readme.A frame may not write to hardware.md` cites. — `SWITCH/js/push.js`
- **Ask the bus before the switch; one bus connection.** Retained agent leaves answer reads without a login; the page reads the shell's store rather than opening a second MQTT client, and every access to the parent is guarded. — `SWITCH/js/bus.js`, `SWITCH/js/api.js`
- **Keep going on an error.** A server that does not answer at boot is a console note and the page falls through to the committed inventory; a cross-origin parent is the HTTP leg, not a fault; search skips (and says it skipped) candidates and non-native vendors instead of timing out on them. — `SWITCH/js/boot.js`, `SWITCH/js/bus.js`, `SWITCH/js/search.js`
- **Names are data, not code.** Toggle names are set with `textContent` and data attributes, never interpolated into handlers. — `SWITCH/js/boot.js`

## 📚 Wiki

The depth is in [Documentation/README.md](Documentation/README.md): [principles](Documentation/%F0%9F%8F%9BPhilosophy/PRINCIPLES.md), [architecture](Documentation/%F0%9F%A7%A9Manual%20and%20Artifacts/ARCHITECTURE.md), [delivery](Documentation/%F0%9F%8C%8DPublishing/DELIVERY.md).

<!-- wiki:smoke -->
**Smoke test** — ✅ PASS 2/2 since 2026-11-12 00:40 EST — [results](Documentation/%F0%9F%A7%A9Manual%20and%20Artifacts/SMOKE.md)
<!-- /wiki:smoke -->
