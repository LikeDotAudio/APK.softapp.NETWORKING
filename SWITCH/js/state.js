// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Global application state, and the one address every request is built from.
//
// UPSTREAM SERVED THIS ITSELF. The Flask app in oneDiversifiedAnthony/netgear-cli
// answered `/api/switches` and `/api/pushlog` at the web root. Here the page is
// a window in APK:OS, served by APK:OS/server.py alongside forty other displays,
// and a root-level `/api/switches` in that server would be a name nothing else
// could ever use. So every route this app owns sits under one prefix, and the
// prefix is written once, here — `netgear_route()` in server.py is the other
// half of this constant and the two must be changed together.
const API_BASE = '/api/netgear';

// WHERE THE COMMITTED INVENTORY IS, WITH NO SERVER IN FRONT OF IT.
//
// `API_BASE` only resolves where APK:OS/server.py is answering. This page is
// also served by the Storage-Portal nginx on :8080, by apk.audio and off a
// disk over file://, and in all three of those `/api/netgear/switches` is a
// 404 — so the display drew "could not reach the inventory, and no candidates
// either" and stopped. The inventory itself is a TRACKED file sitting one
// folder below this page, which every one of those hosts already serves as a
// static asset. Read relatively, for the same reason every asset path in
// index.html is relative: this app is mounted at a path, not at a web root.
const ASSUMED_INVENTORY = 'config/switches.json';
const ASSUMED_PUSHLOG = 'config/pushlog.json';

// WHERE THE SWITCH ENGINE IS. PLUGIN.SNMP (`apkaudio-mib`, image switch-gui:local)
// is the engine: it turns a switch's MIB into a UI schema and is the live SNMP
// gateway (GET / WALK / SET). This page is the only switch UI; the engine
// serves no page of its own (PLAN-3416.01, owner decision 2026-10-30). It is
// reached same-origin through the Traffic-Router at `/plugins/snmp/`.
// Overridable for a bench: `?snmp=<base>` on this page's URL, or
// `window.APK_SNMP_BASE` set before this file loads. Always ends in `/`.
const SNMP_BASE = (() => {
    let base = '/plugins/snmp/';
    try {
        const fromUrl = new URLSearchParams(location.search).get('snmp');
        if (fromUrl) base = fromUrl;
        else if (typeof window !== 'undefined' && window.APK_SNMP_BASE) base = window.APK_SNMP_BASE;
    } catch { /* no location (a test harness): keep the default */ }
    return base.endsWith('/') ? base : base + '/';
})();

// id -> the inventory row it was assumed from. NON-EMPTY ONLY when the live
// inventory could not be reached: an assumed switch is a switch this repository
// declares and nothing has logged into, and every read against one is answered
// by js/simulator.js rather than by a wire. Nothing may treat a row in here as
// hardware — the same rule network_candidates.py states for a candidate.
const assumedSwitches = {};

function isAssumed(switchId) {
    return Object.prototype.hasOwnProperty.call(assumedSwitches, switchId);
}

// id -> the /api/network/candidates row it was discovered from. A CANDIDATE IS
// NOT A SWITCH: it is one guess per physical interface about what is on the far
// end of a cable, with its evidence attached, and nothing has been asked on the
// wire. Held here rather than in a boot.js closure because TWO surfaces draw a
// candidate — the toggle click and the All Switches walk — and while only the
// first could reach the rows, the second fell through to the vendor branch and
// told the reader a candidate was read over SNMPv2c by an agent named after the
// word `unknown`, which is not a thing that exists. PLAN-507.01.
const discoveryCandidates = {};

function isCandidate(switchId) {
    return Object.prototype.hasOwnProperty.call(discoveryCandidates, switchId);
}

let currentSwitchId = null;

// THE CANDIDATE THE TOGGLES ARE LIT FOR, or null. HELD BESIDE `currentSwitchId`
// AND NEVER IN IT: every read path branches on that variable, so an apiCall()
// built from a candidate id would be a POST at a switch nothing has ever logged
// into. Exactly one of the two is non-null at a time — selectSwitch() clears
// this one and showCandidate() clears that one — because loadTab() reads this
// first and a stale value here would shadow a switch somebody selected. THE TWO
// SIT TOGETHER IN nav.js SINCE PLAN-1073.01, so the rule is enforced in one file
// by the only two functions allowed to set either; this comment describes the
// variable, not a third copy of the rule.
// It is deliberately NOT persisted across a reload: boot re-asks
// /api/network/candidates and re-shows the first row, so a remembered id would
// re-light an interface that may no longer be there. PLAN-889.01.
let currentCandidateId = null;

// THE INTERFACE THAT WENT AWAY UNDER A READER, or null. Set only by
// `reAskCandidates()` in boot.js, at the one moment the id is still known: a
// re-ask that no longer lists the selected candidate clears
// `currentCandidateId`, deletes the row and removes the toggle, and after that
// nothing on the page can say WHICH interface the person was reading.
//
// IT IS A SENTENCE, NOT A SELECTION. `loadTab()` draws it in the empty branch
// and it changes no query — the two-selections rule above is untouched, because
// this is never read by anything that asks a switch a question. It is cleared
// by the next selection of either kind, so it can only ever describe the
// disappearance a person is currently looking at. PLAN-1121.01.
let vanishedCandidate = null;

