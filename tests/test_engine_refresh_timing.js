// Latency behavior for the home -> workspace auto-open path. The in-flight
// refresh retry and the home-mode poll interval are driven through the real
// engine-sync module with fake timers; only the home-view 60ms emit stays a
// wiring check.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const sync = fs.readFileSync(path.join(root, 'electron', 'workspace', 'engine-sync.js'), 'utf8');
const homeView = fs.readFileSync(path.join(root, 'electron', 'workspace', 'home-view.js'), 'utf8');

function makeHarness(options = {}) {
  const scheduled = [];
  let nextTimer = 1;
  let refreshTimer = 0;
  let pollTimer = 0;
  let inFlight = true;
  const bodyClasses = new Set(options.home ? ['home-mode'] : []);
  const noop = () => {};
  const context = {
    window: {}, console, JSON, URL, Array, String, Object, Number, Math, Promise, Map, Set, Date,
    document: { body: { classList: { contains: (name) => bodyClasses.has(name) } }, querySelector: () => null },
    setTimeout(fn, ms) { const id = nextTimer++; scheduled.push({ id, ms, fn }); return id; },
    clearTimeout() {},
  };
  context.window = context;
  context.serapiHost = {
    info: async () => ({ engineUrl: '' }),
    invokeEngineApi: async () => ({ ok: true, value: { ok: true, rows: [], total: 0 } }),
    sidecar: {},
  };
  const base = {
    document: context.document, window: context, $: () => ({ textContent: '' }), state: { current: 0 },
    PERF_ON: false, perfAdd: noop,
    getEngineRefreshInFlight: () => inFlight, setEngineRefreshInFlight: (value) => { inFlight = !!value; },
    getJumpBusy: () => false,
    getEngineRefreshTimer: () => refreshTimer, setEngineRefreshTimer: (value) => { refreshTimer = value; },
    getEngineRefreshQuietUntil: () => 0, setEngineRefreshQuietUntil: noop,
    getEngineRefreshTries: () => 0, setEngineRefreshTries: noop,
    getEngineDataPollTimer: () => pollTimer, setEngineDataPollTimer: (value) => { pollTimer = value; },
    getCurrentDocumentUrl: () => '', setCurrentDocumentUrl: noop,
    getDocumentRowTotal: () => 0, setDocumentRowTotal: noop,
    getLastRowsSignature: () => '', setLastRowsSignature: noop,
  };
  const deps = new Proxy(base, { get(target, property) { if (Object.prototype.hasOwnProperty.call(target, property)) return target[property]; return noop; } });
  vm.createContext(context);
  vm.runInContext(sync, context);
  const api = context.window.SerapiEngineSync.create(deps);
  return { api, scheduled };
}

(async () => {
  // In-flight/jump refresh must schedule a short retry instead of silently
  // dropping the request and waiting for the next poll.
  const h = makeHarness();
  assert.strictEqual(await h.api.refreshWorkspaceFromEngine(), false,
    'an in-flight refresh request returns without touching the host');
  assert.ok(h.scheduled.some((timer) => timer.ms === 120),
    'in-flight/jump refresh is retried after 120ms instead of silently dropped');

  // Home mode polls faster than the steady-state workspace interval.
  const home = makeHarness({ home: true });
  await home.api.pollEngineForRealRows();
  assert.ok(home.scheduled.some((timer) => timer.ms === 750),
    'home mode polls for real rows at 750ms');
  assert.ok(!home.scheduled.some((timer) => timer.ms === 3000),
    'home mode does not fall back to the steady-state 3000ms interval');
  const steady = makeHarness({ home: false });
  await steady.api.pollEngineForRealRows();
  assert.ok(steady.scheduled.some((timer) => timer.ms === 3000),
    'steady workspace mode polls at 3000ms');
  assert.ok(!steady.scheduled.some((timer) => timer.ms === 750),
    'steady workspace mode does not use the home-mode interval');

  // Home-view's document-opened event still requests the immediate refresh.
  assert.ok(homeView.includes('deps.scheduleEngineRefresh(60)'),
    'document-opened refresh starts within 60ms');
  console.log('ENGINE_REFRESH_TIMING_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
