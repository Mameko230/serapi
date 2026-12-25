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
// --- rememberTargetSelection stores the exact caret; insertion restores it ---
// The contract pinned only the `rememberTargetSelection` wiring name. Here the
// real target-selection module hears selectionchange, clones the exact range at
// offset 2, and the real editor-insert applies that saved range (not the moved
// live selection at offset 5) before execCommand, then re-remembers the caret.
{
  const WS = path.join(__dirname, '..', 'electron', 'workspace');
  const makeRange = (startContainer, startOffset, endContainer, endOffset) => ({
    startContainer, startOffset, endContainer, endOffset,
    commonAncestorContainer: startContainer === endContainer ? startContainer : textNode,
    collapsed: startContainer === endContainer && startOffset === endOffset,
    cloneRange() {
      return makeRange(this.startContainer, this.startOffset, this.endContainer, this.endOffset);
    },
    deleteContents() {},
    insertNode() {},
  });

  const textNode = { nodeType: 3, nodeValue: 'hello', parentElement: null, isConnected: true };
  let editorRoot = null;
  const lineEl = {
    nodeType: 1, dataset: { line: '0' }, childNodes: [textNode], isConnected: true,
    closest(selector) {
      if (selector === '.target-text' || selector === '.b-target-line') return lineEl;
      if (selector === '.b-target-editor') return editorRoot;
      return null;
    },
    contains(node) { return node === lineEl || node === textNode; },
    focus() {},
  };
  textNode.parentElement = lineEl;
  editorRoot = { focusCalls: [], focus(options) { editorRoot.focusCalls.push(options); } };
  // A text node in the source pane (outside the target) for the negative case.
  const sourceNode = {
    nodeType: 3, nodeValue: 'source', isConnected: true,
    parentElement: { closest: () => null },
  };

  const listeners = new Map();
  const targetDocument = {
    body: { classList: { contains: () => false, add() {}, remove() {}, toggle() {} } },
    addEventListener(type, handler) {
      const list = listeners.get(type) || [];
      list.push(handler);
      listeners.set(type, list);
    },
    removeEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const savedState = { range: null };
  const selState = { current: 0, currentLine: -1 };
  let activeSelection = null;
  const selContext = {
    window: {}, console, JSON, Object, Array, String, Number, Boolean, Map, Set, RegExp, Date, Math, Promise, WeakMap,
    setTimeout, clearTimeout,
    document: targetDocument,
    getSelection: () => activeSelection,
    SerapiClipboardCore: { create: () => ({}) },
  };
  selContext.window = selContext;
  vm.createContext(selContext);
  vm.runInContext(
    fs.readFileSync(path.join(WS, 'target-selection.js'), 'utf8'),
    selContext,
    { filename: 'target-selection.js' },
  );
  const selApi = selContext.window.SerapiTargetSelection.create({
    window: selContext,
    document: targetDocument,
    $: () => ({ textContent: '' }),
    $$: () => [],
    esc: (value) => String(value),
    state: selState,
    getSegments: () => [],
    perfOn: false,
    perfAdd: () => {},
    uiConfig: { hit_insert_mode: 'replace' },
    targetEditorLines: () => [lineEl],
    normalizeTargetEditorRoot: () => {},
    syncTargetEditorLayout: () => {},
    getSavedRange: () => savedState.range,
    setSavedRange: (range) => { savedState.range = range; },
    statusAuthority: { clear() {} },
    saveDraftSoon: () => {},
    localEditState: { tokensFromRuns: () => [] },
    renderEditor: () => {},
    autosaveNote: () => null,
    schedulePunctuationView: () => {},
    toast: () => {},
    tokensToRuns: () => [[]],
    runsFor: () => [[]],
    TagCore: {},
    domTagToken: () => null,
    hitTokenLabel: (token) => String(token),
    renderTagPill: () => '',
    mapHitTokensToSource: () => ({ tokens: [], dropped: 0 }),
    insertTextAtTarget: () => true,
    insertHtmlAtTarget: () => true,
    insertTokenFragmentAtTarget: () => true,
    insertTargetLineBreak: () => true,
    sourceTokensFromRuns: () => [],
    isProjectNewlineToken: () => false,
  });
  const fire = (type) => {
    for (const handler of listeners.get(type) || []) handler({ type });
  };
  assert.ok((listeners.get('selectionchange') || []).length >= 1,
    'target-selection listens to selectionchange to remember the target caret');

  const liveAtTwo = makeRange(textNode, 2, textNode, 2);
  activeSelection = {
    rangeCount: 1, isCollapsed: true, anchorNode: textNode, focusNode: textNode,
    currentRange: liveAtTwo,
    getRangeAt() { return this.currentRange; },
    removeAllRanges() { this.currentRange = null; },
    addRange(range) { this.currentRange = range; },
  };
  fire('selectionchange');
  assert.ok(savedState.range, 'a collapsed target selection is remembered');
  assert.notStrictEqual(savedState.range, liveAtTwo, 'the remembered range is a clone, not the live selection range');
  assert.strictEqual(savedState.range.startContainer, textNode, 'the remembered range keeps its exact start node');
  assert.strictEqual(savedState.range.startOffset, 2, 'the remembered range keeps its exact start offset');
  assert.strictEqual(savedState.range.endContainer, textNode);
  assert.strictEqual(savedState.range.endOffset, 2);
  assert.strictEqual(selState.currentLine, 0, 'remembering the caret marks its target line');

  // A selection in the source pane must not replace the remembered target caret.
  const savedSnapshot = savedState.range;
  selState.currentLine = -1;
  activeSelection = {
    rangeCount: 1, isCollapsed: true, anchorNode: sourceNode, focusNode: sourceNode,
    currentRange: makeRange(sourceNode, 1, sourceNode, 1),
    getRangeAt() { return this.currentRange; },
    removeAllRanges() {},
    addRange() {},
  };
  fire('selectionchange');
  assert.strictEqual(savedState.range, savedSnapshot,
    'a selection outside the target pane leaves the remembered target caret untouched');
  assert.strictEqual(selState.currentLine, -1, 'a source selection does not mark a target line');

  // Now the live caret moves to offset 5 while the remembered caret stays at 2.
  const movedRange = makeRange(textNode, 5, textNode, 5);
  const appliedRanges = [];
  activeSelection = {
    rangeCount: 1, isCollapsed: true, anchorNode: textNode, focusNode: textNode,
    currentRange: movedRange,
    getRangeAt() { return this.currentRange; },
    removeAllRanges() { this.currentRange = null; },
    addRange(range) { this.currentRange = range; appliedRanges.push(range); },
  };
  context.window.getSelection = () => activeSelection;

  const insertSeg = {
    key: 'remember-1', no: 1, locked: false,
    tgt: 'hello', tgtLines: ['hello'], tgtRuns: [[]],
  };
  const insertCalls = [];
  let execSeen = null;
  const insertApi = context.window.SerapiEditorInsert.create({
    document: {
      querySelector: () => null,
      createElement: () => ({ innerHTML: '', content: { lastChild: null } }),
      createRange: () => makeRange(textNode, 0, textNode, 0),
      execCommand(command, ui, value) {
        execSeen = { command, value, range: activeSelection.currentRange };
        return true;
      },
    },
    state: { current: 0, currentLine: 0 },
    getSegments: () => [insertSeg],
    activeTargetText: () => lineEl,
    targetElementForRange: () => lineEl,
    getSavedRange: () => savedState.range,
    rememberTargetSelection: selApi.rememberTargetSelection,
    draftLinesFromDom: () => ['helXlo'],
    saveDraftSoon: () => insertCalls.push('draft'),
    $: () => ({ textContent: '' }),
    autosaveNote: () => null,
    schedulePunctuationView: () => insertCalls.push('punct'),
    tokensToRuns: () => [[]],
    buildTargetTokensFromDom: () => [],
    targetTextElements: () => [lineEl],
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
    commitPendingTarget() {},
  });
  assert.strictEqual(insertApi.insertText('X'), true, 'insertText runs on the unlocked target');
  assert.ok(execSeen, 'insertText reaches execCommand');
  assert.strictEqual(execSeen.command, 'insertText');
  assert.strictEqual(execSeen.value, 'X');
  assert.ok(execSeen.range, 'insertion applied a selection range before execCommand');
  assert.strictEqual(execSeen.range.startContainer, textNode, 'insertion restores the remembered start node');
  assert.strictEqual(execSeen.range.startOffset, 2,
    'insertion uses the remembered offset 2 instead of the live caret at offset 5');
  assert.strictEqual(execSeen.range.endOffset, 2, 'the restored caret stays collapsed at the remembered offset');
  assert.notStrictEqual(execSeen.range, movedRange, 'the moved live range is not what gets applied');
  assert.ok(!appliedRanges.includes(movedRange), 'the moved live range is never re-applied');
  assert.strictEqual(JSON.stringify(editorRoot.focusCalls), JSON.stringify([{ preventScroll: true }]),
    'insertion focuses the editor host without native scroll');
  assert.ok(savedState.range && savedState.range.startOffset === 2,
    'after insertion the caret is remembered again at the same exact offset');
  assert.ok(insertCalls.includes('punct'), 'programmatic text insertion repaints punctuation');
  assert.ok(insertCalls.includes('draft'), 'programmatic text insertion saves a draft');
  assert.strictEqual(insertSeg._dirty, true, 'programmatic text insertion marks the segment dirty');
  context.window.getSelection = () => null;
}
console.log('EDITOR_INSERT_TEST: PASS');
