# NETWORK.Switch — Switch Manager

> 🔀 **Switch Manager** — the Netgear M4350 switch manager of APK.audio: eleven views over one switch or the whole fleet, in vanilla JS with no build step. APK:OS opens it as the **Network** display.

---

## 🧩 Architectural Role
* **Family**: Soft App (`kind: web`, `class: execution`)
* **Category**: `HARDWARE_AND_NETWORK` — launcher group `Networking` › `Switch`
* **Pipeline Stage**: `07c` · Monitor
* **Talks to**: the OsApi server (`PODS/POD.THIN/WEB.OsApi/SRC/netgear_switches.py`), which runs `netgear-cli` from `PODS/POD.THICK/PLUGINS/PLUGIN.NETGEAR/SRC/apkaudio-netgear`; and, when framed by the shell, the shell's switch-bus store (`PODS/POD.THIN/OS/Network/switch-bus/switch-bus.js`). Nothing here speaks to a switch directly, and no switch credential reaches the browser.

---

## ⚙️ Repository Overview
A standalone Git repository mounted at `PODS/POD.THIN/Softapps/HARDWARE_AND_NETWORK/NETWORK.Switch`.

| Path | What it is |
|---|---|
| `SWITCH/index.html` | The page: switch toggles, the nav, the push-confirmation modal. Loads SheetJS from `cdn.sheetjs.com` for `.xlsx` export. |
| `SWITCH/display.json` | The launcher manifest (`id: Networking_Switch`, `app: APK:Softapps/HARDWARE_AND_NETWORK/NETWORK.Switch/SWITCH/index.html`). |
| `SWITCH/js/state.js` | Shared state, `API_BASE = '/api/netgear'`, the assumed-inventory paths, Refresh / Auto-refresh. |
| `SWITCH/js/boot.js` | Builds the switch toggles: live inventory → assumed inventory → candidates (below). |
| `SWITCH/js/api.js` | `apiCall` — the one place a tab asks a switch a question: simulator, then bus, then HTTP. |
| `SWITCH/js/bus.js` | Reads the retained `apkaudio-netgear` leaves through the parent shell (`window.parent.OS.switchBusRead`); speaks no MQTT itself. |
| `SWITCH/js/simulator.js` | Answers for an *assumed* switch: deterministic payloads built from the inventory row; documentation-range MACs/IPs only; every payload marked `simulated: true`. |
| `SWITCH/js/push.js` | The write path: the confirmation modal (old value, new value, simulated warning) and `POST /api/netgear/switches/<id>/set`. |
| `SWITCH/js/switches.js` | Manage Switches (add / remove), vendor handling (`DESCRIBED_VENDORS = ['netgear', 'trendnet']`). |
| `SWITCH/js/search.js` | Global search over every native switch — IPs, MACs, VLANs, ports, hostnames. |
| `SWITCH/js/tabs/*.js`, `SWITCH/js/editors/*.js` | One renderer per view; editors for device, ports and PoE. |
| `SWITCH/config/switches.json` | The tracked inventory a technician edits (three M4350s today). |
| `SWITCH/config/pushlog.json` | The tracked audit trail of writes, written by the server. |
| `SWITCH/config/snapshots/` | Untracked: what each switch last answered, written by the server. |
| `SWITCH/check_vendor_sets.mjs` | Checks that `VENDORS` in `netgear_switches.py` and `DESCRIBED_VENDORS` in `switches.js` agree (exit 0 / 1 / 3). |

### The views
Visualize (port map, VLAN colours from the sorted set), Ports, MAC / Neighbors, PoE, LAG, VLANs, Trunks, QoS, Push Log, Manage Switches, Switch Status.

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

---

## 🚀 Usage & Integration
* **Web Portal Entry**: `SWITCH/display.json` → `APK:Softapps/HARDWARE_AND_NETWORK/NETWORK.Switch/SWITCH/index.html`; APK:OS also files it as the Network display (`PODS/POD.THIN/OS/Network/display.json`).
* **Declared topic**: `APK.audio/Gui/Softapps/Networking/Switch` (manifest only — the page publishes nothing).
* **Run**: inside the shell (served with the OsApi `server.py`) for live switches; open `SWITCH/index.html` from any static host or disk to get the assumed, simulated inventory.
* **Auto-refresh**: inside the shell it redraws when the bus says something new (no poll); elsewhere it falls back to a 5-second timer.
* **Check**: `node SWITCH/check_vendor_sets.mjs` — currently exits 3 (see the note under Philosophy).
* **After edits**: Soft Apps are baked into the `WEB.Frontend-Assets` and `DATABASE.server.SQL` images; rebuild both (`up-stack.sh WEB.Frontend-Assets`, `up-stack.sh DATABASE.server.SQL`) for a running bench to see a change.
* **Remote Repository**: `https://github.com/LikeDotAudio/APK.softapp.NETWORKING.git`

The root `display.json` (`"entry": "main.py"`, "NMOS Broadcast") is an old template card; the live manifest is `SWITCH/display.json`.

---

## 🏛 Philosophy
The principles the code follows, and where it shows them:

- **The window is never empty, and never lies about why.** Live → assumed → candidates; an empty list and an unreachable server are different sentences. — `SWITCH/js/boot.js`
- **A simulation is never mistaken for hardware.** Assumed switches are dashed, bannered and marked `simulated: true`; invented MACs and IPs come only from documentation ranges (RFC 7042, RFC 5737); identity comes from the inventory row, never invented. A live switch that is down stays an error. — `SWITCH/js/simulator.js`, `SWITCH/js/api.js`
- **A frame may not write to hardware.** Every write goes through a page-level modal that shows the old and new value and says *before* confirming when nothing will leave the browser; the server confirms and logs it to the push log. This is the path the doctrine `🏛Philosophy/Doctrine/readme.A frame may not write to hardware.md` cites. — `SWITCH/js/push.js`
- **Ask the bus before the switch; one bus connection.** Retained agent leaves answer reads without a login; the page reads the shell's store rather than opening a second MQTT client, and every access to the parent is guarded. — `SWITCH/js/bus.js`, `SWITCH/js/api.js`
- **Keep going on an error.** A server that does not answer at boot is a console note and the page falls through to the committed inventory; a cross-origin parent is the HTTP leg, not a fault; search skips (and says it skipped) candidates and non-native vendors instead of timing out on them. — `SWITCH/js/boot.js`, `SWITCH/js/bus.js`, `SWITCH/js/search.js`
- **Names are data, not code.** Toggle names are set with `textContent` and data attributes, never interpolated into handlers. — `SWITCH/js/boot.js`
- **Where it does not hold:**
  - `check_vendor_sets.mjs` looks for the server at `PODS/APK:web:OsApi/SRC/netgear_switches.py`, a pre-rename path; the file is at `PODS/POD.THIN/WEB.OsApi/SRC/netgear_switches.py`, so the check exits 3. The two sets do agree today (`netgear`, `trendnet`).
  - `confirmPush()` awaits the `/set` POST with no `catch`: a network failure leaves the modal open on "Pushing..." with the button disabled, against the Soft Apps rule of no uncaught promise rejections.
