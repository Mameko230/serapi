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

function rowsSignatureForTest(rows) {
  return (rows || []).map((row) => [
    row && row.rowNo,
    row && (row.rowId || row.key || ""),
    row && row.status || "",
    row && row.locked ? 1 : 0,
    String(row && row.src || "").length,
    String(row && row.tgt || "").length,
    Array.isArray(row && row.srcTags) ? row.srcTags.length : 0,
    Array.isArray(row && row.tgtTags) ? row.tgtTags.length : 0,
    Number(row && row.maxLen) || 0,
  ].join(":" )).join("|");
}

function makeHarness(options) {
  const opts = options || {};
  const context = {
    window: {}, console, Date, JSON, URL, Array, String, Object, Number, Math,
    Promise, setTimeout, clearTimeout, Set, Map,
    document: { querySelector: () => null },
  };
  context.window = context;
  context.segmentDetailCache = new Map();
  context.segmentDetailInFlight = new Map();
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
  const hitRefreshes = [];
  const toasts = [];
  const verifyScheduled = [];
  const events = [];
  const patched = [];
  const draftSaves = [];
  const bodyClasses = new Set(opts.initialBodyClasses || []);
  let jumpRowsCalls = 0;
  const setSegments = (next) => { segments = next; };
  const noop = () => {};
  let virtualDocumentUrl = '';
  // E282: hits pane state shared with engine-sync through deps (the app passes
  // its live hits, cache and request-token manager). Track every write so the
  // docChanged path's explicit invalidation is observable.
  let hits = opts.initialHits || [];
  let hitsError = opts.initialHitsError || '';
  let hitsLoading = !!opts.initialHitsLoading;
  let hitsLoadingKey = opts.initialHitsLoadingKey || '';
  const hitsCache = opts.hitsCache || new Map();
  let hitsInvalidations = 0;
  const hitsManager = {
    invalidate: () => { hitsInvalidations += 1; events.push(['hitsInvalidate']); },
  };
  const normalizeSegments = opts.normalizeSegments || ((args) => {
    const first = args && args.rows && args.rows[0] || {};
    return [makeSegment(Number(first.rowNo) || 1, {
      key: first.key || 'k1', tgt: first.tgt || 'refreshed-tgt',
      src: first.src || 'old-src', srcLines: [first.src || 'old-src'],
      tgtLines: [first.tgt || 'refreshed-tgt'], status: first.status || 'edited',
    })];
  });
  const base = {
    document: {
      body: {
        classList: {
          contains: (name) => bodyClasses.has(name),
          add: (name) => { bodyClasses.add(name); },
          remove: (name) => { bodyClasses.delete(name); },
        },
      },
      querySelector: () => null,
    },
    window: context, state, PERF_ON: false, perfAdd: noop,
    $: () => ({ textContent: '' }), textProjection: opts.textProjection || null,
    editorInput: { isComposing: () => false },
    statusAuthority: opts.statusAuthority || { clearAll: noop, canProject: () => true },
    rowSwitch: { invalidate: noop },
    similarSeen: new Set(), statusDowngradeAllowed: new Set(), statusVerifyTimers: new Map(),
    hitsCache, hitsManager,
    writeDivergedNotified: new Set(), remoteConflictNotified: new Set(),
    remoteContentRows: new Map(),
    REMOTE_CONTENT_FIELDS: ['tgt', 'tgtLines', 'tgtRuns', 'src', 'srcLines', 'srcRuns', 'status'],
    virtualLoadedBlocks: new Set(), virtualLoadingBlocks: new Set(), virtualBlockPromises: new Map(),
    virtualBlockLoadedAt: new Map(), virtualBlockStale: new Set(),
    segmentDetailCache: new Map(), segmentDetailInFlight: new Map(),
    VIRTUAL_BLOCK_SIZE: 100, VIRTUAL_BLOCK_TTL_MS: 60000,
    isConfirmedStatusValue: opts.isConfirmedStatusValue || ((value) => /confirmed/i.test(String(value || ''))),
    scheduleRemoteHitsInvalidation: noop,
    markVirtualBlockStaleForRowNo: noop,
    segRowHeight: () => 64,
    renderSegmentList: () => events.push(['renderList']), mergeVirtualRows: noop, makeVirtualPlaceholder: noop,
    patchSegmentListRow: (seg) => { patched.push({ no: seg && seg.no, status: seg && seg.status }); events.push(['patch', seg && seg.no]); },
    renderEditor: (seg) => {
      activity.renderEditor += 1;
      events.push(['renderEditor', seg && seg.no, virtualDocumentUrl]);
    },
    loadVirtualBlock: async () => false,
    scheduleStatusVerification: (seg) => { verifyScheduled.push(seg); },
    restoreRememberedRow: async (options) => {
      if (typeof opts.restoreRememberedRow === 'function') {
        events.push(['restore-start', !!(options && options.totalAuthoritative)]);
        const result = await opts.restoreRememberedRow({ events, options });
        events.push(['restore-end', !!result]);
        return result;
      }
      return false;
    },
    rememberedRowForDocument: typeof opts.rememberedRowForDocument === 'function'
      ? opts.rememberedRowForDocument : () => null,
    loadSegmentDetail: noop, saveDraft: opts.saveDraft || noop,
    saveDraftNow: (seg) => {
      draftSaves.push(seg && seg.key);
      events.push(['saveDraftNow', seg && seg.key]);
    },
    applySnapshot: (snapshot, options) => {
      // Record whether the old virtual window was still active at the exact
      // moment the replacement snapshot is installed.
      events.push(['apply', !!(options && options.documentChanged), Number(snapshot.current) || 0,
        virtualRowsEnabled]);
      segments = snapshot.segments;
      state.current = Math.max(0, Math.min(segments.length - 1, Number(snapshot.current) || 0));
      return true;
    },
    updateDataSource: noop, scheduleAmbientWork: noop, refreshVisibleStatuses: async () => {},
    rememberWorkspaceRows: noop,
    ensureVirtualScaffold: () => { events.push(['scaffold']); return false; },
    enableVirtualRows: noop,
    rowsSignature: opts.rowsSignature || (() => 'sig'),
    resetDocumentFilterForDocumentChange: () => events.push(['resetFilter']),
    resetSegmentListForDocumentChange: () => events.push(['resetList']),
    resetNativeProgressForDocumentChange: () => events.push(['resetNativeProgress']),
    notifyInlineAssistDocumentChanged: () => events.push(['inlineAssistChanged']),
    refreshPageMeta: () => { events.push(['refreshPageMeta']); return Promise.resolve(); },
    scheduleSimilarRefresh: (delay) => events.push(['similarRefresh', delay]),
    clearNativeStatusFilter: async () => {},
    i18nText: (key, params, fallback) => fallback || key, toast: (message) => toasts.push(String(message)),
    normalizeStatus: (value) => String(value || ''), noteFilterStatusChange: noop,
    statusRank: (value) => ({ untranslated: 0, draft: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 }[String(value || '')] ?? 0),
    scheduleSegmentListRender: noop, scheduleDetailSync: () => { activity.detailSync += 1; }, scheduleLiveQaLint: noop,
    targetStateText: () => '', refreshHitsAfterAction: (seg, reason, delay) => { hitRefreshes.push([seg && seg.no, reason, delay]); }, refreshNativeProgress: noop,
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
    getVirtualRowsEnabled: () => virtualRowsEnabled,
    setVirtualRowsEnabled: (value) => { virtualRowsEnabled = !!value; events.push(['virtualEnabled', !!value]); },
    getVirtualTotal: () => virtualTotal,
    setVirtualTotal: (value) => { virtualTotal = Number(value) || 0; events.push(['virtualTotal', virtualTotal]); },
    setVirtualDocumentUrl: (value) => { virtualDocumentUrl = String(value || ''); events.push(['virtualUrl', virtualDocumentUrl]); },
    getVirtualDocumentUrl: () => virtualDocumentUrl,
    getVirtualPriorityUntil: () => 0,
    getVirtualScrollTimer: () => 0, setVirtualScrollTimer: noop,
    getPreviewRows: () => [], setPreviewRows: noop, getPreviewContextDoc: () => '',
    setPreviewContextDoc: noop, setSimilarCandidates: noop, setSimilarDetailOpen: noop,
    setSimilarFullCorpus: noop, getSimilarCandidates: () => [], getSimilarDetailOpen: () => false,
    getSimilarFullCorpus: () => null, getJumpBusy: () => false, getJumpLockTarget: () => 0,
    setJumpLockTarget: noop, getJumpLockUntil: () => 0, setJumpLockUntil: noop,
    getHits: () => hits, setHits: (value) => { events.push(['hitsSet', Array.isArray(value) ? value.length : null]); hits = value; },
    getHitsError: () => hitsError, setHitsError: (value) => { events.push(['hitsErrorSet', String(value || '')]); hitsError = value; },
    getHitsLoading: () => hitsLoading, setHitsLoading: (value) => { events.push(['hitsLoadingSet', !!value]); hitsLoading = !!value; },
    getHitsLoadingKey: () => hitsLoadingKey, setHitsLoadingKey: (value) => { events.push(['hitsLoadingKeySet', String(value || '')]); hitsLoadingKey = value; },
    hasPendingRememberedRowRestore: () => false,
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
      events.push(['listRows']);
      listRowsCalls += 1;
      const rows = typeof opts.listRows === 'function' ? opts.listRows() : (opts.listRows || defaultListRows);
      return { ok: true, value: { ok: true, rows, total: opts.listRowsTotal === undefined ? rows.length : opts.listRowsTotal } };
    }
    if (name === 'rowStatuses') {
      const rows = typeof opts.rowStatuses === 'function' ? opts.rowStatuses(args) : (opts.rowStatuses || []);
      return { ok: true, value: { ok: true, rows } };
    }
    if (name === 'refreshRowCacheByRow') return { ok: true, value: { ok: true } };
    if (name === 'jumpToRows') {
      events.push(['jumpRows']);
      jumpRowsCalls += 1;
      if (typeof opts.jumpToRows === 'function') return opts.jumpToRows(args);
      throw new Error('unexpected engine API ' + name);
    }
    throw new Error('unexpected engine API ' + name);
  };
  context.serapiHost = {
    info: async () => ({ engineUrl: docUrl }),
    invokeEngineApi,
    sidecar: {
      call: async (name, args) => {
        if (name !== 'workspace.normalize') throw new Error('unexpected sidecar ' + name);
        events.push(['sidecar', name]);
        sidecarCalls += 1;
        if (opts.sidecarCall) return opts.sidecarCall(args);
        return { ok: true, result: { ok: true, segments: normalizeSegments(args) } };
      },
    },
  };
  const api = context.window.SerapiEngineSync.create(deps);
  return {
    api, context, counters, activity, toasts, events, bodyClasses, hitRefreshes, patched, draftSaves,
    jumpRowsCalls: () => jumpRowsCalls,
    statusDowngradeAllowed: base.statusDowngradeAllowed,
    statusRank: base.statusRank,
    verifyScheduled,
    getSegments: () => segments,
    getDocumentUrl: () => docUrl,
    getVirtualDocumentUrl: () => virtualDocumentUrl,
    setVirtualDocumentUrl: (value) => { virtualDocumentUrl = String(value || ''); },
    getHits: () => hits,
    getHitsError: () => hitsError,
    getHitsLoading: () => hitsLoading,
    getHitsLoadingKey: () => hitsLoadingKey,
    hitsInvalidations: () => hitsInvalidations,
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

async function documentOpenStartsAtRememberedRowWindow() {
  const NEW_DOC = 'https://example.test/projects/p/docs/new';
  const h = makeHarness({
    initialTarget: 'old-tgt',
    segments: [makeSegment(1), makeSegment(2), makeSegment(3)],
    listRowsTotal: 100,
    rememberedRowForDocument: (url) => url === NEW_DOC ? { no: 42, key: 'k42' } : null,
    jumpToRows: (args) => {
      assert.deepStrictEqual(Array.from(args), [42]);
      return { ok: true, value: { ok: true, total: 3, rows: [
        { rowNo: 9, key: 'k9' }, { rowNo: 42, key: 'k42' }, { rowNo: 43, key: 'k43' },
      ] } };
    },
    normalizeSegments: (args) => (args.rows || []).map((row) => makeSegment(Number(row.rowNo), { key: row.key })),
    restoreRememberedRow: async ({ events }) => { events.push(['restore']); return true; },
  });
  // The Engine already navigated to a new document while the workspace still
  // points at the old URL. This is the home auto-restore / document-switch path.
  h.context.serapiHost.info = async () => ({ engineUrl: NEW_DOC });
  await h.api.refreshWorkspaceFromEngine(true);
  assert.strictEqual(h.jumpRowsCalls(), 1,
    'E385: reopening asks the bridge for a window centered on the remembered row');
  assert.strictEqual(h.counters.listRows(), 0,
    'E385: the default first-100 listRows snapshot is not installed when a remembered row exists');
  assert.strictEqual(h.getSegments()[0].no, 9,
    'E385: the first installed snapshot is the target-centered window, not rows 1..100');
  assert.ok(h.getSegments().some((seg) => Number(seg.no) === 42 && seg.key === 'k42'),
    'E385: the remembered row is present in the first snapshot window');
  const restoreAt = h.events.findIndex((event) => event[0] === 'restore');
  const firstListAt = h.events.findIndex((event) => event[0] === 'renderList');
  const firstEditorAt = h.events.findIndex((event) => event[0] === 'renderEditor');
  assert.ok(restoreAt >= 0 && firstListAt > restoreAt && firstEditorAt > restoreAt,
    'E385: the remembered selection resolves before any list/editor render');
  const applyEvent = h.events.find((event) => event[0] === 'apply');
  assert.ok(applyEvent && applyEvent[1] === true && applyEvent[2] === 1,
    'E385: the remembered row is the snapshot current before the virtual scaffold expands');
  assert.strictEqual(h.events[firstEditorAt][1], 42,
    'E385: the very first editor render after the document change is the remembered row');
  assert.ok(h.events.some((event) => event[0] === 'apply' && event[1] === true),
    'E385: the snapshot is still installed as a document change');
  assert.strictEqual(h.getDocumentUrl(), NEW_DOC);
}

async function rememberedWindowFailureFallsBackToFirstSnapshot() {
  const NEW_DOC = 'https://example.test/projects/p/docs/new';
  const h = makeHarness({
    initialTarget: 'old-tgt',
    rememberedRowForDocument: (url) => url === NEW_DOC ? { no: 42, key: 'k42' } : null,
    jumpToRows: () => ({ ok: false, err: 'synthetic jump failure' }),
    restoreRememberedRow: async () => true,
  });
  h.context.serapiHost.info = async () => ({ engineUrl: NEW_DOC });
  await h.api.refreshWorkspaceFromEngine(true);
  assert.strictEqual(h.jumpRowsCalls(), 1, 'the remembered window is attempted first');
  assert.strictEqual(h.counters.listRows(), 1,
    'a failed remembered-window jump falls back to the normal listRows window');
  assert.ok(h.getSegments().length > 0, 'the workspace still receives a snapshot after fallback');
}

async function bootInitialRowsUsesRememberedWindow() {
  const NEW_DOC = 'https://example.test/projects/p/docs/new';
  const h = makeHarness({
    rememberedRowForDocument: (url) => url === NEW_DOC ? { no: 42, key: 'k42' } : null,
    jumpToRows: (args) => {
      assert.deepStrictEqual(Array.from(args), [42]);
      return { ok: true, value: { ok: true, total: 100, rows: [{ rowNo: 42, key: 'k42' }, { rowNo: 43, key: 'k43' }] } };
    },
  });
  h.context.serapiHost.info = async () => ({ engineUrl: NEW_DOC });
  const listed = await h.api.readInitialRowsForDocument();
  assert.strictEqual(h.jumpRowsCalls(), 1, 'E385: boot reads the remembered-row window before the first snapshot');
  assert.strictEqual(h.counters.listRows(), 0, 'E385: boot does not fetch the default first-100 window when memory exists');
  assert.strictEqual(Number(listed.value.rows[0].rowNo), 42);
  assert.strictEqual(Number(listed.value.total), 100);
}

async function periodicStatusOnlyRefreshKeepsLiveEditor() {
  const initialSegments = [
    makeSegment(1, { key: 'k1', src: 'one', tgt: 't-one', srcLines: ['one'], tgtLines: ['t-one'], status: 'edited' }),
    makeSegment(2, { key: 'k2', src: 'two', tgt: 't-two', srcLines: ['two'], tgtLines: ['t-two'], status: 'edited' }),
  ];
  let listedRows = [
    { rowNo: 1, rowId: 'k1', src: 'one', tgt: 't-one', status: 'edited' },
    { rowNo: 2, rowId: 'k2', src: 'two', tgt: 't-two', status: 'edited' },
  ];
  const normalizeSegments = (args) => (args && args.rows || []).map((row) => makeSegment(Number(row.rowNo), {
    key: row.rowId, src: row.src, tgt: row.tgt, srcLines: [row.src], tgtLines: [row.tgt],
    srcRuns: row.srcRuns || [], tgtRuns: row.tgtRuns || [], status: row.status,
  }));
  const h = makeHarness({
    segments: initialSegments,
    listRows: () => listedRows,
    normalizeSegments,
    rowsSignature: rowsSignatureForTest,
    isConfirmedStatusValue: (value) => ['confirmed', 'reviewer1', 'reviewer2'].includes(String(value || '')),
  });
  const first = await h.api.refreshWorkspaceFromEngine(true);
  assert.strictEqual(first, true, 'initial same-document snapshot still applies');
  assert.strictEqual(h.activity.renderEditor, 1, 'initial snapshot still renders once');
  assert.ok(h.events.some((event) => event[0] === 'apply'), 'initial snapshot still installs');
  const firstSeg = h.getSegments()[0];
  const secondSeg = h.getSegments()[1];
  h.activity.renderEditor = 0;
  h.activity.detailSync = 0;
  h.events.length = 0;
  const hitsBefore = h.hitRefreshes.length;

  // E386: the 3s poll sees the raw status change only. It must project that
  // status in place and must not rebuild the live editor / re-read detail.
  listedRows = listedRows.map((row) => row.rowNo === 1 ? Object.assign({}, row, { status: 'reviewer2' }) : row);
  const ok = await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(ok, true);
  assert.strictEqual(h.getSegments()[0], firstSeg, 'status-only refresh keeps the live current segment object');
  assert.strictEqual(h.getSegments()[1], secondSeg, 'status-only refresh keeps the other live segment objects');
  assert.strictEqual(firstSeg.status, 'reviewer2', 'the raw status change is still projected');
  assert.strictEqual(h.activity.renderEditor, 0, 'status-only periodic refresh must not rebuild the editor');
  assert.ok(!h.events.some((event) => event[0] === 'apply'),
    'status-only periodic refresh must patch in place instead of replacing the snapshot');
  assert.strictEqual(h.activity.detailSync, 0, 'status-only periodic refresh must not reload the detail');
  assert.ok(h.hitRefreshes.length > hitsBefore,
    'a newly confirmed current row still refreshes the right-pane TM/TB hits without an editor render');

  // The next poll has the same signature: no repeated normalize/render work.
  const sidecarBefore = h.counters.sidecar();
  const again = await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(again, true);
  assert.strictEqual(h.counters.sidecar(), sidecarBefore,
    'the advanced rows signature prevents a second normalize for the same status snapshot');
  assert.strictEqual(h.activity.renderEditor, 0, 'the following identical poll stays render-free');

  // Guard must not be over-broad: a real text change still takes the full path.
  h.events.length = 0;
  h.activity.renderEditor = 0;
  listedRows = listedRows.map((row) => row.rowNo === 1 ? Object.assign({}, row, { tgt: 't-one-longer' }) : row);
  await h.api.refreshWorkspaceFromEngine();
  assert.ok(h.events.some((event) => event[0] === 'apply'),
    'a real text change still installs a full snapshot');
  assert.ok(h.activity.renderEditor >= 1, 'a real text change still refreshes the editor');
}

function writeAuthorityGuards() {
  const h = makeHarness({ initialTarget: 'local-tgt' });
  const seg = h.getSegments()[0];
  seg._localWrittenTgt = 'local-tgt';
  const divergence = {
    no: 1, status: 'edited', src: 'old-src', tgt: 'stale-remote',
    srcLines: ['old-src'], tgtLines: ['stale-remote'],
  };
  const divergentToasts = () => h.toasts.filter((message) => message.includes('远端副本与本地写回不一致')).length;
  h.api.applyRemoteSegment(divergence);
  assert.strictEqual(seg.tgt, 'local-tgt',
    'a stale remote target never overwrites a locally written target');
  assert.strictEqual(seg._localWrittenTgt, 'local-tgt',
    'the write-authority marker stays while remote content still diverges');
  assert.strictEqual(seg._remoteUpdated, true, 'divergence still marks the row as remotely updated');
  assert.strictEqual(divergentToasts(), 1, 'divergence warns once and preserves local text');
  assert.strictEqual(h.activity.renderEditor, 0, 'divergence does not rebuild the editor');
  h.api.applyRemoteSegment(divergence);
  assert.strictEqual(divergentToasts(), 1, 'the divergence warning is emitted only once per row');

  // A matching push clears the authority marker before the no-op early return.
  const rendersBefore = h.activity.renderEditor;
  h.api.applyRemoteSegment({
    no: 1, status: 'edited', src: 'old-src', tgt: 'local-tgt',
    srcLines: ['old-src'], tgtLines: ['local-tgt'],
  });
  assert.strictEqual(seg._localWrittenTgt, undefined,
    'a matching remote push clears write authority before the early return');
  assert.strictEqual(seg.tgt, 'local-tgt', 'convergence leaves the confirmed local target untouched');
  assert.strictEqual(h.activity.renderEditor, rendersBefore, 'a matching push does not render');
}

async function virtualPeriodicPatchRespectsWriteAuthority() {
  const rows = [
    { rowNo: 1, key: 'k1', status: 'edited', tgt: 'stale-remote', tgtLines: ['stale-remote'] },
    { rowNo: 2, key: 'k2', status: 'confirmed', tgt: 'row2-tgt', tgtLines: ['row2-tgt'] },
  ];
  const h = makeVirtualRowsHarness({
    segments: [
      makeSegment(1, { key: 'k1', tgt: 'local-tgt', tgtLines: ['local-tgt'], _localWrittenTgt: 'local-tgt' }),
      makeSegment(2, { key: 'k2', tgt: 'row2-tgt', tgtLines: ['row2-tgt'], status: 'confirmed' }),
    ],
    listRows: rows,
  });
  const divergentToasts = () => h.toasts.filter((message) => message.includes('远端副本与本地写回不一致')).length;
  await h.api.refreshWorkspaceFromEngine();
  const seg = h.getSegments()[0];
  assert.strictEqual(seg.tgt, 'local-tgt', 'the virtual periodic patch keeps the locally written target');
  assert.strictEqual(seg._localWrittenTgt, 'local-tgt', 'the virtual path keeps the authority marker while diverging');
  assert.strictEqual(divergentToasts(), 1, 'the virtual path warns once on divergence');
  await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(divergentToasts(), 1, 'repeated virtual patches do not repeat the divergence warning');

  rows[0].tgt = 'local-tgt';
  rows[0].tgtLines = ['local-tgt'];
  await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(seg._localWrittenTgt, undefined, 'a matching virtual periodic patch converges and clears authority');
  assert.strictEqual(seg.tgt, 'local-tgt');
}

async function applySnapshotPreservesInactiveLocalEdits() {
  const savedDrafts = [];
  const initialSegments = [
    makeSegment(1, { key: 'k1', src: 'one', tgt: 'server-one', tgtLines: ['server-one'], status: 'edited' }),
    makeSegment(2, {
      key: 'k2', src: 'two', tgt: 'local-draft', tgtLines: ['local-draft'], status: 'edited',
      _dirty: true, _userEdited: true, _localEditSeq: 3, _serverTgt: 'server-two',
    }),
  ];
  const h = makeHarness({
    segments: initialSegments,
    listRows: [
      { rowNo: 1, rowId: 'k1', src: 'one', tgt: 'server-one-new', status: 'edited' },
      { rowNo: 2, rowId: 'k2', src: 'two', tgt: 'server-two', status: 'edited' },
    ],
    normalizeSegments: (args) => (args.rows || []).map((row) => makeSegment(Number(row.rowNo), {
      key: row.rowId, src: row.src, tgt: row.tgt, srcLines: [row.src], tgtLines: [row.tgt], status: row.status,
    })),
    rowsSignature: rowsSignatureForTest,
    saveDraft: (seg, lines) => savedDrafts.push({ key: seg.key, lines: Array.from(lines || []) }),
  });
  const oldDirty = h.getSegments()[1];
  const ok = await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(ok, true);
  assert.ok(h.events.some((event) => event[0] === 'apply'), 'a real content change still installs a full snapshot');
  const fresh = h.getSegments()[1];
  assert.notStrictEqual(fresh, oldDirty, 'the snapshot replaces the segment object (so restore is required)');
  assert.strictEqual(fresh.tgt, 'local-draft', 'the inactive dirty row keeps its local text across applySnapshot');
  assert.strictEqual(fresh._dirty, true, 'the active-session dirty guard is restored');
  assert.strictEqual(fresh._userEdited, true, 'the user-edited marker is restored');
  assert.strictEqual(fresh._localEditSeq, 3, 'the local edit sequence is restored');
  assert.strictEqual(fresh._serverTgt, 'server-two', 'the draft baseline is restored');
  assert.ok(savedDrafts.some((draft) => draft.key === 'k2' && draft.lines[0] === 'local-draft'),
    'the dirty row draft is persisted during capture before replacement');
  assert.strictEqual(h.getSegments()[0].tgt, 'server-one-new',
    'the clean row still takes the new server snapshot');
}

async function activeUserEditedSegmentSkipsPeriodicSnapshot() {
  const local = makeSegment(1, {
    key: 'k1', src: 'one', srcLines: ['one'], tgt: 'typing in progress',
    tgtLines: ['typing in progress'], status: 'edited',
    _userEdited: true, _dirty: true, _localEditSeq: 2, _serverTgt: 'server-one',
  });
  const h = makeHarness({
    segments: [local],
    listRows: [{
      rowNo: 1, rowId: 'k1', src: 'one', tgt: 'server-one-new', status: 'reviewer2',
    }],
    normalizeSegments: (args) => (args.rows || []).map((row) => makeSegment(Number(row.rowNo) || 1, {
      key: row.rowId || row.key || 'k1', src: row.src, tgt: row.tgt,
      srcLines: [row.src], tgtLines: [row.tgt], status: row.status,
    })),
  });
  h.activity.renderEditor = 0;
  h.events.length = 0;
  const ok = await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(ok, false,
    'a non-forced periodic refresh must not replace a segment with active local edits');
  assert.strictEqual(h.getSegments()[0], local,
    'the live segment object is retained while the user is typing');
  assert.strictEqual(local.tgt, 'typing in progress',
    'the server text cannot overwrite the active local editing buffer');
  assert.strictEqual(local.status, 'edited',
    'a server status is not projected over the actively edited segment before the refresh is skipped');
  assert.ok(!h.events.some((event) => event[0] === 'apply'),
    'no wholesale snapshot is installed over an actively edited segment');
  assert.strictEqual(h.activity.renderEditor, 0,
    'skipping the active-edit refresh does not rebuild the editor');
}

// E333/E288: a real document switch must keep the old virtual window until the
// replacement snapshot is installed, invalidate the virtual document URL
// before awaiting the new rows, reset total/scroll/progress only after the swap,
// and never restore the previous document's dirty edits onto same-key rows.
async function documentSwitchOrdersVirtualResetAndSkipsOldEditRestore() {
  const NEW_DOC = 'https://example.test/projects/p/docs/next';
  const h = makeHarness({
    initialTarget: 'old-tgt',
    virtualRowsEnabled: true,
    segments: [
      makeSegment(1, {
        key: 'k1', status: 'confirmed', tgt: 'old-local-draft', tgtLines: ['old-local-draft'],
        _dirty: true, _userEdited: true, _localEditSeq: 4, _serverTgt: 'old-server-tgt',
      }),
      makeSegment(2, { key: 'k2', status: 'edited' }),
    ],
    listRows: [
      { rowNo: 1, key: 'k1', status: 'edited', tgt: 'new-server-tgt' },
      { rowNo: 2, key: 'k2', status: 'edited', tgt: 'new-row2-tgt' },
    ],
    listRowsTotal: 2,
    normalizeSegments: (args) => (args.rows || []).map((row) => makeSegment(Number(row.rowNo), {
      key: row.key, src: 'new-src', srcLines: ['new-src'],
      tgt: row.tgt, tgtLines: [row.tgt], status: row.status,
    })),
  });
  h.setVirtualDocumentUrl(DOC_URL);
  h.context.serapiHost.info = async () => ({ engineUrl: NEW_DOC });
  // No force flag: a document change must be allowed to install even though
  // the active previous-document row is dirty (its draft is flushed first).
  const ok = await h.api.refreshWorkspaceFromEngine();
  assert.strictEqual(ok, true, 'the new document snapshot is installed');

  const applyIdx = h.events.findIndex((event) => event[0] === 'apply' && event[1] === true);
  assert.ok(applyIdx >= 0, 'the new snapshot is applied as a document change');
  assert.strictEqual(h.events[applyIdx][3], true,
    'the old virtual window is still enabled at the moment the replacement snapshot is installed');

  const disableIdx = h.events.findIndex((event) => event[0] === 'virtualEnabled' && event[1] === false);
  assert.ok(disableIdx > applyIdx,
    'virtual rows are disabled only after the replacement snapshot is installed');
  const totalZeroIdx = h.events.findIndex((event) => event[0] === 'virtualTotal' && event[1] === 0);
  assert.ok(totalZeroIdx > applyIdx, 'the new-document virtual total is reset only after the swap');

  const urlClearIdx = h.events.findIndex((event) => event[0] === 'virtualUrl' && event[1] === '');
  const rowWaitIdx = h.events.findIndex((event) => event[0] === 'listRows' || event[0] === 'sidecar');
  assert.ok(urlClearIdx >= 0 && rowWaitIdx > urlClearIdx && applyIdx > urlClearIdx,
    'document identity is invalidated while the next-document rows are still being fetched');

  const resetIdx = h.events.findIndex((event) => event[0] === 'resetList');
  const scaffoldIdx = h.events.findIndex((event) => event[0] === 'scaffold');
  assert.ok(resetIdx > applyIdx && resetIdx < scaffoldIdx,
    'the old list scroll/anchor is reset after the swap and before the new scaffold is built');

  const pageMetaIdx = h.events.findIndex((event) => event[0] === 'refreshPageMeta');
  assert.ok(pageMetaIdx > applyIdx, 'progress metadata is refreshed for the new document');

  const draftSaveIdx = h.events.findIndex((event) => event[0] === 'saveDraftNow' && event[1] === 'k1');
  assert.ok(draftSaveIdx >= 0 && draftSaveIdx < applyIdx,
    'the previous document dirty row draft is flushed before its DOM/model is replaced');
  assert.deepStrictEqual(h.draftSaves, ['k1']);

  const fresh = h.getSegments()[0];
  assert.strictEqual(fresh.tgt, 'new-server-tgt',
    'the new document text is not overwritten by the old document local draft');
  assert.strictEqual(fresh._dirty, undefined,
    'the previous document dirty flag is never restored onto a same-key row');
  assert.strictEqual(fresh._userEdited, undefined,
    'the previous document user-edited flag is never restored onto a same-key row');
  assert.notStrictEqual(fresh.tgt, 'old-local-draft');
}

// E282: the visible TM/TB hits belong to the current row and document. A
// same-document snapshot refresh may replace rows but must leave the hits
// pane, cache and request tokens alone; only a real document change (docChanged)
// explicitly empties the pane into an honest loading state, clears the
// workspace hits cache and invalidates in-flight hits request tokens.
async function documentChangeClearsHitsAndCache() {
  const staleHits = [{ type: 'TM', res: 'tm', doc: 'd', rowNo: 1, src: 'old-doc-src', tgt: 'old-doc-tgt' }];
  const hitCacheEntry = { hits: [{ type: 'TM' }], at: Date.now(), refreshing: false };
  const setHitsEvents = (h) => h.events.filter((event) => event[0] === 'hitsSet');

  // 1) Same-document content refresh: no hits reset, cache kept, tokens intact.
  {
    const cache = new Map([['k1:0', hitCacheEntry]]);
    const h = makeHarness({
      initialHits: staleHits,
      hitsCache: cache,
      listRows: [{ rowNo: 1, key: 'k1', tgt: 'refreshed-tgt' }],
    });
    const ok = await h.api.refreshWorkspaceFromEngine();
    assert.strictEqual(ok, true, 'same-document refresh installs the changed snapshot');
    assert.ok(h.events.some((event) => event[0] === 'apply' && event[1] === false),
      'the changed snapshot is applied as a same-document refresh');
    assert.strictEqual(h.getHits(), staleHits,
      'a same-document snapshot refresh must not clear or replace the visible hits');
    assert.strictEqual(setHitsEvents(h).length, 0,
      'a same-document snapshot refresh must not assign hits at all');
    assert.strictEqual(cache.size, 1,
      'a same-document snapshot refresh must keep the workspace hits cache');
    assert.strictEqual(h.hitsInvalidations(), 0,
      'a same-document snapshot refresh must not invalidate hits request tokens');
    assert.strictEqual(h.getHitsLoading(), false,
      'a same-document snapshot refresh must not flip the pane into loading');
    assert.strictEqual(h.getHitsError(), '', 'a same-document refresh must not invent a hits error');
  }

  // 2) Real document change: explicit invalidation before the swap.
  {
    const NEW_DOC = 'https://example.test/projects/p/docs/next';
    const cache = new Map([['k1:0', hitCacheEntry]]);
    const h = makeHarness({
      initialHits: staleHits,
      initialHitsError: 'stale-error',
      initialHitsLoading: false,
      initialHitsLoadingKey: 'k1:0',
      hitsCache: cache,
      listRows: [{ rowNo: 1, key: 'k1', tgt: 'new-doc-tgt' }],
      normalizeSegments: (args) => (args.rows || []).map((row) => makeSegment(Number(row.rowNo) || 1, {
        key: row.key || 'k1', src: 'new-src', srcLines: ['new-src'],
        tgt: row.tgt, tgtLines: [row.tgt], status: 'edited',
      })),
    });
    h.context.serapiHost.info = async () => ({ engineUrl: NEW_DOC });
    const ok = await h.api.refreshWorkspaceFromEngine();
    assert.strictEqual(ok, true, 'the document change installs the new snapshot');
    assert.ok(Array.isArray(h.getHits()) && h.getHits().length === 0,
      'a real document change clears the previous document hits (no stale hits on the new rows): '
      + JSON.stringify(h.getHits()));
    assert.notStrictEqual(h.getHits(), staleHits,
      'the cleared hits pane is a fresh empty list, not the previous document array');
    assert.strictEqual(h.getHitsLoading(), true,
      'a real document change shows loading instead of a fake empty hits pane');
    assert.strictEqual(h.getHitsError(), '',
      'a real document change clears the previous document hits error');
    assert.strictEqual(h.getHitsLoadingKey(), '',
      'a real document change drops the previous document loading owner key');
    assert.strictEqual(cache.size, 0, 'a real document change clears the workspace hits cache');
    assert.strictEqual(h.hitsInvalidations(), 1,
      'a real document change invalidates in-flight hits request tokens');
    const applyIdx = h.events.findIndex((event) => event[0] === 'apply' && event[1] === true);
    assert.ok(applyIdx >= 0, 'the new snapshot is applied as a document change');
    const hitsClearIdx = h.events.findIndex((event) => event[0] === 'hitsSet' && event[1] === 0);
    assert.ok(hitsClearIdx >= 0 && hitsClearIdx < applyIdx,
      'the hits pane is reset before the new-document snapshot is installed');
    const invalidateIdx = h.events.findIndex((event) => event[0] === 'hitsInvalidate');
    assert.ok(invalidateIdx >= 0 && invalidateIdx < applyIdx,
      'in-flight hits tokens are invalidated before the new-document snapshot is installed');
  }
}

// A timer that fires during the swap must not fetch the next document's block
// and merge it into the old list: loads require a non-empty virtual URL that
// matches the current document URL.
async function virtualBlockLoadsRequireMatchingDocumentUrl() {
  const NEW_DOC = 'https://example.test/projects/p/docs/next';
  const h = makeHarness({
    initialTarget: 'old-tgt',
    virtualRowsEnabled: true,
    segments: [makeSegment(1, { key: 'k1' })],
    listRows: [{ rowNo: 1, key: 'k1' }],
  });
  const loadCalls = [];
  let controllerCreates = 0;
  h.context.SerapiVirtualBlock = {
    create: () => {
      controllerCreates += 1;
      return {
        loadNow: async (rowNo, background) => { loadCalls.push([rowNo, !!background]); return true; },
        preload: async () => false,
      };
    },
  };
  h.setVirtualDocumentUrl('');
  assert.strictEqual(await h.api.loadVirtualBlock(1), false,
    'a virtual load is gated while the swap has cleared the document URL');
  h.setVirtualDocumentUrl(NEW_DOC);
  assert.strictEqual(await h.api.loadVirtualBlock(1), false,
    'a virtual load for a different document than the current one is rejected');
  assert.strictEqual(await h.api.loadVirtualBlockNow(1), false,
    'the immediate virtual load path applies the same document URL gate');
  assert.strictEqual(controllerCreates, 0, 'gated loads never reach the virtual-block controller');
  assert.deepStrictEqual(loadCalls, []);

  h.setVirtualDocumentUrl(h.getDocumentUrl());
  assert.strictEqual(await h.api.loadVirtualBlock(1), true,
    'a load whose virtual URL matches the current document still runs');
  assert.strictEqual(controllerCreates, 1);
  assert.deepStrictEqual(loadCalls, [[1, false]]);
}

// The 3s virtual-list poll must patch only the rows whose projection changed;
// unchanged rows and the whole list DOM must not be repainted.
async function virtualPeriodicRefreshPatchesOnlyChangedRows() {
  const h = makeVirtualRowsHarness({
    listRows: [
      { rowNo: 1, key: 'k1', status: 'confirmed', tgtRuns: [{ t: 'text', v: 'row1-new-tgt' }] },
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
  assert.strictEqual(ok, true);
  assert.deepStrictEqual(h.patched, [{ no: 1, status: 'confirmed' }],
    'only the row whose projected content changed is patched');
  assert.ok(h.events.some((event) => event[0] === 'patch' && event[1] === 1));
  assert.ok(!h.events.some((event) => event[0] === 'patch' && event[1] === 2),
    'the unchanged row is not patched');
  assert.ok(!h.events.some((event) => event[0] === 'renderList'),
    'the changed-only virtual refresh does not repaint the whole segment list');
  assert.ok(!h.events.some((event) => event[0] === 'apply'),
    'the changed-only virtual refresh patches rows instead of installing a full snapshot');
}

(async () => {
  const appSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  const engineSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'engine-sync.js'), 'utf8');
  assert.ok(appSource.includes('const listed = await engineSync.readInitialRowsForDocument();')
    && engineSource.includes('async function jumpToRememberedRows(docUrl, rememberedHint)')
    && engineSource.includes('if (docChanged) listed = await jumpToRememberedRows(docUrl, rememberedEntry);')
    && appSource.includes('rememberedRowForDocument: rememberedRowForDocument,')
    && appSource.includes('function rememberedRowForDocument(docUrl) { return segSelect.rememberedRowForDocument(docUrl); }'),
    'E385: both cold boot and document open ask for the remembered-row window before applying a snapshot');
  await staleRemoteContentRowsAreDiscarded();
  await freshRemoteContentRowsAreApplied();
  await sameDocumentReselectForcesOneRefresh();
  statusOnlyRemoteUpdateDoesNotRebuildEditor();
  await documentOpenStartsAtRememberedRowWindow();
  await rememberedWindowFailureFallsBackToFirstSnapshot();
  await bootInitialRowsUsesRememberedWindow();
  await periodicStatusOnlyRefreshKeepsLiveEditor();
  writeAuthorityGuards();
  await virtualPeriodicPatchRespectsWriteAuthority();
  await applySnapshotPreservesInactiveLocalEdits();
  await activeUserEditedSegmentSkipsPeriodicSnapshot();
  await documentSwitchOrdersVirtualResetAndSkipsOldEditRestore();
  await documentChangeClearsHitsAndCache();
  await virtualBlockLoadsRequireMatchingDocumentUrl();
  await virtualPeriodicRefreshPatchesOnlyChangedRows();
  await virtualPeriodicPatchDoesNotDowngradeConfirmedRow();
  await virtualPeriodicPatchKeepsLegacyNoFreshStatusBehavior();
  await virtualPeriodicPatchAllowsLocalWriteDowngrade();
  await virtualPeriodicPatchStillAllowsVerifiedDowngrade();
  console.log('ENGINE_GENERATION_GUARDS_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
