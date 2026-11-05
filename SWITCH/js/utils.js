// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Shared utility functions

function showStatus(msg, isError) {
    const el = document.getElementById('contentArea');
    const div = document.createElement('div');
    div.className = `status-msg ${isError ? 'status-error' : 'status-success'}`;
    div.textContent = msg;
    el.prepend(div);
    setTimeout(() => div.remove(), 4000);
}

// Text for HTML. APKSoftapp.esc when the SDK is loaded, the same rule without it.
function swEsc(s) {
    if (window.APKSoftapp) return APKSoftapp.esc(s);
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

// WHAT TO DO NEXT, for a red panel that is a string of HTML (readFailure is
// spliced into tab markup, so it cannot carry a live card's buttons). The steps
// are the catalogue's for that code (contracts/problems/problems.json), caller's
// first. Empty without the SDK: the panel then says what it always said.
function problemSteps(code, fix) {
    if (!window.APKSoftapp) return '';
    const p = APKSoftapp.problem(code, {fix: fix || []});
    const steps = (p.fix || []).map(s => `<li>${swEsc(s)}</li>`).join('');
    return `<div class="muted" style="margin-top:4px;">Why: ${swEsc(p.cause)}</div>`
        + (steps ? `<div style="margin-top:4px;font-weight:600;">Do this:</div><ol style="margin:2px 0 0 18px;">${steps}</ol>` : '');
}

// A write (push) the switch, the server or the engine refused: a card with the
// way back, not a 4-second toast. Falls back to that toast with no SDK.
function showPushProblem(result, subject, onRetry) {
    const detail = String((result && result.error) || 'no answer');
    if (window.APKSoftapp) {
        const code = /did not reach|not JSON|HTTP 5\d\d/.test(detail) ? 'publish_failed' : 'control_rejected';
        APKSoftapp.showProblem(code, {subject, detail, onRetry,
            fix: ['Open the Push Log tab: it records what was sent and what the switch said.']});
        return;
    }
    showStatus('Error: ' + detail, true);
}

function stat(label, value) {
    return `<div class="device-stat"><div class="label">${label}</div><div class="value">${value || 'N/A'}</div></div>`;
}

// WHAT A READ THAT NEVER HAPPENED LOOKS LIKE, AND IT IS NOT RED.
//
// Three payloads carry an `error` string and only one of them is a fault about
// hardware. netgear_switches.py separates them and says which is which in one
// field — `switchIsFine`:
//
//   true    the switch is fine and this page cannot read it. Wrong vendor:
//           there is no REST API on port 80 to log into. PLAN-453.01.
//   null    NOTHING is known. The row's subnet is on no interface here, so no
//           route was tried and the switch was never asked. PLAN-505.01.
//   absent  a real answer, or a real failure against a route that exists.
//
// Until PLAN-407.01 every one of them rendered as `<p class="error">`, the same
// red as a switch that refused a login — so a row for another building read as
// broken hardware, which is the exact confusion the server field was added to
// end. `true` and `null` are kept apart on purpose: "the switch is fine" and
// "nobody can say" are different sentences, and only one is a claim about a
// switch. This is the ONE place a payload's `error` becomes HTML; nine tabs and
// the All Switches view all come through here.
function readFailure(data) {
    if (data?.offNetwork) return offNetworkPanel(data);
    if (data?.switchIsFine === true) return foreignVendorRefusal(data);
    const code = data?.problem || 'device_unreachable';
    return `<div class="error"><p>${swEsc(data?.error ?? 'no answer and no error')}</p>${problemSteps(code,
        ['Press Refresh to ask the switch again.', 'Check the switch is powered and its address in config/switches.json is right.'])}</div>`;
}

// THE AMBER PANEL ITSELF, so a fourth thing that is not a fault does not become
// a fourth copy of this div. `contracts/tokens/state.json` rules amber `kinda`:
// neither answered nor absent — a claim nobody has confirmed. Everything on this
// page that is NOT a hardware fault comes through here; there is no second
// vocabulary for "not red".
//
// AND A CANDIDATE IS THE SAME TONE, WHICH IS THE RULING PLAN-892.01 ASKED FOR.
// The question was whether a discovery candidate — a guess nobody committed —
// belongs in this vocabulary at all, given `offNetworkPanel` is a row somebody
// DID commit and could not reach. The token answers it and this is the one place
// the answer is written down: `declared` and `unasked` are both `kinda` in
// `state.json`'s word list, so the two states differ in the WORD and not in the
// colour. `candidateCard()` in `switches.js` therefore keeps its own layout —
// a candidate has evidence to lay out and a refusal has a sentence — and draws
// it in the same amber family as this div rather than in a colour of its own.
// Four grammars for one state was the fault; two layouts in one tone is not.
function unaskedPanel(headline, body) {
    return `<div class="unasked"><b>${headline}</b><span>${body}</span></div>`;
}

// A row whose declared subnet is on none of this machine's interfaces. It names
// the network the row was written for and the networks this host actually has,
// and it says nothing whatever about the switch — because nothing was asked.
//
// AMBER, NOT GREY. `contracts/tokens/state.json` rules that an unconfirmed
// claim is `kinda` and gives the reason in writing: grey reads as furniture,
// and a row somebody committed that nobody has checked is worth looking at.
function offNetworkPanel(data) {
    const wanted = data.network || 'an unrecorded network';
    const here = (data.localNetworks || []).map(n => `<code>${n}</code>`).join(', ');
    return unaskedPanel('NOT ASKED — THIS HOST IS NOT ON THAT NETWORK.',
        `This row is on <code>${wanted}</code> and this machine has no
        interface on it, so there was no route to try a read down. Nothing is
        known about the switch: it is not down, and it is not up.
        This host is on: ${here || 'no usable network'}.
        Open this display from a host on <code>${wanted}</code>, or correct the
        row's <code>network</code> in <code>config/switches.json</code> if the
        address moved.`);
}

// The server's foreign-vendor refusal arriving as a PAYLOAD rather than as a
// row. nav.js draws switches.js's foreignVendorPanel() in front of the query
// from the row's own `vendor` word; this is the same refusal reached the other
// way — through a toggle whose dataset says netgear and an inventory that says
// otherwise — and it must not be red either.
function foreignVendorRefusal(data) {
    const vendor = data.vendor || 'another vendor';
    return unaskedPanel(`NOT ASKED — ${vendor.toUpperCase()} IS NOT READ BY THIS PAGE.`,
        `${data.error}
        Reachable by <code>${data.reachableBy || `${vendor}-agent`}</code>, and
        read by <code>${data.readBy || 'that vendor\'s crate'}</code>, which
        publishes its answers on the DataBus.`);
}
