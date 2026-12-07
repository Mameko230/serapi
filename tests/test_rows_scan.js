// Explicit full-document scan must not touch the visible row window.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { readBridgeSource } = require('./_bridge_source');

const src = readBridgeSource('rows_api.js');
const context = { window: null, console, Promise, JSON, Array, Object, String, Number, Set, Map, Math, isFinite };
context.window = context;
vm.createContext(context);
vm.runInContext(src, context, { filename: 'rows_api.js' });

let fetchCalls = 0;
let pushCalls = 0;
const rowState = { rows: {}, total: 120, fetching: false };
const deps = {
  docBase: () => '/api/editor/doc',
  rowTotal: () => 120,
  state: () => rowState,
  path: () => '/doc',
  headers: () => ({}),
  entry: (raw) => ({ rowNo: Number(raw.id) + 1, rowId: String(raw.id), src: String(raw.source || ''), tgt: String(raw.target || '') }),
  fetch: async (url, init) => {
    fetchCalls += 1;
    const ids = JSON.parse(init.body).rowIds;
    return { ok: true, json: async () => ids.map((id) => ({ id, source: 'src' + id, target: 'tgt' + id })) };
  },
  push: () => { pushCalls += 1; },
};

(async () => {
  const reply = await context.window.__mdRowsApi.scan(deps, 50);
  assert.strictEqual(reply.ok, true, reply);
  assert.strictEqual(reply.rows.length, 120, 'all rows are returned');
  assert.strictEqual(reply.total, 120);
  assert.ok(fetchCalls >= 3, 'fetches multiple pages');
  assert.strictEqual(pushCalls, 0, 'scan does not replace/notify the visible window');
  assert.strictEqual(reply.rows[0].rowNo, 1);
  assert.strictEqual(reply.rows[119].src, 'src119');
  const windowReply = await context.window.__mdRowsApi.windowRows(deps, 50, 20);
  assert.strictEqual(windowReply.ok, true, windowReply);
  assert.strictEqual(windowReply.rows.length, 20);
  assert.strictEqual(windowReply.rows[0].rowNo, 51);
  // A later window must not evict the row cache needed by writeSegment by
  // explicit rowId (prefetch adjacents used to clear it, making save fail).
  const earlier = await context.window.__mdRowsApi.windowRows(deps, 0, 20);
  assert.strictEqual(earlier.ok, true, earlier);
  assert.ok(rowState.rows[51], 'earlier block row 51 remains cached');
  assert.ok(rowState.rows[20], 'new block row 20 is cached');
  assert.ok(!rowState.rows[120], 'cache still tracks the requested range');
  console.log('ROWS_SCAN_TEST: PASS');
})().catch((err) => { console.error(err.stack || err); process.exit(1); });
