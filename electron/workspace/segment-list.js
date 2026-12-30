/* Segment list rendering and virtual-window scrolling. Moved from app.js
   (batch 4 of the app.js split); app.js keeps one-line shells. */
(function () {
  if (window.SerapiSegmentList) return;

  function create(deps) {
    const document = deps.document;
    const $ = deps.$;
    const esc = deps.esc;
    const state = deps.state;
    const getSegments = deps.getSegments;
    const PERF_ON = deps.perfOn;
    const perfAdd = deps.perfAdd;
    const uiConfig = deps.uiConfig;
    const SEG_ROW_ESTIMATE = deps.segRowEstimate();
    const SEG_WINDOW_THRESHOLD = deps.segWindowThreshold;
    const SEG_WINDOW_OVERSCAN = deps.segWindowOverscan;
    const segRowHeights = deps.segRowHeights;
    let segMeasureFrame = 0;
    const statusClassOf = deps.statusClassOf;
    const statusLabel = deps.statusLabel;
    const normalizeStatus = deps.normalizeStatus;
    const applySnapshot = deps.applySnapshot;
    const localEditState = deps.localEditState;
    const saveDraft = deps.saveDraft;
    const textProjection = deps.textProjection;
    const loadVirtualBlock = deps.loadVirtualBlock;
    const scheduleVirtualScroll = deps.scheduleVirtualScroll;
    const visibleSegments = deps.visibleSegments;
    const renderEditor = deps.renderEditor;
    const selectSegment = deps.selectSegment;
    const loadSegmentDetail = deps.loadSegmentDetail;
    const loadHitsForSegment = deps.loadHitsForSegment;
    const getFilterMeta = deps.getFilterMeta;
    const getFilterBusy = deps.getFilterBusy;
    const getFilterIsActive = deps.getFilterIsActive;
    const getWorkspaceSource = deps.getWorkspaceSource;
    const getHits = deps.getHits; const setHits = deps.setHits;
    const getHitsLoading = deps.getHitsLoading; const setHitsLoading = deps.setHitsLoading;
    const getHitsLoadingKey = deps.getHitsLoadingKey; const setHitsLoadingKey = deps.setHitsLoadingKey;
    const getVirtualRowsEnabled = deps.getVirtualRowsEnabled;
    const getSegWindowState = deps.getSegWindowState; const setSegWindowState = deps.setSegWindowState;
    const getVirtualTotal = deps.getVirtualTotal;
    const getSegListUserScrollAt = deps.getSegListUserScrollAt; const setSegListUserScrollAt = deps.setSegListUserScrollAt;
    const getSegProgrammaticScrollUntil = deps.getSegProgrammaticScrollUntil; const setSegProgrammaticScrollUntil = deps.setSegProgrammaticScrollUntil;
    const getVirtualPriorityUntil = deps.getVirtualPriorityUntil; const setVirtualPriorityUntil = deps.setVirtualPriorityUntil;
    const getDocumentRowTotal = deps.getDocumentRowTotal; const setDocumentRowTotal = deps.setDocumentRowTotal;
    const getDocumentGeneration = typeof deps.getDocumentGeneration === "function" ? deps.getDocumentGeneration : null;
    const getCurrentDocumentUrl = typeof deps.getCurrentDocumentUrl === "function" ? deps.getCurrentDocumentUrl : null;
    const getDocumentSwitching = typeof deps.getDocumentSwitching === "function" ? deps.getDocumentSwitching : null;
    function windowRequestGuard() {
      if (!getDocumentGeneration) return null;
      return { generation: getDocumentGeneration(), docUrl: getCurrentDocumentUrl ? String(getCurrentDocumentUrl() || "") : "" };
    }
    function windowRequestStale(guard) {
      if (!guard) return false;
      return getDocumentGeneration() !== guard.generation
        || (getCurrentDocumentUrl && String(getCurrentDocumentUrl() || "") !== guard.docUrl);
    }
    function windowLoadCancelled(guard) {
      return windowRequestStale(guard) || getVirtualRowsEnabled()
        || !!(getDocumentSwitching && getDocumentSwitching());
    }

function segTagsHtml(seg) {
  const tags = Array.isArray(seg.srcTags) ? seg.srcTags : [];
  return tags.slice(0, 8).map((tag) => {
    const label = String(tag.label || tag.name || "tag");
    return `<span class="seg-tag" title="${esc(label)}">${esc(label)}</span>`;
  }).join("");
}

function inlineRunHtml(seg, runs, fallbackText, tags, tagClass, singleLine) {
  const cls = tagClass || "seg-tag";
  const tagList = Array.isArray(tags) ? tags : [];
  const lineJoin = singleLine ? " " : "<br>";
  if (Array.isArray(runs) && runs.length) {
    const lines = Array.isArray(runs[0]) ? runs : [runs];
    let tagIndex = 0;
    return lines.map((lineRuns) => lineRuns.map((run) => {
      if (run && run.t === "tag") {
        const known = tagList[tagIndex++] || {};
        const label = String(run.label || run.display || known.label || known.name || run.name || "tag");
        return `<span class="${cls}" title="${esc(label)}">${esc(label)}</span>`;
      }
      return esc(String(run && (run.v != null ? run.v : run.text) || ""))
        .replace(/\n/g, lineJoin);
    }).join("")).join(lineJoin);
  }
  let text = String(fallbackText || "");
  let tagIndex = 0;
  return esc(text).replace(/\[(\/?)(?:mq:)?([^\[\]\s]+)\]/g, (whole) => {
    if (!tagList.length || tagIndex >= tagList.length) return whole;
    const tag = tagList[tagIndex++];
    const label = String(tag.label || tag.name || "tag");
    return `<span class="${cls}" title="${esc(label)}">${esc(label)}</span>`;
  });
}

function sourceInlineHtml(seg, tagClass, singleLine) {
  return inlineRunHtml(seg, seg && seg.srcRuns, seg && seg.src, seg && seg.srcTags, tagClass, singleLine);
}

function targetInlineHtml(seg, tagClass, singleLine) {
  return inlineRunHtml(seg, seg && seg.tgtRuns, seg && seg.tgt, seg && seg.tgtTags, tagClass || "seg-tag", singleLine);
}

let segListDelegationBound = false;
let segLoadMoreInFlight = false;
let segLoadMoreCooldownUntil = 0;
const SEGMENT_PAGE_SIZE = 200;
const SEGMENT_WINDOW_SIZE = 300;
const SEGMENT_WINDOW_OVERLAP = 100;

async function applySegmentWindow(startNo, motionAnchorNo) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar || getVirtualRowsEnabled()
      || (getDocumentSwitching && getDocumentSwitching())) return false;
  const requestGuard = windowRequestGuard();
  const reply = await host.invokeEngineApi("windowRows", [Math.max(0, Number(startNo) || 0), SEGMENT_WINDOW_SIZE]);
  if (windowLoadCancelled(requestGuard)) return false;
  if (!reply || !reply.ok || !reply.value || !reply.value.ok || !Array.isArray(reply.value.rows)
      || !reply.value.rows.length) return false;
  const normalized = await host.sidecar.call("workspace.normalize", {
    rows: reply.value.rows,
    project: { name: "memoQ", file: "", languages: "", progress: null },
  });
  if (windowLoadCancelled(requestGuard)) return false;
  if (!normalized || !normalized.ok || !normalized.result) return false;
  const anchorNo = Number(motionAnchorNo) || Number(reply.value.rows[0].rowNo) || 1;
  setDocumentRowTotal(Math.max(Number(getDocumentRowTotal()) || 0, Number(reply.value.total) || 0));
  const localEditStates = localEditState.capture(getSegments(), saveDraft, textProjection);
  applySnapshot(normalized.result);
  localEditState.restore(getSegments(), localEditStates);
  const anchorIndex = getSegments().findIndex((seg) => Number(seg.no) === Number(anchorNo));
  state.current = anchorIndex >= 0 ? anchorIndex : 0;
  // E282: 窗口滑动后当前段身份可能变化，旧命中不属于新段：清空并按新当前段
  // 重载（命中缓存命中则即刻还原，否则先渲染诚实的读取骨架）。
  setHits([]);
  setHitsLoading(true);
  setHitsLoadingKey("");
  loadHitsForSegment(getSegments()[state.current], state.current).catch(() => {});
  renderSegmentList();
  renderEditor(getSegments()[state.current]);
  loadSegmentDetail(state.current);
  return true;
}

async function loadMoreSegments(direction = "down") {
  if (getVirtualRowsEnabled()) return false;
  if (segLoadMoreInFlight || getWorkspaceSource() !== "engine-listRows") return false;
  if ((getDocumentSwitching && getDocumentSwitching()) || getFilterIsActive()) return false;
  if (Date.now() < segLoadMoreCooldownUntil) return false;
  const list = document.querySelector("#segList");
  const host = window.serapiHost;
  if (!list || !host || !host.invokeEngineApi) return false;
  // 全文过滤使用显式的整份文档命中段号；过滤期间不滑动可见窗口。
  if (getFilterIsActive()) return false;
  if (!getSegments().length) return false;
  const active = getSegments()[state.current];
  // Never slide the data window while the current editor has unsaved edits.
  if (active && (active._userEdited || active._dirty)) return false;
  const firstNo = Number(getSegments()[0].no);
  const lastNo = Number(getSegments()[getSegments().length - 1].no);
  if (direction === "down" && getDocumentRowTotal() && lastNo >= getDocumentRowTotal()) return false;
  if (direction === "up" && firstNo <= 1) return false;
  const startNo = direction === "down"
    ? Math.max(0, lastNo - 1 - SEGMENT_WINDOW_OVERLAP)
    : Math.max(0, firstNo - 1 - (SEGMENT_WINDOW_SIZE - SEGMENT_WINDOW_OVERLAP));
  if (getSegments().length >= SEGMENT_WINDOW_SIZE && Number(getSegments()[0].no) === startNo + 1) return false;
  segLoadMoreInFlight = true;
  const requestGuard = windowRequestGuard();
  try {
    const motionAnchorNo = direction === "up" ? firstNo : lastNo;
    const reply = await host.invokeEngineApi("windowRows", [startNo, SEGMENT_WINDOW_SIZE]);
    if (windowLoadCancelled(requestGuard)) return false;
    if (!reply || !reply.ok || !reply.value || !reply.value.ok
        || !Array.isArray(reply.value.rows) || !reply.value.rows.length) return false;
    const normalized = await host.sidecar.call("workspace.normalize", {
      rows: reply.value.rows,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    });
    if (windowLoadCancelled(requestGuard)) return false;
    if (!normalized || !normalized.ok || !normalized.result) return false;
    setDocumentRowTotal(Math.max(Number(getDocumentRowTotal()) || 0, Number(reply.value.total) || 0));
    const localEditStates = localEditState.capture(getSegments(), saveDraft, textProjection);
    applySnapshot(normalized.result);
    localEditState.restore(getSegments(), localEditStates);
    const anchorIndex = getSegments().findIndex((seg) => Number(seg.no) === Number(motionAnchorNo));
    state.current = anchorIndex >= 0 ? anchorIndex : 0;
    // E282: 同 applySegmentWindow——滑动后旧命中不属于新当前段，清空并重载。
    setHits([]);
    setHitsLoading(true);
    setHitsLoadingKey("");
    loadHitsForSegment(getSegments()[state.current], state.current).catch(() => {});
    renderSegmentList();
    renderEditor(getSegments()[state.current]);
    loadSegmentDetail(state.current);
    requestAnimationFrame(() => {
      scrollSegmentListTo(motionAnchorNo, direction === "up" ? "end" : "start");
    });
    return true;
  } catch (_) {
    return false;
  } finally {
    segLoadMoreInFlight = false;
    segLoadMoreCooldownUntil = Date.now() + 420;
  }
}

function initSegmentScrollLoader() {
  const list = document.querySelector("#segList");
  if (!list || list.dataset.loadMoreBound) return;
  list.dataset.loadMoreBound = "1";
  list.addEventListener("pointerdown", (event) => {
    const row = event.target && event.target.closest ? event.target.closest(".seg") : null;
    if (!row) setSegListUserScrollAt(Date.now());
    if (!getVirtualRowsEnabled()) return;
    const no = row ? Number(row.dataset.no) : 0;
    if (no) {
      setVirtualPriorityUntil(Date.now() + 1200);
      loadVirtualBlock(no);
    }
  }, { passive: true });
  list.addEventListener("wheel", () => { setSegListUserScrollAt(Date.now()); }, { passive: true });
  list.addEventListener("scroll", () => {
    if (Date.now() > getSegProgrammaticScrollUntil()) setSegListUserScrollAt(Date.now());
    updateSegReturn();
    // 筛选结果是一个完整的静态命中列表：滚动只滚动，不触发虚拟块加载。
    if (getFilterIsActive()) return;
    if (getVirtualRowsEnabled()) { scheduleVirtualScroll(); return; }
    if (segLoadMoreInFlight) return;
    if (list.scrollTop <= 70) loadMoreSegments("up");
    else if (list.scrollTop + list.clientHeight >= list.scrollHeight - 90) loadMoreSegments("down");
  }, { passive: true });
  document.querySelector("#segReturn")?.addEventListener("click", () => {
    const seg = getSegments()[state.current];
    if (seg) revealSegmentInList(seg.no, "center");
  });
}

let segmentListRenderTimer = 0;
let renderedFilterSignature = null;
function scheduleSegmentListRender(delay) {
  clearTimeout(segmentListRenderTimer);
  segmentListRenderTimer = setTimeout(() => {
    segmentListRenderTimer = 0;
    if (getSegments().length) renderSegmentList();
  }, Math.max(0, Number(delay) || 0));
}

function updateFilterListActive() {
  const list = document.querySelector("#segList");
  if (!list) return;
  for (const node of list.querySelectorAll(".seg.active")) node.classList.remove("active");
  const current = getSegments()[state.current];
  const activeNo = current ? Number(current.no) : 0;
  if (!activeNo) return;
  const row = list.querySelector(`.seg[data-no="${activeNo}"]`);
  if (row) row.classList.add("active");
}

function segmentRowHtml(s, active) {
  if (s._virtual || s._loading) {
    const pendingDraft = s._localDraftPending && !s._confirmSettling
      ? '<span class="seg-draft" title="本机有未恢复草稿；点开后确认恢复或丢弃">待恢复</span>' : "";
    const known = getFilterIsActive() && s._filterStatusKnown && statusLabel(s.status) !== "—";
    const badge = known
      ? `<span class="badge ${statusClassOf(s.status)}">${esc(statusLabel(s.status))}</span>`
      : "加载中";
    const lock = s.locked
      ? '<span class="seg-lock" title="memoQ 已锁定此行" aria-label="已锁定">锁定</span>' : "";
    return `<div class="seg ${active ? "active" : ""} loading${s.locked ? " locked" : ""}" data-no="${s.no}"${s.locked ? ' data-locked="1"' : ""}>
      <div class="seg-no">${s.no}</div><div class="seg-indicator"></div>
      <div class="seg-txt"><div class="seg-src seg-skeleton"></div><div class="seg-tgt seg-skeleton short"></div>
        <div class="seg-meta"><span class="badge">${badge}</span>${pendingDraft}${lock}</div>
      </div></div>`;
  }
  const rate = s.rate === null ? "—" : s.rate + "%";
  const qa = s.qa ? `<span class="seg-qas">● ${s.qa}</span>` : "";
  const lock = s.locked
    ? `<span class="seg-lock" title="memoQ 已锁定此行" aria-label="已锁定">锁定</span>`
    : "";
  // E383：确认一旦被受理就进入只读核验；草稿仍保留（用于回退恢复），但
  // 徽标显示「待核验」而不是刺眼的「草稿」，核验通过后整个徽标消失。
  const draft = s._confirmSettling
    ? `<span class="seg-verify" title="确认已提交，正在只读核验；通过前本地草稿仍保留">待核验</span>`
    : (s._dirty || s._userEdited
      ? `<span class="seg-draft" title="本地草稿未写回；筛选使用 memoQ 已保存内容">草稿</span>`
      : (s._localDraftPending
        ? `<span class="seg-draft" title="本机有未恢复草稿；点开后确认恢复或丢弃">待恢复</span>`
        : ""));
  return `<div class="seg ${active ? "active" : ""}${s.locked ? " locked" : ""}" data-no="${s.no}" data-status="${normalizeStatus(s.status)}"${s.locked ? ' data-locked="1"' : ""}>
    <div class="seg-no">${s.no}</div><div class="seg-indicator"></div>
    <div class="seg-txt"><div class="seg-src">${sourceInlineHtml(s, "seg-tag", true)}</div><div class="seg-tgt">${targetInlineHtml(s, "seg-tag", true)}</div>
      <div class="seg-meta"><span class="badge ${statusClassOf(s.status)}">${statusLabel(s.status)}</span>${draft}${lock}${qa}<span class="seg-rate">${rate}</span></div>
    </div></div>`;
}

function segRowHeight(no) {
  return Number(segRowHeights.get(Number(no))) || SEG_ROW_ESTIMATE;
}

function segLayoutMetrics(rows) {
  const offsets = new Array(rows.length);
  let total = 0;
  for (let i = 0; i < rows.length; i += 1) {
    offsets[i] = total;
    total += segRowHeight(rows[i].no);
  }
  return { rows, offsets, total };
}

function segWindowRange(layout, scrollTop, clientHeight) {
  const top = Math.max(0, Number(scrollTop) || 0);
  const height = Math.max(120, Number(clientHeight) || 600);
  let lo = 0, hi = layout.rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (layout.offsets[mid] + segRowHeight(layout.rows[mid].no) <= top) lo = mid + 1;
    else hi = mid;
  }
  const start = Math.max(0, lo);
  let end = start;
  while (end < layout.rows.length
      && layout.offsets[end] < top + height + SEG_WINDOW_OVERSCAN) end += 1;
  return { start, end: Math.min(layout.rows.length, Math.max(start, end)) };
}

