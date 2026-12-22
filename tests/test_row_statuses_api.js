// 只读状态刷新契约：statuses() 必须走 metaOnly POST /rows，回写行缓存，
// 不碰正文/缓存窗。合成 fetch，不联网。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

const source = readBridgeSource('rows_api.js');
const context = { window: {}, console, Promise };
vm.createContext(context);
vm.runInContext(source, context);
const api = context.window.__mdRowsApi;
assert(api && typeof api.statuses === 'function', 'statuses exported');

const cache = { doc: '/doc', rows: { 1: { rowNo: 1, rowId: '0', status: 'edited' } } };
const calls = [];
const deps = {
  state: () => cache,
  path: () => '/doc',
  docBase: () => '/api/editor/projects/p/docs/d',
  headers: () => ({ 'X-Requested-With': 'XMLHttpRequest' }),
  fetch: (url, init) => {
    calls.push({ url, init });
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve([
        { id: 0, meta: { status: 'manuallyConfirmed' } },
        { id: 1, meta: { status: 'reviewer1Confirmed' } },
        { id: 2, meta: {} },
      ]),
    });
  },
  rowStatus: (meta) => {
    const status = String((meta && meta.status) || '').toLowerCase();
    if (status.includes('reviewer1')) return 'reviewer1';
    if (status.includes('confirmed')) return 'confirmed';
    return 'edited';
  },
};

(async () => {
  const result = await api.statuses(deps, ['0', 1, 1, -1, 'x']);
  assert.strictEqual(result.ok, true, result);
  assert.strictEqual(calls.length, 1, 'one POST');
  assert.strictEqual(calls[0].init.method, 'POST');
  assert.ok(calls[0].url.endsWith('/rows'), calls[0].url);
  assert.deepStrictEqual(JSON.parse(calls[0].init.body), { rowIds: ['0', '1', '-1', 'x'], scope: 'metaOnly' });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(result.rows)), [
    { rowId: '0', rowNo: 1, status: 'confirmed' },
    { rowId: '1', rowNo: 2, status: 'reviewer1' },
  ]);
  assert.strictEqual(cache.rows[1].status, 'confirmed', 'cache patched');

  const empty = await api.statuses(deps, []);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(empty)), { ok: true, rows: [] });

  const failed = await api.statuses({
    ...deps,
    fetch: () => Promise.resolve({ ok: false, status: 500 }),
  }, [0]);
  assert.strictEqual(failed.ok, false);
  assert.ok(failed.err.includes('HTTP 500'), failed.err);

  console.log('ROW_STATUSES_API_TEST: PASS');
})().catch((err) => { console.error(err.stack || err); process.exit(1); });
