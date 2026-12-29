// workspace-panels.js —— app.js 拆分第六批e-1：面板/对话框/caret/target-edit 胶水（纯移动，零行为变化）
window.SerapiWorkspacePanels = (() => {
  'use strict';
  function create(deps) {
    const {
    $,
    SEG_ROW_ESTIMATE,
    adjacentVisibleSegment,
    applyWorkspaceCardVisibility,
    clearDraft,
    clearTmReturn,
    esc,
    focusTargetLine,
    getHomeConfig,
    insertHit,
    markTargetLine,
    nextTermReq,
    openTermEdit,
    refreshWorkspaceFromEngine,
    renderEditor,
    renderSegmentList,
    renderSettingsState,
    resetDocumentFilterForDocumentChange,
    reapplyFilterAfterRetentionDisabled,
    resetHeaderPlaceholder,
    revealCodeRow,
    rowSwitch,
    runsFor,
    saveDraftNow,
    saveDraftSoon,
    savedTargetRange,
    schedulePunctuationView,
    segRowHeights,
    segmentDetailCache,
    segmentDetailInFlight,
    selectHit,
    selectHits,
    selectSegment,
    setConnectionState,
    setSegments,
    state,
    syncTargetEditorGeometry,
    syncTargetEditorLayout,
    targetEditorLines,
    targetElementOf,
    termDeletePending,
    setUiConfigState, setSegRowEstimateState, setTermDeletePendingState, setSavedTargetRangeState,
    toast,
    uiConfig,
    virtualBlockLoadedAt,
    virtualBlockStale,
    virtualLoadedBlocks,
    virtualLoadingBlocks,
    setDocumentRowTotal,
    setVirtualRowsEnabled,
    setVirtualTotal,
    setVirtualDocumentUrl,
    setCurrentDocumentUrl,
    setLastRowsSignature,
    setWorkspaceSource,
    } = deps;
const composingNow = typeof deps.isComposing === "function" ? deps.isComposing : () => false;
$("#segList").addEventListener("keydown", (e) => {
  if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
  e.preventDefault();
  if (filterIsActive) {
    if (!filterHits.length) return;
    const currentNo = segments[state.current] ? Number(segments[state.current].no) : 0;
    const index = filterHits.indexOf(currentNo);
    const base = index < 0 ? 0 : index;
    const next = Math.max(0, Math.min(filterHits.length - 1, base + (e.key === "ArrowDown" ? 1 : -1)));
    selectSegment(filterHits[next]);
    return;
  }
  const next = Math.max(0, Math.min(segments.length - 1, state.current + (e.key === "ArrowDown" ? 1 : -1)));
  selectSegment(segments[next].no);
});

let workspaceSplitterController = null;

function getWorkspaceSplitterController() {
  if (workspaceSplitterController) return workspaceSplitterController;
  const factory = window.SerapiWorkspaceSplitter;
  if (!factory || typeof factory.create !== "function") return null;
  workspaceSplitterController = factory.create({
    document,
    window,
    storage: localStorage,
    syncTargetEditorLayout,
    syncTargetEditorGeometry,
    schedulePunctuationView,
  });
  return workspaceSplitterController;
}

function initSplitter() {
  const controller = getWorkspaceSplitterController();
  if (controller) controller.init();
}

function applySplit(value) {
  const controller = getWorkspaceSplitterController();
  if (controller) controller.apply(value);
}

function updateSplitHandle() {
  const controller = getWorkspaceSplitterController();
  if (controller) controller.update();
}

/* Web welcome / account surface (step 4 skeleton). */
let uiConfigController = null;

function getUiConfigController() {
  if (uiConfigController) return uiConfigController;
  const factory = window.SerapiUiConfig;
  if (!factory || typeof factory.create !== "function") return null;
  uiConfigController = factory.create({
    document,
    getUiConfig: () => uiConfig,
    setUiConfig: (value) => { setUiConfigState(value); },
    renderSettingsState,
    applyWorkspaceCardVisibility,
    renderSegmentList,
    renderEditor,
    getSegments: () => segments,
    getState: () => state,
    getRowEstimate: () => SEG_ROW_ESTIMATE,
    setRowEstimate: (value) => { setSegRowEstimateState(value); },
    clearRowHeights: () => { segRowHeights.clear(); },
    onFilterRetentionDisabled: () => {
      if (typeof reapplyFilterAfterRetentionDisabled === "function") reapplyFilterAfterRetentionDisabled();
    },
  });
  return uiConfigController;
}

function applyUiConfig(config) {
  const controller = getUiConfigController();
  if (controller) controller.apply(config);
}

const confirmDialog = window.SerapiConfirmDialog.create({ document: window.document });

function appConfirm(options) { return confirmDialog.ask(options); }
function finishConfirm(value) { return confirmDialog.finish(value); }


const taskPicker = { tasks: [], loading: false, expanded: new Set(), seq: 0 };
const taskPickerCache = { tasks: [], at: 0 };
const workspaceRowsCache = window.SerapiCacheCore.createTtlCache({ max: 4, ttl: 10 * 60 * 1000 });
let engineReadyWaiters = [];

function rememberWorkspaceRows(docUrl, rows, total) {
  const key = String(docUrl || "");
  if (!key || !Array.isArray(rows) || !rows.length) return;
  workspaceRowsCache.set(key, { rows, total: Number(total) || rows.length });
}

function cachedWorkspaceRows(docUrl) {
  return workspaceRowsCache.get(String(docUrl || ""));
}

function settleEngineReadyWaiters() {
  const waiters = engineReadyWaiters;
  engineReadyWaiters = [];
  for (const waiter of waiters) {
    clearTimeout(waiter.timer);
    waiter.resolve(true);
  }
}

function waitForEngineReady(seq, timeoutMs) {
  return new Promise((resolve) => {
    if (!window.serapiHost || !window.serapiHost.info) { resolve(false); return; }
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(!!value);
    };
    const timer = setTimeout(() => finish(false), Math.max(1000, Number(timeoutMs) || 15000));
    const waiter = { seq, resolve: () => finish(true), timer };
    engineReadyWaiters.push(waiter);
    window.serapiHost.info().then((info) => {
      if (info && info.engineBridgeReady) finish(true);
    }).catch(() => {});
  });
}
let taskPickerController = null;

function getTaskPickerController() {
  if (taskPickerController) return taskPickerController;
  const factory = window.SerapiTaskPicker;
  if (!factory || typeof factory.create !== "function") return null;
  taskPickerController = factory.create({
    document,
    window,
    esc,
    storage: localStorage,
    taskPicker,
    taskPickerCache,
    openTaskDocument,
  });
  return taskPickerController;
}

function openTaskPicker() {
  const controller = getTaskPickerController();
  return controller ? controller.open() : Promise.resolve();
}

function closeTaskPicker() {
  const controller = getTaskPickerController();
  if (controller) controller.close();
}

function renderTaskPicker() {
  const controller = getTaskPickerController();
  if (controller) controller.render();
}

function rememberTaskProject(guid) {
  const controller = getTaskPickerController();
  if (controller) controller.rememberProject(guid);
}

function lastTaskProjectKey() {
  const controller = getTaskPickerController();
  return controller ? controller.lastProjectKey() : "";
}

function taskStatusLabel(status) {
  const controller = getTaskPickerController();
  return controller ? controller.statusLabel(status) : String(status || "");
}


function clearWorkspaceForUnavailableDocument(message) {
  clearTmReturn();
  setSegments([]);
  state.current = 0; rowSwitch.invalidate();
  state.currentLine = 0;
  setDocumentRowTotal(0);
  setVirtualRowsEnabled(false);
  setVirtualTotal(0);
  setVirtualDocumentUrl("");
  virtualLoadedBlocks.clear();
  virtualLoadingBlocks.clear();
  virtualBlockLoadedAt.clear();
  virtualBlockStale.clear();
  segmentDetailCache.clear();
  segmentDetailInFlight.clear();
  hits = [];
  hitsLoading = false;
  filterHits = [];
  filterMeta = null;
  filterIsActive = false;
  setCurrentDocumentUrl("");
  setLastRowsSignature("");
  setWorkspaceSource("empty");
  resetDocumentFilterForDocumentChange();
  const code = document.querySelector("#codePane");
  if (code) {
    code.innerHTML = `<div class="empty-state"><b>无法打开文档</b><span>${esc(message)}</span></div>`;
  }
  const list = document.querySelector("#segList");
  if (list) list.innerHTML = '<div class="seg-empty" role="status">文档不可用</div>';
  const count = document.querySelector("#segCount");
  if (count) count.textContent = "0";
  const editorRow = document.querySelector("#editorRow");
  if (editorRow) editorRow.textContent = "文档";
  const editorKey = document.querySelector("#editorKey");
  if (editorKey) editorKey.textContent = "";
  const statusNote = document.querySelector("#statusNote");
  if (statusNote) statusNote.textContent = message;
  const targetState = document.querySelector("#targetState");
  if (targetState) targetState.textContent = "—";
  const statusCurrent = document.querySelector("#statusCurrent");
  if (statusCurrent) statusCurrent.textContent = "—";
  const statusProgress = document.querySelector("#statusProgress");
  if (statusProgress) statusProgress.textContent = "—";
  for (const selector of ["#qaList", "#hitList", "#hitDetail"]) {
    const node = document.querySelector(selector);
    if (node) node.innerHTML = "";
  }
  const hitCount = document.querySelector("#hitCount");
  if (hitCount) hitCount.textContent = "0";
  resetHeaderPlaceholder();
  setConnectionState(true);
  const source = document.querySelector("#dataSource");
  if (source) { source.textContent = "数据：文档不可用"; source.classList.remove("live"); }
}


let documentSwitchController = null;

function getDocumentSwitchController() {
  if (documentSwitchController) return documentSwitchController;
  const factory = window.SerapiDocumentSwitch;
  if (!factory || typeof factory.create !== "function") return null;
  documentSwitchController = factory.create({
    document,
    window,
    storage: localStorage,
    saveDraftNow,
    clearDraft,
    getSegments: () => segments,
    getState: () => state,
    getCurrentDocumentUrl: () => currentDocumentUrl,
    getHomeConfig,
    taskPicker,
    rememberTaskProject,
    waitForEngineReady,
    cachedWorkspaceRows,
    clearWorkspaceForUnavailableDocument,
    refreshWorkspaceFromEngine,
    refreshWorkspaceForDocumentSwitch,
    beginDocumentSwitch,
    endDocumentSwitch,
    closeTaskPicker,
    openTaskPicker,
    toast,
  });
  return documentSwitchController;
}

function openTaskDocument(index) {
  const controller = getDocumentSwitchController();
  if (controller) return controller.openTaskDocument(index);
  return undefined;
}

function openNativeTaskList() {
  const controller = getDocumentSwitchController();
  if (controller) controller.openNativeTaskList();
}

function performSwitchDocument(mode) {
  const controller = getDocumentSwitchController();
  if (controller) return controller.perform(mode);
  return Promise.resolve();
}

function closeSwitchDocDialog() {
  const controller = getDocumentSwitchController();
  if (controller) controller.closeDialog();
}

function requestSwitchDocument() {
  const controller = getDocumentSwitchController();
  if (controller) controller.request();
}

function rememberSwitchDocChoice(choice) {
  const controller = getDocumentSwitchController();
  if (controller) controller.rememberChoice(choice);
}

let hitMenuController = null;

function getHitMenuController() {
  if (hitMenuController) return hitMenuController;
  const factory = window.SerapiHitMenu;
  if (!factory || typeof factory.create !== "function") return null;
  hitMenuController = factory.create({
    document,
    window,
    selectHits,
    selectHit,
    insertHit,
    getState: () => state,
    openTermEdit,
    appConfirm,
    nextTermReq,
    setTermDeletePending: (value) => { setTermDeletePendingState(value); },
    toast,
  });
  return hitMenuController;
}

function initHitMenu() {
  const controller = getHitMenuController();
  if (controller) controller.init();
}

function openHitMenu(hit, x, y) {
  const controller = getHitMenuController();
  if (controller) controller.open(hit, x, y);
}

function closeHitMenu() {
  const controller = getHitMenuController();
  if (controller) controller.close();
}

let targetCaretController = null;
function getTargetCaretController() {
  if (targetCaretController) return targetCaretController;
  const factory = window.SerapiTargetCaret;
  if (!factory || typeof factory.create !== "function") return null;
  targetCaretController = factory.create({
    document,
    window,
    targetElementOf,
    revealCodeRow,
    focusTargetLine,
  });
  return targetCaretController;
}

function caretTextNodes(el) {
  const controller = getTargetCaretController();
  return controller ? controller.nodes(el) : [];
}

function caretTextOffset(el) {
  const controller = getTargetCaretController();
  return controller ? controller.offset(el) : 0;
}

function placeCaretInTarget(el, offset) {
  const controller = getTargetCaretController();
  if (controller) controller.place(el, offset);
}

function caretVisualLineInfo(target) {
  const controller = getTargetCaretController();
  return controller ? controller.visualLine(target) : null;
}

function moveTargetVisualLine(delta, x) {
  const controller = getTargetCaretController();
  return controller ? controller.moveVisualLine(delta, x) : false;
}

function caretViewportX() {
  const controller = getTargetCaretController();
  return controller ? controller.viewportX() : 0;
}

function targetVisualLineRect(target, lastLine) {
  const controller = getTargetCaretController();
  return controller ? controller.visualRect(target, lastLine) : null;
}

function focusTargetLineAtX(lineIndex, x, atLastLine) {
  const controller = getTargetCaretController();
  return controller ? controller.focusLineAtX(lineIndex, x, atLastLine) : false;
}

function moveTargetCaret(delta, x) {
  const controller = getTargetCaretController();
  return controller ? controller.move(delta, x) : false;
}

let targetEditController = null;

function getTargetEditController() {
  if (targetEditController) return targetEditController;
  const factory = window.SerapiTargetEdit;
  if (!factory || typeof factory.create !== "function") return null;
  targetEditController = factory.create({
    document,
    window,
    getSegments: () => segments,
    getState: () => state,
    runsFor,
    renderEditor,
    renderSegmentList,
    saveDraftSoon,
    $,
    focusTargetLine,
    targetElementOf,
    targetEditorLines,
    markTargetLine,
    commitPendingTarget: deps.commitPendingTarget,
    isComposing: deps.isComposing,
    setSavedTargetRange: (value) => { setSavedTargetRangeState(value); },
  });
  return targetEditController;
}

function mergeTargetLineIntoPrevious(target) {
  const controller = getTargetEditController();
  return controller ? controller.mergeLine(target) : false;
}

function restoreTargetUndo() {
  const controller = getTargetEditController();
  return controller ? controller.restoreUndo() : false;
}

function deleteTargetRangePreservingLines(range) {
  const controller = getTargetEditController();
  return controller ? controller.deleteRange(range) : false;
}

function hasTargetUndo() {
  const controller = getTargetEditController();
  return controller ? controller.hasUndo() : false;
}

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || composingNow() || window.SerapiEditorDom.isTextEntry(event.target)) return;
  if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
  if (String(event.key || "").toLowerCase() !== "z") return;
  const target = targetElementOf(event.target)
    || targetElementOf(window.getSelection && window.getSelection().anchorNode);
  if (!target || !target.closest(".b-target-editor")) return;
  if (!hasTargetUndo()) return;
  event.preventDefault();
  restoreTargetUndo();
}, true);

