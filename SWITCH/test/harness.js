// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
// Loads the page's classic <script> files into one vm context, in index.html's
// order, with a stub DOM and a stub fetch — so a test asks the page's own
// functions, not a copy of them. Values cross back through JSON (vm objects
// carry the vm's prototypes).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SWITCH = path.join(__dirname, '..');
const FIXTURES = path.join(__dirname, 'fixtures');
const fixture = (name) => JSON.parse(fs.readFileSync(path.join(FIXTURES, name), 'utf8'));

function load(files, { parentOS = null, fetch = null, toggles = [] } = {}) {
    const calls = [];
    const el = () => ({ textContent: '', title: '', innerHTML: '', dataset: {}, style: {}, classList: { add() {}, remove() {}, toggle() {} } });
    const context = {
        console, Date, Math, JSON, Promise, Object, Array, String, Number, Boolean, Map, Set, RegExp, Error, URLSearchParams,
        setTimeout, clearTimeout, setInterval, clearInterval,
        CSS: { escape: (s) => String(s) },
        location: { search: '', protocol: 'http:', hostname: '127.0.0.1' },
        document: {
            getElementById: () => el(),
            querySelector: (sel) => {
                const m = /data-id="([^"]*)"/.exec(sel);
                const row = m && toggles.find(t => t.id === m[1]);
                return row ? { dataset: { host: row.host } } : null;
            },
            querySelectorAll: () => [],
            createElement: () => el(),
            addEventListener() {}
        },
        fetch: async (url, opts) => {
            calls.push({ url, method: (opts && opts.method) || 'GET', body: opts && opts.body });
            if (fetch) return fetch(url, opts);
            return { ok: false, status: 599, json: async () => ({ error: 'no server in a test' }), text: async () => 'no server in a test' };
        }
    };
    context.window = context;
    context.parent = parentOS ? { OS: parentOS } : context;
    vm.createContext(context);
    for (const file of files) {
        vm.runInContext(fs.readFileSync(path.join(SWITCH, file), 'utf8'), context, { filename: file });
    }
    return {
        calls,
        exec: (code) => vm.runInContext(code, context),
        run: (code) => { const out = vm.runInContext(`JSON.stringify(${code})`, context); return out === undefined ? undefined : JSON.parse(out); },
        runAsync: async (code) => JSON.parse(await vm.runInContext(`(async () => JSON.stringify(await (${code})))()`, context))
    };
}

module.exports = { load, fixture, SWITCH };
