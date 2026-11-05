// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// The switch toggles, built from the inventory instead of rendered into the page.
//
// This file replaces the Jinja loop upstream had in index.html. It owns exactly
// one thing: turning GET /api/netgear/switches into the `.switch-toggle` buttons
// the rest of the app reads. THE DOM IS THE SWITCH LIST — nav.js's
// getAllSwitchIds() and switches.js's loadManage() both walk
// `.switch-toggle[data-id]` rather than any array, so the three data-
// attributes below are the interface, not decoration.
//
// A name is written with textContent and the attributes are set through the DOM
// rather than interpolated into a template string. The names come out of a JSON
// file a technician edits, and one apostrophe in "Studio B's rack" broke the
// upstream onclick handler it was interpolated into.
//
// AN EMPTY INVENTORY IS NOT AN EMPTY WINDOW. It used to be: three real M4350s
// sit in config/switches.json and the window still read "No switches configured"
// whenever the module behind /api/netgear/ had not imported, because an empty
// list and an unreachable inventory rendered the same sentence. Both now fall
// through to /api/network/candidates, which answers off this host's own
// interfaces and cannot be empty on a machine that has a network card. A
// candidate is drawn DIMMED and marked, because it is a guess about the far end
// of a cable and not a switch anybody has logged into — see network_candidates.py.

