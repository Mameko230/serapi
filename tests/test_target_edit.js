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

console.log('TARGET_EDIT_TEST: PASS');
