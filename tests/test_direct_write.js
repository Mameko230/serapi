const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = require('./_bridge_source').readBridgeSource('segment_api.js');
const context = { window: {}, console };
vm.createContext(context);
vm.runInContext(source, context);

const calls = [];
const pushes = [];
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
  push: (type, data) => pushes.push({ type, data }),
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
assert.strictEqual(pushes.some((p) => p.type === 'row-view-stale'), false,
  'unmounted view write does not mark Engine view stale');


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

// A: even when the Engine target view IS mounted, writeSegment must use the
// single rowId PUT path. Dispatching the live ProseMirror editor arms memoQ's
// own autosave, which can land after confirm and revert the row to edited.
calls.length = 0;
let viewWrites = 0;
const mountedView = {
  state: { doc: { attrs: { rowId: '10', segmentType: 'target', locked: false } } },
  dispatch() { throw new Error('writeSegment must not dispatch the mounted Engine view'); },
};
const api3 = context.window.__mdSegmentApi.create({
  ...deps,
  findViewByRow: () => mountedView,
  activeView: () => mountedView,
  anyView: () => mountedView,
  readView: () => ({ srcTokens: [] }),
  writeView: () => { viewWrites += 1; return { ok: true }; },
  push: (type, data) => pushes.push({ type, data }),
});
const result3 = api3.writeSegment([{ t: 'text', v: 'T' }], '10');
assert(result3 && result3.ok && result3.direct === true, 'mounted view still uses the direct rowId PUT');
assert.strictEqual(viewWrites, 0, 'mounted view must not be dispatched (no second writer)');
assert.strictEqual(calls.length, 1, 'single-writer: exactly one PUT even with a mounted view');
assert.strictEqual(calls[0].rid, '10');
const stalePush = pushes.reverse().find((p) => p.type === 'row-view-stale');
assert.ok(stalePush && String(stalePush.data.rowId) === '10',
  'mounted view write requests read-only Engine view refresh');

// The host must consume that request: mark stale and reload only on next show
// (never write into the live editor and never reload while settlement runs).
const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'electron', 'main.js'), 'utf8');
assert.ok(mainSrc.includes("parsed.type === 'row-view-stale'") && mainSrc.includes('engineViewStale'),
  'main tracks the stale Engine view request');
assert.ok(/if \(engineViewStale\) \{\s*engineViewStale = false;\s*reloadEngineNow\(\);/.test(mainSrc),
  'Engine view reloads read-only the next time it is shown');

// P0-08: write failures must be stable/redacted before they reach the
// workspace. Drive the real writeSegment catch path.
const secretGuid = '11111111-2222-3333-4444-555555555555';
const leakApi = context.window.__mdSegmentApi.create({
  ...deps,
  tokenSymbols: () => {
    throw new Error('boom https://secret.example/projects/x?token=secret-value id ' + secretGuid);
  },
});
const leak = leakApi.writeSegment([{ t: 'text', v: 'T' }], '10');
assert.strictEqual(leak.ok, false);
assert.ok(leak.err.startsWith('write ERR '), leak.err);
assert.ok(leak.err.includes('[redacted-url]'), 'URLs are redacted before returning write errors: ' + leak.err);
assert.ok(leak.err.includes('[redacted-id]'), 'GUIDs are redacted before returning write errors: ' + leak.err);
assert.ok(!leak.err.includes('secret.example') && !leak.err.includes(secretGuid) && !leak.err.includes('secret-value'),
  'the raw URL/GUID/query never surfaces in the write error: ' + leak.err);
const networkApi = context.window.__mdSegmentApi.create({
  ...deps,
  tokenSymbols: () => { throw new Error('Failed to load resource: net::ERR_CONNECTION_RESET'); },
});
const network = networkApi.writeSegment([{ t: 'text', v: 'T' }], '10');
assert.strictEqual(network.ok, false);
assert.strictEqual(network.err, 'write ERR network-error',
  'network failures map to the stable network-error code instead of raw XHR/URL details');

console.log('DIRECT_WRITE_TEST: PASS');
