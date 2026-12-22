// rows_store 纯数据：状态生命周期 / 单行映射 / 列表投影。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

const c = { location: { pathname: '/p/docs/d' } };
c.window = c;
c.__md = {};
vm.createContext(c);
vm.runInContext(readBridgeSource('rows_store.js'),
  c, { filename: 'rows_store.js' });
const R = c.__mdRowsStore;

const st = R.state();
assert.strictEqual(st.doc, '/p/docs/d');
assert.deepStrictEqual(R.state(), st); // 同文档复用
st.rows[2] = { rowNo: 2, rowId: '1' };
st.rows[1] = { rowNo: 1, rowId: '0' };
st.total = 2;
st.next = 2;
const list = R.list(st, 0, 2);
assert.deepStrictEqual(JSON.parse(JSON.stringify(list.rows.map((r) => r.rowNo))), [1, 2]);
assert.strictEqual(list.cached, 2);
assert.strictEqual(list.done, true);

const entry = R.entry({ id: 4, meta: { isLocked: true, matchRate: 85, status: 'edited' },
  source: {}, target: {} }, () => 'src', () => 'edited');assert.strictEqual(entry.rowNo, 5);
assert.strictEqual(entry.rowId, '4');
assert.strictEqual(entry.locked, true);
assert.strictEqual(entry.tmRate, 85);
assert.strictEqual(entry.status, 'edited');
assert.strictEqual(R.entry({ id: -1 }, () => '', () => '', () => ''), null);

const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'api', 'rows.json'), 'utf8'));
assert.strictEqual(fixture._fixture.synthetic, true);
const color = fixture.response[0].source.symbols[1];
const amount = {
  ...color,
  display: { isSpecial: true, text: '{coins}' },
  attributes: [{ type: 1, name: 'val', value: '{coins}' }],
};
const tagged = R.entry({ id: 0, source: { symbols: [color, amount] }, target: { symbols: [color] } },
  () => '', () => 'edited');
assert.strictEqual(tagged.srcRuns[1].token.display, '{coins}');
assert.deepStrictEqual(tagged.srcRuns[1].token.raw, amount);
assert.deepStrictEqual(tagged.tgtRuns[0].token.raw, color);
vm.runInContext(require('./_bridge_source').readBridgeSource('tag_identity.js'), c);
vm.runInContext(readBridgeSource('adapter_dom.js'), c);
c.__serapiBridge = { require: (id) => id === 'adapter_dom.js' ? c.__mdAdapterDom : null };
vm.runInContext(readBridgeSource('segment_view.js'), c);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-core.js'), 'utf8'), c);
const view = c.__mdSegmentView.create({ tagIdentity: c.__mdTagIdentity });
const bound = c.SerapiTagCore.bindSourceTags(
  [tagged.srcRuns[1].token, tagged.tgtRuns[0].token],
  [tagged.srcRuns[0].token, tagged.srcRuns[1].token]);
const symbols = view.newTokenSymbols(bound, null, [color, amount]);
assert.deepStrictEqual(JSON.parse(JSON.stringify(symbols)), [amount, color],
  'same-name placeholders must retain their own attrs when saved in the new order');

// ADR-0022: opaque ids stay strings; positions never derived unless legacy dense.
assert.strictEqual(R.normalizeRowId('007'), '007');
assert.strictEqual(R.normalizeRowId('row-a:β'), 'row-a:β');
assert.strictEqual(R.denseRowNo('007'), null);
const opaque = R.entry({ id: 'row-a:β', rowNo: 7, meta: {}, source: {}, target: {} }, () => '', () => '', () => '');
assert.strictEqual(opaque.rowId, 'row-a:β');
assert.strictEqual(opaque.rowNo, 7, 'rowNo comes from adapter supplied display position');
const sparse = R.entry({ id: '007', rowNo: 2, meta: {}, source: {}, target: {} }, () => '', () => '', () => '');
assert.strictEqual(sparse.rowId, '007', 'leading zero preserved');
assert.strictEqual(sparse.rowNo, 2);
assert.strictEqual(R.entry({ id: '', rowNo: 1 }, () => '', () => '', () => ''), null);
R.reset();
assert.notStrictEqual(R.state(), st);
assert.strictEqual(R.state().doc, '/p/docs/d');

console.log('ROWS_STORE_TEST: PASS');
