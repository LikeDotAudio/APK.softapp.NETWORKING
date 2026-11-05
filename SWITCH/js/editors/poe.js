// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Toggle PoE on/off per port

async function togglePoe(port, enable) {
    const action = enable ? 'Enable' : 'Disable';
    const result = await apiSet(currentSwitchId, '/api/v1/swcfg_poe',
        {poePortConfig: [{port: port, enable: enable}]},
        {poePortConfig: [{port: port, enable: enable ? 0 : 1}]},
        `${action} PoE on port ${port}`);
    if (result.error) { showPushProblem(result, `${action} PoE on port ${port}`, () => togglePoe(port, enable)); return; }
    showStatus(`PoE ${enable ? 'enabled' : 'disabled'} on port ${port}`, false);
    delete cache[currentSwitchId + ':poe'];
    loadTab('poe');
}
