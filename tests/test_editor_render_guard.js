// E299: render-before-reconcile must not treat a stale DOM (another segment or
// an intentionally changed model) as user input. Regression guard for the E297
// invariant that let previous-row text leak into the next segment on auto-advance
// and rolled back programmatic edits such as Enter line splits.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const makeElement = (text = '') => ({
  textContent: text,
  innerHTML: '',
  scrollTop: 0,
  style: {},
  querySelectorAll: () => [],
  querySelector: () => null,
});

const elements = {
  '#editorRow': makeElement(),
  '#editorKey': makeElement(''),
  '#codePane': makeElement(),
  '#targetState': makeElement(),
  '#statusNote': makeElement(),
  '#statusCurrent': makeElement(),
  '#railId': makeElement(),
};

// #codePane is a real scroll container: assigning innerHTML drops its native
// scrollTop back to 0, which is the E281 "view jumps to the top" symptom.
// Simulate that in the fake pane so the scroll-restore guard is real.
let paneHTML = '';
let paneScrollResets = 0;
Object.defineProperty(elements['#codePane'], 'innerHTML', {
  get: () => paneHTML,
  set: (value) => {
    paneHTML = String(value);
    elements['#codePane'].scrollTop = 0;
    paneScrollResets += 1;
  },
});

const inside = { closest: (selector) => (selector === '#codePane' ? inside : null) };
const outside = { closest: () => null };
const selection = {
  rangeCount: 1,
  anchorNode: outside,
  isCollapsed: true,
};
const calls = [];
const focusCalls = [];
let composing = false;

const segA = { key: 'K1', no: 1, tgt: 'A', tgtLines: ['A'], tgtRuns: [[]], srcRuns: [[]], src: 'S1' };
const segB = { key: 'K2', no: 2, tgt: 'B', tgtLines: ['B'], tgtRuns: [[]], srcRuns: [[]], src: 'S2' };
const segments = [segA, segB];
const state = { current: 0, currentLine: 0, editorRenderSeq: 0 };
let limitSettings = {};
const placements = [];
const rafQueue = [];
let targetElementOfImpl = () => null;
let caretOffsetImpl = () => 0;
let qaIssuesForRender = [{ ruleKey: 'tags', tagForeign: true, tagCanonical: 'tag:"foreign"' }];
let lastAppliedQaIssues = null;
let qaTagWarningCalls = 0;
const caretTarget = { dataset: { line: '0' }, closest: (selector) => (selector === '#codePane' ? caretTarget : null) };

const deps = {
  document: null,
  $: (selector) => elements[selector] || makeElement(),
  $$: () => [],
  state,
  PERF_ON: false,
  perfAdd: () => {},
  editorInput: {
    reconcile: (seg) => calls.push(`reconcile:${seg.key}`),
    isComposing: () => composing,
  },
  esc: (value) => String(value),
  tagWritePlan: { locateSourceRuns: (runs) => runs || [] },
  f3PairInfoFromRuns: () => ({}),
  runsFor: (seg, side) => (seg._renderRuns && seg._renderRuns[side]
    ? seg._renderRuns[side]
    : (side === 'src'
      ? [[{ t: 'text', v: String(seg.src || '') }]]
      : [[{ t: 'text', v: String(seg.tgt || '') }]])),
  sourceTokensFromRuns: (seg) => (seg && Array.isArray(seg._sourceTokens) ? seg._sourceTokens : []),
  renderRuns: () => 'TEXT',
  projectLines: (seg, side) => (side === 'src'
    ? (seg.srcLines || [String(seg.src || '')]) : (seg.tgtLines || [String(seg.tgt || '')])),
  weightedLength: (text) => String(text || '').length,
  getLimitSettings: () => limitSettings,
  getUiConfig: () => ({ line_count_mode: 'all' }),
  applyQaFocus: () => {},
  caretTextOffset: () => caretOffsetImpl(),
  focusTargetLine: (...args) => focusCalls.push(['line', ...args]),
  focusTargetLineAtX: (...args) => focusCalls.push(['atX', ...args]),
  isProjectNewlineToken: () => false,
  markTargetLine: () => {},
  placeCaretInTarget: (element, offset) => placements.push([element, offset]),
  renderSegmentInfoExtras: () => {},
  scheduleTermHighlights: () => {},
  targetElementOf: (node) => targetElementOfImpl(node),
  targetStateText: () => 'draft',
  updateSplitHandle: () => {},
  statusLabel: () => 'edited',
  getSegments: () => segments,
  getQaFocus: () => null,
  getQaIssues: () => qaIssuesForRender,
  applyQaTagWarnings: (issues) => { qaTagWarningCalls += 1; lastAppliedQaIssues = issues; },
  getDocumentRowTotal: () => segments.length,
};

