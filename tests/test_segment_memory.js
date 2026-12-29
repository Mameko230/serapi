// Per-document last-segment memory: record, restore, fallbacks and gating.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, JSON, Number, String, Object, Array, Math, Date, Promise,
  setTimeout: () => 0, clearTimeout: () => {}, URL,
};
context.window = context;
const rafQueue = [];
context.requestAnimationFrame = (callback) => { rafQueue.push(callback); return rafQueue.length; };
function flushRaf() {
  while (rafQueue.length) {
    const callback = rafQueue.shift();
    callback();
  }
}
vm.createContext(context);
vm.runInContext(fs.readFileSync(
  path.join(__dirname, '..', 'electron', 'workspace', 'persistence-core.js'), 'utf8'), context);
const segmentSelectSource = fs.readFileSync(
  path.join(__dirname, '..', 'electron', 'workspace', 'segment-select.js'), 'utf8');
vm.runInContext(segmentSelectSource, context);

const STORE_KEY = 'serapi:lastSegmentByDocument';
const REMEMBER_KEY = 'serapi:rememberLastDocument';
const DOC_URL = 'https://example.test/doc/1';
const DOC_HASH = context.window.SerapiPersistenceCore.documentKeyHashForUrl(DOC_URL);
const docHash = (url) => context.window.SerapiPersistenceCore.documentKeyHashForUrl(url);

function makeSegment(no, overrides) {
  return Object.assign({
    no, key: 'k' + no, src: '', tgt: '', tgtLines: [''],
    _virtual: false, _loading: false, _detailLoaded: false, _detailLoading: false,
    locked: false,
  }, overrides || {});
}

function makeHarness(options) {
  const opts = options || {};
  const segments = opts.segments || [makeSegment(1), makeSegment(2), makeSegment(3)];
  const state = { current: 0, currentLine: 0, selectedHit: 0, selectedHitKey: '' };
  const data = new Map();
  const storage = {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
  };
  // These cases exercise the remember feature; P2-03 made it opt-in, so the
  // harness opts in unless a case explicitly checks the disabled switch.
  if (opts.remember === false) storage.setItem(REMEMBER_KEY, '0');
  else storage.setItem(REMEMBER_KEY, '1');
  if (opts.memory) storage.setItem(STORE_KEY, JSON.stringify(opts.memory));
  let filterActive = !!opts.filterActive;
  let filterHits = opts.filterHits || [];
  let docUrl = opts.docUrl || DOC_URL;
  let total = opts.total === undefined ? segments.length : opts.total;
  let switching = !!opts.switching;
  let generation = opts.generation || 0;
  const calls = [];
  const draftCalls = [];
  const noop = () => {};
  const loadVirtualBlock = async (no, background) => {
    calls.push(['loadVirtualBlock', Number(no), !!background]);
    if (typeof opts.loadVirtualBlock === 'function') return opts.loadVirtualBlock(segments, no, background);
    return false;
  };
  const preloadRememberedBlock = async (no, key) => {
    calls.push(['preload', Number(no), String(key || '')]);
    if (typeof opts.preloadRememberedBlock === 'function') return opts.preloadRememberedBlock(segments, no, key);
    return false;
  };
  const listenerMap = new Map();
  const body = { id: 'body' };
  const document = {
    activeElement: body,
    body,
    addEventListener(type, handler) {
      const list = listenerMap.get(type) || [];
      list.push(handler);
      listenerMap.set(type, list);
    },
    removeEventListener(type, handler) {
      const list = listenerMap.get(type) || [];
      const index = list.indexOf(handler);
      if (index >= 0) list.splice(index, 1);
    },
    fire(type, event) {
      for (const handler of (listenerMap.get(type) || []).slice()) handler(event || { type });
    },
  };
  const api = context.window.SerapiSegmentSelect.create({
    window: context.window, document,
    storage, $: () => ({ textContent: '' }), state, PERF_ON: false, perfAdd: noop,
    statusAuthority: {}, statusVerifyTimers: new Map(), statusVerifyInFlight: new Set(),
    statusDowngradeAllowed: new Set(), statusRank: () => 0, noteFilterStatusChange: noop,
    renderSegmentList: () => calls.push('renderList'), targetStateText: () => '',
    statusLabel: () => '', canUseFreshStatuses: () => false, legacySyncRowStatuses: noop,
    editorInput: { reconcile: (seg) => calls.push(['reconcile', seg && seg.no]) },
    saveDraftNow: (seg) => {
      draftCalls.push(seg && seg.no);
      calls.push(['saveDraftNow', seg && seg.no]);
      if (typeof opts.saveDraftNow === 'function') opts.saveDraftNow(seg);
    },
    rowSwitch: { begin: noop },
    clearQaFocusHighlight: noop, resetHitsRenderSignature: noop,
    focusTargetLine: (line, atStart) => calls.push(['focus', line, atStart]),
    loadHitsForSegment: () => Promise.resolve(), renderEditor: (seg) => calls.push(['render', seg.no]),
    renderQA: noop, scheduleLiveQaLint: noop, scheduleAmbientWork: noop,
    scheduleSegmentListRender: noop, scrollSegmentListTo: (no, block) => {
      if (opts.captureScroll) calls.push(['scroll', Number(no), block]);
    }, updateSegReturn: noop,
    ensureSegmentVisible: (no) => {
      if (opts.captureScroll) calls.push(['ensure', Number(no)]);
    },
    loadSegmentDetail: (index) => calls.push(['detail', index]),
    loadContextForSegment: noop, scheduleSimilarRefresh: noop, clearPaneSelections: noop,
    getSegments: () => segments,
    getSegLoadMoreInFlight: () => false, getDetailSyncInFlight: () => false,
    setDetailSyncInFlight: noop, getDetailSyncTimer: () => 0, setDetailSyncTimer: noop,
    getFilterIsActive: () => filterActive, getFilterHits: () => filterHits,
    getDocumentRowTotal: () => total,
    getCurrentDocumentUrl: () => docUrl, loadVirtualBlock, preloadRememberedBlock,
    isDocumentSwitching: () => switching,
    getDocumentGeneration: () => generation,
    getFreshStatusAvailable: () => false, setFreshStatusAvailable: noop,
    getHits: () => [], setHits: noop, getHitsAutoRefreshTimer: () => 0,
    setHitsAutoRefreshTimer: noop, getHitsLoading: () => false, setHitsLoading: noop,
    getHitsLoadingKey: () => '', setHitsLoadingKey: noop, getJumpBusy: () => false,
    getJumpLockTarget: () => 0, setJumpLockTarget: noop, getJumpLockUntil: () => 0,
    setJumpLockUntil: noop, getQaFocus: () => null, setQaFocus: noop,
    getQaIssues: () => [], setQaIssues: noop, getSimilarDetailOpen: () => false,
    setSimilarDetailOpen: noop, getStatusRefreshSeq: () => 0, setStatusRefreshSeq: noop,
    getStatusSyncInFlight: () => false, setStatusSyncInFlight: noop,
    getStatusSyncTimer: () => 0, setStatusSyncTimer: noop, getWorkspaceSource: () => 'engine-listRows',
  });
  return {
    api, segments, state, storage, calls, document, draftCalls,
    setFilter(value, hits) { filterActive = !!value; filterHits = hits || []; },
    setDocUrl(value) { docUrl = String(value || ''); },
    setTotal(value) { total = Number(value); },
    setSwitching(value) { switching = !!value; },
    setGeneration(value) { generation = Number(value) || 0; },
    memory() {
      const raw = storage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : null;
    },
  };
}

