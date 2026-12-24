// E303 residual guards: remote-content generation checks and same-document
// reselect must still force one fresh workspace refresh.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DOC_URL = 'https://example.test/projects/p/docs/d';

function makeSegment(no, overrides) {
  return Object.assign({
    no, key: 'k' + no, src: 'old-src', tgt: 'old-tgt',
    srcLines: ['old-src'], tgtLines: ['old-tgt'], status: 'edited',
  }, overrides || {});
}

function deferred() {
  let resolve = null;
  let reject = null;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function makeHarness(options) {
  const opts = options || {};
  const context = {
    window: {}, console, Date, JSON, URL, Array, String, Object, Number, Math,
    Promise, setTimeout, clearTimeout, Set, Map,
    document: { querySelector: () => null },
  };
  context.window = context;
  vm.createContext(context);
  for (const file of ['local-edit-state.js', 'status-authority.js', 'status-sync.js', 'engine-sync.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', file), 'utf8'), context);
  }
  let segments = opts.segments || [makeSegment(1, { tgt: opts.initialTarget || 'old-tgt', tgtLines: [opts.initialTarget || 'old-tgt'] })];
  let docUrl = DOC_URL;
  let total = segments.length;
  let inFlight = false;
  let remoteTimer = 0;
  let lastRowsSignature = '';
  let virtualRowsEnabled = !!opts.virtualRowsEnabled;
  let virtualTotal = virtualRowsEnabled ? segments.length : 0;
  let listRowsCalls = 0;
  let sidecarCalls = 0;
  const state = { current: 0, currentLine: 0 };
  const counters = {
    listRows: () => listRowsCalls,
    sidecar: () => sidecarCalls,
  };
  const activity = { detailSync: 0, renderEditor: 0 };
  const toasts = [];
  const verifyScheduled = [];
  const setSegments = (next) => { segments = next; };
  const noop = () => {};
  const normalizeSegments = opts.normalizeSegments || ((args) => {
    const first = args && args.rows && args.rows[0] || {};
    return [makeSegment(Number(first.rowNo) || 1, {
      key: first.key || 'k1', tgt: first.tgt || 'refreshed-tgt',
      src: first.src || 'old-src', srcLines: [first.src || 'old-src'],
      tgtLines: [first.tgt || 'refreshed-tgt'], status: first.status || 'edited',
    })];
  });
  const base = {
    document: { body: { classList: { contains: () => false } }, querySelector: () => null },
    window: context, state, PERF_ON: false, perfAdd: noop,
    $: () => ({ textContent: '' }), textProjection: opts.textProjection || null,
    editorInput: { isComposing: () => false },
    statusAuthority: opts.statusAuthority || { clearAll: noop, canProject: () => true },
    rowSwitch: { invalidate: noop },
    similarSeen: new Set(), statusDowngradeAllowed: new Set(), statusVerifyTimers: new Map(),
    hitsCache: new Map(), hitsManager: { invalidate: noop },
    writeDivergedNotified: new Set(), remoteConflictNotified: new Set(),
    remoteContentRows: new Map(),
    REMOTE_CONTENT_FIELDS: ['tgt', 'tgtLines', 'tgtRuns', 'src', 'srcLines', 'srcRuns', 'status'],
    virtualLoadedBlocks: new Set(), virtualLoadingBlocks: new Set(), virtualBlockPromises: new Map(),
    virtualBlockLoadedAt: new Map(), virtualBlockStale: new Set(),
    VIRTUAL_BLOCK_SIZE: 100, VIRTUAL_BLOCK_TTL_MS: 60000,
    isConfirmedStatusValue: (value) => /confirmed/i.test(String(value || '')),
    scheduleRemoteHitsInvalidation: noop,
    markVirtualBlockStaleForRowNo: noop,
    segRowHeight: () => 64,
    renderSegmentList: noop, mergeVirtualRows: noop, makeVirtualPlaceholder: noop,
    patchSegmentListRow: noop, renderEditor: () => { activity.renderEditor += 1; },
    scheduleStatusVerification: (seg) => { verifyScheduled.push(seg); },
    restoreRememberedRow: async () => false,
    loadSegmentDetail: noop, saveDraftNow: noop, saveDraft: noop,
    applySnapshot: (snapshot) => { segments = snapshot.segments; return true; },
    updateDataSource: noop, scheduleAmbientWork: noop, refreshVisibleStatuses: async () => {},
    rememberWorkspaceRows: noop, ensureVirtualScaffold: noop, enableVirtualRows: noop,
    rowsSignature: () => 'sig', resetDocumentFilterForDocumentChange: noop,
    scheduleSimilarRefresh: noop, clearNativeStatusFilter: async () => {},
    i18nText: (key, params, fallback) => fallback || key, toast: (message) => toasts.push(String(message)),
    normalizeStatus: (value) => String(value || ''), noteFilterStatusChange: noop,
    statusRank: (value) => ({ untranslated: 0, draft: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 }[String(value || '')] ?? 0),
    scheduleSegmentListRender: noop, scheduleDetailSync: () => { activity.detailSync += 1; }, scheduleLiveQaLint: noop,
    targetStateText: () => '', refreshHitsAfterAction: noop, refreshNativeProgress: noop,
    statusLabel: () => '', getCurrentDocumentUrl: () => docUrl,
    setCurrentDocumentUrl: (value) => { docUrl = String(value || ''); },
    getDocumentRowTotal: () => total, setDocumentRowTotal: (value) => { total = Number(value) || 0; },
    getEngineRefreshInFlight: () => inFlight,
    setEngineRefreshInFlight: (value) => { inFlight = !!value; },
    getEngineRefreshQuietUntil: () => 0, setEngineRefreshQuietUntil: noop,
    getEngineRefreshTimer: () => 0, setEngineRefreshTimer: noop,
    getEngineRefreshTries: () => 0, setEngineRefreshTries: noop,
    getFilterIsActive: () => false, getFilterNativeStatusActive: () => false,
    getFilterNativeStatusBusy: () => false, getFilterNativeClearRetryAt: () => 0,
    setFilterNativeClearRetryAt: noop, getWorkspaceSource: () => 'engine-listRows',
    getWorkspaceEpoch: () => 0, getSegments: () => segments,
    getRemoteContentTimer: () => remoteTimer, setRemoteContentTimer: (value) => { remoteTimer = value; },
    getLastRowsSignature: () => lastRowsSignature, setLastRowsSignature: (value) => { lastRowsSignature = value; },
    getVirtualRowsEnabled: () => virtualRowsEnabled, setVirtualRowsEnabled: (value) => { virtualRowsEnabled = !!value; },
    getVirtualTotal: () => virtualTotal, setVirtualTotal: (value) => { virtualTotal = Number(value) || 0; },
    setVirtualDocumentUrl: noop, getVirtualPriorityUntil: () => 0,
    getVirtualScrollTimer: () => 0, setVirtualScrollTimer: noop,
    getPreviewRows: () => [], setPreviewRows: noop, getPreviewContextDoc: () => '',
    setPreviewContextDoc: noop, setSimilarCandidates: noop, setSimilarDetailOpen: noop,
    setSimilarFullCorpus: noop, getSimilarCandidates: () => [], getSimilarDetailOpen: () => false,
    getSimilarFullCorpus: () => null, getJumpBusy: () => false, getJumpLockTarget: () => 0,
    setJumpLockTarget: noop, getJumpLockUntil: () => 0, setJumpLockUntil: noop,
    getHits: () => [], setHits: noop, getHitsError: () => '', setHitsError: noop,
    getHitsLoading: () => false, setHitsLoading: noop, getHitsLoadingKey: () => '',
    setHitsLoadingKey: noop, hasPendingRememberedRowRestore: () => false,
    getFreshStatusAvailable: () => (opts.freshStatusAvailable === undefined ? true : opts.freshStatusAvailable),
  };
  const deps = new Proxy(base, {
    get(target, property) {
      if (Object.prototype.hasOwnProperty.call(target, property)) return target[property];
      return () => undefined;
    },
  });
  context.SerapiSegmentDetail = {
    mergeSourceSnapshot: (target, remote) => Object.assign({}, target, remote),
  };
  const defaultListRows = [{ rowNo: 1, key: 'k1', src: 'old-src', tgt: 'old-tgt' }];
  const invokeEngineApi = async (name, args) => {
    if (name === 'listRows') {
      listRowsCalls += 1;
      const rows = typeof opts.listRows === 'function' ? opts.listRows() : (opts.listRows || defaultListRows);
      return { ok: true, value: { ok: true, rows, total: opts.listRowsTotal === undefined ? rows.length : opts.listRowsTotal } };
    }
    if (name === 'rowStatuses') {
      const rows = typeof opts.rowStatuses === 'function' ? opts.rowStatuses(args) : (opts.rowStatuses || []);
      return { ok: true, value: { ok: true, rows } };
    }
    if (name === 'refreshRowCacheByRow') return { ok: true, value: { ok: true } };
    throw new Error('unexpected engine API ' + name);
  };
  context.serapiHost = {
    info: async () => ({ engineUrl: docUrl }),
    invokeEngineApi,
    sidecar: {
      call: async (name, args) => {
        if (name !== 'workspace.normalize') throw new Error('unexpected sidecar ' + name);
        sidecarCalls += 1;
        if (opts.sidecarCall) return opts.sidecarCall(args);
        return { ok: true, result: { ok: true, segments: normalizeSegments(args) } };
      },
    },
  };
  const api = context.window.SerapiEngineSync.create(deps);
  return {
    api, context, counters, activity, toasts,
    statusDowngradeAllowed: base.statusDowngradeAllowed,
    statusRank: base.statusRank,
    verifyScheduled,
    getSegments: () => segments,
    getDocumentUrl: () => docUrl,
    setSegments,
  };
}

