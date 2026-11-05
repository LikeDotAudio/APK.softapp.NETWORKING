// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// API call with client-side caching.
//
// THE ONE PLACE A TAB ASKS A SWITCH A QUESTION, which is why the simulator is
// wired in here and not in nine tab files. An assumed switch — one drawn from
// the committed inventory because nothing answered on /api/netgear/ — is never
// asked over HTTP: there is no server to ask, and a POST that fails is a red
// panel about hardware nobody has spoken to. It is answered by simulator.js,
// which invents what a switch would have SAID and never what it is.
//
// A LIVE ROW IS NEVER SIMULATED. If a real switch is unreachable that stays an
// error and says so, because a working-looking port map drawn over a switch
// that is actually down is the one failure this whole path must not create.
//
// THE BUS IS ASKED BEFORE THE SWITCH IS. apkaudio-netgear already logged in and
// already retained what it read; asking the switch again for a table that is
// sitting on the broker costs a netgear-cli process, a login, and — when the
// switch is off — a five-second connect timeout in front of an empty window.
// See js/bus.js for what the bus can and cannot answer, and PLAN-391.01 for the
// cost table. HTTP is never removed: it is what answers the four reads no leaf
// carries, what answers when no agent is running, and what the Refresh button
// still uses, because a human asking for NOW is not a poll.
async function apiCall(switchId, action) {
    const key = `${switchId}:${action}`;
    if (cache[key]) return cache[key];

    if (isAssumed(switchId)) {
        const simulated = simulatedRead(assumedSwitches[switchId], action);
        if (!simulated.error) cache[key] = simulated;
        return simulated;
    }

    // The bounded wait, once per switch. It resolves immediately when the shell
    // already holds a leaf for this host, which is the normal case: the shell
    // subscribes at boot and the broker replays every retained leaf then, long
    // before this window is opened.
    if (await busSettle(switchId)) {
        const held = busReadNow(switchId, action);
        if (held) {
            busNoteSource('bus', `${busHostOf(switchId)} said this ${busAgeSay(held.atMs)}`);
            cache[key] = held.data;
            return held.data;
        }
    }
    const state = busStateOf(switchId);
    busNoteSource('http', state
        ? (state.reachable
            ? `${action} is on no retained leaf`
            : `the agent cannot log into ${busHostOf(switchId)}`)
        : 'no netgear-agent is publishing this switch');

    // Never a throw into the tab: a server that is down, a reply that is an
    // HTML error page, a 5xx with no body — each is an {error, problem} the tab
    // draws through readFailure (js/utils.js), with what to do next.
    let resp;
    try {
        resp = await fetch(`${API_BASE}/switches/${switchId}/${action}`, {
            method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'
        });
    } catch (err) {
        return {error: `${API_BASE} did not answer: ${err && err.message ? err.message : err}`, problem: 'fetch_failed'};
    }
    let data;
    try { data = await resp.json(); }
    catch (err) { data = {error: `${API_BASE}/switches/…/${action} answered HTTP ${resp.status} and the reply was not JSON`, problem: 'bad_json'}; }
    if (!data || typeof data !== 'object') data = {error: `${action}: an empty reply (HTTP ${resp.status})`, problem: 'bad_json'};
    if (resp.ok === false && !data.error) data = {...data, error: `${action}: HTTP ${resp.status} ${resp.statusText || ''}`.trim(),
        problem: resp.status === 404 ? 'http_not_found' : resp.status === 403 ? 'http_forbidden' : 'http_server_error'};
    if (!data.error) cache[key] = data;
    return data;
}
