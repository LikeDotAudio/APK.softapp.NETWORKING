// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Edit port description

async function editPortDesc(portNum, currentDesc) {
    const newDesc = prompt('Enter port description:', currentDesc);
    if (newDesc === null || newDesc === currentDesc) return;
    const result = await apiSet(currentSwitchId, '/api/v1/swcfg_ports_ex',
        {switchPortStatus: {rows: [{portNum: portNum, description: newDesc}]}},
        {switchPortStatus: {rows: [{portNum: portNum, description: currentDesc}]}},
        `Change port ${portNum} description from "${currentDesc}" to "${newDesc}"`);
    if (result.error) { showPushProblem(result, `Port ${portNum} description`, () => editPortDesc(portNum, currentDesc)); return; }
    showStatus('Port ' + portNum + ' description updated', false);
    delete cache[currentSwitchId + ':ports'];
    delete cache[currentSwitchId + ':port-status'];
    loadTab('ports');
}

// Edit port VLAN/profile assignment via modal dropdown

function editPortProfile(portNum, currentProfile) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    let options = '';
    for (const p of availableProfiles) {
        const sel = p.name === currentProfile ? ' selected' : '';
        options += `<option value="${p.name.replace(/"/g, '&quot;')}"${sel}>VLAN ${p.vlanId} — ${p.name}</option>`;
    }

    overlay.innerHTML = `<div class="modal">
        <h3>Change Port ${portNum} Profile</h3>
        <p style="color:#aaa;font-size:13px;margin-bottom:12px;">Current: <strong style="color:#7fdbca;">${currentProfile || 'None'}</strong></p>
        <div class="form-row">
            <label>Profile:</label>
            <select id="profileSelect" style="flex:1;min-width:200px;">${options}</select>
        </div>
        <div style="margin-top:15px;display:flex;gap:10px;justify-content:flex-end;">
            <button class="btn btn-secondary" id="profileCancelBtn">Cancel</button>
            <button class="btn btn-primary" id="profileApplyBtn">Apply</button>
        </div>
    </div>`;

    document.body.appendChild(overlay);

    overlay.querySelector('#profileCancelBtn').onclick = () => overlay.remove();
    overlay.querySelector('#profileApplyBtn').onclick = async () => {
        const newProfile = document.getElementById('profileSelect').value;
        overlay.remove();
        if (newProfile === currentProfile) return;
        const result = await apiSet(currentSwitchId, '/api/v1/swcfg_ports_ex',
            {switchPortStatus: {rows: [{portNum: portNum, profileName: newProfile}]}},
            {switchPortStatus: {rows: [{portNum: portNum, profileName: currentProfile}]}},
            `Change port ${portNum} profile from "${currentProfile}" to "${newProfile}"`);
        if (result.error) { showPushProblem(result, `Port ${portNum} profile`, () => editPortProfile(portNum, currentProfile)); return; }
        showStatus(`Port ${portNum} profile changed to "${newProfile}"`, false);
        delete cache[currentSwitchId + ':ports'];
        delete cache[currentSwitchId + ':port-status'];
        delete cache[currentSwitchId + ':vlans'];
        loadTab('ports');
    };
}
