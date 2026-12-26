// Target edit: one-step undo captures and restores the current target block.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, requestAnimationFrame: (cb) => { cb(); return 1; } };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'target-edit.js'), 'utf8'), context);

const segments = [{ key: 's1', no: 1, tgt: 'hello', tgtLines: ['hello'], tgtRuns: [[{ t: 'text', v: 'hello' }]], locked: false }];
const state = { current: 0, currentLine: 0 };
const calls = [];
const noop = () => {};
const api = context.window.SerapiTargetEdit.create({
  document: {}, window: context.window,
  getSegments: () => segments, getState: () => state,
  runsFor: () => [['x']], renderEditor: () => calls.push('render'), renderSegmentList: noop,
  saveDraftSoon: noop, $: () => ({ textContent: '' }), focusTargetLine: noop,
  targetElementOf: () => null, targetEditorLines: () => [], markTargetLine: noop,
  setSavedTargetRange: noop,
});
assert.strictEqual(api.hasUndo(), false);
api.captureUndo();
assert.strictEqual(api.hasUndo(), true);
segments[0].tgt = 'changed';
segments[0].tgtLines = ['changed'];
assert.strictEqual(api.restoreUndo(), true);
assert.strictEqual(segments[0].tgt, 'hello');
assert.deepStrictEqual(segments[0].tgtLines, ['hello']);
assert.strictEqual(api.hasUndo(), false);

// Line merge behavior: the selected target line joins the previous one.
const mergeSegments = [{ key: 'm1', no: 1, tgt: 'a b', tgtLines: ['a', 'b'], tgtRuns: [[{ t: 'text', v: 'a' }], [{ t: 'text', v: 'b' }]], locked: false }];
const mergeState = { current: 0, currentLine: 1 };
const mergeCalls = [];
const mergeApi = context.window.SerapiTargetEdit.create({
  document: {}, window: context.window,
  getSegments: () => mergeSegments, getState: () => mergeState,
  runsFor: () => mergeSegments[0].tgtRuns, renderEditor: () => mergeCalls.push('render'),
  commitPendingTarget: () => mergeCalls.push('commit'),
  renderSegmentList: () => mergeCalls.push('list'), saveDraftSoon: () => mergeCalls.push('draft'),
  $: () => ({ textContent: '' }), focusTargetLine: (idx, atStart) => mergeCalls.push('focus:' + idx + ':' + atStart),
  targetElementOf: () => null, targetEditorLines: () => [], markTargetLine: noop,
  setSavedTargetRange: noop,
});
const target = { closest: (sel) => (sel === '#codePane .code-row' ? { dataset: { line: '1' } } : null) };
assert.strictEqual(mergeApi.mergeLine(target), true);
assert.strictEqual(mergeCalls[0], 'commit', 'merge flushes DOM-only input before reading model runs');
assert.strictEqual(JSON.stringify(mergeSegments[0].tgtLines), '["ab"]');
assert.strictEqual(mergeSegments[0].tgt, 'ab');
assert.strictEqual(mergeSegments[0]._dirty, true);
assert.strictEqual(mergeState.currentLine, 0);
assert.ok(mergeCalls.includes('draft') && mergeCalls.includes('render'));
// E291：行首退格合并后光标落在合并行行首（atStart），连续退格可直接删
// 前一个换行 Tag——落行尾则下一次退格删的是字符，用户还得手动移回行首。
assert.ok(mergeCalls.includes('focus:0:true'), 'merge caret lands at line head');

// A target edit must not run while an IME composition owns the editor DOM.
let blockedDuringComposition = false;
const composingApi = context.window.SerapiTargetEdit.create({
  document: {}, window: context.window,
  getSegments: () => mergeSegments, getState: () => mergeState,
  runsFor: () => mergeSegments[0].tgtRuns, renderEditor: () => { blockedDuringComposition = true; },
  renderSegmentList: noop, saveDraftSoon: noop, $: () => ({ textContent: '' }), focusTargetLine: noop,
  targetElementOf: () => null, targetEditorLines: () => [], markTargetLine: noop,
  setSavedTargetRange: noop, isComposing: () => true,
});
assert.strictEqual(composingApi.mergeLine(target), false);
assert.strictEqual(blockedDuringComposition, false, 'composition blocks merge before model changes');