function scheduleSegmentWindowMeasure() {
  if (segMeasureFrame) return;
  segMeasureFrame = requestAnimationFrame(() => {
    segMeasureFrame = 0;
    measureSegmentWindow();
  });
}

function renderSegmentWindow(rows, followScroll, skipMeasure) {
  const listEl = document.querySelector("#segList");
  if (!listEl) return;
  const layout = segLayoutMetrics(rows);
  // A full filtered list can be scrolled far past the unfiltered virtual
  // height. Clamp before picking the window; otherwise range.start can become
  // rows.length and the first unfiltered paint gets an undefined spacer.
  const maxScrollTop = Math.max(0, layout.total - Math.max(120, listEl.clientHeight || 600));
  const scrollTop = Math.min(Math.max(0, Number(listEl.scrollTop) || 0), maxScrollTop);
  const anchorNo = !followScroll && getSegWindowState()
    ? (() => {
      const old = getSegWindowState();
      let idx = 0;
      while (idx + 1 < old.rows.length && old.offsets[idx + 1] <= scrollTop) idx += 1;
      return { no: old.rows[idx] && old.rows[idx].no, delta: scrollTop - (old.offsets[idx] || 0) };
    })() : null;
  const range = segWindowRange(layout, scrollTop, listEl.clientHeight);
  const pieces = [];
  if (range.start > 0) pieces.push(`<div class="seg-spacer" style="height:${layout.offsets[range.start]}px"></div>`);
  for (let i = range.start; i < range.end; i += 1) {
    const s = rows[i];
    const active = getSegments()[state.current] && Number(getSegments()[state.current].no) === Number(s.no);
    pieces.push(segmentRowHtml(s, active));
  }
  const endOffset = range.end < layout.rows.length
    ? layout.offsets[range.end] : layout.total;
  const bottom = Math.max(0, layout.total - endOffset);
  if (bottom > 0) pieces.push(`<div class="seg-spacer" style="height:${bottom}px"></div>`);
  listEl.innerHTML = rows.length ? pieces.join("") : '<div class="seg-empty" role="status">没有符合条件的段</div>';
  if (anchorNo && anchorNo.no) {
    let idx = rows.findIndex((row) => Number(row.no) === Number(anchorNo.no));
    if (idx >= 0) listEl.scrollTop = Math.max(0, layout.offsets[idx] + anchorNo.delta);
    else listEl.scrollTop = scrollTop;
  } else {
    listEl.scrollTop = scrollTop;
  }
  setSegWindowState({ ...layout, start: range.start, end: range.end });
  if (!skipMeasure) scheduleSegmentWindowMeasure();
}

