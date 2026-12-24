// 换行 Tag 单通道写回契约（A）：即使目标 view 已挂载，writeSegment 也只走
// rowId PUT，不得 dispatch memoQ 活编辑器；PUT 里的 mq:ch 仍复用源段
// output/属性（从只读源 view 补齐），direct 结果返回服务端 readback。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Promise, XMLHttpRequest: function () {} };
const { readBridgeSource } = require('./_bridge_source');
vm.createContext(context);
context.window.__serapiBridge = context.__serapiBridge = { require: (id) => id === 'adapter_dom.js' ? context.window.__mdAdapterDom : null };
for (const file of ['adapter_dom.js', 'tag_identity.js', 'segment_view.js', 'segment_api.js']) {
  vm.runInContext(readBridgeSource(file), context);
}
const viewApi = context.window.__mdSegmentView.create({ tagIdentity: context.window.__mdTagIdentity });
assert(viewApi && typeof viewApi.newWriteSegment === 'function');

const schema = {
  marks: {},
  text: (text) => ({ isText: true, text, marks: [] }),
  nodes: { tag: { create: (attrs) => ({ type: { name: 'tag' }, attrs }) } },
};
const doc = {
  attrs: { rowId: 0, segmentType: 'target', locked: false },
  forEach() {},
  content: { size: 0 },
  textBetween: () => '',
};
const view = {
  dom: null,
  state: { schema, doc, tr: { replaceWith: (from, to, nodes) => ({ nodes }) } },
  dispatch() { throw new Error('writeSegment must not dispatch into the live Engine view'); },
};

const sourceAttrs = {
  type: 'inline-closed', name: 'mq:ch', output: '1', isSpecial: true, displayText: 'br',
  attributes: [{ type: 1, name: 'val', value: '\r\n' }],
};
const rawSourceTag = {
  type: 2, tagType: 1, inlineTagType: 2, name: 'mq:ch',
  display: { isSpecial: true, text: 'br' },
  attributes: [{ type: 1, name: 'val', value: '\r\n' }],
};
let putBody = null;
let viewWrites = 0;

const api = context.window.__mdSegmentApi.create({
  detect: () => 'new',
  tryFocus: () => {},
  findViewByRow: () => view,
  activeView: () => view,
  anyView: () => view,
  readView: () => ({ srcTokens: [{ t: 'tag', name: 'mq:ch', display: { text: 'br' }, attrs: sourceAttrs }] }),
  oldRead: () => ({}),
  editFlags: () => ({ tracking: false, readOnly: false }),
  writeView: () => { viewWrites += 1; return { ok: true }; },
  refreshRow: () => {},
  putRow: (rid, body) => {
    putBody = body;
    return { id: 0, meta: { status: 'edited' }, source: { symbols: [] },
      target: { symbols: body.symbols.map((symbol) => ({ ...symbol, output: undefined })) } };
  },
  tokenSymbols: viewApi.newTokenSymbols,
  rowStatus: () => 'edited',
  symbolsText: () => 'AB',
  symbolsPlain: () => 'AB',
  rowsState: () => ({ rows: { 1: { rowNo: 1, rowId: '0', srcTags: [rawSourceTag] } } }),
  oldWrite: () => ({}),
  push: () => {},
});

const wrote = api.writeSegment(
  [{ t: 'text', v: 'A' }, { t: 'newline' }, { t: 'text', v: 'B' }], '0');
assert.strictEqual(wrote.ok, true, wrote);
assert.strictEqual(viewWrites, 0, 'single-writer: a mounted target view must not be dispatched');
assert.strictEqual(wrote.direct, true, 'single-writer: result is a direct row PUT');
assert.ok(putBody && Array.isArray(putBody.symbols), putBody);
const nlSymbol = putBody.symbols.find((sym) => sym && sym.name === 'mq:ch');
assert.ok(nlSymbol, putBody.symbols);
assert.strictEqual(String(nlSymbol.output), '1', nlSymbol);
assert.deepStrictEqual(JSON.parse(JSON.stringify(nlSymbol.attributes)), [
  { type: 1, name: 'val', value: '\r\n' },
], 'wire format keeps name-keyed attributes as an array');
const readbackNl = wrote.targetSymbols.find((sym) => sym && sym.name === 'mq:ch');
assert.ok(readbackNl, 'direct write keeps server target symbols for Tag verification');
assert.strictEqual(readbackNl.output, undefined,
  'direct readback is the server response; missing native output is tolerated by direct verification');