// Structured delete: caret stays at the original selection start, not line head.
// FakeRange 模拟真实 DOM 的 deleteContents（文本截断 / 行内子节点移除），
// 让合并语义的结构断言可验证。
class FakeRange {
  constructor() { this.startContainer = null; this.startOffset = 0; this.endContainer = null; this.endOffset = 0; this.collapsed = false; }
  deleteContents() {
    this.deleted = true;
    const sc = this.startContainer, so = this.startOffset;
    const ec = this.endContainer, eo = this.endOffset;
    if (sc.nodeType === 3 && sc === ec) {
      sc.nodeValue = String(sc.nodeValue).slice(0, so) + String(sc.nodeValue).slice(eo);
    } else if (sc.nodeType === 3 && ec.childNodes) {
      const idx = ec.childNodes.indexOf(sc);
      sc.nodeValue = String(sc.nodeValue).slice(0, so);
      ec.childNodes.splice(idx + 1, ec.childNodes.length - idx - 1);
      if (so === 0) ec.childNodes.splice(idx, 1);
    } else if (ec.nodeType === 3 && sc.childNodes) {
      const idx = sc.childNodes.indexOf(ec);
      sc.childNodes.splice(0, idx + (eo >= String(ec.nodeValue).length ? 1 : 0));
      if (eo < String(ec.nodeValue).length) ec.nodeValue = String(ec.nodeValue).slice(eo);
    } else if (sc.childNodes && ec.childNodes && ec.childNodes.indexOf(sc) >= 0) {
      sc.childNodes.splice(so, sc.childNodes.length - so);
    } else if (sc.childNodes && ec.childNodes) {
      ec.childNodes.splice(0, ec.childNodes.length);
    }
  }
  setStart(node, offset) { this.startContainer = node; this.startOffset = offset; }
  setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; }
  collapse() { this.collapsed = true; }
  cloneRange() { const r = new FakeRange(); Object.assign(r, this); return r; }
}
const startNode = { nodeType: 3, nodeValue: 'hello', parentElement: null };
const startLine = { childNodes: [], contains: (node) => node === startNode, closest: () => startLine, dispatchEvent() {} };
startNode.parentElement = { closest: (sel) => (sel === '.b-target-line' ? startLine : null) };
const editor = { dispatchEvent: () => deleteCalls.push('input') };
const targetEl = { closest: (sel) => (sel === '.b-target-editor' ? editor : null) };
const savedRanges = [];
const deleteCalls = [];
const deleteSegments = [{ key: 'd1', no: 7, tgt: 'hello', tgtLines: ['hello'], tgtRuns: [[{ t: 'text', v: 'hello' }]], locked: false }];
const deleteState = { current: 0, currentLine: 0 };
const selection = { ranges: [], removeAllRanges() { this.ranges = []; }, addRange(r) { this.ranges.push(r); } };
const fakeDocument = { createRange: () => new FakeRange() };
const deleteApi = context.window.SerapiTargetEdit.create({
  document: fakeDocument, window: { getSelection: () => selection },
  getSegments: () => deleteSegments, getState: () => deleteState,
  runsFor: () => deleteSegments[0].tgtRuns, renderEditor: noop, renderSegmentList: noop,
  saveDraftSoon: noop, $: () => ({ textContent: '' }), focusTargetLine: noop,
  targetElementOf: () => targetEl, targetEditorLines: () => [startLine],
  markTargetLine: () => deleteCalls.push('mark'),
  setSavedTargetRange: (range) => savedRanges.push(range),
});
context.InputEvent = class { constructor(type, init) { this.type = type; this.init = init; } };
const range = new FakeRange();
range.startContainer = startNode;
range.startOffset = 2;
range.endContainer = startNode;
range.endOffset = 4;
assert.strictEqual(deleteApi.deleteRange(range), true);
assert.strictEqual(deleteCalls.filter((x) => x === 'input').length, 1);
assert.strictEqual(savedRanges.length, 1);
assert.strictEqual(savedRanges[0].startContainer, startNode);
assert.strictEqual(savedRanges[0].startOffset, 2);
assert.ok(deleteCalls.includes('mark'));

// E292：跨行删除 = 删除即合并。首行留选区起点之前的内容，末行留选区终点
// 之后的内容，中间行（含换行 Tag pill）整体消失；行边界即换行 Tag，保行壳
// 会让边界 pill 从行结构里再生（用户实测：删完 4~8 行的内容和 tag，行壳
// 还在、换行 pill 重新出现）。全选删除不再特判——全选 = 删全部内容 + 所有
// 边界合并，自然坍缩成一行空行，与 E279 的结果一致。
const makeLine = (nodes, tag) => {
  const line = {
    childNodes: nodes, removed: false, tag,
    remove() { this.removed = true; },
    appendChild(n) { this.childNodes.push(n); },
    contains: (n) => nodes.includes(n),
    closest: () => line,
    dispatchEvent() {},
  };
  return line;
};
const t0 = { nodeType: 3, nodeValue: 'a', parentElement: null };
const t2 = { nodeType: 3, nodeValue: 'c', parentElement: null };
const L0 = makeLine([t0], 'L0');
const L1 = makeLine([], 'L1');
const L2 = makeLine([t2], 'L2');
t0.parentElement = { closest: (sel) => (sel === '.b-target-line' ? L0 : null) };
t2.parentElement = { closest: (sel) => (sel === '.b-target-line' ? L2 : null) };
const clearCalls = [];
const clearApi = context.window.SerapiTargetEdit.create({
  document: fakeDocument, window: { getSelection: () => selection },
  getSegments: () => deleteSegments, getState: () => deleteState,
  runsFor: () => deleteSegments[0].tgtRuns, renderEditor: noop, renderSegmentList: noop,
  saveDraftSoon: noop, $: () => ({ textContent: '' }), focusTargetLine: noop,
  targetElementOf: () => targetEl, targetEditorLines: () => [L0, L1, L2],
  markTargetLine: () => clearCalls.push('mark'),
  setSavedTargetRange: (r) => clearCalls.push('saved'),
});
const fullRange = new FakeRange();
fullRange.startContainer = t0;
fullRange.startOffset = 0;
fullRange.endContainer = t2;
fullRange.endOffset = 1;
assert.strictEqual(clearApi.deleteRange(fullRange), true);
assert.strictEqual(L1.removed, true, 'middle line removed entirely');
assert.strictEqual(L2.removed, true, 'last line merged away');
assert.deepStrictEqual(L0.childNodes, [], 'selection covering everything collapses to a single empty line');
assert.strictEqual(fullRange.deleted, undefined);
assert.ok(clearCalls.includes('mark') && clearCalls.includes('saved'));

