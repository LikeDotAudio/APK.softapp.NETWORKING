# Development ideas visible in the code

This page records ideas that the code and history show. Roadmap items are only in the APK.audio `roadmap.htm`.

| Idea | Where | Reason |
|---|---|---|
| A MIB-driven UI for any SNMP switch | `js/tabs/mib.js`, PLUGIN.SNMP | The page names no vendor or OID; the engine makes the schema (PLAN-3416.01). |
| Read the bus before the switch | `js/bus.js`, `js/api.js` | A login costs time; retained data does not. |
| Simulate what is declared | `js/simulator.js` | The display works on a static host and from a file. |
| Identity is serial or MAC | `switchKeyOf()` in `js/switches.js` | An inventory slot is not an identity. |
| One table for all softapps | `vendor/apk-table` (ROAD-3493, ROAD-3494) | Sort, filter, copy and export are the same everywhere; text cells cannot inject markup. |
| Vendor words from the server | `adoptServerVendors()` | The server is the authority on what it accepts. |