// Behavior: disabling "remember last document" through the real home-view
// wiring must clear the per-document row memory and the remembered last
// document, while re-enabling must not clear memory.
async function rememberLastDocumentToggleBehavior() {
  const homeContext = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math,
    setTimeout, clearTimeout, URL, URLSearchParams, Promise,
  };
  homeContext.window = homeContext;
  homeContext.window.location = { search: '', hash: '' };
  const storageData = new Map();
  storageData.set(REMEMBER_KEY, '1');
  storageData.set('serapi:lastDocumentUrl', 'https://example.test/memoqweb/editor/projects/p/docs/d');
  const storage = {
    getItem: (key) => (storageData.has(key) ? storageData.get(key) : null),
    setItem: (key, value) => { storageData.set(key, String(value)); },
    removeItem: (key) => { storageData.delete(key); },
  };
  vm.createContext(homeContext);
  vm.runInContext(fs.readFileSync(
    path.join(__dirname, '..', 'electron', 'workspace', 'persistence-core.js'), 'utf8'), homeContext);
  vm.runInContext(fs.readFileSync(
    path.join(__dirname, '..', 'electron', 'workspace', 'home-view.js'), 'utf8'), homeContext);
  const remember = {
    checked: true, handlers: {},
    addEventListener(type, handler) { this.handlers[type] = handler; },
  };
  const noop = () => {};
  const els = {
    '#welcome': { hidden: true },
    '#serverInput': { value: '', addEventListener: noop, focus: noop, select: noop },
    '#serverName': { value: '', addEventListener: noop },
    '#serverRemember': { checked: true },
    '#serverHistory': { innerHTML: '', querySelectorAll: () => [] },
    '#rememberDocument': remember,
    '#connectBtn': { textContent: '', disabled: false, addEventListener: noop },
    '#welcomeError': { textContent: '' },
  };
  homeContext.document = {
    body: { classList: { add: noop, remove: noop, toggle: noop, contains: () => false } },
    querySelector: (selector) => els[selector] || null,
    querySelectorAll: () => [],
  };
  homeContext.serapiHost = { sidecar: { call: async () => ({ ok: true, result: {} }) } };
  let clearCalls = 0;
  const homeApi = homeContext.window.SerapiHomeView.create({
    document: homeContext.document, window: homeContext, storage,
    esc: (value) => String(value), appConfirm: async () => true, toast: noop, toastError: () => '',
    i18nText: (key, params, fallback) => fallback,
    setConnectionState: noop, showConnectError: noop, scheduleEngineRefresh: noop,
    updateDataSource: noop, applyUiConfig: noop, openSettings: noop, runUpdateCheck: noop,
    getSegments: () => [], getCurrentDocumentUrl: () => '', getVirtualDocumentUrl: () => '',
    clearSegmentMemory: () => { clearCalls += 1; },
  });
  await homeApi.initWelcome(false);
  assert.strictEqual(typeof remember.handlers.change, 'function',
    'the remember-last-document checkbox change handler is wired');

  remember.checked = false;
  remember.handlers.change();
  assert.strictEqual(storage.getItem(REMEMBER_KEY), '0',
    'disabling remember-last-document persists the disabled preference');
  assert.strictEqual(clearCalls, 1,
    'disabling remember-last-document clears the per-document row memory');
  assert.strictEqual(storage.getItem('serapi:lastDocumentUrl'), null,
    'disabling remember-last-document also clears the remembered last document');

  remember.checked = true;
  remember.handlers.change();
  assert.strictEqual(storage.getItem(REMEMBER_KEY), '1');
  assert.strictEqual(clearCalls, 1, 're-enabling remember-last-document does not clear row memory');
}

