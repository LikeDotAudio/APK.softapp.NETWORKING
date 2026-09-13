// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// VLANs tab - VLAN definitions from profiles and port assignments

async function loadVlans() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying VLANs...</p>';
    const data = await apiCall(currentSwitchId, 'vlans');
    if (data.error) { el.innerHTML = readFailure(data); return; }
    el.innerHTML = renderVlans(data);
}

function renderVlans(data) {
    let html = '';

    // Networks / VLAN definitions from profile system
    const networks = data.networks;
    const netList = networks?.profileList || networks?.rows || [];
    if (netList.length) {
        const vt = tableToolbar('VLANs');
        html += `<h3>VLAN / Network Definitions (${netList.length})</h3>` + vt.html + `<div class="table-scroll"><table id="${vt.id}">`;
        const keys = Object.keys(netList[0]);
        html += '<tr>' + keys.map(k => `<th>${k}</th>`).join('') + '</tr>';
        for (const v of netList) {
            html += '<tr>' + keys.map(k => {
                const val = v[k];
                if (Array.isArray(val)) return `<td>${val.join(', ')}</td>`;
                return `<td>${val ?? ''}</td>`;
            }).join('') + '</tr>';
        }
        html += '</table></div>';
    } else {
        html += '<h3>VLANs</h3><pre style="color:#7fdbca;font-size:12px;">' + JSON.stringify(networks, null, 2) + '</pre>';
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

        const vst = tableToolbar('VLAN_Summary');
        html += `<h3 style="margin-top:20px;">VLAN / Profile Summary</h3>` + vst.html + `<div class="table-scroll"><table id="${vst.id}">`;
        html += '<tr><th>Profile</th><th>Port Count</th><th>Ports</th></tr>';
        for (const [profile, ports] of Object.entries(vlanPorts).sort()) {
            html += `<tr>
                <td><strong>${profile}</strong></td>
                <td>${ports.length}</td>
                <td>${ports.join(', ')}</td>
            </tr>`;
        }
        html += '</table></div>';

        // Full port list
        const ppt = tableToolbar('PortVLANs');
        html += `<h3 style="margin-top:20px;">Port VLAN Assignments</h3>` + ppt.html + `<div class="table-scroll"><table id="${ppt.id}">`;
        html += '<tr><th>Port</th><th>Port Name</th><th>Profile</th><th>Description</th></tr>';
        for (const p of portRows) {
            html += `<tr>
                <td>${p.portNum || ''}</td>
                <td>${p.portName || ''}</td>
                <td><strong>${p.profileName || 'None'}</strong></td>
                <td>${p.description || ''}</td>
            </tr>`;
        }
        html += '</table></div>';
    }

    return html;
}
