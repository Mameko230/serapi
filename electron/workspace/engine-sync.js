// engine-sync.js —— app.js 拆分第五批a：远端补丁 + 虚拟块加载 + 引擎刷新路径（纯移动，零行为变化）
window.SerapiEngineSync = (() => {
  'use strict';
function create(deps) {
  function canonicalDocumentKey(value) {
    const core = deps.window && deps.window.SerapiPersistenceCore || (typeof window !== "undefined" ? window.SerapiPersistenceCore : null);
    if (core && typeof core.canonicalDocumentKey === "function") return core.canonicalDocumentKey(value);
    try { const u = new URL(String(value || "")); let p = u.pathname.replace(/\/+$/, "") || "/"; return u.origin + p; } catch (_) { return ""; }
  }
    const {
    document,
    window,
    $,
    state,
    PERF_ON,
    perfAdd,
    textProjection,
    editorInput,
    statusAuthority,
    rowSwitch,
    similarSeen,
    statusDowngradeAllowed,
    statusVerifyTimers,
    scheduleStatusVerification,
    hitsCache,
    hitsManager,
    writeDivergedNotified,
    remoteContentRows,
    remoteConflictNotified,
    REMOTE_CONTENT_FIELDS,
    virtualLoadedBlocks,
    virtualLoadingBlocks,
    virtualBlockPromises,
    virtualBlockLoadedAt,
    virtualBlockStale,
    VIRTUAL_BLOCK_SIZE,
    VIRTUAL_BLOCK_TTL_MS,
    isConfirmedStatusValue,
    scheduleRemoteHitsInvalidation,
    markVirtualBlockStaleForRowNo,
    segRowHeight,
    renderSegmentList,
    resetSegmentListForDocumentChange,
    mergeVirtualRows,
    makeVirtualPlaceholder,
    patchSegmentListRow,
    renderEditor,
    restoreRememberedRow,
    loadSegmentDetail,
    saveDraftNow,
    saveDraft,
    applySnapshot,
    updateDataSource,
    scheduleAmbientWork,
    refreshVisibleStatuses,
    rememberWorkspaceRows,
    ensureVirtualScaffold,
    enableVirtualRows,
    rowsSignature,
    resetDocumentFilterForDocumentChange,
    scheduleSimilarRefresh,
    clearNativeStatusFilter,
    i18nText,
    toast,
    normalizeStatus,
    statusRank,
    noteFilterStatusChange,
    scheduleSegmentListRender,
    scheduleDetailSync,
    scheduleLiveQaLint,
    targetStateText,
    refreshHitsAfterAction,
    refreshNativeProgress,
    resetNativeProgressForDocumentChange,
    notifyInlineAssistDocumentChanged,
    notifyInlineAssistRow,
    refreshPageMeta,
    statusLabel,
    } = deps;
    const getCurrentDocumentUrl = deps.getCurrentDocumentUrl;
    const setCurrentDocumentUrl = deps.setCurrentDocumentUrl;
    const getDocumentRowTotal = deps.getDocumentRowTotal;
    const setDocumentRowTotal = deps.setDocumentRowTotal;
    const getEngineDataPollTimer = deps.getEngineDataPollTimer;
    const setEngineDataPollTimer = deps.setEngineDataPollTimer;
    const getEngineRefreshInFlight = deps.getEngineRefreshInFlight;
    const setEngineRefreshInFlight = deps.setEngineRefreshInFlight;
    const getEngineRefreshQuietUntil = deps.getEngineRefreshQuietUntil;
    const setEngineRefreshQuietUntil = deps.setEngineRefreshQuietUntil;
    const getEngineRefreshTimer = deps.getEngineRefreshTimer;
    const setEngineRefreshTimer = deps.setEngineRefreshTimer;
    const getEngineRefreshTries = deps.getEngineRefreshTries;
    const setEngineRefreshTries = deps.setEngineRefreshTries;
    const getFilterIsActive = deps.getFilterIsActive;
    const getFilterNativeClearRetryAt = deps.getFilterNativeClearRetryAt;
    const setFilterNativeClearRetryAt = deps.setFilterNativeClearRetryAt;
    const getFilterNativeStatusActive = deps.getFilterNativeStatusActive;
    const getFilterNativeStatusBusy = deps.getFilterNativeStatusBusy;
    const getHits = deps.getHits;
    const setHits = deps.setHits;
    const getHitsError = deps.getHitsError;
    const setHitsError = deps.setHitsError;
    const getHitsLoading = deps.getHitsLoading;
    const setHitsLoading = deps.setHitsLoading;
    const getHitsLoadingKey = deps.getHitsLoadingKey;
    const setHitsLoadingKey = deps.setHitsLoadingKey;
    const getJumpBusy = deps.getJumpBusy;
    const getJumpLockTarget = deps.getJumpLockTarget;
    const setJumpLockTarget = deps.setJumpLockTarget;
    const getJumpLockUntil = deps.getJumpLockUntil;
    const setJumpLockUntil = deps.setJumpLockUntil;
    const getLastRowsSignature = deps.getLastRowsSignature;
    const setLastRowsSignature = deps.setLastRowsSignature;
    const getPreviewContextDoc = deps.getPreviewContextDoc;
    const setPreviewContextDoc = deps.setPreviewContextDoc;
    const getPreviewRows = deps.getPreviewRows;
    const setPreviewRows = deps.setPreviewRows;
    const getRemoteContentTimer = deps.getRemoteContentTimer;
    const setRemoteContentTimer = deps.setRemoteContentTimer;
    const getSegWindowState = deps.getSegWindowState;
    const getSegments = deps.getSegments;
    const getSimilarCandidates = deps.getSimilarCandidates;
    const setSimilarCandidates = deps.setSimilarCandidates;
    const getSimilarDetailOpen = deps.getSimilarDetailOpen;
    const setSimilarDetailOpen = deps.setSimilarDetailOpen;
    const getSimilarFullCorpus = deps.getSimilarFullCorpus;
    const setSimilarFullCorpus = deps.setSimilarFullCorpus;
    const getVirtualDocumentUrl = deps.getVirtualDocumentUrl;
    const setVirtualDocumentUrl = deps.setVirtualDocumentUrl;
    const getVirtualPriorityUntil = deps.getVirtualPriorityUntil;
    const getVirtualRowsEnabled = deps.getVirtualRowsEnabled;
    const setVirtualRowsEnabled = deps.setVirtualRowsEnabled;
    const getVirtualScrollTimer = deps.getVirtualScrollTimer;
    const setVirtualScrollTimer = deps.setVirtualScrollTimer;
    const getVirtualTotal = deps.getVirtualTotal;
    const setVirtualTotal = deps.setVirtualTotal;
    const getWorkspaceEpoch = deps.getWorkspaceEpoch;
    const getWorkspaceSource = deps.getWorkspaceSource;
    const getFreshStatusAvailable = deps.getFreshStatusAvailable;
    const hasPendingRememberedRowRestore = typeof deps.hasPendingRememberedRowRestore === "function"
      ? deps.hasPendingRememberedRowRestore
      : () => false;
    const rememberedRowForDocument = typeof deps.rememberedRowForDocument === "function"
      ? deps.rememberedRowForDocument
      : () => null;
    // E385: open the first data window at the remembered row instead of the
    // bridge's default first 100 rows. jumpToRows returns the target-centered
    // window atomically; restoreRememberedRow still verifies the saved key.
    async function jumpToRememberedRows(docUrl, rememberedHint) {
      const host = window.serapiHost;
      const remembered = rememberedHint || rememberedRowForDocument(String(docUrl || "").trim());
      if (!host || !host.invokeEngineApi || !remembered || !remembered.no) return null;
      try {
        const jumped = await host.invokeEngineApi("jumpToRows", [Number(remembered.no)]);
        const payload = jumped && jumped.ok !== false ? (jumped.value || jumped) : null;
        const rows = payload && payload.ok && Array.isArray(payload.rows) ? payload.rows : [];
        const hasTarget = rows.some((row) => Number(row && (row.rowNo !== undefined ? row.rowNo : row.no)) === Number(remembered.no));
        if (hasTarget) return { ok: true, value: { ok: true, rows, total: payload.total } };
      } catch (_) {}
      return null;
    }

    // E386: a periodic listRows poll often differs only in status (confirm /
    // verify). Compare the raw listed content with the live rows (allowing the
    // 240-char list summary against a longer detail-loaded target) so a
    // status/rate-only poll can be projected in place instead of replacing the
    // snapshot and rebuilding the editor.
    function liveTextMatchesListed(rawText, liveText) {
      const raw = String(rawText == null ? "" : rawText).replace(/\r\n?|\n/g, " ");
      const live = String(liveText == null ? "" : liveText);
      if (raw === live) return true;
      const summary = raw.slice(0, 240);
      return live === summary || (live.length > 240 && live.slice(0, 240) === summary);
    }
    function liveRowsMatchListed(rows) {
      const currentSegs = getSegments();
      if (!Array.isArray(rows) || !rows.length || rows.length !== currentSegs.length) return false;
      const byIdentity = new Map();
      for (const seg of currentSegs) {
        if (!seg || seg._virtual || seg._loading) return false;
        const id = Number(seg.no) + "\u0001" + String(seg.key || "");
        if (byIdentity.has(id)) return false;
        byIdentity.set(id, seg);
      }
      for (const row of rows) {
        if (!row) return false;
        const seg = byIdentity.get(Number(row.rowNo) + "\u0001" + String(row.rowId || row.key || ""));
        if (!seg) return false;
        if (!liveTextMatchesListed(row.src, seg.src) || !liveTextMatchesListed(row.tgt, seg.tgt)) return false;
        if (!!row.locked !== !!seg.locked) return false;
        if (Array.isArray(row.srcTags) && Array.isArray(seg.srcTags) && row.srcTags.length !== seg.srcTags.length) return false;
        if (Array.isArray(row.tgtTags) && Array.isArray(seg.tgtTags) && row.tgtTags.length !== seg.tgtTags.length) return false;
      }
      return true;
    }
    function applyStatusOnlyRefresh(nextSegments) {
      if (!Array.isArray(nextSegments)) return false;
      const currentSegs = getSegments();
      if (!currentSegs.length || nextSegments.length !== currentSegs.length) return false;
      if (currentSegs.some((seg) => !seg || seg._virtual || seg._loading)) return false;
      const byIdentity = new Map();
      for (const seg of currentSegs) {
        byIdentity.set(Number(seg.no) + "\u0001" + String(seg.key || ""), seg);
      }
      const current = currentSegs[state.current] || null;
      let changed = false;
      let currentChanged = false;
      let confirmedCurrent = null;
      const pairs = [];
      for (const next of nextSegments) {
        if (!next) return false;
        const seg = byIdentity.get(Number(next.no) + "\u0001" + String(next.key || ""));
        if (!seg) return false;
        pairs.push([seg, next]);
      }
      for (const [seg, next] of pairs) {
        if (next.rate !== undefined && next.rate !== null && Number(next.rate) !== Number(seg.rate)) {
          seg.rate = next.rate;
          patchSegmentListRow(seg);
          changed = true;
        }
        const nextStatus = normalizeStatus ? normalizeStatus(next.status) : String(next.status || "");
        if (!nextStatus) continue;
        const key = String(seg.key || "");
        if (!statusAuthority.canProject({ key, status: nextStatus, source: "listRows" })) continue;
        // E408: an authoritative listRows observation consumes the one-shot
        // local-write downgrade allowance, even when the status is unchanged.
        const allowDowngrade = statusDowngradeAllowed.has(key);
        if (nextStatus === seg.status) {
          if (allowDowngrade) statusDowngradeAllowed.delete(key);
          continue;
        }
        const currentRank = statusRank(seg.status);
        const incomingRank = statusRank(nextStatus);
        const protectedDowngrade = currentRank >= statusRank("confirmed")
          && incomingRank < currentRank && !allowDowngrade;
        if (protectedDowngrade && getFreshStatusAvailable() !== false) {
          if (typeof scheduleStatusVerification === "function") scheduleStatusVerification(seg);
          continue;
        }
        if (allowDowngrade) statusDowngradeAllowed.delete(key);
        const wasConfirmed = isConfirmedStatusValue(seg.status);
        seg.status = nextStatus;
        noteFilterStatusChange(seg.no, nextStatus, false);
        patchSegmentListRow(seg);
        changed = true;
        if (seg === current) currentChanged = true;
        if (seg === current && !wasConfirmed && isConfirmedStatusValue(nextStatus)) confirmedCurrent = seg;
      }
      if (changed) {
        if (getFilterIsActive()) scheduleSegmentListRender(60);
        if (currentChanged && current) {
          const stateEl = $("#targetState");
          if (stateEl) stateEl.textContent = targetStateText(current);
          if (!current._confirmSettling && typeof statusLabel === "function") {
            const noteEl = $("#statusNote");
            if (noteEl) noteEl.textContent = `第 ${current.no} 段 · ${statusLabel(current.status)}`;
          }
        }
        if (confirmedCurrent) refreshHitsAfterAction(confirmedCurrent, "remote-confirm", 150);
        if (typeof refreshNativeProgress === "function") refreshNativeProgress();
      }
      return true;
    }
    async function readInitialRowsForDocument(docUrl) {
      let targetUrl = String(docUrl || "").trim();
      if (!targetUrl) {
        try { const info = await window.serapiHost.info(); targetUrl = String((info && info.engineUrl) || ""); } catch (_) {}
      }
      const jumped = await jumpToRememberedRows(targetUrl);
      if (jumped) { jumped.docUrl = targetUrl; return jumped; }
      const listed = await window.serapiHost.invokeEngineApi("listRows", []);
      if (listed) listed.docUrl = targetUrl;
      return listed;
    }
function applyRemoteSegment(remote) {
  if (!remote || getWorkspaceSource() !== "engine-listRows") return;
  if (textProjection && typeof textProjection.projectSegmentText === "function") {
    textProjection.projectSegmentText(remote);
  }
  remote = window.SerapiSegmentDetail.mergeSourceSnapshot(getSegments()[Number(remote.no) - 1], remote, window.SerapiRowCore, window.SerapiTagCore); const no = Number(remote.no);
  if (!Number.isFinite(no) || no < 1) return;
  const target = getSegments()[no - 1];
  if (!target) return;
  if (target._virtual || target._loading) {
    markVirtualBlockStaleForRowNo(no);
    return;
  }
  // E284：IME 组合期间 DOM 有未提交的合成文字而 model 没有，此刻重绘会销毁合成并跳光标；推迟到 compositionend 重放。
  if (state.current === no - 1 && editorInput.isComposing()) { target._deferredRemote = remote; return; }
  const oldStatus = normalizeStatus(target.status);
  const nextStatus = normalizeStatus(remote.status);
  const sourceChanged = String(target.src || "") !== String(remote.src || "");
  const targetChanged = String(target.tgt || "") !== String(remote.tgt || "");
  const textChanged = sourceChanged || targetChanged;
  const statusChanged = oldStatus !== nextStatus;
  const rateChanged = remote.rate !== undefined && remote.rate !== null
    && Number(remote.rate) !== Number(target.rate);
  // Engine DOM row events can carry a stale, lower status (observed after
  // document switches: DOM says untranslated while rowStatuses/listRows say
  // edited). Never let that remote mirror downgrade the canonical server state.
  const statusDowngrade = statusChanged && statusRank(nextStatus) < statusRank(oldStatus);
  const applyStatus = statusChanged && !statusDowngrade;
  const becameConfirmed = isConfirmedStatusValue(nextStatus) && !isConfirmedStatusValue(oldStatus);
  // E283：与本地一致的推送在 early return 之前先解除写回权威标记（收敛）。
  if (target._localWrittenTgt !== undefined && remote.tgt !== undefined
      && String(remote.tgt) === String(target.tgt || "")) {
    delete target._localWrittenTgt;
  }
  if (!textChanged && !applyStatus && !rateChanged) return;
  if (target._dirty || target._userEdited || target._rejecting) {
    target._remoteUpdated = true;
    const conflictKey = String(target.key || target.no);
    if (!remoteConflictNotified.has(conflictKey)) {
      remoteConflictNotified.add(conflictKey);
      toast(i18nText("workspace.toast.remote_conflict", { no: target.no }, "远端已更新，本地草稿已保留"));
    }
    return;
  }
  // E283（P0-03 不丢译文）：写回权威窗口。写回成功且用户未再编辑时本地即权威：远端不一致副本不得覆盖；一致则收敛，解除权威。
  if (target._localWrittenTgt !== undefined) {
    if (remote.tgt !== undefined && String(remote.tgt) !== String(target.tgt || "")) {
      target._remoteUpdated = true;
      const divergedKey = String(target.key || target.no);
      if (!writeDivergedNotified.has(divergedKey)) {
        writeDivergedNotified.add(divergedKey);
        toast(i18nText("workspace.toast.write_diverged", { no: target.no }, `第 ${target.no} 段：远端副本与本地写回不一致，已保留本地`));
      }
      return;
    }
    if (remote.tgt !== undefined) delete target._localWrittenTgt;
  }
  for (const field of REMOTE_CONTENT_FIELDS) {
    if (field === "status" && !applyStatus) continue;
    if (remote[field] !== undefined) target[field] = remote[field];
  }
  if (remote.key) target.key = remote.key;
  target._remoteUpdatedAt = Date.now();
  if (typeof notifyInlineAssistRow === "function") notifyInlineAssistRow(target);
  if (applyStatus) noteFilterStatusChange(target.no, nextStatus, false);
  if (applyStatus && getFilterIsActive()) scheduleSegmentListRender(60);
  patchSegmentListRow(target);
  if (state.current === no - 1) {
    if (textChanged) {
      target._detailLoaded = false;
      scheduleDetailSync(320);
      renderEditor(target);
      scheduleLiveQaLint(target, 320);
    }
    $("#targetState").textContent = targetStateText(target);
    $("#statusNote").textContent = `第 ${target.no} 段 · ${statusLabel(target.status)}`;
    if (becameConfirmed) refreshHitsAfterAction(target, "remote-confirm", 150);
    if (sourceChanged) refreshHitsAfterAction(target, "remote-source", 150);
  }
  if (applyStatus) refreshNativeProgress();
}
// E394: memoQ updates a row's similarity when a TM match is inserted. The
// workspace edits locally before saving, so the Engine meta may still carry the
// old matchRate; mirror the inserted TM hit's rate optimistically. The next
// listRows/write response stays authoritative and overrides it when the server
// meta changes. TB hits do not change similarity; malformed rates are ignored.
function noteHitInserted(seg, hit) {
  if (!seg || !hit || hit.type !== "TM") return false;
  const match = String(hit.rate == null ? "" : hit.rate).match(/\d+(?:\.\d+)?/);
  if (!match) return false;
  const rate = Math.round(Number(match[0]));
  if (!Number.isFinite(rate) || rate < 0) return false;
  if (Number(seg.rate) === rate) return false;
  seg.rate = rate;
  patchSegmentListRow(seg);
  return true;
}
function queueRemoteContentRows(rows) {
  if (!Array.isArray(rows) || !rows.length || getWorkspaceSource() !== "engine-listRows") return;
  let anyConfirmed = false;
  for (const row of rows) {
    const no = Number(row && row.rowNo);
    if (!Number.isFinite(no) || no < 1) continue;
    remoteContentRows.set(no, row);
    const seg = getSegments()[no - 1];
    if (!seg || seg._virtual || seg._loading) markVirtualBlockStaleForRowNo(no);
    if (isConfirmedStatusValue(row.status)) anyConfirmed = true;
  }
  if (anyConfirmed) scheduleRemoteHitsInvalidation();
  if (!remoteContentRows.size) return;
  clearTimeout(getRemoteContentTimer());
  setRemoteContentTimer(setTimeout(flushRemoteContentRows, 90));
}

async function flushRemoteContentRows() {
  const rows = Array.from(remoteContentRows.values());
  remoteContentRows.clear();
  if (!rows.length || getWorkspaceSource() !== "engine-listRows") return;
  const loaded = [];
  for (const row of rows) {
    const no = Number(row && row.rowNo);
    const seg = no >= 1 ? getSegments()[no - 1] : null;
    if (!seg || seg._virtual || seg._loading) {
      markVirtualBlockStaleForRowNo(no);
      continue;
    }
    loaded.push(row);
  }
  if (!loaded.length) return;
  const host = window.serapiHost;
  if (!host || !host.sidecar) return;
  const generation = documentGeneration;
  const seq = (remoteNormalizeSeq += 1, remoteNormalizeSeq);
  let reply = null;
  try {
    reply = await host.sidecar.call("workspace.normalize", {
      rows: loaded,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    });
  } catch (_) { return; }
  if (seq !== remoteNormalizeSeq || generation !== documentGeneration) return;
  if (!reply || !reply.ok || !reply.result) return;
  for (const remote of reply.result.segments || []) applyRemoteSegment(remote);
}

function loadVirtualBlock(rowNo, background) {
  if (!getVirtualRowsEnabled()) return Promise.resolve(false);
  // During a document swap the virtual URL is cleared before listRows and
  // workspace.normalize await. Do not let a timer/load that starts in that
  // window fetch the next document's block and merge it into the old list.
  if (!getVirtualDocumentUrl() || getVirtualDocumentUrl() !== getCurrentDocumentUrl()) return Promise.resolve(false);
  const blockStart = Math.max(0, Math.floor((Number(rowNo) - 1) / VIRTUAL_BLOCK_SIZE) * VIRTUAL_BLOCK_SIZE);
  const blockKey = blockStart + 1;
  const loaded = virtualLoadedBlocks.has(blockKey);
  const stale = virtualBlockStale.has(blockKey);
  const expired = loaded && Date.now() - (virtualBlockLoadedAt.get(blockKey) || 0) > VIRTUAL_BLOCK_TTL_MS;
  if (loaded && !stale && !expired) return Promise.resolve(true);
  if (loaded) {
    virtualLoadedBlocks.delete(blockKey);
    virtualBlockStale.delete(blockKey);
  }
  if (virtualBlockPromises.has(blockKey)) return virtualBlockPromises.get(blockKey);
  let promise = null;
  promise = loadVirtualBlockNow(rowNo, background).finally(() => {
    if (virtualBlockPromises.get(blockKey) === promise) virtualBlockPromises.delete(blockKey);
  });
  virtualBlockPromises.set(blockKey, promise);
  return promise;
}

const virtualBlockContext = {
  get virtualRowsEnabled() { return getVirtualRowsEnabled(); },
  get virtualLoadedBlocks() { return virtualLoadedBlocks; },
  get virtualLoadingBlocks() { return virtualLoadingBlocks; },
  get virtualBlockLoadedAt() { return virtualBlockLoadedAt; },
  get virtualBlockStale() { return virtualBlockStale; },
  get segments() { return getSegments(); },
  get state() { return state; },
};

let virtualBlockController = null;
// E296: 远端规范化序号计数器。拆分前是 app.js 全局 getter/setter 对，拆分后
// flushRemoteContentRows（模块级函数）取不到 create 内解构的 deps，每次
// flush 都 ReferenceError。该序号只服务于本模块的去重闸，收归模块私有状态。
let remoteNormalizeSeq = 0;
function getVirtualBlockController() {
  if (virtualBlockController) return virtualBlockController;
  const factory = window.SerapiVirtualBlock;
  if (!factory || typeof factory.create !== "function") return null;
  virtualBlockController = factory.create({
    document, window, ctx: virtualBlockContext, VIRTUAL_BLOCK_SIZE,
    mergeVirtualRows, makeVirtualPlaceholder, renderSegmentList, patchSegmentListRow, renderEditor, loadSegmentDetail,
    enableVirtualRows, getDocumentRowTotal,
    getDocumentGeneration: () => documentGeneration,
  });
  return virtualBlockController;
}

async function loadVirtualBlockNow(rowNo, background) {
  if (!getVirtualRowsEnabled() || !getVirtualDocumentUrl()
      || getVirtualDocumentUrl() !== getCurrentDocumentUrl()) return false;
  const controller = getVirtualBlockController();
  return controller ? controller.loadNow(rowNo, background) : false;
}

// E307: fetch the remembered row's block before the first list paint.
async function preloadRememberedBlock(rowNo, expectedKey) {
  const controller = getVirtualBlockController();
  return controller ? controller.preload(rowNo, expectedKey) : false;
}

function scheduleVirtualScroll() {
  const filterActive = typeof getFilterIsActive === "function" ? getFilterIsActive() : false;
  if (!getVirtualRowsEnabled() || filterActive) return;
  clearTimeout(getVirtualScrollTimer());
  setVirtualScrollTimer(setTimeout(() => {
    const nowFilterActive = typeof getFilterIsActive === "function" ? getFilterIsActive() : false;
    if (nowFilterActive || !getVirtualRowsEnabled() || !getVirtualDocumentUrl()
        || getVirtualDocumentUrl() !== getCurrentDocumentUrl()) return;
    const list = document.querySelector("#segList");
    if (!list) return;
    let anchor = 0;
    if (getSegWindowState() && getSegWindowState().rows && getSegWindowState().offsets) {
      const top = list.scrollTop;
      let lo = 0, hi = getSegWindowState().rows.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (getSegWindowState().offsets[mid] + segRowHeight(getSegWindowState().rows[mid].no) <= top) lo = mid + 1;
        else hi = mid;
      }
      anchor = Number(getSegWindowState().rows[Math.min(lo, getSegWindowState().rows.length - 1)]?.no) || 1;
    } else {
      const box = list.getBoundingClientRect();
      const nodes = list.querySelectorAll(".seg");
      for (let i = 0; i < nodes.length; i += 1) {
        if (nodes[i].getBoundingClientRect().bottom > box.top + 8) {
          anchor = Number(nodes[i].dataset.no) || 1;
          break;
        }
      }
    }
    if (!anchor) anchor = 1;
    // Windowed DOM only covers the last rendered viewport; move the window
    // with the scroll position even when the target block is already cached.
    if (getSegWindowState()) renderSegmentList({ followScroll: true });
    // Scrolling only loads data around the viewport. It must never change the
    // current/focus row: memoQ keeps the selected row until the user selects
    // another one, and TM/TB belong to that focus row.
    loadVirtualBlock(anchor);
    if (Date.now() >= getVirtualPriorityUntil()) {
      loadVirtualBlock(anchor + VIRTUAL_BLOCK_SIZE);
      loadVirtualBlock(Math.max(1, anchor - VIRTUAL_BLOCK_SIZE));
    } else {
      setTimeout(() => {
        if (Date.now() >= getVirtualPriorityUntil()) {
          loadVirtualBlock(anchor + VIRTUAL_BLOCK_SIZE);
          loadVirtualBlock(Math.max(1, anchor - VIRTUAL_BLOCK_SIZE));
        }
      }, 300);
    }
  }, 90));
}
function scheduleEngineRefresh(delay = 700) {
  clearTimeout(getEngineRefreshTimer());
  setEngineRefreshTimer(setTimeout(refreshWorkspaceFromEngine, delay));
}

// E303 文档切换事务：document-switch 在开始导航前登记目标任务和任务总段数。
// 任务选择器在整个事务提交前保持打开；切换期间 segment-select 只消费只读闸门。
let documentSwitchTransaction = null;
let documentTransitionLocks = 0;
let documentGeneration = 0;
let authoritativeTotal = 0;
let authoritativeTotalDoc = "";
let authoritativeTotalGen = -1;
let authoritativeTotalInFlight = null;
let authoritativeTotalInFlightKey = "";
let bridgeHealth = { state: "unknown", errorCode: "", injectId: "", buildId: "", adapterSchema: 0 };
function setBridgeStatus(data) {
  const d = data || {};
  bridgeHealth = {
    state: String(d.state || "unknown"), errorCode: String(d.errorCode || ""),
    injectId: String(d.injectId || ""), buildId: String(d.buildId || ""),
    retryInMs: Number(d.retryInMs) || 0,
    adapterSchema: Number(d.adapterSchema) || 0,
  };
  return bridgeHealth;
}
function getBridgeStatus() { return bridgeHealth; }
function bridgeWriteBlocked() {
  if (["failed", "timeout", "degraded"].includes(String(bridgeHealth.state || ""))) return true;
  return Number(bridgeHealth.adapterSchema || 0) > 0 && Number(bridgeHealth.adapterSchema) !== 1;
}

const waitForDocumentSwitch = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function sameDocumentPath(left, right) {
  try {
    const a = new URL(String(left || ""));
    const b = new URL(String(right || ""));
    return a.origin === b.origin
      && a.pathname.replace(/\/+$/, "") === b.pathname.replace(/\/+$/, "");
  } catch (_) {
    return String(left || "") === String(right || "");
  }
}

function activeDocumentSwitch(expectedDocUrl) {
  if (!documentSwitchTransaction) return null;
  if (expectedDocUrl && !sameDocumentPath(documentSwitchTransaction.url, expectedDocUrl)) return null;
  return documentSwitchTransaction;
}

function isDocumentSwitching() {
  return documentTransitionLocks > 0;
}

function getDocumentGeneration() {
  return documentGeneration;
}
function getDocumentKey() {
  return canonicalDocumentKey(getCurrentDocumentUrl());
}
function getDocumentIdentity() {
  return { docKey: getDocumentKey(), generation: getDocumentGeneration() };
}

function authoritativeDocumentTotal() {
  const doc = String(getCurrentDocumentUrl() || "");
  if (authoritativeTotal > 0 && authoritativeTotalDoc === doc
      && authoritativeTotalGen === documentGeneration) return authoritativeTotal;
  return 0;
}

async function ensureDocumentTotal() {
  const known = authoritativeDocumentTotal();
  if (known > 0) {
    setDocumentRowTotal(known);
    return known;
  }
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) return 0;
  const doc = String(getCurrentDocumentUrl() || "");
  const gen = documentGeneration;
  const sameDocument = () => doc === String(getCurrentDocumentUrl() || "")
    && gen === documentGeneration;
  const key = gen + "|" + doc;
  if (authoritativeTotalInFlight && authoritativeTotalInFlightKey === key) {
    return authoritativeTotalInFlight;
  }
  let promise;
  promise = (async () => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const reply = await host.invokeEngineApi("rowMeta", []);
        if (!sameDocument()) return 0;
        const value = reply && reply.ok ? reply.value : null;
        const all = Number(value && value.ok && value.counts && value.counts.all);
        if (Number.isFinite(all) && all > 0) {
          authoritativeTotal = all;
          authoritativeTotalDoc = doc;
          authoritativeTotalGen = gen;
          setDocumentRowTotal(all);
          return all;
        }
      } catch (_) {}
      if (!sameDocument()) return 0;
    }
    return 0;
  })();
  authoritativeTotalInFlight = promise;
  authoritativeTotalInFlightKey = key;
  promise.then(() => {
    if (authoritativeTotalInFlight === promise) {
      authoritativeTotalInFlight = null;
      authoritativeTotalInFlightKey = "";
    }
  }, () => {
    if (authoritativeTotalInFlight === promise) {
      authoritativeTotalInFlight = null;
      authoritativeTotalInFlightKey = "";
    }
  });
  return promise;
}

