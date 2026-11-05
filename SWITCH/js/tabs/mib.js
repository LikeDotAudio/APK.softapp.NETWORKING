// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// MIB tab — the MIB-driven view of a switch, read and write, any vendor.
//
// THE ENGINE IS PLUGIN.SNMP, THIS IS ITS ONLY UI (PLAN-3416.01). The engine
// parses the switch's MIB into a schema — sections, each with scalar fields and
// table grids, each field carrying its widget — and proxies live SNMP. This tab
// renders that schema and nothing else: no vendor name, no OID, no field list is
// written here. Point the engine at another MIB and this tab draws that switch.
//
// Every call goes through `SNMP_BASE` (js/state.js, default `/plugins/snmp/`):
//   GET  api/schema                      the MIB-derived UI schema
//   GET  api/config                      the engine's default switch and MIB
//   GET  api/walk?oid=&host=             a subtree (one per section / grid)
//   POST api/set {oid,widget,value,host} one write; the engine refuses read-only
//
// A WRITE IS CONFIRMED FIRST, WITH ITS DIFF. A change to a control shows the old
// and new value and asks before it leaves the browser (the page-level half of
// the doctrine "A frame may not write to hardware"). The engine reads the value
// back after the SET and that read-back is shown. THE ENGINE LOGS IT: every
// write (failed ones too) is appended to PLUGIN.SNMP's push log, served at
// `api/pushlog`, and the Push Log tab (js/tabs/pushlog.js) merges it with the
// vendor path's log, each row naming the path that made it.
//
// THE HOST. The selected switch's host when a switch is selected; otherwise the
// engine's own default (api/config). The host box overrides both for this view.
// The host is resolved ONCE per render and handed down to every read and write
// under it, so a section drawn for one switch can only ever write to that switch
// — which is what lets All Switches draw the same section once per row.
//
// ALL SWITCHES AND GLOBAL SEARCH. In All Switches mode the tab draws the chosen
// section once per switch row (`loadMibAll`); global search walks each switch's
// MIB root once and matches setting labels and values (`mibSearch`). Every row
// with a host is asked, any vendor — the engine is vendor-neutral; a candidate
// is a guess about a cable and is not.

let mibSchema = null;
let mibConfig = null;
let mibSection = 0;
let mibHostOverride = '';

async function snmpGet(path) {
    const resp = await fetch(SNMP_BASE + path);
    const text = await resp.text();
    if (!resp.ok) throw new Error(text || `${resp.status}`);
    return JSON.parse(text);
}

async function snmpPost(path, body) {
    const resp = await fetch(SNMP_BASE + path, {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
    });
    const text = await resp.text();
    if (!resp.ok) throw new Error(text || `${resp.status}`);
    return JSON.parse(text);
}

function mibHost() {
    if (mibHostOverride) return mibHostOverride;
    const selected = currentSwitchId
        ? document.querySelector(`.switch-toggle[data-id="${currentSwitchId}"]`) : null;
    return selected?.dataset?.host || mibConfig?.host || '';
}

function mibQuery(oid, host) {
    return `?oid=${encodeURIComponent(oid)}${host ? `&host=${encodeURIComponent(host)}` : ''}`;
}

function mibEl(tag, props = {}, ...children) {
    const el = Object.assign(document.createElement(tag), props);
    for (const child of children) el.append(child);
    return el;
}

async function mibLoadSchema() {
    if (!mibSchema) mibSchema = await snmpGet('api/schema');
    if (!mibConfig) mibConfig = await snmpGet('api/config').catch(() => ({}));
}