const rawRxt = {
  type: 2, tagType: 1, inlineTagType: 2, name: 'mq:rxt', output: '7',
  display: { isSpecial: true, text: '${x}' },
  attributes: [{ type: 1, name: 'val', value: '${x}' }],
};
const flatRxtSymbols = viewApi.newTokenSymbols(
  [{ t: 'tag', name: 'mq:rxt', displayText: '${x}', attributes: rawRxt.attributes,
    nativeRef: { sourceIndex: 0, occurrence: 0, symbol: rawRxt } }],
  null,
  [rawRxt],
);
assert.deepStrictEqual(JSON.parse(JSON.stringify(flatRxtSymbols)), [rawRxt],
  'flat source-tag tokens reuse the canonical source symbol');

// F9 can carry a hydrated source token whose `raw` is not byte-identical to
// the cached source symbol (extra fields/NumID order). Name+display must still
// recover the canonical symbol instead of writing a bare .rxt.
const hydratedF9Token = {
  t: 'tag', name: 'mq:rxt', display: { text: '${x}' },
  attrs: {
    name: 'mq:rxt', type: 'inline-closed', displayText: '${x}',
    attributes: rawRxt.attributes,
  },
  raw: { ...rawRxt, output: '99', extraCacheField: 'diff' },
};
// 2026-12-14 consensus: a Tag with its own complete identity but no nativeRef
// is foreign — written as its own symbol, never consuming a source occurrence.
const foreignSymbols = viewApi.newTokenSymbols([hydratedF9Token], null, [rawRxt]);
assert.strictEqual(foreignSymbols.length, 1);
assert.strictEqual(String(foreignSymbols[0].output), '99',
  'a no-ref Tag writes its own identity instead of consuming a source occurrence');
assert.strictEqual(foreignSymbols[0].attributes.length, 1);
const boundF9Token = { ...hydratedF9Token,
  nativeRef: { sourceIndex: 0, occurrence: 0, symbol: rawRxt } };
const f9Symbols = viewApi.newTokenSymbols([boundF9Token], null, [rawRxt]);
assert.deepStrictEqual(JSON.parse(JSON.stringify(f9Symbols)), [rawRxt],
  'a workspace-bound F9 Tag consumes its canonical source symbol');

const repeatedRxt = { ...rawRxt, output: '8' };
const boundRepeated = {
  ...hydratedF9Token,
  nativeRef: { sourceIndex: 1, occurrence: 1, symbol: repeatedRxt },
};
const repeatedSymbols = viewApi.newTokenSymbols([boundRepeated], null, [rawRxt, repeatedRxt]);
assert.strictEqual(String(repeatedSymbols[0].output), '8',
  'PUT consumes the exact workspace-bound occurrence');
const foreignAgainstTwo = viewApi.newTokenSymbols([hydratedF9Token], null, [rawRxt, repeatedRxt]);
assert.strictEqual(String(foreignAgainstTwo[0].output), '99',
  'ambiguity among source Tags is irrelevant for a foreign Tag: its own identity wins');

// E279: the wire format is UTF-16 code units (server type is System.UInt16).
// A non-BMP character (code point > 0xFFFF, e.g. an emoji) must split into a
// surrogate pair; one oversized code-point value makes memoQ reject the whole
// PUT with HTTP 400 "Error converting value … to type 'System.UInt16'".
const emojiText = viewApi.newTokenSymbols([{ t: 'text', v: 'A\uD83D\uDE31B' }], null, []);
const emojiValues = JSON.parse(JSON.stringify(emojiText.map((s) => s.value)));
assert.deepStrictEqual(emojiValues, [65, 0xD83D, 0xDE31, 66],
  'non-BMP text splits into UTF-16 surrogate-pair symbols');
const bmpText = viewApi.newTokenSymbols([{ t: 'text', v: '中文\u00A0' }], null, []);
const bmpValues = JSON.parse(JSON.stringify(bmpText.map((s) => s.value)));
assert.deepStrictEqual(bmpValues, [0x4E2D, 0x6587, 0xA0],
  'BMP text keeps one symbol per character');

console.log('NEWLINE_WRITE_ATTRS_TEST: PASS');
