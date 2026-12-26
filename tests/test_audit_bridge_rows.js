// Audit (bridge/memoQ adapter): opaque rowId identity + status attribution.
// Offline only. Synthetic ids/values; no real server, project, document or text.
// Covers:
// - rows_api.start() must advance by position window, never parseInt(rowId);
// - row_fetch.fetchRow() must send/compare the exact opaque rowId string;
// - rows_api.statuses() must not attribute an id-less row to a requested row
//   when the response is mixed/ambiguous;
// - filter_api.post() must preserve opaque rangesByRowIds keys as strings.
const assert = require('assert');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

const tick = () => new Promise((resolve) => setImmediate(resolve));

function loadRowsApi(caps) {
  const ctx = {
    console, Promise, JSON, Array, Object, String, Number, Math, isFinite, Date,
  };
  ctx.window = ctx;
  ctx.__md = { api: { capabilities: () => ({ adapter: { rowIdentity: caps } }) } };
  vm.createContext(ctx);
  vm.runInContext(readBridgeSource('rows_api.js'), ctx, { filename: 'rows_api.js' });
  return ctx;
}

async function opaqueCatalogPagination() {
  const ctx = loadRowsApi({ schema: 'opaque-rowid-v1', mode: 'server-catalog' });
  const api = ctx.__mdRowsApi;
  const catalog = ['007', 'row-a', 'row-b'];
  const state = {
    doc: '/doc', rows: {}, next: 0, total: 3, chunk: 2, fetching: false,
    done: false, rowIdCatalog: catalog,
  };
  const requests = [];
  const deps = {
    state: () => state,
    filterState: () => ({ active: false, rowIds: null }),
    rowTotal: () => 3,
    docBase: () => '/api/editor/projects/synthetic-prj/docs/synthetic-doc',
    headers: () => ({ 'X-Requested-With': 'XMLHttpRequest' }),
    path: () => '/doc',
    entry: (raw) => ({
      rowNo: catalog.indexOf(String(raw.id)) + 1,
      rowId: String(raw.id), src: 'synthetic src', tgt: 'synthetic tgt', status: 'edited',
    }),
    fetch: (url, init) => {
      const ids = JSON.parse(init.body).rowIds;
      requests.push(ids);
      return Promise.resolve({
        ok: true, status: 200,
        json: () => Promise.resolve(ids.map((id) => ({ id }))),
      });
    },
    push: () => {},
  };
  assert.strictEqual(api.start(deps, 2), true, 'first catalog page starts');
  await tick(); await tick();
  assert.deepStrictEqual(requests[0], ['007', 'row-a'], 'catalog ids are sent as strings');
  assert.strictEqual(state.next, 2,
    'st.next advances by the requested position window, not parseInt(rowId)+1: ' + state.next);
  assert.strictEqual(api.start(deps, 2), true, 'second catalog page must not be skipped');
  await tick(); await tick();
  assert.deepStrictEqual(requests[1], ['row-b'], 'second page fetches the remaining catalog id');
  assert.strictEqual(state.next, 3);
  assert.strictEqual(Object.keys(state.rows).length, 3, 'all three opaque rows cached by rowNo');
}

async function densePositionalStillWorks() {
  const ctx = loadRowsApi({ schema: 'opaque-rowid-v1', mode: 'dense-positional' });
  const api = ctx.__mdRowsApi;
  const state = { doc: '/doc', rows: {}, next: 0, total: 4, chunk: 2, fetching: false, done: false };
  const requests = [];
  const deps = {
    state: () => state,
    filterState: () => ({ active: false, rowIds: null }),
    rowTotal: () => 4,
    docBase: () => '/api/editor/projects/synthetic-prj/docs/synthetic-doc',
    headers: () => ({}),
    path: () => '/doc',
    entry: (raw) => ({ rowNo: Number(raw.id) + 1, rowId: String(raw.id), src: 's', tgt: 't', status: 'edited' }),
    fetch: (url, init) => {
      requests.push(JSON.parse(init.body).rowIds);
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([{ id: 0 }, { id: 1 }]) });
    },
    push: () => {},
  };
  assert.strictEqual(api.start(deps, 2), true);
  await tick(); await tick();
  assert.deepStrictEqual(requests[0], [0, 1], 'dense positional adapter keeps numeric positions');
  assert.strictEqual(state.next, 2, 'dense next advances past the returned page');
}

