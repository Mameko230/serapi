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
const detail = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'segment-detail.js'), 'utf8');
const hitsDetail = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-detail.js'), 'utf8');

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

// Static checks still cover wiring-only facts that do not have a cheap
// behavioral seam yet: bounded bridge calls, non-blocking foreground
// invalidation, the detail duplicate-hits gate, ambient repaint gate, and the
// hit-detail signature short-circuit.
assert.ok(app.includes('promiseWithTimeout'), 'hit bridge calls are bounded');
assert.ok(app.includes('pending.catch'), 'foreground invalidate does not block the hit request');
assert.ok(detail.includes('!seg._hitsStartedOnSelect'), 'detail refresh skips the duplicate hits request');
assert.ok(app.includes('if (!hitsLoading) renderHits();'), 'ambient work does not repaint the loading skeleton twice');
assert.ok(hitsDetail.includes('signature === hitDetailSignature'), 'unchanged hit detail is not rewritten');
console.log('HITS_SELECT_START_TEST: PASS');
