// E294/ADR-0013: workspace-tag 是干净文本行投影的唯一 owner。
// 换行 Tag 必须形成行边界，Tag 徽章/标签不进入文本，模型基线不得使用 sidecar 的 240 截断。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {},
  console, JSON, Object, Array, String, Number, Boolean, Math, Date, Map, Set, WeakSet,
  document: { addEventListener() {}, querySelectorAll() { return []; }, querySelector() { return null; } },
  weightedLength: (text) => String(text == null ? '' : text).length,
};
context.window = context;
vm.createContext(context);
for (const name of [
  'run-lines.js', 'row-core.js', 'tag-render.js',
  'local-edit-state.js', 'persistence-core.js',
]) {
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8'),
    context,
  );
}

const isNewlineTag = (name, _display, token) => (
  name === 'mq:ch' || name === '\\n' || (token && token.t === 'tag' && token.name === 'mq:ch')
);
const tagRuleFor = (token) => {
  if (!token) return { kind: 'normal' };
  if (token.t === 'newline') return { kind: 'newline' };
  const name = String(token.name || (token.attrs && token.attrs.name) || '');
  return isNewlineTag(name, '', token) ? { kind: 'newline' } : { kind: 'normal' };
};
const TR = context.window.SerapiTagRender.create({
  document: context.document,
  esc: (value) => String(value == null ? '' : value),
  state: {},
  uiConfig: {},
  tagRuleFor,
  tagDisplayValue: () => '',
  isNewlineTag,
});
assert.strictEqual(typeof TR.projectSegmentText, 'function', 'workspace-tag must expose projectSegmentText');

// 1) detail 的 tgtRuns 含 mq:ch 时，模型文本必须按 workspace 视觉行投影拆行；
//    sidecar 的旧 tgtLines/tgt（未拆行、可能还带 [label]）不得成为基线。
const mqch = { t: 'tag', name: 'mq:ch', display: { text: 'br' } };
const labelTag = { t: 'tag', name: 'mq:rxt', display: { text: '${x}' } };
const seg = {
  key: 'synthetic-newline',
  src: 'legacy-src-summary',
  srcLines: ['legacy-src-summary'],
  srcRuns: [[{ t: 'text', v: 'S' }]],
  tgt: 'AB',
  tgtLines: ['AB'],
  tgtRuns: [[
    { t: 'text', v: 'A' },
    { t: 'tag', name: 'mq:ch', label: 'br', token: mqch },
    { t: 'text', v: 'B' },
    { t: 'tag', name: 'mq:rxt', label: '${x}', token: labelTag },
  ]],
};
const legacyLen = String(seg.src).length;
TR.projectSegmentText(seg);
assert.deepStrictEqual(JSON.parse(JSON.stringify(seg.tgtLines)), ['A', 'B'],
  'mq:ch must project a visual line boundary; tag labels must not enter text');
assert.strictEqual(seg.tgt, 'A B', 'joined baseline must use the visual line projection');
assert.strictEqual(seg.src, 'S', 'source text must also use the run projection');
assert.deepStrictEqual(JSON.parse(JSON.stringify(seg.srcLines)), ['S']);
assert.strictEqual(seg._legacySrcLen, legacyLen,
  'legacy source summary length must be preserved for existing draft keys');

// 2) 240-char sidecar summary must not truncate the workspace baseline.
const longText = 'x'.repeat(260);
const longSeg = {
  src: 's',
  tgt: 'x'.repeat(240),
  tgtLines: [longText],
  tgtRuns: [[{ t: 'text', v: longText }]],
};
TR.projectSegmentText(longSeg);
assert.strictEqual(longSeg.tgt, longText, 'baseline must be full text, not the 240-char summary');
assert.strictEqual(longSeg.tgtLines[0].length, 260);

// 3) Idempotent for cached/already-normalized detail object.
TR.projectSegmentText(seg);
assert.strictEqual(seg._legacySrcLen, legacyLen, 'projection must not overwrite legacy src length twice');
assert.deepStrictEqual(JSON.parse(JSON.stringify(seg.tgtLines)), ['A', 'B']);

// 4) Draft token stream (tokens, not runs) uses the same newline rule.
const tokens = [
  { t: 'text', v: 'lo' },
  { t: 'tag', name: 'mq:ch', display: { text: 'br' } },
  { t: 'text', v: 'cal' },
];
const projectedTokens = TR.tokensToCleanText(tokens);
assert.deepStrictEqual(JSON.parse(JSON.stringify(projectedTokens.lines)), ['lo', 'cal']);
assert.strictEqual(projectedTokens.joined, 'lo cal');

// 5) Explicit newline token + no runs still yields clean full text.
const fallbackSeg = { src: 'ab', srcLines: ['a', 'b'], tgt: 'old', tgtLines: ['old'] };
TR.projectSegmentText(fallbackSeg);
assert.strictEqual(fallbackSeg.src, 'a b');
assert.strictEqual(fallbackSeg.tgt, 'old');

// 6) local-edit-state consumes the same projection (newline Tag must not be
// flattened when snapshot edit state is captured) and preserves legacy srcLen.
const dirty = {
  key: 'dirty-newline', no: 7, tgt: 'A B', tgtLines: ['A', 'B'],
  tgtRuns: [[{ t: 'text', v: 'A' }, { t: 'tag', name: 'mq:ch', label: 'br', token: mqch },
    { t: 'text', v: 'B' }]],
  _dirty: true, _userEdited: true, _localEditSeq: 1, _serverTgt: 'A B',
  _legacySrcLen: 3,
};
const savedDrafts = [];
const states = context.window.SerapiLocalEditState.capture([dirty], (seg, lines) => {
  savedDrafts.push(lines.slice());
}, TR);
const dirtyState = states.get('dirty-newline');
assert.strictEqual(dirtyState.tgt, 'A B', 'local-edit-state must keep visual line separation');
assert.deepStrictEqual(JSON.parse(JSON.stringify(dirtyState.tgtLines)), ['A', 'B']);
assert.strictEqual(dirtyState._legacySrcLen, 3, 'legacy src length must survive snapshot capture');
assert.deepStrictEqual(JSON.parse(JSON.stringify(savedDrafts[0])), ['A', 'B'],
  'crash-safety draft lines must be projected');

// 7) Draft restore uses the same token projection and the legacy srcLen guard.
const P = context.window.SerapiPersistenceCore;
const draftSeg = {
  src: 'canonical-full-src', _legacySrcLen: String('legacy-src').length,
  tgt: 'A B', tgtLines: ['A', 'B'],
};
const draftData = {
  srcLen: String('legacy-src').length,
  lines: ['old·polluted'],
  tokens: [
    { t: 'text', v: 'A' },
    { t: 'tag', name: 'mq:ch', display: { text: 'br' } },
    { t: 'text', v: 'C' },
  ],
  baseTgt: 'A B',
};
const plan = P.planDraftRestore(draftSeg, draftData, TR.tokensToCleanText);
assert.strictEqual(plan.action, 'restore', 'existing draft keys must remain reachable after full-text baseline');
assert.deepStrictEqual(JSON.parse(JSON.stringify(plan.lines)), ['A', 'C']);
assert.strictEqual(plan.joined, 'A C', 'draft restore must project newline Tags as visual lines');
assert.strictEqual(
  P.draftSourceLength({ src: 'canonical-full-src', _legacySrcLen: 12 }),
  '12',
  'draft key/srcLen compatibility must use the pre-E294 source summary length',
);

console.log('CLEAN_TEXT_PROJECTION_TEST: PASS');