const context = {
  window: {},
  console,
  WeakMap,
  NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 },
  performance: { now: () => 0 },
  requestAnimationFrame: (callback) => { rafQueue.push(callback); return rafQueue.length; },
};
context.window = context;
context.getSelection = () => selection;
context.SerapiEditorDom = { lines: () => [] };
context.document = {
  activeElement: outside,
  getSelection: () => selection,
  querySelector: (selector) => elements[selector] || (selector === '#codePane .b-target-line[data-line="0"]' ? caretTarget : null),
  querySelectorAll: () => [],
};
deps.document = context.document;

vm.createContext(context);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-core.js'), 'utf8'),
  context,
  { filename: 'tag-core.js' },
);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-render.js'), 'utf8'),
  context,
);
const api = context.window.SerapiEditorRender.create(deps);

// E335: limit snapshot logic now lives in editor-render (moved out of app.js).
limitSettings = {
  lineLimit: 3, rowLimit: 10, maxLines: 2,
  compareSourceLines: true, compareSourceMaxLine: false,
};
const limit = api.computeLimitSnapshot({
  srcLines: ['abc', 'abcde', 'abc'],
  tgtLines: ['ab', 'abcd', 'abcde'],
});
assert.strictEqual(limit.lineCount, 3);
assert.strictEqual(limit.rowLength, 11);
assert.strictEqual(limit.rowOver, true);
assert.strictEqual(limit.maxOver, true);
assert.deepStrictEqual(Array.from(limit.overLines).sort(), [1, 2]);
assert.ok(api.limitChipText(limit).includes('3 / 10 / 2'));
limitSettings = {};

function setCustody(value) {
  context.document.activeElement = value;
  selection.anchorNode = value;
}
function setEditorKey(key) {
  elements['#editorKey'].textContent = key;
}
function reset() {
  calls.length = 0;
  composing = false;
  setCustody(outside);
}

// Initial render establishes the baseline and DOM identity for seg A.
reset();
setEditorKey('');
api.renderEditor(segA);
assert.strictEqual(lastAppliedQaIssues, qaIssuesForRender,
  'renderEditor re-projects current QA Tag warnings after replacing the pane DOM');
assert.strictEqual(qaTagWarningCalls, 1);
assert.deepStrictEqual(calls, [], 'first render cannot adopt a DOM from nowhere');
assert.strictEqual(elements['#editorKey'].textContent, 'K1');

// E281: a same-segment repaint (merge/split, poll refresh) rebuilds the pane
// content and resets the native scrollTop to 0. The pre-render offset must be
// restored, otherwise the view jumps to the top and reveal pins the caret row.
reset();
setEditorKey('K1');
setCustody(inside);
elements['#codePane'].scrollTop = 240;
const resetsBefore = paneScrollResets;
api.renderEditor(segA);
assert.ok(paneScrollResets > resetsBefore, 'same-segment re-render replaces the pane content');
assert.strictEqual(elements['#codePane'].scrollTop, 240,
  'same-segment re-render restores the pre-render scrollTop');

// E281: a segment switch must not carry over the previous segment's offset...
reset();
setCustody(outside);
setEditorKey('K1'); // pane DOM still belongs to segA; rendering segB is a switch
elements['#codePane'].scrollTop = 180;
api.renderEditor(segB);
assert.strictEqual(elements['#codePane'].scrollTop, 0,
  'switching to another segment does not carry the old scrollTop');
// ...while a later same-segment repaint of the new segment keeps its own offset.
elements['#codePane'].scrollTop = 120;
api.renderEditor(segB);
assert.strictEqual(elements['#codePane'].scrollTop, 120,
  'same-segment re-render of the new segment keeps its own scrollTop');

// E297 behavior retained: same segment, model unchanged, editor still owns the
// DOM -> DOM-only user text must be adopted before rendering.
reset();
setEditorKey('K1');
setCustody(inside);
api.renderEditor(segA);
assert.deepStrictEqual(calls, ['reconcile:K1'], 'DOM-only edits still reconcile');

