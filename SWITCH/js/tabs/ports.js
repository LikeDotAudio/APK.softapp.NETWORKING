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
    mountTables(el);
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

    const modeMap = {0: 'Access', 1: 'Trunk', 2: 'General', 3: 'Hybrid'};
    const rows = [];
    for (const unit of units) {
        for (const slot of (unit.slot || [])) {
            for (const p of (slot.port || [])) {
                rows.push({
                    id: p.id,
                    portNum: p.portNum,
                    name: p.portName || '',
                    desc: descMap[p.portNum] || '',
                    profile: profileMap[p.portNum] || '',
                    admin: p.adminState === 1 ? 'Enabled' : 'Disabled',
                    link: p.linkState === 0 ? 'Up' : 'Down',
                    speed: speedMap[p.portNum] || p.linkSpeed || '',
                    vlans: (p.vlan || []).join(', '),
                    mode: modeMap[p.switchportMode] ?? p.switchportMode,
                    poe: p.poeIsValid === 3 ? 'Yes' : 'No',
                });
            }
        }
    }
    // The Edit buttons are Nodes with closures: the description goes to
    // editPortDesc() as a value, never spliced into an onclick string.
    const edit = (v, fn) => nodes(node('span', v || '-'), node('button', 'Edit', { className: 'edit-btn', onclick: fn }));
    return '<h3>Port Configuration</h3>' + apkTableSlot('Ports', {
        searchPlaceholder: 'Filter ports',
        columns: [
            { key: 'id', label: 'Port' },
            { key: 'name', label: 'Name' },
            { key: 'desc', label: 'Description', cellClass: (v) => (v ? '' : 'muted'), render: (v, r) => edit(v, () => editPortDesc(r.portNum, r.desc)) },
            { key: 'profile', label: 'Profile / VLAN', render: (v, r) => edit(v, () => editPortProfile(r.portNum, r.profile)) },
            { key: 'admin', label: 'Admin' },
            { key: 'link', label: 'Link', cellClass: (v) => (v === 'Up' ? 'status-up' : 'status-down') },
            { key: 'speed', label: 'Speed' },
            { key: 'vlans', label: 'VLAN IDs' },
            { key: 'mode', label: 'Mode' },
            { key: 'poe', label: 'PoE' },
        ],
        rows,
    });
}
