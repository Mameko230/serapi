// symbols 纯函数：文本/tag/token 映射契约。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

const c = { window: null };
c.window = c;
vm.createContext(c);
vm.runInContext(readBridgeSource('symbols.js'),
  c, { filename: 'symbols.js' });
const S = c.__mdSymbols;

const seg = { symbols: [
  { type: 1, value: 20320 },
  { type: 2, name: 'b', display: { text: '<b>' }, inlineTagType: 1 },
  { type: 1, value: 22909 },
] };
assert.strictEqual(S.text(seg), '你好');
assert.strictEqual(S.plainText(seg), '你好');
assert.strictEqual(S.segText(seg), '你好');
assert.strictEqual(S.haveTags(seg), true);
assert.deepStrictEqual(JSON.parse(JSON.stringify(S.tokens(seg))), [
  { t: 'text', v: '你' },
  { t: 'tag', name: 'b', display: '<b>', tagType: 'inline-closed',
    attrs: { type: 'inline-closed', name: 'b', isSpecial: false, displayText: '<b>', attributes: [] },
    raw: seg.symbols[1] },
  { t: 'text', v: '好' },
]);
const attrSeg = { symbols: [
  { type: 2, name: 'mq:rxt', display: { text: '${x}' }, inlineTagType: 2,
    attributes: [{ type: 1, name: 'val', value: '${x}' }] },
] };
const attrToken = S.tokens(attrSeg)[0];
assert.deepStrictEqual(JSON.parse(JSON.stringify(attrToken.attrs.attributes)),
  [{ type: 1, name: 'val', value: '${x}' }]);
assert.strictEqual(attrToken.tagType, 'inline-self-closed');
assert.strictEqual(attrToken.tagKind, undefined);
assert.strictEqual(S.tagPlan([{ t: 'tag', name: 'a' }], [{ t: 'tag', name: 'a' }]), true);
assert.strictEqual(S.tagPlan([], [{ t: 'tag', name: 'a' }]), false);
assert.strictEqual(S.char('20320'), '你');
assert.strictEqual(S.segmentSymbols({ segment: { symbols: [] } }).length, 0);

console.log('SYMBOLS_TEST: PASS');
