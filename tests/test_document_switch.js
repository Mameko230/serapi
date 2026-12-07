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
  draftTimers: new Map(), draftLinesFromDom: () => [], buildTargetTokensFromDom: () => [],
  saveDraft: noop, clearDraft: noop,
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
console.log('DOCUMENT_SWITCH_TEST: PASS');