function loadRowFetch(serverRows) {
  const requests = [];
  class FakeXHR {
    constructor() { this.status = 200; this.headers = {}; }
    open(method, url, async) { this.method = method; this.url = url; this.async = async; }
    setRequestHeader(name, value) { this.headers[name] = value; }
    send(body) {
      requests.push({
        method: this.method, url: this.url, async: this.async,
        body: JSON.parse(body), headers: this.headers,
      });
      this.status = 200;
      this.responseText = JSON.stringify(serverRows);
    }
  }
  const ctx = { window: null, console, XMLHttpRequest: FakeXHR };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(readBridgeSource('row_fetch.js'), ctx, { filename: 'row_fetch.js' });
  return { api: ctx.__mdRowFetch, requests };
}

function rowFetchOpaqueIdentity() {
  const serverRows = [
    { id: 7, source: { symbols: [{ type: 1, value: 88 }] } },
    { id: '007', source: { symbols: [{ type: 1, value: 89 }] } },
    { id: 'row-a', source: { symbols: [{ type: 1, value: 90 }] } },
  ];
  const { api, requests } = loadRowFetch(serverRows);
  const deps = {
    docBase: () => '/api/editor/projects/synthetic-prj/docs/synthetic-doc',
    headers: () => ({ 'X-Requested-With': 'XMLHttpRequest' }),
    rowEntry: (row) => row,
  };

  const lead = api.fetchRow('007', deps);
  assert.ok(lead, 'a leading-zero opaque rowId must fetch, not return null');
  assert.strictEqual(lead.id, '007',
    'fetchRow must only accept the exact id "007", never coerce it to numeric 7');
  assert.deepStrictEqual(requests[0].body, { rowIds: ['007'], scope: 'entireRow' },
    'the request carries the exact string rowId');
  assert.strictEqual(requests[0].url, '/api/editor/projects/synthetic-prj/docs/synthetic-doc/rows');

  const opaque = api.fetchRow('row-a', deps);
  assert.ok(opaque, 'a non-numeric opaque rowId must fetch');
  assert.strictEqual(opaque.id, 'row-a');
  assert.deepStrictEqual(requests[1].body, { rowIds: ['row-a'], scope: 'entireRow' });

  const sentBefore = requests.length;
  assert.strictEqual(api.fetchRow('', deps), null, 'empty rowId is not a valid identity');
  assert.strictEqual(api.fetchRow(null, deps), null, 'null rowId is not a valid identity');
  assert.strictEqual(requests.length, sentBefore, 'invalid rowIds never reach the network');
}

