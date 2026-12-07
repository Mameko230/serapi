// Assets panel extraction: history persistence, import merge and refresh.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Set, Promise };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'assets-panel.js'), 'utf8'), context);

const storage = { data: {}, getItem(k) { return this.data[k] === undefined ? null : this.data[k]; }, setItem(k, v) { this.data[k] = String(v); } };
const calls = [];
const core = {
  normalizeImported: () => [{ term: 'beta', translations: [{ text: 'B' }] }],
  mergeImported: (entries) => entries.concat([{ term: 'gamma', translations: [{ text: 'G' }] }]),
  sanitize: () => [],
};
const api = context.window.SerapiAssetsPanel.create({
  document: { querySelector: () => null, createElement: () => ({ click() {}, remove() {} }), body: { appendChild() {} } },
  storage,
  getAssetsCore: () => core,
  toast: (msg) => calls.push(['toast', msg]),
  appConfirm: async () => true,
  esc: (s) => String(s),
  openCapture: () => calls.push(['capture']),
});
api.rememberQuery('alpha');
assert.ok(String(storage.getItem('serapi:assetHistory')).includes('alpha'));

return (async () => {
  await api.importFromFile({ size: 10, name: 'x.json', type: 'application/json', text: async () => '{"entries":[]}' });
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).includes('导入')));
  console.log('ASSETS_PANEL_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
