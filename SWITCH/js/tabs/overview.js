// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Overview tab - device info loader and renderer

async function loadOverview() {
    const el = document.getElementById('contentArea');
    el.innerHTML = '<p class="loading">Querying switch...</p>';
    const data = await apiCall(currentSwitchId, 'device-info');
    if (data.error) { el.innerHTML = readFailure(data); return; }
    el.innerHTML = renderDeviceInfo(data);
    mountTables(el);
}

// THIS ONE STAYS RED TOO, and it now names the read.
//
// PLAN-740.01 ruled on three literals that all drew the same red. A
// `device-info` read that came back without a `deviceInfo` object is a switch
// that answered and said nothing useful — every managed switch knows its own
// model and serial, so an empty answer here is a real failure, not an absence
// by configuration. `No device info` did not say which of nine reads it was.
function renderDeviceInfo(data) {
    const info = data.deviceInfo;
    if (!info) return '<p class="error">The <code>device-info</code> read '
        + 'answered with no <code>deviceInfo</code>. The switch replied and '
        + 'told us nothing about itself.</p>';
    const d = info.details?.[0] || {};
    const eName = (info.name || '').replace(/"/g, '&quot;');
    let html = `<h3>${info.name || 'Switch'} - ${d.model || 'Unknown'}
        <button class="edit-btn" onclick="editDeviceName('${eName}')">Rename</button></h3>`;
    html += '<div class="device-grid">';
    html += stat('Model', d.model);
    html += stat('Firmware', d.fwVer);
    html += stat('Serial', d.sn);
    html += stat('Uptime', d.upTime);
    html += stat('MAC', info.mac);
    html += stat('CPU', info.cpu?.[0]?.usage);
    html += stat('Memory', info.memory?.[0]?.usage);
    html += stat('PoE', info.poe ? 'Supported' : 'No');
    html += '</div>';

    const sensors = info.sensor?.[0]?.details;
    if (sensors?.length) {
        html += '<h3 style="margin-top:15px;">Sensors</h3>' + apkTableSlot('Sensors', {
            toolbar: false,
            columns: [
                { key: 'desc', label: 'Sensor' },
                { key: 'temp', label: 'Temp (C)', cellClass: (v, s) => (s.temp > s.maxTemp * 0.85 ? 'error' : 'status-up') },
                { key: 'maxTemp', label: 'Max (C)' },
            ],
            rows: sensors.map(s => ({ desc: s.desc, temp: s.temp, maxTemp: s.maxTemp })),
        });
    }
    const fans = info.fan?.[0]?.details;
    if (fans?.length) {
        html += '<h3 style="margin-top:15px;">Fans</h3>' + apkTableSlot('Fans', {
            toolbar: false,
            columns: [
                { key: 'desc', label: 'Fan' },
                { key: 'speed', label: 'RPM', cellClass: () => 'status-up' },
                { key: 'dutyLevel', label: 'Duty %' },
            ],
            rows: fans.map(f => ({ desc: f.desc, speed: f.speed, dutyLevel: f.dutyLevel })),
        });
    }
    return html;
}
