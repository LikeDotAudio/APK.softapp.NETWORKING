// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// THE ONE TABLE (ROAD-3494): every tab's table is an APKTable registered under
// a stable id, drawn by the page's own render functions from simulator answers.
// apk-table-shim.cjs is the copy of WEB.Frontend-Assets/SRC/FrontEnd/shared's.
// Run: node --test SWITCH/test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadApkTable, runInShim, rowsOf } = require('./apk-table-shim.cjs');
const { fixture, SWITCH } = require('./harness');

const FILES = ['js/state.js', 'js/simulator.js', 'js/tables.js',
    'js/tabs/overview.js', 'js/tabs/ports.js', 'js/tabs/neighbors.js', 'js/tabs/poe.js', 'js/tabs/lag.js',
    'js/tabs/vlans.js', 'js/tabs/trunks.js', 'js/tabs/qos.js', 'js/tabs/pushlog.js'];
const row = fixture('api_netgear_switches.json').switches[0];

function page() {
    const { window, document } = loadApkTable(path.join(SWITCH, 'vendor/apk-table/apk-table.js'));
    Object.assign(window, { location: { search: '', protocol: 'http:', hostname: '127.0.0.1' }, RegExp, Boolean, parent: window, CSS: { escape: (s) => String(s) } });
    for (const f of FILES) runInShim(window, path.join(SWITCH, f));
    // What el.innerHTML = html would have put in the page: one host per slot.
    window.land = (html) => {
        const root = document.createElement('div');
        for (const m of html.matchAll(/data-apk-slot="([^"]+)"/g)) {
            const host = document.createElement('div');
            host.setAttribute('data-apk-slot', m[1]);
            root.appendChild(host);
        }
        return window.mountTables(root);
    };
    return window;
}

test('every tab table is an APKTable under its switch-<name> id', () => {
    const w = page();
    const read = (action) => w.simulatedRead(row, action);
    const ports = read('ports');
    const made = [
        ...w.land(w.renderPortsTable(ports, {}, {}, {})),
        ...w.land(w.renderPoe(read('poe'))),
        ...w.land(w.renderVlans(read('vlans'))),
    ].map((h) => h.id);
    assert.ok(made.includes('switch-ports'), made.join(','));
    assert.ok(w.APKTable.get('switch-ports'), 'switch-ports registers');
    const drawn = rowsOf(w.APKTable.get('switch-ports'));
    assert.ok(drawn.length > 0, 'ports drawn');
    assert.ok(drawn.every((r) => r.length === 10), 'ten columns a row');
});

test('a port description is text in its cell, never markup', () => {
    const w = page();
    const ports = w.simulatedRead(row, 'ports');
    const first = ports.switchPortConfig.unit[0].slot[0].port[0];
    const [h] = w.land(w.renderPortsTable(ports, { [first.portNum]: '<img src=x onerror=alert(1)>' }, {}, {}));
    assert.strictEqual(h.id, 'switch-ports');
    const cell = h.el.querySelector('tbody').children[0].children[2];
    assert.ok(cell.textContent.startsWith('<img src=x'), 'the markup is shown as text');
    assert.strictEqual(cell.querySelectorAll('img').length, 0);
    assert.strictEqual(cell.querySelectorAll('button').length, 1, 'the Edit button is a Node');
});

test('All Switches mode names each switch\'s table for it', () => {
    const w = page();
    w.setTableScope('sw:a/1');
    const html = w.renderLag({ switchConfigLagGroup: [{ groupId: 1, name: 'up', members: [1], memberName: ['1/0/1'], lagMode: 3, balanceMode: 1, vlanId: 1 }] });
    w.setTableScope('');
    const [h] = w.land(html);
    assert.strictEqual(h.id, 'switch-lag-sw_a_1');
    assert.deepStrictEqual(rowsOf(h)[0].slice(0, 3), ['ch1', 'up', 'LACP Active']);
});

test('no tab hand-builds a <table> any more', () => {
    for (const f of [...FILES.slice(2), 'js/search.js']) {
        const src = fs.readFileSync(path.join(SWITCH, f), 'utf8');
        assert.doesNotMatch(src, /<table|createElement\(['"]table/, f);
    }
    assert.match(fs.readFileSync(path.join(SWITCH, 'index.html'), 'utf8'), /vendor\/apk-table\/apk-table\.js/);
});