// Behavior: execute the real bootWorkspace body (extracted from boot-glue.js)
// with injected boot steps. The remembered-block preload must start after the
// snapshot and before the first list paint, the booting veil must hide that
// first window, and restore/reveal must wait for the preload promise.
function makeBootContext(restoreResult, bootSource, options) {
  const opts = options || {};
  const events = [];
  const classes = new Set();
  const segments = [];
  let preloadResolve = null;
  const preloadGate = new Promise((resolve) => { preloadResolve = resolve; });
  const bootContext = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Error,
    state: { current: 0 },
    segments,
    requestAnimationFrame: (fn) => { events.push('raf'); if (typeof fn === 'function') fn(); return 0; },
    setInterval: (fn, ms) => { events.push('setInterval:' + ms); return 0; },
    setTimeout: (fn, ms) => { events.push('setTimeout:' + ms); return 0; },
  };
  bootContext.window = bootContext;
  bootContext.window.serapiHost = {};
  bootContext.document = {
    body: {
      classList: {
        add: (...names) => {
          for (const name of names) { classes.add(name); events.push('class-add:' + name); }
        },
        remove: (...names) => {
          for (const name of names) { classes.delete(name); events.push('class-remove:' + name); }
        },
        toggle: (name, force) => {
          const on = force === undefined ? !classes.has(name) : !!force;
          if (on) classes.add(name); else classes.delete(name);
        },
        contains: (name) => classes.has(name),
      },
    },
    querySelector: () => null,
  };
  const log = (name) => () => { events.push(name); };
  Object.assign(bootContext, {
    beginStartupVeil: log('beginStartupVeil'),
    syncTargetEditorLayout: log('syncTargetEditorLayout'),
    schedulePunctuationView: log('schedulePunctuationView'),
    initSimilarOverlay: log('initSimilarOverlay'),
    initSimilarScan: log('initSimilarScan'),
    initSplitter: log('initSplitter'),
    initSegmentScrollLoader: log('initSegmentScrollLoader'),
    initEditorActions: log('initEditorActions'),
    initDictionarySelection: log('initDictionarySelection'),
    loadWorkspaceSnapshot: async () => {
      events.push('snapshot-start');
      await Promise.resolve();
      if (!opts.emptySnapshot) segments.push({ no: 1, key: 'k1' });
      events.push('snapshot-end');
    },
    preloadRememberedRowForBoot: () => { events.push('preload-start'); return preloadGate; },
    refreshTagProfile: async () => { events.push('refreshTagProfile'); },
    initWelcome: async () => { events.push('initWelcome'); return {}; },
    setHomeConfig: log('setHomeConfig'),
    initSettings: log('initSettings'),
    initOverlays: log('initOverlays'),
    initEngineEvents: log('initEngineEvents'),
    loadBuildInfo: log('loadBuildInfo'),
    maybeAutoUpdateCheck: log('maybeAutoUpdateCheck'),
    initHomeBindings: log('initHomeBindings'),
    initHome: log('initHome'),
    finishStartupVeil: log('finishStartupVeil'),
    scheduleEngineRefresh: log('scheduleEngineRefresh'),
    pollEngineForRealRows: log('pollEngineForRealRows'),
    maybeRestoreSession: log('maybeRestoreSession'),
    renderSegmentList: () => { events.push('renderList'); },
    revealSegmentInList: (no, block) => { events.push('reveal:' + no + ':' + block); },
    renderEditor: (seg) => { events.push('renderEditor:' + (seg && seg.no)); },
    renderQA: log('renderQA'),
    renderHits: log('renderHits'),
    resetHeaderPlaceholder: log('resetHeaderPlaceholder'),
    scheduleStatusSync: log('scheduleStatusSync'),
    getWorkspaceSource: () => 'engine-listRows',
    refreshPageMeta: log('refreshPageMeta'),
    restoreRememberedRow: async (options) => {
      events.push('restore:' + (options && options.totalAuthoritative === false ? 'provisional' : 'authoritative'));
      return !!restoreResult;
    },
    enterWorkspaceView: () => { events.push('enterWorkspace'); },
    loadSegmentDetail: (index) => { events.push('loadDetail:' + index); },
  });
  if (opts.perf) {
    bootContext.PERF_ON = true;
    bootContext.perfAdd = (name, ms) => events.push('perf:' + name + ':' + (Number(ms) >= 0));
  }
  vm.createContext(bootContext);
  vm.runInContext(bootSource + '\ncontextBootWorkspace = bootWorkspace;', bootContext);
  return { events, classes, preloadResolve, boot: bootContext.contextBootWorkspace };
}

