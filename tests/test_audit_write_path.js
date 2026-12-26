// Audit guards for the write/confirm transaction path (2026-12-26 hardening).
// These exercise the real write-back/status-authority modules through the
// public create(deps) entry and a fake only at the host boundary. Synthetic
// row ids/text only; no real memoQ data.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, JSON, Array, Object, String, Number, Math, Promise,
  setTimeout, clearTimeout, Date, Map, Set, URL,
  document: { querySelector: () => null },
};
context.window = context;
vm.createContext(context);
for (const file of ['status-authority.js', 'write-back.js']) {
  // AUDIT_WRITE_BACK_PATH is an evidence-only hook used to re-run the same
  // cases against the pre-fix module while recording red/green proof.
  const source = file === 'write-back.js' && process.env.AUDIT_WRITE_BACK_PATH
    ? process.env.AUDIT_WRITE_BACK_PATH
    : path.join(__dirname, '..', 'electron', 'workspace', file);
  vm.runInContext(fs.readFileSync(source, 'utf8'), context, { filename: file });
}

const ALLOWED = { ok: true, result: { ok: true, allowed: true } };

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(description, check) {
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    if (check()) return;
    await sleep(2);
  }
  throw new Error('timeout: ' + description);
}

function rankOf(status) {
  return ({ untranslated: 0, draft: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 }[String(status || '')] ?? 0);
}

