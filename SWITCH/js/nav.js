// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Navigation and switch selection.
//
// THE VENDOR BRANCH IS HERE, IN FRONT OF EVERY QUERY. loadTab() and
// loadAllForTab() are the only two places this page asks a switch a question,
// and both ask it through `netgear-cli`. A row whose vendor is not `netgear`
// gets switches.js's foreignVendorPanel() instead — see that file's header for
// why a red error panel would be a lie about working hardware.

function selectSwitch(switchId, name) {
    if (allMode) toggleAllMode();
    currentSwitchId = switchId;
    // ONE OF THE TWO, NEVER BOTH. loadTab() reads `currentCandidateId` ahead of
    // `currentSwitchId`, so a candidate left set here would draw its card over
    // the switch somebody just clicked. PLAN-889.01.
    currentCandidateId = null;
    // AND THE DISAPPEARANCE NOTICE GOES WITH IT. It describes the empty state a
    // person was looking at; once they have selected something it is a sentence
    // about a screen that is no longer on the page. PLAN-1121.01.
    vanishedCandidate = null;
    document.querySelectorAll('.switch-toggle').forEach(t => t.classList.remove('active'));
    document.querySelector(`.switch-toggle[data-id="${switchId}"]`)?.classList.add('active');
    cache = {};
    loadTab(currentTab);
}

/* THE OTHER HALF OF THE PAIR, AND IT LIVES HERE NOW (PLAN-1073.01).
   It was a nested declaration inside `bootSwitches()`, reachable from nothing
   but the click handler on the button — so the only way any other code could put
   a candidate on screen was
   `document.querySelector('.switch-toggle.switch-candidate').click()`, which is
   a caller reaching through the UI because there is no seam behind it.

   READ IT BESIDE `selectSwitch` ABOVE, because the rule the two encode is one
   rule: EXACTLY ONE of `currentSwitchId` / `currentCandidateId` is non-null.
   Stated in two files it was stated twice; stated here it is stated once, in the
   two functions that are the only things allowed to set either.

   THE DOM IS REACHED THE WAY `selectSwitch` REACHES IT — by query, not by a
   closure variable — which is what makes it callable from page scope at all.
   `bootSwitches()` held `bar` and `content` as consts and that was the whole of
   the imprisonment. */
function showCandidate(id) {
    const row = discoveryCandidates[id];
    if (!row) return;
    // WHAT IS SHOWING, WRITTEN DOWN. Until PLAN-889.01 this drew the card and
    // recorded nothing, so the next nav click found `currentSwitchId` null and
    // wrote "Select a switch to begin" over it with the toggle still lit.
    // `currentCandidateId` is what loadTab() reads to redraw the card on every
    // tab; `currentSwitchId` stays null because a candidate is not a switch and
    // no query may be built from this id.
    currentCandidateId = id;
    currentSwitchId = null;
    vanishedCandidate = null;
    // AND ALL SWITCHES IS LEFT, the way selectSwitch() leaves it. Picking one row
    // is not the same request as walking every row, and the All toggle used to
    // stay lit beside the candidate's own — two selections claiming the rail at
    // once.
    if (allMode) toggleAllMode();
    document.querySelectorAll('.switch-toggle').forEach(
        button => button.classList.toggle('active', button.dataset.id === id));
    // The card itself is switches.js's candidateCard(), because All Switches
    // draws the same one. PLAN-507.01.
    const el = document.getElementById('contentArea');
    if (el) el.innerHTML = candidateCard(row);
}

function toggleAllMode() {
    allMode = !allMode;
    const btn = document.getElementById('allToggle');
    btn.classList.toggle('active', allMode);
    if (allMode) {
        document.querySelectorAll('.switch-toggle[data-id]').forEach(t => t.classList.remove('active'));
    } else if (currentSwitchId || currentCandidateId) {
        // EITHER KIND OF SELECTION COMES BACK LIT. Only `currentSwitchId` was
        // re-lit here, so leaving All Switches with a candidate showing drew the
        // candidate's card under a rail where nothing was active. PLAN-889.01.
        const lit = currentSwitchId || currentCandidateId;
        document.querySelector(`.switch-toggle[data-id="${lit}"]`)?.classList.add('active');
    }
    loadTab(currentTab);
}

function navTo(tab) {
    currentTab = tab;
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.querySelector(`.nav-item[data-tab="${tab}"]`)?.classList.add('active');
    loadTab(tab);
}

// EVERY TOGGLE, INCLUDING THE ONES THAT ARE NOT SWITCHES. Both callers walk
// this list and ask each row a question, so the row has to carry what it is:
// `candidate` was set on the button by boot.js and read by nobody here, which
// is how All Switches drew a guess about a cable as an SNMP switch.
function getAllSwitchIds() {
    return [...document.querySelectorAll('.switch-toggle[data-id]')].map(b => ({
        id: b.dataset.id, name: b.dataset.name, host: b.dataset.host,
        vendor: b.dataset.vendor || 'netgear',
        assumed: b.dataset.assumed === '1',
        candidate: b.dataset.candidate === '1'
    }));
}

