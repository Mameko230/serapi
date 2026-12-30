// Filter run: pure evaluation and adjacent segment selection.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Promise };
context.window = context;
context.window.SerapiFullFilter = {
  computeHits: (opts) => ({ rows: [], hits: [2], total: opts.total, category: opts.category }),
  categoryStatuses: () => ['trInProgress'],
  normalizeConditions: (raw) => Array.isArray(raw) ? raw : [],
};
context.window.SerapiFilter = { matches: () => true };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'filter-run.js'), 'utf8'), context);

const segments = [{ no: 1, locked: false }, { no: 2, locked: false }, { no: 3, locked: true }, { no: 4, locked: false }];
const state = { current: 0, statusFilter: 'all', filterText: '', filterConditions: [] };
const ctx = {
  filterStatusIndex: null, filterTextCorpus: null, filterBusy: false, filterSavedScrollTop: null,
  filterHits: [], filterMeta: null, filterIsActive: false,
  filterNativeStatusActive: false, filterNativeStatusHits: null, filterNativeFilterAvailable: null,
  filterNativeLastError: '', filterNativeFallbackNotified: false, filterNativeClearRetryAt: 0,
  filterDebounceTimer: 0, filterRecomputeTimer: 0, documentRowTotal: 4, virtualRowsEnabled: false,
  virtualTotal: 0, currentDocumentUrl: '', workspaceSource: 'engine-listRows', segments, state,
};
const noop = () => {};
const api = context.window.SerapiFilterRun.create({
  document: { querySelector: () => null, createRange: () => ({}) }, window: context.window, ctx,
  filterRunState: { seq: 0 }, statusAuthority: { canProject: () => true },
  renderFilterSummary: noop, renderFilterChips: noop, renderFilterConditionEditor: noop,
  renderFilterButtons: noop, renderSegmentList: noop, renderEditor: noop, selectSegment: noop,
  revealSegmentInList: noop, toast: noop, i18nText: (key, params, fallback) => fallback,
  clearNativeStatusFilter: async () => true, canUseNativeStatusFilter: async () => false,
  loadStatusFilterHits: async () => ({ mode: 'fallback-scan', statuses: [] }),
  enableVirtualRows: noop, scheduleDocumentFilterRun: noop,
  FILTER_STATUS_TTL_MS: 5000, FILTER_CORPUS_TTL_MS: 120000, FILTER_STATUS_CHUNK: 800,
  FILTER_SCAN_CHUNK: 300, VIRTUAL_BLOCK_SIZE: 100,
});
const result = api.evaluateDocumentFilter({ total: 4, category: 'all', query: '', conditions: [] });
assert.strictEqual(result.total, 4);
assert.strictEqual(JSON.stringify(result.hits), '[2]');
assert.strictEqual(api.nextVisibleSegmentFrom(0).no, 2);

// ---------------------------------------------------------------------------
// Behavior: real full-filter.js + filter-run.js. Deferred preflight/native
// promises prove a superseded run cannot revive or write filter state, and a
// real text-filter apply proves live rows are copies, not corpus aliases.
const FULL_FILTER_SRC = fs.readFileSync(
  path.join(__dirname, '..', 'electron', 'workspace', 'full-filter.js'), 'utf8');
const FILTER_RUN_SRC = fs.readFileSync(
  path.join(__dirname, '..', 'electron', 'workspace', 'filter-run.js'), 'utf8');
const FILTER_DOC_URL = 'https://example.test/doc/filter';

