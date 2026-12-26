// Audit guards for the periodic listRows status projections (2026-12-26 hardening).
// Drives the real engine-sync module through refreshWorkspaceFromEngine() for
// both the virtual-list patch branch and the E386 status-only branch. Synthetic
// rows/doc URL only.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DOC_URL = 'https://example.test/projects/p/docs/d';
const RANK = { untranslated: 0, draft: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 };

function makeSegment(no, overrides) {
  return Object.assign({
    no, key: 'k' + no, src: 's' + no, tgt: 't' + no,
    srcLines: ['s' + no], tgtLines: ['t' + no], status: 'edited',
    rate: 0, locked: false, maxLen: 0,
  }, overrides || {});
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
  for (const file of ['status-authority.js', 'engine-sync.js']) {
    vm.runInContext(fs.readFileSync(
      path.join(__dirname, '..', 'electron', 'workspace', file), 'utf8'), context, { filename: file });
  }
  let segments = opts.segments || [makeSegment(1)];
  let rows = opts.rows || [{ rowNo: 1, rowId: 'k1', src: 's1', tgt: 't1', status: 'edited', rate: 0 }];
  let docUrl = DOC_URL;
  let total = segments.length;
  let inFlight = false;
  let lastSig = '';
  const virtualRowsEnabled = !!opts.virtualRowsEnabled;
  let virtualTotal = virtualRowsEnabled ? segments.length : 0;
  let engineRefreshTimer = 0;
  let engineRefreshTries = 0;
  const state = { current: 0, currentLine: 0 };
  const events = { verifyScheduled: [], patched: [], notes: [], toasts: [] };
  let now = 1000;
  const authority = context.window.SerapiStatusAuthority.create({ now: () => now });
  const downgrade = new Set();
  const noop = () => {};
  let virtualDocumentUrl = virtualRowsEnabled ? DOC_URL : '';
  const base = {
    document: { body: { classList: { contains: () => false } }, querySelector: () => null },
    window: context,
    state,
    PERF_ON: false,
    perfAdd: noop,
    textProjection: null,
    editorInput: { isComposing: () => false },
    statusAuthority: authority,
    rowSwitch: { invalidate: noop },
    similarSeen: new Set(),
    statusDowngradeAllowed: downgrade,
    statusVerifyTimers: new Map(),
    scheduleStatusVerification: (seg) => { events.verifyScheduled.push(seg && seg.key); },
    hitsCache: new Map(),
    hitsManager: { invalidate: noop },
    writeDivergedNotified: new Set(),
    remoteContentRows: new Map(),
    remoteConflictNotified: new Set(),
    REMOTE_CONTENT_FIELDS: ['tgt', 'tgtLines', 'tgtRuns', 'src', 'srcLines', 'srcRuns', 'status', 'rate'],
    virtualLoadedBlocks: new Set(),
    virtualLoadingBlocks: new Set(),
    virtualBlockPromises: new Map(),
    virtualBlockLoadedAt: new Map(),
    virtualBlockStale: new Set(),
    VIRTUAL_BLOCK_SIZE: 100,
    VIRTUAL_BLOCK_TTL_MS: 60000,
    isConfirmedStatusValue: (value) => /confirmed/i.test(String(value || '')),
    scheduleRemoteHitsInvalidation: noop,
    markVirtualBlockStaleForRowNo: noop,
    segRowHeight: () => 64,
    renderSegmentList: noop,
    resetSegmentListForDocumentChange: noop,
    mergeVirtualRows: noop,
    makeVirtualPlaceholder: noop,
    patchSegmentListRow: (seg) => { events.patched.push([seg.no, seg.status]); },
    renderEditor: noop,
    restoreRememberedRow: async () => false,
    loadSegmentDetail: noop,
    saveDraftNow: noop,
    saveDraft: noop,
    applySnapshot: (snapshot) => { segments = snapshot.segments; return true; },
    updateDataSource: noop,
    scheduleAmbientWork: noop,
    refreshVisibleStatuses: async () => {},
    rememberWorkspaceRows: noop,
    ensureVirtualScaffold: () => false,
    enableVirtualRows: () => false,
    rowsSignature: (value) => JSON.stringify(value || []),
    resetDocumentFilterForDocumentChange: noop,
    scheduleSimilarRefresh: noop,
    clearNativeStatusFilter: async () => {},
    i18nText: (key, params, fallback) => fallback || key,
    toast: (message) => events.toasts.push(String(message)),
    normalizeStatus: (value) => String(value == null ? '' : value),
    statusRank: (value) => RANK[String(value || '')] ?? 0,
    noteFilterStatusChange: (no, status) => events.notes.push([no, status]),
    scheduleSegmentListRender: noop,
    scheduleDetailSync: noop,
    scheduleLiveQaLint: noop,
    targetStateText: (seg) => String(seg && seg.status || ''),
    refreshHitsAfterAction: noop,
    refreshNativeProgress: noop,
    resetNativeProgressForDocumentChange: noop,
    notifyInlineAssistDocumentChanged: noop,
    notifyInlineAssistRow: noop,
    refreshPageMeta: async () => {},
    statusLabel: (value) => String(value || ''),
    getCurrentDocumentUrl: () => docUrl,
    setCurrentDocumentUrl: (value) => { docUrl = String(value || ''); },
    getDocumentRowTotal: () => total,
    setDocumentRowTotal: (value) => { total = Number(value) || 0; },
    getEngineDataPollTimer: () => 0,
    setEngineDataPollTimer: noop,
    getEngineRefreshInFlight: () => inFlight,
    setEngineRefreshInFlight: (value) => { inFlight = !!value; },
    getEngineRefreshQuietUntil: () => 0,
    setEngineRefreshQuietUntil: noop,
    getEngineRefreshTimer: () => engineRefreshTimer,
    setEngineRefreshTimer: (value) => { engineRefreshTimer = value; },
    getEngineRefreshTries: () => engineRefreshTries,
    setEngineRefreshTries: (value) => { engineRefreshTries = Number(value) || 0; },
    getFilterIsActive: () => false,
    getFilterNativeClearRetryAt: () => 0,
    setFilterNativeClearRetryAt: noop,
    getFilterNativeStatusActive: () => false,
    getFilterNativeStatusBusy: () => false,
    getHits: () => [],
    setHits: noop,
    getHitsError: () => '',
    setHitsError: noop,
    getHitsLoading: () => false,
    setHitsLoading: noop,
    getHitsLoadingKey: () => '',
    setHitsLoadingKey: noop,
    getJumpBusy: () => false,
    getJumpLockTarget: () => 0,
    setJumpLockTarget: noop,
    getJumpLockUntil: () => 0,
    setJumpLockUntil: noop,
    getLastRowsSignature: () => lastSig,
    setLastRowsSignature: (value) => { lastSig = String(value || ''); },
    getPreviewContextDoc: () => '',
    setPreviewContextDoc: noop,
    getPreviewRows: () => [],
    setPreviewRows: noop,
    getRemoteContentTimer: () => 0,
    setRemoteContentTimer: noop,
    getSegWindowState: () => null,
    getSegments: () => segments,
    getSimilarCandidates: () => [],
    setSimilarCandidates: noop,
    getSimilarDetailOpen: () => false,
    setSimilarDetailOpen: noop,
    getSimilarFullCorpus: () => null,
    setSimilarFullCorpus: noop,
    getVirtualDocumentUrl: () => virtualDocumentUrl,
    setVirtualDocumentUrl: (value) => { virtualDocumentUrl = String(value || ''); },
    getVirtualPriorityUntil: () => 0,
    getVirtualRowsEnabled: () => virtualRowsEnabled,
    setVirtualRowsEnabled: noop,
    getVirtualScrollTimer: () => 0,
    setVirtualScrollTimer: noop,
    getVirtualTotal: () => virtualTotal,
    setVirtualTotal: (value) => { virtualTotal = Number(value) || 0; },
    getWorkspaceEpoch: () => 0,
    getWorkspaceSource: () => 'engine-listRows',
    getFreshStatusAvailable: () => (opts.freshStatusAvailable === undefined ? true : opts.freshStatusAvailable),
    hasPendingRememberedRowRestore: () => false,
    rememberedRowForDocument: () => null,
  };
  const deps = new Proxy(base, {
    get(target, property) {
      if (Object.prototype.hasOwnProperty.call(target, property)) return target[property];
      return () => undefined;
    },
  });
  const host = {
    info: async () => ({ engineUrl: docUrl }),
    invokeEngineApi: async (name) => {
      if (name === 'listRows') {
        return { ok: true, value: { ok: true, rows: rows.map((row) => Object.assign({}, row)), total: rows.length } };
      }
      if (name === 'capabilities') return { ok: true, value: { ok: true } };
      if (name === 'refreshRowCacheByRow') return { ok: true, value: { ok: true } };
      if (name === 'rowStatuses') return { ok: true, value: { ok: true, rows: [] } };
      throw new Error('unexpected engine API ' + name);
    },
    sidecar: {
      call: async (name, args) => {
        assert.strictEqual(name, 'workspace.normalize');
        return {
          ok: true,
          result: {
            ok: true,
            current: 0,
            segments: args.rows.map((row) => makeSegment(Number(row.rowNo), {
              key: row.rowId,
              src: row.src, tgt: row.tgt,
              srcLines: [row.src], tgtLines: [row.tgt],
              status: row.status, rate: row.rate || 0,
            })),
          },
        };
      },
    },
  };
  context.serapiHost = host;
  const api = context.window.SerapiEngineSync.create(deps);
  return {
    api, context, segs: () => segments, seg: segments[0], state, events, downgrade, authority,
    setRows(next) { rows = next; },
    setSegStatus(status) { segments[0].status = status; },
    resetSignature() { lastSig = ''; },
  };
}

