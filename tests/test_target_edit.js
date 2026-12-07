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

console.log('TARGET_EDIT_TEST: PASS');