function deferred() {
  let resolve = null;
  let reject = null;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function makeRealHarness(options) {
  const opts = options || {};
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Map, Set,
    setTimeout, clearTimeout, URL,
  };
  context.window = context;
  // app.js globals that filter-run.js reads without going through deps.
  context.virtualDocumentUrl = '';
  context.filterNativeStatusBusy = false;
  context.serapiHost = {
    invokeEngineApi: async () => ({ ok: true, value: { ok: true, rows: [] } }),
    sidecar: { call: async () => ({ ok: true, result: {} }) },
  };
  context.SerapiFilter = {
    matches: (row, conditions, query) => String((row && row.tgt) || '').includes(String(query || '')),
  };
  vm.createContext(context);
  vm.runInContext(FULL_FILTER_SRC, context);
  vm.runInContext(FILTER_RUN_SRC, context);
  const calls = {
    renderList: 0, renderSummary: 0, select: [], toast: [], loadNative: 0, clearNative: 0,
    reveal: [], renderEditor: 0,
  };
  const statusIndex = {
    gen: 0, doc: '', at: 0, total: 0, byNo: new Map(), inFlight: null, inFlightKey: '',
  };
  const textCorpus = {
    gen: 0, doc: '', at: 0, total: 0, patchedAt: 0, rows: [], byNo: new Map(), inFlight: null, inFlightKey: '',
  };
  const state = opts.state || { current: 0, statusFilter: 'all', filterText: '', filterConditions: [] };
  const ctx = Object.assign({
    filterStatusIndex: statusIndex, filterTextCorpus: textCorpus,
    filterBusy: false, filterSavedScrollTop: null, filterHits: [], filterMeta: null,
    filterIsActive: false, filterNativeStatusActive: false, filterNativeStatusHits: null,
    filterNativeFilterAvailable: null, filterNativeLastError: '',
    filterNativeFallbackNotified: false, filterNativeClearRetryAt: 0,
    filterDebounceTimer: 0, filterRecomputeTimer: 0, documentRowTotal: 4,
    virtualRowsEnabled: false, virtualTotal: 0, currentDocumentUrl: FILTER_DOC_URL,
    workspaceSource: 'engine-listRows',
    segments: opts.segments || [1, 2, 3, 4].map((no) => ({
      no, key: 'k' + no, locked: false, _virtual: false,
    })),
    state,
  }, opts.ctx || {});
  const runState = { seq: 0 };
  const noopFn = () => {};
  const filterRunApi = context.window.SerapiFilterRun.create({
    document: { querySelector: () => null, createRange: () => ({}) },
    window: context,
    ctx,
    filterRunState: runState,
    statusAuthority: { canProject: () => true },
    getUiConfig: typeof opts.getUiConfig === 'function'
      ? opts.getUiConfig : () => opts.uiConfig || {},
    getAuthoritativeDocumentTotal: opts.getAuthoritativeDocumentTotal,
    ensureDocumentTotal: opts.ensureDocumentTotal,
    renderFilterSummary: () => { calls.renderSummary += 1; },
    renderFilterChips: noopFn,
    renderFilterConditionEditor: noopFn,
    renderFilterButtons: noopFn,
    renderSegmentList: () => { calls.renderList += 1; },
    renderEditor: () => { calls.renderEditor += 1; },
    selectSegment: (no, source) => { calls.select.push([no, source]); },
    revealSegmentInList: (no, block) => { calls.reveal.push([no, block]); },
    toast: (message) => calls.toast.push(String(message)),
    i18nText: (key, params, fallback) => fallback,
    clearNativeStatusFilter: async () => { calls.clearNative += 1; return true; },
    canUseNativeStatusFilter: opts.canUseNativeStatusFilter || (async () => false),
    loadStatusFilterHits: opts.loadStatusFilterHits || (async () => ({ mode: 'native', nos: [] })),
    enableVirtualRows: opts.enableVirtualRows || noopFn,
    scheduleDocumentFilterRun: opts.scheduleDocumentFilterRun || noopFn,
    FILTER_STATUS_TTL_MS: 5000,
    FILTER_CORPUS_TTL_MS: 120000,
    FILTER_STATUS_CHUNK: 800,
    FILTER_SCAN_CHUNK: 300,
    VIRTUAL_BLOCK_SIZE: 100,
  });
  return {
    api: filterRunApi, context, ctx, state, runState, calls, statusIndex, textCorpus,
  };
}

