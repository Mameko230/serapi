// Pure canonical Tag model: one schema/key across source, target, symbols and QA.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, JSON, Object, Array, String, Number, Math };
vm.createContext(context);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-core.js'), 'utf8'),
  context,
  { filename: 'tag-core.js' },
);
const T = context.window.SerapiTagCore;
assert.ok(T && typeof T.canonicalToken === 'function', 'tag core loaded');

const source = {
  t: 'tag', name: 'mq:rxt', tagType: 'inline-self-closed',
  display: '${x}', raw: { type: 2, tagType: 1, inlineTagType: 2 },
  attrs: {
    name: 'mq:rxt', type: 'inline-self-closed',
    displayText: '${x}',
    attributes: [
      { name: 'val', type: 1, value: '${x}' },
      { name: 'displaytext', type: 1, value: '${x}' },
    ],
  },
};
const target = {
  t: 'tag', name: 'mq:rxt', tagType: 'inline-closed',
  display: '${x}',
  raw: { type: 2, tagType: 1, inlineTagType: 2 },
  attrs: {
    name: 'mq:rxt', displayText: '${x}',
    attributes: [
      { name: 'val', type: 1, value: '${x}' },
      { name: 'displaytext', type: 1, value: '${x}' },
    ],
  },
};

const cs = T.canonicalToken(source);
const ct = T.canonicalToken(target);
assert.strictEqual(cs.canonicalKey, ct.canonicalKey, 'numeric/string tag types canonicalize equally');
assert.strictEqual(ct.tagType, 'inline-self-closed');
assert.strictEqual(ct.attrs.inlineTagType, 2);
assert.strictEqual(
  JSON.stringify(cs.attrs.attributes.map((a) => a.name)),
  JSON.stringify(['displaytext', 'val']),
  'attributes are sorted',
);
assert.strictEqual(T.visualKey({ ...source, display: '#1 ${x}' }), 'mq:rxt\u0000${x}',
  'rendered #N prefix is not part of visual identity');
assert.strictEqual(T.keys([source, { t: 'text', v: 'x' }]).length, 1, 'non-tag tokens ignored');

const symbols = [
  { type: 2, name: 'mq:rxt', inlineTagType: 2, display: { text: '${x}' },
    attributes: source.attrs.attributes },
  { type: 2, name: 'mq:ch', display: { text: 'br' } },
  { type: 1, value: 65 },
];
assert.strictEqual(JSON.stringify(T.symbolKeys(symbols)), JSON.stringify([cs.canonicalKey]),
  'newline/symbol text do not enter Tag identity');
// Enter inserts a line break: memoQ returns an unnamed, attribute-less Tag
// placeholder. It must not turn 4 business Tags into 5 in writeback validation.
assert.strictEqual(
  JSON.stringify(T.symbolKeys(symbols.concat([{ type: 2, name: '', display: { text: '' } }, { type: 2, name: '', display: '', attributes: [{ name: 'x', value: 'y' }] }]))),
  JSON.stringify([cs.canonicalKey]),
  'unnamed line-break placeholder is ignored in Tag identity');
assert.strictEqual(source.attrs.type, 'inline-self-closed', 'canonicalization does not mutate');


assert.strictEqual(T.displayValue({ t: 'tag', name: 'mq:rxt', display: '${a}' }), '${a}',
  'canonical target run display is readable without a token wrapper');
console.log('TAG_CORE_TEST: PASS');
assert.strictEqual(T.sourceAttributes(source.attrs).length, 2, 'source attrs found under attrs.attributes');
assert.strictEqual(T.sourceAttributes({ attributes: source.attrs.attributes }).length, 2, 'top-level source attrs preserved');
assert.strictEqual(T.sourceAttributes({ raw: { attributes: source.attrs.attributes } }).length, 2, 'raw source attrs preserved');
assert.strictEqual(T.sourceType(source), 'inline-self-closed', 'source Tag type is readable');