/* WHAT AN EMPTY CONTENT AREA IS ALLOWED TO SAY, AND IT IS NOT ONE SENTENCE.
 *
 * `Select a switch to begin` was drawn for every kind of nothing, and on a
 * candidates-only page there is no switch on the bar to select — the word names
 * a thing the page has never had one of. PLAN-1072.01 then added a second way
 * in: a Refresh that finds the selected interface gone clears the selection,
 * removes its toggle, and lands here, so the sentence a person got for "the
 * thing you were reading went away" was also "select a switch".
 *
 * THE ORDER IS MOST SPECIFIC FIRST. A disappearance is news about one named
 * interface and outranks the standing description of an empty bar; a bar with
 * candidates on it is a candidates page whatever else is true; and only a bar
 * with neither is the inventory case, whose wording is left exactly as it was.
 *
 * NOT `class="loading"`, IN ANY BRANCH. Nothing is loading in a settled empty
 * state — that class is italic grey for a wait — and it is the class that made
 * PLAN-889.01's first wait sit on this defect until the timeout. `.muted` is the
 * one this page already uses for a settled sentence with no news in it.
 * PLAN-1121.01.
 */
function emptySelection() {
    if (vanishedCandidate) {
        // ESCAPED THROUGH `textContent`, not by a helper: this page has no
        // escaper and the name arrives off an HTTP payload, so the one value
        // here that is not a literal is written as text and read back as
        // markup. Everything else in this function is a constant.
        const named = document.createElement('b');
        named.textContent = vanishedCandidate;
        return `<p class="muted">${named.outerHTML} is no longer reporting as a candidate — `
            + 'the interface went away between refreshes, so its toggle and its card have gone '
            + 'with it. Pick another interface above.</p>';
    }
    if (Object.keys(discoveryCandidates).length) {
        return '<p class="muted">Pick an interface above</p>';
    }
    return '<p class="muted">Select a switch to begin</p>';
}

async function loadTab(tab) {
    const el = document.getElementById('contentArea');

    if (tab === 'pushlog') { await loadPushLog(); return; }
    if (tab === 'manage') { loadManage(); return; }
    // THE MIB TAB IS VENDOR-NEUTRAL AND ASKED BEFORE EVERY BRANCH BELOW. It
    // reads through the PLUGIN.SNMP engine, not netgear-cli, so the
    // foreign-vendor panel does not apply to it, and with no switch selected it
    // reads the engine's own default switch. In All Switches mode it draws the
    // chosen section once per switch (loadMib() asks allMode). PLAN-3416.01.
    if (tab === 'mib') { await loadMib(); return; }

    if (allMode) {
        await loadAllForTab(tab);
        return;
    }

    // A CANDIDATE IS A SELECTION, AND IT IS ASKED BEFORE THE EMPTY CASE BELOW.
    //
    // showCandidate() lights a toggle and draws a card without setting
    // `currentSwitchId`, and it is right not to — a candidate is not a switch
    // and every query below branches on that variable. Nothing told loadTab()
    // that, so any nav click found `currentSwitchId` null and wrote "Select a
    // switch to begin" over the card WHILE ITS TOGGLE WAS STILL LIT. The card
    // is redrawn on every tab instead, the way markAssumed() puts the assumed
    // banner on all nine, and it costs no new markup because switches.js
    // already draws this card for two other surfaces. PLAN-889.01.
    if (isCandidate(currentCandidateId)) {
        el.innerHTML = candidateTab(discoveryCandidates[currentCandidateId], tab);
        return;
    }

    if (!currentSwitchId) {
        el.innerHTML = emptySelection();
        return;
    }

    // A foreign-vendor switch that is not assumed/simulated is described rather than queried.
    // An assumed switch (like TRENDnet) reports to the network with simulated ports.
    const selected = document.querySelector(`.switch-toggle[data-id="${currentSwitchId}"]`);
    if (selected && !isNative(selected) && !isAssumed(currentSwitchId)) {
        el.innerHTML = foreignVendorPanel(selected);
        markAssumed(el);
        return;
    }

    if (tab === 'overview') await loadOverview();
    else if (tab === 'visualize') await loadVisualize();
    else if (tab === 'ports') await loadPorts();
    else if (tab === 'neighbors') await loadNeighbors();
    else if (tab === 'poe') await loadPoe();
    else if (tab === 'lag') await loadLag();
    else if (tab === 'vlans') await loadVlans();
    else if (tab === 'trunks') await loadTrunks();
    else if (tab === 'qos') await loadQos();

    // LAST, AND AFTER THE AWAIT. Every loader above writes the whole content
    // area, so a banner put up first is a banner the tab wipes out.
    markAssumed(el);
}