// THE WAY TO RE-ASK /api/network/candidates, OR null. Set by boot.js's
// candidate leg the moment it has rows, and null on every page that never took
// that leg — which is most of them, because the leg only runs when the live
// inventory AND the committed one both came back empty.
//
// It is a function held in state for the same reason `autoRefreshUnwatch` is:
// the thing that owns the act (boot.js, which is the only file that may build a
// toggle) is not the thing that needs to trigger it (refreshCurrentTab, here).
// The alternative was to lift `bootCandidates()` and `addToggle()` out of
// bootSwitches()'s closure, which is a bigger move than this defect earns.
// PLAN-1073.01 did exactly that lift for `showCandidate()` — the third
// function in that closure — and stopped there: that one had callers outside
// the button and these two do not.
let refreshCandidates = null;

// WHETHER THE LAST RE-ASK REACHED THE ROUTE — the failure message, or null.
//
// `reAskCandidates()` swallows a failed fetch on purpose: an unreachable route
// is not evidence that the interfaces are gone, and erasing the bar over it
// would be a worse lie than a stale card. What it left was a press of Refresh
// that produced no visible change of ANY kind — the card redraws from the rows
// it already holds, so every line comes back identical, the age line included.
// `read 4 minutes ago` → `read 4 minutes ago` unless a whole minute happened to
// pass across the press, and `console.warn` is not a surface. The climbing age
// line was argued to BE the statement (PLAN-1072.01); measured against somebody
// pressing the button twice in ten seconds it is too coarse to move.
//
// HELD IN STATE FOR THE SAME REASON `refreshCandidates` IS: the file that
// learns the outcome (boot.js) is not the file that draws it (switches.js's
// `candidateAge`). Set on a failed ask and cleared on a successful one, so the
// sentence cannot outlive the condition. PLAN-1122.01.
let candidateReAskFailed = null;

let currentTab = 'visualize';
let allMode = false;
let cache = {};
let pendingPush = null;
let tableCounter = 0;
let autoRefreshTimer = null;
let autoRefreshUnwatch = null;

// REFRESH RE-ASKS. IT USED TO REPAINT.
//
// `cache = {}; loadTab(tab)` is a real re-read for a selected switch: every tab
// below loadTab() is an apiCall() and the cache was the only thing standing in
// front of the wire. For a CANDIDATE it was a no-op with a button on it.
// `discoveryCandidates` is filled once, by bootCandidates(), out of one
// /api/network/candidates answer, and loadTab() redraws that same object — so
// Refresh repainted a boot-time `Link up, carrier, 1000Mb/s` and looked like it
// had worked. Those are the most perishable facts on the screen: a cable pulled
// after boot left the card asserting carrier for as long as the window was open.
// PLAN-889.01 put that card on nine tabs and thereby lengthened the exposure;
// it did not cause it. PLAN-1072.01.
//
// NOT GATED ON `currentCandidateId`. `refreshCandidates` is non-null only where
// the candidates leg ran, and that leg runs only when there is no inventory of
// any kind — so when it is set, EVERY row on the bar is a candidate and every
// draw path below reads `discoveryCandidates`, All Switches included. Gating on
// the single selection would have left the All Switches walk repainting.
function refreshCurrentTab() {
    cache = {};
    if (refreshCandidates) {
        // The redraw happens either way. A re-ask that could not be answered
        // changes no row and leaves `candidateReAskFailed` set, which is what
        // `candidateAge` reads to say so on the card — the age line alone was
        // too coarse to move across a press (PLAN-1122.01).
        refreshCandidates().then(() => loadTab(currentTab));
        return;
    }
    loadTab(currentTab);
}

// KEEP UP TO DATE, BY ONE OF TWO MECHANISMS, AND THE BUS IS THE FIRST.
//
// A five-second timer that clears the cache and reloads the tab is six HTTP
// round trips per tick per switch, each one a fresh netgear-cli process and a
// fresh login — and every one of them asks for a table apkaudio-netgear has
// already read and retained on the broker. So when the shell is holding those
// leaves, this switch subscribes instead: the repaint happens when the agent
// says something new, which is the only moment there is anything new to draw,
// and it costs nothing when nobody is watching and nothing for a second viewer.
//
// THE TIMER IS THE FALLBACK AND IT IS NOT REMOVED. A bench with no agent
// running, or this page served anywhere but inside the shell, has no bus to be
// told by — and a checkbox that silently did nothing there would be worse than
// the poll it replaced. PLAN-391.01 step 4.
function toggleAutoRefresh() {
    const cb = document.getElementById('autoRefreshToggle');
    stopAutoRefresh();
    if (!cb || !cb.checked) return;

    // BOTH TICKS ARE refreshCurrentTab(), AND THAT IS THE WHOLE OF STEP 4.
    //
    // They were each a hand-written `cache = {}; loadTab(currentTab)` — the same
    // two lines the Refresh button ran, which meant that when Refresh learnt to
    // re-ask a candidate, these two did not, and the checkbox would have gone on
    // ticking over a boot-time card claiming to be watching an interface. One
    // call site for "draw this again, properly" and three callers of it.
    autoRefreshUnwatch = busWatchRefresh(() => refreshCurrentTab());
    if (autoRefreshUnwatch) {
        busNoteSource('bus', 'watching — no poll');
        return;
    }
    autoRefreshTimer = setInterval(() => refreshCurrentTab(), 5000);
}

// BOTH of them, unconditionally, before either is started. The old shape
// overwrote `autoRefreshTimer` on the checked branch and only cleared it on the
// unchecked one, so any second start would have left the first interval running
// with nothing holding its handle.
function stopAutoRefresh() {
    if (autoRefreshTimer) { clearInterval(autoRefreshTimer); autoRefreshTimer = null; }
    if (autoRefreshUnwatch) { autoRefreshUnwatch(); autoRefreshUnwatch = null; }
}
