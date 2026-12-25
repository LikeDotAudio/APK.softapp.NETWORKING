# Architecture — NETWORK.Switch

## Use

- **In the shell**: Launch Pad → **Networking** › **Switch** → **Switch Manager** (🔀), or the OS **Network**
  display (`PODS/POD.THIN/OS/Network/display.json` frames the same `app`). Live switches need the OsApi server.
- **Anywhere else** (Storage-Portal `:8080`, a static host, `file://`): open `SWITCH/index.html`; with no
  `/api/netgear/` the page draws the committed inventory as *assumed* switches answered by the simulator.
- **Tests**: `node --test SWITCH/test/*.test.js` — contracts on recorded responses, routing, simulator, shell-bus version ([CONTRACTS.md](../%F0%9F%A4%9DStandards%20and%20Protocols/CONTRACTS.md)).

Views: Visualize, Ports, MAC / Neighbors, PoE, LAG, VLANs, Trunks, QoS, MIB (SNMP), Push Log, Manage Switches,
Switch Status. Inventory: `SWITCH/config/switches.json` (hand-edited); audit trail: `SWITCH/config/pushlog.json`
(server-written, vendor path) merged in the Push Log tab with PLUGIN.SNMP's `/plugins/snmp/api/pushlog` (MIB path); `SWITCH/config/snapshots/` (untracked).

## Data flow

```
                    ┌────────── boot.js: bootSwitches() ──────────┐
switch list:        │ 1 GET /api/netgear/switches        (live)    │
                    │ 2 config/switches.json             (assumed) │
                    │ 3 GET /api/network/candidates      (dimmed)  │
                    └──────────────────────────────────────────────┘
a read — api.js apiCall(switchId, action):
   assumed ──▶ simulator.js simulatedRead()          (never HTTP)
   live    ──▶ bus.js busSettle()/busReadNow()  ──▶ window.parent.OS.switchBusRead
                (retained APK.audio/System/Protocols/netgear/Device/{host}/…, ≤2 s)
           └─ no leaf ─▶ POST /api/netgear/switches/<id>/<action>   (OsApi → netgear-cli)
a write — push.js:
   requestPush() modal (old/new, SIMULATED banner) ─▶ confirmPush()
      assumed ─▶ simulatedPush()            live ─▶ POST /api/netgear/switches/<id>/set ─▶ pushlog.json
      failure ─▶ {error} to the editor's callback; the modal always resets
MIB tab — tabs/mib.js, SNMP_BASE = /plugins/snmp/ (PLUGIN.SNMP engine):
   GET api/schema · api/config · api/walk?oid=&host=   POST api/set {oid, widget, value, host}
```

Server side: `PODS/POD.THIN/WEB.OsApi/SRC/netgear_switches.py` (routes, `VENDORS`, push log) runs
`netgear-cli` from `PODS/POD.THICK/PLUGINS/PLUGIN.NETGEAR/SRC/apkaudio-netgear`. The shell's bus store is
`PODS/POD.THIN/OS/Network/switch-bus/switch-bus.js`.

## Tables

The tabs build HTML strings with table slots; `mountTables()` (`js/tables.js`) makes each slot an `APKTable`. Cells are text or DOM nodes, never HTML.

## Files

| Path | Role |
|---|---|
| `SWITCH/index.html`, `css/styles.css` | The page, nav, push modal |
| `js/state.js` | `API_BASE`, `SNMP_BASE`, assumed-inventory paths, refresh / auto-refresh |
| `js/boot.js` | The three-source switch list |
| `js/api.js` | `apiCall` — simulator, bus, HTTP |
| `js/bus.js` | Reads the parent shell's retained leaves |
| `js/simulator.js` | Deterministic payloads for assumed switches |
| `js/push.js` | Confirmation modal and the write POST |
| `js/switches.js` | Add / remove switches, vendor handling |
| `js/search.js` | Search across every native switch, plus MIB settings on every switch with a host (`mibSearch()` in `tabs/mib.js`) |
| `js/tabs/*.js`, `js/editors/*.js` | One renderer per view; device / ports / PoE editors |
| `test/` | `harness.js` (the page's scripts in a vm), `api.test.js`, `contract.test.js`, `fixtures/` (recorded responses) |
| `vendor/sheetjs/` | SheetJS CE 0.20.3, vendored |
