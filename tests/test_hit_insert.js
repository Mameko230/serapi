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
function makeInsertHarness(hitsToInsert, options) {
  const opts = options || {};
  const insertedTokens = [];
  const wholeTokens = [];
  const caretTexts = [];
  const wholeTexts = [];
  const routingCalls = [];
  const toasts = [];
  const noted = [];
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
    wholeInsertMode: () => opts.mode || 'caret',
    insertWholeTokensAtTarget: (tokens) => {
      routingCalls.push('wholeTokens');
      wholeTokens.push(...tokens);
      return !opts.failInsert;
    },
    insertTokensAtTarget: (tokens) => {
      routingCalls.push('caretTokens');
      insertedTokens.push(...tokens);
      return !opts.failInsert;
    },
    insertWholeTextAtTarget: (text) => {
      routingCalls.push('wholeText');
      wholeTexts.push(text);
      return !opts.failInsert;
    },
    insertTextAtTarget: (text) => {
      routingCalls.push('caretText');
      caretTexts.push(text);
      return !opts.failInsert;
    },
    stripHitTagMarkers: (value) => value,
    onHitInserted: (seg, hit) => noted.push({ seg, hit }),
  });
  return { api, insertedTokens, wholeTokens, caretTexts, wholeTexts, routingCalls, toasts, noted };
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

// ---------------------------------------------------------------------------
// Whole-sentence insertion mode: only a TM hit may replace the whole target;
// a TB hit always inserts at the caret/selection, even when the preference is
// "replace". The tag-bearing TM path follows the same mode decision.
// ---------------------------------------------------------------------------
function wholeInsertRoutingBehavior() {
  // Plain TM + replace: whole text replace only.
  {
    const hit = { type: 'TM', tgt: '整段 TM 译文', rate: '88%' };
    const h = makeInsertHarness([hit], { mode: 'replace' });
    h.api.insertHit(0);
    assert.deepStrictEqual(h.routingCalls, ['wholeText'],
      'a plain TM in replace mode replaces the whole target through insertWholeTextAtTarget');
    assert.deepStrictEqual(h.wholeTexts, ['整段 TM 译文']);
    assert.deepStrictEqual(h.caretTexts, [], 'the caret text path is not used for a TM whole replace');
    assert.strictEqual(h.noted.length, 1, 'a successful TM insertion notifies the similarity owner');
    assert.strictEqual(h.noted[0].seg, segXY);
    assert.strictEqual(h.noted[0].hit, hit);
  }
  // Tag-bearing TM + replace: whole token replace only.
  {
    const h = makeInsertHarness([tmHit], { mode: 'replace' });
    h.api.insertHit(0);
    assert.deepStrictEqual(h.routingCalls, ['wholeTokens'],
      'a tag-bearing TM in replace mode replaces the whole target through insertWholeTokensAtTarget');
    assert.deepStrictEqual(outputsOf(h.wholeTokens), ['7', '9'],
      'the whole-token replace still receives the mapped source Tag identities');
    assert.deepStrictEqual(h.insertedTokens, [], 'the caret token path is not used for a TM whole replace');
  }
  // TB + replace: caret/selection insertion only.
  {
    const h = makeInsertHarness([{ type: 'TB', tgt: '术语译文' }], { mode: 'replace' });
    h.api.insertHit(0);
    assert.deepStrictEqual(h.routingCalls, ['caretText'],
      'a TB hit inserts at the caret/selection even when the TM preference is replace');
    assert.deepStrictEqual(h.wholeTexts, [], 'a TB hit never replaces the whole target');
    assert.deepStrictEqual(h.caretTexts, ['术语译文']);
    assert.strictEqual(h.noted.length, 0, 'a TB insertion never notifies the TM similarity hook');
  }
  // A TB hit that carries target tokens still never takes the TM whole-token path.
  {
    const h = makeInsertHarness([{ type: 'TB', tgt: 'A ${x} end', tgtTokens: tmStrippedTarget }], { mode: 'replace' });
    h.api.insertHit(0);
    assert.ok(!h.routingCalls.some((call) => call === 'wholeTokens' || call === 'wholeText'),
      'a TB hit with tgtTokens stays on the caret/selection path in replace mode: ' + JSON.stringify(h.routingCalls));
    assert.deepStrictEqual(h.wholeTokens, [], 'TB tgtTokens never reach the TM whole-token replacement');
    assert.deepStrictEqual(h.wholeTexts, [], 'a TB hit with tgtTokens never replaces the whole target');
    assert.ok(h.caretTexts.length === 1 || h.insertedTokens.length > 0,
      'a TB hit with tgtTokens still inserts something at the caret/selection');
  }
  // TM + caret: the caret path is kept when the preference is not replace.
  {
    const h = makeInsertHarness([{ type: 'TM', tgt: '整段 TM 译文' }], { mode: 'caret' });
    h.api.insertHit(0);
    assert.deepStrictEqual(h.routingCalls, ['caretText'],
      'a TM hit with the caret preference inserts at the caret instead of replacing');
    assert.deepStrictEqual(h.wholeTexts, []);
    assert.strictEqual(h.noted.length, 1, 'the caret TM insertion still notifies the similarity owner');
  }
  // Failed insertion: no similarity notification.
  {
    const h = makeInsertHarness([{ type: 'TM', tgt: '整段 TM 译文', rate: '72%' }], { mode: 'caret', failInsert: true });
    h.api.insertHit(0);
    assert.strictEqual(h.noted.length, 0, 'a rejected TM insertion does not change similarity');
  }
}
wholeInsertRoutingBehavior();

console.log('HIT_INSERT_TEST: PASS');