function measureSegmentWindow() {
  const listEl = document.querySelector("#segList");
  const windowState = getSegWindowState();
  if (!listEl || !windowState) return;
  let changed = false;
  const updates = [];
  for (const node of listEl.querySelectorAll(".seg")) {
    const no = Number(node.dataset.no);
    if (!no) continue;
    const h = Math.round(node.getBoundingClientRect().height);
    if (h > 0 && Math.abs((segRowHeights.get(no) || SEG_ROW_ESTIMATE) - h) > 1) {
      updates.push([no, h]);
      changed = true;
    }
  }
  if (changed) {
    // Batch all writes after the read loop, then allow at most one corrective
    // render. That render deliberately skips scheduling another measurement,
    // so a stubborn fractional-height row cannot spin render→measure forever.
    for (const [no, h] of updates) segRowHeights.set(no, h);
    const rows = windowState.rows;
    const scrollTop = listEl.scrollTop;
    renderSegmentWindow(rows, false, true);
    listEl.scrollTop = scrollTop;
  }
}

function updateSegReturn() {
  const btn = document.querySelector("#segReturn");
  const list = document.querySelector("#segList");
  if (!btn || !list) return;
  const seg = getSegments()[state.current];
  if (!seg) { btn.hidden = true; return; }
  const row = list.querySelector(`.seg[data-no="${seg.no}"]`);
  if (!row) {
    // 当前段行未挂载（虚拟列表只渲染可视窗口）：用列表里实际挂载的
    // 首末行段号判断相对方向。getSegWindowState().rows 是全量布局数组，不能
    // 当可视窗口用，否则兜底分支恒偏向 ↓。
    const mounted = list.querySelectorAll(".seg");
    if (mounted.length) {
      const firstNo = Number(mounted[0].dataset.no) || 0;
      const lastNo = Number(mounted[mounted.length - 1].dataset.no) || 0;
      const no = Number(seg.no) || 0;
      if (no < firstNo) setSegReturnDirection(true);
      else if (no > lastNo) setSegReturnDirection(false);
      // no 落在 [firstNo, lastNo] 之间但行未挂载：保守不翻转方向。
    }
    btn.hidden = false;
    return;
  }
  const box = list.getBoundingClientRect();
  const rect = row.getBoundingClientRect();
  const visible = rect.bottom > box.top + 4 && rect.top < box.bottom - 4;
  btn.hidden = visible;
  if (!visible) setSegReturnDirection(rect.bottom <= box.top + 4);
}

