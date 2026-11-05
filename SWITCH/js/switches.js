// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Switch management (add, delete, manage page) — and the vendor vocabulary.
//
// THE INVENTORY IS MULTI-VENDOR AND THIS PAGE IS NOT. Every route this app
// calls ends at `netgear-cli`, which logs into an M4350's REST API on port 80.
// The bench also carries a TRENDnet TEG-240WS, whose only machine-readable
// interface is SNMPv2c: asking this app about it would produce a connection
// error, and a connection error rendered in the red `.error` class is a fault
// claimed about hardware that is working perfectly.
//
// So a row carries a `vendor` word, `NATIVE_VENDOR` is the one this page can
// read, and `foreignVendorPanel()` is what is drawn instead of a query for
// every other one. nav.js calls it in front of loadTab(); the OS server refuses
// the same rows independently (netgear_switches.py's foreign_vendor()), so a
// curl that goes round this page cannot get the login fired either. PLAN-453.01.

const NATIVE_VENDOR = 'netgear';

// THE VENDORS THIS PAGE MAY DESCRIBE, which is not the set it can read — that
// is NATIVE_VENDOR alone. The server's `VENDORS` (WEB.OsApi netgear_switches.py)
// is the authority and refuses anything else on the way into the inventory.
// SINCE THE 2026-10-30 AUDIT THE PAGE TAKES THE SERVER'S WORD: when
// `GET /api/netgear/switches` carries `vendors`, boot.js hands it to
// adoptServerVendors() and that list is the one used. The constant below is
// only the answer for the three ways this page is served with NO server (the
// Storage-Portal static mount, apk.audio, file://) — where no server refusal is
// in play at all. It is held to the server's recorded answer by
// test/contract.test.js (fixtures/api_netgear_switches.json), never by reading
// the server's source. foreignVendorPanel() below asserts three things about a
// row — a transport, an agent binary and a crate path — and a word in neither
// set has none of them.
//
// `unknown` is the word a discovery candidate carries, honestly, because
// nothing has asked the far end who made it. Neither the agent binary nor the
// Vendors crate that word would name exists — interpolating it into those
// sentences invented both, fluently and with no error. PLAN-507.01.
const FALLBACK_VENDORS = ['netgear', 'trendnet'];
let describedVendors = FALLBACK_VENDORS;

// The server's list, when it sent one. Ignored unless it is a non-empty list of
// words, so a malformed answer cannot empty the guard.
function adoptServerVendors(list) {
    if (!Array.isArray(list)) return false;
    const words = list.map(v => String(v).trim().toLowerCase()).filter(Boolean);
    if (!words.length) return false;
    describedVendors = words;
    return true;
}

// The address a live row is asked by: the server's `key` (serial → MAC → id),
// falling back to serial, MAC, then id for an inventory read with no server.
function switchKeyOf(row) {
    return String((row && (row.key || row.serial || row.mac || row.id)) || '');
}

function hasVendorAgent(vendor) {
    return describedVendors.includes(vendor);
}

// The word on the row is the protocol token the vendor's agent publishes under,
// so it is also the branch that agent's retained leaves live on. THE TOPIC IS
// NOT SPELLED IN THIS FILE: it is declared once in the crate's own config.ini
// (`topic_publish`), a copy here would be a second opinion about a load-bearing
// name, and a page with no bus client naming a live topic is a lie about the
// bus (what the retired `check.sh bushonesty` lane reported; nothing checks it
// now).
function vendorOf(el) {
    return (el?.dataset?.vendor || el?.vendor || NATIVE_VENDOR).trim().toLowerCase();
}

function isNative(el) {
    return vendorOf(el) === NATIVE_VENDOR;
}

