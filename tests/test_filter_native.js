// Native filter: capability probe, request polling and clear.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Promise };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'filter-native.js'), 'utf8'), context);

const responses = {
  capabilities: { ok: true, value: { ok: true, editor: 'new', features: { filter: true } } },
  filterReq: { ok: true, value: { ok: true, req: 3 } },
  filterState: { ok: true, value: { ok: true, req: 3, status: 'done', rowNos: [2, 4], rowIds: [1, 3] } },
  clearFilterReq: { ok: true, value: { ok: true, req: 4 } },
};
const host = { invokeEngineApi: async (name) => {
  if (name === 'clearFilterReq') return responses.clearFilterReq;
  if (name === 'filterState') {
    if (context.cleared) return { ok: true, value: { ok: true, req: 4, active: false, status: 'done' } };
    return responses.filterState;
  }
  return responses[name] || { ok: false, error: 'missing' };
} };
context.window.serapiHost = host;
const state = { filterNativeStatusBusy: 0, filterNativeFilterAvailable: null, filterNativeStatusActive: false, filterNativeStatusHits: null, filterNativeLastError: '', active: false };
const deps = {
  window: context.window,
  filterRunState: { seq: 1 },
  getNativeStatusBusy: () => state.filterNativeStatusBusy,
  setNativeStatusBusy: (v) => { state.filterNativeStatusBusy = v; },
  getNativeFilterAvailable: () => state.filterNativeFilterAvailable,
  setNativeFilterAvailable: (v) => { state.filterNativeFilterAvailable = v; },
  getNativeStatusActive: () => state.filterNativeStatusActive,
  setNativeStatusActive: (v) => { state.filterNativeStatusActive = v; },
  getNativeStatusHits: () => state.filterNativeStatusHits,
  setNativeStatusHits: (v) => { state.filterNativeStatusHits = v; },
  getNativeLastError: () => state.filterNativeLastError,
  setNativeLastError: (v) => { state.filterNativeLastError = v; },
  loadFullStatusIndex: async () => ({}),
};
const api = context.window.SerapiFilterNative.create(deps);
const done = (async () => {
  assert.strictEqual(await api.canUse(host), true);
  const result = await api.request(['trInProgress']);
  assert.strictEqual(result.mode, 'native');
  assert.strictEqual(JSON.stringify(result.nos), '[2,4]');
  assert.strictEqual(await api.clear(), true);
  assert.strictEqual(state.filterNativeStatusActive, false);
  console.log('FILTER_NATIVE_TEST: PASS');
})();
done.catch((err) => { console.error(err); process.exitCode = 1; });
