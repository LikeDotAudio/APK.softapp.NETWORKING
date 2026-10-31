// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// The switch's own answers, off the DataBus, without asking the switch.
//
// `apkaudio-netgear` logs into a switch every thirty seconds and RETAINS what
// it read under APK.audio/System/Protocols/netgear/Device/{host}/. This page
// used to read none of it: every tab was a POST to /api/netgear/*, each one a
// fresh netgear-cli process and a fresh login, and the Auto-refresh checkbox
// made that six of them every five seconds per switch. Two mechanisms fetching
// the same table, and only one of them costing a login. PLAN-391.01.
//
// THIS FILE DOES NOT SPEAK MQTT, AND MUST NOT LEARN HOW. The shell already
// holds one connection with one reconnect policy and one broker pool; a second
// client inside an iframe would be a second answer to "is the bench on the
// bus", and the two would disagree on the day it matters. What it does instead
// is read the store the shell keeps for exactly this — APK:OS/Network/switch-bus
// — through the parent window.
//
// AND IT MAY NOT BE THERE. This page is served four ways: by APK:OS/server.py
// inside the shell (parent present, bus present), by the Storage-Portal nginx,
// by apk.audio, and off a disk over file://. In the last three it is the top
// window or its parent is not the shell, and `busShell()` answers null for all
// of them — which is not an error, it is the HTTP leg, which is the leg that
// has always run. Every access is guarded and every guard is silent.

// How long the first read of a switch will wait for the bus before giving up on
// it and going to HTTP.
//
// A BOUNDED WAIT AND NOT A POLL. The shell subscribes to `#` at boot and the
// broker replays every retained leaf at that moment, so by the time a window is
// open the store is normally already full and this resolves on the first tick.
// The wait is for the other order: a window opened while the link is still
// dialling. Two seconds is long enough for a loopback broker to finish
// connecting and short enough that a bench with no agent at all is not a window
// that sits blank — see busSettle for what happens then.
const BUS_SETTLE_MS = 2000;
const BUS_SETTLE_STEP_MS = 100;

// host -> the promise that resolves once the bus has said something about it,
// or the wait has run out. One per host, kept so the second tab does not wait
// again for an answer the first tab already established will not come.
const busSettled = {};

// What answered the last read, so the window can say so. One of:
//   'bus'   — a retained leaf, and how old it is
//   'http'  — /api/netgear/*, and why the bus did not answer
//   ''      — nothing has been read yet
let busSource = '';

// THE SHELL API THIS FILE CONSUMES, AND ITS VERSION (2026-10-30 audit). The
// contract is written down in Documentation/CONTRACTS.md ("OS.switchBus — the
// shell store, v1"): `switchBusRead(host, action) -> data | null`,
// `switchBusState(host) -> {reachable, ...} | null`, optional
// `switchBusWatch(fn) -> stop()`. The shell declares `OS.switchBusVersion`; a
// shell that declares another major is not read (HTTP answers instead), and one
// that declares none is the v1 shell that predates the field.
const SWITCH_BUS_VERSION = 1;

function busShellSpeaks(shell) {
    if (!shell) return false;
    const version = shell.switchBusVersion;
    if (version !== undefined && Number(version) !== SWITCH_BUS_VERSION) return false;
    return typeof shell.switchBusRead === 'function' && typeof shell.switchBusState === 'function';
}

// The shell, or null. NEVER assume the parent is the shell: it is the same
// window when this page is opened directly, and reading `parent.OS` across a
// foreign origin throws rather than returning undefined.
function busShell() {
    try {
        if (!window.parent || window.parent === window) return null;
        const shell = window.parent.OS;
        return busShellSpeaks(shell) ? shell : null;
    } catch (err) {
        // A cross-origin parent. Not a fault: it means this page is embedded
        // somewhere that is not the shell, and the HTTP leg is correct there.
        return null;
    }
}

