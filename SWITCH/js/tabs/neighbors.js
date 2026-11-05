// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Neighbors tab - MAC addresses and LLDP

async function loadNeighbors() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying neighbors...</p>';
    const data = await apiCall(currentSwitchId, 'neighbors');
    if (data.error) { el.innerHTML = readFailure(data); return; }
    el.innerHTML = renderNeighbors(data);
    mountTables(el);
}

async function flushArpTable() {
    const result = await apiSet(currentSwitchId, '/api/v1/arp_table_flush',
        { flush: true },
        {},
        'Flush ARP table to clear stale entries');
    if (result.error) { showPushProblem(result, 'Flush ARP table', flushArpTable); return; }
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

    html += apkTableSlot('Neighbors', {
        searchPlaceholder: 'Filter neighbors (MAC, IP, hostname…)',
        columns: [
            { key: 'port', label: 'Port' },
            { key: 'portName', label: 'Port Name' },
            { key: 'hostMacAddress', label: 'MAC Address', mono: true },
            { key: 'hostIpAddress', label: 'IP Address' },
            { key: 'hostName', label: 'Hostname' },
            { key: 'source', label: 'Source', cellClass: (v) => (v === 'lldp' ? 'status-up' : 'muted') },
            { key: 'remotePortId', label: 'Remote Port' },
            { key: 'systemDescription', label: 'System Description',
              render: (v) => node('span', v, { title: v, style: { display: 'inline-block', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }) },
        ],
        rows: [...rows].sort((a, b) => a.portNum - b.portNum).map(n => ({
            port: n.port, portNum: n.portNum, portName: n.portName || '', hostMacAddress: n.hostMacAddress || '',
            hostIpAddress: n.hostIpAddress || '', hostName: n.hostName || '', source: n.source || '',
            remotePortId: n.remotePortId || '', systemDescription: n.systemDescription || '',
        })),
    });
    return html;
}
