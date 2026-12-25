// Hit insertion rejects an empty hit list before touching target insertion,
// and resolves a non-empty list by the global hit index the overlay uses.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const messages = [];
const inserted = [];
let hits = [];
const context = { window: {}, console, JSON, Array, String, Object, Number };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hit-insert.js'), 'utf8'), context);
const V = context.window.SerapiHitInsert.create({
  document: { querySelector() { return null; } },
  selectHits: () => hits,
  getSegments: () => [],
  state: { current: 0 },
  toast: (msg) => messages.push(msg),
  selectedTokensFromRoot: () => null,
  mapFragmentTokensToSource: () => ({ tokens: [], dropped: 0 }),
  insertTokenFragmentAtTarget: () => false,
  hitTagStats: () => ({ tags: 0, newlines: 0 }),
  wholeInsertMode: () => 'caret',
  insertWholeTokensAtTarget: () => false,
  insertTokensAtTarget: () => false,
  insertWholeTextAtTarget: () => false,
  insertTextAtTarget: (text) => { inserted.push(text); return true; },
  stripHitTagMarkers: (v) => v,
});
V.insertHit(0);
assert.ok(messages.some((m) => m.includes('没有可插入')));

// index 1 must select the second global hit, not another field or the first.
hits = [{ type: 'TB', tgt: 'synthetic-first' }, { type: 'TM', tgt: 'synthetic-second' }];
inserted.length = 0;
messages.length = 0;
V.insertHit(1);
assert.deepStrictEqual(inserted, ['synthetic-second'],
  'insertHit(index) inserts the global list entry at that index');
assert.ok(messages.some((m) => m.includes('已插入 TM 命中')), messages);

// ---------------------------------------------------------------------------
// TM Tag mapping: a TM target may omit the source Tag attributes; the current
// source's canonical Tags must still be recovered by name+display and inserted
// with their real source identity. Real tag-core/row-core/hits-core/hits-detail
// and hit-insert modules run below; only the boundary deps are stubs.
// ---------------------------------------------------------------------------
const WORKSPACE = path.join(__dirname, '..', 'electron', 'workspace');
const mapContext = {
  window: {}, console, JSON, Object, Array, String, Number, Boolean, Math, Date,
  Map, Set, RegExp, Promise, Error,
};
mapContext.window = mapContext;
vm.createContext(mapContext);
for (const file of ['tag-core.js', 'row-core.js', 'hits-core.js', 'hits-detail.js', 'hit-insert.js']) {
  vm.runInContext(fs.readFileSync(path.join(WORKSPACE, file), 'utf8'), mapContext, { filename: file });
}
const T = mapContext.window.SerapiTagCore;
const R = mapContext.window.SerapiRowCore;
const H = mapContext.window.SerapiHitsCore;
const sourceTokensFromRuns = (seg) => R.rawTokens(seg && seg.srcRuns);
const isNewlineTag = (name, display, token) => name === 'mq:ch' || (!!token && token.name === 'mq:ch');
const isProjectNewlineToken = (token) => !!token && token.name === 'mq:ch';
const rawTag = (output, display) => ({
  t: 'tag', name: 'mq:rxt', display,
  raw: {
    type: 2, name: 'mq:rxt', output, inlineTagType: 2,
    display: { text: display },
    attributes: [{ name: 'val', type: 1, value: display }],
  },
});
const strippedTag = (name, display) => ({ t: 'tag', name, display, label: display });
const hitsDetail = mapContext.window.SerapiHitsDetail.create({
  window: mapContext,
  sourceTokensFromRuns,
  isProjectNewlineToken,
  tagSignature: T.signature,
  tagDisplayValue: T.displayValue,
  isNewlineTag,
  hitTokenLabel: H.hitTokenLabel,
});
const outputsOf = (tokens) => Array.from(tokens)
  .filter((token) => token && token.t === 'tag')
  .map((token) => String(token.nativeRef && token.nativeRef.symbol && token.nativeRef.symbol.output));

// Two different source Tags: TM target symbols carry only name+display.
const segXY = {
  key: 'k1', src: 'A ${x} ${y} end',
  srcRuns: [[
    { t: 'text', v: 'A ' },
    { t: 'tag', name: 'mq:rxt', token: rawTag('7', '${x}') },
    { t: 'text', v: ' ' },
    { t: 'tag', name: 'mq:rxt', token: rawTag('9', '${y}') },
    { t: 'text', v: ' end' },
  ]],
};
const tmStrippedTarget = [
  { t: 'text', v: 'A ' }, strippedTag('mq:rxt', '${x}'), { t: 'text', v: ' ' },
  strippedTag('mq:rxt', '${y}'), { t: 'text', v: ' end' },
];
const mappedXY = hitsDetail.mapHitTokensToSource(segXY, tmStrippedTarget);
assert.strictEqual(mappedXY.dropped, 0,
  'tag-stripped TM symbols whose name+display match the source are not dropped');
assert.deepStrictEqual(outputsOf(mappedXY.tokens), ['7', '9'],
  'tag-stripped TM target symbols map back to the current source Tags in order');