async function supersededPreflightRunCannotReviveState() {
  const gate = deferred();
  let canUseCalls = 0;
  const h = makeRealHarness({
    state: { current: 0, statusFilter: 'edited', filterText: '', filterConditions: [] },
    canUseNativeStatusFilter: () => { canUseCalls += 1; return gate.promise; },
    loadStatusFilterHits: async () => {
      h.calls.loadNative += 1;
      return { mode: 'native', nos: [2, 4] };
    },
  });
  const running = h.api.runDocumentFilter('test');
  for (let i = 0; i < 10 && canUseCalls === 0; i += 1) await Promise.resolve();
  assert.strictEqual(canUseCalls, 1, 'the run paused at the native-status preflight');

  // A newer input/clear/document reset cancels the same runState ticket while
  // the preflight await is pending.
  h.api.clearAppliedFilter({ silent: true });
  const rendersAfterClear = h.calls.renderList;
  const summariesAfterClear = h.calls.renderSummary;
  const selectsAfterClear = h.calls.select.length;
  gate.resolve(true);
  const outcome = await running;

  assert.strictEqual(outcome, false,
    'a run superseded during preflight returns without starting the full filter');
  assert.strictEqual(h.calls.loadNative, 0,
    'the superseded preflight never requests native status hits');
  assert.strictEqual(h.ctx.filterIsActive, false,
    'the superseded preflight cannot revive the filter');
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [],
    'the superseded preflight writes no hits into state');
  assert.strictEqual(h.ctx.filterMeta, null, 'the superseded preflight writes no filter metadata');
  assert.strictEqual(h.calls.renderList, rendersAfterClear,
    'the superseded preflight triggers no list repaint after the clear');
  assert.strictEqual(h.calls.renderSummary, summariesAfterClear,
    'the superseded preflight triggers no summary repaint after the clear');
  assert.strictEqual(h.calls.select.length, selectsAfterClear,
    'the superseded preflight performs no row selection');
  assert.strictEqual(h.ctx.filterBusy, false, 'the superseded preflight leaves no busy state behind');
  assert.ok(h.calls.toast.length === 0, 'the superseded preflight shows no failure toast');
}

async function supersededLoadedRunCannotApplyOrWriteState() {
  const hitsGate = deferred();
  let loadCalls = 0;
  const h = makeRealHarness({
    state: { current: 0, statusFilter: 'confirmed', filterText: '', filterConditions: [] },
    canUseNativeStatusFilter: async () => true,
    loadStatusFilterHits: () => { loadCalls += 1; return hitsGate.promise; },
  });
  const running = h.api.runDocumentFilter('test');
  for (let i = 0; i < 20 && loadCalls === 0; i += 1) await Promise.resolve();
  assert.strictEqual(loadCalls, 1, 'the native status request started');

  h.api.clearAppliedFilter({ silent: true });
  const rendersAfterClear = h.calls.renderList;
  const summariesAfterClear = h.calls.renderSummary;
  const selectsAfterClear = h.calls.select.length;
  hitsGate.resolve({ mode: 'native', nos: [2, 4] });
  const outcome = await running;

  assert.notStrictEqual(outcome && outcome.applied, true,
    'a native status result that arrives after cancellation is not applied');
  assert.strictEqual(h.ctx.filterIsActive, false,
    'the late native hits cannot revive an already-cleared filter');
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [],
    'the late native hits are discarded instead of written to state');
  assert.strictEqual(h.ctx.filterMeta, null, 'the late native hits write no filter metadata');
  assert.strictEqual(h.ctx.filterNativeStatusHits, null,
    'the late native hits do not populate the cached native hit set');
  assert.strictEqual(h.calls.renderList, rendersAfterClear,
    'the late native result triggers no list repaint after the clear');
  assert.strictEqual(h.calls.renderSummary, summariesAfterClear,
    'the late native result triggers no summary repaint after the clear');
  assert.strictEqual(h.calls.select.length, selectsAfterClear,
    'the late native result performs no row selection');
  assert.strictEqual(h.ctx.filterBusy, false, 'the late native result leaves no busy state behind');
}