// E282 前导小修：「回到当前段」按钮的箭头原来恒为 ↑。目标在当前视口上方时
// 点击向上滚、下方时向下滚，箭头应随相对方向切换，否则往哪边滚都显示 ↑
// 具有误导性。
function setSegReturnDirection(targetAbove) {
  const btn = document.querySelector("#segReturn");
  if (!btn) return;
  const label = targetAbove ? "↑ 回到当前段" : "↓ 回到当前段";
  if (btn.textContent !== label) btn.textContent = label;
}

function revealSegmentInList(no, block) {
  scrollSegmentListTo(no, block || "center");
  // Virtual rows can be replaced after the first paint; re-assert after the
  // window settles so a jump never leaves the selected row off-screen.
  for (const delay of [0, 90, 260]) {
    setTimeout(() => ensureSegmentVisible(no), delay);
  }
}

function ensureSegmentVisible(no) {
  const list = document.querySelector("#segList");
  if (!list || Number(getSegments()[state.current] && getSegments()[state.current].no) !== Number(no)) return;
  // Never fight an intentional wheel/scrollbar gesture after selecting a row.
  if (Date.now() - getSegListUserScrollAt() < 500) return;
  const row = list.querySelector(`.seg[data-no="${no}"]`);
  if (!row) return;
  const box = list.getBoundingClientRect();
  const rect = row.getBoundingClientRect();
  if (rect.top < box.top + 4) list.scrollTop -= (box.top + 4 - rect.top);
  else if (rect.bottom > box.bottom - 4) list.scrollTop += (rect.bottom - box.bottom + 4);
}