function makeStatusSyncFor(h) {
  const ctx = {
    segments: h.getSegments(),
    state: { current: 0 },
    filterIsActive: false,
    workspaceSource: 'engine-listRows',
    statusVerifyInFlight: new Set(),
    statusVerifyTimers: new Map(),
    statusDowngradeAllowed: h.statusDowngradeAllowed,
    documentGeneration: 0,
    statusSyncInFlight: false,
    statusRefreshSeq: 0,
  };
  const notes = [];
  const noop = () => {};
  const api = h.context.window.SerapiStatusSync.create({
    window: h.context.window,
    ctx,
    statusAuthority: h.context.window.SerapiStatusAuthority.create({ now: () => Date.now() }),
    segmentRowId: (seg) => (seg && seg.key !== undefined && seg.key !== null ? String(seg.key) : null),
    statusRank: h.statusRank,
    noteFilterStatusChange: (no, status) => notes.push([no, status]),
    renderSegmentList: noop,
    targetStateText: (seg) => String(seg && seg.status || ''),
    statusLabel: (status) => String(status || ''),
    $: () => ({ textContent: '' }),
    canUseFreshStatuses: async () => true,
    scheduleStatusSync: noop,
    PERF_ON: false,
    perfAdd: noop,
  });
  return { api, notes, ctx };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(description, check) {
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    if (check()) return;
    await sleep(5);
  }
  throw new Error('timeout: ' + description);
}