async function bootWorkspaceOrderBehavior() {
  const bootGlue = fs.readFileSync(
    path.join(__dirname, '..', 'electron', 'workspace', 'boot-glue.js'), 'utf8');
  const start = bootGlue.indexOf('async function bootWorkspace() {');
  const end = bootGlue.indexOf('\n    return {', start);
  assert.ok(start >= 0 && end > start, 'bootWorkspace source slice is available');
  const bootSource = bootGlue.slice(start, end);

  // Case 1: a remembered row restores successfully.
  const h1 = makeBootContext(true, bootSource);
  const booting = h1.boot();
  for (let i = 0; i < 100 && !h1.events.includes('renderList'); i += 1) await Promise.resolve();
  assert.ok(h1.events.includes('preload-start'), 'boot starts the remembered-block preload');
  assert.ok(h1.events.includes('renderList'),
    'the first list paint runs without waiting for the remembered-block preload');
  assert.ok(h1.events.indexOf('snapshot-end') < h1.events.indexOf('preload-start'),
    'the remembered-block preload starts only after the workspace snapshot loaded');
  assert.ok(h1.events.indexOf('preload-start') < h1.events.indexOf('renderList'),
    'the remembered-block preload starts before the first list paint');
  assert.ok(h1.classes.has('workspace-booting'),
    'the first window stays hidden while the remembered-row preload is pending');
  assert.ok(h1.events.indexOf('class-add:workspace-booting') < h1.events.indexOf('renderList'),
    'the booting class hides the workspace before the first paint');
  assert.ok(!h1.events.some((event) => event.startsWith('restore:')),
    'restore does not start before the preload promise settles');

  h1.events.push('preload-resolved');
  h1.preloadResolve();
  await booting;
  const restoreIdx = h1.events.indexOf('restore:provisional');
  assert.ok(restoreIdx > h1.events.indexOf('preload-resolved'),
    'the remembered row restore runs after the preload settles');
  assert.ok(restoreIdx > h1.events.indexOf('renderList'),
    'the first list paint happens before the restored selection is applied');
  const bootRevealIdx = h1.events.indexOf('reveal:1:center');
  assert.ok(bootRevealIdx > h1.events.indexOf('enterWorkspace')
    && bootRevealIdx > h1.events.indexOf('class-remove:workspace-booting')
    && bootRevealIdx < h1.events.indexOf('finishStartupVeil'),
    'boot re-centers the restored remembered row after layout is visible and before finishing the veil');
  assert.ok(restoreIdx < h1.events.indexOf('enterWorkspace'),
    'the workspace view is entered only after the restore attempt');
  const removeIdx = h1.events.indexOf('class-remove:workspace-booting');
  assert.ok(removeIdx > restoreIdx,
    'the booting veil is removed only after the restore attempt resolves');
  assert.ok(removeIdx > h1.events.indexOf('enterWorkspace'),
    'the workspace reveal happens after entering the workspace view');
  assert.ok(!h1.events.some((event) => event.startsWith('loadDetail:')),
    'a successfully restored remembered row does not trigger the first-row detail fallback');

  // Case 2: the restore finds nothing; the current row detail still loads.
  const h2 = makeBootContext(false, bootSource);
  const second = h2.boot();
  for (let i = 0; i < 100 && !h2.events.includes('renderList'); i += 1) await Promise.resolve();
  h2.preloadResolve();
  await second;
  assert.ok(h2.events.includes('restore:provisional'),
    'boot still attempts the provisional remembered-row restore');
  assert.ok(h2.events.includes('loadDetail:0'),
    'a failed remembered-row restore falls back to loading detail for the current row');
  assert.ok(h2.events.indexOf('loadDetail:0') > h2.events.indexOf('restore:provisional'),
    'the detail fallback runs after the restore attempt');

  // Listeners (scroll loader + splitter) must be bound before the first
  // snapshot await, so an empty workspace still has them bound before the
  // empty-state return (a later snapshot can fill rows without a re-bind).
  for (const [label, h] of [['remembered restore', h1], ['restore fallback', h2]]) {
    const snapshotAt = h.events.indexOf('snapshot-start');
    for (const listener of ['initSegmentScrollLoader', 'initSplitter']) {
      const at = h.events.indexOf(listener);
      assert.ok(at >= 0 && at < snapshotAt,
        `boot binds ${listener} before awaiting the first snapshot (${label})`);
    }
  }

  // Case 3: an empty first snapshot takes the home/empty-state branch; the
  // scroll loader and splitter were already bound before that return.
  const h3 = makeBootContext(false, bootSource, { emptySnapshot: true });
  const third = h3.boot();
  for (let i = 0; i < 100 && !h3.events.includes('initHome'); i += 1) await Promise.resolve();
  await third;
  assert.ok(h3.events.includes('initHome'), 'an empty snapshot enters the home/empty state');
  assert.ok(!h3.events.some((event) => event === 'renderList'),
    'an empty snapshot does not paint a segment list');
  for (const listener of ['initSegmentScrollLoader', 'initSplitter']) {
    const at = h3.events.indexOf(listener);
    assert.ok(at >= 0 && at < h3.events.indexOf('snapshot-start'),
      `boot binds ${listener} before the first empty snapshot can return`);
    assert.ok(at < h3.events.indexOf('initHome'),
      `${listener} is already bound when the empty state takes over`);
  }
  h3.preloadResolve();

  // Opt-in performance markers are duration-only, ordered around the same real
  // boot work, and stay silent when PERF_ON is false (h1-h3 above).
  const hp = makeBootContext(true, bootSource, { perf: true });
  const measured = hp.boot();
  for (let i = 0; i < 100 && !hp.events.includes('renderList'); i += 1) await Promise.resolve();
  hp.preloadResolve();
  await measured;
  const markers = hp.events.filter((event) => event.startsWith('perf:'));
  assert.ok(markers.includes('perf:bootStart:true'));
  assert.ok(markers.includes('perf:bootSnapshotReady:true'));
  assert.ok(markers.includes('perf:bootFirstRenderDone:true'));
  assert.ok(markers.includes('perf:bootRestoreDone:true'));
  assert.ok(hp.events.indexOf('perf:bootStart:true') < hp.events.indexOf('perf:bootSnapshotReady:true'));
  assert.ok(hp.events.indexOf('perf:bootSnapshotReady:true') < hp.events.indexOf('perf:bootFirstRenderDone:true'));
}

