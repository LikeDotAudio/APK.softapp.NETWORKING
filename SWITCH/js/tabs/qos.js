// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// QoS tab - profiles, networks, and port assignments

async function loadQos() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying QoS...</p>';
    const data = await apiCall(currentSwitchId, 'qos');
    if (data.error) { el.innerHTML = readFailure(data); return; }
    el.innerHTML = renderQos(data);
}

function dscpName(code) {
    const map = {0:'BE/CS0',8:'CS1',10:'AF11',12:'AF12',14:'AF13',16:'CS2',18:'AF21',20:'AF22',22:'AF23',
        24:'CS3',26:'AF31',28:'AF32',30:'AF33',32:'CS4',34:'AF41',36:'AF42',38:'AF43',40:'CS5',
        46:'EF',48:'CS6',56:'CS7'};
    return map[code] || `DSCP ${code}`;
}

function schedulerName(type) {
    return type === 2 ? 'Strict Priority' : type === 1 ? 'Weighted' : `Type ${type}`;
}

function renderQos(data) {
    let html = '';

    // --- Profile Templates (cards) ---
    const templates = data.profile_templates;
    const tplList = templates?.profile || templates?.profileTemplates || [];
    if (tplList.length) {
        html += `<h3>Available Profile Templates (${tplList.length})</h3>`;
        html += '<div class="switch-grid" style="margin-top:10px;">';
        for (const p of tplList) {
            const color = p.color?.value || '#555';
            const active = p.activation ? '<span class="status-up">Active</span>' : '<span class="status-down">Inactive</span>';
            const features = [];
            if (p.PTP) features.push('PTP');
            if (p.AVB) features.push('AVB');
            if (p.MTU) features.push('Jumbo MTU');
            if (p.multicast?.igmp) features.push('IGMP');
            if (p.LLDP === false) features.push('No LLDP');
            if (p.STP === false) features.push('No STP');

            const qosRules = p.qos || [];
            const dscpRules = qosRules.filter(q => q.type === 1);
            const schedRules = qosRules.filter(q => q.type === 2);

            html += `<div class="switch-card" style="border-left:4px solid ${color};">
                <h3 style="color:${color};display:flex;align-items:center;gap:8px;">
                    <span style="width:14px;height:14px;border-radius:3px;background:${color};display:inline-block;flex-shrink:0;"></span>
                    ${p.name}
                </h3>
                <div class="info">${active}${p.custom ? ' &middot; <span style="color:#f0a500;">Custom</span>' : ''}</div>
                <div class="info" style="margin-top:4px;color:#888;font-size:11px;">${p.description || ''}</div>`;

            if (features.length) {
                html += `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px;">`;
                for (const f of features) {
                    html += `<span style="padding:2px 6px;background:#1a1a2e;border-radius:3px;font-size:10px;color:#7fdbca;">${f}</span>`;
                }
                html += '</div>';
            }

            if (dscpRules.length) {
                html += `<div style="margin-top:8px;font-size:11px;color:#aaa;">DSCP Mappings:</div>`;
                html += `<div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:3px;">`;
                for (const q of dscpRules) {
                    html += `<span style="padding:2px 5px;background:#0f3460;border-radius:2px;font-size:10px;color:#eee;" title="DSCP ${q.codePoint} → Queue ${q.priority}">${dscpName(q.codePoint)} → Q${q.priority}</span>`;
                }
                html += '</div>';
            }

            if (schedRules.length) {
                html += `<div style="margin-top:6px;font-size:11px;color:#aaa;">Queue Scheduling:</div>`;
                html += `<div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:3px;">`;
                for (const q of schedRules) {
                    html += `<span style="padding:2px 5px;background:#0f3460;border-radius:2px;font-size:10px;color:#eee;">Q${q.priority}: ${schedulerName(q.schedulerType)}</span>`;
                }
                html += '</div>';
            }

            html += '</div>';
        }
        html += '</div>';
    }

    // --- Applied Networks (table) ---
    const networks = data.networks;
    const netList = networks?.profileList || networks?.rows || [];
    if (netList.length) {
        const nt2 = tableToolbar('Networks');
        html += `<h3 style="margin-top:24px;">Applied Networks (${netList.length})</h3>` + nt2.html + `<div class="table-scroll"><table id="${nt2.id}">`;
        html += '<tr><th>ID</th><th>Name</th><th>Type</th><th>Color</th><th>VLAN</th><th>IP / Mask</th><th>Untagged Ports</th><th>Tagged Ports</th></tr>';
        for (const n of netList) {
            const color = n.color || '#555';
            const vlan = n.vlans?.[0] || {};
            const untagged = vlan.ports?.untagged || [];
            const tagged = vlan.ports?.tagged || [];
            const ip = vlan.routing?.ipAddr || '';
            const mask = vlan.routing?.ipMask || '';
            const ipStr = ip && ip !== 'N/A' ? `${ip} / ${mask}` : '<span class="muted">N/A</span>';
            html += `<tr>
                <td>${n.id || ''}</td>
                <td><strong>${n.name || ''}</strong></td>
                <td>${n.profileType || ''}</td>
                <td><span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${color};vertical-align:middle;"></span> <span class="muted" style="font-size:11px;">${color}</span></td>
                <td>${vlan.vlanId || ''}</td>
                <td>${ipStr}</td>
                <td style="font-size:11px;max-width:200px;">${untagged.length ? untagged.join(', ') : '<span class="muted">—</span>'}</td>
                <td style="font-size:11px;max-width:200px;">${tagged.length ? tagged.join(', ') : '<span class="muted">—</span>'}</td>
            </tr>`;
        }
        html += '</table></div>';
    }

    // --- Port Profile Summary ---
    const ps = data.port_status;
    const portRows = ps?.switchPortStatus?.rows || [];
    if (portRows.length) {
        // Summary by profile
        const profilePorts = {};
        for (const p of portRows) {
            const prof = p.profileName || 'None';
            if (!profilePorts[prof]) profilePorts[prof] = [];
            profilePorts[prof].push(p.portNum || p.port);
        }

        const st = tableToolbar('QoS_Summary');
        html += `<h3 style="margin-top:24px;">Profile Assignment Summary</h3>` + st.html + `<div class="table-scroll"><table id="${st.id}">`;
        html += '<tr><th>Profile</th><th>Port Count</th><th>Ports</th></tr>';
        for (const [prof, ports] of Object.entries(profilePorts).sort()) {
            html += `<tr>
                <td><strong>${prof}</strong></td>
                <td>${ports.length}</td>
                <td style="font-size:11px;">${ports.join(', ')}</td>
            </tr>`;
        }
        html += '</table></div>';

        // Full port table
        const ppt = tableToolbar('PortQoS');
        html += `<h3 style="margin-top:24px;">Port QoS Assignments</h3>` + ppt.html + `<div class="table-scroll"><table id="${ppt.id}">`;
        html += '<tr><th>Port</th><th>Port ID</th><th>Profile</th><th>Template</th><th>Speed</th><th>STP</th><th>Flow Ctrl</th><th>Frame Size</th></tr>';
        for (const p of portRows) {
            html += `<tr>
                <td>${p.portNum || ''}</td>
                <td>${p.portStr || ''}</td>
                <td><strong>${p.profileName || 'None'}</strong></td>
                <td>${p.profileTemplate || ''}</td>
                <td>${p.physicalStatus || p.speed || ''}</td>
                <td>${p.stpMode || ''}</td>
                <td>${p.flowControl || ''}</td>
                <td>${p.frameSize || ''}</td>
            </tr>`;
        }
        html += '</table></div>';
    }

    return html;
}
