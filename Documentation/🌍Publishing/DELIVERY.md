# Delivery — NETWORK.Switch

## Build

None. Vanilla JS loaded by `SWITCH/index.html`; SheetJS is vendored at `SWITCH/vendor/sheetjs/`.

## Test

- `node --test SWITCH/test/*.test.js` — 11 tests: contracts on recorded responses (`SWITCH/test/fixtures/`),
  `apiCall` routing, `simulatedRead`, the shell-bus version guard, the SheetJS pin. Run by hand (no CI by house rule).
- The monorepo smoke run ([SMOKE.md](../%F0%9F%A7%A9Manual%20and%20Artifacts/SMOKE.md)).

## Ship

- **Repository**: `https://github.com/LikeDotAudio/APK.softapp.NETWORKING` — a submodule at
  `PODS/POD.THIN/Softapps/HARDWARE_AND_NETWORK/NETWORK.Switch`. No GitHub workflow.
- **Image**: `web-static` (`PODS/POD.THIN/WEB.Frontend-Assets/Docker/Dockerfile`) copies
  `PODS/POD.THIN/Softapps` to `/srv/www/Softapps` (`/APK:Softapps`). Storage-Portal (`:8080`) proxies
  `/APK:Softapps/` to web-static (PLAN-3421.01).
- **Where it lands**: `http://127.0.0.1:8080/APK:Softapps/HARDWARE_AND_NETWORK/NETWORK.Switch/SWITCH/index.html`
  (200 on 2026-10-30), and inside the shell as the Network display.
- **The server half** ships separately in the OsApi image (`WEB.OsApi`); the SNMP engine in PLUGIN.SNMP.

## After an edit

`up-stack.sh WEB.Frontend-Assets`. Push and pointer bump: `.apk.scripts/deploy_all.py`.

## Not automated

- The tests run in no CI or hook (house rule: by hand).
- `config/switches.json` is edited by hand; the image carries whatever is committed.

## Delivered from the 2026-10-30 audit
- **Shell declares the switch-bus version** — `OS.switchBusVersion = 1` in root `OS/Network/switch-bus/switch-bus.js` (peer session); the page's v1 guard now sees it.

- **Contract tests on recorded responses** — `SWITCH/test/` (`node --test SWITCH/test/*.test.js`, 11 pass):
  `/api/netgear/switches|pushlog`, `/api/network/candidates` and `/plugins/snmp/api/schema|config|pushlog|walk`
  recorded off Portal-OsApi and Plugin-SNMP on 2026-10-30 (`fixtures/SOURCES.json`), asserting the fields the tabs
  read (every schema widget is one `mibControl()` renders); `apiCall` routing (simulator / bus / HTTP POST
  route), `simulatedRead` for all eight reads and its refusal. The switch UI the OS frames as the Network display.
- **Vendor list from the server; OsApi's source no longer read** — `check_vendor_sets.mjs` deleted;
  `boot.js` adopts `vendors` from `GET /api/netgear/switches` (`adoptServerVendors`), `FALLBACK_VENDORS` answers only
  the server-less modes and is held to the contract fixture by `contract.test.js`. The server half (`vendors` in
  the response) is handed to WEB.OsApi.
- **Shell bus API documented and versioned** — `Documentation/CONTRACTS.md` "OS.switchBus — the shell store, v1";
  `js/bus.js` reads the shell only when it declares v1 (or nothing, the pre-field v1) and both functions exist.
  Tested. The shell half (`OS.switchBusVersion = 1`) is handed to the OS (root repo).
- **Stale root `display.json` removed** — the walker recurses to `SWITCH/display.json` either way (no entry at the
  root), so the Launch Pad is unchanged.
- **SheetJS vendored** — `SWITCH/vendor/sheetjs/xlsx.full.min.js` 0.20.3 + LICENSE + `upstream.json` (sha256, held
  by a test); `index.html` loads no script off the internet.
- **Server vendor list in use** — WEB.OsApi 0047b53 answers `vendors` on `GET /api/netgear/switches`; `boot.js`
  adopts it (the static fallback answers only server-less hosts). Fixture updated to that shape (hand-made; re-record
  after `up-stack.sh WEB.OsApi`). Verified: `node --test SWITCH/test/*.test.js` 12 pass.
- **Rows keyed by serial/MAC** — live rows are addressed by the server's `key` (serial → MAC → id) through
  `switchKeyOf()` (`js/switches.js`, `js/boot.js`); every route accepts it (WEB.OsApi 0047b53). Tested.
- **Push log out of the tracked tree** — the server writes `$APKAUDIO_LOG_DIR/netgear-pushlog.json`;
  `SWITCH/config/pushlog.json` is a read-only seed the page reads only with no server (`js/tabs/pushlog.js`). The page
  never wrote it.

## Delivered 2026-11-11 – 2026-11-12

From this repository's own commits (the commit message is the record):

- vendor: apk-contracts web bundle refreshed from contracts/generated/web (report.ts: LogLine + ProblemRecord, System/Problems family) (`735f1e8`)
- vendor/apk-softapp: re-vendored — every problem card is reported through the SDK (ROAD-3695 step 2) (`bbf4d69`)
- vendor: apk-contracts web bundle refreshed from contracts/generated/web (five report codes, ROAD-3695; unit-gate, ROAD-3684) (`6c0e312`)
- re-vendor apk-contracts web bundle: contracts 2.4.0 retires APK.audio/Tests/{suite} (ROAD-3729) (`f1704b8`)
- wiki: lanes, README and smoke result refreshed (wiki.py + smoke.py) (`a9ee50d`)
- docs(smoke): pass — results in the wiki (`ee5a083`)
- vendor: apk-contracts re-vendored (contracts gained the youtube_audio problem codes, root f013ba68a) (`69a31ba`)
- vendor/apk-contracts: refresh to contracts/generated/web after ROAD-3759 (contracts split; CHAT_TOPIC origin note) (`8eade1c`)
- vendor: apk-softapp / apk-table re-joined from their parts (one GENERATED banner line; ROAD-3762) (`528d55e`)

## Releases
- **Released `2.0.0`, tag `v2.0.0`** (2026-11-01, ROAD-3452, the owner's V2) — no SDK pin; every manifest says 2.0.0; GitHub release `v2.0.0`.
