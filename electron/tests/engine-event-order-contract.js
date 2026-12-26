// ADR-0023 generation ordering for bridge health events: a late status or
// bridge-ready from an older injectId must not overwrite the current
// generation in the workspace (which would flip writes from ready to failed or
// vice versa). Runs the real engine-events.js against the real engine-sync
// health owner; events without injectId keep their legacy behaviour.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Map, Set };
context.window = context;
context.window.serapiHost = { onEngineEvent: (cb) => { context.handler = cb; } };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'workspace', 'engine-events.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'workspace', 'engine-sync.js'), 'utf8'), context);

const health = context.window.SerapiEngineSync.create({});
const accepted = [];
const readyEffects = [];
const connection = [];
const noop = () => {};
const deps = {
  document: { body: { classList: { contains: () => false } }, querySelector: () => null },
  window: context.window,
  queueRemoteContentRows: noop, handleEngineRoute: noop,
  setConnectionState: (v) => { connection.push(v); readyEffects.push(['connection', v]); },
  isEngineAuthRequired: () => false,
  settleEngineReadyWaiters: () => readyEffects.push(['waiters']),
  getSegments: () => [], getState: () => ({ current: 0 }),
  statusAuthority: { begin: noop, clear: noop }, clearDraft: noop, renderSegmentList: noop, renderEditor: noop,
  refreshVisibleStatuses: async () => {}, statusLabel: (s) => s, $: () => ({ textContent: '' }),
  toast: noop, refreshPageMeta: () => readyEffects.push(['pageMeta']), refreshTagProfile: noop, scheduleStatusForRowIds: noop,
  scheduleStatusSync: noop, scheduleLoadedStatusRefresh: noop, noteRowsUpdatedForFilter: noop,
  scheduleDetailSync: noop, scheduleEngineRefresh: () => readyEffects.push(['refresh']), renderConcordanceResults: noop,
  concordanceState: { req: 1, timer: 0 }, handleTermEvent: noop,
  applySegmentInfo: noop, applyPreviewContext: noop,
  setFreshStatusAvailable: noop, setEngineRefreshTries: noop,
  setFilterNativeFilterAvailable: noop, setFilterNativeStatusActive: noop,
  setFilterNativeStatusBusy: noop, setFilterNativeStatusHits: noop,
  setFilterNativeFallbackNotified: noop, setFilterNativeLastError: noop,
  setBridgeStatus: (value) => { accepted.push(String(value.state)); health.setBridgeStatus(value); },
};
const api = context.window.SerapiEngineEvents.create(deps);
api.init();

const status = (data) => context.handler({ type: 'bridge-status', data });
const ready = (data) => context.handler({ type: 'bridge-ready', data });
const state = () => health.getBridgeStatus().state;

// Generation 1 fails; generation 2 becomes ready.
status({ state: 'failed', errorCode: 'module-init-failed', injectId: 'inject-1', buildId: 'build-1' });
assert.deepEqual(accepted, ['failed']);
assert.equal(health.bridgeWriteBlocked(), true);
status({ state: 'ready', injectId: 'inject-2', buildId: 'build-2', adapterSchema: 1 });
assert.deepEqual(accepted, ['failed', 'ready']);
assert.equal(state(), 'ready');
assert.equal(health.bridgeWriteBlocked(), false);

// Late failure/ready from generation 1 must not overwrite generation 2.
status({ state: 'failed', errorCode: 'handshake-timeout', injectId: 'inject-1', buildId: 'build-1' });
status({ state: 'ready', injectId: 'inject-1', buildId: 'build-1', adapterSchema: 1 });
assert.deepEqual(accepted, ['failed', 'ready'], 'stale bridge-status events are dropped');
assert.equal(state(), 'ready', 'a late old failure does not block the current ready bridge');
assert.equal(health.bridgeWriteBlocked(), false, 'writes stay enabled for the current ready generation');

// A late bridge-ready from the old generation must not run the ready effects
// (connection state, waiters, page meta, detail/refresh scheduling).
const effectsBeforeStaleReady = readyEffects.length;
ready({ injectId: 'inject-1', buildId: 'build-1', protocolVersion: 1, adapterSchema: 1 });
assert.equal(readyEffects.length, effectsBeforeStaleReady,
  'a stale bridge-ready event does not trigger connection/refresh side effects');
assert.deepEqual(connection, [], 'the stale bridge-ready does not mark the workspace connected');

// Generation 3 fails; a late ready from generation 2 must not re-enable writes.
status({ state: 'failed', errorCode: 'handshake-timeout', injectId: 'inject-3', buildId: 'build-3' });
assert.equal(state(), 'failed');
assert.equal(health.bridgeWriteBlocked(), true);
status({ state: 'ready', injectId: 'inject-2', buildId: 'build-2', adapterSchema: 1 });
assert.equal(state(), 'failed', 'a stale ready cannot override the newer failure');
assert.equal(health.bridgeWriteBlocked(), true, 'writes stay blocked for the current failed generation');

// Legacy events without an injectId are still accepted (old bridge/host).
status({ state: 'degraded', errorCode: 'engine-reload-required' });
assert.equal(accepted[accepted.length - 1], 'degraded');
assert.equal(health.bridgeWriteBlocked(), true);

// Generation numbers compare numerically, not lexicographically (inj-10 > inj-9),
// and a ready generation re-enables writes.
status({ state: 'ready', injectId: 'inj-9', buildId: 'built-9', adapterSchema: 1 });
assert.equal(state(), 'ready');
status({ state: 'failed', errorCode: 'module-init-failed', injectId: 'inj-10', buildId: 'built-10' });
assert.equal(state(), 'failed', 'inj-10 is newer than inj-9');
status({ state: 'ready', injectId: 'inj-9', buildId: 'built-9', adapterSchema: 1 });
assert.equal(state(), 'failed', 'a late inj-9 ready cannot reopen the failed inj-10 generation');

// A non-stale bridge-ready for the current generation still runs its effects.
const effectsBeforeCurrentReady = readyEffects.length;
ready({ injectId: 'inj-10', buildId: 'built-10', protocolVersion: 1, adapterSchema: 1 });
assert.deepEqual(connection, [true], 'the current generation bridge-ready marks the workspace connected');
assert.ok(readyEffects.length > effectsBeforeCurrentReady,
  'the current generation bridge-ready still runs its connection/refresh effects');

console.log('ENGINE_EVENT_ORDER_CONTRACT: PASS');
