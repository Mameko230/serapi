// Locked/no-target insertion must fail before touching the DOM.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: { getSelection: () => null }, console, JSON, Array, String, Object, Number };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-insert.js'), 'utf8'), context);
let target = null;
const V = context.window.SerapiEditorInsert.create({
  document: { querySelector() { return null; }, createRange() { throw new Error('must not create range'); }, execCommand() { throw new Error('must not exec'); } },
  state: { current: 0 },
  getSegments: () => [{ locked: true }],
  activeTargetText: () => target,
  targetElementForRange: () => null,
  getSavedRange: () => null,
  rememberTargetSelection() {},
  draftLinesFromDom: () => [],
  saveDraftSoon() {},
  $: () => ({}),
  autosaveNote: () => null,
  schedulePunctuationView() {},
  tokensToRuns: () => [[]],
  buildTargetTokensFromDom: () => [],
  targetTextElements: () => [],
  selectionCoversAllTargets: () => false,
  clearAllTargetText() {},
  insertTargetLineBreak() {},
  renderTagPill: () => '',
  esc: (v) => String(v),
  runsFor: () => [[]],
  targetLineTokens: () => [],
  projectLines: () => [{ text: '' }],
  renderEditor() {},
  renderSegmentList() {},
  focusTargetLine() {},
  revealCodeRow() {},
});
assert.strictEqual(V.insertText('x'), false);
assert.strictEqual(V.insertHtml('<b>x</b>'), false);
assert.strictEqual(V.insertTokenFragment([{ t: 'text', v: 'x' }]), false);
assert.strictEqual(V.insertLineBreak({}), false);
target = { locked: false };
assert.strictEqual(V.insertText('x'), false);
assert.strictEqual(V.insertHtml('<b>x</b>'), false);
console.log('EDITOR_INSERT_TEST: PASS');
