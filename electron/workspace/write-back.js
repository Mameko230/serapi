// write-back.js —— app.js 拆分第六批c：写回流程（纯移动，零行为变化，P0 相邻）
window.SerapiWriteBack = (() => {
  'use strict';
  function create(deps) {
    const {
    document,
    $,
    state,
    i18nText,
    toast,
    toastError,
    isProjectNewlineToken,
    renderEditor,
    selectSegment,
    sourceTokensFromRuns,
    clearDraft,
    saveDraft,
    renderSegmentList,
    statusLabel,
    targetStateText,
    autosaveNote,
    buildTargetTokensFromDom,
    tokensToRuns,
    normalizeStatus,
    patchSegmentListRow,
    refreshHitsAfterAction,
    refreshNativeProgress,
    noteFilterStatusChange,
    patchFilterCorpusRow,
    nextVisibleSegmentFrom,
    adjacentVisibleSegment,
    refreshVisibleStatuses,
    scheduleStatusSync,
    armConfirmWatchdog,
    armConfirmSettlement,
    clearConfirmWatchdog,
    traceStatusSources,
    canUseFreshStatuses,
    statusAuthority,
    tagWritePlan,
    getEngineRefreshQuietUntil,
    setEngineRefreshQuietUntil,
    getWorkspaceSource,
    getSegmentDetailCache,
    getStatusDowngradeAllowed,
    getSegments,
    getDocumentGeneration,
    getBridgeStatus,
    refreshInlineAssistRow,
    cleanTargetLines,
    } = deps;
let saveAttemptSeq = 0;
const saveInFlight = new Map();
const rejectPendingOperations = new Set();
function writeGeneration() {
  return typeof getDocumentGeneration === "function" ? Number(getDocumentGeneration()) || 0 : 0;
}
function snapshotStillCurrent(seg, generation, editSeq) {
  // E406: "still current" is about the saved content version, not about which
  // row is on screen. Leaving the row while a PUT/confirm is in flight is not a
  // superseding edit: the server accepted this snapshot, so the row must still
  // close its transaction (dirty/draft/_confirmSettling/tx token). Requiring
  // getSegments()[state.current] === seg here made every Ctrl+S / Ctrl+Enter
  // followed by a quick row click return "stale", leaving the saved row stuck
  // dirty with an un-settled confirm ack.
  return generation === writeGeneration()
    && getSegments().indexOf(seg) >= 0
    && (Number(seg._localEditSeq) || 0) === editSeq;
}
// page_api.editorState returns {ok,rowNo,flags:{tracking,readOnly,author}}.
// Accept both that real envelope and older flat flag shapes.
function editorStateFlags(stateReply) {
  const value = (stateReply && stateReply.ok && stateReply.value) || {};
  const flags = (value.flags && typeof value.flags === "object") ? value.flags : value;
  return {
    tracking: !!(flags.tracking || (flags.editFlags && flags.editFlags.tracking)
      || (value.editFlags && value.editFlags.tracking)),
    readOnly: !!(flags.readOnly || flags.read_only
      || (flags.editFlags && flags.editFlags.readOnly)
      || (value.editFlags && value.editFlags.readOnly)),
    author: String(flags.author || value.author || ""),
  };
}
function hydrateTargetTagTokens(tokens, seg) {
  // The workspace is the only layer that binds target Tokens to source
  // occurrences. The bridge verifies and consumes nativeRef; it never makes a
  // second name/display decision or falls back to an unverified raw symbol.
  return tagWritePlan.write(tokens, sourceTokensFromRuns(seg));
}

function missingTagAttrs(tokens) {
  for (const token of Array.isArray(tokens) ? tokens : []) {
    if (!token || token.t !== "tag") continue;
    const symbol = token.nativeRef && token.nativeRef.symbol;
    // 2026-12-14 consensus (memoQ semantics): only an unresolvable identity
    // (nativeError) or a structurally malformed Tag blocks the write. A weak
    // snapshot Tag (no output/NumID yet) and a foreign Tag (kind the source
    // does not contain, no nativeRef) are both writable.
    const name = token.name || (token.attrs && token.attrs.name);
    if (token.nativeError || !token.attrs || !name
        || (token.nativeRef && !symbol)) return token;
  }
  return null;
}

function writeFailureText(failure) {
  if (typeof failure === "string") failure = { err: failure };
  const normalized = (typeof window !== "undefined" && window.SerapiErrorCore)
    ? window.SerapiErrorCore.normalize(failure, "write-failed")
    : { message: String(failure && (failure.err || failure.error || failure.detail || failure.message) || "") };
  const raw = String(normalized.message || "").trim();
  if (!raw) return "服务端未返回原因";
  if (/缺少\s*attrs|tag.*attrs|attrs.*tag/i.test(raw)) {
    return "Tag 缺少可写回的元数据，请等段详情加载后重试";
  }
  return raw.slice(0, 180);
}

async function saveCurrentSegmentInner(confirm, options) {
  const opts = options || {};
  if (getWorkspaceSource() !== "engine-listRows") {
    toast("当前是合成快照，不能写回 memoQ");
    return { ok: false, wrote: false, stage: "source", reason: "synthetic-snapshot" };
  }
  const host = window.serapiHost;
  const seg = getSegments()[state.current];
  if (!host || !seg || !seg.key) {
    return { ok: false, wrote: false, stage: "target", reason: "no-target" };
  }
  const generation = writeGeneration();
  const editSeqAtStart = Number(seg._localEditSeq) || 0;
  const statusBeforeConfirm = String(seg.status || "");
  // E406: async feedback belongs to this row. If the user already moved to
  // another row while the PUT/confirm was in flight, the row still closes its
  // transaction (dirty/draft/list patch/confirm marker) but must not overwrite
  // the status note of the row that is active now.
  const noteForRow = (text) => {
    if (getSegments()[state.current] === seg) $("#statusNote").textContent = text;
  };
  if (seg._rejecting && !opts.fromReject) {
    toast("该段正在保存并拒绝，请稍候");
    return { ok: false, wrote: false, stage: "busy", reason: "reject-pending" };
  }
  if (typeof clearConfirmWatchdog === "function") clearConfirmWatchdog(seg.key);
  delete seg._confirmSettling;
  getSegmentDetailCache().delete(String(seg.key));
  // E293: pill badges are decoration — compare/store clean text runs only,
  // otherwise every tag row reads as "changed" and the written baseline can
  // never converge with a clean server readback.
  const tgtLines = cleanTargetLines();
  const tokens = hydrateTargetTagTokens(buildTargetTokensFromDom(), seg);
  if (!tokens.length) tokens.push({ t: "text", v: "" });
  const joined = tgtLines.join(" ");
  // Snapshots/detail can replace the segment object and drop the private
  // baseline. An empty baseline must not turn a plain Ctrl+Enter into a PUT.
  const serverTgt = (seg._serverTgt === undefined || seg._serverTgt === null || seg._serverTgt === "")
    ? String(seg.tgt || "")
    : String(seg._serverTgt || "");
  const userEdited = !!seg._userEdited || !!seg._draftRestored;
  const changed = joined !== serverTgt;
  // P0-05：没有真实编辑/文本差异不要发 PUT；已确认段不能被无修改 Ctrl+S
  // 改成 edited。但若编辑器文本确实不同于服务端基线，说明用户编辑过；
  // 即使快照/状态刷新丢了 _userEdited，已确认行也必须允许写回（#97）。
  const shouldWrite = userEdited || changed;
  if (!confirm && !shouldWrite) {
    statusAuthority.clear(seg.key);
    noteForRow(`第 ${seg.no} 段 · 无修改，未写回`);
    toast("无修改，未写回");
    refreshVisibleStatuses().catch(() => {});
    return { ok: true, wrote: false, unchanged: true, rowId: String(seg.key), status: String(seg.status || "") };
  }
  let statusOperation = null;
  let keepStatusPending = false;
  let savedStatus = "";
  try {
    const stateReply = await host.invokeEngineApi("editorState", []);
    const flags = editorStateFlags(stateReply);
    const decisionReply = await host.sidecar.call("write.decide", {
      intent: confirm ? "confirm" : "save",
      state: {
        tracking: flags.tracking,
        read_only: flags.readOnly,
        locked: !!seg.locked,
        has_row_id: true,
        author: flags.author,
      },
    });
    const decision = decisionReply && decisionReply.ok ? decisionReply.result : null;
    if (!decision || !decision.ok || !decision.allowed) {
      const reason = (decision && (decision.reason || toastError(decision.error)))
        || i18nText("workspace.toast.write_blocked", null, "写入被策略阻止");
      toast(reason);
      return { ok: false, wrote: false, stage: "policy", reason: String(reason) };
    }
    if (!snapshotStillCurrent(seg, generation, editSeqAtStart)) {
      return { ok: false, wrote: false, stale: true, stage: "superseded", reason: "local-edit-changed" };
    }
    statusOperation = statusAuthority.begin(seg.key,
      confirm ? "confirmed" : String(seg.status || "edited"), confirm ? 20000 : 12000,
      confirm ? "confirm" : "save");
    if (shouldWrite) {
      // A row snapshot can still lose tag attrs when segment detail is absent.
      // Engine cannot reconstruct such a tag; stop before the write and keep
      // the draft instead of showing an opaque "unknown" failure.
      const invalidTag = missingTagAttrs(tokens);
      if (invalidTag) {
        const reason = invalidTag.nativeError || "Tag 缺少可写回的原生引用，请等段详情加载后重试";
        toast(`写回译文失败：${reason}（草稿已保留）`);
        noteForRow(`写回未发送 · ${reason} · 草稿已保留`);
        return { ok: false, wrote: false, stage: "tag-precheck", reason };
      }
      // P0-01: write by the selected rowId. If the Engine view is stale or
      // unmounted, bridge/segment_api fetches just that row and uses a direct
      // PUT; it never writes the active view or polls/scrolls Engine.
      const write = await host.invokeEngineApi("writeSegment", [tokens, seg.key]);
      if (!snapshotStillCurrent(seg, generation, editSeqAtStart)) {
        const wrote = !!(write && write.ok && write.value && write.value.ok);
        if (wrote) {
          seg._serverTgt = joined;
          seg._localWrittenTgt = joined;
          seg._hasTags = tokens.some((token) => token && token.t === "tag");
        }
        return { ok: false, wrote, stale: true, stage: "superseded", reason: "local-edit-changed" };
      }
      if (!write || !write.ok || !write.value || !write.value.ok) {
        const failure = write && (write.value && write.value.err || write.error);
        const reason = writeFailureText(failure);
        toast(i18nText("workspace.toast.write_failed", { reason }, reason));
        noteForRow(`写回译文失败：${reason} · 草稿已保留`);
        return { ok: false, wrote: false, stage: "write", reason };
      }
      savedStatus = String(write.value.status || "");
      const returnedSymbols = write.value && write.value.targetSymbols;
      if (Array.isArray(returnedSymbols) && (returnedSymbols.length || write.value.direct === true)) {
        const verification = window.SerapiTagCore.verifySymbols(tokens, returnedSymbols, {
          allowMissingNativeIds: write.value.direct === true,
          isProjectNewline: isProjectNewlineToken,
        });
        if (!verification.ok) {
          toast(`写回后的 Tag 校验失败：${verification.err}（草稿已保留，请重试）`);
          noteForRow(`写回后 Tag 校验失败 · ${verification.err} · 草稿已保留`);
          return { ok: false, wrote: true, stage: "verify", reason: String(verification.err || "tag-verification-failed") };
        }
      }
    }
    if (!confirm) {
      // 等只读状态刷新先落地，避免旧缓存快照把刚写入的行短暂显示回旧状态。
      setEngineRefreshQuietUntil(Math.max(getEngineRefreshQuietUntil(), Date.now() + 900));
    }
    if (confirm) {
      // Confirm with the exact rowId used by writeSegment. Passing only rowNo
      // lets the bridge re-resolve a long document's row from a possibly stale
      // window, so a different row can be confirmed while this one stays edited.
      const confirmRequestId = "confirm:" + generation + ":" + String(seg.key) + ":" + (++saveAttemptSeq);
      seg._confirmRequestId = confirmRequestId;
      var confirmTx = { requestId: confirmRequestId, generation, rowId: String(seg.key), rowNo: Number(seg.no),
        originalStatus: statusBeforeConfirm, savedSeq: 0 };
      const confirmed = await host.invokeEngineApi("confirmSegment", [seg.no, seg.key, confirmRequestId]);
      if (!snapshotStillCurrent(seg, generation, editSeqAtStart)) {
        return { ok: false, wrote: true, stale: true, stage: "superseded", reason: "local-edit-changed" };
      }
      if (!confirmed || !confirmed.ok || !confirmed.value || !confirmed.value.ok) {
        const failure = confirmed && (confirmed.value && confirmed.value.err || confirmed.error);
        const reason = writeFailureText(failure);
        toast(`译文已保存，但确认句段失败：${reason}（草稿已保留）`);
        noteForRow("译文已保存 · 确认句段失败 · 草稿已保留");
        return { ok: false, wrote: true, stage: "confirm", reason };
      }
      const confirmedRowId = String(confirmed.value.rowId || "");
      if (confirmedRowId && confirmedRowId !== String(seg.key)) {
        toast(`确认行不一致（写入 ${seg.key}，确认 ${confirmedRowId}），请重试`);
        return { ok: false, wrote: true, stage: "confirm-row-mismatch", reason: "confirm-row-mismatch" };
      }
      // The Engine row cache can still hold the pre-confirm meta status even
      // after the action result. Refresh this exact row (rowNo, not rowId) so
      // the next readback cannot show the old "edited" value.
      host.invokeEngineApi("refreshRowCacheByRow", [seg.no]).catch(() => {});
      traceStatusSources(seg);
      // confirmSegment returns "pending"; the real status arrives through a
      // bridge row-action-result event. Keep the optimistic state briefly and
      // suppress list refreshes that would race the native action.
      statusAuthority.begin(seg.key, "confirmed", 20000, "confirm");
      keepStatusPending = true;
      setEngineRefreshQuietUntil(Date.now() + 2500);
    }
    seg.tgtLines = tgtLines;
    seg.tgt = joined;
    seg.tgtRuns = tokensToRuns(tokens);
    seg._serverTgt = joined;
    // E283（P0-03 不丢译文）：写回成功后本地即权威。在服务端收敛确认之前
    // （detail 回读/远端推送与本地一致），任何与本地不一致的远端 tgt 副本
    // 一律拒绝覆盖——memoQ 原生 autosave 晚到的旧副本不得顶掉用户刚确认的内容。
    seg._localWrittenTgt = joined;
    seg._hasTags = tokens.some((token) => token && token.t === "tag");
    if (confirm && typeof saveDraft === "function") saveDraft(seg, tgtLines, tokens);
    // 保存不等于“已编辑”：状态以服务端 meta.status 为准。PUT 成功响应
    // 带回了该行 meta.status，先据此更新本地投影；随后强制一次只读状态
    // 刷新核对（不能被写入前已在途的旧轮询压住这一行）。
    // 确认先乐观 confirmed（pending 12s），等 row-action-result/只读刷新回填。
    if (!confirm && savedStatus) seg.status = normalizeStatus ? normalizeStatus(savedStatus) : savedStatus;
    // 全文过滤缓存同步：正文写回后补语料，状态补索引并在缓存上重算命中。
    patchFilterCorpusRow(seg);
    noteFilterStatusChange(seg.no, seg.status, true);
    refreshHitsAfterAction(seg, "write", 120);
    if (confirm) seg._dirty = true;
    else { seg._dirty = false; seg._userEdited = false; }
    if (typeof refreshInlineAssistRow === "function") refreshInlineAssistRow(seg);
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    if (confirm && confirmTx) {
      confirmTx.savedSeq = seg._localEditSeq;
      confirmTx.savedSnapshot = {
        tgt: seg.tgt,
        tgtLines: Array.isArray(seg.tgtLines) ? seg.tgtLines.slice() : seg.tgtLines,
        tgtRuns: seg.tgtRuns,
        _serverTgt: seg._serverTgt,
        _localWrittenTgt: seg._localWrittenTgt,
        _hasTags: seg._hasTags,
      };
      confirmTransactions.set(confirmTx.requestId, confirmTx);
    }
    seg._draftRestored = false;
    seg._detailLoaded = false;
    if (confirm) getStatusDowngradeAllowed().delete(String(seg.key));
    else if (shouldWrite) getStatusDowngradeAllowed().add(String(seg.key));
    // memoQ 原生 autosave 可能晚到：watchdog 只读核对，未收敛时保留现场，绝不自动二次确认或覆盖后续编辑。
    if (confirm) {
      armConfirmWatchdog(seg, joined, seg._localEditSeq, confirmTx && confirmTx.savedSnapshot);
      // E383: set the pending marker AFTER arm() replaced any old watchdog (a
      // cancellation clears the marker); show 待核验 while the draft stays
      // protected until the coordinator's readback settles or regresses.
      seg._confirmSettling = true;
    }
    if (!confirm) clearDraft(seg);
    if (autosaveNote()) autosaveNote().textContent = confirm ? "确认处理中，草稿保留" : "草稿已保存";
    patchSegmentListRow(seg);
    // E386: project the pending/settled status text in place. Rebuilding the
    // editor here (or when there is no next row) destroyed the caret and made
    // right-pane TM/TB refreshes look like editor reloads.
    if (getSegments()[state.current] === seg && typeof targetStateText === "function") {
      $("#targetState").textContent = targetStateText(seg);
    }
    // The user may have changed the active row while write/confirm was in
    // flight. Never push the completed row's content back into a different
    // editor; only update the editor if it still belongs to this row.
    const live = getSegments()[state.current];
    if (!confirm && live && String(live.key) === String(seg.key)) renderEditor(seg);
    noteForRow(confirm
      ? `第 ${seg.no} 段 · 已提交确认，处理中（草稿保留）`
      : `第 ${seg.no} 段 · 已保存`);
    toast(confirm ? "确认请求已提交，处理中；草稿暂时保留" : "已保存当前段");
    refreshNativeProgress(true).catch(() => {});
    if (!confirm) {
      statusAuthority.clear(seg.key, statusOperation);
      statusOperation = null;
      // 旧版编辑器没有 rowStatuses：保留原来的“保存即 edited”语义；
      // 新版由只读状态刷新回填，不能用本地乐观值。
      if (!(await canUseFreshStatuses(host))) seg.status = "edited";
      refreshVisibleStatuses(true).catch(() => {});
      scheduleStatusSync(300);
    } else {
      // 确认回执/服务端状态可能晚到；用只读状态刷新收敛左栏。
      setTimeout(() => { refreshVisibleStatuses().catch(() => {}); }, 800);
      setTimeout(() => { refreshVisibleStatuses().catch(() => {}); }, 2200);
    }
    if (confirm) {
      const confirmedNo = seg.no;
      // The confirm request is accepted above; do not hold input for the
      // autosave/status window. Move to the next row on the next task and let
      // the watchdog/status refresh settle the confirmed row in the background.
      setTimeout(() => {
        if (generation !== writeGeneration()) return;
        const current = getSegments()[state.current];
        if (!current || Number(current.no) !== Number(confirmedNo)) return;
        if (current._userEdited && (Number(current._localEditSeq) || 0) !== Number(confirmTx.savedSeq)) return;
        const start = getSegments().findIndex((item) => Number(item.no) === Number(confirmedNo));
        const next = nextVisibleSegmentFrom(start);
        if (next) {
          selectSegment(next.no, "auto-advance");
          // A fast terminal failure/success event can arrive before this
          // timer runs. Do not overwrite that final feedback with a stale
          // "waiting for server" toast after the transaction already settled.
          if (confirmTransactions.has(confirmTx.requestId) && !seg._confirmFailed) {
            toast(`已提交第 ${confirmedNo} 段确认，等待服务端结果；已前进到第 ${next.no} 段`);
          }
        }
      }, 0);
    }
    return {
      ok: true,
      wrote: !!shouldWrite,
      rowId: String(seg.key),
      status: String(seg.status || ""),
      confirmed: false,
      pendingConfirm: !!confirm,
    };
  } catch (err) {
    const reason = toastError(err);
    toast(i18nText("workspace.toast.write_error", { reason }, reason));
    return { ok: false, wrote: false, stage: "exception", reason };
  } finally {
    if (statusOperation && !keepStatusPending) statusAuthority.clear(seg.key, statusOperation);
  }
}

async function saveCurrentSegment(confirm, options) {
  if (typeof getBridgeStatus === "function") {
    const bh = getBridgeStatus();
    if (bh && (["failed", "timeout", "degraded"].includes(String(bh.state || "")) || (Number(bh.adapterSchema || 0) > 0 && Number(bh.adapterSchema) !== 1))) {
      return { ok: false, wrote: false, confirmed: false, stage: "bridge", reason: "bridge-not-ready:" + String(bh.errorCode || "unknown") };
    }
  }
  const seg = getSegments()[state.current];
  if (!seg || !seg.key) return saveCurrentSegmentInner(confirm, options);
  const key = writeGeneration() + ":" + String(seg.key);
  if (saveInFlight.has(key)) {
    return { ok: false, wrote: false, stage: "busy", reason: "save-in-flight" };
  }
  const pending = saveCurrentSegmentInner(confirm, options);
  saveInFlight.set(key, pending);
  try { return await pending; }
  finally { if (saveInFlight.get(key) === pending) saveInFlight.delete(key); }
}

const rejectWaiters = new Map();
const confirmTransactions = new Map();
const REJECT_RESULT_TIMEOUT_MS = 30000;
let rejectAttemptSeq = 0;

function settleRejectAttempt(attempt, result) {
  if (!attempt || attempt.settled) return;
  attempt.settled = true;
  if (attempt.timer) clearTimeout(attempt.timer);
  if (rejectWaiters.get(attempt.key) === attempt) rejectWaiters.delete(attempt.key);
  attempt.resolve(result);
}

function clearRejectPending(seg, seq) {
  if (!seg || seg._rejecting !== seq) return;
  delete seg._rejecting;
  delete seg._rejectAttempt;
}

// Called by engine-events before the generic optimistic ack handling. A
// row-action-result for reject is matched by the explicit rowId and the attempt
// token sent with the request; an old attempt for the same row can never
// settle a newer one.
function handleRowActionResult(data) {
  const d = data || {};
  if (d.action === "confirm") {
    const tx = confirmTransactions.get(String(d.requestId || ""));
    if (!tx) return false;
    if (String(d.rowId === undefined || d.rowId === null ? "" : d.rowId) !== String(tx.rowId)) return true;
    if (writeGeneration() !== tx.generation) { confirmTransactions.delete(tx.requestId); return true; }
    const seg = getSegments().find((item) => String(item.key) === String(tx.rowId));
    if (!seg) return true;
    // E407: only the confirm attempt that still owns the row may project its
    // result. A late ack from an older attempt (its token was replaced by a
    // newer confirm, or its saved snapshot is no longer the row's edit
    // version) used to overwrite the newer status, clear the newer 待核验
    // marker and pin the row for 5–30 s. Drop it here; the current attempt's
    // own ack/settlement still converges.
    const activeToken = String(seg._confirmRequestId || "");
    const newerEdit = (Number(seg._localEditSeq) || 0) !== Number(tx.savedSeq);
    if (newerEdit || (activeToken && activeToken !== String(tx.requestId))) {
      confirmTransactions.delete(tx.requestId);
      if (activeToken === String(tx.requestId)) delete seg._confirmRequestId;
      return true;
    }
    if (d.pending) {
      statusAuthority.begin(seg.key, "confirmed", 30000, "confirm");
      delete seg._confirmSettling;
      patchSegmentListRow(seg);
      if (getSegments()[state.current] === seg && typeof targetStateText === "function") {
        $("#targetState").textContent = targetStateText(seg);
      }
      $("#statusNote").textContent = `第 ${seg.no} 段 · 确认处理中`;
      return true;
    }
    confirmTransactions.delete(tx.requestId);
    delete seg._confirmRequestId;
    if (d.ok) {
      const mapped = String(d.mappedStatus || d.status || tx.originalStatus || seg.status || "confirmed");
      seg.status = mapped;
      statusAuthority.begin(seg.key, mapped, 5000, "row-action-ack");
      let settling = false;
      if (typeof armConfirmSettlement === "function") {
        settling = !!armConfirmSettlement(seg, String((tx.savedSnapshot && tx.savedSnapshot.tgt !== undefined) ? tx.savedSnapshot.tgt : (seg.tgt || "")), Number(tx.savedSeq) || 0, mapped, String(d.status || ""), tx.savedSnapshot);
      }
      if (settling) {
        // C: the first ack is not final. Keep the draft and dirty state until
        // the coordinator's immediate readback proves the status did not regress.
        seg._confirmSettling = true;
        delete seg._confirmFailed;
      } else {
        delete seg._confirmSettling;
        seg._dirty = false; seg._userEdited = false; delete seg._confirmFailed;
        clearDraft(seg);
      }
      noteFilterStatusChange(seg.no, mapped, true);
      patchSegmentListRow(seg);
      if (getSegments()[state.current] === seg) {
        if (typeof targetStateText === "function") $("#targetState").textContent = targetStateText(seg);
        $("#statusNote").textContent = settling
          ? `第 ${seg.no} 段 · ${mapped} · 确认待核验`
          : `第 ${seg.no} 段 · ${mapped}`;
      }
      toast(settling ? `第 ${seg.no} 段 · ${mapped}（待核验）`
        : `第 ${seg.no} 段 · ${mapped}`);
      return true;
    }
    if ((Number(seg._localEditSeq) || 0) === Number(tx.savedSeq)) {
      seg.status = tx.originalStatus || seg.status;
      seg._dirty = true; seg._userEdited = true; seg._confirmFailed = true;
    }
    delete seg._confirmSettling;
    statusAuthority.clear(seg.key);
    patchSegmentListRow(seg);
    if (getSegments()[state.current] === seg) {
        if (typeof targetStateText === "function") $("#targetState").textContent = targetStateText(seg);
      $("#statusNote").textContent = `第 ${seg.no} 段 · 确认未生效 · 草稿已保留，可在该行重试`;
    }
    toast(`第 ${seg.no} 段确认未生效，草稿已保留；回到该行可恢复`);
    return true;
  }
  if (d.action !== "reject") return false;
  const key = (d.rowId === undefined || d.rowId === null) ? "" : String(d.rowId);
  if (!key) return false;
  const attempt = rejectWaiters.get(key);
  if (!attempt) return false;
  if (d.requestId && String(d.requestId) !== String(attempt.seq)) return true;
  const mapped = normalizeStatus ? normalizeStatus(d.mappedStatus || d.status || "") : String(d.mappedStatus || d.status || "");
  settleRejectAttempt(attempt, {
    ok: !!d.ok && !d.pending && mapped === "rejected",
    mappedStatus: mapped,
    rawStatus: String(d.status || ""),
    error: String(d.err || d.error || ""),
    timeout: false,
  });
  return true;
}

// ADR-0028 C / E383: terminal settlement callbacks. The coordinator owns
// when these fire; this module projects the verified terminal state onto the
// row UI and only now releases the draft/dirty protection.
function handleConfirmSettled(info) {
  const data = info || {};
  const seg = data.seg
    ? (getSegments().find((item) => item && String(item.key) === String(data.seg.key)) || data.seg)
    : null;
  if (!seg) return;
  if (data.localSeq !== undefined && (Number(seg._localEditSeq) || 0) !== Number(data.localSeq)) return;
  const finalStatus = normalizeStatus ? normalizeStatus(data.status || seg.status || "") : String(data.status || "");
  if (finalStatus) seg.status = finalStatus;
  const snapshot = data.snapshot;
  if (snapshot && snapshot.tgt !== undefined) {
    seg.tgt = snapshot.tgt;
    seg.tgtLines = Array.isArray(snapshot.tgtLines) ? snapshot.tgtLines.slice() : snapshot.tgtLines;
    seg.tgtRuns = snapshot.tgtRuns;
    seg._serverTgt = snapshot._serverTgt;
    seg._localWrittenTgt = snapshot._localWrittenTgt !== undefined ? snapshot._localWrittenTgt : snapshot.tgt;
    seg._hasTags = snapshot._hasTags;
    delete seg._writeDiverged;
  }
  seg._dirty = false;
  seg._userEdited = false;
  seg._draftRestored = false;
  delete seg._confirmSettling;
  delete seg._confirmFailed;
  clearDraft(seg);
  seg._localEditSeq = (Number(seg._localEditSeq) || 0) + 1;
  noteFilterStatusChange(seg.no, seg.status, true);
  patchSegmentListRow(seg);
  if (getSegments()[state.current] === seg) {
    if (typeof targetStateText === "function") $("#targetState").textContent = targetStateText(seg);
    $("#statusNote").textContent = `第 ${seg.no} 段 · ${statusLabel(seg.status)} · 已核验`;
  }
  toast(`第 ${seg.no} 段 · ${statusLabel(seg.status)} · 已核验`);
}

function handleConfirmRegressed(info) {
  const data = info || {};
  const seg = data.seg
    ? (getSegments().find((item) => item && String(item.key) === String(data.seg.key)) || data.seg)
    : null;
  if (!seg) return;
  if (data.localSeq !== undefined && (Number(seg._localEditSeq) || 0) !== Number(data.localSeq)) return;
  const finalStatus = (normalizeStatus ? normalizeStatus(data.status || "edited") : String(data.status || "")) || "edited";
  seg.status = finalStatus;
  seg._dirty = true;
  seg._userEdited = true;
  seg._confirmFailed = true;
  delete seg._confirmSettling;
  noteFilterStatusChange(seg.no, seg.status, true);
  patchSegmentListRow(seg);
  if (getSegments()[state.current] === seg) {
    if (typeof targetStateText === "function") $("#targetState").textContent = targetStateText(seg);
    $("#statusNote").textContent = `第 ${seg.no} 段 · 确认未落地 · 已回到${statusLabel(seg.status)} · 草稿已保留`;
  }
  toast(`第 ${seg.no} 段确认未落地：memoQ 已回到「${statusLabel(seg.status)}」，草稿已保留；回到该行可重新确认`);
}

// A settlement readback failure (or a text-changed/not-confirmed watchdog
// result) must not leave the pending "待核验" badge stuck: the draft stays and
// the row returns to an honest draft state until the user retries.
function handleConfirmFailure(info) {
  const data = info || {};
  const seg = data.seg
    ? (getSegments().find((item) => item && String(item.key) === String(data.seg.key)) || data.seg)
    : null;
  if (!seg) return;
  if (data.localSeq !== undefined && (Number(seg._localEditSeq) || 0) !== Number(data.localSeq)) return;
  seg._dirty = true;
  seg._userEdited = true;
  seg._confirmFailed = true;
  delete seg._confirmSettling;
  patchSegmentListRow(seg);
  if (getSegments()[state.current] === seg && typeof targetStateText === "function") {
    $("#targetState").textContent = targetStateText(seg);
  }
}

async function rejectAllowed(host, seg) {
  try {
    const stateReply = await host.invokeEngineApi("editorState", []);
    const flags = editorStateFlags(stateReply);
    const decisionReply = await host.sidecar.call("write.decide", {
      intent: "reject",
      state: {
        tracking: flags.tracking,
        read_only: flags.readOnly,
        locked: !!seg.locked,
        has_row_id: true,
        author: flags.author,
      },
    });
    const decision = decisionReply && decisionReply.ok ? decisionReply.result : null;
    if (!decision || !decision.ok || !decision.allowed) {
      return {
        ok: false,
        reason: (decision && (decision.reason || toastError(decision.error)))
          || i18nText("workspace.toast.write_blocked", null, "写入被策略阻止"),
      };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: toastError(err) || String(err && err.message || err) };
  }
}

async function rejectCurrentSegment() {
  if (typeof getBridgeStatus === "function") {
    const bh = getBridgeStatus();
    if (bh && (["failed", "timeout", "degraded"].includes(String(bh.state || "")) || (Number(bh.adapterSchema || 0) > 0 && Number(bh.adapterSchema) !== 1))) {
      return { ok: false, rejected: false, stage: "bridge", reason: "bridge-not-ready:" + String(bh.errorCode || "unknown") };
    }
  }
  if (getWorkspaceSource() !== "engine-listRows") {
    return { ok: false, rejected: false, stage: "source", reason: "synthetic-snapshot" };
  }
  const host = window.serapiHost;
  const seg = getSegments()[state.current];
  if (!host || !seg || !seg.key) {
    return { ok: false, rejected: false, stage: "target", reason: "no-target" };
  }
  const generation = writeGeneration();
  const rejectKey = generation + ":" + String(seg.key);
  if (seg._rejecting || rejectPendingOperations.has(rejectKey)) {
    return { ok: false, rejected: false, pending: true, stage: "busy", reason: "reject-pending" };
  }
  rejectPendingOperations.add(rejectKey);
  const key = String(seg.key);
  const rowNo = Number(seg.no);
  const startIndex = state.current;
  const seq = ++rejectAttemptSeq;
  seg._rejecting = seq;
  seg._rejectAttempt = seq;
  // A newer explicit user action supersedes a pending confirmation's watchdog.
  if (typeof clearConfirmWatchdog === "function") clearConfirmWatchdog(key);
  if (getSegments()[state.current] === seg) {
    $("#statusNote").textContent = `第 ${seg.no} 段 · 保存并拒绝中…`;
  }
  let afterSaveSeq = 0;
  try {
    // Never reject content that was not written. saveCurrentSegment returns a
    // structured result on every branch; unchanged clean rows are ok too.
    const saved = await saveCurrentSegment(false, { fromReject: true });
    if (generation !== writeGeneration()) {
      return { ok: false, rejected: false, stale: true, saved: !!(saved && saved.wrote), stage: "superseded", reason: "document-changed" };
    }
    if (!saved || !saved.ok) {
      clearRejectPending(seg, seq);
      return {
        ok: false, rejected: false, saved: !!(saved && saved.wrote),
        stage: (saved && saved.stage) || "save", reason: (saved && saved.reason) || "save-failed",
      };
    }
    let live = getSegments().find((item) => item && String(item.key) === key && Number(item.no) === rowNo);
    if (!live) {
      clearRejectPending(seg, seq);
      return { ok: false, rejected: false, saved: true, stage: "target-gone", reason: "row-gone" };
    }
    // Keep the exact snapshot that was just written. An asynchronous refresh
    // may carry an older server copy while the reject request is in flight;
    // only a newer local edit (localEditSeq) may supersede this snapshot.
    const savedSource = seg._localWrittenTgt !== undefined ? seg : live;
    const savedSnapshot = {
      tgt: savedSource.tgt,
      tgtLines: Array.isArray(savedSource.tgtLines) ? savedSource.tgtLines.slice() : savedSource.tgtLines,
      tgtRuns: savedSource.tgtRuns,
      _serverTgt: savedSource._serverTgt,
      _localWrittenTgt: savedSource._localWrittenTgt,
      _hasTags: savedSource._hasTags,
    };
    afterSaveSeq = Number(live._localEditSeq) || 0;
    const allowed = await rejectAllowed(host, live);
    if (generation !== writeGeneration()) {
      clearRejectPending(live, seq);
      return { ok: false, rejected: false, stale: true, saved: true, stage: "superseded", reason: "document-changed" };
    }
    if (!allowed.ok) {
      clearRejectPending(live, seq);
      toast(`拒绝未发送：${allowed.reason}`);
      if (getSegments()[state.current] === live) {
        $("#statusNote").textContent = `第 ${live.no} 段 · 拒绝未发送 · 已保存译文`;
      }
      return { ok: false, rejected: false, saved: true, stage: "policy", reason: String(allowed.reason || "") };
    }
    if ((Number(live._localEditSeq) || 0) !== afterSaveSeq) {
      clearRejectPending(live, seq);
      toast("该段有更新的未保存修改，已取消拒绝，请保存后再拒绝");
      return { ok: false, rejected: false, saved: true, stage: "changed", reason: "newer-local-edits" };
    }
    const attempt = {
      key, seq, rowNo, timer: 0, settled: false, resolve: null,
    };
    rejectWaiters.set(key, attempt);
    const resultPromise = new Promise((resolve) => { attempt.resolve = resolve; });
    attempt.timer = setTimeout(() => {
      settleRejectAttempt(attempt, { ok: false, timeout: true, error: "reject-result-timeout" });
    }, REJECT_RESULT_TIMEOUT_MS);
    let accepted = null;
    try {
      accepted = await host.invokeEngineApi("rejectSegment", [rowNo, key, seq]);
    } catch (err) {
      settleRejectAttempt(attempt, { ok: false, error: String(err && err.message || err) });
    }
    if (!accepted || !accepted.ok || !accepted.value || !accepted.value.ok) {
      settleRejectAttempt(attempt, {
        ok: false,
        error: String((accepted && (accepted.value && accepted.value.err || accepted.error)) || "reject-not-accepted"),
      });
    }
    const result = await resultPromise;
    if (generation !== writeGeneration()) return { ok: false, rejected: false, stale: true, saved: true, stage: "superseded", reason: "document-changed" };
    live = getSegments().find((item) => item && String(item.key) === key && Number(item.no) === rowNo);
    if (!live) return { ok: false, rejected: false, saved: true, stage: "target-gone", reason: "row-gone" };
    if (!result.ok) {
      clearRejectPending(live, seq);
      const reason = result.timeout
        ? "等待拒绝结果超时，请检查该段状态后重试"
        : (result.error || (result.mappedStatus ? `服务端状态为 ${result.mappedStatus}` : "服务端未返回 rejected"));
      toast(`正文已保存，但拒绝未成功：${reason}`);
      if (getSegments()[state.current] === live) {
        $("#statusNote").textContent = `第 ${live.no} 段 · 正文已保存 · 拒绝未成功 · ${reason}`;
      }
      return { ok: false, rejected: false, saved: true, stage: "reject", reason };
    }
    clearRejectPending(live, seq);
    statusAuthority.begin(live.key, "rejected", 8000, "reject");
    live.status = "rejected";
    live._hasUnsaved = false;
    noteFilterStatusChange(live.no, "rejected", true);
    refreshHitsAfterAction(live, "reject", 120);
    const currentAfter = getSegments()[state.current];
    // Every real local edit bumps localEditSeq. Old detail/list refreshes that
    // merely leave dirty flags behind must not turn the saved snapshot into a
    // stale draft after the server has already accepted the reject.
    const liveSeqNow = Number(live._localEditSeq) || 0;
    const newerEdits = liveSeqNow !== afterSaveSeq;
    if (!newerEdits) {
      live.tgt = savedSnapshot.tgt;
      live.tgtLines = Array.isArray(savedSnapshot.tgtLines)
        ? savedSnapshot.tgtLines.slice() : savedSnapshot.tgtLines;
      live.tgtRuns = savedSnapshot.tgtRuns;
      live._serverTgt = savedSnapshot._serverTgt;
      live._localWrittenTgt = savedSnapshot.tgt;
      live._hasTags = savedSnapshot._hasTags;
      delete live._writeDiverged;
      live._dirty = false;
      live._userEdited = false;
      live._draftRestored = false;
      live._localEditSeq = liveSeqNow + 1;
    }
    patchSegmentListRow(live);
    if (newerEdits) {
      // The server rejected the saved snapshot. Keep newer local edits and
      // their draft, never auto-advance or rebuild over them.
      if (currentAfter === live) {
        $("#statusNote").textContent = `第 ${live.no} 段 · 已拒绝已保存版本 · 新修改仍未保存`;
      }
      toast("已拒绝已保存的版本；之后的修改尚未保存，已保留草稿");
      refreshNativeProgress(true).catch(() => {});
      return { ok: true, rejected: true, keptNewerEdits: true, rowId: key, status: "rejected" };
    }
    if (currentAfter && String(currentAfter.key) === key) renderEditor(live);
    if (getSegments()[state.current] === live) {
      $("#statusNote").textContent = `第 ${live.no} 段 · 已拒绝`;
    }
    toast("已拒绝当前段");
    refreshNativeProgress(true).catch(() => {});
    const stillCurrent = getSegments()[state.current];
    if (stillCurrent && String(stillCurrent.key) === key && Number(stillCurrent.no) === rowNo) {
      const nextAfterReject = (typeof adjacentVisibleSegment === "function")
        ? adjacentVisibleSegment(1)
        : nextVisibleSegmentFrom(startIndex);
      if (nextAfterReject) selectSegment(nextAfterReject.no, "auto-advance");
    }
    setTimeout(() => {
      try {
        host.invokeEngineApi("refreshRowCacheByRow", [rowNo]).catch(() => {});
        host.invokeEngineApi("activateRow", [rowNo]).catch(() => {});
      } catch (_) {}
    }, 260);
    return { ok: true, rejected: true, rowId: key, status: "rejected" };
  } catch (err) {
    const live = getSegments().find((item) => item && String(item.key) === key);
    if (live) clearRejectPending(live, seq);
    toast("拒绝失败：" + String(err && err.message || err));
    return { ok: false, rejected: false, stage: "exception", reason: String(err && err.message || err) };
  } finally {
    rejectPendingOperations.delete(rejectKey);
  }
}
    return {
      hydrateTargetTagTokens,
      missingTagAttrs,
      writeFailureText,
      saveCurrentSegment,
      rejectCurrentSegment,
      handleRowActionResult,
      handleConfirmSettled,
      handleConfirmRegressed,
      handleConfirmFailure
    };
  }
  return { create };
})();