// E468: keep the virtual scaffold aligned with the authoritative total
// regardless of whether virtual mode was already enabled. A provisional
// remembered-row total must not cap the scaffold once /rows/meta reports the
// real document size.
function ensureVirtualScaffoldForTotal(totalOverride) {
  const total = Math.max(
    Number(totalOverride) || 0,
    Number(getDocumentRowTotal()) || 0,
    Number(getVirtualTotal()) || 0,
  );
  if (!(total > getSegments().length)) return false;
  if (getVirtualRowsEnabled() && ensureVirtualScaffold()) return true;
  if (!enableVirtualRows(total, getSegments())) return false;
  renderSegmentList();
  const currentNo = getSegments()[state.current] ? getSegments()[state.current].no : 1;
  loadVirtualBlock(currentNo).catch(() => {});
  return true;
}

function beginDocumentSwitch(targetDocUrl, expectedTotal = 0) {
  const url = String(targetDocUrl || "").trim();
  if (!url || documentSwitchTransaction) return false;
  documentSwitchTransaction = {
    url,
    expectedTotal: Math.max(0, Number(expectedTotal) || 0),
    startedOnTarget: sameDocumentPath(getCurrentDocumentUrl(), url),
  };
  // E470: an explicit document switch supersedes a prior jump. The jump's
  // 15s background-refresh quiet window must not delay the task-picker switch.
  setEngineRefreshQuietUntil(0);
  documentTransitionLocks += 1;
  documentGeneration += 1;
  return true;
}