async function statusesAttribution() {
  const ctx = loadRowsApi({ schema: 'opaque-rowid-v1', mode: 'dense-positional' });
  const api = ctx.__mdRowsApi;
  const cache = { doc: '/doc', rows: {} };
  let responseRows = [];
  const deps = {
    state: () => cache,
    path: () => '/doc',
    docBase: () => '/api/editor/projects/synthetic-prj/docs/synthetic-doc',
    headers: () => ({}),
    fetch: () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(responseRows) }),
    rowStatus: (meta) => {
      const st = String((meta && meta.status) || '').toLowerCase();
      if (st.includes('reviewer1')) return 'reviewer1';
      if (st.includes('confirmed')) return 'confirmed';
      return 'edited';
    },
  };

  // Mixed response: row without an id must NOT steal requested id '0' and push
  // a possibly wrong status onto row 0. Only the row that names its id is safe.
  responseRows = [
    { meta: { status: 'manuallyConfirmed' } },
    { id: '1', meta: { status: 'reviewer1Confirmed' } },
  ];
  let res = await api.statuses(deps, ['0', '1']);
  assert.strictEqual(res.ok, true, JSON.stringify(res));
  let rows = JSON.parse(JSON.stringify(res.rows));
  assert.deepStrictEqual(rows, [{ rowId: '1', rowNo: 2, status: 'reviewer1' }],
    'an id-less row must not be attributed to a requested id when ids are mixed');

  // Entirely id-less response is usable only when the count matches exactly
  // (legacy positional fallback).
  responseRows = [
    { meta: { status: 'manuallyConfirmed' } },
    { meta: { status: 'reviewer1Confirmed' } },
  ];
  res = await api.statuses(deps, ['0', '1']);
  rows = JSON.parse(JSON.stringify(res.rows));
  assert.deepStrictEqual(rows, [
    { rowId: '0', rowNo: 1, status: 'confirmed' },
    { rowId: '1', rowNo: 2, status: 'reviewer1' },
  ], 'an all-id-less response with matching length keeps the positional fallback');

  // Id-less partial answer for two requested rows is ambiguous: drop it, do
  // not guess that the single row belongs to the first requested id.
  responseRows = [{ meta: { status: 'manuallyConfirmed' } }];
  res = await api.statuses(deps, ['0', '1']);
  rows = JSON.parse(JSON.stringify(res.rows));
  assert.deepStrictEqual(rows, [], 'an incomplete id-less answer is not attributed by position');
}