// What a non-Netgear row shows instead of a tab. NOT `.error` — nothing is
// wrong. It names the transport, the agent that does read this switch, and the
// retained topic its answers are on, because "you are looking in the wrong
// place" is the whole content of this panel.
function foreignVendorPanel(el) {
    const vendor = vendorOf(el);
    const name = el?.dataset?.name || el?.name || 'This switch';
    const host = el?.dataset?.host || el?.host || '';
    // REFUSED RATHER THAN INTERPOLATED. Every sentence below names an agent and
    // a crate built out of `vendor`, so a word with neither behind it produces
    // three fluent falsehoods and no error. PLAN-507.01.
    if (!hasVendorAgent(vendor)) return unnamedVendorPanel(name, vendor, host);
    const crate = `APK:PODS/APK:BareMetal/SRC/Vendors/…/apkaudio-${vendor}`;
    return `<div class="section">
        <h2>${name}</h2>` + unaskedPanel(
        `NOT ASKED — ${vendor.toUpperCase()} IS READ OVER SNMP, NOT BY THIS PAGE.`,
        `<b>${vendor}</b> is read over SNMPv2c by <code>${vendor}-agent</code>.
        This app speaks to Netgear M4350s over their REST API on port 80, and a
        ${vendor} web-smart switch has no such endpoint — so there is nothing
        here to query and nothing is wrong with the switch.
        Its <code>state</code>, <code>device</code> and <code>ports</code> leaves
        are retained on the DataBus by <code>${crate}</code>; that crate's
        <code>config.ini</code> declares the topic family and is the only place
        it is written down.
        Address: <code>${host || 'not recorded'}</code>.`) + `
    </div>`;
}

// A VENDOR WORD WITH NO AGENT BEHIND IT, said as what is actually known.
//
// Not the panel above and deliberately none of its three assertions: no
// transport, no `<vendor>-agent`, no `apkaudio-<vendor>` crate path. What is
// known about such a row is the word on it and the address, and that is all
// this says. Nothing is claimed to be wrong either — an unrecognised vendor is
// a gap in what was asked, not a fault in the hardware.
function unnamedVendorPanel(name, vendor, host) {
    const known = describedVendors.map(v => `<code>${v}</code>`).join(', ');
    return `<div class="section">
        <h2>${name}</h2>` + unaskedPanel(
        `NOT ASKED — NOTHING IN THIS REPOSITORY PUBLISHES UNDER "${vendor.toUpperCase()}".`,
        `No agent publishes under that word and nothing has asked this row who
        made it. There is nothing here to query and nothing is wrong.
        This app speaks to Netgear M4350s over their REST API on port 80. The
        vendors the inventory can describe are ${known}; the server refuses any
        other word on the way in, so a row reading <code>${vendor}</code> was not
        written by <b>+ Add</b>.
        Address: <code>${host || 'not recorded'}</code>.`) + `
    </div>`;
}

// WHAT A DISCOVERY CANDIDATE SAYS ABOUT ITSELF, in the one place both surfaces
// that draw one can reach it.
//
// It was a template inside boot.js's bootCandidates() closure, so the All
// Switches walk could not call it and fell through to foreignVendorPanel()
// instead. A candidate is a guess about the far end of a cable WITH ITS
// EVIDENCE ATTACHED, and the evidence is the whole content of the card — which
// is why the answer is to draw this one from both places rather than to invent
// a shorter sentence for the second. PLAN-507.01.
// HOW OLD THE READING IS, WHICH IS THE ONLY THING ON THIS CARD THAT IS NOT A
// MEASUREMENT OF THE FAR END.
//
// `announced_at` is the unix second network_candidates.py built the answer, and
// it is in every row that file emits. It was drawn NOWHERE until PLAN-1072.01,
// and every other line on this card is perishable: `Link up, carrier,
// 1000Mb/s` is true of the moment it was fetched and of no moment after it. A
// card with no age on it is a card that asserts its contents are current, which
// is exactly what a boot-time reading redrawn on tab nine is not.
//
// It reads `just now` under half a minute — including for any clock skew that
// puts the server ahead of the browser, which is a real condition when this
// page is served from another host and is not worth a negative-age sentence.
//
// AND A SECOND CLAUSE WHEN THE LAST RE-ASK DID NOT REACH THE ROUTE. Without it
// a press of Refresh over a dead `/api/network/candidates` changed nothing
// visible at all: the same rows redraw, and the age line is a minute wide, so
// two presses ten seconds apart produce two identical cards. It is one sentence
// on one card and it is deliberately not `.error` and not a banner — nothing is
// broken about the wire, and what the card SAYS about the far end is still
// exactly as true as it was. It says only that the reading is not newer than it
// looks. `candidateReAskFailed` is cleared by the next ask that answers, so the
// clause cannot outlive the condition. PLAN-1122.01.
function candidateAge(row) {
    if (!row.announced_at) return 'not recorded';
    const seconds = Math.floor(Date.now() / 1000) - row.announced_at;
    const stale = candidateReAskFailed ? ' · the route did not answer just now' : '';
    if (seconds < 30) return `read just now${stale}`;
    if (seconds < 90) return `read a minute ago${stale}`;
    if (seconds < 3600) return `read ${Math.round(seconds / 60)} minutes ago${stale}`;
    if (seconds < 7200) return `read over an hour ago${stale}`;
    return `read ${Math.floor(seconds / 3600)} hours ago${stale}`;
}

