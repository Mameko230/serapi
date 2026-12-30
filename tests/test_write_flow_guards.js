// Replacement behavior guards for the retired PyQt test_save_flow.py cases
// relevant to P0-02 (no false save), P0-07 (write policy) and P0-09 (failure
// retains local edits). The module is exercised through its real save path.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, JSON, Array, Object, String, Number, Math, Promise,
  setTimeout, clearTimeout, Date, Map, Set,
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(
  path.join(__dirname, '..', 'electron', 'workspace', 'write-back.js'), 'utf8'), context);
// Real Tag owner modules for the A2-1 write/readback integration below. They
// are loaded once into the same VM so write-back's hydrateTargetTagTokens call
// executes the production binding/verification code, not a test copy.
for (const file of ['tag-core.js', 'tag-write-plan.js', 'row-core.js']) {
  vm.runInContext(fs.readFileSync(
    path.join(__dirname, '..', 'electron', 'workspace', file), 'utf8'), context, { filename: file });
}

const ALLOWED = { ok: true, result: { ok: true, allowed: true } };

function makeHarness(options) {
  const opts = options || {};
  const seg = Object.assign({
    no: 7, key: '6', tgt: 'old', tgtLines: ['old'], status: 'edited',
    _serverTgt: 'old', _dirty: true, _userEdited: true, _draftRestored: false,
    _detailLoaded: true, _localEditSeq: 0, locked: false,
  }, opts.segment || {});
  const segments = [seg];
  const state = { current: 0, currentLine: 0 };
  const status = { textContent: '' };
  const toasts = [];
  const clearedDrafts = [];
  const savedDrafts = [];
  const writes = [];
  const confirms = [];
  const rejects = [];
  const decisions = [];
  const downgrade = new Set();
  const detailCache = new Map();
  const refreshCalls = [];
  const patchedStatuses = [];
  const renders = [];
  const selected = [];
  const settlementCalls = [];
  const watchdogCalls = [];
  const hitRefreshes = [];
  // Default to the healthy bridge health the app reports once the handshake
  // succeeded; tests may pass a mutable object so a failed bridge can recover.
  const bridge = opts.bridgeStatus || { state: 'ready', adapterSchema: 1 };
  const host = {
    invokeEngineApi: async (name, args) => {
      if (name === 'editorState') return opts.editorStateReply || { ok: true, value: { tracking: false, readOnly: false } };
      if (name === 'writeSegment') {
        writes.push(args);
        return opts.writeReply || { ok: true, value: { ok: true, targetSymbols: [] } };
      }
      if (name === 'confirmSegment') {
        confirms.push(args);
        return opts.confirmReply || { ok: true, value: { ok: true, rowId: seg.key } };
      }
      if (name === 'rejectSegment') {
        rejects.push(args);
        return opts.rejectReply || { ok: true, value: { ok: false, err: 'synthetic-reject-not-accepted' } };
      }
      if (name === 'refreshRowCacheByRow') return { ok: true, value: { ok: true } };
      if (name === 'refreshNativeProgress') return { ok: true, value: { ok: true } };
      throw new Error('unexpected engine API ' + name);
    },
    sidecar: {
      call: async (name, args) => {
        assert.strictEqual(name, 'write.decide');
        decisions.push(args);
        return opts.decisionReply || ALLOWED;
      },
    },
  };
  context.serapiHost = host;
  const deps = {
    document: {}, $: (selector) => (selector === '#statusNote' ? status : {}),
    state, i18nText: (key, params, fallback) => fallback || key,
    toast: (message) => toasts.push(String(message)),
    toastError: (error) => String(error && (error.message || error) || ''),
    isProjectNewlineToken: () => false, renderEditor: (target) => renders.push(target),
    selectSegment: (no, sourceName) => selected.push([no, sourceName]), sourceTokensFromRuns: () => [],
    clearDraft: (target) => clearedDrafts.push(target.key),
    saveDraft: (target, lines, tokens) => { savedDrafts.push({ key: target.key, lines: lines.slice(), tokens }); return true; },
    autosaveNote: () => null,
    buildTargetTokensFromDom: () => [{ t: 'text', v: 'new' }],
    tokensToRuns: (tokens) => tokens,
    patchSegmentListRow: (target) => { patchedStatuses.push([target.no, target.status]); },
    normalizeStatus: (status) => {
      const low = String(status || '').toLowerCase();
      return (low === 'reviewer2' || low === 'proofread') ? 'reviewer2' : low === 'confirmed' ? 'confirmed'
        : (low === 'edited' || low === 'partiallyedited') ? 'edited' : low;
    },
    statusLabel: (value) => ({ reviewer2: 'R2', confirmed: '已确认', edited: '编辑', rejected: '拒绝' }[value] || String(value || '')),
    targetStateText: (target) => String(target && target.status || ''),
    refreshHitsAfterAction: (target, reason, delay) => { hitRefreshes.push([target && target.no, reason, delay]); },
    refreshNativeProgress: async () => {},
    noteFilterStatusChange: () => {}, patchFilterCorpusRow: () => {},
    nextVisibleSegmentFrom: () => opts.nextVisible || null,
    refreshVisibleStatuses: async (force) => { refreshCalls.push(!!force); },
    scheduleStatusSync: () => {},
    armConfirmWatchdog: (target, expectedText, localSeq, snapshot) => {
      watchdogCalls.push({ target, expectedText, localSeq, snapshot });
    },
    armConfirmSettlement: (target, expectedText, localSeq, mappedStatus, rawStatus, snapshot) => {
      settlementCalls.push({ target, expectedText, localSeq, mappedStatus, rawStatus, snapshot });
      return !!opts.settlementArmed;
    },
    traceStatusSources: () => {}, canUseFreshStatuses: async () => !!opts.freshStatuses,
    statusAuthority: { begin: () => 'status-op', clear: () => {} },
    tagWritePlan: { write: (tokens) => tokens },
    getEngineRefreshQuietUntil: () => 0, setEngineRefreshQuietUntil: () => {},
    getWorkspaceSource: () => 'engine-listRows',
    getSegmentDetailCache: () => detailCache,
    getStatusDowngradeAllowed: () => downgrade,
    getSegments: () => segments, cleanTargetLines: () => (opts.cleanLines || ['new']).slice(),
    getBridgeStatus: () => bridge,
  };
  // Tests that need real Tag owners (or any other boundary override) can pass
  // `deps`; everything else keeps the small default doubles above.
  Object.assign(deps, opts.deps || {});
  const api = context.window.SerapiWriteBack.create(deps);
  return { api, seg, status, toasts, clearedDrafts, savedDrafts, writes, confirms, rejects, decisions, downgrade, refreshCalls, patchedStatuses, renders, selected, settlementCalls, watchdogCalls, hitRefreshes, bridge };
}

