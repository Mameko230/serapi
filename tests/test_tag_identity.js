// Bridge source-Tag lookup: exact raw first, canonical name/display fallback.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');
const context = { window: {}, console, JSON, Object, String };
context.window = context;
vm.createContext(context);
vm.runInContext(readBridgeSource('tag_identity.js'), context);
const api = context.window.__mdTagIdentity;
const source = {
  type: 2, name: 'mq:rxt', output: '7',
  display: { isSpecial: true, text: '${x}' },
  attributes: [{ type: 1, name: 'val', value: '${x}' }],
};
const used = {};
const exact = api.sourceTagFor({ t: 'tag', name: 'mq:rxt', display: '${x}', raw: source }, [source], used);
assert.strictEqual(exact, source, 'exact raw symbol is reused');
assert.strictEqual(used[0], true);

const used2 = {};
const hydrated = {
  t: 'tag', name: 'mq:rxt', display: '${x}',
  raw: { ...source, output: '99', cacheField: true },
  attrs: { name: 'mq:rxt', displayText: '${x}', attributes: source.attributes },
};
const fallback = api.sourceTagFor(hydrated, [source], used2);
assert.strictEqual(fallback, source, 'hydrated token reuses canonical source symbol by display');
assert.strictEqual(used2[0], true);
assert.strictEqual(api.sourceTagFor({ t: 'tag', name: 'mq:rxt', display: 'other' }, [source], {}), null,
  'different visible value is not silently paired');
console.log('TAG_IDENTITY_TEST: PASS');