// Programmatic model restore (target undo) can put the model back to the last
// rendered text while the DOM still shows a later edit. The owner must be able
// to say "this render is authoritative"; otherwise reconcile adopts the stale
// DOM and undo appears to do nothing.
reset();
setEditorKey('K1');
setCustody(inside);
api.renderEditor(segA);
calls.length = 0;
api.renderEditor(segA, { skipReconcile: true });
assert.deepStrictEqual(calls, [],
  'skipReconcile keeps a programmatic model restore from adopting stale DOM');

// Programmatic model change since the last render (e.g. Enter line split) is
// authoritative; stale DOM must not roll the model back.
segA.tgt = 'A B';
segA.tgtLines = ['A', 'B'];
reset();
setEditorKey('K1');
setCustody(inside);
api.renderEditor(segA);
assert.deepStrictEqual(calls, [], 'model-authoritative render must not adopt stale DOM');
assert.strictEqual(elements['#codePane'].innerHTML.includes('target-text'), true);

// Cross-segment auto-advance / switch: the old segment's DOM sits under
// #editorKey=K1 while rendering seg B. It must never be reconciled into seg B.
reset();
setEditorKey('K2');
api.renderEditor(segB); // establish seg B's rendered baseline without custody
reset();
state.current = 1;
setEditorKey('K1'); // old DOM still belongs to seg A
setCustody(inside);
api.renderEditor(segB);
assert.deepStrictEqual(calls, [], 'previous-segment DOM must not be adopted into next segment');

// E386: the contenteditable root owns focus after focusTargetLine; its
// selection anchor still identifies the target line. A legitimate repaint must
// restore that caret instead of losing it because activeElement isn't
// .target-text itself.
function flushRaf() {
  while (rafQueue.length) {
    const callback = rafQueue.shift();
    try { callback(); } catch (_) {}
  }
}
const root = { closest: (selector) => (selector === '#codePane' ? root : null) };
targetElementOfImpl = (node) => (node === caretTarget ? caretTarget : null);
caretOffsetImpl = () => 4;
rafQueue.length = 0;
placements.length = 0;
state.current = 0;
context.document.activeElement = root;
selection.anchorNode = caretTarget;
selection.isCollapsed = true;
setEditorKey('K1');
api.renderEditor(segA);
flushRaf();
assert.deepStrictEqual(placements, [[caretTarget, 4]],
  'render with focus on the contenteditable root restores the target caret from the selection anchor');

rafQueue.length = 0;
placements.length = 0;
context.document.activeElement = outside;
selection.anchorNode = caretTarget;
api.renderEditor(segA);
flushRaf();
assert.strictEqual(placements.length, 0,
  'a stale selection without editor focus must not move the caret');

// A caret-restore rAF from an older render generation must not fire after a
// newer render took ownership of the editor.
rafQueue.length = 0;
placements.length = 0;
focusCalls.length = 0;
state.current = 0;
context.document.activeElement = root;
selection.anchorNode = caretTarget;
selection.isCollapsed = true;
setEditorKey('K1');
api.renderEditor(segA);
const staleCallbacks = rafQueue.splice(0);
assert.ok(staleCallbacks.length > 0, 'render queued its rAF callbacks');
state.editorRenderSeq = (Number(state.editorRenderSeq) || 0) + 1;
for (const callback of staleCallbacks) {
  try { callback(); } catch (_) {}
}
assert.strictEqual(placements.length, 0,
  'a stale render rAF must not restore the caret after a newer render generation');

// The focus-on-render callback must yield to the user when focus is already
// inside the editor and detail is settled; while detail is still loading it
// keeps the pending focus for the next repaint.
rafQueue.length = 0;
focusCalls.length = 0;
placements.length = 0;
setEditorKey('K1');
context.document.activeElement = inside;
selection.anchorNode = outside;
selection.isCollapsed = true;
segA._focusOnRender = true;
segA._focusAtLastLine = false;
segA._focusX = null;
delete segA._detailLoading;
api.renderEditor(segA);
flushRaf();
assert.strictEqual(focusCalls.length, 0,
  'an already-focused editor with settled detail is not re-focused to line start');
assert.strictEqual(segA._focusOnRender, false,
  'the pending focus flag is consumed when focus is already inside the editor');