// The address the agent publishes under, for one switch id. The toggles carry
// it — see boot.js, where `data-host` is set from the inventory row — because
// the DOM is the switch list in this app and there is no array to look in.
function busHostOf(switchId) {
    const toggle = document.querySelector(`.switch-toggle[data-id="${CSS.escape(String(switchId))}"]`);
    return (toggle && toggle.dataset.host) || '';
}

// Wait, once per switch, for the bus to say anything at all about it.
//
// RESOLVES TO A BOOLEAN, and false is a real answer: it means no agent is
// publishing this switch, and the caller should stop asking the bus about it
// for the rest of the session rather than paying the wait on every tab.
function busSettle(switchId) {
    const host = busHostOf(switchId);
    if (!host) return Promise.resolve(false);
    if (busSettled[host]) return busSettled[host];

    busSettled[host] = new Promise(resolve => {
        const shell = busShell();
        if (!shell) { resolve(false); return; }
        if (shell.switchBusState(host)) { resolve(true); return; }

        let waited = 0;
        const tick = setInterval(() => {
            waited += BUS_SETTLE_STEP_MS;
            if (shell.switchBusState(host)) { clearInterval(tick); resolve(true); return; }
            if (waited >= BUS_SETTLE_MS) { clearInterval(tick); resolve(false); }
        }, BUS_SETTLE_STEP_MS);
    });
    return busSettled[host];
}

// One read, off the bus, or null.
//
// Null means GO TO HTTP, and it has four causes that are all the same answer
// here: this page is not in the shell, no agent has published this switch, the
// agent could not log in, or the read is one of the four the agent does not
// take (`ports`, `vlans`, `lag`, `qos` — it reads four tables and this page
// reads eight; APK:OS/Network/switch-bus holds the mapping and the reason).
function busReadNow(switchId, action) {
    const shell = busShell();
    if (!shell) return null;
    const host = busHostOf(switchId);
    if (!host) return null;
    return shell.switchBusRead(host, action);
}

// Whether the agent could log into this switch the last time it tried, and
// when — the fourth row of PLAN-391.01's table, and the reason the bus is
// worth reading at all. A switch that is off answers `reachable: false` with
// the last good tables still beside it, where HTTP answers a connect timeout
// and nothing.
function busStateOf(switchId) {
    const shell = busShell();
    if (!shell) return null;
    const host = busHostOf(switchId);
    return host ? shell.switchBusState(host) : null;
}

function busAgeSay(atMs) {
    const age = Date.now() - Number(atMs || 0);
    if (!atMs || age < 0) return 'just now';
    if (age < 60000) return `${Math.round(age / 1000)}s ago`;
    if (age < 3600000) return `${Math.round(age / 60000)} min ago`;
    return `${Math.round(age / 3600000)} h ago`;
}

// SAID OUT LOUD, because a silent downgrade is how nobody notices the agent has
// been dead for a week. The window is told which of the two mechanisms drew
// what is on screen, every time it changes.
function busNoteSource(kind, detail) {
    const said = kind === 'bus'
        ? `📡 bus · ${detail}`
        : `🔌 HTTP · ${detail}`;
    if (said === busSource) return;
    busSource = said;
    const slot = document.getElementById('busSource');
    if (slot) {
        slot.textContent = said;
        slot.title = kind === 'bus'
            ? 'Drawn from the retained leaves apkaudio-netgear publishes. No switch was logged into.'
            : 'Read over /api/netgear/*, which runs netgear-cli and logs into the switch.';
    }
}

// Be told when a switch says something new, instead of asking it whether it
// has. Returns the way to stop, or null when there is no shell to be told by —
// which is what sends toggleAutoRefresh back to its timer. See js/state.js.
function busWatchRefresh(fn) {
    const shell = busShell();
    if (!shell || typeof shell.switchBusWatch !== 'function') return null;
    return shell.switchBusWatch(fn);
}