async function loadMib() {
    const el = document.getElementById('contentArea');
    // A new selection or a nav click starts from the selected switch again.
    mibHostOverride = '';
    el.innerHTML = '<p class="loading">Asking the switch engine for its MIB schema...</p>';
    try {
        await mibLoadSchema();
    } catch (e) {
        el.innerHTML = '';
        const msg = `The switch engine did not answer at ${SNMP_BASE}api/schema: ${e.message}. `
            + 'It is PLUGIN.SNMP (container Plugin-SNMP); this tab has nothing to draw without it.';
        const slot = mibEl('p', {className: 'error', textContent: msg});
        el.append(slot);
        if (window.APKSoftapp) APKSoftapp.showProblem('plugin_down', {into: slot, subject: 'PLUGIN.SNMP', detail: msg,
            fix: ['Start the Plugin-SNMP container (DockTor, or up-stack.sh for its pod).'], onRetry: loadMib});
        return;
    }
    if (allMode) renderMibAll(el); else renderMibShell(el);
}

// The rows the MIB tab can ask: every toggle with a host that is not a candidate.
function mibRows() {
    return getAllSwitchIds().filter(sw => !sw.candidate && sw.host);
}

function mibSectionPicker(redraw) {
    const picker = mibEl('div', {className: 'table-toolbar'});
    mibSchema.sections.forEach((s, i) => {
        const b = mibEl('button', {
            className: `btn btn-sm ${i === mibSection ? 'btn-primary' : 'btn-secondary'}`,
            textContent: s.title
        });
        b.onclick = () => { mibSection = i; redraw(); };
        picker.append(b);
    });
    return picker;
}

// ALL SWITCHES: one section, once per switch, each read and written at its own host.
function renderMibAll(el) {
    el.innerHTML = '';
    const head = mibEl('div', {className: 'section'});
    head.append(mibEl('h2', {textContent: `MIB — ${mibSchema.module} · all switches`}));
    head.append(mibSectionPicker(() => renderMibAll(el)));
    el.append(head);
    const rows = mibRows();
    const skipped = getAllSwitchIds().length - rows.length;
    if (skipped) {
        head.append(mibEl('p', {className: 'muted', textContent: `${skipped} row(s) not asked — a candidate `
            + 'or a row with no host has no switch for the engine to read.'}));
    }
    if (!mibSchema.sections.length) {
        el.append(mibEl('p', {className: 'muted', textContent: 'This MIB has no configurable sections.'}));
        return;
    }
    if (!rows.length) { el.append(mibEl('p', {className: 'muted', textContent: 'No switches configured'})); return; }
    if (mibSection >= mibSchema.sections.length) mibSection = 0;
    const s = mibSchema.sections[mibSection];
    for (const sw of rows) {
        const body = mibEl('div', {className: 'section'});
        body.append(mibEl('h2', {textContent: `${sw.name} (${sw.host})`}));
        el.append(body);
        renderMibSection(body, s, sw.host);
    }
}

// GLOBAL SEARCH: one walk of the MIB root per switch; a setting matches on its
// label or its value. Returns rows in search.js's result shape. A switch the
// engine cannot read is skipped and counted, not reported as "no matches".
async function mibSearch(query) {
    const results = [];
    let unread = 0;
    try { await mibLoadSchema(); } catch (e) { return {results, unread: -1}; }
    const fields = [];
    mibSchema.sections.forEach((s, i) => {
        for (const f of s.fields) fields.push({f, s, i});
        for (const g of s.grids) for (const c of g.columns) fields.push({f: c, s, i, grid: g});
    });
    await Promise.all(mibRows().map(async (sw) => {
        let walk;
        try { walk = await snmpGet('api/walk' + mibQuery(mibSchema.rootOid, sw.host)); }
        catch (e) { unread++; return; }
        for (const v of walk) {
            const hit = fields.find(({f}) => v.oid === f.oid || v.oid.startsWith(f.oid + '.'));
            if (!hit) continue;
            const shown = String(mibEnumLabel(hit.f, v.value) ?? '');
            if (![hit.f.label, shown, String(v.value)].some(t => (t || '').toLowerCase().includes(query))) continue;
            const idx = v.oid.slice(hit.f.oid.length + 1);
            results.push({
                switchName: sw.name, switchId: sw.id,
                type: 'MIB',
                port: hit.grid && idx ? `${hit.grid.title} ${idx}` : '',
                detail: `${hit.s.title} · ${hit.f.label} = ${shown}`,
                source: v.oid,
                tab: 'mib', mibSection: hit.i
            });
        }
    }));
    return {results, unread};
}

