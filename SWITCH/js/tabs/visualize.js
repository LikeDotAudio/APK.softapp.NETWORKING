// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Visualize tab - port map with VLAN colors

function copyPortInfo(el) {
    const text = decodeURIComponent(escape(atob(el.dataset.clip)));
    navigator.clipboard.writeText(text).then(() => {
        el.style.outline = '2px solid #e8872a';
        setTimeout(() => { el.style.outline = ''; }, 600);
    });
}

// Eighteen colours, one per VLAN in use, ASSIGNED FROM THE SORTED SET AND NOT ON
// FIRST SIGHT. This used to be a module-level counter that advanced as ports
// were walked and was never reset between switches, so the same VLAN came out a
// different colour in a second window, after a reload, or simply because
// another switch had been looked at first — and the legend below, which walks
// the VLANs sorted, disagreed with the boxes above it for exactly that reason.
//
// THE OTHER COPY OF THIS PICTURE DECIDED IT FIRST. `PortMap.jsx` (`window.PortMap`,
// drawn as `_GuiPortMap`) is the widget this page's renderer is to be replaced
// by once PLAN-516.01 clears, and it assigns from the sorted set. Until that
// deletion happens this page is kept, so it agrees rather than being left to be
// rediscovered from a screenshot — PLAN-819.02 step 3. The palette is the same
// eighteen, in the same order, so one switch draws one legend either way.
const colorPalette = [
    '#e94560','#7fdbca','#f0a500','#6c5ce7','#00b894','#fd79a8',
    '#0984e3','#e17055','#00cec9','#d63031','#a29bfe','#55efc4',
    '#fab1a0','#74b9ff','#ffeaa7','#dfe6e9','#b2bec3','#636e72'
];

// `ordered` is this switch's VLANs, numerically sorted; a VLAN that is not in
// it, and VLAN 0, are the board colour rather than a palette entry.
function vlanColorIn(ordered, vlanId) {
    if (!vlanId || vlanId === '0') return '#333';
    const at = ordered.indexOf(String(vlanId));
    return at < 0 ? '#333' : colorPalette[at % colorPalette.length];
}

async function loadVisualize() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Loading port visualization...</p>';
    const [portData, poeData, neighborData, statusData] = await Promise.all([
        apiCall(currentSwitchId, 'ports'),
        apiCall(currentSwitchId, 'poe'),
        apiCall(currentSwitchId, 'neighbors'),
        apiCall(currentSwitchId, 'port-status')
    ]);
    if (portData.error) { el.innerHTML = readFailure(portData); return; }
    el.innerHTML = renderPortVisual(portData, poeData, neighborData, statusData);
}

function buildPoeMap(poeData) {
    const map = {};
    if (!poeData || poeData.error) return map;
    // poePortConfig is a flat array of port objects
    const ports = poeData?.poePortConfig || [];
    if (!Array.isArray(ports)) return map;
    for (const p of ports) {
        // status 2 = Delivering power, currentPower is in tenths of watts
        if (p.status === 2) {
            const portId = String(p.portNum || p.port);
            map[portId] = { power: ((p.currentPower || 0) / 100).toFixed(1), classification: p.classification || 0 };
        }
    }
    return map;
}

function buildNeighborMap(neighborData) {
    const map = {};
    if (!neighborData || neighborData.error) return map;
    const rows = neighborData?.lldpRemoteDevice?.rows || [];
    for (const n of rows) {
        const portId = n.port || n.portNum;
        if (!portId) continue;
        if (!map[portId]) map[portId] = [];
        map[portId].push({
            mac: n.hostMacAddress || '',
            ip: n.hostIpAddress || '',
            hostname: n.hostName || '',
            source: n.source || '',
            remotePort: n.remotePortId || '',
            sysDesc: n.systemDescription || ''
        });
    }
    return map;
}

