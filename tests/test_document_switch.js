// Document switch: target URL and remembered unsaved-draft choice.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, URL, Promise, Set };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'document-switch.js'), 'utf8'), context);

const storage = { data: {}, getItem(k) { return this.data[k] || null; }, setItem(k, v) { this.data[k] = String(v); } };
const noop = () => {};
const calls = [];
const api = context.window.SerapiDocumentSwitch.create({
  document: { querySelector: () => null }, window: context.window, storage,
  saveDraftNow: noop, clearDraft: noop,
  getSegments: () => [], getState: () => ({ current: 0 }),
  getCurrentDocumentUrl: () => 'https://memoq.example/projects/p/docs/d',
  getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
  taskPicker: { tasks: [], loading: false, expanded: new Set(), seq: 0 },
  rememberTaskProject: noop, waitForEngineReady: async () => true,
  cachedWorkspaceRows: () => null, clearWorkspaceForUnavailableDocument: noop,
  refreshWorkspaceFromEngine: async () => {}, closeTaskPicker: noop,
  openTaskPicker: async () => calls.push('open-picker'), toast: noop,
});
assert.strictEqual(api.targetUrl(), 'https://memoq.example/memoqweb/webpm/webtrans/online-tasks');
assert.strictEqual(api.samePath('https://a/x/', 'https://a/x'), true);
api.rememberChoice('save');
assert.strictEqual(storage.getItem('serapi:switchDocumentChoice'), 'save');
api.request();
assert.deepStrictEqual(calls, ['open-picker']);

async function testFallbackReusesMaterializedRows() {
  const refreshCalls = [];
  const remembered = [];
  let listRowsCalls = 0;
  let engineUrl = '';
  const taskPicker = {
    tasks: [{ projectGuid: 'project-fixture', documentGuid: 'document-fixture', documentName: 'Fixture' }],
    loading: false, expanded: new Set(), seq: 0,
  };
  context.rememberWorkspaceRows = (docUrl, rows, total) => remembered.push({ docUrl, rows, total });
  context.setTimeout = (fn) => { fn(); return 1; };
  context.serapiHost = {
    loadEngine: async (url) => { engineUrl = url; return { ok: true }; },
    info: async () => ({ engineUrl }),
    invokeEngineApi: async (name) => {
      assert.strictEqual(name, 'listRows');
      listRowsCalls += 1;
      if (listRowsCalls <= 8) return { ok: true, value: { ok: false } };
      return { ok: true, value: { ok: true, rows: [{ no: 1, key: 'row-fixture' }], total: 1 } };
    },
  };
  const fallbackApi = context.window.SerapiDocumentSwitch.create({
    document: { querySelector: () => null }, window: context.window, storage,
    saveDraftNow: noop, clearDraft: noop,
    getSegments: () => [], getState: () => ({ current: 0 }),
    getCurrentDocumentUrl: () => 'https://memoq.example/projects/p/docs/d',
    getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
    taskPicker,
    rememberTaskProject: noop, waitForEngineReady: async () => true,
    cachedWorkspaceRows: () => null, clearWorkspaceForUnavailableDocument: noop,
    refreshWorkspaceFromEngine: async (force, preloaded) => refreshCalls.push({ force, preloaded }),
    closeTaskPicker: noop, openTaskPicker: async () => {}, toast: noop,
  });

  await fallbackApi.openTaskDocument(0);
  assert.strictEqual(refreshCalls.length, 1);
  assert.strictEqual(refreshCalls[0].force, true);
  assert.ok(refreshCalls[0].preloaded, 'fallback rows must be passed to workspace refresh');
  assert.strictEqual(refreshCalls[0].preloaded.rows[0].key, 'row-fixture');
  assert.strictEqual(refreshCalls[0].preloaded.docUrl, engineUrl);
  assert.strictEqual(listRowsCalls, 9, 'refresh must not repeat listRows after fallback success');
  assert.strictEqual(remembered.length, 1);
  assert.strictEqual(remembered[0].rows[0].key, 'row-fixture');
  assert.strictEqual(taskPicker.loading, false);
}

testFallbackReusesMaterializedRows().then(() => {
  console.log('DOCUMENT_SWITCH_TEST: PASS');
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
