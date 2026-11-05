// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Push confirmation modal logic

function requestPush(switchId, endpoint, data, oldValue, description, callback) {
    pendingPush = {switchId, endpoint, data, oldValue, description, callback};
    const details = document.getElementById('pushModalDetails');
    // A PUSH AT AN ASSUMED SWITCH IS SAID SO BEFORE IT IS CONFIRMED, not after.
    // The modal's whole job is that nobody writes to a switch by accident, and
    // "this will not leave the browser" is the single most important thing on
    // it when it is true.
    const simulated = isAssumed(switchId)
        ? `<p style="color:#e8872a;"><strong>SIMULATED.</strong> This is an assumed
           switch — nothing has logged into it. Confirming changes what the
           simulator answers next and nothing else: no request leaves this
           browser and <code>config/pushlog.json</code> is not written.</p>`
        : '';
    details.innerHTML = `
        ${simulated}
        <p><strong>Action:</strong> ${swEsc(description)}</p>
        <p><strong>Endpoint:</strong> ${swEsc(endpoint)}</p>
        <p style="margin-top:8px;"><strong>Current value:</strong></p>
        <pre style="background:#0a0a1a;padding:8px;border-radius:4px;color:#888;font-size:12px;max-height:100px;overflow:auto;">${swEsc(JSON.stringify(oldValue, null, 2))}</pre>
        <p><strong>New value:</strong></p>
        <pre style="background:#0a0a1a;padding:8px;border-radius:4px;color:#7fdbca;font-size:12px;max-height:100px;overflow:auto;">${swEsc(JSON.stringify(data, null, 2))}</pre>
    `;
    document.getElementById('pushModal').style.display = 'flex';
}

function cancelPush() {
    document.getElementById('pushModal').style.display = 'none';
    pendingPush = null;
}

async function confirmPush() {
    if (!pendingPush) return;
    const {switchId, endpoint, data, oldValue, callback} = pendingPush;
    const btn = document.getElementById('pushConfirmBtn');
    btn.disabled = true;
    btn.textContent = 'Pushing...';
    // A failed POST (network down, server gone, a non-JSON reply) is an answer
    // too: it comes back as {error} through the same callback, so the modal
    // closes and the editor shows it — never a modal stuck on 'Pushing...'.
    let result;
    try {
        if (isAssumed(switchId)) {
            result = simulatedPush(assumedSwitches[switchId], endpoint, data, oldValue);
        } else {
            const r = await fetch(`${API_BASE}/switches/${switchId}/set`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({endpoint, data, old_value: oldValue})
            });
            result = await r.json().catch(() => ({error: `HTTP ${r.status} ${r.statusText} — reply was not JSON`}));
            if (!r.ok && !result.error) result = {...result, error: `HTTP ${r.status} ${r.statusText}`};
        }
    } catch (e) {
        result = {error: `push did not reach the server: ${e && e.message ? e.message : e}`};
    } finally {
        document.getElementById('pushModal').style.display = 'none';
        btn.disabled = false;
        btn.textContent = 'PUSH';
        pendingPush = null;
    }
    if (callback) callback(result);
}

async function apiSet(switchId, endpoint, data, oldValue, description) {
    return new Promise(resolve => {
        requestPush(switchId, endpoint, data, oldValue, description, resolve);
    });
}
