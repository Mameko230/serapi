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
  const decisions = [];
  const downgrade = new Set();
  const detailCache = new Map();
  const refreshCalls = [];
  const patchedStatuses = [];
  const renders = [];
  const selected = [];
  const settlementCalls = [];
  const hitRefreshes = [];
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
  const api = context.window.SerapiWriteBack.create({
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
    scheduleStatusSync: () => {}, armConfirmWatchdog: () => {},
    armConfirmSettlement: (target, expectedText, localSeq, mappedStatus, rawStatus) => {
      settlementCalls.push({ target, expectedText, localSeq, mappedStatus, rawStatus });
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
  });
  return { api, seg, status, toasts, clearedDrafts, savedDrafts, writes, confirms, decisions, downgrade, refreshCalls, patchedStatuses, renders, selected, settlementCalls, hitRefreshes };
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

(async () => {
  await earlyConfirmFailureToastIsNotOverwritten();
  await confirmAckKeepsDraftUntilQuietWindowSettlement();
  await settlementCallbacksProjectOnlyVerifiedTerminalState();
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
  await staleWriteDoesNotOverwriteNewerLocalEdit();
  await saveIsSingleFlightForSameDocumentRow();
  console.log('WRITE_FLOW_GUARDS_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
