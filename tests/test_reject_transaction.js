// ADR-0019 / P0 regression: reject must be a save-then-reject transaction.
// A failed save must never send reject; reject uses the explicit rowId and
// waits for its real row-action-result before projecting rejected.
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
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function normalizeStatus(status) {
  const low = String(status || "").toLowerCase();
  if (low === "reviewer2") return "reviewer2";
  if (low === "reviewer1") return "reviewer1";
  if (low === "confirmed") return "confirmed";
  if (low === "rejected") return "rejected";
  if (low === "edited") return "edited";
  return low;
}

function makeHarness(options) {
  const opts = options || {};
  const seg = Object.assign({
    no: 7, key: "6", tgt: "old", tgtLines: ["old"], status: "confirmed",
    _serverTgt: "old", _dirty: true, _userEdited: true, _draftRestored: false,
    _detailLoaded: true, _localEditSeq: 0, locked: false,
  }, opts.segment || {});
  const segments = [seg];
  const state = { current: 0, currentLine: 0 };
  const status = { textContent: "" };
  const toasts = [];
  const clearedDrafts = [];
  const writes = [];
  const rejects = [];
  const decisions = [];
  const clearedWatchdogs = [];
  const downgrade = new Set();
  const detailCache = new Map();
  const patchedStatuses = [];
  const renders = [];
  const selected = [];
  const host = {
    invokeEngineApi: async (name, args) => {
      if (name === "editorState") return { ok: true, value: { tracking: false, readOnly: false } };
      if (name === "writeSegment") {
        writes.push(args);
        return opts.writeReply || { ok: true, value: { ok: true, targetSymbols: [], status: "Edited" } };
      }
      if (name === "rejectSegment") {
        rejects.push(args);
        return opts.rejectReply || {
          ok: true, value: { ok: true, pending: true, rowNo: seg.no, rowId: seg.key },
        };
      }
      if (name === "refreshRowCacheByRow" || name === "activateRow") return { ok: true, value: { ok: true } };
      throw new Error("unexpected engine API " + name);
    },
    sidecar: {
      call: async (name, args) => {
        assert.strictEqual(name, "write.decide");
        decisions.push(args);
        if (opts.decisionFor) return opts.decisionFor(args);
        return ALLOWED;
      },
    },
  };
  context.serapiHost = host;
  const api = context.window.SerapiWriteBack.create({
    document: {}, $: (selector) => (selector === "#statusNote" ? status : {}),
    state, i18nText: (key, params, fallback) => fallback || key,
    toast: (message) => toasts.push(String(message)),
    toastError: (error) => String(error && (error.message || error) || ""),
    isProjectNewlineToken: () => false, renderEditor: (target) => renders.push(target),
    selectSegment: (no, sourceName) => selected.push([no, sourceName]), sourceTokensFromRuns: () => [],
    clearDraft: (target) => clearedDrafts.push(target.key),
    autosaveNote: () => null,
    buildTargetTokensFromDom: () => [{ t: "text", v: "new" }],
    tokensToRuns: (tokens) => tokens,
    patchSegmentListRow: (target) => { patchedStatuses.push([target.no, target.status]); },
    normalizeStatus,
    refreshHitsAfterAction: () => {}, refreshNativeProgress: async () => {},
    noteFilterStatusChange: () => {}, patchFilterCorpusRow: () => {},
    nextVisibleSegmentFrom: () => null,
    adjacentVisibleSegment: () => opts.nextVisible || null,
    refreshVisibleStatuses: async () => {},
    scheduleStatusSync: () => {}, armConfirmWatchdog: () => {},
    clearConfirmWatchdog: (key) => clearedWatchdogs.push(String(key)),
    traceStatusSources: () => {}, canUseFreshStatuses: async () => true,
    statusAuthority: { begin: () => "status-op", clear: () => {} },
    tagWritePlan: { write: (tokens) => tokens },
    getEngineRefreshQuietUntil: () => 0, setEngineRefreshQuietUntil: () => {},
    getWorkspaceSource: () => "engine-listRows",
    getSegmentDetailCache: () => detailCache,
    getStatusDowngradeAllowed: () => downgrade,
    getSegments: () => segments, cleanTargetLines: () => opts.cleanLines || ["new"],
  });
  return {
    api, seg, status, toasts, clearedDrafts, writes, rejects, decisions,
    clearedWatchdogs, patchedStatuses, renders, selected,
  };
}

