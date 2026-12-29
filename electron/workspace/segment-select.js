// segment-select.js —— app.js 拆分第五批b：状态同步 glue + 选段（纯移动，零行为变化）
window.SerapiSegmentSelect = (() => {
  'use strict';
  function create(deps) {
    const {
    window,
    document,
    storage,
    $,
    state,
    PERF_ON,
    perfAdd,
    statusAuthority,
    statusVerifyTimers,
    statusVerifyInFlight,
    statusDowngradeAllowed,
    statusRank,
    normalizeStatus,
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
    const getFilterHits = deps.getFilterHits;
    const getDocumentRowTotal = deps.getDocumentRowTotal;
    const getCurrentDocumentUrl = deps.getCurrentDocumentUrl;
    const loadVirtualBlock = deps.loadVirtualBlock;
    const preloadRememberedBlock = deps.preloadRememberedBlock;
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
    const getStatusRefreshSeq = deps.getStatusRefreshSeq;
    const setStatusRefreshSeq = deps.setStatusRefreshSeq;
    const getStatusSyncInFlight = deps.getStatusSyncInFlight;
    const setStatusSyncInFlight = deps.setStatusSyncInFlight;
    const getStatusSyncTimer = deps.getStatusSyncTimer;
    const setStatusSyncTimer = deps.setStatusSyncTimer;
    const getWorkspaceSource = deps.getWorkspaceSource;
    const isDocumentSwitching = typeof deps.isDocumentSwitching === "function"
      ? deps.isDocumentSwitching
      : () => false;
    const getDocumentGeneration = typeof deps.getDocumentGeneration === "function"
      ? deps.getDocumentGeneration
      : () => 0;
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
  get documentGeneration() { return getDocumentGeneration(); },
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
    normalizeStatus,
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
function refreshVisibleStatuses(force) { const c = getStatusSyncController(); return c ? c.refreshVisibleStatuses(force) : Promise.resolve(false); }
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

const REMEMBER_DOC_KEY = "serapi:rememberLastDocument";
const ROW_MEMORY_KEY = "serapi:lastSegmentByDocument";
let selectionGeneration = 0;
let restoreGeneration = 0;
let rememberRetryTimer = 0;
let pendingRestore = null;
let pendingRestoreTimer = 0;
const PENDING_RESTORE_DELAYS = [150, 300, 600, 1000, 1500, 2200, 3000, 4000];

function rememberDocumentEnabled() {
  try {
    const raw = storage.getItem(REMEMBER_DOC_KEY);
    // P2-03: explicit opt-in only. A missing preference (fresh profile or a
    // legacy implicit default) must never persist the real document URL.
    return raw === "1";
  } catch (_) { return false; }
}

function rowIdentity(seg) {
  if (!seg || seg.key === undefined || seg.key === null) return "";
  return String(seg.key).trim();
}

// Canonical document URL -> 16-hex hash (persistence-core owns the algorithm
// so drafts and row memory stay in sync). Empty means "do not persist".
function memoryKeyForDocument(doc) {
  const core = window.SerapiPersistenceCore;
  if (!core || typeof core.documentKeyHashForUrl !== "function") return "";
  try { return String(core.documentKeyHashForUrl(String(doc || "").trim()) || ""); } catch (_) { return ""; }
}

function readRememberedRows() {
  try {
    const raw = storage.getItem(ROW_MEMORY_KEY) || "";
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const core = window.SerapiPersistenceCore;
    if (core && typeof core.normalizeRowMemoryMap === "function") {
      const normalized = core.normalizeRowMemoryMap(parsed);
      if (normalized.changed) {
        // Migration is read-through: write the hashed map, but keep serving the
        // normalized result even if the write fails (legacy data stays on disk
        // and the remembered row is never lost).
        try {
          const serialized = JSON.stringify(normalized.map);
          storage.setItem(ROW_MEMORY_KEY, serialized);
        } catch (_) {}
      }
      return normalized.map;
    }
    return parsed;
  } catch (_) { return {}; }
}

// E385: read-only hint for the document-open path. engine-sync uses it to ask
// the bridge for a first window centered on the remembered row before any
// snapshot is installed, so the workspace's very first paint is that row.
function rememberedRowForDocument(docUrl) {
  if (!rememberDocumentEnabled()) return null;
  const doc = String(docUrl || "").trim();
  if (!doc) return null;
  const docKey = memoryKeyForDocument(doc);
  if (!docKey) return null;
  const entry = readRememberedRows()[docKey];
  if (!entry || typeof entry !== "object") return null;
  const no = Number(entry.no);
  const key = String(entry.key || "").trim();
  if (!Number.isFinite(no) || no < 1 || !key) return null;
  return { no, key };
}

function writeRememberedRows(map) {
  try {
    if (!map || !Object.keys(map).length) {
      storage.removeItem(ROW_MEMORY_KEY);
      return;
    }
    storage.setItem(ROW_MEMORY_KEY, JSON.stringify(map));
  } catch (_) {}
}

function removeRememberedRow(doc) {
  const docKey = memoryKeyForDocument(doc);
  if (!docKey) return;
  const map = readRememberedRows();
  let changed = false;
  if (Object.prototype.hasOwnProperty.call(map, docKey)) {
    delete map[docKey];
    changed = true;
  }
  // If the legacy read-through migration could not be written, the plaintext
  // entry is still in the raw map; remove it together with the hashed key.
  const legacyKey = String(doc || "").trim();
  if (legacyKey && Object.prototype.hasOwnProperty.call(map, legacyKey)) {
    delete map[legacyKey];
    changed = true;
  }
  if (!changed) return;
  writeRememberedRows(map);
}

function clearPendingRestore() {
  clearTimeout(pendingRestoreTimer);
  pendingRestoreTimer = 0;
  pendingRestore = null;
}

function clearRememberedRows() {
  clearTimeout(rememberRetryTimer);
  rememberRetryTimer = 0;
  // Invalidate any restore already awaiting a block preload/load so it cannot
  // select (and therefore re-remember) a row after the explicit cleanup.
  restoreGeneration += 1;
  clearPendingRestore();
  try { storage.removeItem(ROW_MEMORY_KEY); } catch (_) {}
}

function scheduleRememberRetry(seg, index) {
  if (!rememberDocumentEnabled() || !seg) return;
  const doc = String(getCurrentDocumentUrl() || "").trim();
  const no = Number(seg.no);
  if (!doc || !Number.isFinite(no) || no < 1) return;
  const delays = [120, 400, 1000, 2000, 4000];
  let attempt = 0;
  const check = () => {
    rememberRetryTimer = 0;
    if (!rememberDocumentEnabled()) return;
    if (String(getCurrentDocumentUrl() || "").trim() !== doc) return;
    const live = getSegments()[state.current];
    if (state.current !== index || !live || Number(live.no) !== no) return;
    if (rememberRowValue(live)) return;
    if (attempt >= delays.length) return;
    rememberRetryTimer = setTimeout(check, delays[attempt]);
    attempt += 1;
  };
  rememberRetryTimer = setTimeout(check, delays[attempt]);
  attempt += 1;
}

function rememberRowValue(seg) {
  if (!rememberDocumentEnabled()) return false;
  const doc = String(getCurrentDocumentUrl() || "").trim();
  if (!doc) return false;
  const docKey = memoryKeyForDocument(doc);
  if (!docKey) return false;
  const key = rowIdentity(seg);
  if (!key) return false;
  const no = Number(seg.no);
  if (!Number.isFinite(no) || no < 1) return false;
  const map = readRememberedRows();
  const previous = map[docKey];
  if (previous && typeof previous === "object"
      && Number(previous.no) === no && String(previous.key || "").trim() === key) {
    return true;
  }
  map[docKey] = { no, key };
  writeRememberedRows(map);
  return true;
}

function rememberSelectedRow(seg, source) {
  clearTimeout(rememberRetryTimer);
  rememberRetryTimer = 0;
  if (source === "restore-fallback") return false;
  if (!rememberDocumentEnabled()) return false;
  if (!rowIdentity(seg)) {
    scheduleRememberRetry(seg, state.current);
    return false;
  }
  return rememberRowValue(seg);
}

function currentRowTotal() {
  return Math.max(Number(getDocumentRowTotal()) || 0, getSegments().length);
}

function filterShowsRow(no, hits) {
  return (hits || []).some((hit) => Number(hit) === Number(no));
}

// Document switches can install a target-centered window or a sparse cached
// snapshot; the array index is not the row number. Always resolve by row
// identity, never by the dense full-document assumption `segments[no - 1]`.
function findSegmentByNo(segments, no) {
  const target = Number(no);
  if (!Number.isFinite(target) || target < 1) return null;
  const list = Array.isArray(segments) ? segments : [];
  return list.find((seg) => seg && Number(seg.no) === target) || null;
}

function firstVisibleRowNo() {
  const segments = getSegments();
  if (getFilterIsActive()) {
    for (const hit of getFilterHits() || []) {
      const no = Number(hit);
      if (Number.isFinite(no) && no >= 1 && findSegmentByNo(segments, no)) return no;
    }
    return 0;
  }
  return segments.length ? Number(segments[0].no) || 1 : 0;
}

function restoreFallbackRow(doc, run, selectionAtStart) {
  if (run !== restoreGeneration || selectionGeneration !== selectionAtStart
      || String(getCurrentDocumentUrl() || "").trim() !== doc) return false;
  const no = firstVisibleRowNo();
  if (!no) return false;
  const current = getSegments()[state.current];
  if (current && Number(current.no) === no) return false;
  selectSegment(no, "restore-fallback");
  return true;
}

function pendingRestoreStillValid(pending) {
  if (!pending || !rememberDocumentEnabled()) return false;
  if (String(getCurrentDocumentUrl() || "").trim() !== pending.doc) return false;
  if (selectionGeneration !== pending.selectionAtStart) return false;
  if (getDocumentGeneration() !== pending.generation) return false;
  const docKey = memoryKeyForDocument(pending.doc);
  if (!docKey) return false;
  const entry = readRememberedRows()[docKey];
  return !!(entry
    && Number(entry.no) === pending.no
    && String(entry.key || "").trim() === pending.key);
}

function schedulePendingRestore() {
  if (!pendingRestore) return;
  clearTimeout(pendingRestoreTimer);
  pendingRestoreTimer = 0;
  if (pendingRestore.attempt >= PENDING_RESTORE_DELAYS.length) {
    pendingRestore = null;
    return;
  }
  const delay = PENDING_RESTORE_DELAYS[pendingRestore.attempt];
  pendingRestore.attempt += 1;
  pendingRestoreTimer = setTimeout(() => {
    pendingRestoreTimer = 0;
    retryPendingRestore();
  }, delay);
}

function queuePendingRestore(doc, entry, selectionAtStart, generation) {
  const no = Number(entry && entry.no);
  const key = String(entry && entry.key || "").trim();
  if (!doc || !Number.isFinite(no) || no < 1 || !key) return;
  if (!pendingRestore || pendingRestore.doc !== doc || pendingRestore.no !== no
      || pendingRestore.key !== key || pendingRestore.selectionAtStart !== selectionAtStart
      || pendingRestore.generation !== generation) {
    pendingRestore = { doc, no, key, selectionAtStart, generation, attempt: 0 };
  }
  schedulePendingRestore();
}

function retryPendingRestore() {
  const pending = pendingRestore;
  if (!pending) return;
  if (!pendingRestoreStillValid(pending)) {
    clearPendingRestore();
    return;
  }
  restoreRememberedRow({ fromRetry: true, totalAuthoritative: false }).catch(() => {});
}

// E307: start the remembered row's block fetch before the first workspace
// paint. This deliberately does not wait for listRows to publish an
// authoritative total; engine-sync verifies the saved row key before expanding
// the provisional scaffold. Failure falls back to restore's pending retry.
async function preloadRememberedRowForBoot() {
  if (!rememberDocumentEnabled()) return false;
  const doc = String(getCurrentDocumentUrl() || "").trim();
  if (!doc) return false;
  const docKey = memoryKeyForDocument(doc);
  if (!docKey) return false;
  const entry = readRememberedRows()[docKey];
  if (!entry || typeof entry !== "object") return false;
  const no = Number(entry.no);
  const key = String(entry.key || "").trim();
  if (!Number.isFinite(no) || no < 1 || !key) return false;
  const segments = getSegments();
  if (!segments.length) return false;
  const current = findSegmentByNo(segments, no);
  if (current && !current._virtual && !current._loading && rowIdentity(current)) return false;
  if (typeof preloadRememberedBlock !== "function") return false;
  try {
    return !!(await preloadRememberedBlock(no, key));
  } catch (_) {
    return false;
  }
}

async function restoreRememberedRow(options = {}) {
  const fromRetry = !!(options && options.fromRetry);
  const totalAuthoritative = !fromRetry && !(options && options.totalAuthoritative === false);
  if (fromRetry) {
    const pending = pendingRestore;
    if (!pending || !pendingRestoreStillValid(pending)) {
      clearPendingRestore();
      return false;
    }
  } else {
    clearPendingRestore();
  }
  if (!rememberDocumentEnabled()) {
    clearPendingRestore();
    return false;
  }
  const doc = String(getCurrentDocumentUrl() || "").trim();
  if (!doc) return false;
  const docKey = memoryKeyForDocument(doc);
  if (!docKey) return false;
  const map = readRememberedRows();
  if (!Object.prototype.hasOwnProperty.call(map, docKey)) {
    clearPendingRestore();
    return false;
  }
  const run = ++restoreGeneration;
  const selectionAtStart = selectionGeneration;
  const generation = getDocumentGeneration();
  const total = currentRowTotal();
  const entry = map[docKey];
  if (!entry || typeof entry !== "object") {
    clearPendingRestore();
    removeRememberedRow(doc);
    return restoreFallbackRow(doc, run, selectionAtStart);
  }
  const no = Number(entry.no);
  const savedKey = String(entry.key || "").trim();
  if (!Number.isFinite(no) || no < 1 || !savedKey) {
    clearPendingRestore();
    removeRememberedRow(doc);
    return restoreFallbackRow(doc, run, selectionAtStart);
  }
  if (no > total && totalAuthoritative) {
    clearPendingRestore();
    removeRememberedRow(doc);
    return restoreFallbackRow(doc, run, selectionAtStart);
  }
  const filterActive = getFilterIsActive();
  const hits = filterActive ? (getFilterHits() || []) : null;
  let segments = getSegments();
  let seg = findSegmentByNo(segments, no);
  if (seg && seg.key && String(seg.key).trim() !== savedKey) {
    clearPendingRestore();
    removeRememberedRow(doc);
    return restoreFallbackRow(doc, run, selectionAtStart);
  }
  const visible = !filterActive || filterShowsRow(no, hits);
  // E385: a reopened document can arrive with only the first 100-row window
  // (and even a provisional total). Prefetch the remembered block before
  // selecting/rendering so callers that defer the workspace reveal can show
  // the remembered row immediately instead of flashing row 1..100. preload()
  // only expands the scaffold after the saved row identity is verified; on
  // failure the existing pending-restore retry below keeps the memory safe.
  if (visible && !seg && typeof preloadRememberedBlock === "function") {
    let preloaded = false;
    try { preloaded = !!(await preloadRememberedBlock(no, savedKey)); } catch (_) {}
    if (run !== restoreGeneration || selectionGeneration !== selectionAtStart
        || generation !== getDocumentGeneration()
        || String(getCurrentDocumentUrl() || "").trim() !== doc) return false;
    if (preloaded) {
      segments = getSegments();
      seg = findSegmentByNo(segments, no);
    }
  }
  if (seg && (seg._virtual || seg._loading) && visible) {
    try { await loadVirtualBlock(no, true); } catch (_) {}
    if (run !== restoreGeneration || selectionGeneration !== selectionAtStart
        || generation !== getDocumentGeneration()
        || String(getCurrentDocumentUrl() || "").trim() !== doc) return false;
    segments = getSegments();
    seg = findSegmentByNo(segments, no);
    if (seg && seg.key && String(seg.key).trim() !== savedKey) {
      clearPendingRestore();
      removeRememberedRow(doc);
      return restoreFallbackRow(doc, run, selectionAtStart);
    }
  }
  if (run !== restoreGeneration || selectionGeneration !== selectionAtStart
      || generation !== getDocumentGeneration()
      || String(getCurrentDocumentUrl() || "").trim() !== doc) return false;
  if (filterActive && !visible) {
    clearPendingRestore();
    return restoreFallbackRow(doc, run, selectionAtStart);
  }
  if (!seg || seg._virtual || seg._loading || !seg.key) {
    queuePendingRestore(doc, entry, selectionAtStart, generation);
    return false;
  }
  if (String(seg.key).trim() !== savedKey) {
    clearPendingRestore();
    removeRememberedRow(doc);
    return restoreFallbackRow(doc, run, selectionAtStart);
  }
  clearPendingRestore();
  selectSegment(no, "restore");
  // Boot's first layout can still be measured while the startup veil/DOM is
  // settling; a document switch also re-renders the scaffold and editor after
  // restore returns. Re-center and re-assert visibility after those paints so
  // the selected row and the viewport cannot diverge (selected 1300, view 1).
  const recenter = () => {
    const live = getSegments()[state.current];
    if (!live || Number(live.no) !== Number(no)) return;
    scrollSegmentListTo(no, "center");
    ensureSegmentVisible(no);
  };
  for (const delay of [0, 120, 260, 520]) setTimeout(recenter, delay);
  return true;
}

function selectSegment(no, source) {
  const internalRestore = source === "restore" || source === "restore-fallback";
  if (!internalRestore && isDocumentSwitching()) return false;
  if (!internalRestore) clearPendingRestore();
  const idx = getSegments().findIndex((s) => Number(s.no) === Number(no)); if (idx < 0) return false;
    selectionGeneration += 1;
    clearTimeout(rememberRetryTimer);
    rememberRetryTimer = 0;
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
    rememberSelectedRow(chosen, source);
    if (source === "restore") {
      state.currentLine = 0;
      chosen._focusOnRender = !chosen.locked;
      chosen._focusAtLastLine = false;
      chosen._focusX = null;
    }
    if (source === "auto-advance") chosen._focusOnRender = true;
    const focusAfterRender = source === "auto-advance" || (source === "restore" && !chosen.locked);
    if (focusAfterRender) {
      let pointerDown = false;
      let pointerDownTimer = 0;
      const onPointerDown = () => {
        pointerDown = true;
        clearTimeout(pointerDownTimer);
        pointerDownTimer = setTimeout(() => { pointerDown = false; }, 150);
      };
      // E386: only recover focus lost to our own late detail/status repaint.
      // A pointerdown (e.g. dragging to select source text) proves the user
      // moved focus deliberately; refocusing the target here made the source
      // unselectable for the lifetime of the recovery window.
      const recover = () => {
        const userTookFocus = pointerDown;
        pointerDown = false;
        clearTimeout(pointerDownTimer);
        if (userTookFocus) return;
        requestAnimationFrame(() => {
          const live = getSegments()[state.current];
          if (live && Number(live.no) === Number(no) && !live._userEdited && document.activeElement === document.body) focusTargetLine(0, true);
        });
      };
      document.addEventListener("pointerdown", onPointerDown, true);
      document.addEventListener("focusout", recover);
      setTimeout(() => {
        document.removeEventListener("focusout", recover);
        document.removeEventListener("pointerdown", onPointerDown, true);
        clearTimeout(pointerDownTimer);
      }, 5000);
    }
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
      preloadRememberedRowForBoot,
      restoreRememberedRow,
      rememberedRowForDocument,
      hasPendingRestore: () => !!pendingRestore,
      clearRememberedRows,
      selectSegment
    };
  }
  return { create };
})();
