# Delivery — NETWORK.Switch

## Build

None. Vanilla JS loaded by `SWITCH/index.html`; SheetJS comes from `cdn.sheetjs.com` at runtime.

## Test

- `node SWITCH/check_vendor_sets.mjs` — exit 0 when `DESCRIBED_VENDORS` (`js/switches.js`) equals `VENDORS`
  (`PODS/POD.THIN/WEB.OsApi/SRC/netgear_switches.py`). Run by hand.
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

- `check_vendor_sets.mjs` runs in no CI or hook.
- `config/switches.json` is edited by hand; the image carries whatever is committed.