async function failuresOf(kind) {
  const h = kind === "write"
    ? makeHarness({ writeReply: { ok: true, value: { ok: false, err: "server down" } } })
    : kind === "policy"
      ? makeHarness({
        decisionFor: (args) => args.intent === "save"
          ? { ok: true, result: { ok: true, allowed: false, reason: "锁定：禁止写回" } }
          : ALLOWED,
      })
      : makeHarness({
        decisionFor: (args) => args.intent === "reject"
          ? { ok: true, result: { ok: true, allowed: false, reason: "只读：禁止拒绝" } }
          : ALLOWED,
      });
  const result = await h.api.rejectCurrentSegment();
  assert.strictEqual(result.ok, false, kind + ": reject transaction must not succeed");
  assert.strictEqual(h.seg.status === "rejected", false,
    kind + ": a failed/blocked prerequisite must never project rejected");
  assert.ok(h.clearedWatchdogs.includes("6"),
    kind + ": the newer reject action must supersede the old confirm watchdog");
  if (kind === "write") {
    assert.strictEqual(h.rejects.length, 0, "write failure must send zero reject requests");
    assert.strictEqual(h.seg._dirty, true, "failed write keeps dirty local content");
    assert.strictEqual(h.seg._userEdited, true, "failed write keeps local edits");
  } else if (kind === "policy") {
    assert.strictEqual(h.writes.length, 0, "save policy denial sends zero PUT");
    assert.strictEqual(h.rejects.length, 0, "save policy denial sends zero reject");
    assert.strictEqual(h.seg._dirty, true, "blocked save keeps dirty local content");
  } else {
    assert.strictEqual(h.writes.length, 1, "the dirty row was written first");
    assert.strictEqual(h.rejects.length, 0, "reject policy denial sends zero reject");
    assert.strictEqual(h.seg._dirty, false, "successful save leaves the content saved");
    assert.deepStrictEqual(h.decisions.map((item) => item.intent), ["save", "reject"],
      "both write and reject go through WritePolicy");
  }
}

async function successWaitsForRealRejectAck() {
  const h = makeHarness({ nextVisible: { no: 8 } });
  const pending = h.api.rejectCurrentSegment();
  await tick();
  assert.strictEqual(h.writes.length, 1, "dirty reject saves first");
  assert.strictEqual(h.rejects.length, 1, "reject follows the successful save");
  assert.strictEqual(h.rejects[0][0], 7, "reject carries the row number");
  assert.strictEqual(String(h.rejects[0][1]), "6", "reject uses the explicit write rowId");
  assert.ok(h.rejects[0][2] !== undefined && h.rejects[0][2] !== null,
    "reject carries a request token");
  assert.strictEqual(h.seg._dirty, false, "successful write is already saved");
  assert.notStrictEqual(h.seg.status, "rejected",
    "bridge acceptance is not a server reject result");
  assert.ok(h.seg._rejecting, "the row remains in the reject pending state");
  assert.deepStrictEqual(h.decisions.map((item) => item.intent), ["save", "reject"]);
  assert.ok(h.clearedWatchdogs.includes("6"), "reject supersedes old confirm watchdog");

  const again = await h.api.rejectCurrentSegment();
  assert.strictEqual(again.pending, true, "duplicate Shift+Enter while pending is ignored");
  assert.strictEqual(h.writes.length, 1, "duplicate shortcut sends no second PUT");
  assert.strictEqual(h.rejects.length, 1, "duplicate shortcut sends no second reject");

  const stale = h.api.handleRowActionResult({
    ok: true, action: "reject", rowNo: 7, rowId: "6",
    requestId: String(h.rejects[0][2]) + "-old",
    status: "Rejected", mappedStatus: "rejected",
  });
  assert.strictEqual(stale, true, "a stale attempt for this row is consumed, not applied");
  assert.notStrictEqual(h.seg.status, "rejected", "stale ack cannot settle the current attempt");

  const handled = h.api.handleRowActionResult({
    ok: true, action: "reject", rowNo: 7, rowId: "6",
    requestId: String(h.rejects[0][2]),
    status: "Rejected", mappedStatus: "rejected",
  });
  assert.strictEqual(handled, true);
  const result = await pending;
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.rejected, true);
  assert.strictEqual(h.seg.status, "rejected");
  assert.strictEqual(h.seg._dirty, false);
  assert.strictEqual(h.seg._userEdited, false);
  assert.strictEqual(h.seg._rejecting, undefined, "pending flag is cleared after settlement");
  assert.deepStrictEqual(h.selected, [[8, "auto-advance"]], "reject advances only after the real ack");
  assert.ok(h.toasts.includes("已拒绝当前段"));
}

async function rejectFailureDoesNotLookRejected() {
  const h = makeHarness({ nextVisible: { no: 8 } });
  const pending = h.api.rejectCurrentSegment();
  await tick();
  assert.strictEqual(h.rejects.length, 1);
  h.api.handleRowActionResult({
    ok: false, action: "reject", rowNo: 7, rowId: "6",
    requestId: String(h.rejects[0][2]), err: "server refused reject",
  });
  const result = await pending;
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.saved, true, "the write itself did succeed");
  assert.notStrictEqual(h.seg.status, "rejected",
    "a failed reject must not project rejected even when the text was saved");
  assert.strictEqual(h.seg._dirty, false, "saved text stays saved for retry");
  assert.strictEqual(h.seg._rejecting, undefined);
  assert.deepStrictEqual(h.selected, [], "failed reject does not auto-advance");
  assert.ok(h.toasts.some((message) => message.includes("正文已保存") &&
    message.includes("拒绝未成功")), h.toasts);
}

