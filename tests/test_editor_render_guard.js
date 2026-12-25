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
  querySelectorAll: () => [],
  querySelector: () => null,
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
const focusCalls = [];
let composing = false;

const segA = { key: 'K1', no: 1, tgt: 'A', tgtLines: ['A'], tgtRuns: [[]], srcRuns: [[]], src: 'S1' };
const segB = { key: 'K2', no: 2, tgt: 'B', tgtLines: ['B'], tgtRuns: [[]], srcRuns: [[]], src: 'S2' };
const segments = [segA, segB];
const state = { current: 0, currentLine: 0, editorRenderSeq: 0 };
let limitSettings = {};
const placements = [];
const rafQueue = [];
let targetElementOfImpl = () => null;
let caretOffsetImpl = () => 0;
const caretTarget = { dataset: { line: '0' }, closest: (selector) => (selector === '#codePane' ? caretTarget : null) };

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
  projectLines: (seg, side) => (side === 'src'
    ? (seg.srcLines || [String(seg.src || '')]) : (seg.tgtLines || [String(seg.tgt || '')])),
  weightedLength: (text) => String(text || '').length,
  getLimitSettings: () => limitSettings,
  getUiConfig: () => ({ line_count_mode: 'all' }),
  applyQaFocus: () => {},
  caretTextOffset: () => caretOffsetImpl(),
  focusTargetLine: (...args) => focusCalls.push(['line', ...args]),
  focusTargetLineAtX: (...args) => focusCalls.push(['atX', ...args]),
  isProjectNewlineToken: () => false,
  markTargetLine: () => {},
  placeCaretInTarget: (element, offset) => placements.push([element, offset]),
  renderSegmentInfoExtras: () => {},
  scheduleTermHighlights: () => {},
  targetElementOf: (node) => targetElementOfImpl(node),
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
  requestAnimationFrame: (callback) => { rafQueue.push(callback); return rafQueue.length; },
};
context.window = context;
context.getSelection = () => selection;
context.SerapiEditorDom = { lines: () => [] };
context.document = {
  activeElement: outside,
  getSelection: () => selection,
  querySelector: (selector) => elements[selector] || (selector === '#codePane .b-target-line[data-line="0"]' ? caretTarget : null),
  querySelectorAll: () => [],
};
deps.document = context.document;

vm.createContext(context);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-render.js'), 'utf8'),
  context,
);
const api = context.window.SerapiEditorRender.create(deps);

// E335: limit snapshot logic now lives in editor-render (moved out of app.js).
limitSettings = {
  lineLimit: 3, rowLimit: 10, maxLines: 2,
  compareSourceLines: true, compareSourceMaxLine: false,
};
const limit = api.computeLimitSnapshot({
  srcLines: ['abc', 'abcde', 'abc'],
  tgtLines: ['ab', 'abcd', 'abcde'],
});
assert.strictEqual(limit.lineCount, 3);
assert.strictEqual(limit.rowLength, 11);
assert.strictEqual(limit.rowOver, true);
assert.strictEqual(limit.maxOver, true);
assert.deepStrictEqual(Array.from(limit.overLines).sort(), [1, 2]);
assert.ok(api.limitChipText(limit).includes('3 / 10 / 2'));
limitSettings = {};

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

// E386: the contenteditable root owns focus after focusTargetLine; its
// selection anchor still identifies the target line. A legitimate repaint must
// restore that caret instead of losing it because activeElement isn't
// .target-text itself.
function flushRaf() {
  while (rafQueue.length) {
    const callback = rafQueue.shift();
    try { callback(); } catch (_) {}
  }
}
const root = { closest: (selector) => (selector === '#codePane' ? root : null) };
targetElementOfImpl = (node) => (node === caretTarget ? caretTarget : null);
caretOffsetImpl = () => 4;
rafQueue.length = 0;
placements.length = 0;
state.current = 0;
context.document.activeElement = root;
selection.anchorNode = caretTarget;
selection.isCollapsed = true;
setEditorKey('K1');
api.renderEditor(segA);
flushRaf();
assert.deepStrictEqual(placements, [[caretTarget, 4]],
  'render with focus on the contenteditable root restores the target caret from the selection anchor');

rafQueue.length = 0;
placements.length = 0;
context.document.activeElement = outside;
selection.anchorNode = caretTarget;
api.renderEditor(segA);
flushRaf();
assert.strictEqual(placements.length, 0,
  'a stale selection without editor focus must not move the caret');

// A caret-restore rAF from an older render generation must not fire after a
// newer render took ownership of the editor.
rafQueue.length = 0;
placements.length = 0;
focusCalls.length = 0;
state.current = 0;
context.document.activeElement = root;
selection.anchorNode = caretTarget;
selection.isCollapsed = true;
setEditorKey('K1');
api.renderEditor(segA);
const staleCallbacks = rafQueue.splice(0);
assert.ok(staleCallbacks.length > 0, 'render queued its rAF callbacks');
state.editorRenderSeq = (Number(state.editorRenderSeq) || 0) + 1;
for (const callback of staleCallbacks) {
  try { callback(); } catch (_) {}
}
assert.strictEqual(placements.length, 0,
  'a stale render rAF must not restore the caret after a newer render generation');

// The focus-on-render callback must yield to the user when focus is already
// inside the editor and detail is settled; while detail is still loading it
// keeps the pending focus for the next repaint.
rafQueue.length = 0;
focusCalls.length = 0;
placements.length = 0;
setEditorKey('K1');
context.document.activeElement = inside;
selection.anchorNode = outside;
selection.isCollapsed = true;
segA._focusOnRender = true;
segA._focusAtLastLine = false;
segA._focusX = null;
delete segA._detailLoading;
api.renderEditor(segA);
flushRaf();
assert.strictEqual(focusCalls.length, 0,
  'an already-focused editor with settled detail is not re-focused to line start');
assert.strictEqual(segA._focusOnRender, false,
  'the pending focus flag is consumed when focus is already inside the editor');

rafQueue.length = 0;
focusCalls.length = 0;
placements.length = 0;
segA._focusOnRender = true;
segA._detailLoading = true;
api.renderEditor(segA);
flushRaf();
assert.ok(focusCalls.length > 0,
  'pending focus is applied to the provisional editor while detail is still loading');
assert.strictEqual(segA._focusOnRender, true,
  'pending focus stays armed across a detail-loading repaint');
delete segA._detailLoading;
segA._focusOnRender = false;
context.document.activeElement = outside;

console.log('EDITOR_RENDER_GUARD_TEST: PASS');