function scrollSegmentListTo(no, block) {
  const listEl = document.querySelector("#segList");
  if (!listEl) return;
  const rows = visibleSegments();
  if (getFilterIsActive() || !(getVirtualRowsEnabled() && rows.length > SEG_WINDOW_THRESHOLD)) {
    const row = listEl.querySelector(`.seg[data-no="${no}"]`);
    if (row) {
      setSegProgrammaticScrollUntil(Date.now() + 400);
      // Keep the scroll local to #segList. scrollIntoView can bubble to the
      // page/workspace and cause the visible shake when selecting a filtered
      // row near the viewport edge.
      const box = listEl.getBoundingClientRect();
      const rect = row.getBoundingClientRect();
      if (rect.top < box.top + 4) listEl.scrollTop -= (box.top + 4 - rect.top);
      else if (rect.bottom > box.bottom - 4) listEl.scrollTop += (rect.bottom - box.bottom + 4);
    }
    return;
  }
  const layout = segLayoutMetrics(rows);
  const index = rows.findIndex((row) => Number(row.no) === Number(no));
  if (index < 0) return;
  const viewport = Math.max(120, listEl.clientHeight || 600);
  const rowTop = layout.offsets[index];
  const rowBottom = rowTop + segRowHeight(no);
  const currentTop = listEl.scrollTop;
  const margin = 4;
  const mode = block || "nearest";
  let target = currentTop;
  if (mode === "center") {
    target = rowTop - Math.max(0, (viewport - segRowHeight(no)) / 2);
  } else if (mode === "start") {
    target = rowTop - margin;
  } else if (mode === "end") {
    target = rowBottom - viewport + margin;
  } else if (rowTop < currentTop + margin) {
    target = rowTop - margin;
  } else if (rowBottom > currentTop + viewport - margin) {
    target = rowBottom - viewport + margin;
  } else {
    // "nearest" must not move a row that is already fully visible. The old
    // virtual-list branch treated every non-center mode as "start", which is
    // why arrow/click selection snapped the new row to the top.
    return;
  }
  const nextTop = Math.max(0, Math.min(Math.max(0, layout.total - viewport), target));
  if (Math.abs(nextTop - currentTop) < 1) return;
  setSegProgrammaticScrollUntil(Date.now() + 400);
  setSegWindowState(null);
  listEl.scrollTop = nextTop;
  renderSegmentList();
}