async function staleRemoteContentRowsAreDiscarded() {
  const pending = deferred();
  const h = makeHarness({
    initialTarget: 'local-draft',
    sidecarCall: () => pending.promise,
  });
  h.api.queueRemoteContentRows([{ rowNo: 1, status: 'edited', tgt: 'remote-stale', tgtLines: ['remote-stale'] }]);
  await waitFor('remote content normalize starts', () => h.counters.sidecar() === 1);
  assert.strictEqual(h.api.beginDocumentSwitch(DOC_URL, 1), true);
  pending.resolve({ ok: true, result: { ok: true, segments: [makeSegment(1, { tgt: 'remote-stale' })] } });
  await sleep(20);
  assert.strictEqual(h.getSegments()[0].tgt, 'local-draft',
    'a remote-content normalize response from the previous document generation must be discarded');
  h.api.endDocumentSwitch();
}

async function freshRemoteContentRowsAreApplied() {
  const pending = deferred();
  const h = makeHarness({ initialTarget: 'old-tgt', sidecarCall: () => pending.promise });
  h.api.queueRemoteContentRows([{ rowNo: 1, status: 'edited', tgt: 'remote-fresh', tgtLines: ['remote-fresh'] }]);
  await waitFor('remote content normalize starts', () => h.counters.sidecar() === 1);
  pending.resolve({ ok: true, result: { ok: true, segments: [makeSegment(1, { tgt: 'remote-fresh' })] } });
  await waitFor('fresh remote content is applied', () => h.getSegments()[0].tgt === 'remote-fresh');
  assert.strictEqual(h.api.getDocumentGeneration(), 0);
}