function renderMibShell(el) {
    el.innerHTML = '';
    const head = mibEl('div', {className: 'section'});
    head.append(mibEl('h2', {textContent: `MIB — ${mibSchema.module}`}));
    const meta = mibEl('p', {className: 'muted'});
    meta.textContent = `root ${mibSchema.rootName || mibSchema.rootOid}`
        + (mibConfig?.mib ? ` · from ${mibConfig.mib}` : '')
        + ` · engine ${SNMP_BASE}`;
    head.append(meta);

    const hostRow = mibEl('div', {className: 'form-row'});
    const hostInput = mibEl('input', {type: 'text', value: mibHost(), placeholder: 'switch IP'});
    const apply = mibEl('button', {className: 'btn btn-sm btn-secondary', textContent: 'Read'});
    apply.onclick = () => { mibHostOverride = hostInput.value.trim(); renderMibShell(el); };
    hostInput.onkeydown = (e) => { if (e.key === 'Enter') apply.onclick(); };
    hostRow.append(mibEl('label', {textContent: 'Switch:'}), hostInput, apply);
    head.append(hostRow);
    head.append(mibSectionPicker(() => renderMibShell(el)));
    el.append(head);

    if (!mibSchema.sections.length) {
        el.append(mibEl('p', {className: 'muted', textContent: 'This MIB has no configurable sections.'}));
        return;
    }
    if (mibSection >= mibSchema.sections.length) mibSection = 0;
    const body = mibEl('div', {className: 'section'});
    el.append(body);
    renderMibSection(body, mibSchema.sections[mibSection], mibHost());
}

async function renderMibSection(body, s, host) {
    body.append(mibEl('h2', {textContent: s.title}));
    body.append(mibEl('p', {className: 'muted',
        textContent: `${s.fields.length} setting(s) · ${s.grids.length} table(s) · ${s.oid}`}));

    // One walk of the section subtree gives every scalar at once.
    if (s.fields.length) {
        const vals = {};
        try {
            (await snmpGet('api/walk' + mibQuery(s.oid, host))).forEach(v => { vals[v.oid] = v.value; });
        } catch (e) {
            body.append(mibEl('p', {className: 'error', textContent: `Could not read the switch: ${e.message}`}));
        }
        const table = mibEl('table');
        table.append(mibEl('tr', {}, mibEl('th', {textContent: 'Setting'}),
            mibEl('th', {textContent: 'Value'}), mibEl('th', {textContent: 'OID'})));
        for (const f of s.fields) {
            const cur = vals[f.oid + '.0'] ?? vals[f.oid] ?? '';
            const label = mibEl('td', {textContent: f.label, title: f.help || ''});
            const value = mibEl('td', {}, mibControl(f, f.oid, cur, host));
            table.append(mibEl('tr', {}, label, value, mibEl('td', {className: 'muted', textContent: f.oid})));
        }
        body.append(mibEl('div', {className: 'table-scroll'}, table));
    }
    for (const g of s.grids) body.append(await mibGrid(g, host));
}