async function newerLocalEditsSurviveLateRejectAck() {
  const h = makeHarness({ nextVisible: { no: 8 } });
  const pending = h.api.rejectCurrentSegment();
  await tick();
  assert.strictEqual(h.rejects.length, 1);
  h.seg._dirty = true;
  h.seg._userEdited = true;
  h.seg._localEditSeq = (h.seg._localEditSeq || 0) + 1;
  h.api.handleRowActionResult({
    ok: true, action: "reject", rowNo: 7, rowId: "6",
    requestId: String(h.rejects[0][2]),
    status: "Rejected", mappedStatus: "rejected",
  });
  const result = await pending;
  assert.strictEqual(result.keptNewerEdits, true);
  assert.strictEqual(h.seg.status, "rejected", "the saved snapshot was rejected on the server");
  assert.strictEqual(h.seg._dirty, true, "newer unsaved local edits stay dirty");
  assert.strictEqual(h.seg._userEdited, true, "newer unsaved local edits stay protected");
  assert.ok(h.seg._rejecting === undefined, "pending cleared");
  assert.deepStrictEqual(h.selected, [], "newer edits must prevent auto-advance");
  assert.ok(h.toasts.some((message) => message.includes("之后的修改尚未保存")), h.toasts);
}

async function staleDirtyRefreshDuringRejectKeepsSavedSnapshot() {
  const h = makeHarness({ nextVisible: { no: 8 } });
  const pending = h.api.rejectCurrentSegment();
  await tick();
  assert.strictEqual(h.rejects.length, 1);
  const savedSeq = h.seg._localEditSeq;
  assert.strictEqual(h.seg.tgt, "new", "save wrote the edited text");
  // Simulate a stale detail/list refresh landing while reject waits for the
  // server acknowledgment: old text plus dirty flags, but no local edit event.
  h.seg.tgt = "old";
  h.seg.tgtLines = ["old"];
  h.seg.tgtRuns = [{ t: "text", v: "old" }];
  h.seg._serverTgt = "old";
  h.seg._localWrittenTgt = undefined;
  h.seg._dirty = true;
  h.seg._userEdited = true;
  h.seg._localEditSeq = savedSeq;
  h.api.handleRowActionResult({
    ok: true, action: "reject", rowNo: 7, rowId: "6",
    requestId: String(h.rejects[0][2]),
    status: "Rejected", mappedStatus: "rejected",
  });
  const result = await pending;
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.keptNewerEdits, undefined,
    "stale flags without a new edit must not be treated as newer local edits");
  assert.strictEqual(h.seg.status, "rejected");
  assert.strictEqual(h.seg.tgt, "new", "reject settles on the saved edited text");
  assert.deepStrictEqual(h.seg.tgtLines, ["new"]);
  assert.strictEqual(h.seg._dirty, false, "stale draft badge is cleared");
  assert.strictEqual(h.seg._userEdited, false);
  assert.strictEqual(h.seg._localWrittenTgt, "new",
    "saved text keeps write authority against later stale refreshes");
  assert.deepStrictEqual(h.selected, [[8, "auto-advance"]]);
}

async function structuredSaveResultAndWatchdogSupersede() {
  const h = makeHarness({
    cleanLines: ["old"],
    segment: { _dirty: false, _userEdited: false, _serverTgt: "old" },
  });
  const same = await h.api.saveCurrentSegment(false);
  assert.deepStrictEqual(
    { ok: same.ok, wrote: same.wrote, unchanged: same.unchanged },
    { ok: true, wrote: false, unchanged: true },
    "a clean save returns an explicit unchanged result instead of undefined",
  );
  assert.strictEqual(h.writes.length, 0);
  assert.ok(h.clearedWatchdogs.includes("6"),
    "an explicit save after confirm supersedes that confirm watchdog");

  const bad = makeHarness({ writeReply: { ok: true, value: { ok: false, err: "server down" } } });
  const failed = await bad.api.saveCurrentSegment(false);
  assert.strictEqual(failed.ok, false);
  assert.strictEqual(failed.stage, "write");
  assert.strictEqual(failed.wrote, false);
  assert.ok(failed.reason.includes("server down"));
}

(async () => {
  await failuresOf("write");
  await failuresOf("policy");
  await failuresOf("reject-policy");
  await successWaitsForRealRejectAck();
  await rejectFailureDoesNotLookRejected();
  await newerLocalEditsSurviveLateRejectAck();
  await staleDirtyRefreshDuringRejectKeepsSavedSnapshot();
  await structuredSaveResultAndWatchdogSupersede();
  console.log("REJECT_TRANSACTION_TEST: PASS (ADR-0019 save-before-reject)");
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