// The banner belongs to the switch and not to the tab, so it is applied once
// here rather than in nine renderers that would each have to remember.
function markAssumed(el) {
    if (!isAssumed(currentSwitchId)) return;
    el.insertAdjacentHTML('afterbegin', assumedBanner(currentSwitchId));
}

async function loadAllForTab(tab) {
    const el = document.getElementById('contentArea');
    const switches = getAllSwitchIds();
    if (!switches.length) { el.innerHTML = '<p class="muted">No switches configured</p>'; return; }

    el.innerHTML = '<p class="loading">Querying all switches...</p>';
    const tabLabel = tab.charAt(0).toUpperCase() + tab.slice(1);
    let html = allModeToolbar(tabLabel);

    // SAID ONCE, AT THE TOP, so the reader knows before the first card that
    // some of what follows was never queried. The count is the honest half of
    // the answer; the cards below are the other half.
    const candidates = switches.filter(sw => sw.candidate).length;
    if (candidates) {
        html += `<p class="muted">${candidates} of ${switches.length} row${switches.length === 1 ? '' : 's'}
            ${candidates === 1 ? 'is a candidate' : 'are candidates'} — a guess about the far end of an
            interface on this host. Nothing was asked on the wire for
            ${candidates === 1 ? 'it' : 'them'} and no tab was queried.</p>`;
    }

    for (const sw of switches) {
        // Each switch's tables are named for it: APKTable.get('switch-ports-<id>').
        setTableScope(sw.id);
        // A CANDIDATE IS NOT A FOREIGN-VENDOR ROW, and it is asked first because
        // the branch below is the one that gets it wrong: a candidate's vendor
        // is `unknown`, so `!isNative` is true and it used to be drawn with a
        // panel naming an SNMPv2c transport, an agent binary and a Vendors
        // crate all built by interpolating that word — none of which exist. It
        // is a row nothing has confirmed, which is a different question from
        // what made it.
        // PLAN-507.01.
        if (sw.candidate) { html += candidateSection(sw); continue; }
        if (!isNative(sw) && !isAssumed(sw.id)) { html += foreignVendorPanel(sw); continue; }
        html += `<div class="section"><h2 style="margin-bottom:10px;">${sw.name} <span style="color:#555;font-size:13px;font-weight:normal;">(${sw.host})</span>${sw.assumed ? assumedTag() : ''}</h2>`;
        try {
            if (tab === 'overview') {
                const data = await apiCall(sw.id, 'device-info');
                html += data.error ? readFailure(data) : renderDeviceInfo(data);
            } else if (tab === 'visualize') {
                const [pd, poeD, nbD, psD] = await Promise.all([apiCall(sw.id, 'ports'), apiCall(sw.id, 'poe'), apiCall(sw.id, 'neighbors'), apiCall(sw.id, 'port-status')]);
                html += pd.error ? readFailure(pd) : renderPortVisual(pd, poeD, nbD, psD);
            } else if (tab === 'ports') {
                const [portData, statusData] = await Promise.all([apiCall(sw.id, 'ports'), apiCall(sw.id, 'port-status')]);
                if (portData.error) { html += readFailure(portData); }
                else {
                    const dm = {}, pm = {}, sm = {};
                    if (statusData.switchPortStatus?.rows) {
                        for (const r of statusData.switchPortStatus.rows) { dm[r.portNum]=r.description||''; pm[r.portNum]=r.profileName||''; sm[r.portNum]=r.physicalStatus||r.speed||''; }
                    }
                    html += renderPortsTable(portData, dm, pm, sm);
                }
            } else if (tab === 'neighbors') {
                const data = await apiCall(sw.id, 'neighbors');
                html += data.error ? readFailure(data) : renderNeighbors(data);
            } else if (tab === 'poe') {
                const data = await apiCall(sw.id, 'poe');
                html += data.error ? readFailure(data) : renderPoe(data);
            } else if (tab === 'lag') {
                const data = await apiCall(sw.id, 'lag');
                html += data.error ? readFailure(data) : renderLag(data);
            } else if (tab === 'vlans') {
                const data = await apiCall(sw.id, 'vlans');
                html += data.error ? readFailure(data) : renderVlans(data);
            } else if (tab === 'trunks') {
                const [vData, lData] = await Promise.all([apiCall(sw.id, 'vlans'), apiCall(sw.id, 'lag')]);
                html += vData.error ? readFailure(vData) : renderTrunks(vData, lData);
            } else if (tab === 'qos') {
                const data = await apiCall(sw.id, 'qos');
                html += data.error ? readFailure(data) : renderQos(data);
            }
        } catch (e) { html += readFailure({error: e && e.message ? e.message : String(e), problem: 'script_error'}); }
        html += '</div>';
    }
    setTableScope('');
    el.innerHTML = html;
    mountTables(el);
}
