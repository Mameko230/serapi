// TM/TB responses are correlated by explicit rowId across out-of-order requests.
// synthetic: true — every row identity and hit below is synthetic and offline.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { readBridgeSource, installBridgeShim } = require('./_bridge_source');

function managerLifecycle() {
  const context = { window: {}, console, JSON, String };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-manager.js'), 'utf8'), context);
  const manager = context.SerapiHitsManager.create();
  assert.throws(() => manager.begin({ no: 1 }), /rowId/);
  const oldA = manager.begin({ no: 1, key: 'A' });
  assert.ok(manager.isCurrent(oldA));
  assert.ok(manager.matches(oldA, { rowId: 'A', status: 'done' }));
  const currentB = manager.begin({ no: 2, key: 'B' });
  assert.ok(!manager.isCurrent(oldA));
  assert.ok(!manager.matches(oldA, { rowId: 'A' }));
  assert.ok(manager.matches(currentB, JSON.stringify({ rowId: 'B', status: 'done' })));
  assert.ok(!manager.matches(currentB, { rowId: 'A', status: 'done' }));
  assert.ok(!manager.matches(currentB, '{bad json'));
  manager.invalidate();
  assert.ok(!manager.isCurrent(currentB));
}

async function bridgeRowCorrelation() {
  const pending = new Map();
  const context = {
    window: null, console, Promise, JSON, Array, Object, String, Number, Boolean,
    Date, Map, Set, encodeURIComponent, setTimeout, clearTimeout,
    location: { pathname: '/synthetic-doc' },
    __md: {},
    __mdHits: { map: (entries) => ({ tm: entries.slice(), tb: [], at: [] }) },
  };
  context.window = context;
  vm.createContext(context);
  installBridgeShim(context);
  for (const name of ['hits_api.js', 'tm_hits.js']) {
    vm.runInContext(readBridgeSource(name), context, { filename: name });
  }
  const hitsApi = context.__mdHitsApi.create({
    docBase: () => '/api/editor/synthetic',
    rowId: () => 'fallback-must-not-be-used',
    fetch: (url) => new Promise((resolve) => {
      const rowId = decodeURIComponent(url.match(/rows\/([^/]+)\/hits/)[1]);
      pending.set(rowId, resolve);
    }),
    currentSourceTokens: () => [],
    push: () => {},
  });
  const tm = context.__mdTmHits.create({
    fetchHits: (rowNo, onFail, rowId) => hitsApi.fetchHits(rowNo, onFail, rowId),
    push: () => {},
  });
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  const poll = (rowNo, rowId) => JSON.parse(tm.tmHitsPoll(rowNo, rowId));
  const complete = async (rowId) => {
    pending.get(rowId)({ ok: true, json: async () => [{ row: rowId }] });
    await flush();
  };

  assert.strictEqual(tm.tmHitsReq(1, 'A').ok, true);
  assert.strictEqual(tm.tmHitsReq(2, 'B').ok, true);
  await complete('B');
  assert.strictEqual(poll(2, 'B').tm[0].row, 'B');
  assert.strictEqual(poll(1, 'A').status, 'pending', 'B response must not satisfy A poll');
  await complete('A');
  assert.strictEqual(poll(1, 'A').tm[0].row, 'A');
  assert.strictEqual(poll(1, 'A').rowId, 'A');
  assert.strictEqual(poll(2, 'B').tm[0].row, 'B', 'late A must not overwrite B slot');
  assert.strictEqual(poll(2, 'B').rowId, 'B');

  const requestCount = pending.size;
  const missing = tm.tmHitsReq(3);
  assert.strictEqual(missing.ok, false, 'missing explicit rowId must be rejected');
  assert.strictEqual(pending.size, requestCount, 'missing rowId must not fetch or use rowNo fallback');
}

(async () => {
  managerLifecycle();
  await bridgeRowCorrelation();
  console.log('HITS_MANAGER_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
