// Bridge consumes only a workspace-bound nativeRef; it never guesses identity.
const assert = require('assert');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');
const context = { window: {}, console, JSON, Object, String, Number };
context.window = context;
vm.createContext(context);
vm.runInContext(readBridgeSource('tag_identity.js'), context);
const api = context.window.__mdTagIdentity;
const source = {
  type: 2, name: 'mq:rxt', output: '7', inlineTagType: 2,
  display: { isSpecial: true, text: '${x}' },
  attributes: [{ type: 1, name: 'val', value: '${x}' }],
};
const used = {};
assert.strictEqual(api.sourceTagFor({ t: 'tag', name: 'mq:rxt', display: '${x}', raw: source }, [source], used), null,
  'even an exact raw symbol without workspace provenance is rejected');
assert.strictEqual(used[0], undefined);

const used2 = {};
const hydrated = {
  t: 'tag', name: 'mq:rxt', display: '${x}',
  raw: { ...source, output: '99', cacheField: true },
  attrs: { name: 'mq:rxt', displayText: '${x}', attributes: source.attributes },
};
assert.strictEqual(api.sourceTagFor(hydrated, [source], used2), null,
  'bridge never recovers identity by unique name/display');
assert.strictEqual(used2[0], undefined);
assert.strictEqual(api.sourceTagFor({ t: 'tag', name: 'mq:rxt', display: 'other' }, [source], {}), null,
  'different visible value is not silently paired');

const repeated = { ...source, output: '8' };
assert.strictEqual(api.sourceTagFor(hydrated, [source, repeated], {}), null,
  'ambiguous legacy repeated Tags are rejected instead of guessed');
const bound = {
  ...hydrated,
  nativeRef: { sourceIndex: 1, occurrence: 1, symbol: repeated },
};
const boundUsed = {};
const boundResult = api.sourceTagFor(bound, [source, repeated], boundUsed);
assert.strictEqual(String(boundResult.output), '8', 'nativeRef selects the exact repeated occurrence');
assert.strictEqual(String(api.sourceTagFor(bound, [source, repeated], boundUsed).output), '8',
  '2026-12-14 consensus: the same occurrence may be written repeatedly (numbers only mark same content)');
const cacheWithoutOutput = { ...repeated };
delete cacheWithoutOutput.output;
const completed = api.sourceTagFor(bound, [source, cacheWithoutOutput], {});
assert.strictEqual(String(completed.output), '8', 'nativeRef restores output omitted by the row cache');

const cacheKeyOrder = { ...repeated, output: undefined,
  attributes: repeated.attributes.map((attr) => ({ value: attr.value, name: attr.name, type: attr.type })) };
const cacheOrderResult = api.sourceTagFor(bound, [cacheKeyOrder], {});
assert.strictEqual(String(cacheOrderResult.output), '8',
  'native attribute comparison ignores object key order and restores output');
const newline = { type: 2, name: 'mq:ch', inlineTagType: 2, display: { text: 'br' }, attributes: [] };
const withNewline = api.sourceTagFor(bound, [source, newline, repeated], {});
assert.strictEqual(String(withNewline.output), '8',
  'legacy ordinary-only indexes remain compatible only with full native evidence');

const rawIndexed = { ...bound, nativeRef: { ...bound.nativeRef, sourceIndex: 2 } };
assert.strictEqual(String(api.sourceTagFor(rawIndexed, [source, newline, repeated], {}).output), '8',
  'new sourceIndex addresses the raw Tag sequence including newlines');
const copied = {
  ...bound,
  nativeRef: { sourceIndex: 0, occurrence: 0, symbol: source, copyOfSource: true },
};
const originalBound = {
  ...bound,
  nativeRef: { sourceIndex: 0, occurrence: 0, symbol: source },
};
const copyUsed = {};
assert.strictEqual(String(api.sourceTagFor(originalBound, [source], copyUsed).output), '7');
assert.strictEqual(String(api.sourceTagFor(copied, [source], copyUsed).output), '7',
  'an explicit copy can reuse an already consumed source template');
const copyFirstUsed = {};
assert.strictEqual(String(api.sourceTagFor(copied, [source], copyFirstUsed).output), '7');
assert.strictEqual(String(api.sourceTagFor(originalBound, [source], copyFirstUsed).output), '7',
  'a copy does not consume the original occurrence');