function makeWriteHarness(options) {
  const opts = options || {};
  const segs = opts.segments || [
    {
      no: 1, key: 'k1', tgt: 'old', tgtLines: ['old'], status: 'edited',
      _serverTgt: 'old', _dirty: true, _userEdited: true, _draftRestored: false,
      _detailLoaded: true, _localEditSeq: 1, locked: false,
    },
    {
      no: 2, key: 'k2', tgt: 'other', tgtLines: ['other'], status: 'edited',
      _serverTgt: 'other', _dirty: false, _userEdited: false, _detailLoaded: true,
      _localEditSeq: 0, locked: false,
    },
  ];
  const state = { current: 0, currentLine: 0 };
  const note = { textContent: '' };
  const targetState = { textContent: '' };
  const toasts = [];
  const clearedDrafts = [];
  const savedDrafts = [];
  const writes = [];
  const confirms = [];
  const decisions = [];
  const downgrade = new Set();
  const detailCache = new Map();
  const refreshCalls = [];
  const patched = [];
  const renders = [];
  const selected = [];
  const settlementCalls = [];
  const watchdogCalls = [];
  const clearedWatchdogs = [];
  const hitRefreshes = [];
  let engineQuietUntil = 0;
  let now = 1000;
  const authority = context.window.SerapiStatusAuthority.create({ now: () => now });
  const host = {
    invokeEngineApi: async (name, args) => {
      if (name === 'editorState') {
        return opts.editorStateReply || { ok: true, value: { tracking: false, readOnly: false } };
      }
      if (name === 'writeSegment') {
        writes.push(args);
        return typeof opts.writeReply === 'function' ? opts.writeReply(args) : (opts.writeReply || { ok: true, value: { ok: true, targetSymbols: [], status: 'Edited' } });
      }
      if (name === 'confirmSegment') {
        confirms.push(args);
        return typeof opts.confirmReply === 'function' ? opts.confirmReply(args) : (opts.confirmReply || { ok: true, value: { ok: true, rowId: args[1] } });
      }
      if (name === 'refreshRowCacheByRow') return { ok: true, value: { ok: true } };
      if (name === 'refreshNativeProgress') return { ok: true, value: { ok: true } };
      throw new Error('unexpected engine API ' + name);
    },
    sidecar: {
      call: async (name) => {
        assert.strictEqual(name, 'write.decide');
        decisions.push(true);
        return ALLOWED;
      },
    },
  };
  context.serapiHost = host;
  const deps = {
    document: {},
    $: (selector) => (selector === '#statusNote' ? note : selector === '#targetState' ? targetState : { textContent: '' }),
    state,
    i18nText: (key, params, fallback) => fallback || key,
    toast: (message) => toasts.push(String(message)),
    toastError: (error) => String(error && (error.message || error) || ''),
    isProjectNewlineToken: () => false,
    renderEditor: (target) => renders.push(target.key),
    selectSegment: (no, sourceName) => selected.push([no, sourceName]),
    sourceTokensFromRuns: () => [],
    clearDraft: (target) => clearedDrafts.push(target.key),
    saveDraft: (target, lines, tokens) => { savedDrafts.push({ key: target.key, lines: lines.slice(), tokens }); return true; },
    autosaveNote: () => null,
    buildTargetTokensFromDom: () => (opts.domTokens || [{ t: 'text', v: 'new' }]).map((token) => Object.assign({}, token)),
    tokensToRuns: (tokens) => tokens,
    normalizeStatus: (status) => {
      const low = String(status || '').toLowerCase();
      return (low === 'reviewer2' || low === 'proofread') ? 'reviewer2'
        : low === 'reviewer1' ? 'reviewer1'
          : low === 'confirmed' ? 'confirmed'
            : (low === 'edited' || low === 'partiallyedited') ? 'edited' : low;
    },
    patchSegmentListRow: (target) => patched.push([target.no, target.status]),
    statusLabel: (value) => String(value || ''),
    refreshHitsAfterAction: (target, reason, delay) => hitRefreshes.push([target && target.no, reason, delay]),
    refreshNativeProgress: async () => {},
    noteFilterStatusChange: () => {},
    patchFilterCorpusRow: () => {},
    nextVisibleSegmentFrom: () => opts.nextVisible || null,
    adjacentVisibleSegment: () => opts.adjacent || null,
    refreshVisibleStatuses: async (force) => { refreshCalls.push(!!force); },
    scheduleStatusSync: () => {},
    armConfirmWatchdog: (target, expectedText, localSeq) => { watchdogCalls.push({ key: target.key, expectedText, localSeq }); },
    armConfirmSettlement: (target, expectedText, localSeq, mappedStatus, rawStatus) => {
      settlementCalls.push({ key: target.key, expectedText, localSeq, mappedStatus, rawStatus });
      return !!opts.settlementArmed;
    },
    clearConfirmWatchdog: (key) => { clearedWatchdogs.push(String(key)); },
    traceStatusSources: () => {},
    canUseFreshStatuses: async () => !!opts.freshStatuses,
    statusAuthority: authority,
    tagWritePlan: { write: (tokens) => tokens },
    getEngineRefreshQuietUntil: () => engineQuietUntil,
    setEngineRefreshQuietUntil: (value) => { engineQuietUntil = Number(value) || 0; },
    getWorkspaceSource: () => 'engine-listRows',
    getSegmentDetailCache: () => detailCache,
    getStatusDowngradeAllowed: () => downgrade,
    getSegments: () => segs,
    getDocumentGeneration: () => Number(opts.generation) || 0,
    getBridgeStatus: () => ({ state: 'ready', adapterSchema: 1 }),
    cleanTargetLines: () => (opts.cleanLines || ['new']).slice(),
  };
  Object.assign(deps, opts.deps || {});
  const api = context.window.SerapiWriteBack.create(deps);
  return {
    api, opts, segs, seg: segs[0], state, note, targetState, toasts, clearedDrafts, savedDrafts,
    writes, confirms, decisions, downgrade, refreshCalls, patched, renders, selected,
    settlementCalls, watchdogCalls, clearedWatchdogs, hitRefreshes, authority,
    advance(ms) { now += Number(ms) || 0; },
  };
}