rafQueue.length = 0;
focusCalls.length = 0;
placements.length = 0;
segA._focusOnRender = true;
segA._detailLoading = true;
api.renderEditor(segA);
flushRaf();
assert.ok(focusCalls.length > 0,
  'pending focus is applied to the provisional editor while detail is still loading');
assert.strictEqual(segA._focusOnRender, true,
  'pending focus stays armed across a detail-loading repaint');
delete segA._detailLoading;
segA._focusOnRender = false;
context.document.activeElement = outside;

// E281: the per-keystroke viewport stabilizer must restore the scrollTop while
// the caret row was visible, and only minimally reveal it once it left the
// viewport. Executed from the real app.js source (the logic is the viewport
// half of E281; editor-render's keepScrollTop is exercised above).
function appFunctionSource(source, name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  assert.ok(start >= 0, `app function ${name} exists`);
  const brace = source.indexOf('{', start);
  let depth = 0;
  for (let i = brace; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`unbalanced function ${name}`);
}
{
  const appSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  const pendingRaf = [];
  const scroller = {
    scrollTop: 0,
    clientHeight: 200,
    getBoundingClientRect: () => ({ top: 0, bottom: 200 }),
  };
  const ctx = {
    console, Math, Date, JSON, Array, Number, String, Object,
    document: { querySelector: (selector) => (selector === '#codePane' ? scroller : null) },
    requestAnimationFrame: (callback) => { pendingRaf.push(callback); return pendingRaf.length; },
  };
  vm.createContext(ctx);
  vm.runInContext(
    appFunctionSource(appSource, 'revealCodeRow') + '\n'
      + appFunctionSource(appSource, 'stabilizeCaretViewport') + '\n'
      + 'this.__stabilizeCaretViewport = stabilizeCaretViewport;',
    ctx,
  );
  const stabilize = ctx.__stabilizeCaretViewport;
  const rect = (top, height = 20) => () => ({ top, bottom: top + height, height });

  // Visible row: native anchoring/focus scrolled the pane; restore the offset.
  scroller.scrollTop = 100;
  pendingRaf.length = 0;
  stabilize({ isConnected: true, getBoundingClientRect: rect(50) });
  assert.strictEqual(pendingRaf.length, 1, 'stabilization defers the correction to the next frame');
  scroller.scrollTop = 130;
  pendingRaf.shift()();
  assert.strictEqual(scroller.scrollTop, 100,
    'a caret row that stayed visible keeps its pre-edit viewport position');

  // Row left the viewport below the fold: reveal it with the minimal scroll.
  scroller.scrollTop = 100;
  pendingRaf.length = 0;
  stabilize({ isConnected: true, getBoundingClientRect: rect(300) });
  pendingRaf.shift()();
  assert.strictEqual(scroller.scrollTop, 228,
    'a caret row that fell below the viewport is minimally revealed');

  // Row left the viewport above the fold: same minimal reveal upward.
  scroller.scrollTop = 100;
  pendingRaf.length = 0;
  stabilize({ isConnected: true, getBoundingClientRect: rect(-50) });
  pendingRaf.shift()();
  assert.strictEqual(scroller.scrollTop, 42,
    'a caret row that moved above the viewport is minimally revealed');

  // Detached row: nothing is queued and the scroll position is untouched.
  scroller.scrollTop = 77;
  pendingRaf.length = 0;
  stabilize({ isConnected: false, getBoundingClientRect: () => { throw new Error('must not measure a detached row'); } });
  assert.strictEqual(pendingRaf.length, 0, 'a detached caret row queues no scroll work');
  assert.strictEqual(scroller.scrollTop, 77, 'a detached caret row does not move the scrollport');
}