async function mibGrid(g, host) {
    const wrap = mibEl('div');
    wrap.append(mibEl('h3', {textContent: g.title, title: g.help || ''}));
    const rows = {};
    try {
        for (const v of await snmpGet('api/walk' + mibQuery(g.oid, host))) {
            const col = g.columns.find(c => v.oid.startsWith(c.oid + '.'));
            if (!col) continue;
            const idx = v.oid.slice(col.oid.length + 1);
            (rows[idx] ||= {})[col.name] = v.value;
        }
    } catch (e) {
        wrap.append(mibEl('p', {className: 'error', textContent: `Could not read ${g.title}: ${e.message}`}));
        return wrap;
    }
    const keys = Object.keys(rows).sort((a, b) => a.localeCompare(b, undefined, {numeric: true}));
    if (!keys.length) { wrap.append(mibEl('p', {className: 'muted', textContent: 'No rows.'})); return wrap; }
    const table = mibEl('table');
    table.append(mibEl('tr', {}, ...g.columns.map(c => mibEl('th', {textContent: c.label, title: c.help || ''}))));
    for (const idx of keys) {
        const tr = mibEl('tr');
        for (const c of g.columns) {
            const val = rows[idx][c.name] ?? '';
            // A table cell is already an instance: column OID + row index.
            const cell = c.index ? mibEl('b', {textContent: val})
                : c.writable ? mibControl(c, `${c.oid}.${idx}`, val, host)
                    : mibEl('span', {textContent: mibEnumLabel(c, val) || '—'});
            tr.append(mibEl('td', {}, cell));
        }
        table.append(tr);
    }
    wrap.append(mibEl('div', {className: 'table-scroll'}, table));
    return wrap;
}

function mibEnumLabel(f, cur) {
    const o = (f.options || []).find(o => String(o.value) === String(cur));
    return o ? o.label : cur;
}

// One control per schema widget. Read-only widgets never get an input.
function mibControl(f, oid, cur, host) {
    const set = (value, revert) => mibSet(f, oid, cur, value, revert, host);
    switch (f.widget) {
        case 'toggle': {
            const opts = f.options || [];
            const on = (opts.find(o => /enabl|true|on|up/i.test(o.label)) || opts[0] || {value: 1}).value;
            const off = (opts.find(o => /disabl|false|off|down/i.test(o.label)) || opts[1] || {value: 2}).value;
            const cb = mibEl('input', {type: 'checkbox', checked: String(cur) === String(on)});
            cb.onchange = () => set(cb.checked ? on : off, () => { cb.checked = !cb.checked; });
            return cb;
        }
        case 'select': {
            const sel = mibEl('select');
            for (const o of f.options || []) {
                sel.append(mibEl('option', {value: o.value, textContent: `${o.label} (${o.value})`,
                    selected: String(o.value) === String(cur)}));
            }
            sel.onchange = () => set(sel.value, () => { sel.value = cur; });
            return sel;
        }
        case 'number': case 'text': case 'ip': {
            const inp = mibEl('input', {type: f.widget === 'number' ? 'number' : 'text', value: cur});
            inp.onchange = () => set(inp.value.trim(), () => { inp.value = cur; });
            return inp;
        }
        case 'badge':
            return mibEl('span', {className: 'status-msg', textContent: mibEnumLabel(f, cur) || '—'});
        default:
            return mibEl('span', {textContent: cur === '' ? '—' : cur});
    }
}

async function mibSet(f, oid, was, value, revert, host) {
    const say = (v) => (f.options ? mibEnumLabel(f, v) : v) || '—';
    if (!confirm(`Write to switch ${host || '(engine default)'}\n${f.label}  (OID ${oid})\nfrom: ${say(was)}\nto:   ${say(value)}`)) {
        revert();
        return;
    }
    try {
        const r = await snmpPost('api/set', {oid, widget: f.widget, value: String(value), host});
        alert(`Saved ${f.label} — the switch now reads ${r.value}`);
    } catch (e) {
        revert();
        if (window.APKSoftapp) {
            APKSoftapp.showProblem('control_rejected', {subject: `${f.label} on ${host || 'the engine default switch'}`,
                detail: `Set failed: ${e.message}`,
                fix: ['Check the setting is writable on this switch (the engine refuses read-only OIDs).',
                    'Open the Push Log tab: the engine logged this attempt and what the switch said.']});
        } else alert(`Set failed: ${e.message}`);
    }
}
