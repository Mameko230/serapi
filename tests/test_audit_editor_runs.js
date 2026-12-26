// Audit guard (editor-state-auditor): editor-input.handle/reconcile must write
// seg.tgtRuns in the same per-line wrapped run shape ({t:"tag", token}) every
// other editor writer uses (editor-insert, f9-insert, target-selection,
// target-edit, write-back). They used to write a FLAT canonical token array,
// which has no run.token. The next render then lost the Tag's output prefix
// (#7), nativeRef and pairing: the DOM pill's data-tag-id pointed at a
// stripped token, and localEditState.tokensFromRuns() dropped the Tag from
// crash-recovery drafts. Real tag-core/row-core/run-lines/tag-render are used.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WS = path.join(__dirname, '..', 'electron', 'workspace');

const context = {
  window: {}, console, JSON, Array, String, Object, Number, Math, Date, WeakMap, Map, Set, RegExp, Error,
};
context.window = context;
context.document = {
  addEventListener() {},
  querySelectorAll() { return []; },
  querySelector() { return null; },
};
// app.js supplies these as shared globals for tag-render in the browser.
context.fontScriptFallback = () => 'cjk';
context.splitScriptRuns = (text, fallback) => [{ script: fallback || 'cjk', text: String(text || '') }];
vm.createContext(context);
for (const file of ['tag-core.js', 'row-core.js', 'run-lines.js', 'tag-render.js', 'local-edit-state.js', 'editor-input.js']) {
  vm.runInContext(fs.readFileSync(path.join(WS, file), 'utf8'), context, { filename: file });
}
const TagCore = context.window.SerapiTagCore;
const LocalEditState = context.window.SerapiLocalEditState;
context.canonicalTagToken = TagCore.canonicalToken;

const isNewlineTag = (name, display, token) => !!(
  (token && (token.name === 'mq:ch' || (token.attrs && token.attrs.name === 'mq:ch')))
  || String(name || '') === 'mq:ch'
);
const tagRender = context.window.SerapiTagRender.create({
  document: context.document,
  esc: (value) => String(value == null ? '' : value),
  state: { current: 0, currentLine: 0 },
  uiConfig: {},
  tagRuleFor: () => ({ kind: 'default' }),
  tagDisplayValue: TagCore.displayValue,
  isNewlineTag,
});

// One inline Tag with native Ref + output/NumID evidence and a val attribute:
// display label is "#7 <x>" when its token identity is intact.
const raw = {
  type: 2, name: 'mq:rxt', output: '7', inlineTagType: 2,
  display: { text: '<x>' },
  attributes: [{ name: 'val', type: 1, value: '<x>' }],
};
const sourceToken = TagCore.canonicalToken({
  t: 'tag', name: 'mq:rxt', display: { text: '<x>' }, raw,
  attrs: { name: 'mq:rxt', output: '7', attributes: raw.attributes },
});
assert.ok(sourceToken.nativeRef, 'precondition: the source token carries a nativeRef');
const domTokens = [
  { t: 'text', v: 'A ' },
  sourceToken,
  { t: 'text', v: ' B' },
];

const calls = { drafts: 0, layouts: 0 };
const input = context.window.SerapiEditorInput.create({
  document: {
    body: { classList: { remove() {} } },
    addEventListener() {},
    getSelection: () => null,
  },
  state: { current: 0, currentLine: 0 },
  $: (selector) => (selector === '#editorKey' ? { textContent: 'audit-row' } : { textContent: '' }),
  targetElementOf: () => null,
  targetEditorLines: () => [],
  normalizeTargetEditorDom() {},
  buildTargetTokensFromDom: () => domTokens,
  canonicalizeTagTokens: TagCore.canonicalize,
  // The real per-line wrapper the app passes (tagRender.tokensToRuns).
  tokensToRuns: tagRender.tokensToRuns,
  // clean text excludes the pill label: "A " + "" + " B"
  cleanTargetLines: () => ['A  B'],
  syncTargetEditorLayout() { calls.layouts += 1; },
  stabilizeCaretViewport() {},
  applyLimitSnapshot() {},
  computeLimitSnapshot: () => ({}),
  schedulePunctuationView() {},
  scheduleTermHighlights() {},
  saveDraftSoon() { calls.drafts += 1; },
  scheduleLiveQaLint() {},
  clearQaFocus() {},
  deletePendingRowStatus() {},
  clearConfirmWatchdog() {},
  perfOn: false,
  perfAdd() {},
});

const seg = {
  key: 'audit-row', no: 1, locked: false,
  tgt: 'A  B', tgtLines: ['A  B'], tgtRuns: [[{ t: 'text', v: 'A  B' }]],
  _localEditSeq: 0,
};
assert.strictEqual(input.handle(null, null, seg), undefined);

// 1) Per-line wrapped runs, not a flat token array.
assert.ok(Array.isArray(seg.tgtRuns) && Array.isArray(seg.tgtRuns[0]),
  'handle writes per-line runs (seg.tgtRuns[0] must be a run line, not a token)');
assert.strictEqual(seg.tgtRuns.length, 1, 'one target line stays one run line');
const tagRun = seg.tgtRuns[0].find((run) => run && run.t === 'tag');
assert.ok(tagRun, 'the inline Tag survives as a run');
assert.ok(tagRun.token, 'the Tag run wraps its canonical token (run.token)');
assert.strictEqual(tagRun.token.canonicalKey, sourceToken.canonicalKey,
  'the wrapped token keeps the canonical identity');
assert.ok(tagRun.token.nativeRef, 'the wrapped token keeps its nativeRef');
assert.strictEqual(seg.tgt, 'A  B', 'clean text model excludes the pill label');
assert.deepStrictEqual(seg.tgtLines, ['A  B'], 'clean tgtLines excludes the pill label');
assert.strictEqual(seg._dirty, true);
assert.strictEqual(seg._localEditSeq, 1);

// 2) The next render reads runs via runsFor/renderRuns. It must still show the
//    output prefix and hand the DOM pill a token with native identity.
const tgtLines = tagRender.runsFor(seg, 'tgt');
assert.strictEqual(tgtLines.length, 1, 'runsFor keeps one line');
const pairInfo = tagRender.f3PairInfoFromRuns(tgtLines, 'tgt');
const html = tagRender.renderRuns(tgtLines[0], pairInfo, 'target');
assert.ok(html.includes('#7'), 'rendered pill keeps the #7 output prefix (got: ' + html.slice(0, 160) + ')');
const idMatch = /data-tag-id="([^"]+)"/.exec(html);
assert.ok(idMatch, 'rendered pill has a data-tag-id');
const domToken = tagRender.domTagToken(idMatch[1]);
assert.ok(domToken, 'the registered DOM token resolves');
assert.ok(domToken.nativeRef, 'the DOM pill token keeps nativeRef after a handle->render round trip');
assert.strictEqual(domToken.canonicalKey, sourceToken.canonicalKey,
  'the DOM pill token keeps the full canonical identity (not a stripped fallback)');

// 3) Local-edit capture (snapshot replacement / crash draft) must not drop the
//    Tag token from the model runs.
const capturedTokens = LocalEditState.tokensFromRuns(seg.tgtRuns);
assert.ok(capturedTokens.some((token) => token && token.t === 'tag'),
  'localEditState.tokensFromRuns keeps the Tag token from the wrapped runs');

console.log('AUDIT_EDITOR_RUNS_TEST: PASS');