// E292 局部跨行：首行只留选区起点之前的内容，末行尾段并入首行。
const p_t0 = { nodeType: 3, nodeValue: 'abcdef', parentElement: null };
const p_t2 = { nodeType: 3, nodeValue: 'uvwxyz', parentElement: null };
const p_L0 = makeLine([p_t0], 'pL0');
const p_L1 = makeLine([], 'pL1');
const p_L2 = makeLine([p_t2], 'pL2');
p_t0.parentElement = { closest: (sel) => (sel === '.b-target-line' ? p_L0 : null) };
p_t2.parentElement = { closest: (sel) => (sel === '.b-target-line' ? p_L2 : null) };
const partialCalls = [];
const partialApi = context.window.SerapiTargetEdit.create({
  document: fakeDocument, window: { getSelection: () => selection },
  getSegments: () => deleteSegments, getState: () => deleteState,
  runsFor: () => deleteSegments[0].tgtRuns, renderEditor: noop, renderSegmentList: noop,
  saveDraftSoon: noop, $: () => ({ textContent: '' }), focusTargetLine: noop,
  targetElementOf: () => targetEl, targetEditorLines: () => [p_L0, p_L1, p_L2],
  markTargetLine: () => partialCalls.push('mark'),
  setSavedTargetRange: (r) => partialCalls.push('saved:' + (r.startContainer.nodeValue || '') + ':' + r.startOffset),
});
const partialRange = new FakeRange();
partialRange.startContainer = p_t0;
partialRange.startOffset = 3;
partialRange.endContainer = p_t2;
partialRange.endOffset = 3;
assert.strictEqual(partialApi.deleteRange(partialRange), true);
assert.strictEqual(p_L1.removed, true, 'partial: middle line removed');
assert.strictEqual(p_L2.removed, true, 'partial: last line merged away');
assert.strictEqual(p_t0.nodeValue, 'abc', 'partial: first line keeps content before the selection start');
assert.strictEqual(p_t2.nodeValue, 'xyz', 'partial: last line keeps content after the selection end');
assert.deepStrictEqual(p_L0.childNodes, [p_t0, p_t2], 'partial: tail appended into the first line');
assert.ok(partialCalls.some((c) => c === 'saved:xyz:0'), 'partial: caret lands at the junction (tail text start)');

// E279/E292: the browser-default Ctrl+A range has the contenteditable ROOT as
// both endpoints ((editor,0)-(editor,childNodes.length)) — not line nodes. Only
// a full-coverage root range resolves to first/last line; partial root ranges
// keep the old bail-out. Full coverage now goes through the same merge path
// and collapses to a single empty line (E279 outcome, one code path).
const rootCalls = [];
const t0b = { nodeType: 3, nodeValue: 'a', parentElement: null };
const L0b = makeLine([t0b], 'L0b');
const L1b = makeLine([], 'L1b');
const L2b = makeLine([], 'L2b');
t0b.parentElement = { closest: (sel) => (sel === '.b-target-line' ? L0b : null) };
const rootEditor = {
  childNodes: [L0b, L1b, L2b],
  closest: (sel) => (sel === '.b-target-editor' ? rootEditor : null),
  dispatchEvent() {},
};
const rootTargetEl = { closest: (sel) => (sel === '.b-target-editor' ? rootEditor : null) };
const rootApi = context.window.SerapiTargetEdit.create({
  document: fakeDocument, window: { getSelection: () => selection },
  getSegments: () => deleteSegments, getState: () => deleteState,
  runsFor: () => deleteSegments[0].tgtRuns, renderEditor: noop, renderSegmentList: noop,
  saveDraftSoon: noop, $: () => ({ textContent: '' }), focusTargetLine: noop,
  targetElementOf: () => rootTargetEl, targetEditorLines: () => [L0b, L1b, L2b],
  markTargetLine: () => rootCalls.push('mark'),
  setSavedTargetRange: (r) => rootCalls.push('saved'),
});
const rootRange = new FakeRange();
rootRange.startContainer = rootEditor;
rootRange.startOffset = 0;
rootRange.endContainer = rootEditor;
rootRange.endOffset = 3;
assert.strictEqual(rootApi.deleteRange(rootRange), true, 'full-coverage root range clears');
assert.strictEqual(L1b.removed, true, 'root range: middle line removed');
assert.strictEqual(L2b.removed, true, 'root range: last line merged away');
assert.deepStrictEqual(L0b.childNodes, [], 'root range: collapses to a single empty line');
const partialRootRange = new FakeRange();
partialRootRange.startContainer = rootEditor;
partialRootRange.startOffset = 0;
partialRootRange.endContainer = rootEditor;
partialRootRange.endOffset = 1;
assert.strictEqual(rootApi.deleteRange(partialRootRange), false, 'partial root range keeps old bail-out');

// ===========================================================================
// workspace-panels document handlers with the real target-edit controller.
// The contract pinned only `beforeinput`, `bare root <div>` and
// `Number(row.dataset.line) <= 0` source tokens. These scenarios drive the real
// beforeinput/keydown registrations so the typography guard and the one-step
// structural-delete undo are observable behavior.
// ===========================================================================
const WS = path.join(__dirname, '..', 'electron', 'workspace');

