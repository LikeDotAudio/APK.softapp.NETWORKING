// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// LAG tab - Link Aggregation Groups

async function loadLag() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying LAG...</p>';
    const data = await apiCall(currentSwitchId, 'lag');
    if (data.error) { el.innerHTML = readFailure(data); return; }
    el.innerHTML = renderLag(data);
}

// AN EMPTY switchConfigLagGroup IS SOMETHING ANSWERED, NOT SOMETHING UNKNOWN.
// The switch read succeeded and the configured answer is zero LAG groups —
// a positive statement about configuration, the same shape as "no trunk
// ports found". GOOD, not `.muted`: that grey is for the em-dash placeholder
// inside a table cell, and this is a whole answer, not a blank one. PLAN-860.01.
function renderLag(data) {
    const lags = data.switchConfigLagGroup;
    if (!lags?.length) return '<p class="confirmed-empty">No LAG groups configured</p>';

    const active = lags.filter(l => l.members?.length > 0);
    const empty = lags.filter(l => !l.members?.length);
    const lagModeMap = {1: 'Static', 2: 'LACP Passive', 3: 'LACP Active'};
    const balanceMap = {1: 'Src/Dst MAC', 2: 'Src/Dst IP', 3: 'Src/Dst MAC+IP'};

    const lt = tableToolbar('LAG');
    let html = `<h3>Link Aggregation Groups (${active.length} active / ${lags.length} total)</h3>`;

    if (active.length) {
        html += lt.html + `<table id="${lt.id}"><tr><th>LAG</th><th>Name</th><th>Mode</th><th>Members</th><th>Balance</th><th>VLAN</th><th>Trunk</th><th>Static</th></tr>`;
        for (const l of active) {
            html += `<tr>
                <td class="status-up">ch${l.groupId}</td>
                <td><strong>${l.name}</strong></td>
                <td>${lagModeMap[l.lagMode] || l.lagMode}</td>
                <td>${(l.memberName || []).join(', ')}</td>
                <td>${balanceMap[l.balanceMode] || l.balanceMode}</td>
                <td>${l.vlanId}</td>
                <td>${l.trunkMode ? 'Yes' : 'No'}</td>
                <td>${l.staticMode ? 'Yes' : 'No'}</td>
            </tr>`;
        }
        html += '</table>';
    }

    if (empty.length) {
        html += '<details style="margin-top:15px;"><summary style="cursor:pointer;color:#888;">Empty LAG groups (' + empty.length + ')</summary>';
        html += '<table><tr><th>LAG</th><th>Name</th><th>Mode</th></tr>';
        for (const l of empty) {
            html += `<tr class="muted"><td>ch${l.groupId}</td><td>${l.name}</td><td>${lagModeMap[l.lagMode] || l.lagMode}</td></tr>`;
        }
        html += '</table></details>';
    }
    return html;
}
