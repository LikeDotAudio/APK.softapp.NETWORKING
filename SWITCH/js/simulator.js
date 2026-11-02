// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
/* 🧪 The switch this bench DECLARES, answered without a wire.
 *
 * WHAT THIS OWNS
 *   · the eight read payloads apiCall asks for — device-info, ports,
 *     port-status, neighbors, poe, lag, vlans, qos — in the shapes the tab
 *     renderers already read off a live M4350, derived from one inventory row.
 *   · the port shape, taken from the MODEL STRING by Netgear's own naming
 *     convention: `M4350-48G4XF` is 48 ports of 1G plus 4 of 10G SFP+.
 *   · an overlay, so a write pushed at an assumed switch changes what the next
 *     read answers and the GUI can be exercised from end to end.
 *
 * WHAT THIS MUST NOT DO
 *   · speak to anything. Not one request leaves the browser because of this
 *     file, which is the whole reason it exists: the Network display has to
 *     work on the static portal, on apk.audio and over file://, where
 *     /api/netgear/ is not a route anybody answers.
 *   · be mistaken for a switch. Every payload carries `simulated: true`, the
 *     toggle is drawn dashed, and nav.js puts a banner over every tab.
 *   · invent an address that could be believed. Everything invented here that
 *     LOOKS like one comes from a documentation range — MACs from
 *     00-00-5E-00-53-00/24 (RFC 7042 §2.1.2), addresses from 192.0.2.0/24
 *     (RFC 5737) — so no simulated neighbour can be confused for a device that
 *     is actually on this bench.
 *   · invent identity. Model, serial, firmware, MAC and address come off the
 *     inventory row, which is a tracked file a technician wrote. This file only
 *     ever invents what a switch would have ANSWERED.
 *
 * DETERMINISTIC, KEYED ON THE SWITCH ID. The same assumed switch draws the same
 * picture on every reload and on every machine. A simulator that reshuffles its
 * port map each refresh teaches a technician to distrust the display, which is
 * the opposite of what an assumed switch is for.
 */

/* The letter after a port count in an M4350 model name, and the speed it means.
 * `F` is not in this table because it is not a speed — it says the group is
 * SFP rather than copper, and it rides on the letter in front of it (`XF` is
 * 10G fibre). */
const SIMULATED_SPEEDS = {G: '1G', M: '2.5G', X: '10G', V: '25G', C: '100G'};

/* THE SIMULATOR'S OWN CONVENTION, and it is not read off a datasheet. A
 * multi-gig (`M`) access group is simulated as PoE++ because that is the tier
 * the powered ports sit on for the chassis this bench carries. It decides what
 * the PoE tab is given to draw and nothing else; no claim is made here about
 * what a particular part number ships with. */
const SIMULATED_POE_LETTER = 'M';

/* The networks a simulated switch is carrying. Plausible for an AoIP bench and
 * invented entirely — they exist so the VLAN, Trunk, QoS and Visualize tabs
 * have something with structure to draw rather than an empty table. */
const SIMULATED_NETWORKS = [
    {id: 1, name: 'Default',         vlanId: 1,   color: '#636e72', profileType: 'default'},
    {id: 2, name: 'Control',         vlanId: 10,  color: '#0984e3', profileType: 'custom'},
    {id: 3, name: 'Audio-Primary',   vlanId: 100, color: '#00b894', profileType: 'custom'},
    {id: 4, name: 'Audio-Secondary', vlanId: 200, color: '#e17055', profileType: 'custom'},
    {id: 5, name: 'PTP',             vlanId: 300, color: '#a29bfe', profileType: 'custom'}
];

/* Everything a write has changed, per switch, keyed the way the read that has
 * to notice it is keyed. IN MEMORY AND NOWHERE ELSE: a simulated push must not
 * reach config/pushlog.json, which is the record of writes that actually landed
 * on hardware. */
const simulatedOverlay = {};
const simulatedPushes = [];

function simulatedState(switchId) {
    if (!simulatedOverlay[switchId]) {
        simulatedOverlay[switchId] = {name: null, descriptions: {}, profiles: {}, poe: {}, arpFlushed: false};
    }
    return simulatedOverlay[switchId];
}

/* FNV-1a over the seed text, then mulberry32. Two small integer generators
 * rather than Math.random, because the whole value of this file is that the
 * same switch answers the same thing twice. */
function simulatedSeed(text) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash >>> 0;
}

