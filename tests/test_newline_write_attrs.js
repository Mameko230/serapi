// 换行 Tag 写回契约：view 节点必须复用源段 mq:ch 的 PM attrs（含 output），
// PUT symbols 也必须带同一个 output。合成 view/rows，不联网。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Promise, XMLHttpRequest: function () {} };
const { readBridgeSource } = require('./_bridge_source');
vm.createContext(context);
for (const file of ['tag_identity.js', 'segment_view.js', 'segment_api.js']) {
  vm.runInContext(readBridgeSource(file), context);
}
const viewApi = context.window.__mdSegmentView.create({ tagIdentity: context.window.__mdTagIdentity });
assert(viewApi && typeof viewApi.newWriteSegment === 'function');

const createdTags = [];
const schema = {
  marks: {},
  text: (text) => ({ isText: true, text }),
  nodes: { tag: { create: (attrs) => { createdTags.push(attrs); return { type: { name: 'tag' }, attrs }; } } },
};
const doc = {
  attrs: { rowId: 0, segmentType: 'target', locked: false },
  forEach() {},
  content: { size: 0 },
  textBetween: () => '',
};
const view = {
  dom: null,
  state: { schema, doc, tr: { replaceWith: () => ({}) } },
  dispatch() {},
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

const api = context.window.__mdSegmentApi.create({
  detect: () => 'new',
  tryFocus: () => {},
  findViewByRow: () => view,
  activeView: () => view,
  anyView: () => view,
  readView: () => ({ srcTokens: [{ t: 'tag', name: 'mq:ch', display: { text: 'br' }, attrs: sourceAttrs }] }),
  oldRead: () => ({}),
  editFlags: () => ({ tracking: false, readOnly: false }),
  writeView: viewApi.newWriteSegment,
  refreshRow: () => {},
  putRow: (rid, body) => {
    putBody = body;
    return { id: 0, meta: { status: 'edited' }, source: { symbols: [] }, target: { symbols: body.symbols } };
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
assert.ok(createdTags.length >= 1, 'view tag node created');
const nlNode = createdTags.find((attrs) => attrs && attrs.name === 'mq:ch');
assert.ok(nlNode, createdTags);
assert.strictEqual(String(nlNode.output), '1', nlNode);
assert.deepStrictEqual(JSON.parse(JSON.stringify(nlNode.attributes)), sourceAttrs.attributes);
assert.ok(putBody && Array.isArray(putBody.symbols), putBody);
const nlSymbol = putBody.symbols.find((sym) => sym && sym.name === 'mq:ch');
assert.ok(nlSymbol, putBody.symbols);
assert.strictEqual(String(nlSymbol.output), '1', nlSymbol);

const rawRxt = {
  type: 2, tagType: 1, inlineTagType: 2, name: 'mq:rxt', output: '7',
  display: { isSpecial: true, text: '${x}' },
  attributes: [{ type: 1, name: 'val', value: '${x}' }],
};
const flatRxtSymbols = viewApi.newTokenSymbols(
  [{ t: 'tag', name: 'mq:rxt', displayText: '${x}', attributes: rawRxt.attributes }],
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
const f9Symbols = viewApi.newTokenSymbols([hydratedF9Token], null, [rawRxt]);
assert.deepStrictEqual(JSON.parse(JSON.stringify(f9Symbols)), [rawRxt],
  'F9 hydrated tag falls back to canonical source symbol by name/display');

console.log('NEWLINE_WRITE_ATTRS_TEST: PASS');
