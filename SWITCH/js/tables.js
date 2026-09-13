// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Table copy/export utilities.
//
// EXPORT DEGRADES TO CSV WHEN SheetJS IS NOT THERE. The .xlsx writer is a CDN
// script, and this OS runs on benches with no route off the site — where the
// tag simply does not load and `XLSX` is undefined. Upstream that was a dead
// Export button and a ReferenceError in the console; here the same click writes
// a CSV instead, because a table a technician cannot get out of the browser is
// the failure, not the file extension.

// A CSV field: quoted always, with embedded quotes doubled. Excel and every
// spreadsheet since read this; anything cleverer breaks on a port description
// containing a comma, which is most of them.
function csvField(value) {
    return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';
}

// Hand the browser a file without a server round trip. Revoked on the next tick
// rather than immediately: Firefox needs the URL to survive the click.
function downloadBlob(filename, mime, text) {
    const url = URL.createObjectURL(new Blob([text], {type: mime}));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
}

function haveSheetJs() {
    return typeof XLSX !== 'undefined';
}

// Rows out of a <table>, header included — the shape both writers below want.
function tableRows(table) {
    return [...table.querySelectorAll('tr')].map(row =>
        [...row.querySelectorAll('th, td')].map(c =>
            c.innerText.replace(/\t/g, ' ').replace(/\n/g, ' ').trim()));
}

// One export path for both buttons: .xlsx when SheetJS loaded, .csv when not.
function writeSheet(rows, sheetName, baseName) {
    if (!rows.length) return;
    if (!haveSheetJs()) {
        downloadBlob(baseName + '.csv', 'text/csv;charset=utf-8',
                     rows.map(r => r.map(csvField).join(',')).join('\n'));
        return;
    }
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), sheetName.substring(0, 31));
    XLSX.writeFile(wb, baseName + '.xlsx');
}


function getActiveSwitchName() {
    const btn = document.querySelector('.switch-toggle.active');
    return btn ? btn.dataset.name : 'Switch';
}

function makeTimestamp() {
    const d = new Date();
    return d.getFullYear().toString() +
        String(d.getMonth()+1).padStart(2,'0') +
        String(d.getDate()).padStart(2,'0') + '_' +
        String(d.getHours()).padStart(2,'0') +
        String(d.getMinutes()).padStart(2,'0');
}

function tableToolbar(tableName) {
    const id = 'tbl_' + (++tableCounter);
    return {id, html: `<div class="table-toolbar">
        <button onclick="copyTable('${id}', this)">Copy</button>
        <button onclick="exportTable('${id}', '${tableName}')">Export</button>
    </div>`};
}

function copyTable(tableId, btn) {
    const table = document.getElementById(tableId);
    if (!table) return;
    const rows = table.querySelectorAll('tr');
    let tsv = '';
    rows.forEach(row => {
        const cells = row.querySelectorAll('th, td');
        const vals = [...cells].map(c => c.innerText.replace(/\t/g, ' ').replace(/\n/g, ' ').trim());
        tsv += vals.join('\t') + '\n';
    });
    navigator.clipboard.writeText(tsv).then(() => {
        btn.textContent = 'Copied!';
        btn.classList.add('copied');
        setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('copied'); }, 2000);
    });
}

function exportTable(tableId, tableName) {
    const table = document.getElementById(tableId);
    if (!table) return;
    const switchName = (allMode ? 'AllSwitches' : getActiveSwitchName()).replace(/[^a-zA-Z0-9_-]/g, '_');
    writeSheet(tableRows(table), tableName, `${switchName}_${tableName}_${makeTimestamp()}`);
}

// All-mode: collect all visible tables, merge with Switch Name as column 1
function collectAllTables() {
    const sections = document.querySelectorAll('#contentArea .section');
    const merged = []; // array of row arrays
    let headerDone = false;
    for (const section of sections) {
        const h2 = section.querySelector('h2');
        const switchName = h2 ? h2.childNodes[0].textContent.trim() : 'Unknown';
        const tables = section.querySelectorAll('table');
        for (const table of tables) {
            const rows = table.querySelectorAll('tr');
            rows.forEach((row, i) => {
                const cells = row.querySelectorAll('th, td');
                const vals = [...cells].map(c => c.innerText.replace(/\t/g, ' ').replace(/\n/g, ' ').trim());
                if (row.querySelector('th')) {
                    if (!headerDone) {
                        merged.push(['Switch', ...vals]);
                        headerDone = true;
                    }
                } else {
                    merged.push([switchName, ...vals]);
                }
            });
        }
    }
    return merged;
}

function copyAllTables(btn) {
    const rows = collectAllTables();
    if (!rows.length) return;
    const tsv = rows.map(r => r.join('\t')).join('\n');
    navigator.clipboard.writeText(tsv).then(() => {
        btn.textContent = 'Copied!';
        btn.classList.add('copied');
        setTimeout(() => { btn.textContent = 'Copy All'; btn.classList.remove('copied'); }, 2000);
    });
}

function exportAllTables(tabName) {
    writeSheet(collectAllTables(), tabName, `AllSwitches_${tabName}_${makeTimestamp()}`);
}

function allModeToolbar(tabName) {
    return `<div class="table-toolbar" style="margin-bottom:12px;">
        <button onclick="copyAllTables(this)">Copy All</button>
        <button onclick="exportAllTables('${tabName}')">Export All</button>
    </div>`;
}
