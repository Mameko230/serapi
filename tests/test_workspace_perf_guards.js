// Whole-app performance guards for document switch and preview context.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const EDITOR = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-render.js'), 'utf8');

// Behavior: virtual document-switch ordering (old virtual window kept until
// the replacement snapshot installs, virtual URL cleared during the await,
// total/scroll reset after the swap, progress refresh, no old local-edit
// restore, virtual URL gate) is asserted by
// tests/test_engine_generation_guards.js:documentSwitchOrdersVirtualResetAndSkipsOldEditRestore
// and :virtualBlockLoadsRequireMatchingDocumentUrl.
//
// Behavior: filter preflight/run superseded runs cannot revive or write state,
// and merged live rows are copies rather than corpus aliases, are asserted by
// tests/test_filter_run.js (superseded preflight, superseded load, live-row
// alias cases).

// applyPreviewContext must be O(rows + segments), not rows × segments, and must
// keep only the compact fields the workspace reads.
(function previewContextGuard() {
  const start = APP.indexOf('function applyPreviewContext(rows, sourceMeta) {');
  const end = APP.indexOf('const contextGate', start);
  const source = start >= 0 && end > start ? APP.slice(start, end) : '';
  assert.ok(source, 'applyPreviewContext function is available to execute in the behavior harness');
  const segments = Array.from({ length: 80 }, (_, i) => ({
    no: i + 1, key: 'k' + (i + 1), maxLen: 0, speaker: '', previewTextLines: [],
  }));
  segments.find = () => { throw new Error('O(N^2) segments.find must not be called'); };
  const previewRows = {};
  let infoCalls = 0;
  let contextCalls = 0;
  const context = {
    segments, previewRows, state: { current: 0 }, Number, Array, Map, console,
    engineSync: { getDocumentGeneration: () => 7 },
    renderSegmentInfoExtras: () => { infoCalls += 1; },
    renderContext: () => { contextCalls += 1; },
  };
  vm.createContext(context);
  vm.runInContext(source + '\ncontextApply = applyPreviewContext;', context);
  const rows = Array.from({ length: 80 }, (_, i) => ({
    rowNo: i + 1, maxLen: i === 0 ? 40 : 0, speaker: 'speaker-' + i,
    previewTextLines: [{ label: '字数上限', value: String(i) }],
    extras: [{ label: 'speaker', value: 'not-retained' }], src: 'do-not-retain', tgt: 'do-not-retain',
  }));
  rows.push({ rowNo: 999, maxLen: 1 }, { rowNo: 'bad', maxLen: 2 }, null);
  context.contextApply(rows);
  assert.strictEqual(infoCalls, 1);
  assert.strictEqual(contextCalls, 1);
  assert.strictEqual(Object.keys(previewRows).length, 80);
  assert.strictEqual(previewRows[1].maxLen, 40);
  assert.strictEqual(previewRows[1].speaker, undefined, 'speaker is applied to seg, not retained twice');
  assert.strictEqual(previewRows[1].extras, undefined, 'preview extras are not retained');
  assert.strictEqual(previewRows[1].src, undefined);
  assert.strictEqual(previewRows[1].tgt, undefined);
  assert.strictEqual(segments[0].maxLen, 40);
  assert.strictEqual(segments[0].speaker, 'speaker-0');
  assert.strictEqual(segments[0].previewTextLines.length, 1);
  assert.strictEqual(segments[2].maxLen, 0, 'falsy maxLen leaves the existing value untouched');
  assert.strictEqual(context.contextApply([{ rowNo: 1, maxLen: 999 }], { token: '6:1' }), false,
    'a preview push from an old document generation is rejected');
  assert.strictEqual(previewRows[1].maxLen, 40, 'stale preview push does not mutate current rows');
  assert.strictEqual(context.contextApply([{ rowNo: 1, maxLen: 41 }], { token: '7:1' }), undefined);
  assert.strictEqual(previewRows[1].maxLen, 41, 'current-generation preview push still applies');
})();

// Target-line geometry must read natural heights in one batch, then write all
// heights. A per-row read→write loop forced a synchronous layout for every line.
(function editorLayoutGuard() {
  const start = EDITOR.indexOf('function syncTargetEditorLayout() {');
  const end = EDITOR.indexOf('function renderVirtualEditor', start);
  assert.ok(start > 0 && end > start);
  const block = EDITOR.slice(start, end);
  const readPos = block.indexOf('const lineHeights = lines.map');
  const writePos = block.indexOf('.style.height = heights[index]');
  assert.ok(readPos > 0 && writePos > readPos, 'all natural line heights are read before shared-height writes');
  assert.ok(block.includes('const rowHeights = rows.map'), 'both row and target-line heights are batched');
})();

console.log('WORKSPACE_PERF_GUARDS_TEST: PASS');