function simulatedRandom(seed) {
    let a = seed >>> 0;
    return function () {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/* The port groups of a model name. `M4350-44M4X4V` is 44 multi-gig, 4 of 10G
 * and 4 of 25G; `M4350-48G4XF` is 48 of 1G and 4 of 10G fibre. A row with no
 * model, or one whose suffix says nothing, gets the stated default rather than
 * an empty switch — an assumed switch with no ports draws nothing at all,
 * which is the empty window this whole path exists to end. */
function simulatedShape(row) {
    if (String(row.model || '').toUpperCase().includes('TEG-240WS') || (row.vendor === 'trendnet' && String(row.model || '').includes('240'))) {
        return [{count: 24, speed: '1G', fibre: false, poe: false, letters: 'G'}];
    }
    const suffix = String(row.model || '').split('-').slice(1).join('-');
    const groups = [];
    const pattern = /(\d+)([A-Za-z]+)/g;
    let match;
    while ((match = pattern.exec(suffix)) !== null) {
        const letters = match[2].toUpperCase();
        groups.push({
            count: Number(match[1]),
            speed: SIMULATED_SPEEDS[letters.charAt(0)] || letters,
            fibre: letters.indexOf('F') !== -1,
            poe: letters.charAt(0) === SIMULATED_POE_LETTER,
            letters: letters
        });
    }
    if (!groups.length) groups.push({count: 24, speed: '1G', fibre: false, poe: false, letters: 'G'});
    return groups;
}

/* One row per port, with everything every tab needs hung off it. Built once per
 * call and handed to whichever payload builder asked, so the ports tab, the PoE
 * tab and the port map cannot disagree about which ports are up. */
function simulatedPortRows(row) {
    const groups = simulatedShape(row);
    const random = simulatedRandom(simulatedSeed(String(row.id) + '|ports'));
    const state = simulatedState(row.id);
    const rows = [];
    let number = 0;

    groups.forEach((group, groupIndex) => {
        for (let i = 0; i < group.count; i++) {
            number += 1;
            const access = groupIndex === 0;
            // Uplinks: the first of each uplink group is patched, the rest are
            // spare. Access ports: a little under half, which is what a rack in
            // a working room looks like and is stable across reloads.
            const up = access ? random() < 0.45 : i === 0;
            const network = SIMULATED_NETWORKS[access
                ? 1 + Math.floor(random() * (SIMULATED_NETWORKS.length - 1))
                : 0];
            rows.push({
                portNum: number,
                portName: `1/0/${number}`,
                speed: group.speed,
                fibre: group.fibre,
                poeCapable: group.poe,
                up: up,
                access: access,
                network: access ? network : null,
                description: state.descriptions[number] !== undefined
                    ? state.descriptions[number]
                    : (up && access ? `sim · ${network.name} drop ${i + 1}` : ''),
                profileName: state.profiles[number] !== undefined
                    ? state.profiles[number]
                    : (access ? network.name : 'Default')
            });
        }
    });
    return rows;
}

/* A MAC in the documentation range, and an address in it. The index is the only
 * thing that varies, so the same simulated neighbour keeps the same identity
 * across a reload. */
function simulatedMac(index) {
    return '00:00:5E:00:53:' + (index % 256).toString(16).toUpperCase().padStart(2, '0');
}

function simulatedAddress(index) {
    return '192.0.2.' + (1 + (index % 254));
}

function simulatedUptime(row) {
    const random = simulatedRandom(simulatedSeed(String(row.id) + '|uptime'));
    const days = 3 + Math.floor(random() * 90);
    const hours = Math.floor(random() * 24);
    return `${days} days, ${hours} hours, 0 mins`;
}

function simulatedDeviceInfo(row) {
    const ports = simulatedPortRows(row);
    const state = simulatedState(row.id);
    const random = simulatedRandom(simulatedSeed(String(row.id) + '|health'));
    const sensors = ['MAC-A', 'MAC-B', 'PHY-1', 'System'].map((desc, i) => ({
        desc: desc,
        temp: 34 + Math.floor(random() * 18) + i,
        maxTemp: 100
    }));
    const fans = [1, 2, 3].map(n => ({
        desc: `FAN-${n}`,
        speed: 3600 + Math.floor(random() * 1800),
        dutyLevel: 30 + Math.floor(random() * 25)
    }));
    return {
        simulated: true,
        deviceInfo: {
            name: state.name || row.name || row.host || 'Assumed switch',
            mac: row.mac || simulatedMac(simulatedSeed(String(row.id)) % 256),
            poe: ports.some(p => p.poeCapable),
            details: [{
                model: row.model || 'unstated in the inventory',
                fwVer: row.firmware || '—',
                sn: row.serial || '—',
                upTime: simulatedUptime(row)
            }],
            cpu: [{usage: `${8 + Math.floor(random() * 20)}%`}],
            memory: [{usage: `${30 + Math.floor(random() * 25)}%`}],
            sensor: [{details: sensors}],
            fan: [{details: fans}]
        }
    };
}

function simulatedPortsPayload(row) {
    const rows = simulatedPortRows(row);
    return {
        simulated: true,
        switchPortConfig: {
            unit: [{
                slot: [{
                    port: rows.map(p => ({
                        id: p.portNum,
                        portNum: p.portNum,
                        portName: p.portName,
                        linkState: p.up ? 0 : 1,
                        adminState: 1,
                        linkSpeed: p.up ? p.speed : '',
                        poeIsValid: p.poeCapable ? 3 : 0,
                        switchportMode: p.access ? 0 : 1,
                        vlan: p.access
                            ? [(p.network || SIMULATED_NETWORKS[0]).vlanId]
                            : SIMULATED_NETWORKS.map(n => n.vlanId)
                    }))
                }]
            }]
        }
    };
}

function simulatedPortStatus(row) {
    const rows = simulatedPortRows(row);
    return {
        simulated: true,
        switchPortStatus: {
            rows: rows.map(p => ({
                portNum: p.portNum,
                portStr: p.portName,
                portName: p.portName,
                description: p.description,
                profileName: p.profileName,
                profileTemplate: p.access ? 'sim-template' : 'sim-uplink',
                physicalStatus: p.up ? p.speed + ' Full' : 'Down',
                speed: p.speed,
                stpMode: 'Forwarding',
                flowControl: 'Off',
                frameSize: p.fibre ? 9216 : 1518
            }))
        }
    };
}

function simulatedNeighbors(row) {
    const state = simulatedState(row.id);
    if (state.arpFlushed) return {simulated: true, lldpRemoteDevice: {rows: []}};
    const ports = simulatedPortRows(row).filter(p => p.up);
    const random = simulatedRandom(simulatedSeed(String(row.id) + '|neighbors'));
    return {
        simulated: true,
        lldpRemoteDevice: {
            rows: ports.map((p, i) => {
                const lldp = random() < 0.55;
                return {
                    port: p.portNum,
                    portNum: p.portNum,
                    portName: p.portName,
                    hostMacAddress: simulatedMac(p.portNum),
                    hostIpAddress: simulatedAddress(p.portNum),
                    hostName: `sim-node-${String(p.portNum).padStart(2, '0')}`,
                    source: lldp ? 'lldp' : 'arp',
                    remotePortId: lldp ? `eth${i % 4}` : '',
                    systemDescription: 'simulated neighbour — nothing was asked on this wire'
                };
            })
        }
    };
}

function simulatedPoe(row) {
    const state = simulatedState(row.id);
    const ports = simulatedPortRows(row).filter(p => p.poeCapable);
    if (!ports.length) return {simulated: true, poePortConfig: []};
    const random = simulatedRandom(simulatedSeed(String(row.id) + '|poe'));
    return {
        simulated: true,
        poePortConfig: ports.map(p => {
            const enabled = state.poe[p.portNum] !== undefined ? state.poe[p.portNum] : 1;
            const drawing = enabled && p.up && random() < 0.6;
            return {
                port: p.portName,
                portNum: p.portNum,
                enable: enabled,
                // 2 delivering, 1 searching, 0 disabled — the words are in
                // poe.js's statusMap and this file does not keep a second copy.
                status: !enabled ? 0 : (drawing ? 2 : 1),
                currentPower: drawing ? 400 + Math.floor(random() * 2400) : 0,
                classification: drawing ? 1 + Math.floor(random() * 4) : 0,
                powerLimit: 30000,
                priority: 1,
                powerMode: 7,
                schedule: ''
            };
        })
    };
}

function simulatedLag(row) {
    const uplinks = simulatedPortRows(row).filter(p => !p.access);
    const members = uplinks.slice(0, 2);
    const groups = [{
        groupId: 1,
        name: 'sim-ch1',
        lagMode: 3,
        members: members.map(p => p.portNum),
        memberName: members.map(p => p.portName),
        balanceMode: 3,
        vlanId: 1,
        trunkMode: true,
        staticMode: false
    }];
    for (let n = 2; n <= 4; n++) {
        groups.push({groupId: n, name: `sim-ch${n}`, lagMode: 1, members: [], memberName: []});
    }
    return {simulated: true, switchConfigLagGroup: groups};
}

/* The profile list, with the tagged/untagged port sets trunks.js walks. An
 * uplink carries every VLAN tagged; an access port is untagged in the one it
 * was assigned. */
function simulatedNetworkList(row) {
    const ports = simulatedPortRows(row);
    return SIMULATED_NETWORKS.map(net => ({
        id: net.id,
        name: net.name,
        color: net.color,
        profileType: net.profileType,
        vlans: [{
            vlanId: net.vlanId,
            ports: {
                untagged: ports.filter(p => p.access && p.profileName === net.name).map(p => p.portName),
                tagged: ports.filter(p => !p.access).map(p => p.portName)
            },
            routing: {ipAddr: 'N/A', ipMask: ''}
        }]
    }));
}

function simulatedVlans(row) {
    return {
        simulated: true,
        networks: {profileList: simulatedNetworkList(row)},
        port_status: {switchPortStatus: simulatedPortStatus(row).switchPortStatus}
    };
}

function simulatedQos(row) {
    const templates = SIMULATED_NETWORKS.map(net => ({
        name: net.name,
        color: {value: net.color},
        activation: net.id !== 5,
        custom: net.profileType === 'custom',
        description: `simulated profile for VLAN ${net.vlanId}`,
        PTP: net.name === 'PTP',
        AVB: net.name.indexOf('Audio') === 0,
        MTU: net.name.indexOf('Audio') === 0,
        multicast: {igmp: net.name.indexOf('Audio') === 0},
        LLDP: true,
        STP: net.name.indexOf('Audio') !== 0,
        qos: [
            {type: 1, codePoint: 46, priority: 5},
            {type: 1, codePoint: 34, priority: 4},
            {type: 2, priority: 5, schedulerType: 2},
            {type: 2, priority: 0, schedulerType: 1}
        ]
    }));
    return {
        simulated: true,
        profile_templates: {profile: templates},
        networks: {profileList: simulatedNetworkList(row)},
        port_status: {switchPortStatus: simulatedPortStatus(row).switchPortStatus}
    };
}

/* The one entry point apiCall uses. An action nobody built an answer for is an
 * error and says which — a simulator that returns an empty object for a
 * question it does not know is a blank tab with no explanation on it. */
function simulatedRead(row, action) {
    if (action === 'device-info') return simulatedDeviceInfo(row);
    if (action === 'ports') return simulatedPortsPayload(row);
    if (action === 'port-status') return simulatedPortStatus(row);
    if (action === 'neighbors') return simulatedNeighbors(row);
    if (action === 'poe') return simulatedPoe(row);
    if (action === 'lag') return simulatedLag(row);
    if (action === 'vlans') return simulatedVlans(row);
    if (action === 'qos') return simulatedQos(row);
    return {simulated: true, error: `the simulator has no answer for "${action}" — it is not one of the eight reads it was built for.`};
}

/* A write, applied to the overlay and to nothing else. The endpoints are the
 * four the editors push; anything else is refused by name rather than accepted
 * silently, because a push that reports success and changes nothing is worse
 * than one that says it was not understood. */
function simulatedPush(row, endpoint, data, oldValue) {
    const state = simulatedState(row.id);
    let what = '';

    if (endpoint === '/api/v1/device_name') {
        state.name = data.deviceName;
        what = `name → ${data.deviceName}`;
    } else if (endpoint === '/api/v1/swcfg_poe') {
        for (const entry of (data.poePortConfig || [])) {
            const found = simulatedPortRows(row).find(p => p.portName === entry.port || String(p.portNum) === String(entry.port));
            if (found) state.poe[found.portNum] = entry.enable ? 1 : 0;
        }
        what = 'PoE port state';
    } else if (endpoint === '/api/v1/swcfg_ports_ex') {
        for (const entry of (data.switchPortStatus?.rows || [])) {
            if (entry.description !== undefined) state.descriptions[entry.portNum] = entry.description;
            if (entry.profileName !== undefined) state.profiles[entry.portNum] = entry.profileName;
        }
        what = 'port description / profile';
    } else if (endpoint === '/api/v1/arp_table_flush') {
        state.arpFlushed = true;
        what = 'ARP table flushed';
    } else {
        return {error: `the simulator does not implement ${endpoint}. Nothing was changed, and nothing left this browser.`};
    }

    simulatedPushes.push({
        timestamp: new Date().toISOString(),
        switch_id: row.id,
        switch_host: `${row.host || 'no address'} (simulated)`,
        endpoint: endpoint,
        old_value: oldValue === undefined ? null : oldValue,
        new_value: data,
        result: 'simulated'
    });
    return {simulated: true, result: 'simulated', changed: what};
}
