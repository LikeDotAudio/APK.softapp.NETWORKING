// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// VLANs tab - VLAN definitions from profiles and port assignments

async function loadVlans() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying VLANs...</p>';
    const data = await apiCall(currentSwitchId, 'vlans');
    if (data.error) { el.innerHTML = readFailure(data); return; }
    el.innerHTML = renderVlans(data);
    mountTables(el);
}

function renderVlans(data) {
    let html = '';

    // Networks / VLAN definitions from profile system
    const networks = data.networks;
    const netList = networks?.profileList || networks?.rows || [];
    if (netList.length) {
        // The columns are whatever keys the switch sent for its first network.
        const keys = Object.keys(netList[0]);
        html += `<h3>VLAN / Network Definitions (${netList.length})</h3>` + apkTableSlot('VLANs', {
            columns: keys.map(k => ({ key: k, label: k })),
            rows: netList.map(v => Object.fromEntries(keys.map(k => [k, Array.isArray(v[k]) ? v[k].join(', ')
                : (v[k] !== null && typeof v[k] === 'object' ? JSON.stringify(v[k]) : (v[k] ?? ''))]))),
        });
    } else {
        html += '<h3>VLANs</h3><pre style="color:#7fdbca;font-size:12px;">' + JSON.stringify(networks, null, 2).replace(/[&<>]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'}[c])) + '</pre>';
    }

    // Port VLAN assignments from port-status
    const ps = data.port_status;
    const portRows = ps?.switchPortStatus?.rows || [];
    if (portRows.length) {
        // Build VLAN summary
        const vlanPorts = {};
        for (const p of portRows) {
            const profile = p.profileName || 'None';
            if (!vlanPorts[profile]) vlanPorts[profile] = [];
            vlanPorts[profile].push(p.portName || `Port ${p.portNum}`);
        }

        html += `<h3 style="margin-top:20px;">VLAN / Profile Summary</h3>` + apkTableSlot('VLAN_Summary', {
            columns: [
                { key: 'profile', label: 'Profile', render: (v) => node('strong', v) },
                { key: 'count', label: 'Port Count', type: 'number' },
                { key: 'ports', label: 'Ports' },
            ],
            rows: Object.entries(vlanPorts).sort().map(([profile, ports]) => ({ profile, count: ports.length, ports: ports.join(', ') })),
        });

        // Full port list
        html += `<h3 style="margin-top:20px;">Port VLAN Assignments</h3>` + apkTableSlot('PortVLANs', {
            columns: [
                { key: 'portNum', label: 'Port' },
                { key: 'portName', label: 'Port Name' },
                { key: 'profileName', label: 'Profile', render: (v) => node('strong', v) },
                { key: 'description', label: 'Description' },
            ],
            rows: portRows.map(p => ({ portNum: p.portNum || '', portName: p.portName || '', profileName: p.profileName || 'None', description: p.description || '' })),
        });
    }

    return html;
}
