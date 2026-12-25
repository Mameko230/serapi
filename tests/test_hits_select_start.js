// Selection starts the rowId-scoped hits request before segment detail resolves;
// auto-advance paints the active row immediately without deferred visibility
// work. These are exercised through the real segment-select module, not by
// grepping the implementation body.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'segment-select.js'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');

function makeHarness(options = {}) {
  const events = [];
  const timers = new Map();
  let nextTimer = 1;
  const segments = [
    { no: 1, key: 'k1', src: 's1', tgt: 't1', tgtLines: ['t1'], _virtual: false, _loading: false, _detailLoaded: true, _detailLoading: false },
    { no: 2, key: 'k2', src: 's2', tgt: 't2', tgtLines: ['t2'], _virtual: false, _loading: false, _detailLoaded: false, _detailLoading: false },
    { no: 3, key: 'k3', src: 's3', tgt: 't3', tgtLines: ['t3'], _virtual: false, _loading: false, _detailLoaded: true, _detailLoading: false },
  ];
  const state = { current: 0, currentLine: 0, selectedHit: 0, selectedHitKey: '' };
  const store = new Map();
  const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const listeners = new Map();
  const document = {
    activeElement: null,
    body: { tagName: 'BODY' },
    addEventListener(type, handler) { const list = listeners.get(type) || []; list.push(handler); listeners.set(type, list); },
    removeEventListener(type, handler) { const list = listeners.get(type) || []; const i = list.indexOf(handler); if (i >= 0) list.splice(i, 1); },
  };
  let hitsLoadingKey = options.hitsLoadingKey || '';
  const noop = () => {};
  const context = {
    window: {}, console, JSON, Number, String, Object, Array, Math, Date, Promise, Map, Set,
    setTimeout(fn, ms) { const id = nextTimer++; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    requestAnimationFrame(cb) { cb(); return 1; },
  };
  context.window = context;
  context.document = document;
  const base = {
    window: context, document, storage, state, PERF_ON: false, perfAdd: noop,
    $: () => ({ textContent: '' }), statusAuthority: {}, statusVerifyTimers: new Map(), statusVerifyInFlight: new Set(),
    statusDowngradeAllowed: new Set(), statusRank: () => 0, noteFilterStatusChange: noop,
    renderSegmentList: () => events.push('renderList'),
    scheduleSegmentListRender: (delay) => events.push('scheduleList:' + delay),
    targetStateText: () => '', statusLabel: () => '', canUseFreshStatuses: () => false, legacySyncRowStatuses: noop,
    editorInput: { reconcile: (seg) => events.push('reconcile:' + (seg && seg.no)) },
    saveDraftNow: (seg) => events.push('saveDraft:' + (seg && seg.no)), rowSwitch: { begin: noop },
    clearQaFocusHighlight: noop, resetHitsRenderSignature: noop, focusTargetLine: noop,
    loadHitsForSegment: () => { events.push('hits'); return Promise.resolve(); },
    renderEditor: (seg) => events.push('render:' + seg.no),
    renderQA: noop, scheduleLiveQaLint: noop, scheduleAmbientWork: noop,
    scrollSegmentListTo: noop, updateSegReturn: noop, ensureSegmentVisible: noop,
    loadSegmentDetail: (index) => events.push('detail:' + index), loadContextForSegment: noop,
    scheduleSimilarRefresh: noop, clearPaneSelections: noop, getSegments: () => segments,
    getSegLoadMoreInFlight: () => false, getDetailSyncInFlight: () => false, setDetailSyncInFlight: noop,
    getDetailSyncTimer: () => 0, setDetailSyncTimer: noop, getFilterIsActive: () => false, getFilterHits: () => [],
    getDocumentRowTotal: () => segments.length, getCurrentDocumentUrl: () => 'https://example.test/doc/1',
    loadVirtualBlock: async () => false, preloadRememberedBlock: async () => false,
    isDocumentSwitching: () => false, getDocumentGeneration: () => 0,
    getFreshStatusAvailable: () => false, setFreshStatusAvailable: noop,
    getHits: () => [], setHits: noop, getHitsAutoRefreshTimer: () => 0, setHitsAutoRefreshTimer: noop,
    getHitsLoading: () => true, setHitsLoading: noop,
    getHitsLoadingKey: () => hitsLoadingKey,
    setHitsLoadingKey: (value) => { hitsLoadingKey = String(value || ''); events.push('loadingKey:' + JSON.stringify(hitsLoadingKey)); },
    getJumpBusy: () => false, getJumpLockTarget: () => 0, setJumpLockTarget: noop,
    getJumpLockUntil: () => 0, setJumpLockUntil: noop, getQaFocus: () => null, setQaFocus: noop,
    getQaIssues: () => [], setQaIssues: noop, getSimilarDetailOpen: () => false, setSimilarDetailOpen: noop,
    getStatusRefreshSeq: () => 0, setStatusRefreshSeq: noop, getStatusSyncInFlight: () => false,
    setStatusSyncInFlight: noop, getStatusSyncTimer: () => 0, setStatusSyncTimer: noop,
    getWorkspaceSource: () => 'engine-listRows',
  };
  const deps = new Proxy(base, { get(target, property) { if (Object.prototype.hasOwnProperty.call(target, property)) return target[property]; return noop; } });
  vm.createContext(context);
  vm.runInContext(source, context);
  const api = context.window.SerapiSegmentSelect.create(deps);
  return { api, events, timers, segments, state, document };
}

// Selection must start the rowId-scoped hits request immediately, clear an
// abandoned loading key, and render the editor only after that request starts.
{
  const h = makeHarness({ hitsLoadingKey: 'stale-key' });
  h.api.selectSegment(2, 'auto-advance');
  assert.strictEqual(h.segments[1]._hitsStartedOnSelect, true, 'selection marks the early rowId-scoped hits request');
  assert.ok(h.events.includes('loadingKey:""'), 'selection clears an abandoned hits loading key');
  const hitsAt = h.events.indexOf('hits');
  const renderAt = h.events.indexOf('render:2');
  assert.ok(hitsAt >= 0 && renderAt > hitsAt, 'hits start before the editor renders, not after detail resolves');
  assert.ok(h.events.includes('renderList'), 'auto-advance paints the new active row immediately');
  assert.ok(!h.events.some((event) => event.startsWith('scheduleList:')), 'auto-advance does not defer the list paint');
  assert.ok(!Array.from(h.timers.values()).some((timer) => timer.ms === 60 || timer.ms === 120 || timer.ms === 320),
    'auto-advance does not schedule deferred list paint or 120/320ms visibility corrections');
}

// Ordinary selection keeps the old deferred paint and visibility corrections.
{
  const h = makeHarness({ hitsLoadingKey: 'old-key' });
  h.api.selectSegment(2, 'click');
  assert.ok(!h.events.includes('renderList'), 'ordinary selection still defers the list paint');
  assert.ok(h.events.includes('scheduleList:60'), 'ordinary selection schedules the 60ms list paint');
  assert.ok(Array.from(h.timers.values()).some((timer) => timer.ms === 120)
    && Array.from(h.timers.values()).some((timer) => timer.ms === 320),
  'ordinary selection still schedules its 120/320ms visibility corrections');
}

// E290: leaving a dirty row must reconcile DOM-only edits into the model BEFORE
// flushing the draft; otherwise the last keystrokes/preedit are lost.
{
  const h = makeHarness();
  h.segments[0]._dirty = true;
  h.segments[0]._userEdited = true;
  h.api.selectSegment(2, 'click');
  const reconcileAt = h.events.indexOf('reconcile:1');
  const saveDraftAt = h.events.indexOf('saveDraft:1');
  assert.ok(reconcileAt >= 0 && saveDraftAt > reconcileAt,
    'dirty-row switch reconciles the previous DOM into the model before saving its draft');
}

// Behavior: tests/test_hits_view.js proves an unchanged hit-detail signature
// skips the DOM rewrite while a changed signature repaints.
// Behavior: tests/test_segment_detail.js proves a detail refresh skips the
// duplicate hits request once selection already started it, while still
// starting hits for a cached detail without early hits.
// Behavior: tests/test_qa_view.js (ambientIdleBehavior case 5) proves the
// ambient pass does not call renderHits while hits are loading, so the loading
// skeleton is painted once. No source pin is kept here.

// Behavior: execute the real promiseWithTimeout + loadHitsForSegment source
// from app.js. A never-resolving tmHitsReq must be bounded (the row leaves
// loading with an error), and a rejected fire-and-forget invalidateHits must
// not block the hit request nor surface as an unhandled rejection.
const HITS_TIMEOUT_SRC = app.slice(
  app.indexOf('function promiseWithTimeout('),
  app.indexOf('async function loadHitsForSegment('),
);
const HITS_LOAD_SRC = app.slice(
  app.indexOf('async function loadHitsForSegment('),
  app.indexOf('\nfunction applyPreviewContext(', app.indexOf('async function loadHitsForSegment(')),
);

function makeHitsLoadHarness() {
  const events = [];
  const timers = new Map();
  let timerSeq = 1;
  const seg = { no: 7, key: 'k7' };
  const prelude = [
    'let workspaceSource = "engine-listRows";',
    'let hitsBridgeDirty = false;',
    'const hitsCache = new Map();',
    'const HITS_CACHE_TTL_MS = 60000;',
    'let state = { current: 0, selectedHitKey: "" };',
    'let hits = []; let hitsLoading = false; let hitsError = ""; let hitsLoadingKey = "";',
    'const segments = [__seg];',
    'const PERF_ON = false; const perfAdd = () => {};',
    'const performance = { now: () => 0 };',
    'const hitsManager = { current: null, begin(seg) { this.current = { seg }; return this.current; },',
    '  isCurrent(req) { return req === this.current; }, invalidate() { this.current = null; }, matches() { return true; } };',
    'function hitsCacheKeyFor(seg) { return String(seg.no) + ":0"; }',
    'function hitsRowStillCurrent(seg, index) { return state.current === index; }',
    'function restoreSelectedHit() {}',
    'function renderHits() { __events.push("renderHits"); }',
    'function scheduleTermHighlights() {}',
    'function scheduleLiveQaLint() {}',
    'function scheduleHitsAutoRefresh() {}',
    'function scheduleHitsRefresh() {}',
    'function buildAutoreplaceHit() { return null; }',
    'function setTimeout(fn, ms) { const id = __nextTimer(); __timers.set(id, { fn, ms }); return id; }',
    'function clearTimeout(id) { __timers.delete(id); }',
  ].join('\n');
  const context = {
    window: {}, console, Date, JSON, Array, Object, String, Number, Math, Promise, Map, Set, Error,
    __seg: seg, __events: events, __timers: timers, __nextTimer: () => timerSeq++,
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext([
    prelude,
    HITS_TIMEOUT_SRC,
    HITS_LOAD_SRC,
    'window.contextPromiseWithTimeout = promiseWithTimeout;',
    'window.contextLoadHits = loadHitsForSegment;',
    'window.contextSnapshot = () => ({ hits: hits.slice(), hitsLoading, hitsError, hitsLoadingKey, hitsBridgeDirty,',
    '  renderCalls: __events.filter((event) => event === "renderHits").length });',
  ].join('\n'), context);
  return { context, events, timers, seg };
}

async function driveHits(promise, timers) {
  let settled = false;
  let failure = null;
  promise.then(() => { settled = true; }, (err) => { settled = true; failure = err; });
  for (let i = 0; i < 30 && !settled && timers.size; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
    if (settled || !timers.size) break;
    const [id, timer] = timers.entries().next().value;
    timers.delete(id);
    timer.fn();
  }
  await new Promise((resolve) => setImmediate(resolve));
  return { settled, failure };
}

(async () => {
  // 1) promiseWithTimeout: resolves the real value, and resolves an explicit
  // timeout error after the bounded delay instead of hanging forever.
  {
    const h = makeHitsLoadHarness();
    const never = new Promise(() => {});
    const pending = h.context.contextPromiseWithTimeout(never, 4000, 'synthetic-timeout');
    assert.deepStrictEqual([...h.timers.values()].map((timer) => timer.ms), [4000],
      'a never-resolving bridge promise gets a 4000ms timeout timer');
    const [id, timer] = h.timers.entries().next().value;
    h.timers.delete(id);
    timer.fn();
    assert.deepStrictEqual(JSON.parse(JSON.stringify(await pending)), { ok: false, error: 'synthetic-timeout' },
      'the timeout resolves an explicit {ok:false,error} result the caller can handle');
    assert.strictEqual(h.timers.size, 0, 'the timeout timer is cleared when the race settles');

    const quick = h.context.contextPromiseWithTimeout(Promise.resolve('value'), 4000, 'quick');
    assert.strictEqual(await quick, 'value', 'a prompt bridge answer passes through unchanged');
    assert.strictEqual(h.timers.size, 0, 'a prompt answer clears its timeout timer');

    const clamped = h.context.contextPromiseWithTimeout(new Promise(() => {}), 10, 'min');
    assert.deepStrictEqual([...h.timers.values()].map((timer) => timer.ms), [500],
      'the timeout floor is 500ms so a tiny/zero budget cannot abort a bridge call immediately');
    for (const [, timer] of [...h.timers.entries()]) timer.fn();
    await clamped;
  }

  // 2) A never-resolving tmHitsReq must settle through the real timeout path:
  // the loading skeleton is released and an error is shown, not a hung row.
  {
    const calls = [];
    const h = makeHitsLoadHarness();
    h.context.serapiHost = {
      invokeEngineApi: (name, args) => {
        calls.push([name, JSON.parse(JSON.stringify(args || []))]);
        if (name === 'tmHitsReq') return new Promise(() => {});
        return Promise.resolve({ ok: true });
      },
      sidecar: { call: async () => ({ ok: false }) },
    };
    const load = h.context.contextLoadHits(h.seg, 0, {});
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepStrictEqual([...h.timers.values()].map((timer) => timer.ms), [4000],
      'the real tmHitsReq call is wrapped in the bounded timeout');
    const driven = await driveHits(load, h.timers);
    assert.strictEqual(driven.settled, true,
      'a never-resolving tmHitsReq settles after its timeout instead of leaving the hits pane loading forever');
    assert.strictEqual(driven.failure, null, 'the timeout is handled as an error state, not an unhandled rejection');
    const snapshot = h.context.contextSnapshot();
    assert.strictEqual(snapshot.hitsLoading, false, 'the loading skeleton is released after the timeout');
    assert.strictEqual(snapshot.hitsLoadingKey, '', 'the in-flight loading key is cleared after the timeout');
    assert.ok(snapshot.hitsError.length > 0, 'the timeout surfaces an honest error state');
    assert.deepStrictEqual(calls, [['tmHitsReq', [7, 'k7']]], 'the rowId-scoped hit request was issued exactly once');
  }

  // 3) Foreground invalidateHits is fire-and-forget: a rejected/busy invalidation
  // must not block tmHitsReq and its rejection must be consumed.
  {
    const unhandled = [];
    const onUnhandled = (reason) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);
    try {
      const calls = [];
      const h = makeHitsLoadHarness();
      h.context.serapiHost = {
        invokeEngineApi: (name, args) => {
          calls.push([name, JSON.parse(JSON.stringify(args || []))]);
          if (name === 'invalidateHits') return Promise.reject(new Error('synthetic busy engine'));
          if (name === 'tmHitsReq') return Promise.resolve({ ok: false, error: 'stop-after-invalidate' });
          return Promise.resolve({ ok: true });
        },
        sidecar: { call: async () => ({ ok: true }) },
      };
      const load = h.context.contextLoadHits(h.seg, 0, { invalidate: true });
      const driven = await driveHits(load, h.timers);
      await new Promise((resolve) => setImmediate(resolve));
      assert.strictEqual(driven.settled, true, 'the hit load still settles when the invalidate call rejects');
      assert.deepStrictEqual(calls.map((call) => call[0]), ['invalidateHits', 'tmHitsReq'],
        'a rejected foreground invalidate never blocks the rowId-scoped hit request');
      assert.deepStrictEqual(calls[0][1], [7, 'k7'], 'the foreground invalidate targets the current rowId');
      assert.deepStrictEqual(unhandled, [],
        'the fire-and-forget invalidate rejection is handled (pending.catch), not an unhandled rejection');
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  }

  console.log('HITS_SELECT_START_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
