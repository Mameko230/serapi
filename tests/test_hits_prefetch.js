// Adjacent TM/TB prefetch must be rowId-based and reuse raw cache.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { readBridgeSource, installBridgeShim } = require('./_bridge_source');

const src = readBridgeSource('hits_api.js');
const context = { window: null, console, Promise, JSON, Array, Object, String, Number, Map, Set, Date, isFinite };
context.window = context;
context.location = { pathname: '/doc-a' };
context.window.__mdHits = { map: (entries) => ({ tm: entries.slice(), tb: [], at: [] }) };
context.window.__md = {};
vm.createContext(context);
installBridgeShim(context);
vm.runInContext(src, context, { filename: 'hits_api.js' });

let activeRow = 1;
let fetched = 0;
const pushed = [];
const deps = {
  docBase: () => '/api/editor/doc',
  rowId: (rowNo) => String(Number(rowNo) - 1),
  fetch: async (url) => {
    fetched += 1;
    const row = Number(String(url).match(/rows\/(\d+)\/hits/)[1]);
    return { ok: true, json: async () => [{ row }] };
  },
  activeView: () => ({ state: { doc: { attrs: { rowId: String(activeRow - 1) } } } }),
  anyView: () => null,
  currentSourceTokens: () => [],
  push: (type, payload) => pushed.push({ type, payload }),
};
const api = context.window.__mdHitsApi.create(deps);

(async () => {
  api.prefetchHits(2, '1');
  await new Promise((r) => setTimeout(r, 5));
  assert.strictEqual(fetched, 1, 'prefetch fetches adjacent raw hits');
  // Engine view may still show row 1 while workspace window advanced to row 2.
  api.fetchHits(2, (err) => { throw new Error(err); }, '1');
  await new Promise((r) => setTimeout(r, 5));
  assert.strictEqual(fetched, 1, 'selected row reuses prefetched raw cache');
  assert.ok(pushed.some((item) => item.type === 'tm-hits' && item.payload.row === 2), 'cached hits are mapped for the selected row');
  assert.strictEqual(activeRow, 1, 'hits loading does not require the Engine view row to match');
  api.invalidateHits();
  api.fetchHits(2, (err) => { throw new Error(err); }, '1');
  await new Promise((r) => setTimeout(r, 5));
  assert.strictEqual(fetched, 2, 'term mutation invalidation bypasses the 60s raw cache');
  console.log('HITS_PREFETCH_TEST: PASS');
})().catch((err) => { console.error(err.stack || err); process.exit(1); });
