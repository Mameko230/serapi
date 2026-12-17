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
    refreshVisibleStatuses,
    scheduleStatusSync,
    armConfirmWatchdog,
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
    cleanTargetLines,
    } = deps;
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

async function saveCurrentSegment(confirm) {
  if (getWorkspaceSource() !== "engine-listRows") {
    toast("当前是合成快照，不能写回 memoQ");
    return;
  }
  const host = window.serapiHost;
  const seg = getSegments()[state.current];
  if (!host || !seg || !seg.key) return;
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
    $("#statusNote").textContent = `第 ${seg.no} 段 · 无修改，未写回`;
    toast("无修改，未写回");
    refreshVisibleStatuses().catch(() => {});
    return;
  }
  let statusOperation = null;
  let keepStatusPending = false;
  let savedStatus = "";
  try {
    const stateReply = await host.invokeEngineApi("editorState", []);
    const flags = (stateReply && stateReply.ok && stateReply.value) || {};
    const decisionReply = await host.sidecar.call("write.decide", {
      intent: confirm ? "confirm" : "save",
      state: {
        tracking: !!(flags.tracking || (flags.editFlags && flags.editFlags.tracking)),
        read_only: !!(flags.readOnly || flags.read_only || (flags.editFlags && flags.editFlags.readOnly)),
        locked: !!seg.locked,
        has_row_id: true,
        author: String(flags.author || ""),
      },
    });
    const decision = decisionReply && decisionReply.ok ? decisionReply.result : null;
    if (!decision || !decision.ok || !decision.allowed) {
      toast((decision && (decision.reason || toastError(decision.error)))
        || i18nText("workspace.toast.write_blocked", null, "写入被策略阻止"));
      return;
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
        $("#statusNote").textContent = `写回未发送 · ${reason} · 草稿已保留`;
        return;
      }
      // P0-01: write by the selected rowId. If the Engine view is stale or
      // unmounted, bridge/segment_api fetches just that row and uses a direct
      // PUT; it never writes the active view or polls/scrolls Engine.
      const write = await host.invokeEngineApi("writeSegment", [tokens, seg.key]);
      if (!write || !write.ok || !write.value || !write.value.ok) {
        const failure = write && (write.value && write.value.err || write.error);
        const reason = writeFailureText(failure);
        toast(i18nText("workspace.toast.write_failed", { reason }, reason));
        $("#statusNote").textContent = `写回译文失败：${reason} · 草稿已保留`;
        return;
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
          $("#statusNote").textContent = `写回后 Tag 校验失败 · ${verification.err} · 草稿已保留`;
          return;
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
      const confirmed = await host.invokeEngineApi("confirmSegment", [seg.no, seg.key]);
      if (!confirmed || !confirmed.ok || !confirmed.value || !confirmed.value.ok) {
        const failure = confirmed && (confirmed.value && confirmed.value.err || confirmed.error);
        toast(`译文已保存，但确认句段失败：${writeFailureText(failure)}（草稿已保留）`);
        $("#statusNote").textContent = "译文已保存 · 确认句段失败 · 草稿已保留";
        return;
      }
      const confirmedRowId = String(confirmed.value.rowId || "");
      if (confirmedRowId && confirmedRowId !== String(seg.key)) {
        toast(`确认行不一致（写入 ${seg.key}，确认 ${confirmedRowId}），请重试`);
        return;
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
    // 保存不等于“已编辑”：状态以服务端 meta.status 为准。PUT 成功响应
    // 带回了该行 meta.status，先据此更新本地投影；随后强制一次只读状态
    // 刷新核对（不能被写入前已在途的旧轮询压住这一行）。
    // 确认先乐观 confirmed（pending 12s），等 row-action-result/只读刷新回填。
    if (confirm) seg.status = "confirmed";
    else if (savedStatus) seg.status = normalizeStatus ? normalizeStatus(savedStatus) : savedStatus;
    // 全文过滤缓存同步：正文写回后补语料，状态补索引并在缓存上重算命中。
    patchFilterCorpusRow(seg);
    noteFilterStatusChange(seg.no, seg.status, true);
    refreshHitsAfterAction(seg, "write", 120);
    seg._dirty = false;
    seg._userEdited = false;
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    seg._draftRestored = false;
    seg._detailLoaded = false;
    if (confirm) getStatusDowngradeAllowed().delete(String(seg.key));
    else if (shouldWrite) getStatusDowngradeAllowed().add(String(seg.key));
    // memoQ 原生 autosave 可能晚到：watchdog 只读核对，未收敛时保留现场，绝不自动二次确认或覆盖后续编辑。
    if (confirm) armConfirmWatchdog(seg, joined, seg._localEditSeq);
    clearDraft(seg);
    if (autosaveNote()) autosaveNote().textContent = "草稿已保存";
    patchSegmentListRow(seg);
    // The user may have changed the active row while write/confirm was in
    // flight. Never push the completed row's content back into a different
    // editor; only update the editor if it still belongs to this row.
    const live = getSegments()[state.current];
    if (!confirm && live && String(live.key) === String(seg.key)) renderEditor(seg);
    $("#statusNote").textContent = confirm
      ? `第 ${seg.no} 段 · 已保存并确认`
      : `第 ${seg.no} 段 · 已保存`;
    toast(confirm ? "已确认当前段" : "已保存当前段");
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
        const current = getSegments()[state.current];
        if (!current || Number(current.no) !== Number(confirmedNo)) return;
        if (current._userEdited) return;
        const start = getSegments().findIndex((item) => Number(item.no) === Number(confirmedNo));
        const next = nextVisibleSegmentFrom(start);
        if (next) {
          selectSegment(next.no, "auto-advance");
          toast(`已提交第 ${confirmedNo} 段确认，跳到第 ${next.no} 段`);
        } else if (current && String(current.key) === String(seg.key)) {
          renderEditor(seg);
        }
      }, 0);
    }
  } catch (err) {
    toast(i18nText("workspace.toast.write_error", { reason: toastError(err) }, toastError(err)));
  } finally {
    if (statusOperation && !keepStatusPending) statusAuthority.clear(seg.key, statusOperation);
  }
}
    return {
      hydrateTargetTagTokens,
      missingTagAttrs,
      writeFailureText,
      saveCurrentSegment
    };
  }
  return { create };
})();