// --- preserveCaret: a collapsed target caret is restored across detail re-renders ---
// The old contract pinned `const preserveCaret =`, `if (preserveCaret)` and
// `focused && !seg._detailLoading` as source strings. Here the real renderEditor
// runs twice over the same segment (provisional + authoritative detail render)
// while the contenteditable root owns focus and the selection anchor is still
// the target line; both renders must place the caret at the exact line/offset.
{
  rafQueue.length = 0;
  placements.length = 0;
  state.current = 0;
  state.currentLine = 0;
  context.document.activeElement = root;
  selection.anchorNode = caretTarget;
  selection.isCollapsed = true;
  targetElementOfImpl = (node) => (node === caretTarget ? caretTarget : null);
  caretOffsetImpl = () => 3;
  setEditorKey('K1');

  segA._detailLoading = true;
  api.renderEditor(segA);
  flushRaf();
  assert.deepStrictEqual(placements, [[caretTarget, 3]],
    'the pending caret at line 0 / offset 3 is restored after the provisional detail-loading render');
  assert.strictEqual(segA._detailLoading, true);

  delete segA._detailLoading;
  placements.length = 0;
  api.renderEditor(segA);
  flushRaf();
  assert.deepStrictEqual(placements, [[caretTarget, 3]],
    'the pending caret survives the authoritative detail re-render at the same line and offset');

  // A real range selection must not be collapsed to the remembered caret.
  selection.isCollapsed = false;
  placements.length = 0;
  api.renderEditor(segA);
  flushRaf();
  assert.deepStrictEqual(placements, [],
    'a non-collapsed range selection is left alone; only a collapsed caret is restored');
  selection.isCollapsed = true;

  // A stale selection without editor focus still must not move the caret.
  context.document.activeElement = outside;
  placements.length = 0;
  api.renderEditor(segA);
  flushRaf();
  assert.deepStrictEqual(placements, [], 'without editor focus the stale selection does not restore a caret');
  context.document.activeElement = root;
}

// --- repairTargetTagIdentities binds Tag pills to source occurrences ---
// The old contract pinned the function name and `SerapiTagCore.bindSourceTags(`
// inside editor-render. Here real tag-core + real editor-render run: stale
// target nativeRefs/names are replaced by the source occurrence identities in
// order, repair is idempotent, and renderEditor applies it before rebuilding the
// editor DOM.
{
  const TagCore = context.window.SerapiTagCore;
  assert.ok(TagCore && typeof TagCore.bindSourceTags === 'function',
    'the real tag-core module is loaded for editor-render identity repair');
  const rawTag = (output, display) => ({
    t: 'tag', name: 'mq:rxt', display,
    raw: {
      type: 2, name: 'mq:rxt', output, inlineTagType: 2,
      display: { text: display },
      attributes: [{ name: 'val', type: 1, value: display }],
    },
  });
  const staleTag = (display, staleOutput) => ({
    t: 'tag', name: 'mq:rxt', display,
    nativeRef: {
      sourceIndex: 0,
      symbol: { name: 'mq:rxt', output: staleOutput, display: { text: display } },
    },
  });
  function makeTagSeg(key) {
    const tgtRuns = [[
      { t: 'text', v: 'X ' },
      { t: 'tag', token: staleTag('${x}', '99'), label: 'stale-label', name: 'old-name' },
      { t: 'text', v: ' Y ' },
      { t: 'tag', token: staleTag('${y}', '98'), label: 'stale-label-2', name: 'old-name-2' },
    ]];
    const srcRuns = [[
      { t: 'text', v: 'A ' },
      { t: 'tag', name: 'mq:rxt', token: rawTag('7', '${x}') },
      { t: 'text', v: ' B ' },
      { t: 'tag', name: 'mq:rxt', token: rawTag('9', '${y}') },
    ]];
    return {
      key, no: 21,
      src: 'A ${x} B ${y}', srcLines: ['A ${x} B ${y}'],
      tgt: 'X ${x} Y ${y}', tgtLines: ['X ${x} Y ${y}'],
      srcRuns, tgtRuns,
      _renderRuns: { src: srcRuns, tgt: tgtRuns },
      _sourceTokens: [rawTag('7', '${x}'), rawTag('9', '${y}')],
    };
  }
  const checkRepaired = (label, seg) => {
    const first = seg.tgtRuns[0][1];
    const second = seg.tgtRuns[0][3];
    assert.strictEqual(first.token.nativeRef.symbol.output, '7',
      `${label}: the first target Tag binds to the first source occurrence`);
    assert.strictEqual(second.token.nativeRef.symbol.output, '9',
      `${label}: the second target Tag binds to the second source occurrence`);
    assert.strictEqual(first.token.nativeRef.sourceIndex, 0, `${label}: first source index is 0`);
    assert.strictEqual(second.token.nativeRef.sourceIndex, 1, `${label}: second source index is 1`);
    assert.strictEqual(first.label, '${x}', `${label}: the rendered label follows the bound source token`);
    assert.strictEqual(second.label, '${y}', `${label}: the second rendered label follows the bound source token`);
    assert.strictEqual(first.name, 'mq:rxt', `${label}: the run name follows the bound source token`);
    assert.strictEqual(first.token.display, '${x}', `${label}: the token display follows the bound source token`);
  };

  const direct = makeTagSeg('tag-repair-direct');
  api.repairTargetTagIdentities(direct);
  checkRepaired('direct repair', direct);
  const boundToken = direct.tgtRuns[0][1].token;
  const boundRef = boundToken.nativeRef;
  api.repairTargetTagIdentities(direct);
  assert.strictEqual(direct.tgtRuns[0][1].token, boundToken,
    'repair is idempotent: an already-bound token is not replaced');
  assert.strictEqual(direct.tgtRuns[0][1].token.nativeRef, boundRef,
    'repair is idempotent: the bound nativeRef is not rewritten');

  const rendered = makeTagSeg('tag-repair-render');
  segments.push(rendered);
  state.current = 2;
  state.currentLine = 0;
  context.document.activeElement = outside;
  selection.anchorNode = outside;
  setEditorKey('');
  api.renderEditor(rendered);
  checkRepaired('renderEditor wiring', rendered);
  segments.pop();
  state.current = 0;
  state.currentLine = 0;
  delete segA._detailLoading;
  setEditorKey('K1');
}