async function liveFilteredRowsAreCopiesNotCorpusAliases() {
  const corpusRow1 = { no: 1, key: 'k1', src: 'one', tgt: 'not matching', status: 'edited' };
  const corpusRow2 = { no: 2, key: 'k2', src: 'two', tgt: 'needle in text', status: 'edited' };
  const seg1 = { no: 1, key: null, _virtual: true, _loading: true };
  const seg2 = { no: 2, key: null, _virtual: true, _loading: true };
  const state = { current: 0, statusFilter: 'all', filterText: 'needle', filterConditions: [] };
  const h = makeRealHarness({ state, segments: [seg1, seg2], ctx: { documentRowTotal: 2 } });
  // A fresh cached text corpus: matching row 2 is already loaded in the cache
  // while both live rows are still virtual placeholders.
  Object.assign(h.textCorpus, {
    doc: FILTER_DOC_URL, at: Date.now(), total: 2, rows: [corpusRow1, corpusRow2],
    byNo: new Map([[1, corpusRow1], [2, corpusRow2]]),
  });

  await h.api.runDocumentFilter('test');
  assert.strictEqual(h.ctx.filterIsActive, true, 'a current text filter run applies');
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [2],
    'the text filter finds the matching row from the corpus');
  assert.ok(h.calls.renderList >= 1, 'applying the filter repaints the list');

  const live = h.ctx.segments[1];
  assert.strictEqual(live.tgt, 'needle in text', 'the hit row is materialized from the corpus');
  assert.notStrictEqual(live, corpusRow2,
    'the live row is a copy, not an alias of the cached corpus row');
  assert.notStrictEqual(live, h.textCorpus.byNo.get(2));
  live.tgt = 'local user edit';
  assert.strictEqual(corpusRow2.tgt, 'needle in text',
    'editing the live row does not rewrite the saved corpus cache');
  assert.strictEqual(h.textCorpus.byNo.get(2).tgt, 'needle in text');
  assert.strictEqual(h.ctx.segments[0], seg1,
    'virtual rows outside the hit set keep their existing live object');
}

async function waitFor(desc, check, timeoutMs) {
  const deadline = Date.now() + (timeoutMs || 1500);
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.fail('timeout: ' + desc);
}

async function statusChangesKeepFilteredRowsUntilDisabled() {
  let config = {};
  let nativeResult = { mode: 'native', nos: [2, 4] };
  const h = makeRealHarness({
    state: { current: 0, statusFilter: 'rejected', filterText: '', filterConditions: [] },
    canUseNativeStatusFilter: async () => true,
    loadStatusFilterHits: async () => nativeResult,
    getUiConfig: () => config,
  });
  await h.api.runDocumentFilter('test');
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [2, 4],
    'initial rejected filter hits are applied');
  assert.deepStrictEqual(Array.from(h.ctx.filterNativeStatusHits), [2, 4]);

  // Default on: confirming row 2 changes its status away from rejected, but it
  // must remain visible in the filter result with its updated status/projection.
  h.ctx.segments[1].status = 'confirmed';
  h.api.noteFilterStatusChange(2, 'confirmed', true);
  await new Promise((resolve) => setTimeout(resolve, 220));
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [2, 4],
    'status change must not remove the edited row while retention is enabled');
  assert.deepStrictEqual(Array.from(h.ctx.filterNativeStatusHits), [2, 4],
    'native status snapshot stays frozen while retention is enabled');
  assert.strictEqual(h.calls.renderList, 1,
    'status notification alone does not churn the filtered list');

  // A row newly matching the status predicate must not join the frozen result.
  h.ctx.segments[0].status = 'rejected';
  h.api.noteFilterStatusChange(1, 'rejected', true);
  await new Promise((resolve) => setTimeout(resolve, 220));
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [2, 4],
    'the frozen filter result also does not gain newly matching rows on status change');

  // Turning the setting off immediately re-applies the active filter against
  // the current status source: row 2 leaves, row 4 remains.
  config = { filter_keep_on_status_change: false };
  nativeResult = { mode: 'native', nos: [4] };
  assert.strictEqual(h.api.reapplyFilterAfterRetentionDisabled(), true,
    'disabling retention re-evaluates an active filter');
  await waitFor('disabled retention removes status-mismatched row', () =>
    h.ctx.filterHits.join(',') === '4');
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [4]);
}