async function serverWriteFailureKeepsLocalEdit() {
  const h = makeHarness({ writeReply: { ok: true, value: { ok: false, err: 'server down' } } });
  await h.api.saveCurrentSegment(false);
  assert.strictEqual(h.writes.length, 1, 'the selected row is sent once');
  assert.strictEqual(h.seg._dirty, true, 'a failed PUT must not mark the row clean');
  assert.strictEqual(h.seg._userEdited, true, 'a failed PUT must keep user-edit status');
  assert.strictEqual(h.seg.tgt, 'old', 'local target text is retained on failure');
  assert.strictEqual(h.seg._serverTgt, 'old', 'the server baseline is not advanced on failure');
  assert.deepStrictEqual(h.clearedDrafts, [], 'the local draft is not cleared on failure');
  assert.ok(h.status.textContent.includes('草稿已保留'), h.status.textContent);
  assert.ok(h.toasts.every((message) => !message.includes('已保存当前段')), h.toasts);
}

async function writePolicyBlockDoesNotCallWrite() {
  const h = makeHarness({
    decisionReply: { ok: true, result: { ok: true, allowed: false, reason: '锁定：禁止写回' } },
  });
  await h.api.saveCurrentSegment(false);
  assert.strictEqual(h.writes.length, 0, 'WritePolicy denial must stop before PUT');
  assert.strictEqual(h.seg._dirty, true, 'a blocked write keeps dirty state');
  assert.deepStrictEqual(h.clearedDrafts, [], 'a blocked write keeps the draft');
  assert.ok(h.toasts.some((message) => message.includes('锁定')), h.toasts);
  assert.ok(h.decisions[0] && h.decisions[0].intent === 'save');
}

async function failedConfirmDoesNotClaimConfirmed() {
  const h = makeHarness({
    writeReply: { ok: true, value: { ok: true, targetSymbols: [] } },
    confirmReply: { ok: false, error: 'confirm-rejected' },
  });
  await h.api.saveCurrentSegment(true);
  assert.strictEqual(h.writes.length, 1);
  assert.strictEqual(h.confirms.length, 1);
  assert.deepStrictEqual(Array.from(h.confirms[0]).slice(0, 2), [7, '6'], 'confirmation must use the same rowId');
  assert.ok(/^confirm:0:6:\d+$/.test(String(h.confirms[0][2] || '')),
    'confirmation carries a unique request token for late-ack identity');
  assert.strictEqual(h.seg._dirty, true, 'confirm failure keeps the local edit pending');
  assert.strictEqual(h.seg._userEdited, true, 'confirm failure keeps user-edit status');
  assert.deepStrictEqual(h.clearedDrafts, [], 'confirm failure keeps the local draft');
  assert.ok(h.toasts.some((message) => message.includes('确认句段失败')), h.toasts);
  assert.ok(h.toasts.every((message) => !message.includes('已确认当前段')), h.toasts);
  assert.ok(h.status.textContent.includes('确认句段失败'), h.status.textContent);
}

async function successfulSaveClearsDirtyOnlyAfterServerOk() {
  const h = makeHarness();
  await h.api.saveCurrentSegment(false);
  assert.strictEqual(h.writes.length, 1);
  assert.strictEqual(h.confirms.length, 0);
  assert.strictEqual(h.seg._dirty, false);
  assert.strictEqual(h.seg._userEdited, false);
  assert.strictEqual(h.seg.tgt, 'new');
  assert.strictEqual(h.seg._serverTgt, 'new');
  assert.strictEqual(h.seg._localWrittenTgt, 'new',
    'a successful write establishes the local write-authority marker until a matching remote readback converges');
  assert.deepStrictEqual(h.clearedDrafts, ['6']);
  assert.deepStrictEqual(h.hitRefreshes, [[7, 'write', 120]],
    'a successful write invalidates/refreshes the affected row hits for the right pane');
  assert.ok(h.toasts.includes('已保存当前段'), h.toasts);
  assert.strictEqual(h.status.textContent.includes('已保存'), true);
}

async function savingConfirmedRowProjectsServerStatusAndForcesRefresh() {
  const h = makeHarness({
    freshStatuses: true,
    segment: { status: 'confirmed' },
    writeReply: { ok: true, value: { ok: true, targetSymbols: [], status: 'Edited' } },
  });
  await h.api.saveCurrentSegment(false);
  assert.strictEqual(h.seg.status, 'edited', 'the server PUT status is projected immediately onto the left list');
  assert.ok(h.patchedStatuses.some(([no, status]) => no === 7 && status === 'edited'),
    'the row patch uses the post-save status instead of leaving 确认');
  assert.strictEqual(h.refreshCalls.includes(true), true,
    'the save path requests a forced readback so a pre-save status poll cannot pin 确认');
}

async function confirmedAutoAdvanceDoesNotRebuildTheOldEditor() {
  const h = makeHarness({ freshStatuses: true, nextVisible: { no: 8 } });
  await h.api.saveCurrentSegment(true);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepStrictEqual(h.selected, [[8, 'auto-advance']], 'confirm still auto-advances to the next visible row');
  assert.strictEqual(h.renders.length, 0,
    'the confirmed old row must not be rebuilt before leaving; the next selection owns its editor render');
}

async function confirmedLastRowDoesNotRebuildTheEditor() {
  const h = makeHarness({ freshStatuses: true, nextVisible: null });
  await h.api.saveCurrentSegment(true);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepStrictEqual(h.selected, [], 'no next visible row means the workspace stays on the confirmed row');
  assert.strictEqual(h.renders.length, 0,
    'confirm at the last visible row must not rebuild the editor just to project pending/settled status');
  assert.strictEqual(h.seg._confirmSettling, true, 'the pending marker is set without a render');
}

async function staleWriteDoesNotOverwriteNewerLocalEdit() {
  let release;
  const deferred = new Promise((resolve) => { release = resolve; });
  const h = makeHarness({ writeReply: deferred });
  const pending = h.api.saveCurrentSegment(false);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.strictEqual(h.writes.length, 1);
  h.seg.tgt = 'newer';
  h.seg.tgtLines = ['newer'];
  h.seg._localEditSeq = 1;
  release({ ok: true, value: { ok: true, targetSymbols: [] } });
  const result = await pending;
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.stale, true);
  assert.strictEqual(result.wrote, true);
  assert.strictEqual(h.seg.tgt, 'newer', 'a late reply must not overwrite newer local text');
  assert.strictEqual(h.seg._dirty, true, 'newer edits stay dirty after the older snapshot was written');
  assert.strictEqual(h.seg._userEdited, true);
  assert.deepStrictEqual(h.clearedDrafts, [], 'newer draft is not deleted');
  assert.strictEqual(h.renders.length, 0, 'old snapshot is not re-rendered');
  assert.strictEqual(h.seg._serverTgt, 'new', 'server baseline records the snapshot actually written');
}

async function saveIsSingleFlightForSameDocumentRow() {
  let release;
  const deferred = new Promise((resolve) => { release = resolve; });
  const h = makeHarness({ writeReply: deferred });
  const first = h.api.saveCurrentSegment(false);
  await new Promise((resolve) => setTimeout(resolve, 0));
  const second = await h.api.saveCurrentSegment(false);
  assert.strictEqual(second.ok, false);
  assert.strictEqual(second.stage, 'busy');
  assert.strictEqual(h.writes.length, 1, 'duplicate Ctrl+S/Confirm cannot start a second PUT');
  release({ ok: true, value: { ok: true, targetSymbols: [] } });
  assert.strictEqual((await first).ok, true);
}

