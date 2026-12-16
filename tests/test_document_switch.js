// Document switch: target URL, remembered choice, and E303 transition ownership.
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
  refreshWorkspaceForDocumentSwitch: async () => true,
  beginDocumentSwitch: () => true, endDocumentSwitch: noop,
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
  const begins = [];
  const ends = [];
  const remembered = [];
  let listRowsCalls = 0;
  let engineUrl = '';
  const taskPicker = {
    tasks: [{ projectGuid: 'project-fixture', documentGuid: 'document-fixture', documentName: 'Fixture', segmentsAll: 7 }],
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
    refreshWorkspaceFromEngine: async () => {},
    refreshWorkspaceForDocumentSwitch: async (target, preloaded) => {
      refreshCalls.push({ target, preloaded });
      return true;
    },
    beginDocumentSwitch: (url, total) => { begins.push({ url, total }); return true; },
    endDocumentSwitch: () => ends.push(true),
    closeTaskPicker: () => { taskPicker.loading = false; },
    openTaskPicker: async () => {}, toast: noop,
  });

  await fallbackApi.openTaskDocument(0);
  assert.strictEqual(refreshCalls.length, 1);
  assert.strictEqual(refreshCalls[0].target, engineUrl);
  assert.ok(refreshCalls[0].preloaded, 'fallback rows must be passed to workspace refresh');
  assert.strictEqual(refreshCalls[0].preloaded.rows[0].key, 'row-fixture');
  assert.strictEqual(refreshCalls[0].preloaded.docUrl, engineUrl);
  assert.strictEqual(refreshCalls[0].preloaded.total, 7, 'task total keeps a deep scaffold ready');
  assert.strictEqual(begins.length, 1);
  assert.strictEqual(begins[0].total, 7);
  assert.strictEqual(ends.length, 1, 'the switch transaction closes after the waiter resolves');
  assert.strictEqual(listRowsCalls, 9, 'refresh must not repeat listRows after fallback success');
  assert.strictEqual(remembered.length, 1);
  assert.strictEqual(remembered[0].rows[0].key, 'row-fixture');
  assert.strictEqual(taskPicker.loading, false);
}

async function testPickerWaitsForRefreshCommit() {
  let taskPickerClosed = 0;
  let ended = 0;
  let engineApiCalls = 0;
  let releaseRefresh = null;
  let refreshStarted = null;
  const refreshStartedPromise = new Promise((resolve) => { refreshStarted = resolve; });
  const refreshPromise = new Promise((resolve) => { releaseRefresh = resolve; });
  const targetUrl = 'https://memoq.example/memoqweb/editor/projects/project-fixture/docs/document-fixture';
  const taskPicker = {
    tasks: [{ projectGuid: 'project-fixture', documentGuid: 'document-fixture', documentName: 'Fixture', segmentsAll: 1 }],
    loading: false, expanded: new Set(), seq: 0,
  };
  context.serapiHost = {
    loadEngine: async () => ({ ok: true }),
    info: async () => ({ engineUrl: targetUrl }),
    invokeEngineApi: async () => {
      engineApiCalls += 1;
      return { ok: true, value: { ok: true, rows: [{ no: 1, key: 'row-fixture' }], total: 1 } };
    },
  };
  const waitApi = context.window.SerapiDocumentSwitch.create({
    document: { querySelector: () => null }, window: context.window, storage,
    saveDraftNow: noop, clearDraft: noop,
    getSegments: () => [], getState: () => ({ current: 0 }),
    getCurrentDocumentUrl: () => targetUrl,
    getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
    taskPicker,
    rememberTaskProject: noop, waitForEngineReady: async () => true,
    cachedWorkspaceRows: () => ({ rows: [{ no: 1, key: 'row-fixture' }], total: 1 }),
    clearWorkspaceForUnavailableDocument: noop,
    refreshWorkspaceFromEngine: async () => {},
    refreshWorkspaceForDocumentSwitch: async () => {
      refreshStarted();
      return refreshPromise;
    },
    beginDocumentSwitch: () => true,
    endDocumentSwitch: () => { ended += 1; },
    closeTaskPicker: () => { taskPickerClosed += 1; taskPicker.loading = false; },
    openTaskPicker: async () => {}, toast: noop,
  });

  const opening = waitApi.openTaskDocument(0);
  await refreshStartedPromise;
  assert.strictEqual(taskPickerClosed, 0, 'picker must stay open while the transaction is pending');
  assert.strictEqual(ended, 0, 'transaction must not end before refresh commits');
  assert.strictEqual(engineApiCalls, 0,
    'an already-installed target must not repeat listRows before the restore waiter');
  releaseRefresh(true);
  await opening;
  assert.strictEqual(taskPickerClosed, 1, 'picker closes only after the transaction completes');
  assert.strictEqual(ended, 1, 'transaction ends after the picker is released');
}

async function testPickerStaysOpenOnFailure() {
  let taskPickerClosed = 0;
  let ended = 0;
  const targetUrl = 'https://memoq.example/memoqweb/editor/projects/project-fixture/docs/document-fixture';
  const taskPicker = {
    tasks: [{ projectGuid: 'project-fixture', documentGuid: 'document-fixture', documentName: 'Fixture', segmentsAll: 1 }],
    loading: false, expanded: new Set(), seq: 0,
  };
  context.serapiHost = {
    loadEngine: async () => ({ ok: true }),
    info: async () => ({ engineUrl: targetUrl }),
    invokeEngineApi: async () => { throw new Error('should not be called'); },
  };
  const failureApi = context.window.SerapiDocumentSwitch.create({
    document: { querySelector: () => null }, window: context.window, storage,
    saveDraftNow: noop, clearDraft: noop,
    getSegments: () => [], getState: () => ({ current: 0 }),
    getCurrentDocumentUrl: () => targetUrl,
    getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
    taskPicker,
    rememberTaskProject: noop, waitForEngineReady: async () => true,
    cachedWorkspaceRows: () => null, clearWorkspaceForUnavailableDocument: noop,
    refreshWorkspaceFromEngine: async () => {},
    refreshWorkspaceForDocumentSwitch: async () => false,
    beginDocumentSwitch: () => true,
    endDocumentSwitch: () => { ended += 1; },
    closeTaskPicker: () => { taskPickerClosed += 1; taskPicker.loading = false; },
    openTaskPicker: async () => {}, toast: noop,
  });

  await failureApi.openTaskDocument(0);
  assert.strictEqual(taskPickerClosed, 0,
    'a failed/timed-out transaction must not expose the old workspace as committed');
  assert.strictEqual(ended, 1, 'the failed transaction still releases its lock');
  assert.strictEqual(taskPicker.loading, false, 'the picker becomes retryable after failure');
}

(async () => {
  await testFallbackReusesMaterializedRows();
  await testPickerWaitsForRefreshCommit();
  await testPickerStaysOpenOnFailure();
  console.log('DOCUMENT_SWITCH_TEST: PASS');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