async function sameDocumentReselectForcesOneRefresh() {
  const h = makeHarness({
    normalizeSegments: () => [makeSegment(1, { tgt: 'refreshed-tgt', tgtLines: ['refreshed-tgt'] })],
  });
  assert.strictEqual(h.api.beginDocumentSwitch(DOC_URL, 1), true);
  const ok = await h.api.refreshWorkspaceForDocumentSwitch(DOC_URL, null, 1000);
  assert.strictEqual(ok, true);
  assert.strictEqual(h.counters.listRows(), 1,
    'reselecting the current document must still force one fresh listRows refresh');
  assert.strictEqual(h.getSegments()[0].tgt, 'refreshed-tgt');
  h.api.endDocumentSwitch();
}

function statusOnlyRemoteUpdateDoesNotRebuildEditor() {
  const h = makeHarness({ initialTarget: 'old-tgt' });
  const segment = h.getSegments()[0];
  const detailSyncAtStart = h.activity.detailSync;
  h.api.applyRemoteSegment({
    no: 1, status: 'confirmed', src: 'old-src', tgt: 'old-tgt',
    srcLines: ['old-src'], tgtLines: ['old-tgt'],
  });
  assert.strictEqual(segment.status, 'confirmed');
  assert.strictEqual(h.activity.detailSync, detailSyncAtStart,
    'a status-only remote convergence must not force a detail reload for the current row');
  assert.strictEqual(h.activity.renderEditor, 0,
    'a status-only remote convergence must not rebuild the editor');

  const text = makeHarness({ initialTarget: 'old-tgt' });
  text.api.applyRemoteSegment({
    no: 1, status: 'edited', src: 'old-src', tgt: 'new-tgt',
    srcLines: ['old-src'], tgtLines: ['new-tgt'],
  });
  assert.strictEqual(text.activity.detailSync, 1,
    'a real text change still reloads detail through the existing path');
  assert.strictEqual(text.activity.renderEditor, 1,
    'a real text change still refreshes the editor');

  // E343: stale Engine-DOM row events cannot downgrade canonical server status.
  const stale = makeHarness({ initialTarget: 'old-tgt' });
  stale.getSegments()[0].status = 'edited';
  stale.api.applyRemoteSegment({
    no: 1, status: 'untranslated', src: 'old-src', tgt: 'old-tgt',
    srcLines: ['old-src'], tgtLines: ['old-tgt'],
  });
  assert.strictEqual(stale.getSegments()[0].status, 'edited',
    'stale remote untranslated must not overwrite the edited server status');
  assert.strictEqual(stale.activity.renderEditor, 0,
    'ignored status downgrade does not rebuild the editor');
}

function makeVirtualRowsHarness(overrides) {
  const opts = overrides || {};
  return makeHarness(Object.assign({
    virtualRowsEnabled: true,
    segments: [
      makeSegment(1, { key: 'k1', src: 'row1-src', tgt: 'row1-tgt', tgtLines: ['row1-tgt'], status: 'confirmed' }),
      makeSegment(2, { key: 'k2', src: 'row2-src', tgt: 'row2-tgt', tgtLines: ['row2-tgt'], status: 'confirmed' }),
    ],
    listRows: [
      { rowNo: 1, key: 'k1', status: 'edited' },
      { rowNo: 2, key: 'k2', status: 'confirmed' },
    ],
  }, opts));
}

