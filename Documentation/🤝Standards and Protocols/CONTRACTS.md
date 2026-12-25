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
| `POST /api/netgear/switches` | add a switch; body `{name, host, vendor, model, location}`, `host` required in the page | `SWITCH/js/switches.js:264-297` |
| `DELETE /api/netgear/switches/<id>` | remove a switch | `SWITCH/js/switches.js:300-313` |
| `POST /api/netgear/switches/<id>/set` `{endpoint, data, old_value}` | one confirmed change | `SWITCH/js/push.js:35-65` |

## Switch endpoints named in `/set`

The `endpoint` value is the switch vendor's own API path. The page sends it in the `/set` body. The simulator accepts the same four.

| `endpoint` | Change | Sent from |
|---|---|---|
| `/api/v1/device_name` | switch name, `{deviceName}` | `SWITCH/js/editors/device.js:8` |
| `/api/v1/swcfg_poe` | PoE port state | `SWITCH/js/editors/poe.js:7` |
| `/api/v1/swcfg_ports_ex` | port description and profile | `SWITCH/js/editors/ports.js:8-10`, `:51-53` |
| `/api/v1/arp_table_flush` | flush the ARP table | `SWITCH/js/tabs/neighbors.js:15` |

## Bus data, through the shell

The page shows the retained tables of `APK.audio/System/Protocols/netgear/Device/{host}/…`. The shell reads the bus and gives them to the page through `OS.switchBus` (`SWITCH/js/bus.js:4-19, 114-127`). The page does not subscribe.

## Page parameters and globals

| Name | Meaning | Kept by |
|---|---|---|
| `API_BASE = '/api/netgear'` | server prefix | `SWITCH/js/state.js:12` |
| `?snmp=<base>` or `window.APK_SNMP_BASE` | move the SNMP engine address; default `/plugins/snmp/` | `SWITCH/js/state.js:34-42` |
| `config/switches.json`, `config/pushlog.json` | assumed inventory and push log when no server answers | `SWITCH/js/state.js:24-25`, `js/boot.js:90-115` |
| `window.parent.OS.switchBusRead/State/Watch`, `switchBusVersion` | shell store, v1 | `SWITCH/js/bus.js` |

## Request bodies of `/set`

The page sends `{endpoint, data, old_value}`. A reply with `error` is a failure.

| `endpoint` | `data` | Kept by |
|---|---|---|
| `/api/v1/device_name` | `{deviceName}` | `js/editors/device.js:8-10` |
| `/api/v1/swcfg_poe` | `{poePortConfig:[{port, enable}]}` | `js/editors/poe.js:7-9` |
| `/api/v1/swcfg_ports_ex` | `{switchPortStatus:{rows:[{portNum, description}]}}` or `{portNum, profileName}` | `js/editors/ports.js:8-10, 51-53` |
| `/api/v1/arp_table_flush` | `{flush:true}`, `old_value {}` | `js/tabs/neighbors.js:15-18` |

## Fields of the eight reads

The read is `POST /api/netgear/switches/<key>/<action>` with body `{}` (`js/api.js:58-60`). The same shapes come from the bus store and from the simulator.

| Action | Fields the page uses | Kept by |
|---|---|---|
| `device-info` | `deviceInfo{name, mac, poe, details[{model,fwVer,sn,upTime}], cpu[{usage}], memory[{usage}], sensor[{details[{desc,temp,maxTemp}]}], fan[{details[{desc,speed,dutyLevel}]}]}` (shape as the simulator builds it) | `js/simulator.js:183-214` |
| `ports` | `switchPortConfig.unit[].slot[].port[]{id, portNum, portName, linkState (0 = up), adminState, linkSpeed, poeIsValid, switchportMode, vlan[]}` | `js/simulator.js:217-240`, `js/tabs/visualize.js:112-129` |
| `port-status` | `switchPortStatus.rows[]{portNum, portStr, portName, description, profileName, profileTemplate, physicalStatus, speed, stpMode, flowControl, frameSize}` | `js/simulator.js:243-262` |
| `neighbors` | `lldpRemoteDevice.rows[]{port, portNum, portName, hostMacAddress, hostIpAddress, hostName, source, remotePortId, systemDescription}` | `js/tabs/neighbors.js:37-69` |
| `poe` | `poePortConfig[]{port, portNum, enable, status (2 = delivering), currentPower (hundredths of W), classification, powerLimit (mW), priority, powerMode, schedule}` | `js/tabs/poe.js:24-69`, `js/simulator.js:291-316` |
| `lag` | `switchConfigLagGroup[]{groupId, name, lagMode, members[], memberName[], balanceMode, vlanId, trunkMode, staticMode}` | `js/simulator.js:319-336` |
| `vlans` | `networks.profileList` (or `.rows`) `[{id, name, color, profileType, vlans:[{vlanId, ports:{tagged[], untagged[]}, routing:{ipAddr, ipMask}}]}]`, `port_status.switchPortStatus` | `js/tabs/vlans.js:18-61`, `js/tabs/trunks.js:31-113` |
| `qos` | `profile_templates.profile[]{name, color.value, activation, custom, description, PTP, AVB, MTU, multicast.igmp, LLDP, STP, qos[]{type, codePoint, priority, schedulerType}}`, `networks`, `port_status` | `js/tabs/qos.js:29-55`, `js/simulator.js:368-393` |

