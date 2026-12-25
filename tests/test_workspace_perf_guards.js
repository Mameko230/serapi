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

// Behavior: execute the real syncTargetEditorLayout with a fake geometry that
// records every natural-height read and every height write. All reads must
// happen before the shared heights are written; a per-row read→write loop
// forced a synchronous layout for every line.
(function editorLayoutGuard() {
  const start = EDITOR.indexOf('function syncTargetEditorLayout() {');
  const end = EDITOR.indexOf('function renderVirtualEditor', start);
  assert.ok(start > 0 && end > start, 'syncTargetEditorLayout source slice is available');
  const block = EDITOR.slice(start, end);

  const events = [];
  function heightStyle(label) {
    const style = {
      _height: 'initial',
      set height(value) { events.push(['write', label, 'height', String(value)]); this._height = String(value); },
      get height() { return this._height; },
      set minHeight(value) { events.push(['write', label, 'minHeight', String(value)]); this._minHeight = String(value); },
      get minHeight() { return this._minHeight; },
    };
    return style;
  }
  function readNode(kind, index, naturalHeight) {
    const node = {
      dataset: { line: String(index) },
      style: heightStyle(kind + index),
      getBoundingClientRect() {
        events.push(['read', kind, index]);
        return { height: naturalHeight };
      },
    };
    return node;
  }
  // Natural rows 20/50/60 vs lines 30/40/70 → shared heights 36/50/70 (min 36,
  // rounded max of each pair); total editor height 156.
  const lines = [readNode('line', 0, 30), readNode('line', 1, 40), readNode('line', 2, 70)];
  const rows = [readNode('row', 0, 20), readNode('row', 1, 50), readNode('row', 2, 60)];
  const numberChildren = [0, 1, 2].map((i) => ({ style: heightStyle('number' + i) }));
  const numberStack = {
    children: numberChildren,
    _innerHTML: '',
    set innerHTML(value) { this._innerHTML = String(value); events.push(['write', 'numbers', 'innerHTML']); },
    get innerHTML() { return this._innerHTML; },
  };
  const editor = { style: heightStyle('editor') };
  const stack = { style: heightStyle('stack') };
  const pane = {
    querySelector(selector) {
      return selector === '.b-source-stack' ? stack : null;
    },
  };
  const layout = { pane, editor, lines, rows, numberStack, first: {} };
  const context = {
    console, Array, String, Number, Math, Object,
    syncTargetEditorGeometry: () => layout,
  };
  vm.createContext(context);
  vm.runInContext(block + '\ncontextSyncLayout = syncTargetEditorLayout;', context);
  context.contextSyncLayout();

  const reads = events.filter((event) => event[0] === 'read');
  assert.deepStrictEqual(reads, [
    ['read', 'line', 0], ['read', 'line', 1], ['read', 'line', 2],
    ['read', 'row', 0], ['read', 'row', 1], ['read', 'row', 2],
  ], 'every natural line/row height is read once, before any shared height is written');
  const firstRead = events.findIndex((event) => event[0] === 'read');
  const lastRead = events.map((event) => event[0]).lastIndexOf('read');
  // "auto" resets are the initial natural-measurement state; the first real
  // shared-height write is the layout read→write boundary.
  const firstSharedWrite = events.findIndex((event) => event[0] === 'write'
    && event[2] === 'height' && event[3] !== 'auto');
  assert.ok(firstSharedWrite > lastRead,
    'all natural heights are read before the first shared height write (last read ' + lastRead
    + ', first shared write ' + firstSharedWrite + ')');
  assert.ok(firstRead > 0, 'natural reads happen after the auto height reset');
  const resetWrites = events.filter((event) => event[0] === 'write' && event[2] === 'height' && event[3] === 'auto');
  assert.strictEqual(resetWrites.length, 6, 'rows and lines are reset to auto height before measuring');

  assert.strictEqual(rows[0].style._height, '36px', 'row 0 adopts the shared natural height');
  assert.strictEqual(rows[1].style._height, '50px', 'row 1 adopts the taller row/line height');
  assert.strictEqual(rows[2].style._height, '70px', 'row 2 adopts the taller line height');
  assert.strictEqual(lines[0].style._height, '36px', 'line 0 adopts the shared height');
  assert.strictEqual(lines[1].style._height, '50px', 'line 1 adopts the shared height');
  assert.strictEqual(lines[2].style._height, '70px', 'line 2 adopts the shared height');
  assert.strictEqual(editor.style._height, '156px', 'editor height sums the shared line heights');
  assert.strictEqual(stack.style._minHeight, '156px', 'the source stack reserves the taller target height');
  assert.deepStrictEqual(numberChildren.map((node) => node.style._height), ['36px', '50px', '70px'],
    'number stack rows follow the same shared heights');
  assert.ok(numberStack._innerHTML.includes('data-line="0"') && numberStack._innerHTML.includes('>01<'),
    'the line-number column is rebuilt from the live target lines');
})();

console.log('WORKSPACE_PERF_GUARDS_TEST: PASS');
