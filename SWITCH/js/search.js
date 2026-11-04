// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Global search across all switches — IPs, MACs, VLANs, ports, hostnames

async function runSearch() {
    const query = (document.getElementById('globalSearch').value || '').trim().toLowerCase();
    if (!query) return;

    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Searching all switches...</p>';

    // Deactivate nav
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    // THE OTHER WALK OVER getAllSwitchIds(), and it has the same seam pointed a
    // different way. It does not render a false panel — it fires five apiCall()s
    // per row, and for a candidate every one of those is a POST at
    // /api/netgear/switches/<id>/… for an id the inventory does not carry, while
    // for a TRENDnet it is a login at a switch with no REST API to log into. The
    // results came back empty either way, so the defect was silent: five wasted
    // round trips and a connect timeout apiece, with nothing on screen to say
    // why the row was not in the results. It is said now. PLAN-507.01.
    const rows = getAllSwitchIds();
    const switches = rows.filter(sw => !sw.candidate && (isNative(sw) || sw.assumed));
    const skipped = rows.length - switches.length;
    const results = [];

    for (const sw of switches) {
        // Fetch all relevant data
        const [portData, statusData, neighborData, poeData, vlanData] = await Promise.all([
            apiCall(sw.id, 'ports'),
            apiCall(sw.id, 'port-status'),
            apiCall(sw.id, 'neighbors'),
            apiCall(sw.id, 'poe'),
            apiCall(sw.id, 'vlans')
        ]);

        // Search neighbors (MAC, IP, hostname, system description)
        const nbRows = neighborData?.lldpRemoteDevice?.rows || [];
        for (const n of nbRows) {
            const fields = [n.hostMacAddress, n.hostIpAddress, n.hostName, n.systemDescription, n.port, n.portName].map(f => String(f ?? '').toLowerCase());
            if (fields.some(f => f.includes(query))) {
                results.push({
                    switchName: sw.name, switchId: sw.id,
                    type: 'Neighbor',
                    port: n.port || '',
                    detail: [n.hostName, n.hostMacAddress, n.hostIpAddress].filter(Boolean).join(' | '),
                    source: n.source || '',
                    tab: 'neighbors'
                });
            }
        }

        // Search ports (port number, name, description, profile)
        const psRows = statusData?.switchPortStatus?.rows || [];
        for (const p of psRows) {
            const fields = [String(p.portNum), p.portStr, p.description, p.profileName, p.profileTemplate].map(f => String(f ?? '').toLowerCase());
            if (fields.some(f => f.includes(query))) {
                results.push({
                    switchName: sw.name, switchId: sw.id,
                    type: 'Port',
                    port: p.portNum || '',
                    detail: [p.portStr, p.profileName, p.description].filter(Boolean).join(' | '),
                    source: '',
                    tab: 'ports'
                });
            }
        }

        // Search VLANs (VLAN ID, network name)
        const nets = vlanData?.networks?.profileList || [];
        for (const n of nets) {
            const vlanId = n.vlans?.[0]?.vlanId;
            const fields = [String(n.id), n.name, String(vlanId), n.profileType].map(f => String(f ?? '').toLowerCase());
            if (fields.some(f => f.includes(query))) {
                const untagged = n.vlans?.[0]?.ports?.untagged || [];
                const tagged = n.vlans?.[0]?.ports?.tagged || [];
                results.push({
                    switchName: sw.name, switchId: sw.id,
                    type: 'VLAN',
                    port: `VLAN ${vlanId}`,
                    detail: `${n.name} — ${untagged.length} untagged, ${tagged.length} tagged`,
                    source: n.profileType || '',
                    tab: 'vlans'
                });
            }
        }

        // Search PoE (port number with active PoE)
        const poePorts = poeData?.poePortConfig || [];
        for (const p of poePorts) {
            const portStr = String(p.portNum || p.port);
            if (portStr.includes(query) && p.status === 2) {
                results.push({
                    switchName: sw.name, switchId: sw.id,
                    type: 'PoE',
                    port: portStr,
                    detail: `Delivering ${((p.currentPower || 0) / 100).toFixed(1)}W, Class ${p.classification || '-'}`,
                    source: '',
                    tab: 'poe'
                });
            }
        }

        // Search port config (VLAN membership by port ID)
        const units = portData?.switchPortConfig?.unit || [];
        for (const unit of units) {
            for (const slot of (unit.slot || [])) {
                for (const p of (slot.port || [])) {
                    const vlans = (p.vlan || []).map(String);
                    const fields = [String(p.id), p.portName, ...vlans].map(f => f.toLowerCase());
                    if (vlans.some(v => v.includes(query)) && !fields.slice(0, 2).some(f => f.includes(query))) {
                        results.push({
                            switchName: sw.name, switchId: sw.id,
                            type: 'Port VLAN',
                            port: p.id,
                            detail: `Port ${p.id} (${p.portName}) — VLANs: ${vlans.join(', ')}`,
                            source: p.linkState === 0 ? 'Link Up' : 'Link Down',
                            tab: 'ports'
                        });
                    }
                }
            }
        }
    }

    // THE MIB, ON EVERY ROW THE ENGINE CAN ASK — not only the native ones the
    // loop above is limited to; PLUGIN.SNMP is vendor-neutral (js/tabs/mib.js).
    const mib = await mibSearch(query);
    results.push(...mib.results);

    // Deduplicate
    const seen = new Set();
    const unique = results.filter(r => {
        const key = `${r.switchId}:${r.type}:${r.port}:${r.detail}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });

    renderSearchResults(query, unique, skipped, mib.unread);
}

// Written as text: MIB values come off the switch and are not markup. The
// results table is an APKTable (text cells); this is for the query in the heading.
function searchText(v) {
    const d = document.createElement('div');
    d.textContent = v == null ? '' : String(v);
    return d.innerHTML;
}

function renderSearchResults(query, results, skipped, mibUnread = 0) {
    const el = document.getElementById('contentArea');

    // A row this page cannot ask is not a row with no matches, and saying
    // "no results" over a bar full of candidates is the same lie the All
    // Switches panel told, only quieter.
    let note = skipped
        ? `<p class="muted" style="margin-top:6px;">${skipped} row${skipped === 1 ? '' : 's'} not searched for ports, VLANs or
           neighbors — a candidate has nothing to query and a non-Netgear switch has no REST API here.
           The MIB is searched on every switch with a host.</p>`
        : '';
    note += mibUnread < 0
        ? '<p class="muted">The MIB was not searched — the switch engine (PLUGIN.SNMP) did not answer.</p>'
        : mibUnread
            ? `<p class="muted">${mibUnread} switch${mibUnread === 1 ? '' : 'es'} could not be read over SNMP — the MIB was not searched there.</p>`
            : '';

    if (!results.length) {
        el.innerHTML = `<h3>Search: "${searchText(query)}"</h3><p class="muted" style="margin-top:10px;">No results found</p>${note}`;
        return;
    }

    const go = (r) => () => goToResult(r.switchId, r.tab, r.mibSection != null ? Number(r.mibSection) : undefined);
    let html = `<h3>Search: "${searchText(query)}" (${results.length} results)</h3>${note}`;
    html += apkTableSlot('SearchResults', {
        columns: [
            { key: 'switchName', label: 'Switch', render: (v) => node('strong', v) },
            { key: 'type', label: 'Type', cellClass: (v) => (v === 'Neighbor' ? 'status-up' : '') },
            { key: 'port', label: 'Port' },
            { key: 'detail', label: 'Details' },
            { key: 'source', label: 'Source', cellClass: () => 'muted' },
            { key: 'view', label: '', render: (v, r) => node('button', 'View', { className: 'edit-btn', onclick: go(r) }) },
        ],
        rows: results.map(r => ({
            switchId: r.switchId, tab: r.tab, mibSection: r.mibSection, switchName: r.switchName, type: r.type,
            port: r.port ?? '', detail: r.detail ?? '', source: r.source ?? '', view: '',   // text cells: never markup
        })),
    });
    el.innerHTML = html;
    // A double click on a row goes there, as the row's ondblclick did.
    const [results$] = mountTables(el);
    if (results$) results$.el.addEventListener('dblclick', (e) => {
        const tr = e.target.closest && e.target.closest('tr[data-index]');
        if (tr) go(results$.rows()[Number(tr.getAttribute('data-index'))])();
    });
}

function goToResult(switchId, tab, section) {
    if (allMode) toggleAllMode();
    if (tab === 'mib' && section != null) mibSection = section;
    selectSwitch(switchId, document.querySelector(`.switch-toggle[data-id="${switchId}"]`)?.dataset.name || switchId);
    navTo(tab);
}