// A new document starts at its first visible row, not at the previous
// document's scroll offset. Clear both the live scrollport and the cached
// virtual-window anchor so the first render cannot resume the old document's
// deep viewport (E333).
function resetSegmentListForDocumentChange() {
  const listEl = document.querySelector("#segList");
  setSegProgrammaticScrollUntil(Date.now() + 1000);
  if (listEl) listEl.scrollTop = 0;
  setSegWindowState(null);
  renderedFilterSignature = null;
  setSegListUserScrollAt(0);
  segRowHeights.clear();
}

function bindSegmentListDelegation() {
  if (segListDelegationBound) return;
  segListDelegationBound = true;
  $("#segList").addEventListener("click", (event) => {
    const row = event.target && event.target.closest ? event.target.closest(".seg") : null;
    if (row && row.dataset.no) selectSegment(Number(row.dataset.no));
  });
}

function renderSegmentList(options) {
  const __perfT0 = PERF_ON ? performance.now() : 0;
  const rows = visibleSegments();
  const filterActive = getFilterIsActive();
  const filterSignature = filterActive ? rows.map((s) => Number(s.no)).join(",") : null;
  // 选择当前段/状态原位补丁会重复调用 renderSegmentList；筛选完整列表未变化时
  // 只同步 active 行，不能为一次选段重新拼接近千行 DOM。
  if (filterActive && !(options && options.force) && renderedFilterSignature === filterSignature
      && document.querySelector("#segList")?.childElementCount) {
    updateFilterListActive();
    $("#segCount").textContent = getFilterIsActive()
      ? `${rows.length} / ${Number(getFilterMeta() && getFilterMeta().total) || Number(getDocumentRowTotal()) || rows.length}`
      : getVirtualRowsEnabled() ? getVirtualTotal() : rows.length;
    updateSegReturn();
    return;
  }
  // 筛选激活期间禁止虚拟窗口：筛选完成后所有命中行都在列表里，滚动不再加载。
  if (!filterActive && getVirtualRowsEnabled() && rows.length > SEG_WINDOW_THRESHOLD) {
    renderSegmentWindow(rows, !!(options && options.followScroll));
    $("#segCount").textContent = getFilterIsActive()
      ? `${rows.length} / ${Number(getFilterMeta() && getFilterMeta().total) || Number(getDocumentRowTotal()) || rows.length}`
      : getVirtualTotal();
    if (PERF_ON) perfAdd("renderSegmentList", performance.now() - __perfT0,
      { rows: getSegWindowState() ? getSegWindowState().end - getSegWindowState().start : 0 });
    bindSegmentListDelegation();
    updateSegReturn();
    return;
  }
  setSegWindowState(null);
  const listEl = document.querySelector("#segList");
  // Status refreshes and block loads re-render the whole list. Replacing
  // innerHTML resets scrollTop to 0, which made a jumped/selected deep row
  // appear to jump back to the first viewport. Preserve the top anchor across
  // re-renders; explicit select/jump code still scrolls to its target after.
  const previousTop = listEl ? listEl.scrollTop : 0;
  let anchorNo = 0;
  let anchorOffset = 0;
  if (listEl) {
    const boxTop = listEl.getBoundingClientRect().top;
    for (const node of listEl.querySelectorAll(".seg")) {
      const rect = node.getBoundingClientRect();
      if (rect.bottom > boxTop + 2) {
        anchorNo = Number(node.dataset.no) || 0;
        anchorOffset = rect.top - boxTop;
        break;
      }
    }
  }
  renderedFilterSignature = filterActive ? filterSignature : null;
  $("#segList").innerHTML = rows.map((s) =>
    segmentRowHtml(s, getSegments()[state.current] && Number(getSegments()[state.current].no) === Number(s.no))
  ).join("");
  if (!rows.length && getFilterIsActive() && !getFilterBusy()) {
    $("#segList").innerHTML = '<div class="seg-empty" role="status">没有符合条件的段</div>';
  }
  if (listEl) {
    if (anchorNo) {
      const anchor = listEl.querySelector(`.seg[data-no="${anchorNo}"]`);
      if (anchor) {
        const nextTop = anchor.getBoundingClientRect().top - listEl.getBoundingClientRect().top;
        listEl.scrollTop = Math.max(0, previousTop + nextTop - anchorOffset);
      } else {
        listEl.scrollTop = previousTop;
      }
    } else {
      listEl.scrollTop = previousTop;
    }
  }
  $("#segCount").textContent = getFilterIsActive()
    ? `${rows.length} / ${Number(getFilterMeta() && getFilterMeta().total) || Number(getDocumentRowTotal()) || rows.length}`
    : getVirtualRowsEnabled() ? getVirtualTotal() : rows.length;
  if (PERF_ON) perfAdd("renderSegmentList", performance.now() - __perfT0, { rows: rows.length });
  bindSegmentListDelegation();
  updateSegReturn();
}

    return {
      segTagsHtml,
      inlineRunHtml,
      sourceInlineHtml,
      targetInlineHtml,
      applySegmentWindow,
      loadMoreSegments,
      initSegmentScrollLoader,
      scheduleSegmentListRender,
      segmentRowHtml,
      segRowHeight,
      segLayoutMetrics,
      segWindowRange,
      renderSegmentWindow,
      measureSegmentWindow,
      updateSegReturn,
      setSegReturnDirection,
      revealSegmentInList,
      ensureSegmentVisible,
      scrollSegmentListTo,
      bindSegmentListDelegation,
      renderSegmentList,
      resetSegmentListForDocumentChange,
      getLoadMoreInFlight() { return segLoadMoreInFlight; }
    };
  }

  window.SerapiSegmentList = { create };
})();
