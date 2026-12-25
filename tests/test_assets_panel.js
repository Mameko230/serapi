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
const syncCalls = [];
const normalizeCalls = [];
const mergeCalls = [];
const removedTerms = [];
let panelEntries = [];
let dom = {};
let confirmResult = true;
let normalizeResult = [{ term: 'beta', translations: [{ text: 'B' }] }];
let mergeSucceeds = true;
const core = {
  normalizeImported: (raw) => { normalizeCalls.push(raw); return normalizeResult; },
  mergeImported: (entries) => {
    mergeCalls.push(entries);
    return mergeSucceeds ? entries.concat([{ term: 'gamma', translations: [{ text: 'G' }] }]) : null;
  },
  sanitize: () => panelEntries,
  remove: (term) => {
    removedTerms.push(term);
    panelEntries = panelEntries.filter((entry) => String(entry.term) !== String(term));
    return panelEntries;
  },
};
const api = context.window.SerapiAssetsPanel.create({
  document: { querySelector: (sel) => dom[sel] || null, createElement: () => ({ click() {}, remove() {} }), body: { appendChild() {} } },
  storage,
  getAssetsCore: () => core,
  toast: (msg) => calls.push(['toast', msg]),
  appConfirm: async () => confirmResult,
  esc: (s) => String(s),
  openCapture: () => calls.push(['capture']),
  syncPersonalLibrary: () => { syncCalls.push('sync'); return Promise.resolve(true); },
});
api.rememberQuery('alpha');
assert.ok(String(storage.getItem('serapi:assetHistory')).includes('alpha'));

