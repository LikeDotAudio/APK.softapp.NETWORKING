// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// The ? help (F1): what this page reads, writes and lets you control, and the
// problems it can run into. Drawn by APKSoftapp.describe (vendor/apk-softapp).
if (window.APKSoftapp) APKSoftapp.describe({
    name: 'Network Switch',
    does: 'Reads managed switches (ports, neighbours, PoE, LAG, VLANs, trunks, QoS, MIB) and pushes changes to them, each one confirmed first.',
    inputs: [
        {name: 'Switch inventory', from: `${API_BASE}/switches (the bench server)`, kind: 'http'},
        {name: 'Committed inventory', from: `${ASSUMED_INVENTORY} — used when the server does not answer; drawn as assumed`, kind: 'file'},
        {name: 'Interface candidates', from: '/api/network/candidates — when there is no inventory at all', kind: 'http'},
        {name: 'Retained switch tables', from: 'apkaudio-netgear, through the shell store (no MQTT in this page)', kind: 'bus',
            topic: 'APK.audio/System/Protocols/netgear/Device/{host}/…'},
        {name: 'Live switch reads', from: `${API_BASE}/switches/<key>/<table> — what the bus does not carry, and Refresh`, kind: 'http'},
        {name: 'MIB schema and values', from: `${SNMP_BASE}api/schema, api/config, api/walk (PLUGIN.SNMP)`, kind: 'http'},
        {name: 'Push logs', from: `${SNMP_BASE}api/pushlog and the vendor push log`, kind: 'http'},
    ],
    outputs: [
        {name: 'Switch changes (name, port description/profile, PoE, ARP flush)', to: `${API_BASE}/switches/<key>/set, after the PUSH confirm`, kind: 'http'},
        {name: 'MIB setting', to: `${SNMP_BASE}api/set, after a confirm; the switch's read-back is shown`, kind: 'http'},
        {name: 'Inventory rows', to: `${API_BASE}/switches (+ Add / Remove; the server writes the file)`, kind: 'http'},
        {name: 'Table export', to: 'a .csv or .xlsx download of any table', kind: 'file'},
    ],
    controls: [
        {name: 'Switch buttons (top bar)', how: 'pick the switch every tab reads; All Switches shows each one in turn'},
        {name: 'Sidebar', how: 'pick the view: Visualize, Ports, Neighbors, PoE, LAG, VLANs, Trunks, QoS, MIB, Push Log, Manage, Status'},
        {name: 'Refresh / Auto-refresh', how: 'ask the switch again now, or keep the view current'},
        {name: 'Search', how: 'find an IP, MAC, VLAN or port across switches (Enter)'},
        {name: 'Edit buttons in a tab', how: 'open a change; PUSH sends it, Cancel drops it'},
        {name: '+ Add', how: 'add a switch to the inventory (Host/IP is required)'},
    ],
    problems: ['fetch_failed', 'bad_json', 'device_unreachable', 'plugin_down', 'control_rejected', 'publish_failed', 'save_failed', 'bad_input'],
});