function makePanelsHarness(config) {
  const seg = config.seg;
  const state = { current: 0, currentLine: config.currentLine || 0 };
  const lines = [];
  const textNodes = [];
  let editor = null;
  (config.linesText || []).forEach((text, index) => {
    const node = { nodeType: 3, nodeValue: text, isConnected: true, parentElement: null };
    const classes = new Set(['line-text', 'target-text', 'target-line', 'b-target-line']);
    const line = {
      nodeType: 1, dataset: { line: String(index) }, isConnected: true, childNodes: [node],
      classList: {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        toggle: (name, on) => {
          const next = on === undefined ? !classes.has(name) : !!on;
          if (next) classes.add(name); else classes.delete(name);
        },
        contains: (name) => classes.has(name),
      },
      remove() { line.removed = true; },
      appendChild(child) { child.parentElement = line; line.childNodes.push(child); },
      contains(node2) { return node2 === line || line.childNodes.includes(node2); },
      closest(selector) {
        if (selector === '.target-text' || selector === '.b-target-line') return line;
        if (selector === '.b-target-editor') return editor;
        return null;
      },
      focus() {},
      addEventListener() {},
      dispatchEvent() {},
    };
    node.parentElement = line;
    lines.push(line);
    textNodes.push(node);
  });
  const calls = { render: [], renderOpts: [], list: [], draft: [], mark: [], focus: [] };
  const statusNote = { textContent: '' };
  const offsets = new Map();
  editor = {
    nodeType: 1, id: 'targetEditor', childNodes: lines, isConnected: true,
    closest(selector) { return selector === '.b-target-editor' || selector === '#codePane' ? editor : null; },
    contains(node) { return node === editor || lines.some((line) => line.contains(node)); },
    dispatchEvent(event) {
      if (config.onInputCommit) config.onInputCommit({ seg, lines, textNodes, event });
    },
    focus() {},
    addEventListener() {},
    querySelectorAll: () => [],
  };
  const docListeners = new Map();
  const wsContext = {
    console, Date, JSON, Array, String, Object, Number, Math, Set, Map, Promise, WeakMap,
    setTimeout, clearTimeout,
    requestAnimationFrame: (callback) => { callback(); return 1; },
    InputEvent: class { constructor(type, init) { this.type = type; this.init = init; } },
    SerapiEditorDom: { isTextEntry: () => false },
    SerapiCacheCore: { createTtlCache: () => ({ get() {}, set() {} }) },
    SerapiConfirmDialog: { create: () => ({ ask() {}, finish() {} }) },
    document: {
      addEventListener(type, handler) {
        if (!docListeners.has(type)) docListeners.set(type, []);
        docListeners.get(type).push(handler);
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      createRange: () => new FakeRange(),
      createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, addEventListener() {}, appendChild() {} }),
      body: { classList: { contains: () => false, add() {}, remove() {} } },
    },
  };
  wsContext.window = wsContext;
  wsContext.segments = [seg];
  vm.createContext(wsContext);
  vm.runInContext(fs.readFileSync(path.join(WS, 'target-edit.js'), 'utf8'), wsContext, { filename: 'target-edit.js' });
  vm.runInContext(fs.readFileSync(path.join(WS, 'workspace-panels.js'), 'utf8'), wsContext, { filename: 'workspace-panels.js' });
  const selection = {
    rangeCount: 1, isCollapsed: true, anchorNode: textNodes[0], focusNode: textNodes[0], currentRange: null,
    getRangeAt() { return this.currentRange; },
    removeAllRanges() { this.currentRange = null; },
    addRange(range) { this.currentRange = range; },
  };
  wsContext.getSelection = () => selection;
  wsContext.SerapiTargetCaret = {
    create: () => ({
      nodes: () => [], offset: (el) => offsets.get(el) || 0, place() {},
      visualLine: () => null, viewportX: () => 0, visualRect: () => null,
      moveVisualLine: () => false, focusLineAtX: () => false, move: () => false,
    }),
  };
  const targetElementOf = (node) => {
    if (!node) return null;
    const el = node.nodeType === 3 ? node.parentElement : node;
    return el && el.closest ? el.closest('.target-text') : null;
  };
  let savedRange = null;
  wsContext.window.SerapiWorkspacePanels.create({
    $: (selector) => (selector === '#statusNote' ? statusNote
      : { addEventListener() {}, textContent: '', style: {}, classList: { add() {}, remove() {} } }),
    state,
    esc: (value) => String(value),
    targetElementOf,
    targetEditorLines: () => lines,
    focusTargetLine: (...args) => { calls.focus.push(args); return true; },
    revealCodeRow: () => {},
    adjacentVisibleSegment: () => null,
    selectSegment: () => {},
    syncTargetEditorLayout() {},
    syncTargetEditorGeometry() {},
    schedulePunctuationView() {},
    isComposing: () => false,
    runsFor: (s) => s.tgtRuns,
    commitPendingTarget() {},
    renderEditor: (s, opts) => { calls.render.push(s.key); calls.renderOpts.push(opts || null); },
    renderSegmentList: () => calls.list.push('list'),
    saveDraftSoon: (s) => calls.draft.push(s.key),
    markTargetLine: (line) => calls.mark.push(line),
    setSavedTargetRangeState: (value) => { savedRange = value; },
  });
  return {
    seg, state, lines, textNodes, editor, selection, offsets, calls, statusNote,
    keydownHandlers: docListeners.get('keydown') || [],
    beforeinputHandlers: docListeners.get('beforeinput') || [],
    getSavedRange: () => savedRange,
    fireKey(overrides) {
      const event = Object.assign({
        key: '', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false,
        isComposing: false, defaultPrevented: false, target: textNodes[0],
        preventDefault() { this.defaultPrevented = true; },
      }, overrides || {});
      for (const handler of docListeners.get('keydown') || []) handler(event);
      return event;
    },
    fireBeforeinput(overrides) {
      const event = Object.assign({
        inputType: 'deleteContentBackward', isComposing: false, defaultPrevented: false,
        target: textNodes[0],
        preventDefault() { this.defaultPrevented = true; },
      }, overrides || {});
      for (const handler of docListeners.get('beforeinput') || []) handler(event);
      return event;
    },
  };
}