function endDocumentSwitch() {
  if (!documentSwitchTransaction) return;
  documentSwitchTransaction = null;
  documentTransitionLocks = Math.max(0, documentTransitionLocks - 1);
}

async function refreshWorkspaceForDocumentSwitch(targetDocUrl, preloaded = null, timeoutMs = 15000) {
  const target = String(targetDocUrl || (documentSwitchTransaction && documentSwitchTransaction.url) || "").trim();
  if (!target) return false;
  const deadline = Date.now() + Math.max(1000, Number(timeoutMs) || 15000);
  // Re-selecting the currently open task document must still force one fresh
  // refresh; otherwise the skip-preload path would close the picker without
  // revalidating the same URL.
  const sameDocumentReload = !!(documentSwitchTransaction && documentSwitchTransaction.startedOnTarget);
  let refreshAttempted = false;
  const targetReady = () => sameDocumentPath(getCurrentDocumentUrl(), target) && getSegments().length;
  while (Date.now() < deadline) {
    if (getEngineRefreshInFlight()) {
      await waitForDocumentSwitch(60);
      continue;
    }
    if (targetReady() && (!sameDocumentReload || refreshAttempted)) {
      if (!hasPendingRememberedRowRestore() && !getEngineRefreshInFlight()) return true;
      await waitForDocumentSwitch(60);
      continue;
    }
    if (Date.now() < getEngineRefreshQuietUntil()) {
      await waitForDocumentSwitch(60);
      continue;
    }
    if (getJumpBusy()) {
      await waitForDocumentSwitch(60);
      continue;
    }
    refreshAttempted = true;
    await refreshWorkspaceFromEngineInner(true, preloaded);
    if (targetReady() && !hasPendingRememberedRowRestore() && !getEngineRefreshInFlight()) {
      return true;
    }
    await waitForDocumentSwitch(120);
  }
  return false;
}

