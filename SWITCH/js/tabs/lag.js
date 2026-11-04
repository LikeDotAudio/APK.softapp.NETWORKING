// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// LAG tab - Link Aggregation Groups

async function loadLag() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying LAG...</p>';
    const data = await apiCall(currentSwitchId, 'lag');
    if (data.error) { el.innerHTML = readFailure(data); return; }
    el.innerHTML = renderLag(data);
    mountTables(el);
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

    let html = `<h3>Link Aggregation Groups (${active.length} active / ${lags.length} total)</h3>`;

    if (active.length) {
        html += apkTableSlot('LAG', {
            columns: [
                { key: 'lag', label: 'LAG', cellClass: () => 'status-up' },
                { key: 'name', label: 'Name', render: (v) => node('strong', v) },
                { key: 'mode', label: 'Mode' },
                { key: 'members', label: 'Members' },
                { key: 'balance', label: 'Balance' },
                { key: 'vlan', label: 'VLAN' },
                { key: 'trunk', label: 'Trunk' },
                { key: 'static', label: 'Static' },
            ],
            rows: active.map(l => ({
                lag: 'ch' + l.groupId,
                name: l.name,
                mode: lagModeMap[l.lagMode] || l.lagMode,
                members: (l.memberName || []).join(', '),
                balance: balanceMap[l.balanceMode] || l.balanceMode,
                vlan: l.vlanId,
                trunk: l.trunkMode ? 'Yes' : 'No',
                static: l.staticMode ? 'Yes' : 'No',
            })),
        });
    }

    if (empty.length) {
        html += '<details style="margin-top:15px;"><summary style="cursor:pointer;color:#888;">Empty LAG groups (' + empty.length + ')</summary>';
        html += apkTableSlot('LAG_Empty', {
            toolbar: false,
            rowClass: () => 'muted',
            columns: [{ key: 'lag', label: 'LAG' }, { key: 'name', label: 'Name' }, { key: 'mode', label: 'Mode' }],
            rows: empty.map(l => ({ lag: 'ch' + l.groupId, name: l.name, mode: lagModeMap[l.lagMode] || l.lagMode })),
        });
        html += '</details>';
    }
    return html;
}
