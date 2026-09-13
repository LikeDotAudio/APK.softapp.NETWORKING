// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Neighbors tab - MAC addresses and LLDP

async function loadNeighbors() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying neighbors...</p>';
    const data = await apiCall(currentSwitchId, 'neighbors');
    if (data.error) { el.innerHTML = readFailure(data); return; }
    el.innerHTML = renderNeighbors(data);
}

async function flushArpTable() {
    const result = await apiSet(currentSwitchId, '/api/v1/arp_table_flush',
        { flush: true },
        {},
        'Flush ARP table to clear stale entries');
    if (result.error) { showStatus('Error: ' + result.error, true); return; }
    showStatus('ARP table flushed — refreshing neighbors...', false);
    delete cache[currentSwitchId + ':neighbors'];
    setTimeout(() => loadTab('neighbors'), 2000);
}

async function refreshNeighbors() {
    delete cache[currentSwitchId + ':neighbors'];
    loadTab('neighbors');
}

// AN EMPTY lldpRemoteDevice IS NOT A CONFIRMED "NONE" THE WAY AN EMPTY LAG
// LIST IS. LAG membership is configured on THIS switch; a neighbor row
// depends on a REMOTE device choosing to advertise LLDP, which this page has
// no way to confirm one way or the other from an isolated port. KINDA, not
// GOOD — nobody can say whether there is truly nothing next to this switch or
// whether the thing next to it just isn't talking. Goes through
// `unaskedPanel()`, the one place that div is written. PLAN-860.01.
function renderNeighbors(data) {
    const rows = data.lldpRemoteDevice?.rows;
    if (!rows?.length) return unaskedPanel('NO NEIGHBORS DISCOVERED.',
        `The switch answered the <code>neighbors</code> read and
        <code>lldpRemoteDevice</code> is empty. That is what a switch with
        nothing attached sends, and it is also what a switch with something
        attached that simply is not sending LLDP sends — this page cannot
        tell those two apart from one isolated port.`);

    let html = `<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">
        <h3 style="margin:0;">Neighbors / MAC Addresses (${rows.length} entries)</h3>
        <button class="btn btn-sm btn-secondary" onclick="refreshNeighbors()">Refresh</button>
        <button class="btn btn-sm btn-danger" onclick="flushArpTable()">Flush ARP Table</button>
    </div>`;

    const nt = tableToolbar('Neighbors');
    html += nt.html + `<div class="table-scroll"><table id="${nt.id}">`;
    html += '<tr><th>Port</th><th>Port Name</th><th>MAC Address</th><th>IP Address</th><th>Hostname</th><th>Source</th><th>Remote Port</th><th>System Description</th></tr>';

    const sorted = [...rows].sort((a, b) => a.portNum - b.portNum);
    for (const n of sorted) {
        const srcCls = n.source === 'lldp' ? 'status-up' : 'muted';
        html += `<tr>
            <td>${n.port}</td>
            <td>${n.portName || ''}</td>
            <td style="font-family:monospace">${n.hostMacAddress || ''}</td>
            <td>${n.hostIpAddress || ''}</td>
            <td>${n.hostName || ''}</td>
            <td class="${srcCls}">${n.source || ''}</td>
            <td>${n.remotePortId || ''}</td>
            <td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${(n.systemDescription||'').replace(/"/g,'&quot;')}">${n.systemDescription || ''}</td>
        </tr>`;
    }
    html += '</table></div>';
    return html;
}
