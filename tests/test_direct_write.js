const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = require('./_bridge_source').readBridgeSource('segment_api.js');
const context = { window: {}, console };
vm.createContext(context);
vm.runInContext(source, context);

const calls = [];
const cachedRow = { rowNo: 11, rowId: '10', locked: false, srcTags: [] };
const fakeView = { state: { doc: { attrs: {} } } };
const deps = {
  detect: () => 'new',
  tryFocus: () => false,
  findViewByRow: () => null,
  activeView: () => fakeView,
  anyView: () => fakeView,
  editFlags: () => ({ tracking: false, readOnly: false }),
  rowsState: () => ({ rows: { 11: cachedRow } }),
  putRow: (rid, body) => {
    calls.push({ rid: String(rid), side: body.side, symbols: body.symbols });
    return {
      id: 10,
      meta: { status: 'edited' },
      source: { symbols: [] },
      target: { symbols: body.symbols },
    };
  },
  tokenSymbols: (tokens) => tokens.map((t) => (t.t === 'text' ? { type: 1, value: t.v.charCodeAt(0) } : { type: 2, name: t.name })),
  symbolsText: () => 'T',
  symbolsPlain: () => '',
  rowStatus: () => 'edited',
  push: () => {},
  refreshRow: () => {},
};

const api = context.window.__mdSegmentApi.create(deps);
const result = api.writeSegment([{ t: 'text', v: 'T' }], '10');
assert(result && result.ok, 'direct write should succeed without a mounted view');
assert(result.direct === true, 'direct path is reported');
assert.strictEqual(result.rowNo, 11);
assert.strictEqual(calls.length, 1, 'one PUT is issued');
assert.strictEqual(calls[0].rid, '10');
assert.strictEqual(calls[0].side, 'target');
assert.deepStrictEqual(calls[0].symbols, [{ type: 1, value: 84 }]);


// Stale/unmounted view + row absent from window cache: fetch just this row
// and PUT it directly. Never fall back to the active view.
const fetchedCalls = [];
const deps2 = {
  ...deps,
  rowsState: () => ({ rows: {} }),
  fetchRowForWrite: (rid) => { fetchedCalls.push(String(rid)); return cachedRow; },
};
const api2 = context.window.__mdSegmentApi.create(deps2);
const result2 = api2.writeSegment([{ t: 'text', v: 'T' }], '10');
assert(result2 && result2.ok && result2.direct === true, 'cache-miss direct write should fetch the target row');
assert.deepStrictEqual(fetchedCalls, ['10'], 'only the selected rowId is fetched');

console.log('DIRECT_WRITE_TEST: PASS');