return (async () => {
  await api.importFromFile({ size: 10, name: 'x.json', type: 'application/json', text: async () => '{"entries":[]}' });
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).includes('导入')));
  assert.strictEqual(mergeCalls.length, 1, 'a valid JSON import merges the normalized entries');
  assert.strictEqual(mergeCalls[0][0].term, 'beta', 'the import merges the normalized entries');
  assert.strictEqual(syncCalls.length, 1, 'a successful import mirrors the updated personal library');

  // Invalid / non-JSON inputs must be rejected before merging or confirming:
  // a malformed personal-assets file must never write or overwrite the library.
  let textReads = 0;
  const resetCalls = () => { calls.length = 0; normalizeCalls.length = 0; mergeCalls.length = 0; syncCalls.length = 0; textReads = 0; };
  const readText = async (value) => { textReads += 1; return value; };

  resetCalls();
  await api.importFromFile({ size: 10, name: 'terms.txt', type: 'text/plain', text: () => readText('anything') });
  assert.strictEqual(textReads, 0, 'a non-JSON extension/type is rejected without reading the file');
  assert.strictEqual(normalizeCalls.length, 0, 'a non-JSON file is never normalized');
  assert.strictEqual(mergeCalls.length, 0, 'a non-JSON file is never merged');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).includes('JSON')),
    'the non-JSON rejection explains that only Serapi JSON is accepted');

  resetCalls();
  await api.importFromFile({ size: 10, name: 'broken.json', type: 'application/json', text: () => readText('{not valid json') });
  assert.strictEqual(textReads, 1);
  assert.strictEqual(normalizeCalls.length, 0, 'malformed JSON is rejected before normalization');
  assert.strictEqual(mergeCalls.length, 0, 'malformed JSON is never merged');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).includes('JSON')),
    'malformed JSON reports a format error without echoing parser bytes');
  assert.ok(!calls.some((c) => c[0] === 'toast' && String(c[1]).includes('not valid')),
    'parser-internal text is not leaked to the user');

  resetCalls();
  await api.importFromFile({ size: 10, name: 'text.json', type: 'application/json', text: () => readText('hello world') });
  assert.strictEqual(normalizeCalls.length, 0, 'a non-object JSON body is rejected before normalization');
  assert.strictEqual(mergeCalls.length, 0);

  resetCalls();
  normalizeResult = [];
  await api.importFromFile({ size: 10, name: 'empty.json', type: 'application/json', text: () => readText('{"entries":[]}') });
  assert.strictEqual(normalizeCalls.length, 1, 'an empty JSON bundle is normalized to detect zero entries');
  assert.strictEqual(mergeCalls.length, 0, 'an empty import must not overwrite/merge existing entries');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).includes('没有可导入')),
    'an empty import explains that no term + translations entry was found');
  normalizeResult = [{ term: 'beta', translations: [{ text: 'B' }] }];

  resetCalls();
  confirmResult = false;
  await api.importFromFile({ size: 10, name: 'cancel.json', type: 'application/json', text: () => readText('{"entries":[]}') });
  assert.strictEqual(normalizeCalls.length, 1);
  assert.strictEqual(mergeCalls.length, 0, 'declining the confirm dialog must not merge anything');
  assert.ok(!calls.some((c) => c[0] === 'toast' && String(c[1]).includes('已导入')),
    'declining the confirm dialog does not claim an import succeeded');
  confirmResult = true;

  resetCalls();
  await api.importFromFile({ size: 6 * 1024 * 1024, name: 'huge.json', type: 'application/json', text: () => readText('{"entries":[]}') });
  assert.strictEqual(textReads, 0, 'an oversized import is rejected before reading the file');
  assert.strictEqual(mergeCalls.length, 0);
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).includes('5MB')),
    'an oversized import reports the 5MB limit');

  resetCalls();
  mergeSucceeds = false;
  await api.importFromFile({ size: 10, name: 'fail.json', type: 'application/json', text: () => readText('{"entries":[]}') });
  assert.strictEqual(mergeCalls.length, 1, 'a merge attempt persisted the normalized entries');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).includes('保存失败')),
    'a failed local save reports the storage failure instead of a success toast');
  assert.ok(!calls.some((c) => c[0] === 'toast' && String(c[1]).includes('已导入')),
    'a failed local save must not claim the import succeeded');
  assert.strictEqual(syncCalls.length, 0, 'a failed import does not mirror the library');
  mergeSucceeds = true;

  // E396: deleting from the panel must use the core owner (not an undefined
  // localStorage key) and mirror the remaining library.
  resetCalls();
  panelEntries = [
    { term: 'alpha', status: '已验证', translations: [{ text: 'A' }] },
    { term: 'beta', translations: [{ text: 'B' }] },
  ];
  const delButtons = [];
  const listEl = {
    _html: '',
    set innerHTML(value) { this._html = String(value); },
    get innerHTML() { return this._html; },
    querySelectorAll(selector) {
      if (selector !== '.asset-del') return [];
      return panelEntries.map((entry, index) => {
        const button = {
          dataset: { delete: String(index) },
          handlers: {},
          addEventListener(type, handler) { this.handlers[type] = handler; },
          fire(type, event) { (this.handlers[type] || [])(event || { stopPropagation() {} }); },
        };
        delButtons.push(button);
        return button;
      });
    },
  };
  const detailEl = { innerHTML: '' };
  dom = { '#assetsList': listEl, '#assetsDetail': detailEl };
  api.render();
  assert.ok(listEl.innerHTML.includes('alpha') && listEl.innerHTML.includes('beta'),
    'the panel renders the personal entries before delete');
  assert.ok(detailEl.innerHTML.includes('asset-status-pill is-verified') && detailEl.innerHTML.includes('已验证'),
    'the selected entry status renders as a pill separate from the definition');
  delButtons[1].fire('click', { stopPropagation() {} });
  assert.deepStrictEqual(removedTerms, ['beta'], 'panel delete removes the selected entry through the core owner');
  assert.strictEqual(syncCalls.length, 1, 'panel delete mirrors the updated library to the sidecar');
  assert.ok(listEl.innerHTML.includes('alpha') && !listEl.innerHTML.includes('beta'),
    'the panel re-renders without the deleted entry');
  console.log('ASSETS_PANEL_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
