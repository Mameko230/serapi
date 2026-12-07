// Target edit: one-step undo captures and restores the current target block.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout };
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
console.log('TARGET_EDIT_TEST: PASS');