async function main() {
  {
    // Boot can finish restoring the model before the virtual list has its
    // final geometry. The restore path must re-center after the first paint,
    // not rely only on the synchronous nearest-scroll or browser reload state.
    const savedSetTimeout = context.setTimeout;
    const timers = [];
    context.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
    try {
      const h = makeHarness({ memory: { [DOC_URL]: { no: 2, key: 'k2' } }, captureScroll: true });
      assert.strictEqual(await h.api.restoreRememberedRow(), true);
      assert.ok(h.calls.some((call) => Array.isArray(call) && call[0] === 'scroll'
        && call[1] === 2 && call[2] === 'nearest'), 'restore still performs its immediate nearest scroll');
      for (const timer of timers.filter((entry) => [0, 120, 260, 520].includes(entry.ms))) timer.fn();
      assert.ok(h.calls.some((call) => Array.isArray(call) && call[0] === 'scroll'
        && call[1] === 2 && call[2] === 'center'),
        'a restore re-centers the remembered row after the first paint settle');
      assert.ok(h.calls.some((call) => Array.isArray(call) && call[0] === 'ensure'
        && call[1] === 2),
        'a restore re-asserts visibility so the viewport cannot stay at the first rows');
    } finally {
      context.setTimeout = savedSetTimeout;
    }
  }
  {
    // A document-switch snapshot is a target-centered window, not a dense
    // full-document array: row 50 lives at array index 33, not index 49.
    // The old `segments[no - 1]` lookup read the wrong segment and deleted the
    // memory after a false identity mismatch.
    const windowRows = [];
    for (let no = 17; no <= 116; no += 1) windowRows.push(makeSegment(no));
    const h = makeHarness({
      segments: windowRows, total: 2500,
      memory: { [DOC_URL]: { no: 50, key: 'k50' } },
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), true,
      'a remembered row inside a centered window is restored by row identity');
    assert.strictEqual(h.segments[h.state.current].no, 50,
      'the restored selection is row 50, not the dense-array neighbor');
    assert.deepStrictEqual(h.memory()[DOC_HASH], { no: 50, key: 'k50' },
      'a non-dense window must not trigger a false memory deletion');
  }
  {
    // Row number can exceed the window array length entirely (3500-row doc,
    // 100-row window around row 1300). Identity lookup must find it without
    // needing a preload or falling into pending/fallback.
    const windowRows = [];
    for (let no = 1250; no <= 1349; no += 1) windowRows.push(makeSegment(no));
    const h = makeHarness({
      segments: windowRows, total: 3500,
      memory: { [DOC_URL]: { no: 1300, key: 'k1300' } },
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), true,
      'a remembered row beyond the window array length is restored by identity');
    assert.strictEqual(h.segments[h.state.current].no, 1300,
      'the current selection is row 1300 from the centered window');
    assert.ok(!h.calls.some((call) => Array.isArray(call) && call[0] === 'preload'),
      'an already-loaded remembered row does not need a block preload');
  }
  {
    const h = makeHarness();
    h.api.selectSegment(2);
    assert.deepStrictEqual(h.memory()[DOC_HASH], { no: 2, key: 'k2' },
      'selecting a row records its document-scoped row number and stable key');
    assert.ok(!h.segments[1]._focusOnRender, 'ordinary selection must not auto-focus the editor');
    h.state.current = 0;
    assert.strictEqual(await h.api.restoreRememberedRow(), true,
      'a visible remembered row is restored');
    assert.strictEqual(h.state.current, 1);
    assert.strictEqual(h.segments[1]._focusOnRender, true,
      'restoring a remembered row requests first-line editor focus');
    assert.strictEqual(h.state.currentLine, 0);
  }

  {
    const h = makeHarness();
    h.api.selectSegment(2);
    h.setDocUrl('https://example.test/doc/2');
    h.state.current = 0;
    h.api.selectSegment(3);
    const memory = h.memory();
    assert.deepStrictEqual(memory[DOC_HASH], { no: 2, key: 'k2' });
    assert.deepStrictEqual(memory[docHash('https://example.test/doc/2')], { no: 3, key: 'k3' },
      'row memory is kept separately for each document');
    h.setDocUrl(DOC_URL);
    h.state.current = 0;
    await h.api.restoreRememberedRow();
    assert.strictEqual(h.state.current, 1, 'restoring one document uses its own row');
  }

  {
    const h = makeHarness({ memory: { 'https://example.test/doc/1': { no: 2, key: 'k2' } } });
    h.segments[1].locked = true;
    h.api.selectSegment(2);
    h.state.current = 0;
    assert.strictEqual(await h.api.restoreRememberedRow(), true);
    assert.strictEqual(h.segments[1]._focusOnRender, false,
      'locked restored rows are selected without auto-focusing the editor');
  }

  {
    const h = makeHarness({
      memory: { 'https://example.test/doc/1': { no: 2, key: 'k2' } },
      filterActive: true, filterHits: [3],
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), true);
    assert.strictEqual(h.state.current, 2, 'a filtered-out remembered row falls back to the first visible row');
    assert.ok(!h.segments[2]._focusOnRender, 'fallback does not auto-focus');
    assert.deepStrictEqual(h.memory()[DOC_HASH], { no: 2, key: 'k2' },
      'filter fallback preserves the remembered row');
  }

  {
    const h = makeHarness({
      memory: { 'https://example.test/doc/1': { no: 2, key: 'old-key' } },
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), false,
      'an identity mismatch is not restored');
    assert.strictEqual(h.memory(), null,
      'an identity mismatch clears the permanently invalid row memory');
  }

  {
    const h = makeHarness({
      memory: { 'https://example.test/doc/1': { no: 99, key: 'k99' } },
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), false);
    assert.strictEqual(h.memory(), null,
      'an out-of-range row memory is cleared');
  }

  {
    const h = makeHarness({
      segments: [makeSegment(1)], total: 1,
      memory: { 'https://example.test/doc/1': { no: 3, key: 'k3' } },
    });
    const realSetTimeout = context.setTimeout;
    const realClearTimeout = context.clearTimeout;
    const timers = [];
    context.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
    context.clearTimeout = () => {};
    try {
      assert.strictEqual(await h.api.restoreRememberedRow({ totalAuthoritative: false }), false,
        'a provisional total must not restore a deep remembered row yet');
      assert.deepStrictEqual(h.memory()[DOC_HASH], { no: 3, key: 'k3' },
        'a provisional total must not delete the remembered deep row');
      h.segments.push(makeSegment(2), makeSegment(3));
      h.setTotal(3);
      const retry = timers.find((timer) => timer.ms === 150);
      assert.ok(retry, 'a provisional restore keeps a retry scheduled');
      retry.fn();
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(h.state.current, 2,
        'the remembered row restores once the full row scaffold arrives');
      assert.strictEqual(h.segments[2]._focusOnRender, true);
    } finally {
      context.setTimeout = realSetTimeout;
      context.clearTimeout = realClearTimeout;
    }
  }

  {
    // E385: reopening a document whose first listRows window only holds rows
    // 1..100 must fetch the remembered block before selection, not queue a
    // pending retry after painting the first window.
    let h = null;
    h = makeHarness({
      segments: [makeSegment(1)], total: 1,
      memory: { 'https://example.test/doc/1': { no: 3, key: 'k3' } },
      preloadRememberedBlock: (segments, no, key) => {
        assert.strictEqual(Number(no), 3);
        assert.strictEqual(String(key), 'k3');
        segments.push(makeSegment(2), makeSegment(3));
        h.setTotal(3);
        return true;
      },
    });
    assert.strictEqual(await h.api.restoreRememberedRow({ totalAuthoritative: false }), true,
      'a provisional first window prefetches the remembered block and restores immediately');
    assert.strictEqual(h.state.current, 2, 'the remembered row becomes current before any fallback');
    assert.strictEqual(h.segments[2]._focusOnRender, true);
    const preloadAt = h.calls.findIndex((call) => Array.isArray(call) && call[0] === 'preload' && call[1] === 3);
    const renderAt = h.calls.findIndex((call) => Array.isArray(call) && call[0] === 'render' && call[1] === 3);
    assert.ok(preloadAt >= 0 && renderAt > preloadAt,
      'the target block is prefetched before the remembered row renders');
  }

  {
    const h = makeHarness({
      memory: { 'https://example.test/doc/1': { no: 99, key: 'k99' } },
      preloadRememberedBlock: () => true,
    });
    assert.strictEqual(await h.api.preloadRememberedRowForBoot(), true,
      'a deep remembered row starts its block preload at boot');
    assert.deepStrictEqual(h.calls.find((call) => call[0] === 'preload'), ['preload', 99, 'k99']);
  }

  {
    const h = makeHarness({
      memory: { 'https://example.test/doc/1': { no: 2, key: 'k2' } },
      preloadRememberedBlock: () => true,
    });
    assert.strictEqual(await h.api.preloadRememberedRowForBoot(), false,
      'an already loaded remembered row skips the boot preload');
    assert.ok(!h.calls.some((call) => call[0] === 'preload'));
  }

  {
    const h = makeHarness({
      segments: [makeSegment(1, { key: null, _virtual: true, _loading: true }), makeSegment(2)],
      memory: { 'https://example.test/doc/1': { no: 1, key: 'k1' } },
      preloadRememberedBlock: () => true,
    });
    assert.strictEqual(await h.api.preloadRememberedRowForBoot(), true);
    assert.deepStrictEqual(h.calls.find((call) => call[0] === 'preload'), ['preload', 1, 'k1']);
  }

  {
    const h = makeHarness({
      remember: false,
      memory: { 'https://example.test/doc/1': { no: 99, key: 'k99' } },
      preloadRememberedBlock: () => true,
    });
    assert.strictEqual(await h.api.preloadRememberedRowForBoot(), false,
      'the remember-last-document switch disables the boot preload');
    assert.ok(!h.calls.some((call) => call[0] === 'preload'));
  }

  {
    const h = makeHarness({ switching: true });
    assert.strictEqual(h.api.selectSegment(2), false,
      'selection is ignored while a document switch transaction is active');
    assert.strictEqual(h.state.current, 0);
    assert.strictEqual(h.memory(), null);
    h.setSwitching(false);
    h.api.selectSegment(2);
    assert.strictEqual(h.state.current, 1,
      'selection works after the document switch transaction ends');
  }

  {
    const h = makeHarness({
      switching: true,
      memory: { 'https://example.test/doc/1': { no: 2, key: 'k2' } },
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), true,
      'the internal restore path remains allowed inside the transaction');
    assert.strictEqual(h.state.current, 1);
  }

  {
    const h = makeHarness({ remember: false });
    h.api.selectSegment(2);
    assert.strictEqual(h.memory(), null, 'disabled remember-last-document stops row writes');
    assert.strictEqual(await h.api.restoreRememberedRow(), false,
      'disabled remember-last-document prevents row restoration');
    h.storage.setItem(REMEMBER_KEY, '1');
    h.api.selectSegment(2);
    assert.ok(h.memory(), 're-enabling starts recording again');
    h.api.clearRememberedRows();
    assert.strictEqual(h.memory(), null, 'clearRememberedRows removes the row memory map');
  }

  {
    const virtual = makeSegment(1, { key: null, _virtual: true, _loading: true });
    const h = makeHarness({
      segments: [virtual, makeSegment(2)],
      memory: { 'https://example.test/doc/1': { no: 1, key: 'k1' } },
      loadVirtualBlock: (segments, no) => {
        if (no === 1) segments[0] = makeSegment(1);
        return true;
      },
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), true,
      'an unloaded virtual row is loaded before identity verification');
    assert.deepStrictEqual(h.calls.find((call) => Array.isArray(call) && call[0] === 'loadVirtualBlock'),
      ['loadVirtualBlock', 1, true]);
    assert.strictEqual(h.state.current, 0);
    assert.strictEqual(h.segments[0]._focusOnRender, true);
  }

  // E386: auto-advance focus recovery must not fight a deliberate source
  // selection, but must still recover focus lost to a late app repaint.
  {
    rafQueue.length = 0;
    const h = makeHarness();
    h.document.activeElement = h.document.body;
    h.api.selectSegment(2, 'auto-advance');
    h.calls.length = 0;
    h.document.fire('pointerdown', { target: {} });
    h.document.fire('focusout', {});
    flushRaf();
    assert.ok(!h.calls.some((call) => Array.isArray(call) && call[0] === 'focus'),
      'a pointerdown-driven focus loss (selecting source) must not be overridden by target refocus');
    h.calls.length = 0;
    h.document.fire('focusout', {});
    flushRaf();
    assert.ok(h.calls.some((call) => Array.isArray(call) && call[0] === 'focus' && call[1] === 0 && call[2] === true),
      'a repaint-only focus loss still recovers the auto-advanced target line');
  }

  // The focus-recovery window belongs to auto-advance and to an unlocked
  // remembered-row restore. An ordinary selection or a locked restore must not
  // install it, so a later repaint can never steal focus there.
  {
    const h = makeHarness();
    h.document.activeElement = h.document.body;
    h.api.selectSegment(2);
    h.calls.length = 0;
    h.document.fire('focusout', {});
    flushRaf();
    assert.ok(!h.calls.some((call) => Array.isArray(call) && call[0] === 'focus'),
      'an ordinary selection does not recover target focus after a repaint');
  }
  {
    const h = makeHarness({ memory: { 'https://example.test/doc/1': { no: 2, key: 'k2' } } });
    h.document.activeElement = h.document.body;
    assert.strictEqual(await h.api.restoreRememberedRow(), true);
    h.calls.length = 0;
    h.document.fire('focusout', {});
    flushRaf();
    assert.ok(h.calls.some((call) => Array.isArray(call) && call[0] === 'focus' && call[1] === 0 && call[2] === true),
      'restoring an unlocked remembered row recovers target focus after a repaint-only focus loss');
  }
  {
    const h = makeHarness({ memory: { 'https://example.test/doc/1': { no: 2, key: 'k2' } } });
    h.segments[1].locked = true;
    h.document.activeElement = h.document.body;
    assert.strictEqual(await h.api.restoreRememberedRow(), true);
    h.calls.length = 0;
    h.document.fire('focusout', {});
    flushRaf();
    assert.ok(!h.calls.some((call) => Array.isArray(call) && call[0] === 'focus'),
      'restoring a locked remembered row never recovers target focus');
  }

  // E298/ADR-0015: leaving a dirty row reconciles any DOM text, persists only
  // the local draft, and never writes/confirms through the Engine.
  {
    const h = makeHarness({
      segments: [
        makeSegment(1, {
          _dirty: true, _userEdited: true,
          tgt: 'local draft', tgtLines: ['local draft'],
        }),
        makeSegment(2),
      ],
    });
    const hostCalls = [];
    const previousHost = context.serapiHost;
    context.serapiHost = {
      invokeEngineApi: (...args) => {
        hostCalls.push(['engine', ...args]);
        return Promise.resolve({ ok: true });
      },
      sidecar: {
        call: (...args) => {
          hostCalls.push(['sidecar', ...args]);
          return Promise.resolve({ ok: true });
        },
      },
    };
    try {
      h.api.selectSegment(2);
    } finally {
      context.serapiHost = previousHost;
    }
    assert.strictEqual(h.state.current, 1, 'selection moves to the next row');
    assert.deepStrictEqual(h.draftCalls, [1],
      'leaving a dirty row saves that row local draft exactly once');
    const reconcileAt = h.calls.findIndex((call) => Array.isArray(call) && call[0] === 'reconcile');
    const saveAt = h.calls.findIndex((call) => Array.isArray(call) && call[0] === 'saveDraftNow');
    assert.ok(reconcileAt >= 0 && saveAt > reconcileAt,
      'unsynced editor DOM text is reconciled before the draft is saved');
    assert.strictEqual(h.segments[0]._dirty, true,
      'saving the draft does not mark the left row clean or confirmed');
    assert.strictEqual(h.segments[0].tgt, 'local draft',
      'leaving the row preserves its local draft text');
    assert.deepStrictEqual(hostCalls, [],
      'leaving a dirty row never writes or confirms through Engine IPC/sidecar');

    h.draftCalls.length = 0;
    h.api.selectSegment(1);
    assert.deepStrictEqual(h.draftCalls, [],
      'leaving a clean row saves no draft');
  }

  await rememberLastDocumentToggleBehavior();
  await bootWorkspaceOrderBehavior();

  // Behavior: rememberLastDocumentToggleBehavior above drives the real
  // home-view checkbox handler (persist opt-out, clear last document + row
  // memory); workspace-contract pins the #rememberDocument markup. No static
  // home-view wiring pin is needed here.
  const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  const bootGlue = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'boot-glue.js'), 'utf8');
  const engineSync = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'engine-sync.js'), 'utf8');
  const virtualBlock = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'virtual-block.js'), 'utf8');
  const styles = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'styles.css'), 'utf8');
  const targetCaret = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'target-caret.js'), 'utf8');
  const segSelectAt = app.indexOf('const segSelect = window.SerapiSegmentSelect.create({');
  const segSelectBlock = segSelectAt >= 0
    ? app.slice(segSelectAt, app.indexOf('const tagProfileUi = window.SerapiTagProfileUi.create({', segSelectAt))
    : '';
  const engineSyncAt = app.indexOf('const engineSync = window.SerapiEngineSync.create({');
  const engineSyncBlock = engineSyncAt >= 0
    ? app.slice(engineSyncAt, app.indexOf('const segSelect = window.SerapiSegmentSelect.create({', engineSyncAt))
    : '';
  // B wiring (§4.1(2)): behavior below plus tests/test_document_switch.js and
  // tests/test_virtual_block_generation.js drive the switch/generation
  // transaction. The static pins only prove app.js injects that context and
  // exposes the remembered-row restore/pending/clear hooks to engine-sync.
  assert.ok(segSelectBlock.includes('isDocumentSwitching: () => engineSync.isDocumentSwitching()')
    && segSelectBlock.includes('getDocumentGeneration: () => engineSync.getDocumentGeneration()'),
    'segment-select receives the document-switch transaction and generation from engine-sync');
  assert.ok(app.includes('function restoreRememberedRowForDocument(')
    && app.includes('function hasPendingRememberedRowRestoreForDocument(')
    && app.includes('return segSelect.restoreRememberedRow(options)')
    && app.includes('return segSelect.hasPendingRestore()')
    && app.includes('restoreRememberedRow: restoreRememberedRowForDocument')
    && app.includes('clearSegmentMemory: clearSegmentMemoryForDocument')
    && engineSyncBlock.includes('hasPendingRememberedRowRestore: hasPendingRememberedRowRestoreForDocument'),
    'app/engine-sync wiring forwards to segment-select and exposes the remembered-row restore, pending-check and clear hooks');
  assert.ok(engineSync.includes('restoreRememberedRow({')
    && engineSync.includes('totalAuthoritative: expectedTotal > 0')
    && engineSync.includes('refreshWorkspaceForDocumentSwitch')
    && engineSync.includes('beginDocumentSwitch')
    && app.includes('refreshWorkspaceForDocumentSwitch'),
    'remembered-row restore runs inside the authoritative document-switch transaction');
  assert.ok(segSelectBlock.includes('storage: localStorage') && segSelectBlock.includes('getFilterHits: () => filterHits'),
    'segment-select receives local storage and the current filter hits');
  // Behavior: bootWorkspaceOrderBehavior executes the real bootWorkspace body
  // from boot-glue.js and asserts preload-before-paint, booting-veil ordering,
  // restore-after-preload and the detail fallback. Only the B wiring below
  // stays static: app -> segment-select -> engine-sync -> virtual-block expose
  // the injected preload hooks, and the CSS token hides the first window.
  assert.ok(segmentSelectSource.includes('async function preloadRememberedRowForBoot()')
    && app.includes('preloadRememberedRowForBoot: () => segSelect.preloadRememberedRowForBoot()'),
    'app injects the remembered-row boot preload hook from segment-select');
  assert.ok(app.includes('preloadRememberedBlock: (rowNo, savedKey) => engineSync.preloadRememberedBlock(rowNo, savedKey)')
    && engineSync.includes('async function preloadRememberedBlock(rowNo, expectedKey)')
    && virtualBlock.includes('async function preload(rowNo, expectedKey)'),
    'the remembered-block preload chain delegates app -> engine-sync -> virtual-block');
  // Structural visual token (§4.1(6)): workspace-booting must actually hide the
  // workspace until the remembered block is painted (E307); class lifecycle and
  // ordering are asserted by bootWorkspaceOrderBehavior above.
  assert.ok(/body\.workspace-booting\s+\.workspace\s*\{[^}]*opacity:\s*0\s*;[^}]*pointer-events:\s*none/.test(styles),
    'workspace-booting hides the workspace during the remembered-block boot preload');
  // Behavior: the focus-recovery cases above drive real selectSegment /
  // restoreRememberedRow and assert unlocked restore and auto-advance recover
  // focus while ordinary selection and locked restore never do. Only the
  // contenteditable-root targeting of the real focus helper stays static.
  assert.ok(app.includes('function focusTargetLine') && app.includes('target.closest(".b-target-editor")')
    && targetCaret.includes('el.closest && el.closest(".b-target-editor")'),
    'programmatic restore focus targets the contenteditable root');
  // Behavior: the dirty-row case above drives real selectSegment and asserts
  // draft-only saving with zero Engine IPC/sidecar calls.
  console.log('SEGMENT_MEMORY_TEST: PASS');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
