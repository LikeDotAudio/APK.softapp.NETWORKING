# Principles — NETWORK.Switch

What the Switch Manager keeps, each with the code that keeps it. Ecosystem rules are the root's —
[Soft Apps](../../../../../../../Documentation/%F0%9F%8F%9BPhilosophy/Soft%20Apps/readme.Soft%20Apps.md),
[A frame may not write to hardware](../../../../../../../Documentation/%F0%9F%8F%9BPhilosophy/Doctrine/readme.A%20frame%20may%20not%20write%20to%20hardware.md) — cited, not copied.
Paths under `SWITCH/`.

| Principle | Kept by |
|---|---|
| **One switch UI; the plugin is the engine.** PLUGIN.SNMP serves no page (PLAN-3416.01); the MIB tab renders whatever schema the engine returns and names no vendor, field or OID itself. | `js/tabs/mib.js` `loadMib()` (:65), `renderMibSection()` (:123); `SNMP_BASE` (`js/state.js:34`) |
| **The window is never empty, and never lies about why.** Live → assumed → candidates; an empty list and an unreachable server are different sentences. | `bootSwitches()` (`js/boot.js:26`) |
| **A simulation is never mistaken for hardware.** Assumed switches are dashed and every payload carries `simulated: true`; invented MACs and IPs come only from documentation ranges (RFC 7042, RFC 5737); a live switch is never simulated. | `js/simulator.js` header, `simulatedMac()` (:165), `simulatedAddress()` (:169); `apiCall()` (`js/api.js:24`) |
| **A write is confirmed, shown, and logged.** The modal shows the old and new value and says *before* confirming when nothing leaves the browser; the server writes `config/pushlog.json`. A failed POST comes back as `{error}` and the modal closes. | `requestPush()` / `confirmPush()` (`js/push.js`); `PUSHLOG_FILE` (`WEB.OsApi/SRC/netgear_switches.py:172`) |
| **A MIB write is confirmed and read back**, and the control reverts on cancel or failure. | `mibSet()` (`js/tabs/mib.js:223`) |
| **Ask the bus before the switch; one bus connection.** Retained agent leaves answer reads with a bounded 2 s settle; the page reads the shell's store, never its own MQTT client. | `BUS_SETTLE_MS` (`js/bus.js:36`), `busShell()` (:53), `busSettle()` (:78) |
| **The server's vendor word wins.** When `/api/netgear/switches` sends `vendors` the page uses it; `FALLBACK_VENDORS` answers only the three server-less hosts and is held to the recorded contract fixture, never to the server's source. | `adoptServerVendors()` (`js/switches.js`); `SWITCH/test/contract.test.js` |
| **The shell API is a versioned contract.** `OS.switchBus` v1 is written in [CONTRACTS.md](../%F0%9F%A4%9DStandards%20and%20Protocols/CONTRACTS.md) and `busShellSpeaks()` refuses another major. | `js/bus.js` |
| **Names are data, not code.** Toggle names are set with `textContent` and DOM attributes. | `js/boot.js:12` comment and the code under it |

## Where it does not hold

- **Tables are hidden.** `js/tables.js:176` uses the class `apk-table-host`, which `vendor/apk-table/apk-table.css:62` hides.
- **The inventory and push log hold bench data** (hosts, serials, MACs) in a public repository.
- **The tests are run by hand** (`node --test SWITCH/test/*.test.js`); house rule, no CI.
- **The shell does not declare its bus version yet** (absent reads as v1) — handed to the OS.