async function filterPreservesOpaqueKeys() {
  const ctx = { window: null, console, location: { pathname: '/doc' } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(readBridgeSource('filter_api.js'), ctx, { filename: 'filter_api.js' });
  const api = ctx.__mdFilter;
  const deps = {
    docBase: () => '/api/editor/projects/synthetic-prj/docs/synthetic-doc',
    headers: () => ({}),
    fetch: () => Promise.resolve({
      ok: true, status: 200,
      json: () => Promise.resolve({
        rangesByRowIds: [
          { key: 'row-a', value: [1] },
          { key: '007', value: [] },
          { key: 'row-a', value: [2] },
          { key: 3, value: [] },
        ],
      }),
    }),
  };
  let outcome = null;
  await new Promise((resolve) => {
    api.post(deps, { status: ['edited'] }, (err, ids) => {
      outcome = { err, ids };
      resolve();
    });
  });
  assert.strictEqual(outcome.err, null, 'opaque rangesByRowIds keys are accepted: ' + outcome.err);
  assert.deepStrictEqual(Array.from(outcome.ids), ['row-a', '007', '3'],
    'opaque keys stay strings, de-duplicate in order, dense numeric keys become strings');

  let bad = null;
  await new Promise((resolve) => {
    api.post({
      ...deps,
      fetch: () => Promise.resolve({ ok: true, status: 200,
        json: () => Promise.resolve({ rangesByRowIds: [{ key: '', value: [] }] }) }),
    }, { status: ['edited'] }, (err) => { bad = err; resolve(); });
  });
  assert.ok(bad && /无效 rowId/.test(bad), 'an empty/blank rowId key still fails closed');
}

async function nonArrayRowPayloadsFailClosed() {
  const ctx = loadRowsApi({ schema: 'opaque-rowid-v1', mode: 'dense-positional' });
  const api = ctx.__mdRowsApi;
  const state = { doc: '/doc', rows: {}, next: 0, total: 5, chunk: 50, fetching: false, done: false };
  const deps = {
    state: () => state,
    filterState: () => ({ active: false, rowIds: null }),
    rowTotal: () => 5,
    docBase: () => '/api/editor/projects/synthetic-prj/docs/synthetic-doc',
    headers: () => ({}),
    path: () => '/doc',
    entry: (raw) => ({ rowNo: Number(raw.id) + 1, rowId: String(raw.id), src: 's', tgt: 't', status: 'edited' }),
    fetch: () => Promise.resolve({
      ok: true, status: 200,
      json: () => Promise.resolve({ syntheticError: 'not-an-array' }),
    }),
    push: () => {},
  };

  const page = await api.scanPage(deps, 50, 0);
  assert.strictEqual(page.ok, false,
    'scanPage must report a non-array /rows payload as an error: ' + JSON.stringify(page));
  assert.ok(/不是数组/.test(String(page.err || '')), page.err);

  const scanned = await api.scan(deps, 50);
  assert.strictEqual(scanned.ok, false,
    'scan must report a non-array /rows payload as an error: ' + JSON.stringify(scanned));
  assert.ok(/不是数组/.test(String(scanned.err || '')), scanned.err);

  const beforeRows = Object.keys(state.rows).length;
  const windowed = await api.windowRows(deps, 0, 50);
  assert.strictEqual(windowed.ok, false,
    'windowRows must report a non-array /rows payload as an error: ' + JSON.stringify(windowed));
  assert.ok(/不是数组/.test(String(windowed.err || '')), windowed.err);
  assert.strictEqual(Object.keys(state.rows).length, beforeRows,
    'a malformed window response must not replace/mutate the visible row cache');
}

async function segmentInfoPreservesOpaqueRowId() {
  const ctx = { window: null, console, Promise, JSON, Object, Array, String, Number, Math };
  ctx.window = ctx;
  ctx.__md = {};
  vm.createContext(ctx);
  vm.runInContext(readBridgeSource('segment_info.js'), ctx, { filename: 'segment_info.js' });
  const sentBodies = [];
  const depsFor = (rid) => ({
    space: () => '/memoqweb/editor/api/translation/projects/synthetic-prj/docs/synthetic-doc',
    rowId: () => rid,
    headers: () => ({ 'X-Requested-With': 'XMLHttpRequest' }),
    fetch: (url, init) => {
      sentBodies.push(JSON.parse(init.body));
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([{ text: 'synthetic comment' }]) });
    },
    commentTexts: (items) => items.map((x) => x.text),
    push: () => {},
  });
  for (const rid of ['007', 'row-a']) {
    const mod = ctx.__mdSegmentInfo.create(depsFor(rid));
    mod.fetchNew(1);
    await tick(); await tick();
  }
  assert.deepStrictEqual(sentBodies, [{ rowIds: ['007'] }, { rowIds: ['row-a'] }],
    'comments must send the exact opaque rowId, never parseInt(rowId)');

  const denseBodies = [];
  const denseMod = ctx.__mdSegmentInfo.create({
    space: () => '/translation/base',
    rowId: () => '0',
    headers: () => ({}),
    fetch: (url, init) => {
      denseBodies.push(JSON.parse(init.body));
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([]) });
    },
    commentTexts: () => [],
    push: () => {},
  });
  denseMod.fetchNew(1);
  await tick(); await tick();
  assert.deepStrictEqual(denseBodies, [{ rowIds: [0] }], 'dense rowId "0" keeps the legacy numeric wire shape');

  // Missing identity fails closed: no request with a fabricated/NaN rowId.
  const events = [];
  const missingMod = ctx.__mdSegmentInfo.create({
    space: () => '/translation/base',
    rowId: () => '',
    headers: () => ({}),
    fetch: () => { throw new Error('must not fetch without a rowId'); },
    commentTexts: () => [],
    push: (type, data) => events.push({ type, data }),
  });
  missingMod.fetchNew(1);
  assert.strictEqual(events.length, 1, 'missing rowId reports an explicit error');
  assert.ok(/rowId/.test(events[0].data.err), events[0].data.err);
  assert.strictEqual(events[0].data.ok, false);
}

(async () => {
  await opaqueCatalogPagination();
  await densePositionalStillWorks();
  rowFetchOpaqueIdentity();
  await statusesAttribution();
  await filterPreservesOpaqueKeys();
  await nonArrayRowPayloadsFailClosed();
  await segmentInfoPreservesOpaqueRowId();
  console.log('AUDIT_BRIDGE_ROWS_TEST: PASS');
})().catch((err) => { console.error(err.stack || err); process.exit(1); });