// ---------------------------------------------------------------- F1: row switch during save
async function successfulSaveSurvivesLeavingTheRow() {
  const gate = deferred();
  const h = makeWriteHarness({ writeReply: () => gate.promise });
  const pending = h.api.saveCurrentSegment(false);
  await waitFor('write request in flight', () => h.writes.length === 1);
  // The user clicks another row while the PUT is in flight. No newer edit was
  // made for the saved row; its text equals the snapshot that is being written.
  h.state.current = 1;
  h.note.textContent = 'row-2-note';
  h.targetState.textContent = 'row-2-target-state';
  gate.resolve({ ok: true, value: { ok: true, targetSymbols: [], status: 'Edited' } });
  const result = await pending;
  assert.strictEqual(result.ok, true, 'the PUT succeeded; a row switch is not a superseding edit: ' + JSON.stringify(result));
  assert.strictEqual(result.wrote, true);
  assert.ok(!result.stale, 'leaving the row must not turn a completed write into a stale failure');
  assert.strictEqual(h.seg._dirty, false, 'saved row must drop its dirty flag even when it is no longer active');
  assert.strictEqual(h.seg._userEdited, false, 'saved row must drop _userEdited');
  assert.deepStrictEqual(h.clearedDrafts, ['k1'], 'the persisted draft for the saved snapshot is cleared once');
  assert.strictEqual(h.seg.status, 'edited', 'the PUT status is projected on the saved row');
  assert.ok(h.patched.some(([no, status]) => no === 1 && status === 'edited'), 'the saved row is patched in the list');
  assert.strictEqual(h.renders.length, 0, 'the inactive row must not be re-rendered into the editor');
  assert.strictEqual(h.note.textContent, 'row-2-note', 'the note of the now-active row is not overwritten by the inactive save');
  assert.strictEqual(h.targetState.textContent, 'row-2-target-state', 'the target state of the now-active row is untouched');
}

async function successfulConfirmSurvivesLeavingTheRow() {
  const gate = deferred();
  const h = makeWriteHarness({ settlementArmed: true, confirmReply: () => gate.promise });
  const pending = h.api.saveCurrentSegment(true);
  await waitFor('confirm request in flight', () => h.confirms.length === 1);
  assert.strictEqual(h.note.textContent, '', 'no note before confirmation resolves');
  h.state.current = 1;
  h.note.textContent = 'row-2-note';
  gate.resolve({ ok: true, value: { ok: true, rowId: 'k1' } });
  const result = await pending;
  assert.strictEqual(result.ok, true, 'the confirm request was accepted: ' + JSON.stringify(result));
  assert.strictEqual(result.pendingConfirm, true);
  assert.strictEqual(h.seg._confirmSettling, true, 'the confirmed row keeps its pending-verification badge');
  assert.strictEqual(h.seg._dirty, true, 'draft protection stays until the coordinator settles');
  assert.ok(h.confirms[0][2], 'the confirm carried a request token');
  assert.strictEqual(h.watchdogCalls.length, 1, 'the confirmation watchdog is armed for the row');
  assert.strictEqual(h.note.textContent, 'row-2-note', 'the active row note is not overwritten by the background confirm');
  assert.strictEqual(h.renders.length, 0, 'the old row is not rendered over the active editor');

  // The bridge ack is matched to the transaction token even though the row is
  // no longer active, so the confirmation still enters verification/settlement.
  const requestId = h.confirms[0][2];
  const handled = h.api.handleRowActionResult({
    action: 'confirm', ok: true, rowId: 'k1', requestId,
    status: 'proofread', mappedStatus: 'reviewer2',
  });
  assert.strictEqual(handled, true, 'the ack for the registered confirm transaction is consumed');
  assert.strictEqual(h.settlementCalls.length, 1, 'the ack arms settlement for the inactive row');
  assert.strictEqual(h.settlementCalls[0].key, 'k1');
  assert.strictEqual(h.seg._confirmSettling, true, 'still waiting for the settlement readback');
  assert.strictEqual(h.seg._dirty, true, 'the draft is not released by the ack alone');

  const seq = h.seg._localEditSeq;
  h.api.handleConfirmSettled({ seg: h.seg, status: 'reviewer2', localSeq: seq });
  assert.strictEqual(h.seg.status, 'reviewer2');
  assert.strictEqual(h.seg._dirty, false, 'verified settlement releases the saved row');
  assert.deepStrictEqual(h.clearedDrafts, ['k1'], 'verified settlement clears the draft exactly once');
  assert.strictEqual(h.note.textContent, 'row-2-note', 'settlement for the inactive row keeps the active note');
}