// 1) Empty/first-line Backspace at caret offset 0: native default would split the
//    .b-target-line block and leave bare root text in the smaller UI font. The
//    handler must prevent it and keep the target line structure and model intact.
{
  const seg = { key: 'bs-first', no: 1, locked: false, tgt: 'ab', tgtLines: ['ab'], tgtRuns: [[{ t: 'text', v: 'ab' }]] };
  const h = makePanelsHarness({ seg, linesText: ['ab'], currentLine: 0 });
  assert.ok(h.beforeinputHandlers.length >= 1 && h.keydownHandlers.length >= 1,
    'workspace-panels registers document beforeinput/keydown handlers');
  h.offsets.set(h.lines[0], 0);
  h.selection.isCollapsed = true;
  h.selection.anchorNode = h.textNodes[0];
  h.selection.focusNode = h.textNodes[0];
  const event = h.fireKey({ key: 'Backspace', target: h.textNodes[0] });
  assert.strictEqual(event.defaultPrevented, true, 'Backspace at the first target line head is handled');
  assert.deepStrictEqual(h.calls.render, [], 'first-line Backspace does not rebuild the editor');
  assert.deepStrictEqual(h.calls.draft, [], 'first-line Backspace does not save a draft');
  assert.strictEqual(h.seg.tgtLines.length, 1, 'the model lines stay intact');
  assert.strictEqual(h.seg.tgtLines[0], 'ab');
  assert.strictEqual(h.seg.tgt, 'ab');
  assert.strictEqual(h.lines[0].childNodes.length, 1, 'the .b-target-line block keeps its single editable text node');
  assert.strictEqual(h.lines[0].childNodes[0], h.textNodes[0]);
  assert.strictEqual(h.textNodes[0].nodeValue, 'ab', 'the line text is untouched');
  assert.strictEqual(h.editor.childNodes.length, 1, 'no bare text/line is left at the editor root');
  assert.strictEqual(h.editor.childNodes[0], h.lines[0], 'the editor root still owns the .b-target-line block');
  assert.ok(h.lines[0].classList.contains('b-target-line'), 'the target line block keeps its typography class');

  // Mid-line Backspace is native character deletion, not a structural guard.
  h.offsets.set(h.lines[0], 2);
  const midLine = h.fireKey({ key: 'Backspace', target: h.textNodes[0] });
  assert.strictEqual(midLine.defaultPrevented, false, 'Backspace away from offset 0 is left to the browser');
  assert.strictEqual(h.seg.tgt, 'ab');
  assert.deepStrictEqual(h.calls.render, []);
}

// 2) beforeinput route B: a non-collapsed target selection deletes structurally
//    (lines merge, boundary pills cannot respawn) and Ctrl+Z restores exactly
//    the pre-delete model once; a second Ctrl+Z has no undo step left.
{
  const seg = {
    key: 'undo-route-b', no: 7, locked: false,
    tgt: 'ab  cd', tgtLines: ['ab', '', 'cd'],
    tgtRuns: [[{ t: 'text', v: 'ab' }], [], [{ t: 'text', v: 'cd' }]],
  };
  const h = makePanelsHarness({
    seg,
    linesText: ['ab', '', 'cd'],
    currentLine: 0,
    onInputCommit: ({ seg: liveSeg, lines }) => {
      const live = lines.filter((line) => !line.removed);
      liveSeg.tgtLines = live.map((line) => line.childNodes
        .filter((node) => node.nodeType === 3).map((node) => node.nodeValue).join(''));
      liveSeg.tgtRuns = liveSeg.tgtLines.map((text) => (text ? [{ t: 'text', v: text }] : []));
      liveSeg.tgt = liveSeg.tgtLines.join(' ');
      liveSeg._dirty = true;
      liveSeg._userEdited = true;
      liveSeg._localEditSeq = (liveSeg._localEditSeq || 0) + 1;
    },
  });
  const t0 = h.textNodes[0];
  const t1 = h.textNodes[1];
  const t2 = h.textNodes[2];
  const range = new FakeRange();
  range.startContainer = t0;
  range.startOffset = 1;
  range.endContainer = t2;
  range.endOffset = 1;
  range.collapsed = false;
  h.selection.isCollapsed = false;
  h.selection.anchorNode = t0;
  h.selection.focusNode = t2;
  h.selection.currentRange = range;
  const before = h.fireBeforeinput({ inputType: 'deleteContentBackward', target: t0 });
  assert.strictEqual(before.defaultPrevented, true, 'a non-collapsed beforeinput delete is handled structurally');
  assert.strictEqual(h.lines[1].removed, true, 'the middle target line block is removed');
  assert.strictEqual(h.lines[2].removed, true, 'the last target line block is merged away');
  assert.strictEqual(t0.nodeValue, 'a', 'the first line keeps its text before the selection start');
  assert.strictEqual(t2.nodeValue, 'd', 'the last line keeps its text after the selection end');
  assert.strictEqual(h.lines[0].childNodes.length, 2, 'the trailing text is appended to the first line');
  assert.strictEqual(h.lines[0].childNodes[0], t0);
  assert.strictEqual(h.lines[0].childNodes[1], t2);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(seg.tgtLines)), ['ad'],
    'the input commit projects the merged line back into the model');
  assert.strictEqual(seg._dirty, true);
  assert.strictEqual(seg._userEdited, true);
  assert.strictEqual(seg._localEditSeq, 1);
  assert.ok(h.getSavedRange(), 'the merged caret is saved as a range for the next edit');
  assert.strictEqual(h.getSavedRange().startContainer, t2, 'the merged caret lands at the tail text start');
  assert.strictEqual(h.getSavedRange().startOffset, 0);

  // Ctrl+Z with a pending structural delete restores the exact pre-delete state.
  h.calls.render.length = 0;
  const undo = h.fireKey({ key: 'z', ctrlKey: true, target: h.editor });
  assert.strictEqual(undo.defaultPrevented, true, 'Ctrl+Z is handled when a target delete undo exists');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(seg.tgtLines)), ['ab', '', 'cd'],
    'one-step undo restores all pre-delete lines exactly');
  assert.strictEqual(seg.tgt, 'ab  cd', 'one-step undo restores the joined target text');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(seg.tgtRuns)),
    [[{ t: 'text', v: 'ab' }], [], [{ t: 'text', v: 'cd' }]],
    'one-step undo restores the pre-delete target runs');
  assert.strictEqual(seg._localEditSeq, 2, 'undo advances the local edit generation');
  assert.deepStrictEqual(h.calls.render, ['undo-route-b'], 'undo re-renders the restored editor');
  assert.strictEqual(h.calls.renderOpts.at(-1)?.skipReconcile, true,
    'undo render is authoritative and must not let stale DOM custody overwrite the restored model');
  assert.ok(h.calls.draft.length >= 1, 'undo saves the restored target draft');
  assert.ok(h.statusNote.textContent.includes('已撤销上一步删除'), 'undo reports the restored delete');

  // Only one step is remembered: a second Ctrl+Z is not intercepted and the
  // restored model stays as-is.
  h.calls.render.length = 0;
  const secondUndo = h.fireKey({ key: 'z', ctrlKey: true, target: h.editor });
  assert.strictEqual(secondUndo.defaultPrevented, false, 'Ctrl+Z with no undo step left is left to the browser');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(seg.tgtLines)), ['ab', '', 'cd']);
  assert.strictEqual(h.calls.render.length, 0, 'a second Ctrl+Z does not re-render or undo again');

  // Non-delete inputs and collapsed selections never take the structural path.
  h.selection.isCollapsed = false;
  const insertInput = h.fireBeforeinput({ inputType: 'insertText', target: h.editor });
  assert.strictEqual(insertInput.defaultPrevented, false, 'non-delete beforeinput is not intercepted');
  h.selection.isCollapsed = true;
  const collapsedInput = h.fireBeforeinput({ inputType: 'deleteContentBackward', target: h.editor });
  assert.strictEqual(collapsedInput.defaultPrevented, false,
    'a collapsed selection keeps native character deletion');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(seg.tgtLines)), ['ab', '', 'cd']);
  assert.strictEqual(h.calls.render.length, 0);
}

