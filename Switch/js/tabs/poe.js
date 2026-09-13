// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// PoE tab - Power over Ethernet status

async function loadPoe() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying PoE...</p>';
    const data = await apiCall(currentSwitchId, 'poe');
    if (data.error) { el.innerHTML = readFailure(data); return; }
    el.innerHTML = renderPoe(data);
}

// AN EMPTY poePortConfig IS NOT A FAULT, AND IT USED TO DRAW RED.
//
// The switch was asked, the read succeeded, and the answer is a valid list with
// nothing in it. An M4350 with PoE disabled on every port sends exactly this,
// and so does a model that has no PoE hardware at all — and this page cannot
// tell those two apart, which is the definition of amber rather than red.
// `<p class="error">No PoE data</p>` claimed a hardware fault at a switch that
// is working exactly as configured. It goes through the same `.unasked` panel
// as a refusal, because there is one vocabulary here for "not red". PLAN-740.01.
function renderPoe(data) {
    const ports = data.poePortConfig;
    if (!ports?.length) return unaskedPanel(
        'NO PoE-CAPABLE PORTS REPORTED.',
        `The switch answered the <code>poe</code> read and its
        <code>poePortConfig</code> is empty. That is what a switch with PoE
        disabled on every port sends, and it is also what a model with no PoE
        hardware sends — nothing here is faulty, and nothing here is confirmed
        either. Check the model, or the per-port PoE configuration, if you were
        expecting power.`);

    const statusMap = {0: 'Disabled', 1: 'Searching', 2: 'Delivering', 3: 'Fault', 4: 'Test', 5: 'Other Fault'};
    const priMap = {0: 'Low', 1: 'Medium', 2: 'High', 3: 'Critical'};
    const modeMap = {1: 'PoE (802.3af)', 2: 'PoE+ (802.3at)', 3: 'PoE++ (802.3bt-3)', 4: 'PoE++ (802.3bt-4)', 7: 'Auto'};

    const active = ports.filter(p => p.status === 2);
    const inactive = ports.filter(p => p.status !== 2);

    let html = '';

    // Total power summary
    const totalPower = active.reduce((sum, p) => sum + (p.currentPower || 0), 0);
    html += `<div class="device-grid" style="margin-bottom:16px;">
        <div class="device-stat"><div class="label">Active PoE Ports</div><div class="value">${active.length}</div></div>
        <div class="device-stat"><div class="label">Total Power Draw</div><div class="value">${(totalPower / 100).toFixed(1)} W</div></div>
        <div class="device-stat"><div class="label">Total PoE Ports</div><div class="value">${ports.length}</div></div>
    </div>`;

    // Active ports table
    if (active.length) {
        const at = tableToolbar('PoE_Active');
        html += `<h3>Active PoE Ports (${active.length})</h3>` + at.html + `<div class="table-scroll"><table id="${at.id}">`;
        html += '<tr><th>Port</th><th>Enabled</th><th>Status</th><th>Power (W)</th><th>Class</th><th>Limit (W)</th><th>Priority</th><th>Mode</th><th>Schedule</th></tr>';
        for (const p of active) {
            const toggleCls = p.enable ? 'toggle-on' : 'toggle-off';
            const toggleText = p.enable ? 'Enabled' : 'Disabled';
            const newState = p.enable ? 0 : 1;
            html += `<tr>
                <td>${p.port}</td>
                <td><button class="toggle-btn ${toggleCls}" onclick="togglePoe('${p.port}', ${newState})">${toggleText}</button></td>
                <td class="status-up">Delivering</td>
                <td><strong>${(p.currentPower / 100).toFixed(1)}</strong></td>
                <td>${p.classification || '-'}</td>
                <td>${(p.powerLimit / 1000).toFixed(1)}</td>
                <td>${priMap[p.priority] || p.priority}</td>
                <td>${modeMap[p.powerMode] || p.powerMode}</td>
                <td>${p.schedule || 'None'}</td>
            </tr>`;
        }
        html += '</table></div>';
    } else {
        // `ports` IS NOT EMPTY HERE — the `poePortConfig` read above already
        // confirmed PoE-capable ports exist. This is the SAME read, per-port
        // status, saying zero of them are status 2 right now: something
        // answered and the answer is none, the same shape as an empty LAG
        // list. GOOD, not `.muted` — that grey stays for an em-dash
        // placeholder inside a table cell, and the amber `unaskedPanel()`
        // above already covers the read this page truly cannot confirm.
        // PLAN-860.01.
        html += '<h3>Active PoE Ports</h3><p class="confirmed-empty">No ports currently delivering power</p>';
    }

    // Inactive ports - collapsible
    if (inactive.length) {
        const collapseId = 'poeInactive_' + (++tableCounter);
        const it = tableToolbar('PoE_Inactive');
        html += `<h3 style="margin-top:24px;cursor:pointer;" onclick="document.getElementById('${collapseId}').style.display=document.getElementById('${collapseId}').style.display==='none'?'block':'none'; this.querySelector('.arrow').textContent=document.getElementById('${collapseId}').style.display==='none'?'&#9654;':'&#9660;'">
            <span class="arrow" style="font-size:12px;margin-right:6px;">&#9654;</span>Inactive / Searching Ports (${inactive.length})
        </h3>`;
        html += `<div id="${collapseId}" style="display:none;">` + it.html + `<div class="table-scroll"><table id="${it.id}">`;
        html += '<tr><th>Port</th><th>Enabled</th><th>Status</th><th>Priority</th><th>Mode</th><th>Schedule</th></tr>';
        for (const p of inactive) {
            const st = statusMap[p.status] || p.status;
            const cls = p.status === 1 ? 'loading' : (p.status === 3 ? 'status-down' : 'muted');
            const toggleCls = p.enable ? 'toggle-on' : 'toggle-off';
            const toggleText = p.enable ? 'Enabled' : 'Disabled';
            const newState = p.enable ? 0 : 1;
            html += `<tr>
                <td>${p.port}</td>
                <td><button class="toggle-btn ${toggleCls}" onclick="togglePoe('${p.port}', ${newState})">${toggleText}</button></td>
                <td class="${cls}">${st}</td>
                <td>${priMap[p.priority] || p.priority}</td>
                <td>${modeMap[p.powerMode] || p.powerMode}</td>
                <td>${p.schedule || 'None'}</td>
            </tr>`;
        }
        html += '</table></div></div>';
    }

    return html;
}