// ---------------------------------------------------------------- F2: superseded confirm acks
async function supersededConfirmAckCannotClobberNewerTransaction() {
  const h = makeWriteHarness({ settlementArmed: true });
  const first = await h.api.saveCurrentSegment(true);
  assert.strictEqual(first.ok, true);
  const req1 = h.confirms[0][2];
  assert.ok(req1);
  assert.strictEqual(h.seg._confirmSettling, true);

  // A newer edit + confirm supersedes the first request while its ack is late.
  h.seg._localEditSeq += 1;
  h.seg._dirty = true;
  h.seg._userEdited = true;
  h.seg.tgt = 'newer';
  h.seg.tgtLines = ['newer'];
  h.opts.cleanLines = ['newer'];
  h.opts.domTokens = [{ t: 'text', v: 'newer' }];
  const second = await h.api.saveCurrentSegment(true);
  assert.strictEqual(second.ok, true);
  const req2 = h.confirms[1][2];
  assert.ok(req2 && req2 !== req1, 'each confirm attempt has its own token');
  assert.strictEqual(h.seg._confirmRequestId, req2);
  assert.strictEqual(h.seg._confirmSettling, true);
  const seqAfterSecond = h.seg._localEditSeq;
  const settlementsBefore = h.settlementCalls.length;
  const activePin = h.authority.get('k1');
  assert.ok(activePin && activePin.operation === 'confirm', 'the current confirm owns a protection pin');

  // Late success ack of the first (superseded) attempt: must not project its
  // old status, pin the row, or clear the newer pending marker.
  const handledOldOk = h.api.handleRowActionResult({
    action: 'confirm', ok: true, rowId: 'k1', requestId: req1,
    status: 'proofread', mappedStatus: 'reviewer2',
  });
  assert.strictEqual(handledOldOk, true, 'the late ack is consumed (and dropped) by the transaction owner');
  assert.strictEqual(h.seg.status, 'edited', 'a superseded ack must not project its old confirmed status onto the newer content');
  assert.strictEqual(h.seg._confirmSettling, true, 'the newer confirmation keeps its pending badge');
  assert.strictEqual(h.seg._confirmRequestId, req2, 'the newer request token stays authoritative');
  assert.strictEqual(h.settlementCalls.length, settlementsBefore, 'no settlement is armed for the superseded attempt');
  assert.strictEqual(h.authority.get('k1'), activePin, 'the superseded ack does not replace the current confirm pin');

  // The current request's ack still works end-to-end.
  const handledNew = h.api.handleRowActionResult({
    action: 'confirm', ok: true, rowId: 'k1', requestId: req2,
    status: 'proofread', mappedStatus: 'reviewer2',
  });
  assert.strictEqual(handledNew, true);
  assert.strictEqual(h.seg.status, 'reviewer2');
  assert.strictEqual(h.settlementCalls.length, settlementsBefore + 1, 'the current ack arms settlement');
  assert.strictEqual(h.settlementCalls[h.settlementCalls.length - 1].localSeq, seqAfterSecond);
  assert.strictEqual(h.seg._confirmSettling, true, 'settlement is still pending after the ack');

  // A late *pending* ack of the first attempt must not clear the newer pending
  // badge nor replace the current pin with a 30 s "confirmed" one.
  const p = makeWriteHarness({ settlementArmed: true });
  await p.api.saveCurrentSegment(true);
  const pReq1 = p.confirms[0][2];
  p.seg._localEditSeq += 1;
  p.seg._dirty = true;
  p.seg._userEdited = true;
  p.seg.tgt = 'newer';
  p.seg.tgtLines = ['newer'];
  p.opts.cleanLines = ['newer'];
  p.opts.domTokens = [{ t: 'text', v: 'newer' }];
  await p.api.saveCurrentSegment(true);
  const pReq2 = p.confirms[1][2];
  const pPin = p.authority.get('k1');
  assert.strictEqual(p.seg._confirmSettling, true);
  const handledOldPending = p.api.handleRowActionResult({
    action: 'confirm', pending: true, ok: false, rowId: 'k1', requestId: pReq1, status: 'edited',
  });
  assert.strictEqual(handledOldPending, true, 'the superseded pending ack is consumed and dropped');
  assert.strictEqual(p.seg.status, 'edited', 'the superseded pending ack does not flip the status');
  assert.strictEqual(p.seg._confirmSettling, true, 'a superseded pending ack cannot clear the newer pending marker');
  assert.strictEqual(p.seg._confirmRequestId, pReq2);
  assert.strictEqual(p.authority.get('k1'), pPin, 'a superseded pending ack cannot replace the current pin with a 30 s one');
}