document.addEventListener("beforeinput", (event) => {
  if (event.defaultPrevented || event.isComposing || composingNow() || window.SerapiEditorDom.isTextEntry(event.target)) return;
  if (event.inputType !== "deleteContentBackward" && event.inputType !== "deleteContentForward") return;
  const sel = window.getSelection && window.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return;
  let anchorTarget = targetElementOf(sel.anchorNode) || targetElementOf(sel.focusNode);
  if (!anchorTarget) anchorTarget = targetEditorLines()[state.currentLine];
  if (!anchorTarget || !anchorTarget.closest(".b-target-editor")) return;
  event.preventDefault();
  deleteTargetRangePreservingLines(sel.getRangeAt(0));
}, true);

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || composingNow() || window.SerapiEditorDom.isTextEntry(event.target)) return;
  if (event.key !== "Backspace" && event.key !== "Delete") return;
  const sel = window.getSelection && window.getSelection();
  const target = targetElementOf(event.target)
    || targetElementOf(sel && sel.anchorNode)
    || targetEditorLines()[state.currentLine];
  if (!target) return;
  if (!sel || !sel.rangeCount) return;
  if (!sel.isCollapsed && target.closest(".b-target-editor")) {
    event.preventDefault();
    deleteTargetRangePreservingLines(sel.getRangeAt(0));
    return;
  }
  if (event.key !== "Backspace" || !sel.isCollapsed) return;
  if (caretTextOffset(target) !== 0) return;
  const row = target.closest("#codePane .code-row") || target.closest(".b-target-line");
  // 首行行首无合并对象；浏览器默认 Backspace 会拆坏 .b-target-line 块、把光标
  // 留在 bare root <div> 继承小字号 UI 字体。保持行结构完整，直接阻止。
  if (!row || Number(row.dataset.line) <= 0) {
    event.preventDefault();
    return;
  }
  event.preventDefault();
  mergeTargetLineIntoPrevious(target);
}, true);

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || composingNow() || window.SerapiEditorDom.isTextEntry(event.target)) return;
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const sel = window.getSelection && window.getSelection();
  const target = targetElementOf(event.target)
    || targetElementOf(sel && sel.anchorNode)
    || targetEditorLines()[state.currentLine];
  if (!target) return;
  const delta = event.key === "ArrowDown" ? 1 : -1;
  const editor = target.closest(".b-target-editor");
  if (editor) {
    const lineEl = target.closest(".b-target-line");
    const lines = targetEditorLines();
    const lineNo = lineEl ? Number(lineEl.dataset.line) || 0 : 0;
    event.preventDefault();
    const caretX = caretViewportX();
    // E301: moving inside a wrapped target line must be explicit too. Chromium
    // skips a visual line that only contains a non-editable pill, and from
    // there can skip further to the next editable line much lower in the
    // segment. Place every adjacent visual line through DOM hit-testing.
    if (moveTargetVisualLine(delta, caretX)) return;
    if (delta > 0 && lineNo < lines.length - 1) {
      focusTargetLineAtX(Number(lines[lineNo + 1].dataset.line) || lineNo + 1, caretX, false);
      return;
    }
    if (delta < 0 && lineNo > 0) {
      focusTargetLineAtX(Number(lines[lineNo - 1].dataset.line) || lineNo - 1, caretX, true);
      return;
    }
    const next = adjacentVisibleSegment(delta);
    if (next) {
      next._focusOnRender = true;
      next._focusAtLastLine = delta < 0;
      next._focusX = caretX;
      selectSegment(next.no, "auto-advance");
    }
    return;
  }
  const visual = caretVisualLineInfo(target);
  // A wrapped editor line has several visual lines. Let the browser move the
  // caret inside this line until it reaches the first/last visual line.
  if (visual) {
    if (delta > 0 && visual.line < visual.total - 1) return;
    if (delta < 0 && visual.line > 0) return;
  }
  event.preventDefault();
  const caretX = caretViewportX();
  if (moveTargetCaret(delta, caretX)) return;
  // One-visual-line targets at a segment boundary: let the arrow continue to
  // the adjacent segment instead of swallowing the keypress.
  const next = adjacentVisibleSegment(delta);
  if (next) {
    next._focusOnRender = true;
    next._focusAtLastLine = delta < 0;
    next._focusX = caretX;
    selectSegment(next.no, "auto-advance");
  }
}, true);

    return {
      initSplitter,
      applySplit,
      updateSplitHandle,
      applyUiConfig,
      appConfirm,
      finishConfirm,
      rememberWorkspaceRows,
      cachedWorkspaceRows,
      settleEngineReadyWaiters,
      waitForEngineReady,
      openTaskPicker,
      closeTaskPicker,
      renderTaskPicker,
      rememberTaskProject,
      lastTaskProjectKey,
      taskStatusLabel,
      clearWorkspaceForUnavailableDocument,
      openTaskDocument,
      openNativeTaskList,
      performSwitchDocument,
      closeSwitchDocDialog,
      requestSwitchDocument,
      rememberSwitchDocChoice,
      initHitMenu,
      openHitMenu,
      closeHitMenu,
      caretTextNodes,
      caretTextOffset,
      placeCaretInTarget,
      caretVisualLineInfo,
      caretViewportX,
      targetVisualLineRect,
      focusTargetLineAtX,
      moveTargetCaret,
      mergeTargetLineIntoPrevious,
      restoreTargetUndo,
      deleteTargetRangePreservingLines,
      hasTargetUndo,
      getConfirmDialog: () => confirmDialog,
    };
  }
  return { create };
})();
