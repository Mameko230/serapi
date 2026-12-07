// Personal asset model: local storage, lookup, import normalization, export.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Set };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'assets-core.js'), 'utf8'), context);
const storage = {
  data: {},
  getItem(key) { return this.data[key] === undefined ? null : this.data[key]; },
  setItem(key, value) { this.data[key] = String(value); },
};
const core = context.window.SerapiAssetsCore.create({ storage, key: 'serapi:personal' });

assert.deepStrictEqual(core.entries(), []);
assert.strictEqual(core.save({ term: 'alpha', translation: 'A' }), true);
assert.strictEqual(core.save({ term: 'alpha', translation: 'A2', note: 'n' }), true);
assert.strictEqual(core.entries().length, 1);
assert.strictEqual(core.entries()[0].translations[0].text, 'A2');
assert.strictEqual(JSON.stringify(core.lookup('alpha')), JSON.stringify({ word: 'alpha', name: '个人词库（本机）', entry: 'A2' }));
assert.strictEqual(core.lookup('missing'), null);
assert.strictEqual(core.sanitize().length, 1);
assert.strictEqual(core.update('alpha', { translation: 'A3', note: 'n3' }), true);
assert.strictEqual(core.entries()[0].translations[0].text, 'A3');
assert.strictEqual(core.update('missing', { translation: 'x' }), false);
const merged = core.mergeImported([
  { term: 'beta', translations: [{ text: 'B' }] },
  { term: 'alpha', translations: [{ text: 'AX' }] },
]);
assert.ok(Array.isArray(merged));
assert.strictEqual(merged.length, 2);
assert.ok(merged.find((entry) => entry.term === 'alpha').translations.some((tr) => tr.text === 'AX'));
assert.strictEqual(core.remove('beta').length, 1);
assert.deepStrictEqual(core.entries().map((entry) => entry.term), ['alpha']);

const payload = core.exportPayload();
assert.strictEqual(payload.format, 'serapi-personal-assets');
assert.strictEqual(payload.entries.length, 1);
assert.strictEqual(payload.entries[0].term, 'alpha');

const imported = core.normalizeImported({
  entries: [
    { term: 'beta', translations: [{ text: 'B' }] },
    { term: 'beta', translations: [{ text: 'B2' }] },
    { term: '', translations: [{ text: 'ignored' }] },
  ],
});
assert.strictEqual(imported.length, 1);
assert.strictEqual(imported[0].term, 'beta');
assert.throws(() => core.normalizeImported({ nope: true }), /个人资产 JSON/);
console.log('ASSETS_CORE_TEST: PASS');
