// Workspace splitter: clamped ratio, CSS variables, deferred rAF follow and
// content-change / drag geometry behaviour.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rafQueue = [];
const context = {
  window: {}, console, Date, JSON, Array, String, Object, Number, Math,
  requestAnimationFrame: (cb) => { rafQueue.push(cb); return rafQueue.length; },
  cancelAnimationFrame: () => {},
};
context.window = context;
function flushRaf() {
  while (rafQueue.length) rafQueue.shift()();
}
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'workspace-splitter.js'), 'utf8'), context);

const styleVars = new Map();
const body = { style: { setProperty: (k, v) => styleVars.set(k, v) }, getBoundingClientRect: () => ({ left: 0, right: 1000 }) };
const handleListeners = {};
const handleClasses = new Set();
const handle = {
  hidden: false, style: {}, dataset: {},
  classList: {
    add(name) { handleClasses.add(name); },
    remove(name) { handleClasses.delete(name); },
    contains: (name) => handleClasses.has(name),
  },
  addEventListener(name, fn) { handleListeners[name] = fn; },
  setPointerCapture() {},
};
let sourceRight = 400;
let hasCodeRow = true;
const source = { getBoundingClientRect: () => ({ right: sourceRight }) };
const first = { querySelector: (sel) => (sel === '.source-text' ? source : null) };
const pane = { querySelector: (sel) => (sel === '.code-row' ? (hasCodeRow ? first : null) : null) };
const document = {
  querySelector(sel) {
    if (sel === '.editor-body') return body;
    if (sel === '#colResizer') return handle;
    if (sel === '#codePane') return pane;
    return null;
  },
};
const windowListeners = {};
context.window.addEventListener = (name, fn) => { windowListeners[name] = fn; };
context.window.removeEventListener = (name) => { delete windowListeners[name]; };
let resizeObserver = null;
const FakeResizeObserver = class {
  constructor(cb) { this.cb = cb; resizeObserver = this; }
  observe(el) { this.el = el; }
  disconnect() {}
};
context.window.ResizeObserver = FakeResizeObserver;
context.ResizeObserver = FakeResizeObserver;
const syncCalls = [];
const storageData = new Map();
const api = context.window.SerapiWorkspaceSplitter.create({
  document, window: context.window,
  storage: { getItem: (key) => (storageData.has(key) ? storageData.get(key) : null), setItem: (key, value) => storageData.set(key, String(value)) },
  syncTargetEditorLayout: () => syncCalls.push('layout'),
  syncTargetEditorGeometry: () => syncCalls.push('geometry'),
  schedulePunctuationView: () => syncCalls.push('punct'),
});

// apply() updates the CSS ratio immediately and repositions the handle on the
// next animation frame (the geometry is only settled after layout).
api.apply(80);
assert.strictEqual(styleVars.get('--src-fr'), '65fr');
assert.strictEqual(styleVars.get('--tgt-fr'), '35fr');
assert.strictEqual(handle.style.left, undefined, 'apply does not reposition the handle synchronously');
flushRaf();
assert.strictEqual(handle.style.left, '408px', 'the next frame positions the handle from source geometry');

api.init();
flushRaf();
assert.ok(resizeObserver, 'splitter observes layout changes');
assert.strictEqual(resizeObserver.el, body);
assert.strictEqual(handle.hidden, false);

// A non-drag ratio change (keyboard/double-click/button) re-measures the full
// target overlay in the follow-up frame, but only after that frame runs.
handle.style.left = 'stale';
const layoutBeforeApply = syncCalls.filter((name) => name === 'layout').length;
const geometryBeforeApply = syncCalls.filter((name) => name === 'geometry').length;
rafQueue.length = 0;
api.apply(55);
assert.strictEqual(styleVars.get('--src-fr'), '55fr');
assert.strictEqual(handle.style.left, 'stale', 'apply does not touch the handle before the animation frame');
assert.strictEqual(rafQueue.length, 1, 'apply schedules exactly one content-follow frame');
assert.strictEqual(syncCalls.filter((name) => name === 'layout').length, layoutBeforeApply,
  'the target overlay rebuild waits for the follow-up frame');
flushRaf();
assert.strictEqual(handle.style.left, '408px', 'the animation frame repositions the handle');
assert.strictEqual(syncCalls.filter((name) => name === 'geometry').length, geometryBeforeApply + 1,
  'the animation frame re-measures target geometry');
assert.strictEqual(syncCalls.filter((name) => name === 'layout').length, layoutBeforeApply + 1,
  'a non-drag ratio change re-measures the target editor overlay');

// Content/layout changes resize the editor body: the ResizeObserver and window
// resize handler both move the splitter handle to the new source edge.
sourceRight = 520;
resizeObserver.cb();
assert.strictEqual(handle.style.left, '528px', 'a body/content resize moves the handle');
sourceRight = 560;
windowListeners.resize();
assert.strictEqual(handle.style.left, '568px', 'window resize follows the new source edge');

