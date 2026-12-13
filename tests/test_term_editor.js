// Term editor normalizes errors and keeps successful mutations local.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'term-editor.js'), 'utf8');
const context = { window: {}, console, JSON, Array, String, Object, Number, Promise };
vm.createContext(context);
vm.runInContext(source, context);
let hidden = false;
let mutations = 0;
let workspaceRefreshes = 0;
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
  afterTermMutation() { mutations += 1; },
  refreshWorkspaceFromEngine() { workspaceRefreshes += 1; },
});
assert.strictEqual(V.errorText('term already exists'), '术语已存在');
assert.strictEqual(V.errorText('already present'), '术语已存在');
assert.ok(V.errorText('boom').startsWith('添加失败：'));
(async () => {
  await V.handleEvent({ type: 'term-quick-result', data: { ok: true, tbName: 'synthetic-tb' } });
  assert.strictEqual(mutations, 1);
  assert.strictEqual(workspaceRefreshes, 0, 'term success must not rebuild the workspace');
  assert.ok(!source.includes('refreshWorkspaceFromEngine'),
    'add/edit/quick-add/delete must share local-only mutation wiring');
  V.close();
  assert.strictEqual(hidden, true);
  console.log('TERM_EDITOR_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
