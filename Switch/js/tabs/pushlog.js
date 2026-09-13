// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Push Log tab - history of all pushed changes

// THE LOG HAS TWO HALVES AND THEY ARE NEVER MIXED UP.
//
// `config/pushlog.json` is the record of writes that actually landed on
// hardware, and it is a tracked file: on a host with no server in front of it
// the route 404s and the file is still right there, so it is read directly and
// marked as read rather than answered. The simulated pushes are this session's
// own, live only in memory, and they are appended with `result: simulated` so
// no row of this table can be read as a write somebody made to a switch.
async function loadPushLog() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Loading push log...</p>';

    let data = null;
    let served = true;
    try {
        const resp = await fetch(`${API_BASE}/pushlog`);
        if (!resp.ok) throw new Error(`${resp.status} ${resp.statusText}`);
        data = await resp.json();
    } catch (err) {
        served = false;
        try {
            const resp = await fetch(ASSUMED_PUSHLOG);
            if (!resp.ok) throw new Error(`${resp.status} ${resp.statusText}`);
            data = await resp.json();
        } catch (second) {
            data = {entries: []};
        }
    }

    const entries = (data.entries || []).concat(simulatedPushes);
    el.innerHTML = renderPushLog({entries: entries}, served, simulatedPushes.length);
}

function renderPushLog(data, served, simulatedCount) {
    const entries = data.entries || [];
    const note = served === false
        ? `<p class="muted">Read from <code>${ASSUMED_PUSHLOG}</code> as a file — no server answered
           <code>${API_BASE}/pushlog</code>. These are writes that landed on hardware; they are
           history, not a live tail.</p>`
        : '';
    const simNote = simulatedCount
        ? `<p class="muted"><b>${simulatedCount}</b> of these are this session's simulated pushes,
           marked <code>simulated</code>. They live in this tab and nowhere else.</p>`
        : '';
    if (!entries.length) return '<h3>Push Log</h3>' + note + '<p class="muted">No pushes recorded yet</p>';

    const plt = tableToolbar('PushLog');
    let html = `<h3>Push Log (${entries.length} entries)</h3>` + note + simNote + plt.html + `<div class="table-scroll"><table id="${plt.id}">`;
    html += '<tr><th>Time</th><th>Switch</th><th>Endpoint</th><th>Old Value</th><th>New Value</th><th>Result</th></tr>';

    const sorted = [...entries].reverse();
    for (const e of sorted) {
        const time = new Date(e.timestamp).toLocaleString();
        const resCls = e.result === 'success' ? 'status-up'
            : (e.result === 'simulated' ? 'muted' : 'status-down');
        html += `<tr>
            <td>${time}</td>
            <td>${e.switch_host} (${e.switch_id})</td>
            <td style="font-family:monospace;font-size:11px;">${e.endpoint}</td>
            <td><pre style="font-size:11px;color:#888;max-width:200px;overflow:auto;margin:0;">${JSON.stringify(e.old_value, null, 1)}</pre></td>
            <td><pre style="font-size:11px;color:#7fdbca;max-width:200px;overflow:auto;margin:0;">${JSON.stringify(e.new_value, null, 1)}</pre></td>
            <td class="${resCls}">${e.result}</td>
        </tr>`;
    }
    html += '</table></div>';
    return html;
}
