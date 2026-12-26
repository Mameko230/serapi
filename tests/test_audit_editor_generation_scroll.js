// Audit guard (editor-state-auditor): renderEditor's "same DOM" decisions must
// be scoped to the document generation, not just #editorKey. Dense memoQ
// rowIds can repeat across documents (E385), so switching to another document
// whose current row has the same rowId used to carry the previous document's
// #codePane scrollTop and collapsed caret into the freshly rendered editor.
// Same-document repaints must still keep scroll and caret (do not over-block).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const makeElement = (text = '') => ({
  textContent: text,
  innerHTML: '',
  scrollTop: 0,
  style: {},
  dataset: {},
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

let paneHTML = '';
let paneScrollResets = 0;
Object.defineProperty(elements['#codePane'], 'innerHTML', {
  get: () => paneHTML,
  set: (value) => {
    paneHTML = String(value);
    elements['#codePane'].scrollTop = 0;
    paneScrollResets += 1;
  },
});

const inside = { closest: (selector) => (selector === '#codePane' ? inside : null) };
const outside = { closest: () => null };
const selection = { rangeCount: 1, anchorNode: outside, isCollapsed: true };
const caretTarget = { dataset: { line: '0' }, closest: (selector) => (selector === '#codePane' ? caretTarget : null) };

const calls = [];
const placements = [];
const rafQueue = [];
let composing = false;
let generation = 5;
let docUrl = 'doc://document-a';

const segOld = { key: 'dup-row', no: 1, tgt: 'OLD', tgtLines: ['OLD'], tgtRuns: [[{ t: 'text', v: 'OLD' }]], srcRuns: [[]], src: 'S' };
const segNew = { key: 'dup-row', no: 1, tgt: 'NEW', tgtLines: ['NEW'], tgtRuns: [[{ t: 'text', v: 'NEW' }]], srcRuns: [[]], src: 'S' };
let segments = [segOld];
const state = { current: 0, currentLine: 0, editorRenderSeq: 0 };

let caretOffset = 4;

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
  getLimitSettings: () => ({}),
  getUiConfig: () => ({ line_count_mode: 'all' }),
  applyQaFocus: () => {},
  caretTextOffset: () => caretOffset,
  focusTargetLine: () => {},
  focusTargetLineAtX: () => {},
  isProjectNewlineToken: () => false,
  markTargetLine: () => {},
  placeCaretInTarget: (element, offset) => placements.push([element, offset]),
  renderSegmentInfoExtras: () => {},
  scheduleTermHighlights: () => {},
  targetElementOf: (node) => (node === caretTarget ? caretTarget : null),
  targetStateText: () => 'draft',
  updateSplitHandle: () => {},
  statusLabel: () => 'edited',
  getSegments: () => segments,
  getQaFocus: () => null,
  getDocumentRowTotal: () => 1,
  getDocumentGeneration: () => generation,
  getCurrentDocumentUrl: () => docUrl,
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
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-core.js'), 'utf8'), context, { filename: 'tag-core.js' });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-render.js'), 'utf8'), context, { filename: 'editor-render.js' });
const api = context.window.SerapiEditorRender.create(deps);

function flushRaf() {
  while (rafQueue.length) {
    const cb = rafQueue.shift();
    try { cb(); } catch (_) {}
  }
}
function focusRootAtCaret() {
  context.document.activeElement = caretTarget.closest('#codePane') === caretTarget ? caretTarget : inside;
  // contenteditable root owns focus; the selection anchor is the target line.
  context.document.activeElement = {
    closest: (selector) => (selector === '#codePane' ? context.document.activeElement : null),
  };
  selection.anchorNode = caretTarget;
  selection.isCollapsed = true;
}
function blur() {
  context.document.activeElement = outside;
  selection.anchorNode = outside;
}

// --- Document A (generation 5): render the current row, then scroll + focus.
state.current = 0;
segments = [segOld];
api.renderEditor(segOld);
assert.strictEqual(elements['#editorKey'].textContent, 'dup-row');
assert.strictEqual(elements['#codePane'].dataset.editorDocumentGeneration, '5',
  'render records the document generation that owns the mounted DOM');
elements['#codePane'].scrollTop = 260;
focusRootAtCaret();
caretOffset = 4;

// --- Document B (generation 6): same dense rowId, fresh segment object.
generation = 6;
docUrl = 'doc://document-b';
segments = [segNew];
state.current = 0;
calls.length = 0;
placements.length = 0;
const resetsBefore = paneScrollResets;
api.renderEditor(segNew);
flushRaf();
assert.ok(paneScrollResets > resetsBefore, 'the new document render replaced #codePane content');
assert.strictEqual(elements['#codePane'].scrollTop, 0,
  'scrollTop from the previous document must not leak into a same-rowId row of the new document');
assert.deepStrictEqual(placements, [],
  'a collapsed caret from the previous document must not be restored onto the new document');
assert.deepStrictEqual(calls, [],
  'previous-document DOM must not be reconciled/adopted by the new document render');
assert.strictEqual(elements['#codePane'].dataset.editorDocumentGeneration, '6',
  'the render now records the new document generation');

// --- Same document (generation 6) repaint: scroll and caret still preserved.
elements['#codePane'].scrollTop = 120;
focusRootAtCaret();
calls.length = 0;
placements.length = 0;
const resetsBeforeSame = paneScrollResets;
api.renderEditor(segNew);
flushRaf();
assert.ok(paneScrollResets > resetsBeforeSame, 'same-document repaint replaced #codePane content');
assert.strictEqual(elements['#codePane'].scrollTop, 120,
  'same-document repaint still restores its own scrollTop');
assert.deepStrictEqual(calls, ['reconcile:dup-row'],
  'same-document repaint in custody still runs the pre-render reconcile');
assert.deepStrictEqual(placements, [[caretTarget, 4]],
  'same-document repaint still restores the collapsed caret (line/offset)');

// --- Same-document forced reload (e.g. re-selecting the current task
// document): the generation bumps while the document URL stays the same. The
// mounted DOM is still this document's DOM, so scroll/caret restore must not
// be killed by the generation change.
generation = 7;
elements['#codePane'].scrollTop = 150;
focusRootAtCaret();
calls.length = 0;
placements.length = 0;
const resetsBeforeReload = paneScrollResets;
api.renderEditor(segNew);
flushRaf();
assert.ok(paneScrollResets > resetsBeforeReload, 'same-document forced reload replaced #codePane content');
assert.strictEqual(elements['#codePane'].scrollTop, 150,
  'same-document forced reload keeps its scrollTop despite a generation bump');
assert.deepStrictEqual(placements, [[caretTarget, 4]],
  'same-document forced reload still restores the collapsed caret');

// --- A non-custody same-document switch to another key keeps the old behavior.
blur();
state.current = 0;
const resetsBeforeSwitch = paneScrollResets;
elements['#codePane'].scrollTop = 90;
api.renderEditor(segNew);
assert.ok(paneScrollResets > resetsBeforeSwitch);
assert.strictEqual(elements['#codePane'].scrollTop, 90,
  'same-key repaint still keeps its own offset');

console.log('AUDIT_EDITOR_GENERATION_SCROLL_TEST: PASS');