async function confirmPendingRetainsDraftUntilTerminal() {
  const h = makeHarness({ freshStatuses: false });
  const res = await h.api.saveCurrentSegment(true);
  assert.strictEqual(res.pendingConfirm, true);
  assert.strictEqual(h.seg._dirty, true, 'pending confirm keeps draft-protective dirty state');
  assert.deepStrictEqual(h.clearedDrafts, [], 'pending confirm must not delete draft');
  assert.ok(h.savedDrafts.some((d) => d.key === '6' && d.lines[0] === 'new'), 'pending confirm persists the new draft snapshot');
  assert.ok(h.toasts.every((m) => !m.includes('confirmed-current') && !m.includes('已确认当前段')), 'pending is not reported as success');
  const req = h.confirms[0][2];
  assert.strictEqual(h.api.handleRowActionResult({ action: 'confirm', ok: false, rowId: '6', requestId: req, err: 'failed' }), true);
  assert.strictEqual(h.seg._dirty, true, 'terminal failure keeps recoverable draft');
  assert.ok(h.seg._confirmFailed);
  const ok = makeHarness({ freshStatuses: false, segment: { status: 'edited' } });
  await ok.api.saveCurrentSegment(true);
  const token = ok.confirms[0][2];
  assert.strictEqual(ok.api.handleRowActionResult({ action: 'confirm', ok: true, rowId: '6', requestId: token, mappedStatus: 'reviewer2' }), true);
  assert.strictEqual(ok.seg.status, 'reviewer2');
  assert.strictEqual(ok.seg._dirty, false);
  assert.deepStrictEqual(ok.clearedDrafts, ['6'], 'terminal success clears draft exactly once');
}

// Real-device race: a failed confirm event can arrive before the deferred
// auto-advance timer. The stale "waiting for server" toast must not overwrite
// the failure feedback after the transaction has already settled.
async function earlyConfirmFailureToastIsNotOverwritten() {
  const h = makeHarness({
    freshStatuses: false,
    nextVisible: { no: 8 },
    confirmReply: { ok: true, value: { ok: true, pending: true, rowId: '6' } },
  });
  await h.api.saveCurrentSegment(true);
  const requestId = h.confirms[0][2];
  assert.ok(requestId, 'confirm request has a transaction token');
  h.api.handleRowActionResult({ action: 'confirm', ok: false, rowId: '6', requestId, err: 'network down' });
  assert.ok(h.toasts.some((message) => message.includes('第 7 段确认未生效')), h.toasts);
  // Let the auto-advance timer run after the failure event.
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.strictEqual(h.seg._confirmFailed, true, 'failed transaction stays failed');
  assert.ok(!h.toasts.some((message) => message.includes('等待服务端结果')),
    'auto-advance must not overwrite failure feedback with pending text: ' + JSON.stringify(h.toasts));
  assert.deepStrictEqual(h.selected, [[8, 'auto-advance']], 'failed confirm still advances away without blocking');
}

// ADR-0028 C: an ack is only a candidate. When settlement is armed, write-back
// must retain draft/dirty and must not report final success; only the
// coordinator's quiet-window callback may clear them.
async function confirmAckKeepsDraftUntilQuietWindowSettlement() {
  const h = makeHarness({
    freshStatuses: false,
    settlementArmed: true,
    nextVisible: { no: 8 },
    segment: { status: 'edited' },
  });
  await h.api.saveCurrentSegment(true);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.strictEqual(h.seg._confirmSettling, true,
    'accepted confirm shows pending verification instead of the draft badge before the ack');
  const requestId = h.confirms[0][2];
  const handled = h.api.handleRowActionResult({
    action: 'confirm', ok: true, rowId: '6', requestId,
    status: 'proofread', mappedStatus: 'reviewer2',
  });
  assert.strictEqual(handled, true);
  assert.strictEqual(h.settlementCalls.length, 1, 'ack arms quiet-window settlement');
  assert.strictEqual(h.settlementCalls[0].target, h.seg);
  assert.strictEqual(h.settlementCalls[0].expectedText, 'new');
  assert.strictEqual(h.settlementCalls[0].localSeq, h.seg._localEditSeq);
  assert.strictEqual(h.settlementCalls[0].mappedStatus, 'reviewer2');
  assert.strictEqual(h.seg.status, 'reviewer2');
  assert.strictEqual(h.seg._confirmSettling, true);
  assert.strictEqual(h.seg._dirty, true, 'ack keeps draft-protective dirty state until settlement');
  assert.strictEqual(h.seg._userEdited, true);
  assert.deepStrictEqual(h.clearedDrafts, [], 'ack must not delete draft before quiet-window verification');
  assert.ok(h.toasts.some((m) => m.includes('待核验')), h.toasts);
  assert.ok(!h.toasts.some((m) => /第 7 段 · reviewer2$/.test(m)), 'ack is not reported as final success');
}

async function settlementCallbacksProjectOnlyVerifiedTerminalState() {
  const h = makeHarness({ freshStatuses: false, settlementArmed: true, segment: { status: 'edited' } });
  await h.api.saveCurrentSegment(true);
  await new Promise((resolve) => setTimeout(resolve, 10));
  h.api.handleRowActionResult({
    action: 'confirm', ok: true, rowId: '6', requestId: h.confirms[0][2],
    status: 'proofread', mappedStatus: 'reviewer2',
  });
  const seq = h.seg._localEditSeq;
  h.api.handleConfirmSettled({ seg: h.seg, status: 'reviewer2', localSeq: seq + 5 });
  assert.strictEqual(h.seg._dirty, true, 'stale settlement callback cannot release a newer local state');
  assert.deepStrictEqual(h.clearedDrafts, []);
  h.api.handleConfirmSettled({ seg: h.seg, status: 'proofread', localSeq: seq });
  assert.strictEqual(h.seg.status, 'reviewer2', 'settled status is the verified server status');
  assert.strictEqual(h.seg._dirty, false);
  assert.strictEqual(h.seg._userEdited, false);
  assert.strictEqual(h.seg._confirmSettling, undefined);
  assert.deepStrictEqual(h.clearedDrafts, ['6'], 'only quiet-window settlement clears the draft');
  assert.ok(h.toasts.some((m) => m.includes('已核验')), 'settled success has its own toast');

  const g = makeHarness({ freshStatuses: false, settlementArmed: true, segment: { status: 'edited' } });
  await g.api.saveCurrentSegment(true);
  await new Promise((resolve) => setTimeout(resolve, 10));
  g.api.handleRowActionResult({
    action: 'confirm', ok: true, rowId: '6', requestId: g.confirms[0][2],
    status: 'proofread', mappedStatus: 'reviewer2',
  });
  const gseq = g.seg._localEditSeq;
  g.api.handleConfirmRegressed({ seg: g.seg, status: 'partiallyEdited', localSeq: gseq });
  assert.strictEqual(g.seg.status, 'edited', 'regression projects the real lower server status');
  assert.strictEqual(g.seg._dirty, true, 'regression keeps recoverable draft/dirty');
  assert.strictEqual(g.seg._userEdited, true);
  assert.strictEqual(g.seg._confirmFailed, true);
  assert.strictEqual(g.seg._confirmSettling, undefined);
  assert.deepStrictEqual(g.clearedDrafts, [], 'regression never clears the draft');
  assert.ok(g.toasts.some((m) => m.includes('确认未落地')), g.toasts);
  assert.ok(g.status.textContent.includes('确认未落地'), g.status.textContent);
  assert.ok(g.patchedStatuses.some(([no, status]) => no === 7 && status === 'edited'));

  // A settlement readback failure must clear the pending badge while keeping
  // the recoverable draft/dirty state and never reporting final success.
  const f = makeHarness({ freshStatuses: false, settlementArmed: true, segment: { status: 'edited' } });
  await f.api.saveCurrentSegment(true);
  await new Promise((resolve) => setTimeout(resolve, 10));
  f.api.handleRowActionResult({
    action: 'confirm', ok: true, rowId: '6', requestId: f.confirms[0][2],
    status: 'proofread', mappedStatus: 'reviewer2',
  });
  assert.strictEqual(f.seg._confirmSettling, true);
  f.api.handleConfirmFailure({ seg: f.seg, reason: 'verification-failed' });
  assert.strictEqual(f.seg._confirmSettling, undefined, 'failed verification cannot leave the pending badge stuck');
  assert.strictEqual(f.seg._dirty, true, 'verification failure keeps the draft-protective dirty state');
  assert.strictEqual(f.seg._userEdited, true);
  assert.strictEqual(f.seg._confirmFailed, true);
  assert.deepStrictEqual(f.clearedDrafts, [], 'verification failure never clears the draft');
  assert.ok(!f.toasts.some((m) => m.includes('已核验')), 'verification failure must not be reported as final success');
}

