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