// 3) Contrast for the typography guard: the same Backspace at offset 0 on a
//    non-first target line is handled by merging into the previous line, so the
//    first-line guard is not swallowing every Backspace.
{
  const seg = {
    key: 'bs-merge', no: 2, locked: false,
    tgt: 'ab cd', tgtLines: ['ab', 'cd'],
    tgtRuns: [[{ t: 'text', v: 'ab' }], [{ t: 'text', v: 'cd' }]],
  };
  const h = makePanelsHarness({ seg, linesText: ['ab', 'cd'], currentLine: 1 });
  h.offsets.set(h.lines[1], 0);
  h.selection.isCollapsed = true;
  h.selection.anchorNode = h.textNodes[1];
  h.selection.focusNode = h.textNodes[1];
  const event = h.fireKey({ key: 'Backspace', target: h.textNodes[1] });
  assert.strictEqual(event.defaultPrevented, true, 'Backspace at the head of a non-first target line is handled');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(seg.tgtLines)), ['abcd'],
    'a non-first line head merges the line into the previous one');
  assert.strictEqual(seg.tgt, 'abcd');
  assert.deepStrictEqual(h.calls.render, ['bs-merge'], 'the merge re-renders the editor');
  assert.ok(h.calls.focus.some((args) => args[0] === 0 && args[1] === true),
    'the merged caret lands at the previous line head');
}

