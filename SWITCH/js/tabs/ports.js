// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Ports tab - port configuration table

let availableProfiles = [];

async function loadPorts() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying ports...</p>';
    const [portData, statusData, vlanData] = await Promise.all([
        apiCall(currentSwitchId, 'ports'),
        apiCall(currentSwitchId, 'port-status'),
        apiCall(currentSwitchId, 'vlans')
    ]);
    if (portData.error) { el.innerHTML = readFailure(portData); return; }

    // Build available profiles list from VLAN/network data
    availableProfiles = [];
    const netList = vlanData?.networks?.profileList || [];
    for (const n of netList) {
        const vlanId = n.vlans?.[0]?.vlanId || '';
        availableProfiles.push({ id: n.id, name: n.name, vlanId });
    }

    const descMap = {}, profileMap = {}, speedMap = {};
    if (statusData.switchPortStatus?.rows) {
        for (const r of statusData.switchPortStatus.rows) {
            descMap[r.portNum] = r.description || '';
            profileMap[r.portNum] = r.profileName || '';
            speedMap[r.portNum] = r.physicalStatus || r.speed || '';
        }
    }
    el.innerHTML = renderPortsTable(portData, descMap, profileMap, speedMap);
}

// THIS ONE STAYS RED, and that is a ruling rather than an oversight.
//
// PLAN-740.01 took the same literal off the PoE tab because a switch with no
// PoE-capable ports is a switch working as configured. A switch with no PORTS
// is not a thing: the read succeeded and came back without the one table every
// managed switch has, so something is wrong with the switch or with what
// answered for it. Red is the honest colour. It names the table so the next
// reader knows which read was empty rather than which tab was open.
function renderPortsTable(data, descMap, profileMap, speedMap) {
    const units = data.switchPortConfig?.unit;
    if (!units) return '<p class="error">The ports read answered with no '
        + '<code>switchPortConfig.unit</code>. Every managed switch has ports; '
        + 'this one reported none.</p>';

    const pt = tableToolbar('Ports');
    let html = '<h3>Port Configuration</h3>' + pt.html + `<div class="table-scroll"><table id="${pt.id}">`;
    html += '<tr><th>Port</th><th>Name</th><th>Description</th><th>Profile / VLAN</th><th>Admin</th><th>Link</th><th>Speed</th><th>VLAN IDs</th><th>Mode</th><th>PoE</th></tr>';

    for (const unit of units) {
        for (const slot of (unit.slot || [])) {
            for (const p of (slot.port || [])) {
                const linkCls = p.linkState === 0 ? 'status-up' : 'status-down';
                const linkText = p.linkState === 0 ? 'Up' : 'Down';
                const adminText = p.adminState === 1 ? 'Enabled' : 'Disabled';
                const poeText = p.poeIsValid === 3 ? 'Yes' : 'No';
                const modeMap = {0: 'Access', 1: 'Trunk', 2: 'General', 3: 'Hybrid'};
                const desc = descMap[p.portNum] || '';
                const profile = profileMap[p.portNum] || '';
                const speed = speedMap[p.portNum] || p.linkSpeed || '';
                const descCls = desc ? '' : 'muted';
                const descEsc = (desc || '').replace(/"/g, '&quot;');
                const profEsc = (profile || '').replace(/'/g, "\\'");

                html += `<tr>
                    <td>${p.id}</td>
                    <td>${p.portName || ''}</td>
                    <td class="${descCls}">
                        <span>${desc || '-'}</span>
                        <button class="edit-btn" onclick="editPortDesc(${p.portNum}, '${descEsc}')">Edit</button>
                    </td>
                    <td>
                        <span>${profile || '-'}</span>
                        <button class="edit-btn" onclick="editPortProfile(${p.portNum}, '${profEsc}')">Edit</button>
                    </td>
                    <td>${adminText}</td>
                    <td class="${linkCls}">${linkText}</td>
                    <td>${speed}</td>
                    <td>${(p.vlan || []).join(', ')}</td>
                    <td>${modeMap[p.switchportMode] || p.switchportMode}</td>
                    <td>${poeText}</td>
                </tr>`;
            }
        }
    }
    html += '</table></div>';
    return html;
}