// --- source-only alignment rows never create trailing target lines ---
// The old contract pinned `source-only` + `b-target-line` in editor-render.
// Real codeRows output now proves the row counts: source rows come only from
// source runs, target rows only from target runs (no padding/alignment rows,
// no trailing target newline tags manufactured from a longer source).
{
  state.current = 0;
  state.currentLine = 0;
  const rowCount = (html) => (html.match(/class="[^"]*\bcode-row\b(?=[\s"])/g) || []).length;
  const targetLineCount = (html) => (html.match(/class="[^"]*\bb-target-line(?=[\s"])/g) || []).length;
  const gapCount = (html) => (html.match(/class="[^"]*\btarget-gap\b/g) || []).length;

  const sourceHeavy = {
    key: 'align-src-heavy', no: 31,
    src: 's0 s1 s2', srcLines: ['s0', 's1', 's2'],
    tgt: 't0', tgtLines: ['t0'],
    srcRuns: [[{ t: 'text', v: 's0' }], [{ t: 'text', v: 's1' }], [{ t: 'text', v: 's2' }]],
    tgtRuns: [[{ t: 'text', v: 't0' }]],
  };
  sourceHeavy._renderRuns = { src: sourceHeavy.srcRuns, tgt: sourceHeavy.tgtRuns };
  const sourceHeavyHtml = api.codeRows(sourceHeavy, -1);
  assert.strictEqual(rowCount(sourceHeavyHtml), 3, 'three source lines render three source rows');
  assert.strictEqual(targetLineCount(sourceHeavyHtml), 1,
    'a longer source never pads target rows or creates a trailing target newline tag');
  assert.strictEqual(gapCount(sourceHeavyHtml), 3, 'every source row keeps its own target gap for layout');
  assert.ok(!/source-only/.test(sourceHeavyHtml), 'no source-only alignment scaffold rows are emitted');

  const targetHeavy = {
    key: 'align-tgt-heavy', no: 32,
    src: 's0', srcLines: ['s0'],
    tgt: 't0 t1 t2', tgtLines: ['t0', 't1', 't2'],
    srcRuns: [[{ t: 'text', v: 's0' }]],
    tgtRuns: [[{ t: 'text', v: 't0' }], [{ t: 'text', v: 't1' }], [{ t: 'text', v: 't2' }]],
  };
  targetHeavy._renderRuns = { src: targetHeavy.srcRuns, tgt: targetHeavy.tgtRuns };
  const targetHeavyHtml = api.codeRows(targetHeavy, -1);
  assert.strictEqual(rowCount(targetHeavyHtml), 1,
    'target newline tags may add target rows but never manufacture blank source rows');
  assert.strictEqual(targetLineCount(targetHeavyHtml), 3, 'each target run line renders one target line');
  assert.strictEqual(gapCount(targetHeavyHtml), 1, 'the single source row keeps its target gap');
  assert.ok(!/source-only/.test(targetHeavyHtml));
}

console.log('EDITOR_RENDER_GUARD_TEST: PASS');