function virtualHarness() {
  return makeHarness({
    virtualRowsEnabled: true,
    segments: [makeSegment(1, { status: 'edited' }), makeSegment(2, { status: 'edited' })],
    rows: [
      { rowNo: 1, rowId: 'k1', src: 's1', tgt: 't1', status: 'edited', rate: 0 },
      { rowNo: 2, rowId: 'k2', src: 's2', tgt: 't2', status: 'edited', rate: 0 },
    ],
  });
}

function statusOnlyHarness() {
  return makeHarness({
    virtualRowsEnabled: false,
    segments: [makeSegment(1, { status: 'edited' }), makeSegment(2, { status: 'edited' })],
    rows: [
      { rowNo: 1, rowId: 'k1', src: 's1', tgt: 't1', status: 'edited', rate: 0 },
      { rowNo: 2, rowId: 'k2', src: 's2', tgt: 't2', status: 'edited', rate: 0 },
    ],
  });
}

// F3 (virtual-list branch): the periodic patch used to skip an unchanged row
// status before consuming the local-write allowance, so after a normal Ctrl+S
// the allowance stayed set and a later stale "edited" row replaced a confirmed
// row without the E377 two-source verification.
async function virtualPeriodicPatchConsumesDowngradeAllowance() {
  const h = virtualHarness();
  h.downgrade.add('k1');
  assert.strictEqual(await h.api.refreshWorkspaceFromEngine(), true, 'the virtual periodic patch completes');
  assert.strictEqual(h.seg.status, 'edited');
  assert.strictEqual(h.downgrade.has('k1'), false,
    'an authoritative listRows status observation consumes the local-write downgrade allowance even when unchanged');

  h.setSegStatus('confirmed');
  h.resetSignature();
  assert.strictEqual(await h.api.refreshWorkspaceFromEngine(), true);
  assert.strictEqual(h.seg.status, 'confirmed', 'a stale listRows observation must not downgrade the confirmed row any more');
  assert.deepStrictEqual(h.events.verifyScheduled, ['k1'], 'the blocked downgrade is routed to the read-only verification');
  assert.deepStrictEqual(h.events.notes, [], 'no status cache notification for the blocked downgrade');
}