async function lateConfirmAckAfterNewerEditKeepsNewerStatus() {
  const h = makeWriteHarness({ settlementArmed: true });
  const first = await h.api.saveCurrentSegment(true);
  assert.strictEqual(first.ok, true);
  const req = h.confirms[0][2];
  const editSeq = h.seg._localEditSeq;
  // User types again before the ack arrives (editor-input bumps the seq, marks
  // dirty and clears the pending marker).
  h.seg._localEditSeq = editSeq + 1;
  h.seg._dirty = true;
  h.seg._userEdited = true;
  delete h.seg._confirmSettling;
  const pinBefore = h.authority.get('k1');
  assert.ok(pinBefore, 'the confirm protection pin is still active');
  const handled = h.api.handleRowActionResult({
    action: 'confirm', ok: true, rowId: 'k1', requestId: req,
    status: 'proofread', mappedStatus: 'reviewer2',
  });
  assert.strictEqual(handled, true);
  assert.strictEqual(h.seg.status, 'edited', 'an ack for the older snapshot must not claim the newer unsaved text is R2');
  assert.strictEqual(h.seg._dirty, true, 'newer local edits stay protected');
  assert.strictEqual(h.seg._userEdited, true);
  assert.deepStrictEqual(h.clearedDrafts, [], 'the newer draft is not deleted');
  assert.strictEqual(h.settlementCalls.length, 0, 'no settlement is armed for content that no longer matches the saved snapshot');
  assert.strictEqual(h.authority.get('k1'), pinBefore, 'the stale ack does not replace the current confirm pin');
}

// ---------------------------------------------------------------- runner
// Optional AUDIT_WRITE_ONLY=<case> to run one case while bisecting; the
// default runner always covers every case.
const CASES = [
  ['save-row-switch', successfulSaveSurvivesLeavingTheRow],
  ['confirm-row-switch', successfulConfirmSurvivesLeavingTheRow],
  ['superseded-ack', supersededConfirmAckCannotClobberNewerTransaction],
  ['late-ack-newer-edit', lateConfirmAckAfterNewerEditKeepsNewerStatus],
];
(async () => {
  const only = String(process.env.AUDIT_WRITE_ONLY || '');
  for (const [name, fn] of CASES) {
    if (only && only !== name) continue;
    await fn();
  }
  console.log('AUDIT_WRITE_PATH_TEST: PASS (row-switch write/confirm closure + superseded ack guards)');
})().catch((error) => {
  console.error(error && (error.stack || error));
  process.exitCode = 1;
});
