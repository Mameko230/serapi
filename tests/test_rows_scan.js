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
    // memoQ returns HTTP 500 when a page asks past the last row; enforce the
    // same boundary in the fake so a missing total clamp fails loudly.
    if (ids.some((id) => id >= 120)) return { ok: false, status: 500 };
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
  // Paged scan returns one bounded page without accumulating earlier pages.
  const callsBeforePages = fetchCalls;
  const page = await context.window.__mdRowsApi.scanPage(deps, 50, 50);
  assert.strictEqual(page.ok, true, page);
  assert.strictEqual(page.rows.length, 50);
  assert.strictEqual(page.rows[0].rowNo, 51);
  assert.strictEqual(page.rows[49].rowNo, 100);
  assert.strictEqual(page.done, false);
  assert.strictEqual(fetchCalls, callsBeforePages + 1, 'a paged request fetches exactly one page');
  const lastPage = await context.window.__mdRowsApi.scanPage(deps, 50, 100);
  assert.strictEqual(lastPage.rows.length, 20, 'the short final page is returned as-is');
  assert.strictEqual(lastPage.done, true, 'a short page tells the caller to stop');
  const exactEnd = await context.window.__mdRowsApi.scanPage({ ...deps, rowTotal: () => 100, state: () => ({ total: 100 }) }, 50, 50);
  assert.strictEqual(exactEnd.rows.length, 50);
  assert.strictEqual(exactEnd.done, true, 'a full page ending exactly at total also stops');
  const pastEnd = await context.window.__mdRowsApi.scanPage(deps, 50, 120);
  assert.strictEqual(pastEnd.ok, true, pastEnd);
  assert.strictEqual(pastEnd.rows.length, 0);
  assert.strictEqual(pastEnd.done, true);
  // An authoritative total from /rows/meta wins over a transient DOM total.
  // Without this override an early scan would stop at the stale 100-row window.
  const staleDeps = { ...deps, rowTotal: () => 100, state: () => ({ ...rowState, total: 100 }) };
  const overridePage = await context.window.__mdRowsApi.scanPage(staleDeps, 50, 50, 120);
  assert.strictEqual(overridePage.ok, true, overridePage);
  assert.strictEqual(overridePage.rows.length, 50, 'explicit total extends the scan past the DOM window');
  assert.strictEqual(overridePage.rows[0].rowNo, 51);
  assert.strictEqual(overridePage.done, false, 'explicit total keeps a non-final page open');
  const overrideLast = await context.window.__mdRowsApi.scanPage(staleDeps, 50, 100, 120);
  assert.strictEqual(overrideLast.rows.length, 20);
  assert.strictEqual(overrideLast.done, true, 'explicit total marks the final page done');
  assert.strictEqual(pushCalls, 0, 'paged scan also never touches the visible window');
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
