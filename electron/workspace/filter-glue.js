// filter-glue.js —— app.js 拆分第六批d：筛选胶水（控制器壳/筛选视图包装/筛选事件监听，纯移动，零行为变化）
window.SerapiFilterGlue = (() => {
  'use strict';
  function create(deps) {
    const {
    document,
    $,
    $$,
    state,
    esc,
    i18nText,
    toast,
    statusAuthority,
    renderSegmentList,
    patchSegmentListRow,
    renderEditor,
    renderHits,
    selectSegment,
    revealSegmentInList,
    enableVirtualRows,
    VIRTUAL_BLOCK_SIZE,
    FILTER_STATUS_TTL_MS,
    FILTER_CORPUS_TTL_MS,
    FILTER_STATUS_CHUNK,
    FILTER_SCAN_CHUNK,
    FILTER_TEXT_DEBOUNCE_MS,
    clearNativeStatusFilter,
    canUseNativeStatusFilter,
    loadStatusFilterHits,
    selectFilterIsActive,
    selectFilterMeta,
    selectFilterHits,
    filterBar,
    filterText,
    filterClear,
    filterRunState,
    filterRunContext,
    openAssetsPanel,
    openConnectionSheet,
    openSettings,
    openTagRules,
    runUpdateCheck,
    openFindReplace,
    lookupCurrentWord,
    openDictionaryAll,
    saveUiConfig,
    getUiConfig,
    getDocumentRowTotal,
    getAuthoritativeDocumentTotal,
    ensureDocumentTotal,
    getSegments,
    getFilterBusyState,
    setFilterBusyState,
    getFilterDebounceTimer,
    setFilterDebounceTimer,
    getFilterRecomputeTimer,
    setFilterSavedScrollTop,
    setFilterNativeStatusActive,
    setFilterNativeStatusBusy,
    setFilterNativeStatusHits,
    setFilterNativeFallbackNotified,
    setFilterNativeLastError,
    setFilterNativeClearRetryAt,
    } = deps;
let filterRunController = null;

function getFilterRunController() {
  if (filterRunController) return filterRunController;
  const factory = window.SerapiFilterRun;
  if (!factory || typeof factory.create !== "function") return null;
  filterRunController = factory.create({
    document, window, ctx: filterRunContext, filterRunState, statusAuthority,
    getUiConfig,
    renderFilterSummary, renderFilterChips, renderFilterConditionEditor, renderFilterButtons,
    renderSegmentList, patchSegmentListRow, renderEditor, selectSegment, revealSegmentInList, toast, i18nText,
    clearNativeStatusFilter, canUseNativeStatusFilter, loadStatusFilterHits,
    getAuthoritativeDocumentTotal, ensureDocumentTotal,
    enableVirtualRows, scheduleDocumentFilterRun,
    FILTER_STATUS_TTL_MS, FILTER_CORPUS_TTL_MS, FILTER_STATUS_CHUNK, FILTER_SCAN_CHUNK, VIRTUAL_BLOCK_SIZE,
  });
  return filterRunController;
}

function evaluateDocumentFilter(options) { const c = getFilterRunController(); return c ? c.evaluateDocumentFilter(options) : null; }
function resetDocumentFilterCaches() { const c = getFilterRunController(); if (c) c.resetDocumentFilterCaches(); }
function setFilterInfo(text, busy) { const c = getFilterRunController(); if (c) c.setFilterInfo(text, busy); }
function setFilterBusy(busy, text) { const c = getFilterRunController(); if (c) c.setFilterBusy(busy, text); }
function loadFullStatusIndex() { const c = getFilterRunController(); return c ? c.loadFullStatusIndex() : Promise.resolve(null); }
function loadFullTextCorpus() { const c = getFilterRunController(); return c ? c.loadFullTextCorpus() : Promise.resolve(null); }
function noteFilterStatusChange(no, status, authoritative) { const c = getFilterRunController(); if (c) c.noteFilterStatusChange(no, status, authoritative); }
function patchFilterCorpusRow(seg) { const c = getFilterRunController(); if (c) c.patchFilterCorpusRow(seg); }
function noteRowsUpdatedForFilter() { const c = getFilterRunController(); if (c) c.noteRowsUpdatedForFilter(); }
function clearAppliedFilter(options) { const c = getFilterRunController(); if (c) c.clearAppliedFilter(options); }
function adjacentVisibleSegment(delta) { const c = getFilterRunController(); return c ? c.adjacentVisibleSegment(delta) : null; }
function nextVisibleSegmentFrom(startIndex) { const c = getFilterRunController(); return c ? c.nextVisibleSegmentFrom(startIndex) : null; }
function runDocumentFilter(reason) { const c = getFilterRunController(); return c ? c.runDocumentFilter(reason) : Promise.resolve(); }
function reapplyFilterAfterRetentionDisabled() { const c = getFilterRunController(); return c ? c.reapplyFilterAfterRetentionDisabled() : false; }

const filterView = window.SerapiFilterView.create({
  document: window.document,
  state,
  esc,
  fullFilter: window.SerapiFullFilter,
  isBusy: () => getFilterBusyState(),
  setFilterInfo,
  documentRowTotal: () => getDocumentRowTotal(),
  getSegments: () => getSegments(),
  filterActive: selectFilterIsActive,
  filterMeta: selectFilterMeta,
  filterHits: selectFilterHits,
  scheduleRun: scheduleDocumentFilterRun,
});

function renderFilterSummary() { return filterView.renderSummary(); }
function filterConditionRow(condition, index) { return filterView.conditionRow(condition, index); }
function renderFilterConditionEditor() { return filterView.renderConditionEditor(); }
function renderFilterChips() { return filterView.renderChips(); }
function applyFilterConditions() { return filterView.applyConditions(); }
function openFilterPopover() { return filterView.openPopover(); }
function closeFilterPopover() { return filterView.closePopover(); }


function scheduleDocumentFilterRun(delay, reason) {
  clearTimeout(getFilterDebounceTimer());
  setFilterDebounceTimer(setTimeout(() => {
    runDocumentFilter(reason).catch((err) => {
      setFilterBusy(false);
      const message = String(err && err.message || err).slice(0, 100);
      setFilterInfo(i18nText("workspace.toast.filter_failed", { reason: message }, message));
    });
  }, Math.max(0, Number(delay) || 0)));
}

function renderFilterButtons() {
  $$("#filters .filter").forEach((btn) => {
    const active = String(btn.dataset.filter || "all") === String(state.statusFilter || "all");
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function setStatusCategory(key) {
  const mod = window.SerapiFullFilter;
  state.statusFilter = mod && mod.category(key) ? String(key) : "all";
  renderFilterButtons();
  scheduleDocumentFilterRun(0, "category");
}

function clearFilterConditionsAndText() {
  state.filterText = "";
  state.filterConditions = [];
  if (filterText) filterText.value = "";
  renderFilterChips();
  renderFilterConditionEditor();
}

// 文档切换时旧文档的命中/缓存全部作废；筛选条件归零，避免把上一份文档的
// 全文命中套到新文档上。
function resetDocumentFilterForDocumentChange() {
  clearTimeout(filterDebounceTimer);
  clearTimeout(getFilterRecomputeTimer());
  if (window.SerapiFullFilter) window.SerapiFullFilter.cancel(filterRunState);
  resetDocumentFilterCaches();
  // 新文档的 bridge 过滤状态按 location 自动重置；工作区这边的原生过滤状态
  // 也全部作废，旧文档的迟到响应由请求序号丢弃。
  setFilterNativeStatusActive(false);
  setFilterNativeStatusBusy(0);
  setFilterNativeStatusHits(null);
  setFilterNativeFallbackNotified(false);
  setFilterNativeLastError("");
  setFilterNativeClearRetryAt(0);
  state.statusFilter = "all";
  state.filterText = "";
  state.filterConditions = [];
  filterIsActive = false;
  filterHits = [];
  filterMeta = null;
  setFilterSavedScrollTop(null);
  setFilterBusyState(false);
  renderFilterButtons();
  if (filterText) filterText.value = "";
  renderFilterChips();
  renderFilterConditionEditor();
  setFilterBusy(false);
  setFilterInfo("");
  if (getSegments().length) renderSegmentList();
}

$$("#filters .filter").forEach((btn) => btn.addEventListener("click", () => {
  setStatusCategory(String(btn.dataset.filter || "all"));
}));
function toggleFilterBar() {
  if (!filterBar) return;
  // The full-text bar is part of the always-on filter surface; the shortcut
  // now focuses it instead of toggling a redundant header button.
  filterBar.hidden = false;
  if (filterText) { filterText.focus(); filterText.select(); }
}

filterText?.addEventListener("input", () => {
  state.filterText = filterText.value;
  // memoQ 式响应：停止输入后只触发一次全文过滤，旧请求由序号守卫丢弃。
  scheduleDocumentFilterRun(FILTER_TEXT_DEBOUNCE_MS, "text");
});
document.querySelector("#filterAdvanced")?.addEventListener("click", (event) => {
  event.stopPropagation();
  const popover = document.querySelector("#filterPopover");
  if (popover && !popover.hidden) closeFilterPopover();
  else openFilterPopover();
});
document.querySelector("#filterAdd")?.addEventListener("click", () => {
  state.filterConditions.push({ field: "source", op: "contains", value: "" });
  renderFilterConditionEditor();
  const list = document.querySelector("#filterConditionList");
  list?.lastElementChild?.querySelector("[data-filter-value]")?.focus();
});
document.querySelector("#filterApply")?.addEventListener("click", () => {
  applyFilterConditions();
  closeFilterPopover();
});
document.querySelector("#filterPopoverClear")?.addEventListener("click", () => {
  state.filterConditions = [];
  renderFilterChips();
  renderFilterConditionEditor();
  scheduleDocumentFilterRun(0, "conditions-clear");
});
document.querySelector("#filterChips")?.addEventListener("click", (event) => {
  const chip = event.target.closest("[data-filter-chip]");
  if (!chip) return;
  state.filterConditions.splice(Number(chip.dataset.filterChip), 1);
  renderFilterChips();
  renderFilterConditionEditor();
  scheduleDocumentFilterRun(0, "condition-remove");
});
document.querySelector("#filterConditionList")?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-filter-remove]");
  if (!btn) return;
  const row = btn.closest(".filter-condition");
  const list = document.querySelector("#filterConditionList");
  const rows = list ? Array.from(list.querySelectorAll(".filter-condition")) : [];
  const domIndex = row ? rows.indexOf(row) : -1;
  if (domIndex >= 0) {
    // Rebuild state from the current DOM values while dropping the clicked row
    // in one pass. Splicing `state.filterConditions` after applyFilterConditions
    // used the pre-rebuild DOM index, so an earlier row with an unapplied blank
    // value shifted the index and the clicked condition stayed behind.
    filterView.applyConditions({ removeIndex: domIndex });
    return;
  }
  applyFilterConditions();
});
filterClear?.addEventListener("click", () => {
  // 清除 = 回到「全部」，同时清空搜索词与叠加条件；列表恢复全文骨架。
  state.statusFilter = "all";
  clearFilterConditionsAndText();
  renderFilterButtons();
  clearAppliedFilter();
  setFilterInfo("");
});
document.addEventListener("click", (event) => {
  const popover = document.querySelector("#filterPopover");
  if (!popover || popover.hidden) return;
  if (!event.target.closest("#filterPopover") && !event.target.closest("#filterAdvanced")) closeFilterPopover();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeFilterPopover();
});
$$("#hitFilters .mini-filter").forEach((btn) => btn.addEventListener("click", () => {
  $$("#hitFilters .mini-filter").forEach((b) => b.classList.toggle("active", b === btn));
  state.hitFilter = btn.dataset.type; renderHits();
}));
$("#themeToggle")?.addEventListener("click", () => {
  const next = getUiConfig().outer_theme === "graphite" ? "paper" : "graphite";
  saveUiConfig({ outer_theme: next, editor_theme: "follow" });
});
$("#moreBtn").addEventListener("click", (e) => {
  e.stopPropagation();
  const open = $("#moreMenu").classList.toggle("open");
  $("#moreBtn").setAttribute("aria-expanded", String(open));
});
document.addEventListener("click", (e) => {
  if (!e.target.closest("#moreMenu") && !e.target.closest("#moreBtn")) $("#moreMenu").classList.remove("open");
});
$$("[data-action]").forEach((el) => el.addEventListener("click", async () => {
  const action = el.dataset.action;
  if (action === "引擎" && window.serapiHost) {
    window.serapiHost.showEngine();
    toast("切换到 memoQ Engine WebView");
  } else if (action === "资产") {
    openAssetsPanel();
  } else if (action === "账号" && window.serapiHost) {
    openConnectionSheet();
  } else if (action === "设置" || action === "主题与背景" || action === "编辑器字号" || action === "Tag 显示长短") {
    openSettings(el.dataset.setting || "");
  } else if (action === "Tag 规则") {
    openTagRules();
  } else if (action === "检查更新") {
    await runUpdateCheck(true);
  } else if (action === "快捷键") {
    document.querySelector("#helpOverlay").hidden = false;
  } else if (action === "查找替换") {
    await openFindReplace();
  } else {
    toast(`${action} 暂不可用`);
  }
  $("#moreMenu").classList.remove("open");
}));
$("#openDict").addEventListener("click", () => openDictionaryAll());
    return {
      evaluateDocumentFilter,
      resetDocumentFilterCaches,
      setFilterInfo,
      setFilterBusy,
      loadFullStatusIndex,
      loadFullTextCorpus,
      noteFilterStatusChange,
      patchFilterCorpusRow,
      noteRowsUpdatedForFilter,
      clearAppliedFilter,
      adjacentVisibleSegment,
      nextVisibleSegmentFrom,
      runDocumentFilter,
      reapplyFilterAfterRetentionDisabled,
      renderFilterSummary,
      filterConditionRow,
      renderFilterConditionEditor,
      renderFilterChips,
      applyFilterConditions,
      openFilterPopover,
      closeFilterPopover,
      scheduleDocumentFilterRun,
      renderFilterButtons,
      setStatusCategory,
      clearFilterConditionsAndText,
      resetDocumentFilterForDocumentChange,
      toggleFilterBar
    };
  }
  return { create };
})();