// ADR-0010: semantic identity and native source occurrence stay in one Token.
const repeatedSource = [7, 8].map((output) => T.canonicalToken({
  t: 'tag', name: 'mq:rxt', display: '${x}',
  attrs: { name: 'mq:rxt', type: 'inline-self-closed', displayText: '${x}', output,
    attributes: [{ name: 'val', type: 1, value: '${x}' }] },
  raw: { type: 2, name: 'mq:rxt', output, inlineTagType: 2,
    display: { text: '${x}' }, attributes: [{ name: 'val', type: 1, value: '${x}' }] },
}));
const repeatedTarget = repeatedSource.map((token) => ({ ...token, nativeRef: null, raw: null, attrs: {
  name: 'mq:rxt', type: 'inline-self-closed', displayText: '${x}',
  attributes: [{ name: 'val', type: 1, value: '${x}' }],
} }));
const boundRepeated = T.bindSourceTags(repeatedTarget, repeatedSource);
assert.deepStrictEqual(boundRepeated.map((token) => String(token.nativeRef.output)), ['7', '8'],
  'identical repeated Tags bind by complete occurrence group order');
assert.deepStrictEqual(boundRepeated.map((token) => token.nativeRef.occurrence), [0, 1]);
assert.strictEqual(T.verifySymbols(boundRepeated, repeatedSource.map((token) => token.raw)).ok, true,
  'strict readback accepts exact occurrence output and attributes');
const swappedReadback = T.verifySymbols(boundRepeated, repeatedSource.map((token) => token.raw).reverse());
assert.strictEqual(swappedReadback.ok, false, 'sorted-key comparison can no longer hide swapped occurrences');
const wrongAttrs = repeatedSource.map((token) => ({ ...token.raw, attributes: [{ name: 'val', type: 1, value: 'wrong' }] }));
assert.strictEqual(T.verifySymbols(boundRepeated, wrongAttrs).ok, false,
  'readback verifies complete native attributes');
const legacyAmbiguous = T.bindSourceTags([{
  t: 'tag', name: 'mq:rxt', display: '${x}',
  attrs: { name: 'mq:rxt', displayText: '${x}', attributes: source.attrs.attributes },
}], repeatedSource);
assert.ok(legacyAmbiguous[0].nativeError, 'partial legacy duplicate group is explicitly ambiguous');
assert.strictEqual(T.verifySymbols(legacyAmbiguous, [repeatedSource[0].raw]).ok, false,
  'ambiguous legacy Tag cannot pass writeback verification');
const identicalSource = T.sourceOccurrences([repeatedSource[0], repeatedSource[0], repeatedSource[0]]);
const explicitHitSubset = [identicalSource[1], identicalSource[0]];
const boundHitSubset = T.bindSourceTags(explicitHitSubset, identicalSource);
assert.deepStrictEqual(boundHitSubset.map((token) => token.nativeRef && token.nativeRef.sourceIndex), [1, 0],
  'TM subset binds the explicit source occurrence instead of rejecting a partial duplicate group');
assert.ok(boundHitSubset.every((token) => !token.nativeError),
  'explicit hit occurrences survive hydration without ambiguity');
const invalidHitOccurrence = {
  ...identicalSource[0],
  nativeRef: { ...identicalSource[0].nativeRef, occurrence: 99 },
};
assert.ok(T.bindSourceTags([invalidHitOccurrence], identicalSource)[0].nativeError,
  'stale occurrence evidence cannot select an unrelated source Tag');
const noOutputReadback = repeatedSource.map((token) => ({ ...token.raw, output: undefined }));
assert.strictEqual(T.verifySymbols(boundRepeated, noOutputReadback).ok, false,
  'view readback must prove native output');
assert.strictEqual(T.verifySymbols(boundRepeated, noOutputReadback, { allowMissingNativeIds: true }).ok, true,
  'direct row API can omit IDs only while order and full native attrs still match exactly');
assert.strictEqual(T.verifySymbols(boundRepeated, wrongAttrs, { allowMissingNativeIds: true }).ok, false,
  'direct readback never relaxes native attribute verification');