async function confirmSettlementRestoresSavedSnapshotAndInvalidatesStaleRefresh() {
  const h = makeHarness({ freshStatuses: false, settlementArmed: true, segment: { status: 'edited' } });
  await h.api.saveCurrentSegment(true);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.strictEqual(h.watchdogCalls.length, 1, 'confirmation arms the watchdog with the saved snapshot');
  const snapshot = h.watchdogCalls[0].snapshot;
  assert.ok(snapshot, 'a saved confirmation snapshot is captured');
  assert.strictEqual(snapshot.tgt, 'new');
  assert.deepStrictEqual(Array.from(snapshot.tgtLines), ['new']);
  assert.strictEqual(snapshot._serverTgt, 'new');
  assert.strictEqual(snapshot._localWrittenTgt, 'new');
  const seq = h.seg._localEditSeq;
  h.api.handleRowActionResult({
    action: 'confirm', ok: true, rowId: '6', requestId: h.confirms[0][2],
    status: 'proofread', mappedStatus: 'reviewer2',
  });
  assert.strictEqual(h.settlementCalls.length, 1, 'the success ack arms settlement');
  assert.strictEqual(h.settlementCalls[0].snapshot, snapshot,
    'the saved snapshot is handed to the settlement verifier');
  // A stale detail/list refresh can land without a real local edit; only its
  // dirty flags are left behind. Settlement must still restore the saved body.
  h.seg.tgt = 'old';
  h.seg.tgtLines = ['old'];
  h.seg.tgtRuns = [{ t: 'text', v: 'old' }];
  h.seg._serverTgt = 'old';
  h.seg._localWrittenTgt = undefined;
  h.seg._writeDiverged = true;
  assert.strictEqual(h.seg._localEditSeq, seq, 'the stale refresh did not create a real local edit');
  h.api.handleConfirmSettled({ seg: h.seg, status: 'reviewer2', localSeq: seq, snapshot });
  assert.strictEqual(h.seg.tgt, 'new', 'settlement restores the just-written text');
  assert.deepStrictEqual(Array.from(h.seg.tgtLines), ['new']);
  assert.strictEqual(h.seg.tgtRuns[0].v, 'new');
  assert.strictEqual(h.seg._serverTgt, 'new', 'the stale server baseline is repaired');
  assert.strictEqual(h.seg._localWrittenTgt, 'new',
    'settlement keeps local write authority against later stale copies');
  assert.strictEqual(h.seg._writeDiverged, undefined);
  assert.strictEqual(h.seg._dirty, false);
  assert.strictEqual(h.seg._userEdited, false);
  assert.strictEqual(h.seg._localEditSeq, seq + 1,
    'settlement invalidates detail/list requests started before the terminal state');
  assert.deepStrictEqual(h.clearedDrafts, ['6']);
}

async function cleanRowWithoutChangesDoesNotWrite() {
  const h = makeHarness({
    cleanLines: ['old'],
    segment: {
      status: 'confirmed', _dirty: false, _userEdited: false,
      tgt: 'old', _serverTgt: 'old', _localEditSeq: 0,
    },
  });
  const saved = await h.api.saveCurrentSegment(false);
  assert.strictEqual(saved.ok, true);
  assert.strictEqual(saved.wrote, false, 'an unchanged clean row reports that nothing was written');
  assert.strictEqual(saved.unchanged, true);
  assert.strictEqual(h.writes.length, 0, 'no modified text must not issue a PUT');
  assert.strictEqual(h.decisions.length, 0, 'unchanged save exits before write policy or status side effects');
  assert.ok(h.toasts.includes('无修改，未写回'), h.toasts);
  assert.ok(h.status.textContent.includes('无修改，未写回'), h.status.textContent);
}

async function confirmedRowTextChangeWritesWithoutUserEditedFlag() {
  const h = makeHarness({
    cleanLines: ['new'],
    segment: {
      status: 'confirmed', _dirty: false, _userEdited: false, _draftRestored: false,
      tgt: 'old', _serverTgt: 'old', _localEditSeq: 0,
    },
  });
  await h.api.saveCurrentSegment(false);
  assert.strictEqual(h.writes.length, 1,
    'a confirmed row whose editor text differs from the server baseline still writes even if snapshots lost _userEdited');
  assert.deepStrictEqual(Array.from(h.writes[0][0]), [{ t: 'text', v: 'new' }]);
  assert.strictEqual(h.seg._serverTgt, 'new');
}

async function emptyPrivateBaselineDoesNotCauseSpuriousConfirmWrite() {
  const h = makeHarness({
    cleanLines: ['server-text'],
    segment: {
      status: 'confirmed', _dirty: false, _userEdited: false,
      tgt: 'server-text', _serverTgt: '', _localEditSeq: 0,
    },
  });
  const saved = await h.api.saveCurrentSegment(false);
  assert.strictEqual(saved.unchanged, true,
    'an empty private baseline falls back to seg.tgt, so a clean Ctrl+S is still unchanged');
  assert.strictEqual(h.writes.length, 0, 'an empty private baseline cannot turn Ctrl+S into a PUT');

  const confirmed = await h.api.saveCurrentSegment(true);
  assert.strictEqual(h.writes.length, 0,
    'an empty private baseline cannot turn Ctrl+Enter into a spurious text write');
  assert.strictEqual(h.confirms.length, 1, 'Ctrl+Enter still submits the confirmation when no text needs writing');
  assert.deepStrictEqual(Array.from(h.confirms[0]), [7, '6', h.seg._confirmRequestId]);
  assert.ok(confirmed && confirmed.ok !== false, JSON.stringify(confirmed));
}