async function refreshWorkspaceFromEngineInner(force = false, preloaded = null) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar || getEngineRefreshInFlight() || getJumpBusy()) { if (host && host.sidecar) scheduleEngineRefresh(120); return false; }
  if (Date.now() < getEngineRefreshQuietUntil()) return false;
  const activeEditing = getSegments()[state.current];
  const epoch = getWorkspaceEpoch();
  let transitionLocked = false;
  setEngineRefreshInFlight(true);
  let refreshPerfLast = PERF_ON ? performance.now() : 0;
  const refreshPerfMark = (name, extra) => {
    if (!PERF_ON) return;
    const now = performance.now();
    perfAdd(name, Math.max(0, now - refreshPerfLast), extra);
    refreshPerfLast = now;
  };
  try {
    let info = null;
    if (preloaded && preloaded.docUrl) info = { engineUrl: preloaded.docUrl };
    else {
      try { info = await host.info(); } catch (_) {}
    }
    refreshPerfMark("workspaceRefreshInfo", { preloaded: !!(preloaded && preloaded.docUrl) });
    const docUrl = String((info && info.engineUrl) || "");
    const nextDocumentKey = canonicalDocumentKey(docUrl);
    const currentDocumentKey = canonicalDocumentKey(getCurrentDocumentUrl());
    const docChanged = !!nextDocumentKey && nextDocumentKey !== currentDocumentKey;
    const activeSwitch = activeDocumentSwitch(docUrl);
    const expectedTotal = activeSwitch ? activeSwitch.expectedTotal : 0;
    // A dirty row belongs to the previous document. Once the Engine has
    // navigated, the periodic/auto refresh must be allowed to install the new
    // document; otherwise the workspace keeps the old rows until a manual click.
    if (!force && !docChanged && activeEditing
        && (activeEditing._userEdited || activeEditing._dirty)) return false;
    if (docChanged) {
      documentGeneration += 1;
      documentTransitionLocks += 1;
      transitionLocked = true;
      // A same-signature guard from the previous document must never short
      // circuit installation of the new document after a slower transition.
      if (typeof setLastRowsSignature === "function") setLastRowsSignature("");
      // Native/task-page navigation bypasses the switch dialog. Persist the
      // previous document's dirty row before its DOM is replaced, and cancel
      // the debounced timer so it cannot write new-document text into the old
      // draft slot.
      if (activeEditing && (activeEditing._dirty || activeEditing._userEdited)) {
        saveDraftNow(activeEditing);
      }
      setJumpLockTarget(0);
      setJumpLockUntil(0);
      statusDowngradeAllowed.clear();
      statusAuthority.clearAll(); rowSwitch.invalidate();
      similarSeen.clear();
      setSimilarFullCorpus(null);
      setSimilarCandidates([]);
      setVirtualDocumentUrl("");
      virtualLoadedBlocks.clear();
      virtualLoadingBlocks.clear();
      virtualBlockPromises.clear();
      virtualBlockLoadedAt.clear();
      virtualBlockStale.clear();
      remoteContentRows.clear();
      remoteNormalizeSeq += 1;
      clearTimeout(getRemoteContentTimer());
      setRemoteContentTimer(0);
      segmentDetailCache.clear();
      segmentDetailInFlight.clear();
      setPreviewRows({});
      setPreviewContextDoc("");
      setSimilarDetailOpen(false);
      scheduleSimilarRefresh(180);
      resetDocumentFilterForDocumentChange();
      for (const timer of statusVerifyTimers.values()) clearTimeout(timer);
      statusVerifyTimers.clear();
    }
    // 原生状态过滤只改 memoQ 的视图：过滤期间 listRows 的 total 是命中数而不是
    // 文档总段数。工作区列表由 filterHits 驱动，暂停整文档刷新，绝不拿命中数
    // 覆盖文档总段数/骨架。
    if (getFilterNativeStatusActive() || getFilterNativeStatusBusy()) return false;
    const rememberedEntry = docChanged ? rememberedRowForDocument(String(docUrl || "").trim()) : null;
    let listed = null;
    if (docChanged) listed = await jumpToRememberedRows(docUrl, rememberedEntry);
    if (!listed) listed = (preloaded && Array.isArray(preloaded.rows))
      ? { ok: true, value: { ok: true, rows: preloaded.rows, total: preloaded.total } }
      : await host.invokeEngineApi("listRows", []);
    refreshPerfMark("workspaceRefreshRows", { rows: Array.isArray(listed && listed.value && listed.value.rows) ? listed.value.rows.length : 0 });
    if (listed && listed.ok && listed.value && listed.value.ok && listed.value.filtered) {
      // 残留的原生过滤（工作区重载/清除超时，可能 0 命中）：先清掉再刷新，不能
      // 把命中数当成文档总段数。清除失败时节流重试。
      if (!getFilterNativeStatusActive() && !getFilterNativeStatusBusy()
          && Date.now() >= getFilterNativeClearRetryAt()) {
        setFilterNativeClearRetryAt(Date.now() + 5000);
        clearNativeStatusFilter().catch(() => {});
      }
      return false;
    }
    if (listed && listed.ok && listed.value && listed.value.ok
        && Array.isArray(listed.value.rows) && listed.value.rows.length) {
      const rows = listed.value.rows;
      const listedTotal = Number(listed.value.total) || rows.length;
      setDocumentRowTotal(Math.max(listedTotal, expectedTotal));
      rememberWorkspaceRows(docUrl, rows, getDocumentRowTotal());
      if (!docChanged && getDocumentRowTotal() > getSegments().length) {
        ensureVirtualScaffold();
        if (getDocumentRowTotal() > getSegments().length) {
          ensureVirtualScaffoldForTotal(getDocumentRowTotal());
        }
      }
      // A page reload can race the first periodic refresh: the full scaffold is
      // already in memory, but the document URL has not been seeded yet and the
      // reset above flipped the virtual flag. Re-activate the existing scaffold
      // instead of replacing it with the bridge's current row window.
      if (!getVirtualRowsEnabled() && getDocumentRowTotal()
          && getSegments().length === getDocumentRowTotal() && getSegments().some((seg) => seg._virtual)) {
        setVirtualRowsEnabled(true);
        setVirtualTotal(getDocumentRowTotal());
        setVirtualDocumentUrl(docUrl || getCurrentDocumentUrl());
        if (docUrl) setCurrentDocumentUrl(docUrl);
        renderSegmentList();
        return true;
      }
      if (getVirtualRowsEnabled() && !docChanged && getVirtualTotal() === getDocumentRowTotal()) {
        const changed = [];
        for (const row of rows) {
          const no = Number(row && row.rowNo);
          const seg = no >= 1 && no <= getSegments().length ? getSegments()[no - 1] : null;
          // E280: never patch a row with local unsaved edits from a server
          // projection. Overwriting seg.tgt would desync the model from the
          // editor DOM, and the next row switch flushes the server text over
          // the local draft. The active row is gated above; this covers the
          // rows the translator already left with unsaved changes.
          if (!seg || seg._virtual || seg._dirty || seg._userEdited || seg._rejecting) continue;
          if (no - 1 === state.current && editorInput.isComposing()) continue; // E284：组合中不动当前段 model
          // E283（P0-03）：写回权威窗口（同 applyRemoteSegment）——周期补丁同样不得用滞后副本顶掉本地写回；一致则收敛解除权威。
          if (seg._localWrittenTgt !== undefined) {
            const remoteTgt = Array.isArray(row.tgtRuns)
              ? textProjection.cleanText({ tgtRuns: row.tgtRuns }, "tgt").joined
              : (row.tgt !== undefined ? String(row.tgt || "") : undefined);
            if (remoteTgt !== undefined && String(remoteTgt) !== String(seg.tgt || "")) {
              const dk = String(seg.key || seg.no);
              if (!writeDivergedNotified.has(dk)) {
                writeDivergedNotified.add(dk);
                toast(i18nText("workspace.toast.write_diverged", { no: seg.no }, `第 ${seg.no} 段：远端副本与本地写回不一致，已保留本地`));
              }
              continue;
            }
            if (remoteTgt !== undefined) delete seg._localWrittenTgt;
          }
          // E394: listRows also carries the row similarity (meta.matchRate).
          // Long docs use this virtual patch path; without copying rate a
          // refreshed match rate never reaches the segment list.
          const before = [seg.status, seg.tgt, seg.src, seg.locked, seg.maxLen, seg.rate].join("\u0001");
          const incomingRate = row.tmRate !== undefined && row.tmRate !== null ? row.tmRate : row.rate;
          if (incomingRate !== undefined && incomingRate !== null && Number(incomingRate) !== Number(seg.rate)) {
            seg.rate = incomingRate;
          }
          if (row.status && statusAuthority.canProject({
            key: seg.key, status: row.status, source: "listRows",
          })) {
            // E377（P0-05）：周期 listRows 补丁与 applySnapshot / status-sync 同一单调
            // 规则——滞后的行缓存不得把已确认/已审校行降回已编辑。真实降级交给
            // 只读双源校验；本机写回放行的 key 与无 rowStatuses 的旧适配器保持原语义。
            const key = String(seg.key || "");
            const allowDowngrade = statusDowngradeAllowed.has(key);
            const currentRank = statusRank(seg.status);
            const incomingRank = statusRank(row.status);
            const protectedRow = currentRank >= statusRank("confirmed") && incomingRank < currentRank;
            if (protectedRow && !allowDowngrade) {
              if (getFreshStatusAvailable() === false) seg.status = row.status;
              else if (typeof scheduleStatusVerification === "function") scheduleStatusVerification(seg);
            } else {
              seg.status = row.status;
            }
            // E408: consume the one-shot local-write downgrade allowance once
            // this row's authoritative listRows status has been observed.
            if (allowDowngrade) statusDowngradeAllowed.delete(key);
          }
          // ADR-0013：listRows 的 src/tgt 只是 plainText 摘要，不能直接覆盖
          // 模型基线。以 raw runs 为权威更新并重新走同一行投影；旧版
          // draftKey/srcLen 依赖该路径原先写入的摘要长度，这里同时保留。
          if (row.src !== undefined) seg._legacySrcLen = String(row.src || "").length;
          if (Array.isArray(row.srcRuns)) {
            seg.srcRuns = row.srcRuns;
            if (!row.srcRuns.length) { seg.srcLines = [""]; seg.src = ""; }
          }
          if (Array.isArray(row.tgtRuns)) {
            seg.tgtRuns = row.tgtRuns;
            if (!row.tgtRuns.length) { seg.tgtLines = [""]; seg.tgt = ""; }
          }
          if ((Array.isArray(row.srcRuns) && row.srcRuns.length)
              || (Array.isArray(row.tgtRuns) && row.tgtRuns.length)) {
            textProjection.refreshSegmentText(seg);
          }
          if (row.locked !== undefined) seg.locked = !!row.locked;
          if (row.maxLen !== undefined) seg.maxLen = Number(row.maxLen) || 0;
          if (before !== [seg.status, seg.tgt, seg.src, seg.locked, seg.maxLen, seg.rate].join("\u0001")) changed.push(seg);
        }
        for (const seg of changed) patchSegmentListRow(seg);
        return true;
      }
      // A later listRows may report the document total before the first
      // snapshot did. The signature can match while only 100 bridge rows are
      // materialized, so install the full virtual scaffold before returning.
      if (!getVirtualRowsEnabled() && getDocumentRowTotal() > getSegments().length) {
        ensureVirtualScaffold();
        if (getDocumentRowTotal() > getSegments().length) {
          ensureVirtualScaffoldForTotal(getDocumentRowTotal());
        }
      }
      const signature = rowsSignature(rows);
      if (!force && getWorkspaceSource() === "engine-listRows" && getSegments().length && signature === getLastRowsSignature()) {
        return true;
      }
      const normalized = await host.sidecar.call("workspace.normalize", {
        rows: listed.value.rows,
        project: { name: "memoQ", file: "", languages: "", progress: null },
      });
      refreshPerfMark("workspaceRefreshNormalize", { rows: Array.isArray(listed.value.rows) ? listed.value.rows.length : 0 });
      if (normalized && normalized.ok && normalized.result) {
        if (epoch !== getWorkspaceEpoch()) return false;
        const liveActive = getSegments()[state.current];
        if (!force && !docChanged && liveActive && (liveActive._userEdited || liveActive._dirty)) return false;
        // E458: selection can change while listRows/normalize are awaiting (e.g.
        // clearing a filter restores the pre-filter row). Preserve the live
        // selection at install time, never an old filtered hit captured earlier.
        const preservedKey = liveActive ? liveActive.key : "";
        // A periodic/status refresh must not replace the currently selected row
        // with a different window from the same document. That was the race that
        // pulled a successfully jumped row back to the previous active row.
        if (!force && preservedKey && !docChanged &&
            !normalized.result.segments.some((row) => row.key === preservedKey)) return false;
        // E386: the periodic poll only saw status changes. Project them onto
        // the live segment objects and keep the editor DOM untouched; the old
        // full-snapshot path would replace it and reset the caret (twice with
        // the detail reload that follows).
        if (!docChanged && !force && !getVirtualRowsEnabled()
            && getWorkspaceSource() === "engine-listRows"
            && liveRowsMatchListed(rows)
            && applyStatusOnlyRefresh(normalized.result.segments)) {
          setLastRowsSignature(signature);
          return true;
        }
        // E385: the first snapshot's window is centered on the remembered row;
        // make that row the snapshot's current before applySnapshot/scaffold so
        // even the scaffold's own first render targets it (no row-1 flash).
        if (docChanged && rememberedEntry && Array.isArray(normalized.result.segments)) {
          const targetIndex = normalized.result.segments.findIndex((seg) => (
            Number(seg && seg.no) === Number(rememberedEntry.no)
            && String(seg && seg.key || "").trim() === String(rememberedEntry.key || "").trim()
          ));
          if (targetIndex >= 0) normalized.result.current = targetIndex;
        }
        if (docChanged) {
          // E282: 真实换文档：命中面板与缓存全部作废。applySnapshot 本身不再
          // 无条件清空 getHits()（同文档刷新无权清空），docChanged 由这里负责。
          // 置 loading 让换文档后的首帧渲染诚实的读取骨架而不是假空态；
          // loadSegmentDetail 随即会为当前段启动命中加载并解除 loading。
          setHits([]);
          setHitsLoading(true);
          setHitsError("");
          hitsCache.clear();
          hitsManager.invalidate();
          setHitsLoadingKey("");
        }
        // E288（P0-03 不丢译文）：整快照替换只保留 status，非活动行的未保存编辑会随之被抹掉；先按 key 捕获本地编辑态（并尽力落盘草稿），替换后恢复。
        const localEditStates = window.SerapiLocalEditState.capture(getSegments(), saveDraft, textProjection);
        applySnapshot(normalized.result, { documentChanged: docChanged });
        if (docUrl) setCurrentDocumentUrl(docUrl);
        if (docChanged) {
          // Keep the old virtual window active until its replacement snapshot is
          // installed. Disabling it at the top of docChanged made any interim
          // renderSegmentList fall into the full-list path and build thousands
          // of row nodes/strings for a document that is about to disappear.
          setVirtualRowsEnabled(false);
          setVirtualTotal(0);
          // A fallback to the first row (or a document with no remembered row)
          // does not call selectSegment, so it must not inherit the previous
          // document's deep list scroll/anchor. Start the new document at top;
          // a remembered-row restore will scroll to its own target afterwards.
          if (typeof resetSegmentListForDocumentChange === "function") resetSegmentListForDocumentChange();
          if (typeof resetNativeProgressForDocumentChange === "function") resetNativeProgressForDocumentChange();
          if (typeof notifyInlineAssistDocumentChanged === "function") notifyInlineAssistDocumentChanged();
          // Refresh header/progress for the new document without waiting for
          // the 5s page-meta poll. refreshPageMeta clears the old native
          // progress and forces a fresh rowMeta request after the file change.
          if (typeof refreshPageMeta === "function") {
            try { Promise.resolve(refreshPageMeta()).catch(() => {}); } catch (_) {}
          }
        }
        ensureVirtualScaffold();
        if (getDocumentRowTotal() > getSegments().length) {
          ensureVirtualScaffoldForTotal(getDocumentRowTotal());
        }
        // E385 root fix: the initial row window is already centered on the
        // remembered row (jumpToRememberedRows above). Resolve it before any
        // scaffold/list/editor render or block load can paint another row.
        let restoredRememberedRow = false;
        if (docChanged) {
          try {
            restoredRememberedRow = await restoreRememberedRow({
              totalAuthoritative: expectedTotal > 0,
            });
          } catch (_) {}
        }
        if (getDocumentRowTotal() > getSegments().length) {
          ensureVirtualScaffoldForTotal(getDocumentRowTotal());
        }
        // Local edit state is keyed by document-scoped rowId; never restore a
        // previous document's dirty text onto a same-numbered row after a
        // real document switch. We still captured above so the old document's
        // drafts were persisted under its own document-scoped keys.
        if (!docChanged) window.SerapiLocalEditState.restore(getSegments(), localEditStates);
        updateDataSource();
        if (preservedKey && !docChanged) {
          const idx = getSegments().findIndex((seg) => seg.key === preservedKey);
          if (idx >= 0) state.current = idx;
        }
        // Two-phase swap: the segment list and editable body are the first
        // pixels the translator needs. Hits/context/QA/info can settle in the
        // next idle slice instead of delaying the new document's first frame.
        renderSegmentList();
        renderEditor(getSegments()[state.current]);
        updateDataSource();
        refreshPerfMark("workspaceRefreshApply", { rows: getSegments().length });
        setLastRowsSignature(signature);
        scheduleAmbientWork(getSegments()[state.current], state.current, 0);
        setTimeout(() => { refreshVisibleStatuses().catch(() => {}); }, 320);
        // E468: the first window can report a provisional total (the remembered
        // row number or an initial 100). Resolve the authoritative total in the
        // background and grow the scaffold before the user has to clear a
        // filter to recover from the mismatch.
        const refreshGeneration = documentGeneration;
        const refreshDocUrl = String(getCurrentDocumentUrl() || "");
        if (authoritativeDocumentTotal() <= 0) {
          void ensureDocumentTotal().then((total) => {
            if (!total || refreshGeneration !== documentGeneration) return;
            if (refreshDocUrl !== String(getCurrentDocumentUrl() || "")) return;
            ensureVirtualScaffoldForTotal(total);
          }).catch(() => {});
        }
        if (!restoredRememberedRow) loadSegmentDetail(state.current);
        setEngineRefreshTries(0);
        return true;
      }
    }
  } catch (_) {}
  finally {
    if (transitionLocked) documentTransitionLocks = Math.max(0, documentTransitionLocks - 1);
    setEngineRefreshInFlight(false);
  }
  setEngineRefreshTries(getEngineRefreshTries() + 1);
  if (getEngineRefreshTries() < 40) {
    clearTimeout(getEngineRefreshTimer());
    setEngineRefreshTimer(setTimeout(refreshWorkspaceFromEngine, 3000));
  }
  return false;
}

