// Latency behavior for the home -> workspace auto-open path. The in-flight
// refresh retry, the home-mode poll interval, the hidden-Engine poll gate and
// the long-document status reconciliation backoff are all driven through the
// real owner modules with fake timers. The home-view document-opened event is
// executed through the real home-view module (no source-text pin).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const sync = fs.readFileSync(path.join(root, 'electron', 'workspace', 'engine-sync.js'), 'utf8');
const homeView = fs.readFileSync(path.join(root, 'electron', 'workspace', 'home-view.js'), 'utf8');
const statusSync = fs.readFileSync(path.join(root, 'electron', 'workspace', 'status-sync.js'), 'utf8');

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

// Real engine-sync refresh path with a host that reports a hidden Engine page.
// The poll must still call listRows and install the returned rows; a restored
// `if (info.engineVisible)` gate would leave listRows uncalled.
function makeHiddenEngineHarness() {
  const scheduled = [];
  const calls = [];
  let nextTimer = 1;
  let refreshTimer = 0;
  let pollTimer = 0;
  let inFlight = false;
  let currentUrl = '';
  let rowTotal = 0;
  let signature = '';
  let virtualEnabled = false;
  let virtualTotal = 0;
  let tries = 0;
  let segments = [];
  const noop = () => {};
  const hostRows = [{
    rowNo: 1, rowId: '0', src: 'HIDDEN-ENGINE-ROW', tgt: '', status: 'untranslated',
    srcRuns: [{ t: 'text', v: 'HIDDEN-ENGINE-ROW' }], tgtRuns: [],
  }];
  const normalize = (rows) => ({
    source: 'engine-listRows', current: 0, currentLine: 0,
    project: { name: 'memoQ', file: '', languages: '', progress: null },
    contextLines: [], qa: [], hits: [], dictionary: null,
    segments: (rows || []).map((row) => ({
      ...row, key: String(row.rowId), srcLines: [String(row.src || '')], tgtLines: [String(row.tgt || '')],
      srcTags: [], tgtTags: [],
    })),
  });
  const context = {
    window: {}, console, JSON, URL, Array, String, Object, Number, Math, Promise, Map, Set, Date,
    document: { body: { classList: { contains: () => false } }, querySelector: () => null },
    setTimeout(fn, ms) { const id = nextTimer++; scheduled.push({ id, ms, fn }); return id; },
    clearTimeout() {},
  };
  context.window = context;
  context.SerapiLocalEditState = { capture: () => [], restore: () => {} };
  context.segmentDetailCache = new Map();
  context.segmentDetailInFlight = new Map();
  context.serapiHost = {
    info: async () => {
      calls.push(['info']);
      return { engineUrl: 'https://example.test/doc-A', engineVisible: false };
    },
    sidecar: {
      call: async (name, params) => {
        calls.push(['sidecar', name]);
        if (name === 'workspace.normalize') return { ok: true, result: normalize(params && params.rows) };
        return { ok: true, result: {} };
      },
    },
    invokeEngineApi: async (name, args) => {
      calls.push(['engine', name, args]);
      if (name === 'listRows') return { ok: true, value: { ok: true, rows: hostRows, total: hostRows.length } };
      return { ok: true, value: { ok: true } };
    },
  };
  const base = {
    document: context.document, window: context, $: () => ({ textContent: '' }), state: { current: 0 },
    PERF_ON: false, perfAdd: noop,
    getEngineRefreshInFlight: () => inFlight, setEngineRefreshInFlight: (value) => { inFlight = !!value; },
    getJumpBusy: () => false,
    getEngineRefreshTimer: () => refreshTimer, setEngineRefreshTimer: (value) => { refreshTimer = value; },
    getEngineRefreshQuietUntil: () => 0, setEngineRefreshQuietUntil: noop,
    getEngineRefreshTries: () => tries, setEngineRefreshTries: (value) => { tries = Number(value) || 0; },
    getEngineDataPollTimer: () => pollTimer, setEngineDataPollTimer: (value) => { pollTimer = value; },
    getCurrentDocumentUrl: () => currentUrl, setCurrentDocumentUrl: (value) => { currentUrl = value; },
    getDocumentRowTotal: () => rowTotal, setDocumentRowTotal: (value) => { rowTotal = value; },
    getLastRowsSignature: () => signature, setLastRowsSignature: (value) => { signature = value; },
    getSegments: () => segments,
    getWorkspaceSource: () => 'engine-listRows',
    getWorkspaceEpoch: () => 1,
    getVirtualRowsEnabled: () => virtualEnabled, setVirtualRowsEnabled: (value) => { virtualEnabled = !!value; },
    getVirtualTotal: () => virtualTotal, setVirtualTotal: (value) => { virtualTotal = value; },
    getVirtualDocumentUrl: () => '', setVirtualDocumentUrl: noop,
    getFilterNativeStatusActive: () => false,
    getFilterNativeStatusBusy: () => false,
    getFilterIsActive: () => false,
    getFilterNativeClearRetryAt: () => 0, setFilterNativeClearRetryAt: noop,
    getFreshStatusAvailable: () => true,
    applySnapshot: (snap) => { if (snap && Array.isArray(snap.segments)) segments = snap.segments; return true; },
    rowsSignature: (rows) => rows.map((row) => `${row.rowNo}:${row.status}`).join('|'),
    restoreRememberedRow: async () => false,
    hitsCache: new Map(),
    hitsManager: { invalidate() {}, begin() { return {}; } },
    statusAuthority: { canProject: () => true, clearAll() {} },
    rowSwitch: { invalidate() {} },
    similarSeen: new Set(), statusDowngradeAllowed: new Set(), statusVerifyTimers: new Map(),
    remoteContentRows: new Map(), remoteConflictNotified: new Set(), writeDivergedNotified: new Set(),
    virtualLoadedBlocks: new Map(), virtualLoadingBlocks: new Map(), virtualBlockPromises: new Map(),
    virtualBlockLoadedAt: new Map(), virtualBlockStale: new Set(),
    textProjection: { cleanText: () => ({ joined: '' }), refreshSegmentText() {}, projectSegmentText() {} },
    editorInput: { isComposing: () => false },
    i18nText: (_key, _params, fallback) => fallback || '',
    normalizeStatus: (value) => String(value == null ? '' : value),
    statusRank: () => 0,
    isConfirmedStatusValue: () => false,
  };
  const deps = new Proxy(base, {
    get(target, property) {
      if (Object.prototype.hasOwnProperty.call(target, property)) return target[property];
      return noop;
    },
  });
  vm.createContext(context);
  vm.runInContext(sync, context);
  const api = context.window.SerapiEngineSync.create(deps);
  return { api, scheduled, calls, getSegments: () => segments };
}