async function successfulConfirmAlsoRefreshesHits() {
  const h = makeHarness({
    freshStatuses: true, nextVisible: { no: 8 },
    segment: { status: 'edited' },
  });
  await h.api.saveCurrentSegment(true);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepStrictEqual(h.hitRefreshes, [[7, 'write', 120]],
    'confirm writes use the same local hits invalidation path as plain saves');
}

async function newerEditCancelsConfirmAutoAdvance() {
  const h = makeHarness({ freshStatuses: true, nextVisible: { no: 8 } });
  await h.api.saveCurrentSegment(true);
  // Simulate a keystroke landing between the accepted confirmation snapshot
  // and the deferred auto-advance timer.
  h.seg.tgt = 'newer after confirm';
  h.seg.tgtLines = ['newer after confirm'];
  h.seg._localEditSeq = (h.seg._localEditSeq || 0) + 1;
  h.seg._userEdited = true;
  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.deepStrictEqual(h.selected, [],
    'an edit newer than the pending-confirm snapshot must cancel auto-advance');
  assert.ok(!h.toasts.some((message) => message.includes('已提交第')),
    'no pending auto-advance toast is emitted after the newer edit: ' + JSON.stringify(h.toasts));
}

async function nestedEditorStateFlagsFeedWritePolicy() {
  const h = makeHarness({
    editorStateReply: {
      ok: true,
      value: { flags: { tracking: true, readOnly: true, author: 'synthetic-author' } },
    },
  });
  await h.api.saveCurrentSegment(false);
  assert.strictEqual(h.decisions.length, 1);
  assert.strictEqual(h.decisions[0].state.tracking, true,
    'nested page_api.editorState value.flags.tracking reaches the write policy');
  assert.strictEqual(h.decisions[0].state.read_only, true,
    'nested page_api.editorState value.flags.readOnly reaches the write policy');
  assert.strictEqual(h.decisions[0].state.author, 'synthetic-author');
  assert.strictEqual(h.writes.length, 1, 'the policy decision still owns the write gate');
}

// Bridge health is a fail-closed preflight for every write path. `failed`,
// `timeout` and `degraded` must stop save/confirm/reject before any PUT,
// confirmation, reject request or WritePolicy decision, while the local edit
// and its dirty/draft markers stay recoverable.
async function bridgeNotReadyFailsClosedForAllWritePaths() {
  const blockedStates = [
    { state: 'failed', errorCode: 'module-init-failed', adapterSchema: 1 },
    { state: 'timeout', errorCode: 'handshake-timeout', adapterSchema: 1 },
    { state: 'degraded', errorCode: 'engine-reload-required', adapterSchema: 1 },
  ];
  for (const bridgeStatus of blockedStates) {
    const label = 'bridge ' + bridgeStatus.state;
    for (const confirm of [false, true]) {
      const h = makeHarness({
        bridgeStatus: Object.assign({}, bridgeStatus),
        segment: {
          tgt: 'local-bridge-edit', tgtLines: ['local-bridge-edit'],
          _serverTgt: 'server-baseline', _dirty: true, _userEdited: true,
        },
      });
      const result = await h.api.saveCurrentSegment(confirm);
      const action = label + (confirm ? ' confirm' : ' save');
      assert.strictEqual(result.ok, false, action + ' must fail closed');
      assert.strictEqual(result.wrote, false, action + ' must not report a write');
      assert.strictEqual(result.confirmed, false, action + ' must not report a confirmation');
      assert.strictEqual(result.stage, 'bridge', action + ' must fail at the bridge stage');
      assert.strictEqual(result.reason, 'bridge-not-ready:' + bridgeStatus.errorCode,
        action + ' must carry the bridge error code');
      assert.strictEqual(h.writes.length, 0, action + ' must issue zero PUTs');
      assert.strictEqual(h.confirms.length, 0, action + ' must issue zero confirmations');
      assert.strictEqual(h.rejects.length, 0, action + ' must issue zero reject requests');
      assert.strictEqual(h.decisions.length, 0,
        action + ' must not consult WritePolicy before the bridge is ready');
      assert.strictEqual(h.savedDrafts.length, 0, action + ' must not rewrite the draft during preflight');
      assert.deepStrictEqual(h.clearedDrafts, [], action + ' must keep the draft');
      assert.strictEqual(h.seg._dirty, true, action + ' must keep dirty state');
      assert.strictEqual(h.seg._userEdited, true, action + ' must keep the edit marker');
      assert.strictEqual(h.seg.tgt, 'local-bridge-edit', action + ' must keep the local text');
      assert.strictEqual(h.seg._serverTgt, 'server-baseline',
        action + ' must not advance the server baseline');
      assert.strictEqual(h.seg.status, 'edited', action + ' must not project a status');
      assert.strictEqual(h.status.textContent, '', action + ' must not claim success in the status bar');
      assert.deepStrictEqual(h.toasts, [], action + ' must not toast success');
      assert.deepStrictEqual(h.patchedStatuses, [], action + ' must not patch the list row');
      assert.deepStrictEqual(h.selected, [], action + ' must not auto-advance');
      assert.deepStrictEqual(h.hitRefreshes, [], action + ' must not refresh hits');
    }
    const r = makeHarness({
      bridgeStatus: Object.assign({}, bridgeStatus),
      segment: {
        tgt: 'local-bridge-edit', tgtLines: ['local-bridge-edit'],
        _serverTgt: 'server-baseline', _dirty: true, _userEdited: true,
      },
    });
    const rejected = await r.api.rejectCurrentSegment();
    const action = label + ' reject';
    assert.strictEqual(rejected.ok, false, action + ' must fail closed');
    assert.strictEqual(rejected.rejected, false, action + ' must not report a rejection');
    assert.strictEqual(rejected.stage, 'bridge', action + ' must fail at the bridge stage');
    assert.strictEqual(rejected.reason, 'bridge-not-ready:' + bridgeStatus.errorCode,
      action + ' must carry the bridge error code');
    assert.strictEqual(r.writes.length, 0, action + ' must issue zero PUTs (no implicit save)');
    assert.strictEqual(r.confirms.length, 0, action + ' must issue zero confirmations');
    assert.strictEqual(r.rejects.length, 0, action + ' must issue zero reject requests');
    assert.strictEqual(r.decisions.length, 0, action + ' must not consult WritePolicy');
    assert.strictEqual(r.savedDrafts.length, 0, action + ' must not rewrite the draft during preflight');
    assert.deepStrictEqual(r.clearedDrafts, [], action + ' must keep the draft');
    assert.strictEqual(r.seg._dirty, true, action + ' must keep dirty state');
    assert.strictEqual(r.seg._userEdited, true, action + ' must keep the edit marker');
    assert.strictEqual(r.seg.tgt, 'local-bridge-edit', action + ' must keep the local text');
    assert.strictEqual(r.seg._serverTgt, 'server-baseline',
      action + ' must not advance the server baseline');
    assert.strictEqual(r.seg._rejecting, undefined, action + ' must not leave a reject attempt pending');
    assert.strictEqual(r.status.textContent, '', action + ' must not write a status note');
    assert.deepStrictEqual(r.toasts, [], action + ' must not toast');
  }
}

