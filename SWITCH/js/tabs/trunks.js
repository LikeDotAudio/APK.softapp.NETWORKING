// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Trunks tab - ports carrying multiple tagged VLANs

async function loadTrunks() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying trunk data...</p>';
    const [vlanData, lagData] = await Promise.all([
        apiCall(currentSwitchId, 'vlans'),
        apiCall(currentSwitchId, 'lag')
    ]);
    if (vlanData.error) { el.innerHTML = readFailure(vlanData); return; }
    el.innerHTML = renderTrunks(vlanData, lagData);
    mountTables(el);
}

function renderTrunks(vlanData, lagData) {
    const networks = vlanData?.networks?.profileList || [];
    const lagGroups = lagData?.switchConfigLagGroup || [];

    // Build LAG name lookup (portNum -> name)
    const lagNameMap = {};
    for (const g of lagGroups) {
        if (g.portNum) lagNameMap[g.portNum] = g.name || `LAG ${g.groupId}`;
    }

    // Build trunk map: port -> list of {vlanId, networkName, tagged/untagged}
    const trunkPorts = {};
    for (const net of networks) {
        for (const v of (net.vlans || [])) {
            const vlanId = v.vlanId;
            const netName = net.name || '';
            const color = net.color || '#555';
            for (const tp of (v.ports?.tagged || [])) {
                if (!trunkPorts[tp]) trunkPorts[tp] = { tagged: [], untagged: [] };
                trunkPorts[tp].tagged.push({ vlanId, netName, color });
            }
            for (const up of (v.ports?.untagged || [])) {
                if (!trunkPorts[up]) trunkPorts[up] = { tagged: [], untagged: [] };
                trunkPorts[up].untagged.push({ vlanId, netName, color });
            }
        }
    }

    // Filter to ports that have tagged VLANs (actual trunks)
    const trunks = Object.entries(trunkPorts)
        .filter(([_, data]) => data.tagged.length > 0)
        .sort((a, b) => Number(a[0]) - Number(b[0]));

    let html = '';

    // BOTH READS SUCCEEDED (vlans AND lag), AND TOGETHER THEY SAY ZERO TAGGED
    // PORTS. Same shape as lag.js's empty LAG list: a configuration question
    // was asked and answered, and the answer is none. GOOD, not `.muted` —
    // that grey stays for the em-dash placeholder inside a table cell.
    // PLAN-860.01.
    if (!trunks.length) {
        html += '<p class="confirmed-empty">No trunk ports found (no ports with tagged VLANs)</p>';
        return html;
    }

    // Summary table
    html += `<h3>Trunk Ports (${trunks.length})</h3>` + apkTableSlot('Trunks', {
        columns: [
            { key: 'port', label: 'Port' },
            { key: 'name', label: 'Name', render: (v) => node('strong', v) },
            { key: 'tagged', label: 'Tagged VLANs' },
            { key: 'untagged', label: 'Untagged VLAN', cellClass: (v) => (v === '—' ? 'muted' : '') },
            { key: 'total', label: 'Total VLANs', type: 'number' },
        ],
        rows: trunks.map(([portId, data]) => ({
            port: portId,
            name: lagNameMap[Number(portId)] || `Port ${portId}`,
            tagged: data.tagged.map(v => v.vlanId).join(', '),
            untagged: dashOr(data.untagged.map(v => v.vlanId)),
            total: data.tagged.length + data.untagged.length,
        })),
    });

    // Detailed cards per trunk port
    html += `<h3 style="margin-top:24px;">Trunk Details</h3>`;
    html += '<div class="switch-grid">';
    for (const [portId, data] of trunks) {
        const portName = lagNameMap[Number(portId)] || `Port ${portId}`;
        html += `<div class="switch-card">
            <h3>${portName} <span style="color:#888;font-size:12px;font-weight:normal;">(Port ${portId})</span></h3>`;

        if (data.untagged.length) {
            html += `<div style="margin-top:6px;font-size:11px;color:#aaa;">Native / Untagged:</div>`;
            html += `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;">`;
            for (const v of data.untagged) {
                html += `<span style="padding:2px 8px;background:${v.color}33;border:1px solid ${v.color};border-radius:3px;font-size:11px;color:#eee;">VLAN ${v.vlanId} - ${v.netName}</span>`;
            }
            html += '</div>';
        }

        html += `<div style="margin-top:8px;font-size:11px;color:#aaa;">Tagged (${data.tagged.length}):</div>`;
        html += `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;">`;
        for (const v of data.tagged) {
            html += `<span style="padding:2px 8px;background:${v.color}33;border:1px solid ${v.color};border-radius:3px;font-size:11px;color:#eee;">VLAN ${v.vlanId} - ${v.netName}</span>`;
        }
        html += '</div></div>';
    }
    html += '</div>';

    // Full VLAN-to-port membership table
    const membership = [];
    for (const net of networks) {
        for (const v of (net.vlans || [])) {
            const untagged = v.ports?.untagged || [];
            const tagged = v.ports?.tagged || [];
            if (!untagged.length && !tagged.length) continue;
            membership.push({ vlanId: v.vlanId || '', name: net.name || '', color: net.color || '#555', untagged: dashOr(untagged), tagged: dashOr(tagged) });
        }
    }
    html += `<h3 style="margin-top:24px;">VLAN Membership</h3>` + apkTableSlot('VLAN_Membership', {
        columns: [
            { key: 'vlanId', label: 'VLAN ID' },
            { key: 'name', label: 'Network Name', render: (v) => node('strong', v) },
            { key: 'color', label: 'Color', render: colorSwatch },
            { key: 'untagged', label: 'Untagged Ports', cellClass: (v) => (v === '—' ? 'muted' : '') },
            { key: 'tagged', label: 'Tagged Ports', cellClass: (v) => (v === '—' ? 'muted' : '') },
        ],
        rows: membership,
    });

    return html;
}
