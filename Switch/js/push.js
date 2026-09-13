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
        <p><strong>Action:</strong> ${description}</p>
        <p><strong>Endpoint:</strong> ${endpoint}</p>
        <p style="margin-top:8px;"><strong>Current value:</strong></p>
        <pre style="background:#0a0a1a;padding:8px;border-radius:4px;color:#888;font-size:12px;max-height:100px;overflow:auto;">${JSON.stringify(oldValue, null, 2)}</pre>
        <p><strong>New value:</strong></p>
        <pre style="background:#0a0a1a;padding:8px;border-radius:4px;color:#7fdbca;font-size:12px;max-height:100px;overflow:auto;">${JSON.stringify(data, null, 2)}</pre>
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
    document.getElementById('pushConfirmBtn').disabled = true;
    document.getElementById('pushConfirmBtn').textContent = 'Pushing...';
    const result = isAssumed(switchId)
        ? simulatedPush(assumedSwitches[switchId], endpoint, data, oldValue)
        : await (await fetch(`${API_BASE}/switches/${switchId}/set`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({endpoint, data, old_value: oldValue})
        })).json();
    document.getElementById('pushModal').style.display = 'none';
    document.getElementById('pushConfirmBtn').disabled = false;
    document.getElementById('pushConfirmBtn').textContent = 'PUSH';
    if (callback) callback(result);
    pendingPush = null;
}

async function apiSet(switchId, endpoint, data, oldValue, description) {
    return new Promise(resolve => {
        requestPush(switchId, endpoint, data, oldValue, description, resolve);
    });
}
