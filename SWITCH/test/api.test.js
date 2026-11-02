// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// apiCall's three legs (simulator / bus / HTTP), simulatedRead, and the shell
// bus contract version. Run: node --test SWITCH/test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load, fixture } = require('./harness');

const FILES = ['js/state.js', 'js/simulator.js', 'js/bus.js', 'js/api.js', 'js/switches.js'];
const inventory = fixture('api_netgear_switches.json');
const row = inventory.switches[0];
const ACTIONS = ['device-info', 'ports', 'port-status', 'neighbors', 'poe', 'lag', 'vlans', 'qos'];

test('an assumed switch is answered by the simulator, marked simulated, and never fetched', async () => {
    const page = load(FILES);
    page.exec(`assumedSwitches[${JSON.stringify(row.id)}] = ${JSON.stringify(row)}`);
    for (const action of ACTIONS) {
        const data = await page.runAsync(`apiCall(${JSON.stringify(row.id)}, ${JSON.stringify(action)})`);
        assert.ok(!data.error, `${action}: ${data.error}`);
        assert.strictEqual(data.simulated, true, `${action} is marked simulated`);
    }
    assert.strictEqual(page.calls.length, 0, 'no HTTP for an assumed switch');
});

test('the simulator refuses a read it was not built for, by name', () => {
    const page = load(FILES);
    const out = page.run(`simulatedRead(${JSON.stringify(row)}, 'firmware-upgrade')`);
    assert.strictEqual(out.simulated, true);
    assert.match(out.error, /firmware-upgrade/);
});

test('a live switch the shell holds a leaf for is read off the bus, not over HTTP', async () => {
    const shell = {
        switchBusVersion: 1,
        switchBusState: (host) => (host === row.host ? { reachable: true } : null),
        switchBusRead: (host, action) => (host === row.host && action === 'poe' ? { data: { ports: [1] }, atMs: Date.now() } : null)
    };
    const page = load(FILES, { parentOS: shell, toggles: [row] });
    const data = await page.runAsync(`apiCall(${JSON.stringify(row.id)}, 'poe')`);
    assert.deepStrictEqual(data, { ports: [1] });
    assert.strictEqual(page.calls.length, 0);
});

test('a read no leaf carries goes to HTTP, POSTed at the one route the server owns', async () => {
    const shell = { switchBusState: () => ({ reachable: true }), switchBusRead: () => null };
    const page = load(FILES, {
        parentOS: shell, toggles: [row],
        fetch: async () => ({ ok: true, json: async () => ({ vlans: [] }) })
    });
    const data = await page.runAsync(`apiCall(${JSON.stringify(row.id)}, 'vlans')`);
    assert.deepStrictEqual(data, { vlans: [] });
    assert.deepStrictEqual(page.calls.map(c => [c.method, c.url]), [['POST', `/api/netgear/switches/${row.id}/vlans`]]);
    // boot.js addresses live rows by their server key (the serial), which the route accepts.
    assert.strictEqual(page.run(`switchKeyOf(${JSON.stringify(row)})`), row.serial);
});

test('a shell that declares another switch-bus version is not read', async () => {
    const shell = { switchBusVersion: 2, switchBusState: () => ({ reachable: true }), switchBusRead: () => ({ data: 'v2' }) };
    const page = load(FILES, { parentOS: shell, toggles: [row] });
    assert.strictEqual(page.run('busShell() === null'), true);
    assert.strictEqual(page.run(`SWITCH_BUS_VERSION`), 1);
});

test('TRENDnet TEG-240WS is simulated with 24 1G ports', () => {
    const page = load(FILES);
    const trendnetRow = { id: 'switch-4', name: 'TRENDnet TEG-240WS', vendor: 'trendnet', model: 'TEG-240WS' };
    const ports = page.run(`simulatedPortRows(${JSON.stringify(trendnetRow)})`);
    assert.strictEqual(ports.length, 24);
    assert.strictEqual(ports[0].speed, '1G');
    assert.strictEqual(ports[23].speed, '1G');
});