assert.strictEqual(T.verifySymbols(boundRepeated, repeatedSource.map((token) => token.raw).reverse(), { allowMissingNativeIds: true }).ok, false,
  'direct readback still rejects swapped occurrences');

// Weak snapshot writeback: the Tag is already bound to its unique source
// occurrence, but output/NumID have not loaded yet. The write response is
// authoritative when it returns the same semantic identity with IDs filled
// in; the view path never tolerates a response that omits expected IDs.
const weakBound = boundRepeated.map((token) => ({
  ...token,
  attrs: { ...token.attrs, output: undefined },
  raw: { ...token.raw, output: undefined },
  nativeRef: {
    ...token.nativeRef,
    output: undefined,
    symbol: { ...token.nativeRef.symbol, output: undefined, NumID: undefined },
  },
}));
assert.strictEqual(T.verifySymbols(weakBound, repeatedSource.map((token) => token.raw)).ok, true,
  'view readback accepts server-authoritative IDs for a weak bound Tag');
assert.strictEqual(T.verifySymbols(boundRepeated, noOutputReadback).ok, false,
  'view readback still rejects missing IDs when the expectation carries them');

// Real memoQ ProseMirror detail has native output in attrs, not raw.type=2.
// A legacy target may have lost display/attribute names; unique native output
// recovers the source occurrence without guessing from its degraded semantics.
const pmSource = {
  t: 'tag', name: 'mq:rxt', display: '${x}',
  attrs: { name: 'mq:rxt', type: 'inline-self-closed', displayText: '${x}', output: '41',
    attributes: { val: { name: 'val', type: 1, value: '${x}' },
      displaytext: { name: 'displaytext', type: 1, value: '${x}' } } },
};
const degradedTarget = {
  t: 'tag', name: 'mq:rxt', display: '',
  attrs: { name: 'mq:rxt', type: 'inline-self-closed', displayText: '', output: '99',
    attributes: [{ name: '0', type: 1, value: '${x}' }, { name: '1', type: 1, value: '${x}' }] },
};
const recovered = T.bindSourceTags([degradedTarget], [pmSource])[0];
assert.strictEqual(String(recovered.nativeRef.output), '41', 'PM attrs produce a native reference');
assert.strictEqual(recovered.nativeError || '', '', 'unique native output recovers a degraded legacy target');
assert.strictEqual(recovered.canonicalKey, T.canonicalToken(pmSource).canonicalKey,
  'recovery restores source display and full source attributes');
assert.strictEqual(T.verifySymbols([recovered], [recovered.nativeRef.symbol]).ok, true,
  'recovered PM native identity survives strict readback');
const duplicateOutput = [pmSource, { ...pmSource, attrs: { ...pmSource.attrs } }];
assert.ok(T.bindSourceTags([degradedTarget], duplicateOutput)[0].nativeError,
  'a repeated native output is ambiguous and cannot be guessed');

// E276: the rule dialog suggests a human-readable label. The locating key is
// the rule pattern (internal name); the label only needs to read well, so
// memoQ displayText decorations are stripped ("<br>" -> "br", "#1 <br>" -> "br").
assert.strictEqual(T.suggestRuleLabel({ t: 'tag', name: 'mq:rxt', display: '<br>' }, ''), 'br');
assert.strictEqual(T.suggestRuleLabel({ t: 'tag', name: 'b', display: '</b>' }, ''), 'b');
assert.strictEqual(T.suggestRuleLabel({ t: 'tag', name: 'mq:rxt', display: '#3 <br>' }, ''), 'br',
  'NumID prefix is stripped before the brackets');
assert.strictEqual(T.suggestRuleLabel({ t: 'tag', name: 'x', display: 'abc' }, ''), 'abc',
  'plain display passes through');
assert.strictEqual(T.suggestRuleLabel({ t: 'tag', name: 'x', display: '<br>' }, 'v1'), 'v1',
  'an explicit value wins over display');