// AMBER, NOT BLUE, AND THE TOKEN DECIDES IT — see `unaskedPanel()` in utils.js,
// which is where the ruling is written down. This card is a different LAYOUT
// from that panel and not a different state: `declared` and `unasked` are both
// `kinda` in `contracts/tokens/state.json`. It kept its own dashed-blue palette
// until PLAN-892.01, which is a fourth grammar for "nothing is wrong and nothing
// was asked" on a page that already had three too many.
function candidateCard(row) {
    const evidence = row.evidence && row.evidence.length
        ? row.evidence.map(e => `<span class="evidence">${e}</span>`).join(' ')
        : '<span class="muted">nothing yet — the link is down</span>';
    return `<div class="candidate-card">
        <h2>👋 ${row.hello}</h2>
        <p class="muted">Hello, it's me — <b>${row.interface}</b>. Discover my switch.</p>
        <div class="info">Announced as <span>${row.module}</span>, a bare metal module</div>
        <div class="info">Could be <span>${(row.candidate_for || []).join(' · ')}</span></div>
        <div class="info">Evidence ${evidence}</div>
        <div class="info">MAC <span>${row.mac || '-'}</span></div>
        <div class="info">Link <span>${row.state}${row.carrier === 'yes' ? ', carrier' : ', no carrier'}${row.speed && row.speed !== '-' ? ', ' + row.speed : ''}</span></div>
        <div class="info">This host <span>${row.local || '-'}</span></div>
        <div class="info">Driver <span>${row.driver || '-'}</span></div>
        <div class="info">Reading <span>${candidateAge(row)}</span></div>
        <p class="candidate-note">
            <b>Not confirmed.</b> Nothing has been asked on this wire. Add the far
            end with <b>+ Add</b> to log into it, and this candidate becomes a device.
        </p>
    </div>`;
}

// THE CANDIDATE ON A TAB THAT WAS NEVER ASKED.
//
// Nine of the nav items are a netgear-cli question and a candidate has been
// asked none of them — there is no port table to draw because nothing has
// logged in. So the tab is answered with the card the lit toggle stands for,
// and one line naming what the tab WOULD have shown, because the card on its
// own reads as a tab that failed to load. The alternative was to write
// "Select a switch to begin" over it while its toggle stayed lit, which is what
// happened until PLAN-889.01: the window told a person to select something they
// had already selected. Disabling the rail was rejected — Manage Switches is on
// it, and `+ Add` there is the one action this card recommends.
//
// The tab label is capitalised the way loadAllForTab() does it rather than from
// a second table of nav names, which would be a third opinion about the same
// eleven words.
function candidateTab(row, tab) {
    const label = tab.charAt(0).toUpperCase() + tab.slice(1);
    return `<p class="muted"><b>${label}</b> is a question nothing has asked on this wire.
        A candidate has no tabs — it has evidence, and here it is.</p>` + candidateCard(row);
}

// The All Switches form of the card. The walk is a list of sections, and a
// candidate whose row is no longer held still gets drawn as a candidate rather
// than as a switch — the fallback asserts nothing, which is the point.
function candidateSection(sw) {
    const row = discoveryCandidates[sw.id];
    const body = row ? candidateCard(row) : `<p class="muted"><b>${sw.name}</b> — a
        candidate. One guess about the far end of this interface, with nothing
        asked on the wire and no evidence still held for it.</p>`;
    return `<div class="section">${body}</div>`;
}


// WHAT AN ASSUMED SWITCH SAYS ABOUT ITSELF, over every tab it draws.
//
// NOT `.error` and not a candidate card: this switch is not a fault and it is
// not a guess about a cable either. It is a row somebody committed to
// config/switches.json, drawn with numbers the simulator invented, and the one
// thing a person must never do with this screen is read those numbers as
// measurements. The banner is on every tab because the tabs each replace the
// whole content area, and a warning that only shows on the first one is a
// warning nobody sees.
function assumedBanner(switchId) {
    const row = assumedSwitches[switchId] || {};
    const where = row.host ? `<code>${row.host}</code>` : 'no address recorded';
    return `<div class="sim-banner">
        <b>ASSUMED — SIMULATED READINGS.</b>
        <span>${row.name || switchId} is declared in <code>${ASSUMED_INVENTORY}</code>
        at ${where}. Nothing has logged into it: every port, neighbour, VLAN and
        watt below was invented by <code>js/simulator.js</code>, deterministically
        from this row. Simulated neighbours use documentation ranges
        (00-00-5E-00-53-xx, 192.0.2.0/24) so none of them can be mistaken for a
        device on this bench.</span>
    </div>`;
}

