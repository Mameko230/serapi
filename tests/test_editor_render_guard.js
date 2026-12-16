// E299: render-before-reconcile must not treat a stale DOM (another segment or
// an intentionally changed model) as user input. Regression guard for the E297
// invariant that let previous-row text leak into the next segment on auto-advance
// and rolled back programmatic edits such as Enter line splits.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const makeElement = (text = '') => ({
  textContent: text,
  innerHTML: '',
  scrollTop: 0,
  style: {},
});

const elements = {
  '#editorRow': makeElement(),
  '#editorKey': makeElement(''),
  '#codePane': makeElement(),
  '#targetState': makeElement(),
  '#statusNote': makeElement(),
  '#statusCurrent': makeElement(),
  '#railId': makeElement(),
};

const inside = { closest: (selector) => (selector === '#codePane' ? inside : null) };
const outside = { closest: () => null };
const selection = {
  rangeCount: 1,
  anchorNode: outside,
  isCollapsed: true,
};
const calls = [];
let composing = false;

const segA = { key: 'K1', no: 1, tgt: 'A', tgtLines: ['A'], tgtRuns: [[]], srcRuns: [[]], src: 'S1' };
const segB = { key: 'K2', no: 2, tgt: 'B', tgtLines: ['B'], tgtRuns: [[]], srcRuns: [[]], src: 'S2' };
const segments = [segA, segB];
const state = { current: 0, currentLine: 0, editorRenderSeq: 0 };

const deps = {
  document: null,
  $: (selector) => elements[selector] || makeElement(),
  $$: () => [],
  state,
  PERF_ON: false,
  perfAdd: () => {},
  editorInput: {
    reconcile: (seg) => calls.push(`reconcile:${seg.key}`),
    isComposing: () => composing,
  },
  esc: (value) => String(value),
  tagWritePlan: { locateSourceRuns: (runs) => runs || [] },
  f3PairInfoFromRuns: () => ({}),
  runsFor: (seg, side) => (side === 'src'
    ? [[{ t: 'text', v: String(seg.src || '') }]]
    : [[{ t: 'text', v: String(seg.tgt || '') }]]),
  sourceTokensFromRuns: () => [],
  renderRuns: () => 'TEXT',
  applyLimitSnapshot: () => {},
  applyQaFocus: () => {},
  caretTextOffset: () => 0,
  computeLimitSnapshot: () => ({}),
  focusTargetLine: () => {},
  focusTargetLineAtX: () => {},
  isProjectNewlineToken: () => false,
  markTargetLine: () => {},
  placeCaretInTarget: () => {},
  renderSegmentInfoExtras: () => {},
  scheduleTermHighlights: () => {},
  targetElementOf: () => null,
  targetStateText: () => 'draft',
  updateSplitHandle: () => {},
  statusLabel: () => 'edited',
  getSegments: () => segments,
  getQaFocus: () => null,
  getDocumentRowTotal: () => segments.length,
};

const context = {
  window: {},
  console,
  WeakMap,
  NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 },
  performance: { now: () => 0 },
  requestAnimationFrame: () => 0,
};
context.window = context;
context.getSelection = () => selection;
context.document = {
  activeElement: outside,
  getSelection: () => selection,
  querySelector: (selector) => elements[selector] || null,
  querySelectorAll: () => [],
};
deps.document = context.document;

vm.createContext(context);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-render.js'), 'utf8'),
  context,
);
const api = context.window.SerapiEditorRender.create(deps);

function setCustody(value) {
  context.document.activeElement = value;
  selection.anchorNode = value;
}
function setEditorKey(key) {
  elements['#editorKey'].textContent = key;
}
function reset() {
  calls.length = 0;
  composing = false;
  setCustody(outside);
}

// Initial render establishes the baseline and DOM identity for seg A.
reset();
setEditorKey('');
api.renderEditor(segA);
assert.deepStrictEqual(calls, [], 'first render cannot adopt a DOM from nowhere');
assert.strictEqual(elements['#editorKey'].textContent, 'K1');

// E297 behavior retained: same segment, model unchanged, editor still owns the
// DOM -> DOM-only user text must be adopted before rendering.
reset();
setEditorKey('K1');
setCustody(inside);
api.renderEditor(segA);
assert.deepStrictEqual(calls, ['reconcile:K1'], 'DOM-only edits still reconcile');

// Programmatic model change since the last render (e.g. Enter line split) is
// authoritative; stale DOM must not roll the model back.
segA.tgt = 'A B';
segA.tgtLines = ['A', 'B'];
reset();
setEditorKey('K1');
setCustody(inside);
api.renderEditor(segA);
assert.deepStrictEqual(calls, [], 'model-authoritative render must not adopt stale DOM');
assert.strictEqual(elements['#codePane'].innerHTML.includes('target-text'), true);

// Cross-segment auto-advance / switch: the old segment's DOM sits under
// #editorKey=K1 while rendering seg B. It must never be reconciled into seg B.
reset();
setEditorKey('K2');
api.renderEditor(segB); // establish seg B's rendered baseline without custody
reset();
state.current = 1;
setEditorKey('K1'); // old DOM still belongs to seg A
setCustody(inside);
api.renderEditor(segB);
assert.deepStrictEqual(calls, [], 'previous-segment DOM must not be adopted into next segment');

console.log('EDITOR_RENDER_GUARD_TEST: PASS');