async function bootSwitches() {
    const bar = document.getElementById('switchToggles');
    const addButton = bar.querySelector('.add-switch-btn');
    const content = document.getElementById('contentArea');

    // THREE ANSWERS, IN ORDER, AND THE WINDOW IS NEVER EMPTY.
    //
    //   1. the LIVE inventory   /api/netgear/switches — switches a server can
    //                           reach and this page may log into.
    //   2. the ASSUMED inventory  config/switches.json read as a static file —
    //                           the same switches, declared rather than
    //                           answered, drawn dashed and read by the
    //                           simulator. This is the leg that makes the
    //                           display work on the Storage-Portal nginx, on
    //                           apk.audio and over file://, where step 1 is a
    //                           404 and always was.
    //   3. the CANDIDATES       /api/network/candidates — this host's own
    //                           interfaces, when there is no inventory at all.
    //
    // An assumed switch is not a weaker live one. It is the same fact a
    // candidate is: something the repository says is there, that nothing has
    // asked. It is never drawn as hardware, and no reader may treat it as such.

    let inventory = null;
    let reachable = true;
    try {
        const resp = await fetch(`${API_BASE}/switches`);
        if (!resp.ok) throw new Error(`${resp.status} ${resp.statusText}`);
        inventory = await resp.json();
    } catch (err) {
        // The server, not a switch. Kept as a note rather than a dead end: the
        // committed inventory below is a file, and it does not need one.
        reachable = false;
        console.warn(`${API_BASE}/switches did not answer: ${err.message}`);
    }

    // The vendor vocabulary is the server's when it says one (switches.js).
    if (inventory) adoptServerVendors(inventory.vendors);
    // EVERY ROW IS ADDRESSED BY ITS `key` (serial, else MAC, else the legacy id —
    // WEB.OsApi 0047b53), which every /api/netgear/switches/<key>/… route
    // accepts: identity on this bench is serial/MAC, never an inventory slot.
    const switches = ((inventory && inventory.switches) || []).map(sw => ({...sw, id: switchKeyOf(sw)}));
    for (const sw of switches) {
        const isForeign = !isNative(sw);
        if (isForeign) {
            assumedSwitches[sw.id] = sw;
        }
        addToggle({id: sw.id, name: sw.name || sw.host, host: sw.host, vendor: sw.vendor}, isForeign ? 'assumed' : '');
    }

    if (switches.length) {
        const first = switches[0];
        // Upstream auto-selected the first switch and this keeps that: the page
        // is useless until one is chosen, and choosing is one click either way.
        selectSwitch(first.id, first.name || first.host);
        return;
    }

    if (await bootAssumed()) return;

    await bootCandidates(content, reachable);

    // The committed inventory, read as what it is — a file. Returns true when
    // it put something in the bar, so the caller knows not to fall further.
    async function bootAssumed() {
        let payload;
        try {
            const resp = await fetch(ASSUMED_INVENTORY);
            if (!resp.ok) throw new Error(`${resp.status} ${resp.statusText}`);
            payload = await resp.json();
        } catch (err) {
            console.warn(`${ASSUMED_INVENTORY} did not answer either: ${err.message}`);
            return false;
        }

        const rows = (payload && payload.switches) || [];
        if (!rows.length) return false;

        for (const sw of rows) {
            // The row itself is what the simulator answers from, so the whole
            // of it is kept — model, serial, firmware, MAC. Those are facts a
            // technician committed; everything the simulator adds on top is
            // invented and says so.
            assumedSwitches[sw.id] = sw;
            addToggle({id: sw.id, name: sw.name || sw.host || sw.id, host: sw.host, vendor: sw.vendor}, 'assumed');
        }

        const first = rows[0];
        selectSwitch(first.id, first.name || first.host || first.id);
        return true;
    }

    async function bootCandidates(target, inventoryAnswered) {
        let payload;
        try {
            const resp = await fetch('/api/network/candidates');
            if (!resp.ok) throw new Error(`${resp.status} ${resp.statusText}`);
            payload = await resp.json();
        } catch (err) {
            const msg = `No inventory, no assumed inventory in ${ASSUMED_INVENTORY}, and /api/network/candidates did not answer either: ${err.message}`;
            target.innerHTML = `<p class="error">${swEsc(msg)}</p>`;
            if (window.APKSoftapp) APKSoftapp.showProblem('fetch_failed', {into: target.firstElementChild || target, subject: 'Switch list',
                detail: msg, onRetry: () => location.reload(),
                fix: ['Open this page from the bench shell (APK:OS) so /api/netgear/switches answers, or use + Add to add a switch by hand.']});
            return;
        }

        const rows = payload.candidates || [];
        if (!rows.length) {
            // Said plainly, because "no switches", "the inventory is
            // unreachable" and "this host has no network card" send a person to
            // three different rooms.
            target.innerHTML = inventoryAnswered
                ? '<p class="muted">No switches configured, and no physical interface to guess from. Use <b>+ Add</b>.</p>'
                : `<p class="error">Could not reach ${swEsc(API_BASE)}/switches, and no candidates either.</p>${problemSteps('fetch_failed',
                    ['Open this page from the bench shell (APK:OS) so the switch inventory answers, or use + Add to add a switch by hand.'])}`;
            return;
        }

        for (const row of rows) {
            // `discoveryCandidates` in state.js, not a local map: nav.js's All
            // Switches walk needs these rows to draw a candidate AS a candidate,
            // and a closure it could not reach is what sent it to the vendor
            // branch instead. PLAN-507.01.
            discoveryCandidates[row.id] = row;
            addToggle({id: row.id, name: row.interface, host: row.local || row.interface, vendor: 'unknown'}, 'candidate');
        }
        // AND THE WAY BACK IN. Until now this fetch happened exactly once per
        // page load and nothing could ask for it a second time, so the Refresh
        // button redrew the same object and the card asserted a boot-time
        // carrier indefinitely. Published to state.js only once there are rows,
        // because that is the only condition under which there is anything on
        // the bar to re-ask about. PLAN-1072.01.
        refreshCandidates = reAskCandidates;
        showCandidate(rows[0].id);
    }

    // THE SECOND AND EVERY LATER ASK, and it is a SYNC rather than a rebuild.
    //
    // The toggles are the switch list — nav.js's getAllSwitchIds() and
    // switches.js's loadManage() walk `.switch-toggle[data-id]` and not any
    // array — so tearing the bar down and building it again would drop the
    // `active` class, the selection it stands for, and any focus on it. Three
    // things happen instead: a row that is still there has its row object
    // replaced, a row that is new gets a toggle, and a row that has gone away
    // loses both.
    //
    // It never throws and it never empties anything on a failed ask. A route
    // that has stopped answering — server.py restarted, the reporter module
    // failed to import — is not evidence that the interfaces are gone, and
    // erasing the bar on it would be a much worse lie than a stale card.
    async function reAskCandidates() {
        let payload;
        try {
            const resp = await fetch('/api/network/candidates');
            if (!resp.ok) throw new Error(`${resp.status} ${resp.statusText}`);
            payload = await resp.json();
        } catch (err) {
            // STILL NOTHING IS ERASED, AND NOW IT IS SAID. The rows keep the
            // `announced_at` they were fetched with — a route that stopped
            // answering is not evidence that the interfaces are gone. But the
            // age line redrawing "one tick older" is not a statement a person
            // can see: it is a minute wide, and the press it is meant to answer
            // takes a second. The outcome goes into state instead, where
            // `candidateAge()` turns it into one clause on the card, and it
            // stays in `console` as well for whoever has it open.
            // PLAN-1122.01.
            candidateReAskFailed = err.message;
            console.warn(`/api/network/candidates did not re-answer: ${err.message}`);
            return false;
        }
        // The route answered, so whatever it said last time is over. Cleared
        // HERE and not at the end, because everything below this line is a DOM
        // sync that cannot fail into a route problem.
        candidateReAskFailed = null;

        const rows = payload.candidates || [];
        const seen = new Set();
        for (const row of rows) {
            seen.add(row.id);
            discoveryCandidates[row.id] = row;
            const existing = bar.querySelector(`.switch-toggle[data-id="${row.id}"]`);
            if (existing) {
                // The address is the one field on the button that moves — a
                // lease can change under an interface that never went away.
                existing.dataset.host = row.local || row.interface;
                continue;
            }
            addToggle({id: row.id, name: row.interface, host: row.local || row.interface, vendor: 'unknown'}, 'candidate');
        }

        for (const button of bar.querySelectorAll('.switch-toggle[data-candidate="1"]')) {
            if (seen.has(button.dataset.id)) continue;
            // A LIT TOGGLE FOR AN INTERFACE THAT IS NOT THERE is the one outcome
            // worse than the stale card this whole change exists to remove, so
            // the selection is cleared rather than left pointing at a row that
            // no longer has an entry in `discoveryCandidates`. loadTab() then
            // takes its empty branch, and the missing button is the statement.
            if (currentCandidateId === button.dataset.id) {
                // NAMED BEFORE THE ROW IS DELETED, because after these three
                // lines nothing on the page knows which interface it was. The
                // missing button used to be the whole statement, and a button
                // that is not there says nothing to somebody who was reading
                // its card a second ago. PLAN-1121.01.
                const row = discoveryCandidates[button.dataset.id];
                vanishedCandidate = (row && row.interface) || button.dataset.id;
                currentCandidateId = null;
            }
            delete discoveryCandidates[button.dataset.id];
            button.remove();
        }
        return true;
    }

    // `kind` is '', 'candidate' or 'assumed', and it is the whole difference
    // between the three. A fourth word would need a class, a title, a vendor
    // default and a branch in nav.js, which is why there are three.
    function addToggle(sw, kind) {
        const candidate = kind === 'candidate';
        const assumed = kind === 'assumed';
        const button = document.createElement('button');
        button.className = 'switch-toggle'
            + (candidate ? ' switch-candidate' : '')
            + (assumed ? ' switch-assumed' : '');
        button.dataset.id = sw.id;
        button.dataset.host = sw.host;
        button.dataset.name = sw.name;
        // READ BY nav.js AND switches.js, so it is set here or it defaults to
        // Netgear for every row — which is the exact fault PLAN-453.01 carves.
        // A candidate's vendor is `unknown` and honestly so: nothing has asked
        // the far end who made it. AN ASSUMED ROW KEEPS ITS OWN VENDOR, so the
        // TRENDnet in the inventory still gets the foreign-vendor panel rather
        // than a simulated M4350 drawn over a switch that has no REST API.
        button.dataset.vendor = sw.vendor || (candidate ? 'unknown' : 'netgear');
        if (candidate) button.dataset.candidate = '1';
        if (assumed) button.dataset.assumed = '1';
        button.textContent = sw.name;
        button.title = candidate
            ? `${sw.name} — a candidate, not a confirmed device. Nothing has been asked on the wire.`
            : (assumed
                ? `${sw.name} — assumed from ${ASSUMED_INVENTORY}. Declared in this repository; nothing has logged into it, and every reading is simulated.`
                : sw.name);
        // BOTH ARMS CALL A TOP-LEVEL FUNCTION IN nav.js. `showCandidate()` was
        // declared inside this closure until PLAN-1073.01, so the button was the
        // only door to it and a caller wanting a candidate on screen had to
        // synthesise a click on this element. Its sibling `selectSwitch()` had
        // always been top-level; the pair reads as a pair now.
        button.addEventListener('click', () => {
            if (candidate) showCandidate(sw.id);
            else selectSwitch(sw.id, sw.name);
        });
        bar.insertBefore(button, addButton);
        return button;
    }
}

bootSwitches();
