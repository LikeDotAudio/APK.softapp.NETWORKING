// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Edit device name

async function editDeviceName(currentName) {
    const newName = prompt('Enter new switch name:', currentName);
    if (newName === null || newName === currentName) return;
    const result = await apiSet(currentSwitchId, '/api/v1/device_name',
        {deviceName: newName}, {deviceName: currentName},
        `Rename switch from "${currentName}" to "${newName}"`);
    if (result.error) { showPushProblem(result, 'Rename switch', () => editDeviceName(currentName)); return; }
    showStatus('Switch renamed to: ' + newName, false);
    cache = {};
    loadTab('overview');
}