async function unsupportedAdapterSchemaFailsClosedEvenWhenReady() {
  const h = makeHarness({
    bridgeStatus: { state: 'ready', adapterSchema: 2, errorCode: 'adapter-schema-unsupported' },
    segment: { tgt: 'local-bridge-edit', tgtLines: ['local-bridge-edit'], _dirty: true, _userEdited: true },
  });
  const result = await h.api.saveCurrentSegment(true);
  assert.strictEqual(result.ok, false, 'an unsupported adapter schema must fail closed even when state is ready');
  assert.strictEqual(result.stage, 'bridge');
  assert.strictEqual(result.reason, 'bridge-not-ready:adapter-schema-unsupported');
  assert.strictEqual(h.writes.length, 0, 'schema mismatch must not issue a PUT');
  assert.strictEqual(h.confirms.length, 0, 'schema mismatch must not issue a confirmation');
  assert.strictEqual(h.decisions.length, 0, 'schema mismatch must not consult WritePolicy');
  assert.deepStrictEqual(h.clearedDrafts, [], 'schema mismatch must keep the draft');
  assert.strictEqual(h.seg._dirty, true);
  assert.strictEqual(h.seg.tgt, 'local-bridge-edit');
}

async function healthyBridgeStateAllowsWritesAndRejectFlow() {
  const h = makeHarness({ bridgeStatus: { state: 'ready', adapterSchema: 1 } });
  const saved = await h.api.saveCurrentSegment(false);
  assert.strictEqual(saved.ok, true, 'a ready bridge allows the normal save');
  assert.strictEqual(saved.wrote, true);
  assert.strictEqual(h.writes.length, 1, 'a ready bridge still performs the single PUT');
  assert.strictEqual(h.decisions.length, 1, 'a ready bridge still runs WritePolicy');

  const c = makeHarness({
    bridgeStatus: { state: 'ready', adapterSchema: 1 },
    freshStatuses: true, nextVisible: { no: 8 }, segment: { status: 'edited' },
  });
  await c.api.saveCurrentSegment(true);
  assert.strictEqual(c.writes.length, 1, 'a ready bridge allows the save half of confirm');
  assert.strictEqual(c.confirms.length, 1, 'a ready bridge allows the confirmation request');
  assert.strictEqual(c.decisions.length, 1, 'a ready bridge runs WritePolicy for confirm');

  // Reject must pass the bridge gate once healthy: it saves first, asks the
  // policy for the reject intent and only then reaches rejectSegment.
  const r = makeHarness({ bridgeStatus: { state: 'ready', adapterSchema: 1 } });
  const rejected = await r.api.rejectCurrentSegment();
  assert.strictEqual(r.writes.length, 1, 'a ready bridge lets reject save the edited row first');
  assert.strictEqual(r.rejects.length, 1, 'a ready bridge reaches the reject request');
  assert.ok(r.decisions.some((decision) => decision.intent === 'reject'),
    'a ready bridge lets WritePolicy evaluate the reject intent');
  assert.strictEqual(rejected.stage, 'reject',
    'a server-side reject failure is reported past the bridge gate');
}

async function recoveredBridgeAllowsRetainedEditToWrite() {
  const bridge = { state: 'failed', errorCode: 'module-init-failed', adapterSchema: 1 };
  const h = makeHarness({
    bridgeStatus: bridge,
    segment: {
      tgt: 'local-bridge-edit', tgtLines: ['local-bridge-edit'],
      _serverTgt: 'server-baseline', _dirty: true, _userEdited: true,
    },
  });
  const blocked = await h.api.saveCurrentSegment(false);
  assert.strictEqual(blocked.stage, 'bridge');
  assert.strictEqual(h.writes.length, 0);
  // The same row is still selected and still dirty; a later handshake/retry
  // reports ready and the retained edit must now write normally.
  bridge.state = 'ready';
  bridge.errorCode = '';
  const saved = await h.api.saveCurrentSegment(false);
  assert.strictEqual(saved.ok, true, 'a recovered bridge lets the retained edit write');
  assert.strictEqual(h.writes.length, 1, 'the recovered save is the only PUT');
  assert.strictEqual(h.seg.tgt, 'new', 'the retained local text is what gets written');
  assert.strictEqual(h.seg._dirty, false, 'the successful recovered write clears dirty');
  assert.deepStrictEqual(h.clearedDrafts, ['6'], 'the successful recovered write clears the draft');
}

// A2-1 (P0-03/P0-09): real write-back + real Tag core / write plan. A target
// DOM pill carries semantic identity (name/display/attrs) but no nativeRef and
// no output/NumID. hydrateTargetTagTokens must bind each pill once to the
// current source occurrence, the rowId PUT must carry the source projection,
// and the returned targetSymbols must pass strict verification. A wrong,
// missing or swapped readback must fail while keeping content, dirty state and
// the draft; only the direct row API may omit native output/NumID.
function tagSymbol(name, output, display) {
  return {
    type: 2, name, output, inlineTagType: 2, tagType: 2,
    display: { isSpecial: true, text: display },
    attributes: [{ type: 1, name: 'val', value: display }],
  };
}

function canonicalTagFor(symbol) {
  return context.SerapiTagCore.canonicalToken({ t: 'tag', raw: symbol });
}

// The DOM's registerDomTagToken canonicalizes the pill run; a pill rebuilt from
// a row snapshot keeps the semantic attrs but has no nativeRef/output/NumID.
function domPillToken(symbol) {
  const source = canonicalTagFor(symbol);
  return context.SerapiTagCore.canonicalToken({
    t: 'tag', name: source.name, display: source.display,
    attrs: {
      name: source.name, type: source.tagType, tagType: source.tagType,
      inlineTagType: source.attrs.inlineTagType, displayText: source.display,
      attributes: source.attrs.attributes,
    },
  });
}

