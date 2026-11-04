// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// QoS tab - profiles, networks, and port assignments

async function loadQos() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying QoS...</p>';
    const data = await apiCall(currentSwitchId, 'qos');
    if (data.error) { el.innerHTML = readFailure(data); return; }
    el.innerHTML = renderQos(data);
    mountTables(el);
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
        html += `<h3 style="margin-top:24px;">Applied Networks (${netList.length})</h3>` + apkTableSlot('Networks', {
            columns: [
                { key: 'id', label: 'ID' },
                { key: 'name', label: 'Name', render: (v) => node('strong', v) },
                { key: 'profileType', label: 'Type' },
                { key: 'color', label: 'Color', render: (v) => nodes(colorSwatch(v), node('span', ' ' + v, { className: 'muted', style: { fontSize: '11px' } })) },
                { key: 'vlanId', label: 'VLAN' },
                { key: 'ip', label: 'IP / Mask', cellClass: (v) => (v === 'N/A' ? 'muted' : '') },
                { key: 'untagged', label: 'Untagged Ports', cellClass: (v) => (v === '—' ? 'muted' : '') },
                { key: 'tagged', label: 'Tagged Ports', cellClass: (v) => (v === '—' ? 'muted' : '') },
            ],
            rows: netList.map(n => {
                const vlan = n.vlans?.[0] || {};
                const ip = vlan.routing?.ipAddr || '';
                return {
                    id: n.id || '', name: n.name || '', profileType: n.profileType || '', color: n.color || '#555',
                    vlanId: vlan.vlanId || '',
                    ip: ip && ip !== 'N/A' ? `${ip} / ${vlan.routing?.ipMask || ''}` : 'N/A',
                    untagged: dashOr(vlan.ports?.untagged), tagged: dashOr(vlan.ports?.tagged),
                };
            }),
        });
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

        html += `<h3 style="margin-top:24px;">Profile Assignment Summary</h3>` + apkTableSlot('QoS_Summary', {
            columns: [
                { key: 'profile', label: 'Profile', render: (v) => node('strong', v) },
                { key: 'count', label: 'Port Count', type: 'number' },
                { key: 'ports', label: 'Ports' },
            ],
            rows: Object.entries(profilePorts).sort().map(([profile, ports]) => ({ profile, count: ports.length, ports: ports.join(', ') })),
        });

        // Full port table
        html += `<h3 style="margin-top:24px;">Port QoS Assignments</h3>` + apkTableSlot('PortQoS', {
            columns: [
                { key: 'portNum', label: 'Port' },
                { key: 'portStr', label: 'Port ID' },
                { key: 'profileName', label: 'Profile', render: (v) => node('strong', v) },
                { key: 'profileTemplate', label: 'Template' },
                { key: 'speed', label: 'Speed' },
                { key: 'stpMode', label: 'STP' },
                { key: 'flowControl', label: 'Flow Ctrl' },
                { key: 'frameSize', label: 'Frame Size' },
            ],
            rows: portRows.map(p => ({
                portNum: p.portNum || '', portStr: p.portStr || '', profileName: p.profileName || 'None',
                profileTemplate: p.profileTemplate || '', speed: p.physicalStatus || p.speed || '',
                stpMode: p.stpMode || '', flowControl: p.flowControl || '', frameSize: p.frameSize || '',
            })),
        });
    }

    return html;
}