async function statusChangesPruneWhenRetentionDisabled() {
  const h = makeRealHarness({
    state: { current: 0, statusFilter: 'rejected', filterText: '', filterConditions: [] },
    canUseNativeStatusFilter: async () => true,
    loadStatusFilterHits: async () => ({ mode: 'native', nos: [2, 4] }),
    uiConfig: { filter_keep_on_status_change: false },
  });
  await h.api.runDocumentFilter('test');
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [2, 4]);

  h.ctx.segments[1].status = 'confirmed';
  h.api.noteFilterStatusChange(2, 'confirmed', true);
  assert.deepStrictEqual(Array.from(h.ctx.filterNativeStatusHits), [4],
    'retention off restores the original authoritative snapshot pruning');
  await waitFor('disabled retention drops the edited row', () =>
    h.ctx.filterHits.join(',') === '4');

  h.ctx.segments[0].status = 'rejected';
  h.api.noteFilterStatusChange(1, 'rejected', true);
  assert.deepStrictEqual(Array.from(h.ctx.filterNativeStatusHits), [1, 4]);
  await waitFor('disabled retention adds the newly matching row', () =>
    h.ctx.filterHits.join(',') === '1,4');
}

async function filterLifecycleExpandsProvisionalVirtualScaffold() {
  const enables = [];
  const h = makeRealHarness({
    state: { current: 0, statusFilter: 'rejected', filterText: '', filterConditions: [] },
    canUseNativeStatusFilter: async () => true,
    loadStatusFilterHits: async () => ({ mode: 'native', nos: [2, 3] }),
    enableVirtualRows: (total, loaded) => { enables.push([Number(total), loaded.length]); return true; },
    ctx: {
      documentRowTotal: 6,
      virtualRowsEnabled: true,
      virtualTotal: 4,
    },
  });
  // Already-virtual provisional scaffold (4 rows) must still grow to the
  // authoritative total 6 when the filter result is applied.
  await h.api.runDocumentFilter('test');
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [2, 3]);
  assert.deepStrictEqual(enables, [[6, 4]],
    'filter apply expands an already-virtual provisional scaffold to the authoritative total');
  // Clearing to 全部 must also ensure the scaffold covers total 6 before the
  // list switches back from filter hits to all segments.
  h.api.clearAppliedFilter();
  assert.deepStrictEqual(enables, [[6, 4], [6, 4]],
    'filter clear expands the scaffold to the authoritative meta total before rendering 全部');
  assert.strictEqual(h.ctx.filterIsActive, false);
}