// Pointer drag: the handle and target geometry follow each frame, while the
// full number/height rebuild waits for pointerup.
rafQueue.length = 0;
syncCalls.length = 0;
sourceRight = 400;
handleListeners.pointerdown({ pointerId: 1 });
windowListeners.pointermove({ clientX: 600 });
assert.strictEqual(handleClasses.has('dragging'), true);
assert.ok(rafQueue.length >= 1, 'a drag frame schedules the handle follow-up');
flushRaf();
assert.strictEqual(handle.style.left, '408px', 'the handle follows the geometry during the drag frame');
assert.ok(syncCalls.includes('geometry'), 'the drag frame re-measures target geometry');
assert.strictEqual(syncCalls.filter((name) => name === 'layout').length, 0,
  'the full target layout rebuild waits for pointerup while dragging');
windowListeners.pointerup();
assert.strictEqual(handleClasses.has('dragging'), false);
assert.ok(syncCalls.includes('layout'), 'pointerup re-measures the target overlay');
assert.ok(styleVars.get('--src-fr'), 'split persisted through CSS variable');
assert.strictEqual(storageData.get('serapi:split'), '62', 'the dragged ratio is persisted on pointerup');
assert.strictEqual(windowListeners.pointermove, undefined, 'drag listeners are removed on pointerup');

// A content change that removes every code row hides the splitter; it returns
// once the editor has rows again.
hasCodeRow = false;
api.update();
assert.strictEqual(handle.hidden, true, 'the handle hides when the editor has no code rows');
hasCodeRow = true;
api.update();
assert.strictEqual(handle.hidden, false, 'the handle returns when editor content exists');

// Editor content re-render: replacing editor DOM changes row heights/column
// geometry, so the real renderEditor schedules the splitter handle follow on
// the next frame (not synchronously during the DOM swap).
(function editorContentChangeSchedulesSplitterFollow() {
  const makeElement = (text = '') => ({
    textContent: text, innerHTML: '', scrollTop: 0, style: {},
    querySelectorAll: () => [], querySelector: () => null,
  });
  const elements = {
    '#editorRow': makeElement(), '#editorKey': makeElement(''),
    '#codePane': makeElement(), '#targetState': makeElement(),
    '#statusNote': makeElement(), '#statusCurrent': makeElement(), '#railId': makeElement(),
  };
  const outside = { closest: () => null };
  const selection = { rangeCount: 0, anchorNode: outside, isCollapsed: true };
  const editorRaf = [];
  const splitterUpdates = [];
  const seg = { key: 'K1', no: 1, tgt: 'A', tgtLines: ['A'], tgtRuns: [[]], srcRuns: [[]], src: 'S1' };
  const segments = [seg];
  const state = { current: 0, currentLine: 0, editorRenderSeq: 0 };
  const editorContext = {
    window: {}, console, WeakMap,
    NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 },
    performance: { now: () => 0 },
    requestAnimationFrame: (cb) => { editorRaf.push(cb); return editorRaf.length; },
  };
  editorContext.window = editorContext;
  editorContext.getSelection = () => selection;
  editorContext.SerapiEditorDom = { lines: () => [] };
  editorContext.document = {
    activeElement: outside,
    getSelection: () => selection,
    querySelector: (selector) => elements[selector] || null,
    querySelectorAll: () => [],
  };
  const editorDeps = {
    document: editorContext.document,
    $: (selector) => elements[selector] || makeElement(),
    $$: () => [],
    state, PERF_ON: false, perfAdd: () => {},
    editorInput: { reconcile: () => {}, isComposing: () => false },
    esc: (value) => String(value),
    tagWritePlan: { locateSourceRuns: (runs) => runs || [] },
    f3PairInfoFromRuns: () => ({}),
    runsFor: (item, side) => (side === 'src'
      ? [[{ t: 'text', v: String(item.src || '') }]]
      : [[{ t: 'text', v: String(item.tgt || '') }]]),
    sourceTokensFromRuns: () => [],
    renderRuns: () => 'TEXT',
    projectLines: (item, side) => (side === 'src'
      ? (item.srcLines || [String(item.src || '')]) : (item.tgtLines || [String(item.tgt || '')])),
    weightedLength: (text) => String(text || '').length,
    getLimitSettings: () => ({}),
    getUiConfig: () => ({ line_count_mode: 'all' }),
    applyQaFocus: () => {},
    caretTextOffset: () => 0,
    focusTargetLine: () => {},
    focusTargetLineAtX: () => {},
    isProjectNewlineToken: () => false,
    markTargetLine: () => {},
    placeCaretInTarget: () => {},
    renderSegmentInfoExtras: () => {},
    scheduleTermHighlights: () => {},
    targetElementOf: () => null,
    targetStateText: () => 'draft',
    updateSplitHandle: () => { splitterUpdates.push('update'); },
    statusLabel: () => 'edited',
    getSegments: () => segments,
    getQaFocus: () => null,
    getDocumentRowTotal: () => segments.length,
  };
  vm.createContext(editorContext);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-render.js'), 'utf8'), editorContext);
  const editor = editorContext.window.SerapiEditorRender.create(editorDeps);
  editor.renderEditor(seg);
  assert.strictEqual(elements['#editorKey'].textContent, 'K1', 'the editor content was re-rendered');
  assert.strictEqual(splitterUpdates.length, 0,
    'a content re-render defers the splitter handle follow-up to the next frame');
  while (editorRaf.length) editorRaf.shift()();
  assert.ok(splitterUpdates.length >= 1,
    'the next animation frame repositions the splitter handle after editor content changes');
})();

console.log('WORKSPACE_SPLITTER_TEST: PASS');