// ===========================================================================
// Similar-sentence adopt: the old contract pinned only
// `adoptSimilarCandidate` wiring in app.js. Extract the real
// adoptSimilarCandidate + setCurrentTargetFromTokens functions, run them with
// the real tag-core/row-core/hits-detail token mapping, and observe: replace
// confirmation, dropped-Tag refusal, source-bound Tag adoption, template/copy
// actions and close.
// ===========================================================================
(async () => {
  const adoptContext = {
    console, URL, JSON, Object, Array, String, Number, Boolean, Map, Set, RegExp, Date, Math, Promise,
    setTimeout, clearTimeout,
  };
  adoptContext.window = adoptContext;
  vm.createContext(adoptContext);
  for (const file of ['tag-core.js', 'row-core.js', 'hits-core.js', 'hits-detail.js']) {
    vm.runInContext(fs.readFileSync(path.join(WS, file), 'utf8'), adoptContext, { filename: file });
  }
  const TagCore = adoptContext.window.SerapiTagCore;
  const RowCore = adoptContext.window.SerapiRowCore;
  const HitsCore = adoptContext.window.SerapiHitsCore;
  const isNewlineTag = (name, display, token) => name === 'mq:ch' || (!!token && token.name === 'mq:ch');
  const isProjectNewlineToken = (token) => !!token && token.name === 'mq:ch';
  const sourceTokensFromRuns = (seg) => RowCore.rawTokens(seg && seg.srcRuns);
  const hitsDetail = adoptContext.window.SerapiHitsDetail.create({
    window: adoptContext,
    sourceTokensFromRuns,
    isProjectNewlineToken,
    tagSignature: TagCore.signature,
    tagDisplayValue: TagCore.displayValue,
    isNewlineTag,
    hitTokenLabel: HitsCore.hitTokenLabel,
  });
  const appSource = fs.readFileSync(path.join(WS, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
  const adoptStart = appSource.indexOf('async function adoptSimilarCandidate(');
  const adoptEnd = appSource.indexOf('document.querySelector("#similarList")', adoptStart);
  assert.ok(adoptStart >= 0 && adoptEnd > adoptStart,
    'app.js adoptSimilarCandidate + setCurrentTargetFromTokens source is available');

  const log = {
    confirms: [], toasts: [], renders: [], saved: [], cleared: [], focused: [], copied: [], similarRenders: 0,
  };
  const notes = { '#statusNote': { textContent: '' }, '#targetState': { textContent: '' } };
  let confirmAnswer = true;
  let targetEls = [];
  let templateResult = null;
  adoptContext.segments = [];
  adoptContext.state = { current: 0 };
  adoptContext.similarCandidates = [];
  adoptContext.similarSelected = 0;
  adoptContext.similarDetailOpen = false;
  adoptContext.renderSimilar = () => { log.similarRenders += 1; };
  adoptContext.toast = (message) => { log.toasts.push(String(message)); };
  adoptContext.appConfirm = async (options) => { log.confirms.push(options); return confirmAnswer; };
  adoptContext.targetTextElements = () => targetEls;
  adoptContext.similarTemplateFor = (...args) => (
    typeof templateResult === 'function' ? templateResult(...args) : templateResult);
  adoptContext.runsFor = (seg) => (seg && Array.isArray(seg.tgtRuns) ? seg.tgtRuns : [[]]);
  adoptContext.mapHitTokensToSource = (seg, tokens) => hitsDetail.mapHitTokensToSource(seg, tokens);
  adoptContext.statusAuthority = { clear: (key) => { log.cleared.push(key); } };
  adoptContext.saveDraftSoon = (...args) => { log.saved.push(args); };
  adoptContext.renderEditor = (seg) => { log.renders.push(seg.key); };
  adoptContext.$ = (selector) => notes[selector] || { textContent: '' };
  adoptContext.tokensToRuns = (tokens) => RowCore.tokensToRuns(tokens, isNewlineTag);
  adoptContext.SerapiLocalEditState = { tokensFromRuns: (runs) => JSON.parse(JSON.stringify(runs || [])) };
  adoptContext.navigator = {
    clipboard: { writeText: async (text) => { log.copied.push(String(text)); } },
  };
  vm.runInContext(
    appSource.slice(adoptStart, adoptEnd)
      + '\nthis.__adoptSimilarCandidate = adoptSimilarCandidate; this.__setCurrentTargetFromTokens = setCurrentTargetFromTokens;',
    adoptContext,
  );
  const adopt = adoptContext.__adoptSimilarCandidate;
  assert.strictEqual(typeof adopt, 'function', 'the extracted adoptSimilarCandidate function executes');

  const rawTag = (output, display) => ({
    t: 'tag', name: 'mq:rxt', display,
    raw: {
      type: 2, name: 'mq:rxt', output, inlineTagType: 2,
      display: { text: display },
      attributes: [{ name: 'val', type: 1, value: display }],
    },
  });
  function resetLog() {
    log.confirms.length = 0;
    log.toasts.length = 0;
    log.renders.length = 0;
    log.saved.length = 0;
    log.cleared.length = 0;
    log.focused.length = 0;
    log.copied.length = 0;
    log.similarRenders = 0;
  }
  function setup({ current, candidate, confirm = true, template = null, targetElements = [] }) {
    resetLog();
    confirmAnswer = confirm;
    templateResult = template;
    targetEls = targetElements;
    adoptContext.segments = [current];
    adoptContext.state.current = 0;
    adoptContext.similarCandidates = [candidate];
    adoptContext.similarSelected = 0;
    adoptContext.similarDetailOpen = true;
    return current;
  }
  const plainCandidate = {
    candidateSeg: {
      tgt: '新译文', tgtLines: ['新译文'],
      tgtRuns: [[{ t: 'text', v: '新译文' }]],
    },
  };

  // 1) Replacing an existing target requires confirmation; declining keeps it.
  {
    const current = {
      key: 'adopt-plain', no: 1, src: 'A', srcRuns: [[{ t: 'text', v: 'A' }]],
      tgt: '旧译文', tgtLines: ['旧译文'], tgtRuns: [[{ t: 'text', v: '旧译文' }]], _localEditSeq: 0,
    };
    setup({ current, candidate: plainCandidate, confirm: false });
    await adopt('adopt');
    assert.strictEqual(log.confirms.length, 1, 'replacing an existing target asks for confirmation first');
    assert.ok(String(log.confirms[0].body || '').includes('只改本地草稿'),
      'the confirmation explains the adopt only changes the local draft');
    assert.strictEqual(current.tgt, '旧译文', 'declining the confirmation keeps the current target unchanged');
    assert.strictEqual(current.tgtLines[0], '旧译文');
    assert.strictEqual(current._dirty, undefined, 'a declined adopt does not dirty the segment');
    assert.deepStrictEqual(log.renders, [], 'a declined adopt does not re-render the editor');
    assert.deepStrictEqual(log.saved, [], 'a declined adopt saves no draft');

    // Accepting the confirmation replaces the target through the shared token setter.
    resetLog();
    confirmAnswer = true;
    await adopt('adopt');
    assert.strictEqual(log.confirms.length, 1, 'accepting proceeds through the same single confirmation');
    assert.strictEqual(current.tgt, '新译文', 'accepted adopt replaces the target text');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(current.tgtLines)), ['新译文']);
    assert.strictEqual(JSON.stringify(current.tgtRuns), JSON.stringify([[{ t: 'text', v: '新译文' }]]));
    assert.strictEqual(current._dirty, true);
    assert.strictEqual(current._userEdited, true);
    assert.strictEqual(current._localEditSeq, 1, 'adopt advances the local edit generation');
    assert.deepStrictEqual(log.cleared, ['adopt-plain'], 'adopt clears the row status authority');
    assert.strictEqual(log.saved.length, 1, 'adopt saves the draft once');
    assert.strictEqual(log.saved[0][0], current);
    assert.deepStrictEqual(log.renders, ['adopt-plain'], 'adopt re-renders the editor once');
    assert.ok(log.toasts.some((message) => message.includes('已采用相似句')), 'adopt reports success');
    assert.strictEqual(notes['#statusNote'].textContent, '草稿 · 已采用相似句，尚未保存');
  }

  // 2) An empty target has nothing to lose: no confirmation is needed, and the
  //    focused target line is reused.
  {
    const current = {
      key: 'adopt-empty', no: 2, src: 'A', srcRuns: [[{ t: 'text', v: 'A' }]],
      tgt: '', tgtLines: [''], tgtRuns: [[]], _localEditSeq: 0,
    };
    setup({
      current, candidate: plainCandidate, confirm: false,
      targetElements: [{ focus() { log.focused.push('target'); } }],
    });
    await adopt('adopt');
    assert.strictEqual(log.confirms.length, 0, 'an empty target adopts without a replace confirmation');
    assert.strictEqual(current.tgt, '新译文');
    assert.deepStrictEqual(log.focused, ['target'], 'adopt focuses the first target line after replacing');
  }

  // 3) A candidate whose Tag has no counterpart in the current source is refused
  //    before overwriting the target (avoid silently dropping Tags).
  {
    const current = {
      key: 'adopt-drop', no: 3, src: 'Plain source', srcRuns: [[{ t: 'text', v: 'Plain source' }]],
      tgt: '', tgtLines: [''], tgtRuns: [[]], _localEditSeq: 0,
    };
    const candidate = {
      candidateSeg: {
        tgt: 'X ${foreign}', tgtLines: ['X ${foreign}'],
        tgtRuns: [[
          { t: 'text', v: 'X ' },
          { t: 'tag', token: rawTag('5', '${foreign}') },
          { t: 'text', v: ' 尾' },
        ]],
      },
    };
    setup({ current, candidate });
    await adopt('adopt');
    assert.strictEqual(log.confirms.length, 0, 'an empty target skips confirmation before the Tag check');
    assert.strictEqual(current.tgt, '', 'a candidate with unmatched Tags is refused without overwriting the target');
    assert.strictEqual(current._dirty, undefined, 'a refused adopt does not dirty the target');
    assert.ok(log.toasts.some((message) => message.includes('未采用') && message.includes('1')),
      'the refusal toast reports the number of dropped Tags');
    assert.deepStrictEqual(log.renders, [], 'a refused adopt does not re-render');
    assert.deepStrictEqual(log.saved, [], 'a refused adopt saves no draft');
  }

  // 4) Matching candidate Tags map to the current source occurrence and are
  //    adopted with the real nativeRef (never a stale candidate identity).
  {
    const current = {
      key: 'adopt-tag', no: 4, src: 'A ${x}',
      srcRuns: [[{ t: 'text', v: 'A ' }, { t: 'tag', name: 'mq:rxt', token: rawTag('7', '${x}') }]],
      tgt: '', tgtLines: [''], tgtRuns: [[]], _localEditSeq: 0,
    };
    const candidate = {
      candidateSeg: {
        tgt: '新${x}尾', tgtLines: ['新${x}尾'],
        tgtRuns: [[
          { t: 'text', v: '新' },
          { t: 'tag', token: rawTag('7', '${x}') },
          { t: 'text', v: '尾' },
        ]],
      },
    };
    setup({ current, candidate });
    await adopt('adopt');
    assert.strictEqual(current.tgt, '新尾', 'the adopted text projection excludes Tag badge labels');
    const adoptedRun = current.tgtRuns[0].find((run) => run && run.t === 'tag');
    assert.ok(adoptedRun, 'the adopted target keeps its Tag run');
    assert.ok(adoptedRun.token.nativeRef, 'the adopted Tag carries a bound native source reference');
    assert.strictEqual(adoptedRun.token.nativeRef.symbol.output, '7',
      'the adopted Tag is bound to the current source occurrence, not the candidate copy');
    assert.strictEqual(adoptedRun.token.name, 'mq:rxt');
    assert.ok(log.toasts.some((message) => message.includes('已采用相似句')));
  }

  // 5) Template action: no template -> refusal; template -> adopts plain text.
  {
    const templateCurrent = {
      key: 'adopt-template', no: 5, src: 'A', srcRuns: [[{ t: 'text', v: 'A' }]],
      tgt: '', tgtLines: [''], tgtRuns: [[]], _localEditSeq: 0,
    };
    setup({ current: templateCurrent, candidate: plainCandidate, template: null });
    await adopt('template');
    assert.strictEqual(templateCurrent.tgt, '', 'a missing template alignment leaves the target untouched');
    assert.ok(log.toasts.some((message) => message.includes('没有可用的模板对齐')));
    assert.deepStrictEqual(log.renders, []);

    const templateCurrent2 = {
      key: 'adopt-template-2', no: 6, src: 'A', srcRuns: [[{ t: 'text', v: 'A' }]],
      tgt: '', tgtLines: [''], tgtRuns: [[]], _localEditSeq: 0,
    };
    setup({
      current: templateCurrent2, candidate: plainCandidate,
      template: () => ({ text: '模板译文', changed: 3 }),
    });
    await adopt('template');
    assert.strictEqual(templateCurrent2.tgt, '模板译文', 'the template action writes its aligned text');
    assert.ok(log.toasts.some((message) => message.includes('模板') && message.includes('3')),
      'the template toast reports the number of positions to review');
    assert.deepStrictEqual(log.renders, ['adopt-template-2']);
  }

  // 6) Copy action only writes the clipboard; close only closes the detail.
  {
    const copyCurrent = {
      key: 'adopt-copy', no: 7, src: 'A', srcRuns: [[{ t: 'text', v: 'A' }]],
      tgt: '旧译文', tgtLines: ['旧译文'], tgtRuns: [[{ t: 'text', v: '旧译文' }]], _localEditSeq: 0,
    };
    setup({ current: copyCurrent, candidate: plainCandidate });
    await adopt('copy');
    assert.deepStrictEqual(log.copied, ['新译文'], 'copy writes the candidate target to the clipboard');
    assert.strictEqual(copyCurrent.tgt, '旧译文', 'copy never changes the current target');
    assert.strictEqual(log.confirms.length, 0, 'copy never asks to replace the target');
    assert.ok(log.toasts.some((message) => message.includes('已复制相似句译文')));

    setup({ current: copyCurrent, candidate: plainCandidate });
    await adopt('close');
    assert.strictEqual(adoptContext.similarDetailOpen, false, 'close collapses the similar detail');
    assert.strictEqual(log.similarRenders, 1, 'close re-renders the similar rail');
    assert.strictEqual(copyCurrent.tgt, '旧译文', 'close never changes the target');
    assert.deepStrictEqual(log.renders, [], 'close never re-renders the editor');
  }

  console.log('TARGET_EDIT_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