function renderPortVisual(portData, poeData, neighborData, statusData) {
    const units = portData?.switchPortConfig?.unit;
    if (!units) return '';

    let ports = [];
    for (const unit of units) {
        for (const slot of (unit.slot || [])) {
            for (const p of (slot.port || [])) ports.push(p);
        }
    }
    if (!ports.length) return '';

    const poeMap = buildPoeMap(poeData);
    const neighborMap = buildNeighborMap(neighborData);

    // Build description map from port-status
    const descMap = {};
    const psRows = statusData?.switchPortStatus?.rows || [];
    for (const r of psRows) {
        if (r.description) descMap[String(r.portNum)] = r.description;
    }

    const usedVlans = new Set();
    ports.forEach(p => (p.vlan || []).forEach(v => usedVlans.add(String(v))));
    // Built once per render, so the boxes and the legend below read the same
    // list rather than two orderings of it.
    const orderedVlans = [...usedVlans].sort((a, b) => Number(a) - Number(b));

    // Build port box HTML for a single port
    function portBox(p) {
        const up = p.linkState === 0;
        const cls = up ? 'link-up' : 'link-down';
        const pid = String(p.id);
        const poe = poeMap[pid];
        const poeCls = poe ? ' poe-active' : '';
        const vlan = (p.vlan || [])[0] || '0';
        const bg = vlanColorIn(orderedVlans, String(vlan));
        const desc = descMap[pid] || '';
        let title = '';
        if (desc) title += `${desc}\n════════════════\n`;
        title += `Port ${p.id} (${p.portName || ''})\nVLAN: ${(p.vlan||[]).join(',')}\nLink: ${up?'Up':'Down'}\nAdmin: ${p.adminState===1?'Enabled':'Disabled'}`;
        if (poe) title += `\nPoE: Delivering ${poe.power}W`;
        const neighbors = neighborMap[pid] || [];
        if (neighbors.length) {
            title += `\n─── Connected ───`;
            for (const nb of neighbors) {
                if (nb.hostname) title += `\nHost: ${nb.hostname}`;
                if (nb.mac) title += `\nMAC: ${nb.mac}`;
                if (nb.ip) title += `\nIP: ${nb.ip}`;
                if (nb.remotePort) title += `\nRemote: ${nb.remotePort}`;
                if (nb.sysDesc) title += `\nDesc: ${nb.sysDesc}`;
                if (nb.source) title += `\nSource: ${nb.source}`;
            }
        }
        const safeTitle = title.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
        const clipData = btoa(unescape(encodeURIComponent(title)));
        const poeDot = poe ? '<span class="poe-dot"></span>' : '';
        const bgFill = up ? bg : '#1a1a2e';
        const borderClr = up ? bg : '#2a2a3e';
        const numClr = up ? '#fff' : '#444';
        const vlanClr = up ? 'rgba(255,255,255,0.9)' : '#333';
        return `<div class="port-box ${cls}${poeCls}" style="background:${bgFill};border-color:${borderClr};cursor:pointer;" title="${safeTitle}" data-clip="${clipData}" onclick="copyPortInfo(this)">
            ${poeDot}<span class="port-num" style="color:${numClr}">${p.id}</span>
            <span class="port-vlan" style="color:${vlanClr}">V${vlan}</span>
        </div>`;
    }

    // Split into odd (top row) and even (bottom row)
    const oddPorts = ports.filter(p => p.id % 2 === 1);
    const evenPorts = ports.filter(p => p.id % 2 === 0);
    const spacer = '<div style="width:42px;flex-shrink:0;"></div>';

    function rowHtml(rowPorts, gapAfter) {
        let r = '';
        for (const p of rowPorts) {
            r += portBox(p);
            if (p.id === gapAfter) r += spacer;
        }
        return r;
    }

    let html = '<h3>Port Map</h3>';
    html += '<div style="display:flex;flex-direction:column;gap:2px;overflow-x:auto;">';
    html += '<div class="port-visual" style="flex-wrap:nowrap;">';
    html += rowHtml(oddPorts, 47);
    html += '</div>';
    html += '<div class="port-visual" style="flex-wrap:nowrap;">';
    html += rowHtml(evenPorts, 48);
    html += '</div>';
    html += '</div>';

    // Legend
    let hasPoE = Object.keys(poeMap).length > 0;
    html += '<div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:8px;font-size:11px;">';
    if (hasPoE) {
        html += `<span style="display:flex;align-items:center;gap:4px;"><span style="width:12px;height:12px;border-radius:50%;background:#f0a500;display:inline-block;animation:poePulse 2s ease-in-out infinite;"></span>PoE Active</span>`;
    }
    for (const v of orderedVlans) {
        const c = vlanColorIn(orderedVlans, v);
        html += `<span style="display:flex;align-items:center;gap:4px;"><span style="width:12px;height:12px;border-radius:2px;background:${c};display:inline-block;"></span>VLAN ${v}</span>`;
    }
    html += '</div>';
    return html;
}