// Real status-sync module: syncRowStatuses() schedules bulk reconciliation with
// a longer delay as the document grows (the >1200 row bucket is 18s).
function makeStatusSyncHarness(rowCount) {
  let scheduledDelay = null;
  const context = {
    window: {}, console, JSON, Array, String, Object, Number, Math, Promise, Map, Set, Date,
    setTimeout, clearTimeout,
  };
  context.window = context;
  context.document = { querySelector: () => null };
  vm.createContext(context);
  vm.runInContext(statusSync, context);
  const segments = Array.from({ length: rowCount }, (_, index) => ({
    no: index + 1, key: `row-${index + 1}`, status: 'untranslated',
  }));
  const ctx = {
    segments, state: { current: 0 }, filterIsActive: false,
    workspaceSource: 'engine-listRows',
    statusVerifyInFlight: new Set(), statusVerifyTimers: new Map(),
    statusDowngradeAllowed: new Set(), documentGeneration: 0,
    statusSyncInFlight: false, statusRefreshSeq: 0,
  };
  context.serapiHost = {
    async invokeEngineApi() { return { ok: true, value: { ok: true, rows: [] } }; },
    sidecar: {},
  };
  const api = context.window.SerapiStatusSync.create({
    window: context,
    ctx,
    statusAuthority: { canProject: () => true },
    segmentRowId: (seg) => String(seg.key),
    statusRank: (status) => ({ edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 }[status] || 0),
    noteFilterStatusChange() {},
    renderSegmentList() {},
    targetStateText: (current) => current.status,
    statusLabel: (status) => status,
    $: () => ({ textContent: '' }),
    canUseFreshStatuses: async () => false,
    legacySyncRowStatuses: async () => true,
    scheduleStatusSync: (delay) => { scheduledDelay = delay; },
  });
  return { api, getDelay: () => scheduledDelay };
}

