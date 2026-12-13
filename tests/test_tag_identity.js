// Bridge consumes a workspace-bound nativeRef and only uniquely recovers legacy tokens.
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
const exact = api.sourceTagFor({ t: 'tag', name: 'mq:rxt', display: '${x}', raw: source }, [source], used);
assert.deepStrictEqual(JSON.parse(JSON.stringify(exact)), source, 'exact raw symbol is reused');
assert.strictEqual(used[0], true);

const used2 = {};
const hydrated = {
  t: 'tag', name: 'mq:rxt', display: '${x}',
  raw: { ...source, output: '99', cacheField: true },
  attrs: { name: 'mq:rxt', displayText: '${x}', attributes: source.attributes },
};
const fallback = api.sourceTagFor(hydrated, [source], used2);
assert.deepStrictEqual(JSON.parse(JSON.stringify(fallback)), source,
  'a single semantic source candidate recovers a legacy hydrated token');
assert.strictEqual(used2[0], true);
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
assert.strictEqual(api.sourceTagFor(bound, [source, repeated], boundUsed), null,
  'the same source occurrence cannot be consumed twice');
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
  'sourceIndex counts ordinary occurrences, not newline symbols');
console.log('TAG_IDENTITY_TEST: PASS');
