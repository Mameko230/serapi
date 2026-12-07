// Term editor exposes its duplicate-error normalization and closes cleanly.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Number };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'term-editor.js'), 'utf8'), context);
let hidden = false;
const V = context.window.SerapiTermEditor.create({
  document: {
    querySelector(sel) { return sel === '#termOverlay' ? { hidden, set hidden(v) { hidden = v; } } : null; },
  },
  esc: (v) => String(v),
  toast() {},
  state: { current: 0 },
  nextTermReq: () => 1,
  termBaseDisplayName: () => '',
  readQuickTermMemory: () => null,
  rememberQuickTerm() {},
  selectedTextIn: () => '',
  paneSelectionMemory: {},
  getSegments: () => [],
  getHits: () => [],
  setHits() {},
  getTermBaseNames: () => ({}),
  getTbDetailPending: () => new Map(),
  getTermDeletePending: () => null,
  setTermDeletePending() {},
  selectHits: () => [],
  renderHits() {},
  renderHitDetail() {},
  scheduleTermHighlights() {},
  clearPaneSelections() {},
  afterTermMutation() {},
  refreshWorkspaceFromEngine() {},
});
assert.strictEqual(V.errorText('term already exists'), '术语已存在');
assert.strictEqual(V.errorText('already present'), '术语已存在');
assert.ok(V.errorText('boom').startsWith('添加失败：'));
V.close();
assert.strictEqual(hidden, true);
console.log('TERM_EDITOR_TEST: PASS');