Payload flags: `offNetwork`, `network`, `localNetworks[]`, `switchIsFine`, `vendor`, `reachableBy`, `readBy`, `error`, `problem` (`js/utils.js:68-127`). The simulator adds `simulated:true`.

`GET /api/network/candidates` row fields: `id, interface, local, hello, module, candidate_for[], evidence[], mac, state, carrier, speed, driver, announced_at` (unix seconds) (`js/boot.js:145-152`, `js/switches.js:158-194`).

Browser surface: element attributes `.switch-toggle[data-id, data-host, data-name, data-vendor, data-candidate, data-assumed]` are the switch list (`js/boot.js:243-278`, `js/nav.js:96-102`); `.nav-item[data-tab]` = `visualize, ports, neighbors, poe, lag, vlans, trunks, qos, mib, pushlog, manage, overview` (`index.html:89-103`). Auto-refresh uses `switchBusWatch`, else a 5 s timer (`js/state.js:184-202`). The page uses no browser storage.

## Files

`SWITCH/config/switches.json`: `{switches: [{id, name, vendor, host, network, model, location, notes, serial, firmware, mac}]}`.
`SWITCH/config/pushlog.json`: `{entries: [{timestamp, switch_id, switch_host, endpoint, old_value, new_value, result}]}`.
`SWITCH/display.json`: `id Networking_Switch`, `stage 07c`, `requires ["/api/netgear/switches","/api/netgear/pushlog"]`, `topic APK.audio/Gui/Softapps/Networking/Switch`.
Tables: every table is an `APKTable`, id `switch-<name>` (`SWITCH/js/tables.js:160-168`), and in All Switches mode `switch-<name>-<switch id>`. Export is `.xlsx` with the vendored SheetJS CE 0.20.3, else CSV (`tables.js:43-54`). The file name is `<switch or AllSwitches>_<table>_<yyyymmdd_hhmm>`; Copy puts tab-separated text on the clipboard (`tables.js:79-143`).

## Self-description

`APKSoftapp.describe` in `SWITCH/js/help.js` lists inputs, outputs, controls and problem codes `fetch_failed, bad_json, device_unreachable, plugin_down, control_rejected, publish_failed, save_failed, bad_input`.

## External standards

SNMPv2c (through PLUGIN.SNMP), RFC 7042 and RFC 5737 documentation ranges for simulated MAC and IP addresses (`SWITCH/js/simulator.js:168-174`).

## Audit coverage

Read line by line: `SWITCH/js/state.js`, `api.js`, `bus.js`, `push.js`, `utils.js`, `simulator.js`, `boot.js`, `help.js`, `tables.js`, `editors/device.js`, `editors/poe.js`, `editors/ports.js`, `tabs/mib.js`, `tabs/neighbors.js`, `display.json`, this page and `Documentation/CONTRACTS.md`. Read in part: `switches.js` (all but a few lines at the end of the card helpers), `nav.js` (all of it up to the end of All Switches), `tabs/pushlog.js` (to line 112). Searched only, not read line by line: `search.js`, `tabs/visualize.js`, `tabs/qos.js`, `tabs/trunks.js`, `tabs/vlans.js`, `tabs/poe.js`, `index.html`. NOT read: `tabs/overview.js`, `tabs/ports.js`, `tabs/lag.js`, `css/styles.css`, `config/switches.json`, `config/pushlog.json`, `test/` (code and fixtures), `vendor/`, `README.md`. The `device-info` and `lag` shapes come from the simulator. The tests were not run.
