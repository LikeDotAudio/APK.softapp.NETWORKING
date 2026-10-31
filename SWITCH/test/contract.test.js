// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Contract tests: the fields the tabs read, asserted against responses
// RECORDED off the bench (fixtures/SOURCES.json says from where). A server or
// engine that changes one of these shapes fails here before it blanks a tab.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load, fixture } = require('./harness');

const WIDGETS_THE_PAGE_RENDERS = ['toggle', 'select', 'number', 'text', 'ip', 'badge'];   // mibControl()
const READ_ONLY_WIDGET = /-ro$|^counter$/;                                              // mibControl's default arm

test('GET /api/netgear/switches: an inventory of rows with the fields boot.js reads', () => {
    for (const name of ['api_netgear_switches.json', 'api_netgear_switches.recorded.json']) {
        const doc = fixture(name);
        assert.ok(Array.isArray(doc.switches), `${name}: switches[]`);
        for (const sw of doc.switches) {
            for (const key of ['id', 'name', 'host', 'vendor']) assert.strictEqual(typeof sw[key], 'string', `${name}: ${key}`);
            // Identity is serial/MAC: every row carries both (house rule).
            assert.ok(sw.serial && sw.mac, `${name}: ${sw.id} carries serial and mac`);
            if (name === 'api_netgear_switches.json') assert.strictEqual(sw.key, sw.serial, 'the server key is the serial');
        }
    }
});

test('a live row is addressed by its server key, then serial, MAC, id', () => {
    const page = load(['js/state.js', 'js/switches.js']);
    const row = fixture('api_netgear_switches.json').switches[0];
    assert.strictEqual(page.run(`switchKeyOf(${JSON.stringify(row)})`), row.key);
    assert.strictEqual(page.run(`switchKeyOf({id: 'switch-9', mac: 'AA'})`), 'AA');
    assert.strictEqual(page.run(`switchKeyOf({id: 'switch-9'})`), 'switch-9');
});

test('the page vendor fallback equals the server vendor list, and the server word wins when sent', () => {
    const doc = fixture('api_netgear_switches.json');
    const page = load(['js/state.js', 'js/switches.js']);
    assert.deepStrictEqual(page.run('FALLBACK_VENDORS'), doc.vendors);
    assert.strictEqual(page.run(`adoptServerVendors(${JSON.stringify(['netgear', 'trendnet', 'cisco'])})`), true);
    assert.strictEqual(page.run(`hasVendorAgent('cisco')`), true);
    assert.strictEqual(page.run(`adoptServerVendors([])`), false, 'an empty list cannot empty the guard');
    assert.strictEqual(page.run(`adoptServerVendors(undefined)`), false);
});

test('GET /api/netgear/pushlog and /api/network/candidates: the envelopes the tabs open', () => {
    assert.ok(Array.isArray(fixture('api_netgear_pushlog.json').entries));
    const candidates = fixture('api_network_candidates.json');
    assert.ok(Array.isArray(candidates.candidates));
    assert.strictEqual(typeof candidates.count, 'number');
});

test('GET /plugins/snmp/api/schema: every section, field, grid and column the MIB view reads', () => {
    const schema = fixture('plugins_snmp_api_schema.json');
    for (const key of ['module', 'rootOid']) assert.strictEqual(typeof schema[key], 'string', key);
    assert.ok(schema.sections.length > 0);
    const widget = (w, where) => assert.ok(WIDGETS_THE_PAGE_RENDERS.includes(w) || READ_ONLY_WIDGET.test(w),
        `${where}: widget "${w}" is one mibControl() knows`);
    for (const s of schema.sections) {
        for (const key of ['id', 'title', 'oid']) assert.strictEqual(typeof s[key], 'string', `section ${key}`);
        assert.ok(Array.isArray(s.fields) && Array.isArray(s.grids), `${s.id}: fields[] and grids[]`);
        for (const f of s.fields) {
            for (const key of ['oid', 'label', 'widget']) assert.strictEqual(typeof f[key], 'string', `${s.id} field ${key}`);
            assert.strictEqual(typeof f.writable, 'boolean', `${s.id}.${f.name}: writable`);
            widget(f.widget, `${s.id}.${f.name}`);
            for (const o of f.options || []) assert.ok('value' in o && typeof o.label === 'string', `${f.name}: option shape`);
        }
        for (const g of s.grids) {
            for (const key of ['oid', 'title']) assert.strictEqual(typeof g[key], 'string', `${s.id} grid ${key}`);
            assert.ok(g.columns.length > 0, `${g.name}: columns`);
            for (const c of g.columns) {
                for (const key of ['name', 'oid', 'label', 'widget']) assert.strictEqual(typeof c[key], 'string', `${g.name} column ${key}`);
                assert.strictEqual(typeof c.writable, 'boolean', `${g.name}.${c.name}: writable`);
                assert.ok(c.oid.startsWith(g.oid + '.'), `${g.name}.${c.name}: column OID under its grid (mibGrid matches on it)`);
                widget(c.widget, `${g.name}.${c.name}`);
            }
        }
    }
});

test('GET /plugins/snmp/api/config, /api/pushlog, and a silent switch on /api/walk', () => {
    const config = fixture('plugins_snmp_api_config.json');
    assert.strictEqual(typeof config.host, 'string', 'mibHost() falls back to config.host');
    assert.ok(Array.isArray(fixture('plugins_snmp_api_pushlog.json').entries), 'pushlog.js reads entries[]');
    // A 502 body is text the MIB view shows verbatim (snmpGet throws its text).
    assert.strictEqual(typeof fixture('plugins_snmp_api_walk.502.json').error, 'string');
});

test('SheetJS is the vendored copy upstream.json pins, and the page loads it locally', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const crypto = require('node:crypto');
    const dir = path.join(__dirname, '..', 'vendor', 'sheetjs');
    const pin = JSON.parse(fs.readFileSync(path.join(dir, 'upstream.json'), 'utf8'));
    const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, 'xlsx.full.min.js'))).digest('hex');
    assert.strictEqual(sha, pin.sha256);
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    assert.ok(html.includes('<script src="vendor/sheetjs/xlsx.full.min.js"></script>'));
    assert.ok(!/<script[^>]+src="https?:/.test(html), 'no script comes off the internet');
});
