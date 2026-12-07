// 原生进度契约：rowMeta() 必须 GET /rows/meta，不传查询参数，不把 words
// 改写成 characters；只保留 progress 数值与 counts 数值。合成 fetch，不联网。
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
assert(api && typeof api.meta === 'function', 'meta exported');

const calls = [];
const deps = {
  state: () => ({ doc: '/doc', rows: {} }),
  path: () => '/doc',
  docBase: () => '/api/editor/projects/p/docs/d',
  headers: () => ({ 'X-Requested-With': 'XMLHttpRequest' }),
  fetch: (url, init) => {
    calls.push({ url, init });
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({
        progress: { all: 150820, completed: 640, percentage: 0.42, unit: 'characters', role: 'reviewer2' },
        counts: { all: 2150, trConfirmed: 12, r1Confirmed: 3, r2Confirmed: 0, bad: 'x' },
      }),
    });
  },
};

(async () => {
  const result = await api.meta(deps);
  assert.strictEqual(result.ok, true, result);
  assert.strictEqual(calls.length, 1, 'one GET');
  assert.strictEqual(calls[0].init.method, 'GET');
  assert.ok(calls[0].url.endsWith('/rows/meta'), calls[0].url);
  assert.strictEqual(calls[0].init.body, undefined, 'no body');
  assert.ok(!calls[0].url.includes('?'), 'no query params');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(result.progress)), {
    all: 150820, completed: 640, percentage: 0.42, unit: 'characters', role: 'reviewer2',
  });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(result.counts)), {
    all: 2150, trConfirmed: 12, r1Confirmed: 3, r2Confirmed: 0,
  });

  const failed = await api.meta({
    ...deps,
    fetch: () => Promise.resolve({ ok: false, status: 500 }),
  });
  assert.strictEqual(failed.ok, false);
  assert.ok(failed.err.includes('HTTP 500'), failed.err);

  const malformed = await api.meta({
    ...deps,
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ counts: {} }) }),
  });
  assert.strictEqual(malformed.ok, false);
  assert.ok(malformed.err.includes('进度返回异常'), malformed.err);

  console.log('ROWS_META_API_TEST: PASS');
})().catch((err) => { console.error(err.stack || err); process.exit(1); });