assert.strictEqual(mappedXY.tokens.filter((token) => token.t === 'text').map((token) => token.v).join(''),
  tmStrippedTarget.filter((token) => token.t === 'text').map((token) => token.v).join(''),
  'text tokens pass through unchanged');
for (const token of mappedXY.tokens.filter((item) => item.t === 'tag')) {
  assert.ok(token.nativeRef && token.nativeRef.symbol, 'mapped Tags are canonical source occurrences with nativeRef');
  assert.strictEqual(T.hasWritableNativeRef(token), true, 'mapped source Tags stay writable');
}
assert.strictEqual(T.signature(mappedXY.tokens[1]), T.signature(T.canonicalToken(rawTag('7', '${x}'))),
  'the mapped Tag carries the exact source identity signature');

// Repeated identical source Tags: each stripped TM symbol consumes a distinct
// source occurrence and never reuses the first one.
const segRepeat = {
  key: 'k2', src: 'R ${x} and ${x}',
  srcRuns: [[
    { t: 'text', v: 'R ' },
    { t: 'tag', name: 'mq:rxt', token: rawTag('17', '${x}') },
    { t: 'text', v: ' and ' },
    { t: 'tag', name: 'mq:rxt', token: rawTag('18', '${x}') },
  ]],
};
const mappedRepeat = hitsDetail.mapHitTokensToSource(segRepeat, [
  strippedTag('mq:rxt', '${x}'), { t: 'text', v: ' and ' }, strippedTag('mq:rxt', '${x}'),
]);
assert.strictEqual(mappedRepeat.dropped, 0, 'both repeated stripped Tags map');
assert.deepStrictEqual(outputsOf(mappedRepeat.tokens), ['17', '18'],
  'repeated tag-stripped TM symbols bind distinct source occurrences in order');

// A TM Tag that the current source does not contain must be dropped, never
// inserted as an unbound bare token.
const mappedUnmatched = hitsDetail.mapHitTokensToSource(segXY, [
  { t: 'text', v: 'A ' }, strippedTag('mq:rxt', '${z}'),
]);
assert.strictEqual(mappedUnmatched.dropped, 1, 'a TM Tag absent from the current source is dropped');
assert.deepStrictEqual(outputsOf(mappedUnmatched.tokens), [], 'no unbound TM Tag is returned');
assert.deepStrictEqual(Array.from(mappedUnmatched.tokens, (token) => token.t), ['text'],
  'only the plain text survives an unmatched TM Tag');

// Drive the real hit-insert Tag path end-to-end with the real mapping.
function makeInsertHarness(hitsToInsert) {
  const insertedTokens = [];
  const toasts = [];
  const api = mapContext.window.SerapiHitInsert.create({
    document: { querySelector: () => null },
    selectHits: () => hitsToInsert,
    getSegments: () => [segXY],
    state: { current: 0 },
    toast: (message) => toasts.push(String(message)),
    selectedTokensFromRoot: () => null,
    mapFragmentTokensToSource: (seg, tokens) => hitsDetail.mapHitTokensToSource(seg, tokens),
    insertTokenFragmentAtTarget: () => false,
    hitTagStats: (hit) => H.hitTagStats(hit, isNewlineTag),
    wholeInsertMode: () => 'caret',
    insertWholeTokensAtTarget: () => false,
    insertTokensAtTarget: (tokens) => { insertedTokens.push(...tokens); return true; },
    insertWholeTextAtTarget: () => false,
    insertTextAtTarget: () => false,
    stripHitTagMarkers: (value) => value,
  });
  return { api, insertedTokens, toasts };
}
const tmHit = {
  type: 'TM', tgt: 'A ${x} ${y} end', tgtTokens: tmStrippedTarget,
};
const tagInsert = makeInsertHarness([tmHit]);
tagInsert.api.insertHit(0);
assert.deepStrictEqual(outputsOf(tagInsert.insertedTokens), ['7', '9'],
  'TM insertion feeds the mapped source Tag identities (not the stripped TM symbols) to the editor');
assert.strictEqual(tagInsert.insertedTokens.filter((token) => token.t === 'tag').every((token) => (
  !!(token.nativeRef && token.nativeRef.symbol)
)), true, 'no bare/unbound Tag reaches the target insertion path');
assert.ok(tagInsert.toasts.some((message) => message.includes('已插入 TM（2 个 Tag）')),
  JSON.stringify(tagInsert.toasts));

// Only an unmatchable Tag: insertion refuses instead of inserting an unbound Tag.
const unmatchedHit = {
  type: 'TM', tgt: '${z}', tgtTokens: [strippedTag('mq:rxt', '${z}')],
};
const unmatchedInsert = makeInsertHarness([unmatchedHit]);
unmatchedInsert.api.insertHit(0);
assert.strictEqual(unmatchedInsert.insertedTokens.length, 0,
  'a TM whose Tags do not match the current source inserts nothing');
assert.ok(unmatchedInsert.toasts.some((message) => message.includes('不对应')),
  JSON.stringify(unmatchedInsert.toasts));

console.log('HIT_INSERT_TEST: PASS');