async function refreshWorkspaceFromEngine(force = false, preloaded = null) {
  const __perfT0 = PERF_ON ? performance.now() : 0;
  try {
    return await refreshWorkspaceFromEngineInner(force, preloaded);
  } finally {
    if (PERF_ON) perfAdd("workspaceRefresh", performance.now() - __perfT0, { force: !!force });
  }
}


async function pollEngineForRealRows() {
  const host = window.serapiHost;
  if (!host || !host.info) return;
  try {
    // Do not gate this poll on Engine visibility: after login the user may open
    // a document while Engine is still hidden behind the workspace, and the
    // warm-attached BrowserView can serve listRows. Signature checks inside
    // refreshWorkspaceFromEngine keep this from re-rendering an unchanged list.
    await refreshWorkspaceFromEngine();
  } catch (_) {}
  setEngineDataPollTimer(setTimeout(pollEngineForRealRows, document.body.classList.contains("home-mode") ? 750 : 3000));
}
    return {
      applyRemoteSegment,
      noteHitInserted,
      queueRemoteContentRows,
      loadVirtualBlock,
      loadVirtualBlockNow,
      preloadRememberedBlock,
      jumpToRememberedRows,
      readInitialRowsForDocument,
      scheduleVirtualScroll,
      scheduleEngineRefresh,
      refreshWorkspaceFromEngine,
      pollEngineForRealRows,
      // E303: document-switch transaction and document-generation gate.
      beginDocumentSwitch,
      endDocumentSwitch,
      isDocumentSwitching,
      getDocumentGeneration,
      getDocumentKey,
      getDocumentIdentity,
      authoritativeDocumentTotal,
      ensureDocumentTotal,
      setBridgeStatus,
      getBridgeStatus,
      bridgeWriteBlocked,
      refreshWorkspaceForDocumentSwitch
    };
  }
  return { create };
})();
