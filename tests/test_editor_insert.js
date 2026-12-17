// Locked/no-target insertion must fail before touching the DOM.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: { getSelection: () => null }, console, JSON, Array, String, Object, Number, requestAnimationFrame: (cb) => { cb(); return 1; } };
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

// E306: Enter line break must flush DOM-only input first, then derive the split
// line text from the clean token projection (never raw textContent/Tag badge).
const splitOrder = [];
const splitSeg = {
  key: 'split-1', no: 1, locked: false, tgt: 'ABC', tgtLines: ['ABC'],
  tgtRuns: [[
    { t: 'text', v: 'A' },
    { t: 'tag', label: 'badge', name: 'x', token: { t: 'tag', name: 'x' } },
    { t: 'text', v: 'B' },
    { t: 'text', v: 'C' },
  ]],
};
const beforeTokens = [
  { t: 'text', v: 'A' },
  { t: 'tag', label: 'badge', name: 'x', token: { t: 'tag', name: 'x' } },
  { t: 'text', v: 'B' },
];
const afterTokens = [{ t: 'text', v: 'C' }];
let splitHolder = null;
const splitTarget = {
  textContent: 'AbadgeB', childNodes: [], lastChild: null,
  focus() {}, contains() { return true; },
  closest(sel) { return (sel === '.b-target-line' || sel === '#codePane .code-row') ? { dataset: { line: '0' } } : null; },
};
const splitSelection = {
  rangeCount: 1,
  getRangeAt() {
    return { collapsed: true, commonAncestorContainer: splitTarget, startContainer: splitTarget, startOffset: 0 };
  },
};
const splitDocument = {
  createRange() {
    return { setStart() {}, setEnd() {}, extractContents() { return 'after-fragment'; }, collapse() {}, selectNodeContents() {} };
  },
  createElement() {
    splitHolder = { appendChild() {}, textContent: 'C' };
    return splitHolder;
  },
  execCommand() { throw new Error('fallback must not run'); },
};
const tokenRuns = (tokens) => [tokens.map((token) => (token.t === 'tag'
  ? { t: 'tag', label: token.label, name: token.name, token: token.token }
  : { t: 'text', v: token.v }))];
const fakeProject = (seg) => {
  const runs = seg && seg.tgtRuns ? seg.tgtRuns : [];
  return runs.map((line, index) => ({
    index,
    runs: line,
    text: line.filter((run) => run && run.t === 'text').map((run) => String(run.v || '')).join(''),
  }));
};
const splitApi = context.window.SerapiEditorInsert.create({
  document: splitDocument,
  state: { current: 0, currentLine: 0 },
  getSegments: () => [splitSeg],
  activeTargetText: () => splitTarget,
  targetElementForRange: () => null,
  getSavedRange: () => null,
  rememberTargetSelection() {},
  draftLinesFromDom: () => ['ABC'],
  saveDraftSoon: () => splitOrder.push('draft'),
  $: () => ({ textContent: '' }),
  autosaveNote: () => null,
  schedulePunctuationView() {},
  tokensToRuns: tokenRuns,
  buildTargetTokensFromDom: () => [],
  targetTextElements: () => [splitTarget],
  selectionCoversAllTargets: () => false,
  clearAllTargetText() {},
  insertTargetLineBreak() {},
  renderTagPill: () => '',
  esc: (value) => String(value),
  runsFor: (seg) => seg.tgtRuns,
  targetLineTokens: (el) => (el === splitTarget ? beforeTokens : (el === splitHolder ? afterTokens : [])),
  projectLines: fakeProject,
  renderEditor: () => splitOrder.push('render'),
  renderSegmentList() {},
  focusTargetLine() {},
  revealCodeRow() {},
  commitPendingTarget: () => splitOrder.push('commit'),
});
context.window.getSelection = () => splitSelection;
splitApi.insertLineBreak(splitTarget);
assert.strictEqual(splitOrder[0], 'commit', 'line break flushes DOM-only input before rebuilding from model');
assert.deepStrictEqual(splitSeg.tgtLines, ['AB', 'C']);
assert.strictEqual(splitSeg.tgt, 'AB C');
assert.ok(!splitSeg.tgt.includes('badge') && !splitSeg.tgtLines.join('|').includes('badge'),
  'Tag pill labels must not enter model text after Enter');
assert.strictEqual(splitSeg.tgtRuns.length, 2);
assert.ok(splitSeg.tgtRuns[0].some((run) => run.t === 'tag'), 'Tag runs stay canonical');
// The editor guard must block insertion while the IME owns the DOM.
const busyInsert = context.window.SerapiEditorInsert.create({ isComposing: () => true });
assert.strictEqual(busyInsert.insertLineBreak(splitTarget), false);
assert.strictEqual(busyInsert.insertText('x'), false);
console.log('EDITOR_INSERT_TEST: PASS');
