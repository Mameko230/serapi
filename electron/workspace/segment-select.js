// segment-select.js —— app.js 拆分第五批b：状态同步 glue + 选段（纯移动，零行为变化）
window.SerapiSegmentSelect = (() => {
  'use strict';
  function create(deps) {
    const {
    window,
    document,
    $,
    state,
    PERF_ON,
    perfAdd,
    statusAuthority,
    statusVerifyTimers,
    statusVerifyInFlight,
    statusDowngradeAllowed,
    statusRank,
    noteFilterStatusChange,
    renderSegmentList,
    targetStateText,
    statusLabel,
    canUseFreshStatuses,
    legacySyncRowStatuses,
    editorInput,
    saveDraftNow,
    rowSwitch,
    clearQaFocusHighlight,
    resetHitsRenderSignature,
    focusTargetLine,
    loadHitsForSegment,
    renderEditor,
    renderQA,
    scheduleLiveQaLint,
    scheduleAmbientWork,
    scheduleSegmentListRender,
    scrollSegmentListTo,
    updateSegReturn,
    ensureSegmentVisible,
    loadSegmentDetail,
    loadContextForSegment,
    scheduleSimilarRefresh,
    clearPaneSelections,
    } = deps;
    const getSegLoadMoreInFlight = deps.getSegLoadMoreInFlight;
    const getDetailSyncInFlight = deps.getDetailSyncInFlight;
    const setDetailSyncInFlight = deps.setDetailSyncInFlight;
    const getDetailSyncTimer = deps.getDetailSyncTimer;
    const setDetailSyncTimer = deps.setDetailSyncTimer;
    const getFilterIsActive = deps.getFilterIsActive;
    const getFreshStatusAvailable = deps.getFreshStatusAvailable;
    const setFreshStatusAvailable = deps.setFreshStatusAvailable;
    const getHits = deps.getHits;
    const setHits = deps.setHits;
    const getHitsAutoRefreshTimer = deps.getHitsAutoRefreshTimer;
    const setHitsAutoRefreshTimer = deps.setHitsAutoRefreshTimer;
    const getHitsLoading = deps.getHitsLoading;
    const setHitsLoading = deps.setHitsLoading;
    const getHitsLoadingKey = deps.getHitsLoadingKey;
    const setHitsLoadingKey = deps.setHitsLoadingKey;
    const getJumpBusy = deps.getJumpBusy;
    const getJumpLockTarget = deps.getJumpLockTarget;
    const setJumpLockTarget = deps.setJumpLockTarget;
    const getJumpLockUntil = deps.getJumpLockUntil;
    const setJumpLockUntil = deps.setJumpLockUntil;
    const getQaFocus = deps.getQaFocus;
    const setQaFocus = deps.setQaFocus;
    const getQaIssues = deps.getQaIssues;
    const setQaIssues = deps.setQaIssues;
    const getSegments = deps.getSegments;
    const getSimilarDetailOpen = deps.getSimilarDetailOpen;
    const setSimilarDetailOpen = deps.setSimilarDetailOpen;
    const getStatusDowngradeAllowed = deps.getStatusDowngradeAllowed;
    const getStatusRefreshSeq = deps.getStatusRefreshSeq;
    const setStatusRefreshSeq = deps.setStatusRefreshSeq;
    const getStatusSyncInFlight = deps.getStatusSyncInFlight;
    const setStatusSyncInFlight = deps.setStatusSyncInFlight;
    const getStatusSyncTimer = deps.getStatusSyncTimer;
    const setStatusSyncTimer = deps.setStatusSyncTimer;
    const getStatusVerifyInFlight = deps.getStatusVerifyInFlight;
    const getStatusVerifyTimers = deps.getStatusVerifyTimers;
    const getWorkspaceSource = deps.getWorkspaceSource;
/*__PRIV__let getStatusSyncInFlight() = false;*/
/*__PRIV__let getStatusRefreshSeq() = 0;*/

function scheduleStatusSync(delay) {
  clearTimeout(getStatusSyncTimer());
  setStatusSyncTimer(setTimeout(syncRowStatuses, delay || 1800));
}

function segmentRowId(seg) {
  return window.SerapiRowCore.rowId(seg);
}
const statusSyncContext = {
  get filterIsActive() { return getFilterIsActive(); },
  get workspaceSource() { return getWorkspaceSource(); },
  get segments() { return getSegments(); },
  get state() { return state; },
  get statusVerifyTimers() { return statusVerifyTimers; },
  get statusVerifyInFlight() { return statusVerifyInFlight; },
  get statusDowngradeAllowed() { return statusDowngradeAllowed; },
  get freshStatusAvailable() { return getFreshStatusAvailable(); }, set freshStatusAvailable(v) { setFreshStatusAvailable(v); },
  get statusRefreshSeq() { return getStatusRefreshSeq(); }, set statusRefreshSeq(v) { setStatusRefreshSeq(v); },
  get statusSyncTimer() { return getStatusSyncTimer(); }, set statusSyncTimer(v) { setStatusSyncTimer(v); },
  get statusSyncInFlight() { return getStatusSyncInFlight(); }, set statusSyncInFlight(v) { setStatusSyncInFlight(v); },
  get segLoadMoreInFlight() { return getSegLoadMoreInFlight(); },
  get jumpBusy() { return getJumpBusy(); },
};

let statusSyncController = null;
function getStatusSyncController() {
  if (statusSyncController) return statusSyncController;
  const factory = window.SerapiStatusSync;
  if (!factory || typeof factory.create !== "function") return null;
  statusSyncController = factory.create({
    window,
    ctx: statusSyncContext,
    statusAuthority,
    PERF_ON,
    perfAdd,
    segmentRowId,
    statusRank,
    noteFilterStatusChange,
    renderSegmentList,
    targetStateText,
    statusLabel,
    canUseFreshStatuses,
    legacySyncRowStatuses,
    scheduleStatusSync,
    $,
  });
  return statusSyncController;
}

function scheduleStatusVerification(seg) { const c = getStatusSyncController(); if (c) c.scheduleStatusVerification(seg); }
function scheduleStatusForRowIds(rowIds) { const c = getStatusSyncController(); if (c) c.scheduleStatusForRowIds(rowIds); }
function refreshVisibleStatuses() { const c = getStatusSyncController(); return c ? c.refreshVisibleStatuses() : Promise.resolve(false); }
function syncRowStatuses() { const c = getStatusSyncController(); return c ? c.syncRowStatuses() : Promise.resolve(false); }
function scheduleLoadedStatusRefresh(delay) { const c = getStatusSyncController(); if (c) c.scheduleLoadedStatusRefresh(delay); }
/*__PRIV__let getDetailSyncTimer() = null;*/
/*__PRIV__let getDetailSyncInFlight() = false;*/

function scheduleDetailSync(delay) {
  clearTimeout(getDetailSyncTimer());
  setDetailSyncTimer(setTimeout(async () => {
    if (getDetailSyncInFlight() || getWorkspaceSource() !== "engine-listRows") return;
    const seg = getSegments()[state.current];
    if (!seg) return;
    setDetailSyncInFlight(true);
    try {
      seg._detailLoaded = false;
      await loadSegmentDetail(state.current);
    } catch (_) {}
    setDetailSyncInFlight(false);
  }, delay || 700));
}
function selectSegment(no, source) {
  const idx = getSegments().findIndex((s) => Number(s.no) === Number(no)); if (idx < 0) return;
    if (getJumpLockTarget() && Number(no) !== getJumpLockTarget()) { setJumpLockTarget(0); setJumpLockUntil(0); } clearPaneSelections();
  const previous = getSegments()[state.current];
  editorInput.reconcile(previous); // E290：切走前收编 DOM 未同步文本（IME preedit 等）——preedit 只在 DOM 时所有保护门不可见，切走即丢
  if (previous && previous._dirty) saveDraftNow(previous);
  state.current = idx; rowSwitch.begin(getSegments()[idx]);
  setQaFocus(null);
  clearQaFocusHighlight();
  clearTimeout(getHitsAutoRefreshTimer());
  setHits([]);
  setHitsLoading(true);
  // A previously invalidated/abandoned request can leave its key behind. If
  // the next selection has the same cache key, loadHitsForSegment would return
  // early and the pane would stay on the loading skeleton forever.
  setHitsLoadingKey("");
  state.selectedHit = 0;
  state.selectedHitKey = "";
  resetHitsRenderSignature();
  const chosen = getSegments()[idx];
  if (chosen) {
    if (source === "auto-advance") chosen._focusOnRender = true;
    if (source === "auto-advance") { const recover = () => requestAnimationFrame(() => { const live = getSegments()[state.current]; if (live && Number(live.no) === Number(no) && !live._userEdited && document.activeElement === document.body) focusTargetLine(0, true); }); document.addEventListener("focusout", recover); setTimeout(() => document.removeEventListener("focusout", recover), 5000); }
    if (!chosen._detailLoaded) {
      chosen._detailLoading = true;
      chosen._detailUnavailable = false;
    }
  }
  // Start rowId-scoped TM/TB immediately; do not wait for readSegment/normalize
  // detail. The hit endpoint is independent of the active editor row.
  if (chosen) {
    chosen._hitsStartedOnSelect = true;
    loadHitsForSegment(chosen, idx).catch(() => {});
  }
  // segment info and ambient highlights are idle work so they cannot delay the
  renderEditor(chosen);
  setQaIssues([]);
  renderQA();
  if (chosen) scheduleLiveQaLint(chosen, 320);
  scheduleAmbientWork(chosen, idx, 0);
  // staying highlighted for 60ms and then visibly swapping/jittering.
  if (getFilterIsActive() || source === "auto-advance") renderSegmentList();
  else scheduleSegmentListRender(60);
  $("#statusNote").textContent = `第 ${getSegments()[idx].no} 段 · ${statusLabel(getSegments()[idx].status)}`;
  scrollSegmentListTo(no, "nearest");
  updateSegReturn();
  // Delayed window/height measurements can move the active row outside the
  // viewport after the initial scroll. Re-assert only for an explicit
  // selection, never while the user is freely scrolling.
  if (source !== "auto-advance") { setTimeout(() => ensureSegmentVisible(no), 120); setTimeout(() => ensureSegmentVisible(no), 320); }
  loadSegmentDetail(idx);
  // Detail may already be cached; the preview table still needs its own
  // document-scoped request on every explicit selection.
  loadContextForSegment(chosen, idx);
  setSimilarDetailOpen(false);
  scheduleSimilarRefresh(100);
}
    return {
      scheduleStatusSync,
      segmentRowId,
      scheduleStatusVerification,
      scheduleStatusForRowIds,
      refreshVisibleStatuses,
      syncRowStatuses,
      scheduleLoadedStatusRefresh,
      scheduleDetailSync,
      selectSegment
    };
  }
  return { create };
})();
