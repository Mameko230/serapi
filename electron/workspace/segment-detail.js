/* Segment detail loading, cache and prefetch. */
(function () {
  if (window.SerapiSegmentDetail) return;

  const SOURCE_FIELDS = ["src", "srcLines", "srcRuns", "srcTags"];

  function sourceTokens(seg, RowCore, TagCore) {
    return TagCore.canonicalize(RowCore.rawTokens(seg && seg.srcRuns));
  }

  function sourceSignature(seg, RowCore, TagCore) {
    return JSON.stringify(sourceTokens(seg, RowCore, TagCore).map((token) => {
      if (!token) return null;
      if (token.t === "tag") return ["tag", token.canonicalKey];
      if (token.t === "text") return ["text", String(token.v || "")];
      return [String(token.t || "")];
    }));
  }

  function writableIdentityCount(seg, RowCore, TagCore) {
    return sourceTokens(seg, RowCore, TagCore).filter((token) => TagCore.hasWritableNativeRef(token)).length;
  }

  // A list-row/PM snapshot may omit native IDs that an earlier detail already
  // proved. Keep the stronger source only when its complete semantic token
  // sequence is identical; real source edits must never inherit old IDs.
  function mergeSourceSnapshot(current, candidate, RowCore, TagCore) {
    if (!current || !candidate || !current.srcRuns || !candidate.srcRuns) return candidate;
    if (sourceSignature(current, RowCore, TagCore) !== sourceSignature(candidate, RowCore, TagCore)) return candidate;
    if (writableIdentityCount(candidate, RowCore, TagCore) >= writableIdentityCount(current, RowCore, TagCore)) return candidate;
    const merged = Object.assign({}, candidate);
    for (const field of SOURCE_FIELDS) {
      if (current[field] !== undefined) merged[field] = current[field];
    }
    return merged;
  }

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const ctx = deps.ctx;
    const RowCore = deps.RowCore;
    const TagCore = deps.TagCore;
    const textProjection = deps.textProjection;
    const getDocumentGeneration = typeof deps.getDocumentGeneration === "function" ? deps.getDocumentGeneration : null;
    const getCurrentDocumentUrl = typeof deps.getCurrentDocumentUrl === "function" ? deps.getCurrentDocumentUrl : null;
    function captureDocumentIdentity() {
      if (!getDocumentGeneration) return null;
      return { generation: getDocumentGeneration(), docUrl: getCurrentDocumentUrl ? String(getCurrentDocumentUrl() || "") : "" };
    }
    function documentIdentityStale(identity) {
      return !!identity && (getDocumentGeneration() !== identity.generation
        || (getCurrentDocumentUrl && String(getCurrentDocumentUrl() || "") !== identity.docUrl));
    }
    // E283：写回分歧一次性告警集合（模块级，跨 detail 加载共享）。
    const writeDivergedNotified = new Set();
  // E293：从 runs 推导干净纯文本（徽章污染只存在于旧文本镜像里，runs 是权威）。
  function cleanTextsFromRuns(runs) {
    const lines = [""];
    const push = (run) => {
      if (!run) return;
      if (run.t === "newline") lines.push("");
      else if (run.t === "text") lines[lines.length - 1] += String(run.v == null ? "" : run.v);
      else if (run.t === "tag" && run.token) push(run.token);
    };
    if (Array.isArray(runs) && Array.isArray(runs[0])) {
      runs.forEach((line, index) => {
        if (index) lines.push("");
        (line || []).forEach(push);
      });
    } else (runs || []).forEach(push);
    return { lines, joined: lines.join(" ") };
  }

async function loadSegmentDetail(index) {
  if (ctx.workspaceSource !== "engine-listRows") return;
  const detailIdentity = captureDocumentIdentity();
  const __detailT0 = deps.PERF_ON ? performance.now() : 0;
  const host = window.serapiHost;
  const seg = ctx.segments[index];
  if (!host || !host.invokeEngineApi || !host.sidecar || !seg) return;
  const selection = deps.rowSwitch.capture(seg);
  if (seg._virtual || !seg.key) {
    ctx.virtualPriorityUntil = Date.now() + 1200;
    deps.loadVirtualBlock(seg.no).then(() => {
      if (!deps.rowSwitch.isCurrent(selection)) return;
      const live = ctx.segments[index];
      if (ctx.segments[ctx.state.current] !== live || !live || live._virtual || live._detailLoaded) return;
      loadSegmentDetail(index);
    }).catch(() => {});
    return;
  }
  if (seg._detailLoaded) {
    // The detail endpoint only runs once per segment. TM/TB and the preview
    // table must still refresh when the translator comes back to this row; the
    // caches make both instant.
    if (ctx.segments[ctx.state.current] === seg && !seg._hitsStartedOnSelect) {
      deps.loadHitsForSegment(seg, index);
      deps.scheduleLiveQaLint(seg, 0);
    }
    deps.loadContextForSegment(seg, index);
    return;
  }
  const detailRequest = deps.rowSwitch.beginRequest(selection);
  if (!detailRequest) return;
  seg._detailLoading = true;
  seg._detailUnavailable = false;
  // selectSegment/refresh already painted this row before requesting detail.
  // Replacing the editor DOM here only to paint the same provisional content
  // creates a second highlight range set (and a visible jitter) for no data
  // change. Only render when the editor is not showing this row's body yet.
  const alreadyPainted = ctx.segments[ctx.state.current] === seg
    && !!document.querySelector("#codePane .b-target-editor");
  if (ctx.segments[ctx.state.current] === seg && !alreadyPainted) deps.renderEditor(seg);
  const editSeqAtRead = Number(seg._localEditSeq) || 0;
  if (ctx.workspaceSource === "engine-listRows") {
    ctx.qaIssues = [];
    // E282: 不得清空 ctx.hits。命中面板的唯一所有者是 loadHitsForSegment
    // （rowId 身份，与 detail 加载相互独立）；这里清空后 scheduleAmbientWork
    // 的 renderHits 会把“正在读取”或真实命中画成假的「没有记忆或术语命中」。
    deps.applyTermHighlights();
    deps.scheduleAmbientWork(seg, index, 0);
  }
  try {
    let raw = null;
    let detail = null;
    let cacheCandidate = null;
    const detailKey = String(seg.key);
    const cachedEntry = deps.segmentDetailCache.get(detailKey);
    const readDetail = async () => {
      if (cachedEntry && Date.now() - cachedEntry.at < deps.SEGMENT_DETAIL_CACHE_TTL_MS) {
        raw = cachedEntry.raw;
        return cachedEntry.detail;
      }
      const reply = await host.invokeEngineApi("readSegment", [seg.key]);
      if (!reply || !reply.ok || !reply.value) return null;
      const normalized = await host.sidecar.call("workspace.normalize_segment", { segment: reply.value });
      if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) return null;
      const candidate = normalized.result.segment || {};
      // readSegment can fall back to the active view. A detail for another row
      // must never overwrite this row's identity (no/key/rowId).
      if (Number(candidate.no) !== Number(seg.no)) return null;
      if (candidate.key !== undefined && String(candidate.key) !== String(seg.key)) return null;
      raw = reply;
      cacheCandidate = { at: Date.now(), raw: reply, detail: candidate };
      return candidate;
    };
    // Plain selection/auto-advance must never focus the Engine row: activating
    // a row can flash the Engine surface and make memoQ rewrite its status.
    // If the virtual grid has not rendered this row, keep the loading
    // placeholder instead of activating or showing old detail.
    detail = await readDetail();
    if (documentIdentityStale(detailIdentity)) return;
    if (detail && textProjection && typeof textProjection.projectSegmentText === "function") {
      textProjection.projectSegmentText(detail);
    }
    if (!deps.rowSwitch.isCurrent(selection, detailRequest)
        || ctx.segments[ctx.state.current] !== seg) return;
    if (cacheCandidate) deps.segmentDetailCache.set(detailKey, cacheCandidate);
    if (!detail) {
      seg._detailLoaded = false;
      seg._detailLoading = false;
      seg._detailUnavailable = true;
      if (ctx.segments[ctx.state.current] === seg) {
        // The provisional editable body is already on screen. Replacing it on
        // a failed detail read destroys and recreates the term-highlight DOM
        // (visible highlight jitter) without adding any text.
        // E380: _detailLoading is false again, so release the highlight pass
        // that renderPunctuationView() skipped while it was loading. Reuse the
        // existing term-highlight debounce that feeds the single coalesced
        // punctuation/quote/term-adjacent scheduler; do not repaint the editor.
        if (!alreadyPainted) deps.renderEditor(seg);
        else deps.scheduleTermHighlights({ force: true });
        // Hits are rowId-based and do not need the Engine detail view. Load
        // them even when the virtual row is not rendered/activated.
        if (!seg._hitsStartedOnSelect) deps.loadHitsForSegment(seg, index).catch(() => {});
        deps.scheduleHitsPrefetch(seg, index);
        // Segment detail can be unavailable until memoQ materializes the row,
        // but the preview-context table is a separate document API. Load it
        // here so the first row's segment info does not require a round-trip
        // through another segment.
        deps.loadContextForSegment(seg, index);
      }
      return;
    }
    seg._detailLoaded = true;
    seg._detailUnavailable = false;
    const safeDetail = mergeSourceSnapshot(seg, Object.assign({}, detail), RowCore, TagCore);
    delete safeDetail.no; delete safeDetail.key; delete safeDetail.rowId;
    // E284：IME 组合期间同样视为 localEditing——DOM 持有未提交合成文字而
    // model 没有，此刻重绘编辑器会销毁合成；合成结束后的 input 会从 DOM 重建 model。
    const localEditing = !!seg._userEdited || !!seg._rejecting
      || (Number(seg._localEditSeq) || 0) !== editSeqAtRead
      || (typeof deps.isComposing === "function" && deps.isComposing());
    let draftPrompted = false;
    if (localEditing) {
      // The request may have been issued before the translator started typing.
      // Merge metadata/status only; never replace the live target model or DOM.
      const metadata = Object.assign({}, safeDetail);
      delete metadata.tgt;
      delete metadata.tgtLines;
      delete metadata.tgtRuns;
      delete metadata.tgtTags;
      Object.assign(seg, metadata);
      // E280: the translator typed before the detail arrived, so the !localEditing
      // branch never stored the baseline. Record it now from the server copy so
      // the next debounced draft captures a trustworthy baseTgt instead of the
      // user's own text (which guaranteed a false conflict on every restore).
      seg._serverTgt = String(safeDetail.tgt || "");
      seg._hasTags = Array.isArray(seg.tgtRuns)
        && seg.tgtRuns.some((line) => Array.isArray(line)
          && line.some((run) => run && run.t === "tag"));
    } else {
      // E283（P0-03 不丢译文）回看同闸：写回成功后本地即权威。回读 detail 与
      // 本地不一致只可能是服务端滞后副本（memoQ 原生 autosave 晚到），不得
      // 用旧文本顶掉用户刚确认的内容——剥离 tgt 四件套后照合并其余元数据；
      // 一致则视为服务端已收敛，解除写回权威标记，恢复正常远端更新语义。
      if (seg._localWrittenTgt !== undefined && safeDetail.tgt !== undefined) {
        if (String(safeDetail.tgt) !== String(seg.tgt || "")) {
          // E293 自愈：旧版把 Tag 徽章文本写进了本地 tgt，而 runs 始终干净。
          // 服务端副本与「runs 推导的干净文本」一致时这是假分歧——收敛并解除
          // 写回权威，否则该段会被 E283 守卫永久锁死在本地旧副本上。
          const clean = textProjection && typeof textProjection.cleanText === "function"
            ? textProjection.cleanText(seg, "tgt")
            : cleanTextsFromRuns(seg.tgtRuns);
          if (String(safeDetail.tgt) === clean.joined) {
            seg.tgtLines = clean.lines;
            seg.tgt = clean.joined;
            delete seg._localWrittenTgt;
            delete seg._writeDiverged;
          } else {
            delete safeDetail.tgt; delete safeDetail.tgtLines;
            delete safeDetail.tgtRuns; delete safeDetail.tgtTags;
            seg._writeDiverged = true;
            const dk = String(seg.key || seg.no);
            if (!writeDivergedNotified.has(dk)) {
              writeDivergedNotified.add(dk);
              deps.toast(`第 ${seg.no} 段：服务端副本与本地写回不一致，已保留本地`);
            }
          }
        } else {
          delete seg._localWrittenTgt;
        }
      }
      Object.assign(seg, safeDetail);
      seg._serverTgt = String(seg.tgt || "");
      // E298：草稿只写不自动恢复。存在可恢复差异时挂 _draftPending 并弹
      // 三态对话框（恢复/丢弃/稍后），由用户显式决定——绝不在此自动写回。
      draftPrompted = deps.markDraftPending(seg);
      seg._hasTags = Array.isArray(raw.value.tokens) && raw.value.tokens.some((t) => t && t.t === "tag");
    }
    if (ctx.segments[ctx.state.current] !== seg) return;
    // The row text is ready now. Make the editor editable before the optional
    // segment metadata and QA lint finish; those panes update independently.
    seg._detailLoading = false;
    // First priority is the editable body. The full 2k+ row skeleton can
    // take hundreds of ms to lay out; never put it in front of the editor.
    if (!localEditing) deps.renderEditor(seg);
    else {
      deps.$("#targetState").textContent = deps.targetStateText(seg);
      deps.applyLimitSnapshot(seg, deps.computeLimitSnapshot(seg));
      // E380: a row edited while its detail was in flight never gets the
      // detail-success renderEditor(), so schedule the same post-render
      // highlight pass now that _detailLoading is false. Without this, the
      // punctuation/quote ranges stay unpainted until the next input.
      deps.scheduleTermHighlights({ force: true });
    }
    if (deps.PERF_ON) deps.perfAdd("detailFirstEditable", performance.now() - __detailT0);
    // Start the slow TM/TB request alongside QA; segment metadata is no longer
    // part of the visible info panel.
    if (!seg._hitsStartedOnSelect) deps.loadHitsForSegment(seg, index).catch(() => {});
    deps.loadContextForSegment(seg, index);
    deps.scheduleLiveQaLint(seg, 0);
    // Metadata/QA are background work now. Defer the full list repaint so it
    // cannot sit in the same task as the first editable frame on long docs.
    setTimeout(() => {
      if (!deps.rowSwitch.isCurrent(selection, detailRequest)
          || ctx.segments[ctx.state.current] !== seg) return;
      deps.renderSegmentList();
      deps.scheduleAmbientWork(seg, index, 0);
    }, 60);
    if (localEditing) {
      // Keep the caret/content exactly where the translator left it.
      deps.$("#targetState").textContent = deps.targetStateText(seg);
      deps.applyLimitSnapshot(seg, deps.computeLimitSnapshot(seg));
    }
    // E298：草稿恢复由三态对话框显式完成（app.js promptDraftRestore），
    // detail 到达路径不再自动恢复/提示覆盖——对话框本身会 toast 结果。
    deps.scheduleHitsPrefetch(seg, index);
    prefetchNextSegmentDetail(index);
    deps.$("#statusNote").textContent = localEditing
      ? `第 ${seg.no} 段 · 本地编辑已保留`
      : draftPrompted ? `第 ${seg.no} 段 · 已载入译文（有本地草稿待决定）`
      : `第 ${seg.no} 段 · 已载入译文`;
  } catch (_) {
    if (!deps.rowSwitch.isCurrent(selection, detailRequest)
        || ctx.segments[ctx.state.current] !== seg) return;
    seg._detailLoaded = false;
    seg._detailLoading = false;
    seg._detailUnavailable = true;
    if (ctx.segments[ctx.state.current] === seg) deps.renderEditor(seg);
  }
}

async function prefetchSegmentDetail(seg) {
  if (!seg || !seg.key || seg._virtual || seg._detailLoaded) return;
  const key = String(seg.key);
  if (deps.segmentDetailCache.has(key) || deps.segmentDetailInFlight.has(key)) return;
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return;
  if (ctx.workspaceSource !== "engine-listRows") return;
  const prefetchIdentity = captureDocumentIdentity();
  const task = (async () => {
    try {
      const reply = await host.invokeEngineApi("readSegment", [key]);
      if (!reply || !reply.ok || !reply.value) return;
      const normalized = await host.sidecar.call("workspace.normalize_segment", { segment: reply.value });
      if (documentIdentityStale(prefetchIdentity)) return;
      if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) return;
      const detail = normalized.result.segment || {};
      if (Number(detail.no) !== Number(seg.no)) return;
      if (detail.key !== undefined && String(detail.key) !== key) return;
      if (textProjection && typeof textProjection.projectSegmentText === "function") {
        textProjection.projectSegmentText(detail);
      }
      if (documentIdentityStale(prefetchIdentity)) return;
      deps.segmentDetailCache.set(key, { at: Date.now(), raw: reply, detail });
    } catch (_) {}
  })().finally(() => deps.segmentDetailInFlight.delete(key));
  deps.segmentDetailInFlight.set(key, task);
}

function prefetchNextSegmentDetail(index) {
  const start = Number(index);
  if (!Number.isFinite(start) || start < 0) return;
  const next = deps.nextVisibleSegmentFrom(start);
  if (next) prefetchSegmentDetail(next);
}

    return { load: loadSegmentDetail, prefetch: prefetchSegmentDetail, prefetchNext: prefetchNextSegmentDetail };
  }

  window.SerapiSegmentDetail = { create, mergeSourceSnapshot };
})();