function clearKeepsSelectedFilteredRow() {
  // User selected row 1 before filtering, then selected filtered row 4.
  // Clearing the filter must keep row 4 (not jump back to the pre-filter row).
  const h = makeRealHarness({
    state: { current: 3, statusFilter: 'all', filterText: '', filterConditions: [] },
  });
  h.ctx.filterIsActive = true;
  h.ctx.filterHits = [2, 4];
  h.ctx.filterMeta = { total: 4, category: 'rejected', query: '', conditions: [], statusSource: 'native' };
  h.ctx.filterSavedScrollTop = 0;
  h.ctx.filterOriginNo = 1; // pre-filter row recorded by the old implementation
  h.api.clearAppliedFilter({ silent: true });
  assert.strictEqual(h.ctx.filterIsActive, false, 'clear deactivates the filter');
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [], 'clear drops filter hits');
  assert.strictEqual(h.state.current, 3, 'clear keeps the selected filtered row');
  assert.strictEqual(h.calls.select.length, 0,
    'clear does not reselect the pre-filter row');
  assert.deepStrictEqual(h.calls.reveal, [[4, 'center']],
    'clear reveals the currently selected row after restoring the full list');
  assert.strictEqual(h.calls.renderEditor, 1,
    'clear re-renders the current editor exactly once');
}

async function fullTextCorpusLoadsInPages() {
  const total = 650;
  const scanCalls = [];
  const h = makeRealHarness({ ctx: { documentRowTotal: 100 } });
  h.context.serapiHost.invokeEngineApi = async (name, argv) => {
    if (name !== 'scanRows') return { ok: true, value: { ok: true } };
    scanCalls.push(argv.slice());
    const count = Number(argv[0]) || 300;
    const start = Number(argv[1]) || 0;
    const end = Math.min(total, start + count);
    const rows = [];
    for (let no = start + 1; no <= end; no += 1) {
      rows.push({
        rowNo: no, rowId: String(no - 1), src: 's' + no, tgt: 't' + no,
        status: 'edited', tmRate: 0, srcRuns: [], tgtRuns: [], srcTags: [], tgtTags: [],
      });
    }
    return { ok: true, value: { ok: true, rows, total, next: end, done: end >= total } };
  };
  h.context.serapiHost.sidecar.call = async (name, params) => {
    assert.strictEqual(name, 'workspace.normalize');
    return { ok: true, result: { ok: true, segments: params.rows.map((row) => ({
      no: row.rowNo, key: row.rowId, src: row.src, tgt: row.tgt,
      srcLines: [row.src], tgtLines: [row.tgt], status: row.status,
    })) } };
  };
  const corpus = await h.api.loadFullTextCorpus(total);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(scanCalls)),
    [[300, 0, total], [300, 300, total], [300, 600, total]],
    'cold full-text corpus is fetched in bounded pages instead of one whole-document call');
  assert.strictEqual(corpus.total, total);
  assert.strictEqual(corpus.byNo.size, total, 'paged corpus keeps every row');
  assert.strictEqual(corpus.rows.length, total);
  assert.strictEqual(corpus.rows[0].no, 1);
  assert.strictEqual(corpus.rows[total - 1].no, total,
    'paged corpus is sorted by real row number');
  assert.strictEqual(h.calls.renderList, 0, 'loading the corpus does not repaint the list by itself');
}

async function filterWaitsForAuthoritativeTotal() {
  const gate = deferred();
  let ensureCalls = 0;
  let loadNativeCalls = 0;
  const h = makeRealHarness({
    state: { current: 0, statusFilter: 'confirmed', filterText: '', filterConditions: [] },
    ctx: { documentRowTotal: 100 },
    canUseNativeStatusFilter: async () => true,
    getAuthoritativeDocumentTotal: () => 0,
    ensureDocumentTotal: () => { ensureCalls += 1; return gate.promise; },
    loadStatusFilterHits: async () => {
      loadNativeCalls += 1;
      return { mode: 'native', nos: [2, 3] };
    },
  });
  const running = h.api.runDocumentFilter('cold-open');
  for (let i = 0; i < 20 && ensureCalls === 0; i += 1) await Promise.resolve();
  assert.strictEqual(ensureCalls, 1, 'filter asks for the authoritative total first');
  assert.strictEqual(loadNativeCalls, 0,
    'filter does not start with a transient 100-row document total');
  gate.resolve(650);
  await running;
  assert.strictEqual(h.ctx.documentRowTotal, 650,
    'authoritative total replaces the transient document total');
  assert.strictEqual(h.ctx.filterMeta.total, 650,
    'filter metadata uses the authoritative document total');
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [2, 3]);
}

