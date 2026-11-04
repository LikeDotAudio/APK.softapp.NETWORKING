// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Push Log tab - history of all pushed changes

// THE LOG HAS THREE SOURCES AND THEY ARE NEVER MIXED UP.
//
// Two write paths reach a switch, and each keeps its own record of the writes
// that actually landed on hardware, in the same entry shape:
//   - the vendor (Netgear/TRENDnet) path, WEB.OsApi `log_push()`, served at
//     `${API_BASE}/pushlog`. The server keeps the live log in its state
//     volume ($APKAUDIO_LOG_DIR/netgear-pushlog.json, WEB.OsApi 0047b53);
//     `config/pushlog.json` is only the tracked, READ-ONLY seed: on a host with
//     no server in front of it the route 404s and the seed is read directly
//     and marked as read, not answered. Nothing writes the tracked file.
//   - the MIB path, PLUGIN.SNMP `confirmed_write()`, served at
//     `${SNMP_BASE}api/pushlog` (`{"entries":[…]}`, plus `read_back` and `via`).
//     It has no file fallback: its log lives in the engine's state volume, so an
//     unreachable engine is said to be unreachable, never drawn as "no writes".
// The two are merged by timestamp and every row names which path made it.
// The simulated pushes are this session's own, live only in memory, appended
// with `result: simulated` so no row can be read as a write made to a switch.
async function loadPushLog() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Loading push log...</p>';

    const [vendor, mib] = await Promise.all([loadVendorPushLog(), loadMibPushLog()]);
    el.innerHTML = renderPushLog(vendor, mib, simulatedPushes);
    mountTables(el);
}

async function fetchEntries(url) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`${resp.status} ${resp.statusText}`);
    const data = await resp.json();
    return Array.isArray(data.entries) ? data.entries : [];
}

// {entries, served}: served=false means read from the tracked file.
async function loadVendorPushLog() {
    try {
        return {entries: await fetchEntries(`${API_BASE}/pushlog`), served: true};
    } catch (err) {
        try {
            return {entries: await fetchEntries(ASSUMED_PUSHLOG), served: false};
        } catch (second) {
            return {entries: [], served: false};
        }
    }
}

// {entries, error}: error is set when the engine did not answer.
async function loadMibPushLog() {
    try {
        return {entries: await fetchEntries(SNMP_BASE + 'api/pushlog'), error: null};
    } catch (err) {
        return {entries: [], error: err.message || String(err)};
    }
}

function pushLogEsc(v) {
    return String(v).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
}

function renderPushLog(vendor, mib, simulated) {
    const tag = (src) => (e) => Object.assign({}, e, {_source: src});
    const landed = vendor.entries.map(tag('vendor')).concat(mib.entries.map(tag('mib')))
        // Parsed, not string-compared: OsApi writes a naive local isoformat and
        // the engine a UTC `…Z`, so the strings do not order the same instants.
        .sort((a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0));
    const entries = landed.concat(simulated.map(tag('simulated')));

    const vendorNote = vendor.served === false
        ? `<p class="muted">Vendor writes read from <code>${ASSUMED_PUSHLOG}</code> as a file — no server
           answered <code>${API_BASE}/pushlog</code>. These are writes that landed on hardware; they
           are history, not a live tail.</p>`
        : '';
    const mibNote = mib.error
        ? `<p class="muted">MIB writes not shown — the switch engine did not answer
           <code>${SNMP_BASE}api/pushlog</code> (${pushLogEsc(mib.error)}). Its log is kept by the
           engine; this is not "no MIB writes".</p>`
        : '';
    const simNote = simulated.length
        ? `<p class="muted"><b>${simulated.length}</b> of these are this session's simulated pushes,
           marked <code>simulated</code>. They live in this tab and nowhere else.</p>`
        : '';
    const notes = vendorNote + mibNote + simNote;
    if (!entries.length) return '<h3>Push Log</h3>' + notes + '<p class="muted">No pushes recorded yet</p>';

    // Values are kept as their JSON text, so filter and CSV see what the cell shows.
    const json = (v) => (v === undefined ? undefined : (JSON.stringify(v, null, 1) ?? ''));
    const pre = (color) => (v) => v === undefined ? ''
        : node('pre', v, { style: { fontSize: '11px', color, maxWidth: '200px', overflow: 'auto', margin: '0' } });
    let html = `<h3>Push Log (${entries.length} entries)</h3>` + notes + apkTableSlot('PushLog', {
        searchPlaceholder: 'Filter pushes',
        columns: [
            { key: 'time', label: 'Time' },
            { key: 'path', label: 'Path' },
            { key: 'sw', label: 'Switch' },
            { key: 'endpoint', label: 'Endpoint', mono: true },
            { key: 'old_value', label: 'Old Value', render: pre('#888') },
            { key: 'new_value', label: 'New Value', render: pre('#7fdbca') },
            { key: 'read_back', label: 'Read Back', render: pre('#7fdbca') },
            { key: 'result', label: 'Result', cellClass: (v) => (v === 'success' ? 'status-up' : (v === 'simulated' ? 'muted' : 'status-down')) },
        ],
        // Newest first.
        rows: [...entries].reverse().map(e => ({
            time: new Date(e.timestamp).toLocaleString(),
            path: e._source === 'mib' ? `MIB (SNMP${e.via ? ', ' + e.via : ''})` : (e._source === 'simulated' ? 'simulated' : 'vendor'),
            sw: e.switch_id == null || e.switch_id === '' ? String(e.switch_host ?? '') : `${e.switch_host} (${e.switch_id})`,
            endpoint: e.endpoint ?? '',
            old_value: json(e.old_value), new_value: json(e.new_value), read_back: json(e.read_back),
            result: e.result ?? '',
        })),
    });
    return html;
}