// A tag for the All Switches view, where one banner per section would be six
// paragraphs of the same sentence.
function assumedTag() {
    return '<span class="sim-tag" title="Assumed from the committed inventory — every reading is simulated.">simulated</span>';
}

function showAddSwitch() {
    document.getElementById('addSwitchModal').style.display = 'flex';
}

async function addSwitch() {
    const data = {
        name: document.getElementById('newName').value,
        host: document.getElementById('newHost').value,
        // Sent because the server validates it against a closed set and every
        // later read branches on it. A row added with the wrong word here is a
        // login fired at a switch that has no login.
        vendor: document.getElementById('newVendor').value,
        model: document.getElementById('newModel').value,
        location: document.getElementById('newLocation').value,
    };
    if (!data.host) {
        if (window.APKSoftapp) APKSoftapp.showProblem('bad_input', {subject: 'Add Switch', detail: 'Host/IP is required',
            fix: ['Type the switch\'s address in Host/IP (e.g. 10.201.100.164), then press Add Switch again.']});
        else alert('Host/IP is required');
        return;
    }
    // THE INVENTORY IS WRITTEN BY THE SERVER, so this is one of the two things
    // on the page that genuinely needs one. Said plainly instead of reloading
    // onto the same window: a page that appears to accept a switch and forgets
    // it is worse than one that says where the write has to happen.
    let resp;
    try {
        resp = await fetch(`${API_BASE}/switches`, { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data) });
        if (!resp.ok) throw new Error(`${resp.status} ${resp.statusText}`);
    } catch (err) {
        const why = `This page is being served without APK:OS/server.py behind it, so the `
            + `inventory cannot be written from here. Add the row to `
            + `${ASSUMED_INVENTORY} and commit it, or open this display on the server.`;
        if (window.APKSoftapp) APKSoftapp.showProblem('save_failed', {subject: 'Add Switch',
            detail: `No server answered ${API_BASE}/switches (${err.message}).`, fix: [why], onRetry: addSwitch});
        else alert(`No server answered ${API_BASE}/switches (${err.message}).\n\n` + why);
        return;
    }
    location.reload();
}

async function deleteSwitch(switchId) {
    if (!confirm('Remove this switch?')) return;
    try {
        const resp = await fetch(`${API_BASE}/switches/${switchId}`, {method: 'DELETE'});
        if (!resp.ok) throw new Error(`${resp.status} ${resp.statusText}`);
    } catch (err) {
        const why = `The inventory is a tracked file and only the server writes it; `
            + `remove the row from ${ASSUMED_INVENTORY} instead.`;
        if (window.APKSoftapp) APKSoftapp.showProblem('save_failed', {subject: 'Remove switch',
            detail: `No server answered ${API_BASE}/switches (${err.message}).`, fix: [why]});
        else alert(`No server answered ${API_BASE}/switches (${err.message}).\n\n` + why);
        return;
    }
    location.reload();
}

function loadManage() {
    const el = document.getElementById('contentArea');
    const btns = document.querySelectorAll('.switch-toggle:not(.add-switch-btn)');
    let html = '<h2 style="color:#e94560;margin-bottom:15px;">Manage Switches</h2>';
    html += '<div class="switch-grid">';
    for (const btn of btns) {
        const id = btn.dataset.id;
        const name = btn.dataset.name;
        const host = btn.dataset.host;
        const vendor = vendorOf(btn);
        html += `<div class="switch-card">
            <h3>${name}</h3>
            <div class="info">Vendor: <span>${vendor}</span></div>
            <div class="info">Host: <span>${host || '(not recorded)'}</span></div>
            <div class="info">ID: <span>${id}</span></div>
            <div style="margin-top:8px;">
                <button class="btn btn-danger btn-sm" onclick="deleteSwitch('${id}')">Remove</button>
            </div>
        </div>`;
    }
    html += '</div>';
    html += '<button class="btn btn-primary" style="margin-top:15px;" onclick="showAddSwitch()">+ Add Switch</button>';
    el.innerHTML = html;
}