function makeTagHarness(options) {
  const opts = options || {};
  const sourceSymbols = opts.sourceSymbols || [tagSymbol('mq:rxt', '7', '${x}')];
  const sourceTokens = sourceSymbols.map(canonicalTagFor);
  const srcRuns = [[{ t: 'text', v: '源' },
    ...sourceTokens.map((token) => ({ t: 'tag', label: token.display, name: token.name, token })),
    { t: 'text', v: '文' }]];
  const seg = Object.assign({
    no: 7, key: '6', tgt: '译文', tgtLines: ['译文'], status: 'edited',
    _serverTgt: '旧', _dirty: true, _userEdited: true, _draftRestored: false,
    _detailLoaded: true, _localEditSeq: 0, locked: false, srcRuns,
  }, opts.segment || {});
  const tagPlan = context.SerapiTagWritePlan.create({
    TagCore: context.SerapiTagCore,
    isProjectNewline: () => false,
    isProjectCustomNewline: () => false,
  });
  const h = makeHarness({
    cleanLines: ['译文'],
    segment: seg,
    writeReply: opts.writeReply,
    deps: {
      sourceTokensFromRuns: (target) => context.SerapiRowCore.rawTokens(target.srcRuns),
      buildTargetTokensFromDom: () => {
        const dom = typeof opts.domTokens === 'function' ? opts.domTokens() : (opts.domTokens || []);
        return dom.length ? dom : [{ t: 'text', v: '译文' }];
      },
      tagWritePlan: tagPlan,
      isProjectNewlineToken: () => false,
    },
  });
  return Object.assign(h, { sourceSymbols, sourceTokens });
}

async function tagWriteHydratesDomPillToSourceOccurrenceAndVerifiesReadback() {
  const sym = tagSymbol('mq:rxt', '7', '${x}');
  const h = makeTagHarness({
    sourceSymbols: [sym],
    domTokens: [{ t: 'text', v: '译' }, domPillToken(sym), { t: 'text', v: '文' }],
    writeReply: { ok: true, value: { ok: true, direct: true, status: 'Edited', targetSymbols: [sym] } },
  });
  assert.strictEqual(domPillToken(sym).nativeRef, undefined,
    'fixture sanity: the DOM pill has no nativeRef before hydration');
  const saved = await h.api.saveCurrentSegment(false);
  assert.strictEqual(saved.ok, true, 'a correctly read-back Tag write succeeds');
  assert.strictEqual(saved.wrote, true);
  assert.strictEqual(h.writes.length, 1, 'exactly one rowId PUT');
  const [tokens, rowId] = h.writes[0];
  assert.strictEqual(rowId, '6', 'the write is addressed by the selected rowId');
  const tags = tokens.filter((token) => token && token.t === 'tag');
  assert.strictEqual(tags.length, 1, 'the hydrated stream keeps the target Tag');
  const tag = tags[0];
  const sourceToken = canonicalTagFor(sym);
  assert.ok(tag.nativeRef && tag.nativeRef.symbol,
    'hydration bound the DOM pill to a native source occurrence');
  assert.strictEqual(String(tag.nativeRef.symbol.output), '7',
    'the bound native identity comes from the source, not the DOM pill');
  assert.strictEqual(tag.nativeRef.sourceIndex, 0, 'the occurrence is the first source Tag coordinate');
  assert.strictEqual(tag.nativeRef.occurrence, 0);
  assert.strictEqual(tag.nativeRef.copyOfSource, undefined,
    'a real occurrence binding is not a copy');
  assert.strictEqual(tag.canonicalKey, sourceToken.canonicalKey,
    'the write projects the source Tag identity/attributes');
  assert.deepStrictEqual(tag.attrs.attributes, sourceToken.attrs.attributes,
    'attributes are projected from the source occurrence');
  assert.strictEqual(h.seg._dirty, false, 'a verified readback clears dirty');
  assert.strictEqual(h.seg._userEdited, false);
  assert.strictEqual(h.seg.tgt, '译文');
  assert.strictEqual(h.seg._serverTgt, '译文');
  assert.strictEqual(h.seg._hasTags, true);
  assert.deepStrictEqual(h.clearedDrafts, ['6'], 'a verified tag write clears the draft');
  assert.ok(h.toasts.includes('已保存当前段'), h.toasts);
}

async function tagWriteBindsRepeatedOccurrencesInOrderAndRejectsSwappedReadback() {
  const symA = tagSymbol('mq:rxt', '7', '${x}');
  const symB = tagSymbol('mq:rxt', '8', '${x}');
  const domTokens = [{ t: 'text', v: '译' }, domPillToken(symA), domPillToken(symB)];

  const ok = makeTagHarness({
    sourceSymbols: [symA, symB], domTokens,
    writeReply: { ok: true, value: { ok: true, direct: true, status: 'Edited', targetSymbols: [symA, symB] } },
  });
  const savedOk = await ok.api.saveCurrentSegment(false);
  assert.strictEqual(savedOk.ok, true, 'in-order readback of two occurrences verifies');
  const okTags = ok.writes[0][0].filter((token) => token && token.t === 'tag');
  assert.deepStrictEqual(okTags.map((tag) => String(tag.nativeRef.symbol.output)), ['7', '8'],
    'repeated DOM pills bind to the source occurrences in order');
  assert.deepStrictEqual(okTags.map((tag) => tag.nativeRef.occurrence), [0, 1]);
  assert.deepStrictEqual(okTags.map((tag) => tag.nativeRef.sourceIndex), [0, 1]);
  assert.ok(okTags.every((tag) => tag.nativeRef.copyOfSource === undefined),
    'the exact-count group binds real occurrences, not kind-level copies');

  // Readback that swaps the two occurrences must fail even on the direct path.
  const swapped = makeTagHarness({
    sourceSymbols: [symA, symB], domTokens,
    writeReply: { ok: true, value: { ok: true, direct: true, status: 'Edited', targetSymbols: [symB, symA] } },
  });
  const swappedResult = await swapped.api.saveCurrentSegment(false);
  assert.strictEqual(swappedResult.ok, false, 'swapped targetSymbols must fail verification');
  assert.strictEqual(swappedResult.stage, 'verify');
  assert.strictEqual(swappedResult.wrote, true, 'the PUT happened; only readback failed');
  assert.strictEqual(swapped.seg._dirty, true, 'swapped readback keeps dirty state');
  assert.strictEqual(swapped.seg._userEdited, true);
  assert.strictEqual(swapped.seg.tgt, '译文', 'swapped readback preserves local target content');
  assert.strictEqual(swapped.seg._serverTgt, '旧', 'swapped readback does not advance the server baseline');
  assert.strictEqual(swapped.seg._localWrittenTgt, undefined);
  assert.deepStrictEqual(swapped.clearedDrafts, [], 'swapped readback keeps the draft');
  assert.deepStrictEqual(swapped.renders, [], 'swapped readback does not rebuild/clear the editor');
  assert.deepStrictEqual(swapped.hitRefreshes, [], 'failed readback does not announce hits refresh');
  assert.deepStrictEqual(swapped.patchedStatuses, [], 'failed readback does not project list status');
  assert.ok(swapped.status.textContent.includes('Tag 校验失败')
    && swapped.status.textContent.includes('草稿已保留'), swapped.status.textContent);
  assert.ok(swapped.toasts.some((message) => message.includes('写回后的 Tag 校验失败')), swapped.toasts);

  // A repeated occurrence (first source Tag returned twice) must fail too.
  const repeated = makeTagHarness({
    sourceSymbols: [symA, symB], domTokens,
    writeReply: { ok: true, value: { ok: true, direct: true, status: 'Edited', targetSymbols: [symA, symA] } },
  });
  const repeatedResult = await repeated.api.saveCurrentSegment(false);
  assert.strictEqual(repeatedResult.ok, false, 'a repeated occurrence in targetSymbols must fail verification');
  assert.strictEqual(repeatedResult.stage, 'verify');
  assert.strictEqual(repeated.seg._dirty, true);
  assert.strictEqual(repeated.seg._userEdited, true);
  assert.strictEqual(repeated.seg.tgt, '译文');
  assert.strictEqual(repeated.seg._serverTgt, '旧');
  assert.deepStrictEqual(repeated.clearedDrafts, []);
}

