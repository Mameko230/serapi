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
  renderSegmentList: () => mergeCalls.push('list'), saveDraftSoon: () => mergeCalls.push('draft'),
  $: () => ({ textContent: '' }), focusTargetLine: () => mergeCalls.push('focus'),
  targetElementOf: () => null, targetEditorLines: () => [], markTargetLine: noop,
  setSavedTargetRange: noop,
});
const target = { closest: (sel) => (sel === '#codePane .code-row' ? { dataset: { line: '1' } } : null) };
assert.strictEqual(mergeApi.mergeLine(target), true);
assert.strictEqual(JSON.stringify(mergeSegments[0].tgtLines), '["ab"]');
assert.strictEqual(mergeSegments[0].tgt, 'ab');
assert.strictEqual(mergeSegments[0]._dirty, true);
assert.strictEqual(mergeState.currentLine, 0);
assert.ok(mergeCalls.includes('draft') && mergeCalls.includes('render'));

// Structured delete: caret stays at the original selection start, not line head.
class FakeRange {
  constructor() { this.startContainer = null; this.startOffset = 0; this.collapsed = false; }
  deleteContents() { this.deleted = true; }
  setStart(node, offset) { this.startContainer = node; this.startOffset = offset; }
  setEnd() {}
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

// E279: whole-editor delete (Ctrl+A + Backspace) collapses to a single empty
// line — newline Tags and regular pills are cleared together; partial
// selections keep preserving the line structure.
assert.strictEqual(deleteApi.isWholeEditorDelete(0, 2, 3), true, 'covers every line');
assert.strictEqual(deleteApi.isWholeEditorDelete(0, 1, 3), false, 'partial range keeps lines');
assert.strictEqual(deleteApi.isWholeEditorDelete(0, 0, 1), false, 'single-line editor uses the same-line path');
const t0 = { nodeType: 3, nodeValue: 'a', parentElement: null };
const t2 = { nodeType: 3, nodeValue: 'c', parentElement: null };
const L0 = { childNodes: [t0], contains: (n) => n === t0, closest: () => L0, dispatchEvent() {} };
const L1 = { removed: false, remove() { this.removed = true; } };
const L2 = { removed: false, remove() { this.removed = true; } };
t0.parentElement = { closest: (sel) => (sel === '.b-target-line' ? L0 : null) };
t2.parentElement = { closest: (sel) => (sel === '.b-target-line' ? L2 : null) };
Object.defineProperty(L0, 'firstChild', { get() { return this.childNodes[0] || null; } });
L0.removeChild = function (n) { this.childNodes = this.childNodes.filter((x) => x !== n); };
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
assert.strictEqual(L1.removed, true, 'middle line removed');
assert.strictEqual(L2.removed, true, 'last line removed');
assert.deepStrictEqual(L0.childNodes, [], 'first line emptied');
assert.strictEqual(fullRange.deleted, undefined, 'full clear does not use the partial path');
assert.ok(clearCalls.includes('mark') && clearCalls.includes('saved'));

// E279: the browser-default Ctrl+A range has the contenteditable ROOT as both
// endpoints ((editor,0)-(editor,childNodes.length)) — not line nodes. Only a
// full-coverage root range resolves to first/last line; partial root ranges
// keep the old bail-out.
const rootCalls = [];
const t0b = { nodeType: 3, nodeValue: 'a', parentElement: null };
const L0b = { childNodes: [t0b], contains: (n) => n === t0b, closest: () => L0b, dispatchEvent() {} };
t0b.parentElement = { closest: (sel) => (sel === '.b-target-line' ? L0b : null) };
Object.defineProperty(L0b, 'firstChild', { get() { return this.childNodes[0] || null; } });
L0b.removeChild = function (n) { this.childNodes = this.childNodes.filter((x) => x !== n); };
const L1b = { removed: false, remove() { this.removed = true; } };
const L2b = { removed: false, remove() { this.removed = true; } };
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
assert.strictEqual(L2b.removed, true, 'root range: last line removed');
assert.deepStrictEqual(L0b.childNodes, [], 'root range: first line emptied');
const partialRootRange = new FakeRange();
partialRootRange.startContainer = rootEditor;
partialRootRange.startOffset = 0;
partialRootRange.endContainer = rootEditor;
partialRootRange.endOffset = 1;
assert.strictEqual(rootApi.deleteRange(partialRootRange), false, 'partial root range keeps old bail-out');

console.log('TARGET_EDIT_TEST: PASS');