async function filterFailsClosedWithoutAuthoritativeTotal() {
  let loadNativeCalls = 0;
  const h = makeRealHarness({
    state: { current: 0, statusFilter: 'confirmed', filterText: '', filterConditions: [] },
    ctx: { documentRowTotal: 100 },
    canUseNativeStatusFilter: async () => true,
    getAuthoritativeDocumentTotal: () => 0,
    ensureDocumentTotal: async () => 0,
    loadStatusFilterHits: async () => {
      loadNativeCalls += 1;
      return { mode: 'native', nos: [2] };
    },
  });
  await h.api.runDocumentFilter('cold-open');
  assert.strictEqual(loadNativeCalls, 0,
    'an unconfirmed total must not silently filter only the first 100 rows');
  assert.strictEqual(h.ctx.filterIsActive, false, 'filter stays inactive on total failure');
  assert.ok(h.calls.toast.some((message) => message.includes('文档总段数尚未确认')),
    'the user is told the document total is not ready yet');
}

async function fullTextCorpusUsesBoundedConcurrency() {
  const total = 1500;
  const scanCalls = [];
  let active = 0;
  let maxActive = 0;
  const h = makeRealHarness({ ctx: { documentRowTotal: total } });
  h.context.serapiHost.invokeEngineApi = async (name, argv) => {
    if (name !== 'scanRows') return { ok: true, value: { ok: true } };
    scanCalls.push(argv.slice());
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, 15));
    active -= 1;
    const count = Number(argv[0]) || 300;
    const start = Number(argv[1]) || 0;
    const end = Math.min(total, start + count);
    const rows = [];
    for (let no = start + 1; no <= end; no += 1) {
      rows.push({
        rowNo: no, rowId: String(no - 1), src: 's' + no, tgt: 't' + no,
        status: 'edited', tmRate: 0, srcRuns: [], tgtRuns: [], srcTags: [], tgtTags: [],
      });
    }
    return { ok: true, value: { ok: true, rows, total, next: end, done: end >= total } };
  };
  h.context.serapiHost.sidecar.call = async (name, params) => {
    assert.strictEqual(name, 'workspace.normalize');
    return { ok: true, result: { ok: true, segments: params.rows.map((row) => ({
      no: row.rowNo, key: row.rowId, src: row.src, tgt: row.tgt,
      srcLines: [row.src], tgtLines: [row.tgt], status: row.status,
    })) } };
  };
  const corpus = await h.api.loadFullTextCorpus(total);
  assert.strictEqual(maxActive, 3, 'corpus scan overlaps at most the configured page concurrency');
  assert.strictEqual(scanCalls.length, 5, 'all 1500 rows are fetched in five 300-row pages');
  assert.strictEqual(corpus.byNo.size, total, 'concurrent pages still cover every row');
  assert.strictEqual(corpus.rows[0].no, 1);
  assert.strictEqual(corpus.rows[total - 1].no, total, 'concurrent results are sorted by row number');
  const callsBeforeCached = scanCalls.length;
  const cached = await h.api.loadFullTextCorpus(total);
  assert.strictEqual(cached.byNo.size, total);
  assert.strictEqual(scanCalls.length, callsBeforeCached, 'cached corpus avoids another concurrent scan');
}