async function tagWriteAllowsMissingNativeIdsOnlyForDirectReadback() {
  const sym = tagSymbol('mq:rxt', '7', '${x}');
  const domTokens = [{ t: 'text', v: '译' }, domPillToken(sym), { t: 'text', v: '文' }];
  const noIds = { ...sym, output: undefined, NumID: undefined };

  const direct = makeTagHarness({
    sourceSymbols: [sym], domTokens,
    writeReply: { ok: true, value: { ok: true, direct: true, status: 'Edited', targetSymbols: [noIds] } },
  });
  const directResult = await direct.api.saveCurrentSegment(false);
  assert.strictEqual(directResult.ok, true,
    'the direct row API may omit output/NumID while order, identity and attrs still match');
  assert.strictEqual(direct.seg._dirty, false);
  assert.strictEqual(direct.seg._userEdited, false);
  assert.deepStrictEqual(direct.clearedDrafts, ['6']);

  // The same symbol shape without direct:true must fail: a non-direct view
  // readback is expected to prove the native IDs it was given.
  const view = makeTagHarness({
    sourceSymbols: [sym], domTokens,
    writeReply: { ok: true, value: { ok: true, status: 'Edited', targetSymbols: [noIds] } },
  });
  const viewResult = await view.api.saveCurrentSegment(false);
  assert.strictEqual(viewResult.ok, false, 'non-direct readback that omits expected native IDs must fail');
  assert.strictEqual(viewResult.stage, 'verify');
  assert.strictEqual(viewResult.wrote, true);
  assert.strictEqual(view.seg._dirty, true, 'failed readback keeps the editable state dirty');
  assert.strictEqual(view.seg._userEdited, true);
  assert.strictEqual(view.seg.tgt, '译文', 'failed readback preserves the local target content');
  assert.strictEqual(view.seg._serverTgt, '旧', 'failed readback does not advance the server baseline');
  assert.strictEqual(view.seg._localWrittenTgt, undefined);
  assert.deepStrictEqual(view.clearedDrafts, [], 'failed readback keeps the draft');
  assert.deepStrictEqual(view.savedDrafts, []);
  assert.deepStrictEqual(view.renders, []);
  assert.ok(view.status.textContent.includes('Tag 校验失败')
    && view.status.textContent.includes('草稿已保留'), view.status.textContent);
  assert.ok(view.toasts.some((message) => message.includes('写回后的 Tag 校验失败')), view.toasts);
  assert.ok(view.toasts.every((message) => !message.includes('已保存当前段')), view.toasts);

  // Even the direct path must reject a wrong native identity.
  const wrong = makeTagHarness({
    sourceSymbols: [sym], domTokens,
    writeReply: { ok: true, value: { ok: true, direct: true, status: 'Edited', targetSymbols: [{ ...sym, output: '8' }] } },
  });
  const wrongResult = await wrong.api.saveCurrentSegment(false);
  assert.strictEqual(wrongResult.ok, false, 'direct readback still rejects a different native output');
  assert.strictEqual(wrongResult.stage, 'verify');
  assert.strictEqual(wrong.seg._dirty, true);
  assert.deepStrictEqual(wrong.clearedDrafts, []);
}

async function malformedTargetTagStopsBeforePutAndKeepsDraft() {
  const h = makeTagHarness({
    domTokens: [{ t: 'text', v: '译' }, { t: 'tag', name: '', display: '' }, { t: 'text', v: '文' }],
  });
  const result = await h.api.saveCurrentSegment(false);
  assert.strictEqual(result.ok, false, 'a target Tag with no resolvable identity cannot be written');
  assert.strictEqual(result.stage, 'tag-precheck');
  assert.strictEqual(result.wrote, false);
  assert.strictEqual(h.writes.length, 0, 'the malformed Tag stops before any rowId PUT');
  assert.strictEqual(h.seg._dirty, true, 'precheck failure keeps dirty state');
  assert.strictEqual(h.seg._userEdited, true);
  assert.strictEqual(h.seg.tgt, '译文', 'precheck failure preserves local content');
  assert.strictEqual(h.seg._serverTgt, '旧');
  assert.deepStrictEqual(h.clearedDrafts, [], 'precheck failure keeps the draft');
  assert.ok(h.status.textContent.includes('写回未发送') && h.status.textContent.includes('草稿已保留'),
    h.status.textContent);
  assert.ok(h.toasts.some((message) => message.includes('草稿已保留')), h.toasts);
  assert.ok(h.toasts.every((message) => !message.includes('已保存当前段')), h.toasts);
}

(async () => {
  await earlyConfirmFailureToastIsNotOverwritten();
  await confirmAckKeepsDraftUntilQuietWindowSettlement();
  await settlementCallbacksProjectOnlyVerifiedTerminalState();
  await confirmSettlementRestoresSavedSnapshotAndInvalidatesStaleRefresh();
  await confirmPendingRetainsDraftUntilTerminal();
  await serverWriteFailureKeepsLocalEdit();
  await writePolicyBlockDoesNotCallWrite();
  await failedConfirmDoesNotClaimConfirmed();
  await successfulSaveClearsDirtyOnlyAfterServerOk();
  await savingConfirmedRowProjectsServerStatusAndForcesRefresh();
  await confirmedAutoAdvanceDoesNotRebuildTheOldEditor();
  await confirmedLastRowDoesNotRebuildTheEditor();
  await cleanRowWithoutChangesDoesNotWrite();
  await confirmedRowTextChangeWritesWithoutUserEditedFlag();
  await emptyPrivateBaselineDoesNotCauseSpuriousConfirmWrite();
  await successfulConfirmAlsoRefreshesHits();
  await newerEditCancelsConfirmAutoAdvance();
  await nestedEditorStateFlagsFeedWritePolicy();
  await bridgeNotReadyFailsClosedForAllWritePaths();
  await unsupportedAdapterSchemaFailsClosedEvenWhenReady();
  await healthyBridgeStateAllowsWritesAndRejectFlow();
  await recoveredBridgeAllowsRetainedEditToWrite();
  await staleWriteDoesNotOverwriteNewerLocalEdit();
  await saveIsSingleFlightForSameDocumentRow();
  await tagWriteHydratesDomPillToSourceOccurrenceAndVerifiesReadback();
  await tagWriteBindsRepeatedOccurrencesInOrderAndRejectsSwappedReadback();
  await tagWriteAllowsMissingNativeIdsOnlyForDirectReadback();
  await malformedTargetTagStopsBeforePutAndKeepsDraft();
  console.log('WRITE_FLOW_GUARDS_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