assert.strictEqual(String(api.sourceTagFor(originalBound, [source], copyFirstUsed).output), '7',
  '2026-12-14 consensus: ordinary duplicate occurrence is legal, never blocked');
const customNewline = {
  type: 2, name: 'mq:rxt', output: '11', inlineTagType: 2,
  display: { text: '<br>' }, attributes: [{ type: 1, name: 'val', value: '<br>' }],
};
const boundCustomNewline = {
  t: 'tag', name: 'mq:rxt', display: '<br>', attrs: customNewline,
  nativeRef: { sourceIndex: 0, symbol: customNewline },
};
assert.strictEqual(String(api.sourceTagFor(boundCustomNewline, [customNewline], {}).output), '11',
  'project newline Tags consume the same bound identity path as ordinary Tags');

// E287（业务文档 705 段事故）回归：弱编号同名同号的 br 与 mq:ch 在原文
// 序列中交替占位。Enter 产生的 copyOfSource 副本提示坐标错位（指向
// mq:ch）且全扫描命中多个相同源时，不得再以「无法唯一对应」拒绝——
// 任一内容一致的匹配写回等价（2026-12-14 共识：重复 occurrence 合法）。
const weakBr = {
  type: 2, name: 'mq:rxt', inlineTagType: 2,
  display: { isSpecial: true, text: '<br>' },
  attributes: [{ type: 1, name: 'displaytext', value: '<br>' }, { type: 1, name: 'val', value: '<br>' }],
};
const alternating = [];
for (let i = 0; i < 6; i += 1) {
  alternating.push(JSON.parse(JSON.stringify(weakBr)));
  alternating.push({ type: 2, name: 'mq:ch', inlineTagType: 2,
    display: { text: 'br' }, attributes: [{ type: 1, name: 'val', value: '\r\n' }] });
}
const weakUsed = {};
for (let i = 0; i < 6; i += 1) {
  const token = { t: 'tag', name: 'mq:rxt', display: '<br>',
    nativeRef: { sourceIndex: i, symbol: weakBr } };
  const got = api.sourceTagFor(token, alternating, weakUsed);
  assert(got && String(got.name) === 'mq:rxt', 'weak-numbered br #' + i + ' resolves');
}
for (let i = 0; i < 3; i += 1) {
  const copy = { t: 'tag', name: 'mq:rxt', display: '<br>',
    nativeRef: { sourceIndex: 5, symbol: weakBr, copyOfSource: true } };
  const got = api.sourceTagFor(copy, alternating, weakUsed);
  assert(got && String(got.name) === 'mq:rxt',
    'explicit copy #' + i + ' never blocks on identical weak sources (all consumed)');
}
const staleRef = { t: 'tag', name: 'mq:rxt', display: '<br>',
  nativeRef: { sourceIndex: 99, symbol: weakBr } };
assert(api.sourceTagFor(staleRef, alternating, {}) !== null,
  'stale ref with only identical weak matches falls back to kind-equivalent resolution');
console.log('TAG_IDENTITY_TEST: PASS');

// 2026-12-14 consensus (memoQ semantics): a target Tag whose kind the source
// does not contain is written as its own identity. It never consumes a source
// Tag and never blocks writeback; QA flags it instead.
const foreign = api.foreignSymbolFor({
  t: 'tag', name: 'custom:b',
  attrs: { name: 'custom:b', displayText: '${y}',
    attributes: [{ type: 1, name: 'val', value: '${y}' }] },
});
assert.strictEqual(foreign && foreign.type, 2, 'foreign Tag is written as a native inline Tag');
assert.strictEqual(foreign && foreign.name, 'custom:b');
assert.strictEqual(foreign && String(foreign.display && foreign.display.text), '${y}');
assert.strictEqual(foreign && foreign.attributes.length, 1);
assert.strictEqual(api.foreignSymbolFor({ t: 'tag' }), null,
  'a Tag without its own name/attrs cannot be written as foreign');
assert.strictEqual(api.foreignSymbolFor({ t: 'tag', nativeRef: { sourceIndex: 0 } }), null,
  'bridge never reinterprets a bound Tag as foreign');
