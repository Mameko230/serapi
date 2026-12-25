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

// E281: programmatic insertText/insertHtml focus the editable host with
// preventScroll. A bare focus() lets Chromium reveal-scroll the element on its
// own, which is the "scrollbar jumps around" source; reveal is owned by the
// caret viewport paths instead.
{
  const focusCalls = [];
  const execCalls = [];
  const insertionSeg = {
    key: 'focus-1', no: 1, locked: false, tgt: 'abc', tgtLines: ['abc'], tgtRuns: [[]],
  };
  const anchor = { anchor: true };
  const host = { focus(options) { focusCalls.push({ who: 'host', options }); } };
  const line = { dataset: { line: '0' } };
  const el = {
    isConnected: true,
    closest(selector) {
      if (selector === '.b-target-editor') return host;
      if (selector === '.b-target-line') return line;
      return null;
    },
    contains(node) { return node === el || node === anchor; },
    focus(options) { focusCalls.push({ who: 'el', options }); },
  };
  const range = {
    commonAncestorContainer: el,
    deleteContents() {},
    insertNode() {},
    cloneRange() { return this; },
  };
  const selection = {
    rangeCount: 1,
    anchorNode: anchor,
    getRangeAt: () => range,
    removeAllRanges() {},
    addRange() {},
  };
  const insertDocument = {
    querySelector() { return null; },
    createElement() { return { innerHTML: '', content: { lastChild: null } }; },
    createRange() { return range; },
    execCommand(command, ui, value) { execCalls.push([command, ui, value]); },
  };
  const insertApi = context.window.SerapiEditorInsert.create({
    document: insertDocument,
    state: { current: 0 },
    getSegments: () => [insertionSeg],
    activeTargetText: () => el,
    targetElementForRange: () => null,
    getSavedRange: () => null,
    rememberTargetSelection() {},
    draftLinesFromDom: () => ['abcx'],
    saveDraftSoon() {},
    $: () => ({ textContent: '' }),
    autosaveNote: () => null,
    schedulePunctuationView() {},
    tokensToRuns: () => [[]],
    buildTargetTokensFromDom: () => [],
    targetTextElements: () => [el],
    selectionCoversAllTargets: () => false,
    clearAllTargetText() {},
    insertTargetLineBreak() {},
    renderTagPill: () => '',
    esc: (value) => String(value),
    runsFor: () => [[]],
    targetLineTokens: () => [],
    projectLines: () => [{ text: '' }],
    renderEditor() {},
    renderSegmentList() {},
    focusTargetLine() {},
    revealCodeRow() {},
    applyLimitSnapshot() {},
    computeLimitSnapshot: () => ({}),
  });
  context.window.getSelection = () => selection;
  // editor-insert reads the app-level savedTargetRange global in insertHtml;
  // no saved range means it falls back to the current selection.
  context.savedTargetRange = null;

  assert.strictEqual(insertApi.insertText('x'), true, 'insertText runs on an unlocked target');
  assert.strictEqual(execCalls.length, 1, 'insertText reaches execCommand');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(focusCalls)),
    [{ who: 'host', options: { preventScroll: true } }],
    'insertText focuses the editor host without native scroll');

  focusCalls.length = 0;
  assert.strictEqual(insertApi.insertHtml('<b>y</b>'), true, 'insertHtml runs on an unlocked target');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(focusCalls)),
    [{ who: 'host', options: { preventScroll: true } }],
    'insertHtml focuses the editor host without native scroll');
  delete context.savedTargetRange;
}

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
const splitFocus = [];
const splitTarget = {
  textContent: 'AbadgeB', childNodes: [], lastChild: null,
  focus(options) { splitFocus.push(options || null); }, contains() { return true; },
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
assert.strictEqual(splitFocus.length, 1, 'line break focuses the target once');
assert.deepStrictEqual(JSON.parse(JSON.stringify(splitFocus)), [{ preventScroll: true }],
  'insertLineBreak focuses without native scroll; focusTargetLine owns the reveal');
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
assert.strictEqual(splitFocus.length, 1, 'IME-blocked insertion does not focus or scroll');
console.log('EDITOR_INSERT_TEST: PASS');
