# Contracts — NETWORK.Switch

What this page reads, and in what shape. Each row is held by a test in `SWITCH/test/` against a response
recorded off the bench (`SWITCH/test/fixtures/SOURCES.json` says from where). Run:
`node --test SWITCH/test/*.test.js`.

## HTTP — WEB.OsApi (`/api/netgear/*`, `/api/network/candidates`)

| Route | Shape the page reads | Held by |
|---|---|---|
| `GET /api/netgear/switches` | `{switches: [{key, id, name, host, vendor, serial, mac, …}], vendors: [word]}` — `key` is serial → MAC → id (WEB.OsApi 0047b53) and is what the page addresses a row by; `vendors` is the server's `VENDORS`, used via `adoptServerVendors` | `contract.test.js` (hand-made fixture in that shape; re-record after up-stack) |
| `POST /api/netgear/switches/<key>/<action>` (serial, MAC or id accepted) | one of the eight reads (`device-info ports port-status neighbors poe lag vlans qos`), JSON; `{error}` on failure | `api.test.js` (route and method) |
| `GET /api/netgear/pushlog` | `{entries: [...]}` | `contract.test.js` |
| `GET /api/network/candidates` | `{candidates: [...], count}` | `contract.test.js` |

Live rows are addressed by `key` (`switchKeyOf()`); the committed inventory read with no server (assumed,
simulated rows) keeps its `id`. The live push log is the server's (`$APKAUDIO_LOG_DIR/netgear-pushlog.json`);
`SWITCH/config/pushlog.json` is a read-only seed nothing writes.

## HTTP — PLUGIN.SNMP engine, same-origin at `/plugins/snmp/` (`SNMP_BASE`)

| Route | Shape the page reads |
|---|---|
| `GET api/schema` | `{module, rootOid, sections: [{id, title, oid, fields: [{name, oid, label, widget, writable, options?: [{value, label}], help?}], grids: [{name, oid, title, columns: [{name, oid, label, widget, writable, index?}]}]}]}`; every `widget` is one `mibControl()` renders (`toggle select number text ip badge`) or read-only (`*-ro`, `counter`); column OIDs sit under their grid's |
| `GET api/config` | `{host, mib, …}` — `mibHost()` falls back to `host` |
| `GET api/walk?oid=&host=` | `[{oid, value}]`; non-2xx = the body text is shown (recorded: a 502 `{error}` for a silent switch) |
| `POST api/set {oid, widget, value, host}` | `{value}` (the read-back) |
| `GET api/pushlog` | `{entries: [...]}` |

The engine's schema carries no version field yet; a change to these shapes fails `contract.test.js` once the
fixture is re-recorded.

## The shell store — `OS.switchBus`, v1

Read through `window.parent.OS` only when framed in the shell (`SWITCH/js/bus.js`); the page holds no MQTT client.

| Member | Contract |
|---|---|
| `switchBusVersion` | `1`. A shell declaring another major is not read (the HTTP leg answers); absent = the v1 shell that predates the field (handoff to OS to declare it) |
| `switchBusRead(host, action) -> {data, atMs} \| null` | the last retained answer for one of the reads, or `null` = go to HTTP |
| `switchBusState(host) -> {reachable, …} \| null` | whether the agent could log in last time; `null` = the bus never spoke of this host |
| `switchBusWatch(fn) -> stop()` (optional) | called when a switch says something new |

`host` is the switch's address as the agent's payload carries it (the store is keyed by it, not by topic level).

## HTTP server routes (served by `WEB.OsApi/SRC/netgear_switches.py`)

| Route | Use | Sent from |
|---|---|---|
| `POST /api/netgear/switches` | add a switch | `SWITCH/js/switches.js:286` |
| `DELETE /api/netgear/switches/<id>` | remove a switch | `SWITCH/js/switches.js:303` |
| `POST /api/netgear/switches/<id>/set` `{endpoint, data, old_value}` | one confirmed change | `SWITCH/js/push.js:49` |

## Switch endpoints named in `/set`

The `endpoint` value is the switch vendor's own API path. The page sends it in the `/set` body. The simulator accepts the same four.

| `endpoint` | Change | Sent from |
|---|---|---|
| `/api/v1/device_name` | switch name, `{deviceName}` | `SWITCH/js/editors/device.js:8` |
| `/api/v1/swcfg_poe` | PoE port state | `SWITCH/js/editors/poe.js:7` |
| `/api/v1/swcfg_ports_ex` | port description and profile | `SWITCH/js/editors/ports.js:8`, `:51` |
| `/api/v1/arp_table_flush` | flush the ARP table | `SWITCH/js/tabs/neighbors.js:15` |

## Bus data, through the shell

The page shows the retained tables of `APK.audio/System/Protocols/netgear/Device/{host}/…`. The shell reads the bus and gives them to the page through `OS.switchBus` (`SWITCH/js/bus.js:6`). The page does not subscribe.

## Page parameters and globals

| Name | Meaning | Kept by |
|---|---|---|
| `API_BASE = '/api/netgear'` | server prefix | `SWITCH/js/state.js:12` |
| `?snmp=<base>` or `window.APK_SNMP_BASE` | move the SNMP engine address; default `/plugins/snmp/` | `SWITCH/js/state.js:34` |
| `config/switches.json`, `config/pushlog.json` | assumed inventory and push log when no server answers | `SWITCH/js/state.js:24` |
| `window.parent.OS.switchBusRead/State/Watch`, `switchBusVersion` | shell store, v1 | `SWITCH/js/bus.js` |

## Files

`SWITCH/config/switches.json`: `{switches: [{id, name, vendor, host, network, model, location, notes, serial, firmware, mac}]}`.
`SWITCH/config/pushlog.json`: `{entries: [{timestamp, switch_id, switch_host, endpoint, old_value, new_value, result}]}`.
`SWITCH/display.json`: `id Networking_Switch`, `stage 07c`, `requires ["/api/netgear/switches","/api/netgear/pushlog"]`, `topic APK.audio/Gui/Softapps/Networking/Switch`.
Tables: every table is an `APKTable`, id `switch-<name>` (`SWITCH/js/tables.js:160`). Export is `.xlsx` with the vendored SheetJS CE 0.20.3, else CSV.

## Self-description

`APKSoftapp.describe` in `SWITCH/js/help.js` lists inputs, outputs, controls and problem codes `fetch_failed, bad_json, device_unreachable, plugin_down, control_rejected, publish_failed, save_failed, bad_input`.

## External standards

SNMPv2c (through PLUGIN.SNMP), RFC 7042 and RFC 5737 documentation ranges for simulated MAC and IP addresses (`SWITCH/js/simulator.js:168-175`).