// E377: the virtual-list periodic branch patched row.status straight from listRows
// without the monotonic guard used by applySnapshot/status-sync. A stale Engine row
// cache then turned a previously confirmed row back into "edited".
async function virtualPeriodicPatchDoesNotDowngradeConfirmedRow() {
  const h = makeVirtualRowsHarness({
    // row 1 carries a real content update; only its status is stale.
    listRows: [
      { rowNo: 1, key: 'k1', status: 'edited', tgtRuns: [{ t: 'text', v: 'row1-new-tgt' }] },
      { rowNo: 2, key: 'k2', status: 'confirmed' },
    ],
    textProjection: {
      refreshSegmentText(seg) {
        seg.tgt = (seg.tgtRuns || []).map((run) => String(run && run.v !== undefined ? run.v : '')).join('');
        seg.tgtLines = [seg.tgt];
      },
    },
  });
  const ok = await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(ok, true, 'periodic listRows refresh still completes');
  assert.strictEqual(h.getSegments()[0].status, 'confirmed',
    'E377: stale listRows must not downgrade a previously confirmed row in the virtual patch');
  assert.strictEqual(h.getSegments()[1].status, 'confirmed',
    'E377: the just-confirmed current row stays confirmed');
  assert.strictEqual(h.getSegments()[0].tgt, 'row1-new-tgt',
    'E377: text/content updates from listRows still apply while the status downgrade is blocked');
  assert.strictEqual(h.verifyScheduled.length, 1,
    'E377: a blocked lower listRows status is routed to the existing read-only verification');
  assert.strictEqual(String(h.verifyScheduled[0].key), 'k1');
}

async function virtualPeriodicPatchKeepsLegacyNoFreshStatusBehavior() {
  const h = makeVirtualRowsHarness({ freshStatusAvailable: false });
  await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(h.getSegments()[0].status, 'edited',
    'E377: without rowStatuses (legacy adapter) listRows remains the status source, matching applySnapshot');
  assert.strictEqual(h.verifyScheduled.length, 0,
    'E377: legacy adapters have no read-only verification path to schedule');
}

async function virtualPeriodicPatchAllowsLocalWriteDowngrade() {
  const h = makeVirtualRowsHarness();
  h.statusDowngradeAllowed.add('k1');
  await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(h.getSegments()[0].status, 'edited',
    'E377: statusDowngradeAllowed (local user write) still permits the listRows downgrade');
  assert.strictEqual(h.verifyScheduled.length, 0,
    'E377: an allowed downgrade is not re-queued for verification');
}

async function virtualPeriodicPatchStillAllowsVerifiedDowngrade() {
  const h = makeVirtualRowsHarness({
    rowStatuses: [{ rowId: 'k1', status: 'edited' }],
  });
  const statusSync = makeStatusSyncFor(h);
  await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(h.getSegments()[0].status, 'confirmed',
    'E377: unverified listRows projection must not downgrade');
  assert.strictEqual(h.verifyScheduled.length, 1,
    'E377: blocked downgrade schedules the two-source verification');
  // The scheduled timer calls verifyStatusWithTwoSources after 2400ms; invoke it
  // directly to exercise the real verification path without waiting.
  await statusSync.api.verifyStatusWithTwoSources('k1', 'confirmed');
  assert.strictEqual(h.getSegments()[0].status, 'edited',
    'E377: rowStatuses + listRows agreeing on a lower status may still downgrade a confirmed row');
  assert.ok(statusSync.notes.some(([no, status]) => no === 1 && status === 'edited'),
    'E377: verified downgrade still notifies the filter status cache');
}

(async () => {
  await staleRemoteContentRowsAreDiscarded();
  await freshRemoteContentRowsAreApplied();
  await sameDocumentReselectForcesOneRefresh();
  statusOnlyRemoteUpdateDoesNotRebuildEditor();
  await virtualPeriodicPatchDoesNotDowngradeConfirmedRow();
  await virtualPeriodicPatchKeepsLegacyNoFreshStatusBehavior();
  await virtualPeriodicPatchAllowsLocalWriteDowngrade();
  await virtualPeriodicPatchStillAllowsVerifiedDowngrade();
  console.log('ENGINE_GENERATION_GUARDS_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