async function statusOnlyProjectionConsumesDowngradeAllowance() {
  const h = statusOnlyHarness();
  h.downgrade.add('k1');
  assert.strictEqual(await h.api.refreshWorkspaceFromEngine(), true, 'the E386 status-only projection completes');
  assert.strictEqual(h.downgrade.has('k1'), false,
    'the E386 status-only listRows observation consumes the local-write downgrade allowance even when unchanged');

  h.setSegStatus('confirmed');
  h.resetSignature();
  assert.strictEqual(await h.api.refreshWorkspaceFromEngine(), true);
  assert.strictEqual(h.seg.status, 'confirmed', 'a stale status-only observation must not downgrade the confirmed row any more');
  assert.deepStrictEqual(h.events.verifyScheduled, ['k1'], 'the blocked downgrade is routed to the read-only verification');
}

async function allowanceIsStillUsedForTheWritesOwnDowngrade() {
  for (const [label, make] of [['virtual', virtualHarness], ['status-only', statusOnlyHarness]]) {
    const h = make();
    h.setSegStatus('confirmed');
    h.downgrade.add('k1');
    h.setRows([
      { rowNo: 1, rowId: 'k1', src: 's1', tgt: 't1', status: 'edited', rate: 0 },
      { rowNo: 2, rowId: 'k2', src: 's2', tgt: 't2', status: 'edited', rate: 0 },
    ]);
    await h.api.refreshWorkspaceFromEngine();
    assert.strictEqual(h.seg.status, 'edited', label + ': the local-write allowance still lets its own downgrade through');
    assert.strictEqual(h.downgrade.has('k1'), false, label + ': that observation consumes the one-shot allowance');
    assert.deepStrictEqual(h.events.verifyScheduled, [], label + ': the allowed downgrade is not re-queued for verification');
  }
}

async function pinnedRowObservationDoesNotConsumeTheAllowance() {
  // A non-authoritative observation that cannot be projected (active write
  // pin) must not spend the allowance: it did not settle the saved row.
  const h = virtualHarness();
  h.downgrade.add('k1');
  h.authority.begin('k1', 'confirmed', 20000, 'confirm');
  h.setSegStatus('confirmed');
  await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(h.seg.status, 'confirmed', 'a pinned row is not modified by the poll');
  assert.strictEqual(h.downgrade.has('k1'), true, 'the allowance is not consumed while the observation is blocked by the pin');
}

(async () => {
  await virtualPeriodicPatchConsumesDowngradeAllowance();
  await statusOnlyProjectionConsumesDowngradeAllowance();
  await allowanceIsStillUsedForTheWritesOwnDowngrade();
  await pinnedRowObservationDoesNotConsumeTheAllowance();
  console.log('AUDIT_WRITE_VIRTUAL_STATUS_TEST: PASS (one-shot downgrade allowance on both listRows projection paths)');
})().catch((error) => {
  console.error(error && (error.stack || error));
  process.exitCode = 1;
});
