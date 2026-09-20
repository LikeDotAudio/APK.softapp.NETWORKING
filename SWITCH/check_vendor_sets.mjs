// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
/**
 * check_vendor_sets.mjs — the vendor vocabulary is stated twice and must match.
 *
 *   node "APK:PODS/POD:APK_THIN/APK:web:Frontend-Assets/SRC/APK:Softapps/NETWORKING/SWITCH/check_vendor_sets.mjs"
 *
 * `VENDORS = ('netgear', 'trendnet')` in `APK:OS/netgear_switches.py` is the
 * closed set the server checks on the way into the inventory, and its own
 * comment says why it is closed: guessing `netgear` for a word nobody
 * recognises is exactly the HTTP-login-at-an-SNMP-switch that field exists to
 * prevent.
 *
 * `DESCRIBED_VENDORS` in `js/switches.js` is a SECOND copy of it, and PLAN-507.01
 * put it there for a good reason — `foreignVendorPanel()` interpolates the vendor
 * word into an agent binary name and a `Vendors/` crate path, and a word with
 * neither behind it produced three fluent falsehoods and no error. The guard is
 * right. What was missing is anything keeping the two in step: add a third vendor
 * to the server and the page refuses to describe it, saying the server would
 * refuse the word — which by then is false. PLAN-890.01.
 *
 * BOTH SIDES ARE READ OUT OF THEIR SOURCE, NEVER RE-SPELLED HERE. A third copy
 * of the list inside the checker is a fixture that goes on passing after both
 * real ones have moved. That is the shape `check_switch_assumed.mjs` used for
 * `VENDOR_CRATE`, and that script was deleted with its folder on 2026-09-10 —
 * which is why this one exists and why it is standalone rather than a lane.
 *
 * THE PAGE MUST NOT FETCH THE SET AT RUNTIME. Three of the four ways this
 * display is served answer no `/api/` at all, so a fetched vocabulary would be
 * an empty one exactly where the guard matters most. Two copies held equal is
 * the right answer here; this is what holds them.
 *
 * Exit: 0 the two sets agree · 1 they do not · 3 a source is not where this looked.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
// Switch -> Networking -> APK:Softapps -> SRC
const SRC = join(HERE, '..', '..', '..');
// The server moved out of APK:OS into its own stack, APK:web:OsApi, beside
// APK:web:Frontend-Assets in the pod root (2026-09-17): SRC -> APK:web:Frontend-Assets -> POD:APK.
const PY = join(SRC, '..', '..', 'APK:web:OsApi', 'SRC', 'netgear_switches.py');
const JS = join(HERE, 'js', 'switches.js');

function read(path, what) {
    try {
        return readFileSync(path, 'utf8');
    } catch {
        console.error(`check_vendor_sets: MISSING — ${what} is not at ${path}`);
        console.error('  This is not a skip. The check cannot compare a file it cannot find.');
        process.exit(3);
    }
    return '';
}

/** The quoted words on the line that opens `declaration`. */
function wordsIn(source, declaration, path) {
    const at = source.indexOf(declaration);
    if (at < 0) {
        console.error(`check_vendor_sets: MISSING — ${path} no longer declares \`${declaration}\``);
        process.exit(3);
    }
    const line = source.slice(at, source.indexOf('\n', at));
    const words = [...line.matchAll(/['"]([a-z0-9_-]+)['"]/g)].map((m) => m[1]);
    if (words.length === 0) {
        console.error(`check_vendor_sets: MISSING — \`${declaration}\` in ${path} names no words`);
        process.exit(3);
    }
    return words.sort();
}

const server = wordsIn(read(PY, 'the server vendor set'), 'VENDORS = (', 'netgear_switches.py');
const page = wordsIn(read(JS, 'the page vendor set'), 'const DESCRIBED_VENDORS = [', 'switches.js');

console.log(`    netgear_switches.py VENDORS   : ${server.join(', ')}`);
console.log(`    switches.js DESCRIBED_VENDORS : ${page.join(', ')}`);

if (server.join(' ') !== page.join(' ')) {
    const onlyServer = server.filter((v) => !page.includes(v));
    const onlyPage = page.filter((v) => !server.includes(v));
    console.error('\n  the two vendor vocabularies have drifted apart:');
    if (onlyServer.length) {
        console.error(`     the server accepts ${onlyServer.join(', ')} and the page will not `
            + 'describe it — it will say no agent publishes under that word, which is now false');
    }
    if (onlyPage.length) {
        console.error(`     the page describes ${onlyPage.join(', ')} and the server will refuse `
            + 'it at the inventory — the panel invents a binary and a crate path that are not there');
    }
    console.error('\n  One vocabulary. Move whichever is behind. PLAN-890.01.\n');
    process.exit(1);
}
console.log(`  OK — both sides name the same ${server.length} vendor(s)`);