async function fullTextCorpusFailureClearsInFlight() {
  const total = 1200;
  const h = makeRealHarness({ ctx: { documentRowTotal: total } });
  h.context.serapiHost.invokeEngineApi = async (name, argv) => {
    if (name !== 'scanRows') return { ok: true, value: { ok: true } };
    const start = Number(argv[1]) || 0;
    if (start === 300) return { ok: false, error: 'synthetic-page-failure' };
    const count = Number(argv[0]) || 300;
    const end = Math.min(total, start + count);
    const rows = [];
    for (let no = start + 1; no <= end; no += 1) {
      rows.push({ rowNo: no, rowId: String(no - 1), src: 's', tgt: 't', status: 'edited',
        srcRuns: [], tgtRuns: [], srcTags: [], tgtTags: [] });
    }
    return { ok: true, value: { ok: true, rows, total, next: end, done: end >= total } };
  };
  h.context.serapiHost.sidecar.call = async (name, params) => ({
    ok: true, result: { ok: true, segments: params.rows.map((row) => ({
      no: row.rowNo, key: row.rowId, src: row.src, tgt: row.tgt,
      srcLines: [row.src], tgtLines: [row.tgt], status: row.status,
    })) },
  });
  await assert.rejects(() => h.api.loadFullTextCorpus(total), /synthetic-page-failure/);
  assert.strictEqual(h.textCorpus.inFlight, null, 'a failed parallel page releases the in-flight slot');
  assert.strictEqual(h.textCorpus.byNo.size, 0, 'a failed scan does not publish a partial corpus cache');
}

async function draftsFilterUsesLocalDraftStateAndExcludesPendingVerification() {
  const scheduled = [];
  const segments = [
    { no: 1, key: 'k1', locked: false, _virtual: false, _dirty: true, _userEdited: true },
    { no: 2, key: 'k2', locked: false, _virtual: false, _dirty: true, _userEdited: true, _confirmSettling: true },
    { no: 3, key: 'k3', locked: false, _virtual: false },
    { no: 4, key: 'k4', locked: false, _virtual: false },
  ];
  const h = makeRealHarness({
    state: { current: 0, statusFilter: 'drafts', filterText: '', filterConditions: [] },
    segments,
    scheduleDocumentFilterRun: (delay, reason) => scheduled.push([delay, reason]),
  });
  h.context.SerapiPersistenceCore = { draftRowNumbers: () => [3, 4] };
  await h.api.runDocumentFilter('test');
  assert.strictEqual(h.ctx.filterIsActive, true);
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [
    // row 2 is pending verification and must not enter the drafts work queue.
    1, 3, 4,
  ]);
  assert.strictEqual(segments[2]._localDraftPending, true,
    'a persisted draft row not loaded yet carries the pending-restore marker');
  assert.strictEqual(segments[3]._localDraftPending, true);
  assert.ok(!segments[1]._localDraftPending, 'pending verification row stays excluded');
  // A status change in drafts mode requests a live re-evaluation instead of
  // being frozen by the generic status-retention setting.
  h.api.noteFilterStatusChange(1, 'confirmed', true);
  assert.deepStrictEqual(scheduled[scheduled.length - 1], [30, 'draft-change']);
  segments[0]._dirty = false;
  segments[0]._userEdited = false;
  await h.api.runDocumentFilter('draft-change');
  assert.deepStrictEqual(Array.from(h.ctx.filterHits), [3, 4],
    'resolved draft leaves the drafts work queue');
}

(async () => {
  await supersededPreflightRunCannotReviveState();
  await supersededLoadedRunCannotApplyOrWriteState();
  await liveFilteredRowsAreCopiesNotCorpusAliases();
  await statusChangesKeepFilteredRowsUntilDisabled();
  await statusChangesPruneWhenRetentionDisabled();
  await filterLifecycleExpandsProvisionalVirtualScaffold();
  clearKeepsSelectedFilteredRow();
  await fullTextCorpusLoadsInPages();
  await filterWaitsForAuthoritativeTotal();
  await filterFailsClosedWithoutAuthoritativeTotal();
  await fullTextCorpusUsesBoundedConcurrency();
  await fullTextCorpusFailureClearsInFlight();
  await draftsFilterUsesLocalDraftStateAndExcludesPendingVerification();
  console.log('FILTER_RUN_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exit(1);
});