// Real home-view module: document-opened schedules the immediate 60ms refresh.
function makeHomeHarness() {
  const refreshCalls = [];
  const noop = () => {};
  const context = {
    window: {}, console, JSON, URL, URLSearchParams, Array, String, Object, Number, Math,
    Promise, Map, Set, Date, setTimeout, clearTimeout,
  };
  context.window = context;
  context.window.location = { search: '', hash: '' };
  context.window.matchMedia = () => ({ matches: false });
  context.window.serapiHost = { info: async () => ({ engineUrl: 'https://example.test/doc-A' }) };
  context.document = {
    body: { classList: { add() {}, remove() {}, contains: () => false } },
    querySelector: () => null,
    addEventListener() {},
  };
  vm.createContext(context);
  vm.runInContext(homeView, context);
  const api = context.window.SerapiHomeView.create({
    document: context.document,
    window: context,
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
    esc: (value) => String(value),
    appConfirm: async () => true,
    toast: noop,
    toastError: () => '',
    i18nText: (_key, _params, fallback) => fallback || '',
    setConnectionState: noop,
    showConnectError: noop,
    scheduleEngineRefresh: (ms) => refreshCalls.push(ms),
    updateDataSource: noop,
    applyUiConfig: noop,
    openSettings: noop,
    runUpdateCheck: noop,
    getSegments: () => [],
    getCurrentDocumentUrl: () => '',
    getVirtualDocumentUrl: () => '',
  });
  return { api, refreshCalls };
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

  // A hidden Engine page (the workspace covers the warm-attached BrowserView)
  // must still poll listRows and install real rows, otherwise returning to the
  // workspace shows an empty/hidden document.
  const hidden = makeHiddenEngineHarness();
  await hidden.api.pollEngineForRealRows();
  const listCalls = hidden.calls.filter((call) => call[0] === 'engine' && call[1] === 'listRows');
  assert.strictEqual(listCalls.length, 1,
    'pollEngineForRealRows must request real rows even when the host reports engineVisible:false');
  assert.ok(hidden.calls.some((call) => call[0] === 'info'), 'the poll still asks the host for the active document');
  assert.strictEqual(hidden.getSegments().length, 1,
    'rows returned by listRows for a hidden Engine are installed in the workspace');
  assert.strictEqual(hidden.getSegments()[0].src, 'HIDDEN-ENGINE-ROW',
    'the hidden-Engine poll keeps the real row content');
  assert.ok(hidden.scheduled.some((timer) => timer.ms === 3000),
    'a hidden-Engine poll keeps the steady 3000ms poll scheduled');

  // Long-document bulk status reconciliation backs off; boundaries matter
  // (1200 rows is still the 12s bucket, 1201 rows uses 18s).
  for (const [rowCount, expected] of [[1201, 18000], [1200, 12000], [401, 12000], [400, 8000], [100, 8000]]) {
    const env = makeStatusSyncHarness(rowCount);
    await env.api.syncRowStatuses();
    assert.strictEqual(env.getDelay(), expected,
      `${rowCount} rows must schedule the next bulk status reconciliation in ${expected}ms`);
  }

  // Home-view's document-opened event requests the immediate refresh through
  // the real module (60ms), not just a source-text token.
  const homeHarness = makeHomeHarness();
  homeHarness.api.handleEngineDocumentOpened();
  assert.deepStrictEqual(homeHarness.refreshCalls, [60],
    'document-opened schedules the workspace refresh within 60ms');
  console.log('ENGINE_REFRESH_TIMING_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
