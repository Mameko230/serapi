// editor-render.js —— app.js 拆分第六批b：编辑器渲染（纯移动，零行为变化）
window.SerapiEditorRender = (() => {
  'use strict';
  function create(deps) {
    const {
    document,
    $,
    $$,
    state,
    PERF_ON,
    perfAdd,
    editorInput,
    esc,
    tagWritePlan,
    f3PairInfoFromRuns,
    runsFor,
    sourceTokensFromRuns,
    renderRuns,
    projectLines,
    weightedLength,
    getLimitSettings,
    getUiConfig,
    applyQaFocus,
    caretTextOffset,
    focusTargetLine,
    focusTargetLineAtX,
    isProjectNewlineToken,
    markTargetLine,
    placeCaretInTarget,
    renderSegmentInfoExtras,
    scheduleTermHighlights,
    targetElementOf,
    targetStateText,
    updateSplitHandle,
    statusLabel,
    getSegments,
    getQaFocus,
    getDocumentRowTotal,
    getDocumentGeneration,
    getCurrentDocumentUrl = typeof deps.getCurrentDocumentUrl === "function" ? deps.getCurrentDocumentUrl : null,
    } = deps;
const getQaIssues = typeof deps.getQaIssues === "function" ? deps.getQaIssues : () => [];
const applyQaTagWarnings = typeof deps.applyQaTagWarnings === "function" ? deps.applyQaTagWarnings : null;
function limitNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function formatLimit(value) {
  const n = Number(value) || 0;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function limitSettings() {
  return getLimitSettings() || {};
}

// 轻量实时限制：只算行数/逐行加权长度/整段长度，不跑全量 QA。
function computeLimitSnapshot(seg) {
  const limits = limitSettings();
  const projectedTarget = seg ? projectLines(seg, "tgt") : [];
  const projectedSource = seg ? projectLines(seg, "src") : [];
  const lengths = projectedTarget.map((line) => line.length);
  const sourceLengths = projectedSource.map((line) => line.length);
  const rowLength = lengths.reduce((sum, n) => sum + n, 0);
  const lineLimit = limitNumber(limits.lineLimit);
  const rowLimit = limitNumber(limits.rowLimit);
  const maxLines = limitNumber(limits.maxLines);
  const overLines = new Set();
  if (lineLimit) lengths.forEach((len, i) => { if (len > lineLimit) overLines.add(i); });
  if (limits.compareSourceLines) {
    lengths.forEach((len, i) => {
      if (sourceLengths[i] !== undefined && len > sourceLengths[i]) overLines.add(i);
    });
  }
  if (limits.compareSourceMaxLine && sourceLengths.length) {
    const sourceMax = Math.max(...sourceLengths);
    lengths.forEach((len, i) => { if (len > sourceMax) overLines.add(i); });
  }
  if (maxLines && lengths.length > maxLines) {
    for (let i = maxLines; i < lengths.length; i++) overLines.add(i);
  }
  const rowOver = !!(rowLimit && rowLength > rowLimit);
  const maxOver = !!(maxLines && lengths.length > maxLines);
  return {
    lineCount: lengths.length,
    lengths,
    sourceLengths,
    rowLength,
    maxLine: lengths.length ? Math.max(...lengths) : 0,
    sourceMaxLine: sourceLengths.length ? Math.max(...sourceLengths) : 0,
    overLines,
    rowOver,
    maxOver,
    lineLimit,
    rowLimit,
    maxLines,
    compareSourceLines: !!limits.compareSourceLines,
    compareSourceMaxLine: !!limits.compareSourceMaxLine,
  };
}

function limitChipText(snapshot) {
  if (!snapshot) return "限制 —";
  const bits = [];
  if (snapshot.lineLimit) bits.push(String(snapshot.lineLimit));
  if (snapshot.rowLimit) bits.push(String(snapshot.rowLimit));
  if (snapshot.maxLines) bits.push(`${snapshot.maxLines} 行`);
  return bits.length ? `限制 ${bits.join(" / ")}` : "限制 —";
}

function applyLimitSnapshot(seg, snapshot) {
  if (!seg || !snapshot) return;
  const pane = document.querySelector("#codePane");
  if (!pane) return;
  const rows = Array.from(pane.querySelectorAll(".code-row"));
  const showAllCounts = ((getUiConfig() || {}).line_count_mode || "all") !== "over";
  rows.forEach((row, i) => {
    const len = snapshot.lengths[i];
    const over = snapshot.overLines.has(i);
    const sourceOnly = row.classList.contains("source-only");
    const rowOver = snapshot.rowOver && i === rows.length - 1 && !over;
    row.classList.toggle("over-limit", !sourceOnly && (over || rowOver));
    const badge = row.querySelector(".line-limit");
    if (!badge) return;
    if (sourceOnly) {
      badge.textContent = "";
      badge.classList.remove("over", "row-over");
      badge.removeAttribute("title");
      return;
    }
    // 全部行是默认；简化模式只保留真正超限/整段超限的行。普通行只显示
    // 本行字数，超限行才带 /上限 与 +超出量，避免每行都像警告。
    if (!showAllCounts && !over && !rowOver) {
      badge.textContent = "";
      badge.classList.remove("over", "row-over");
      badge.removeAttribute("title");
      return;
    }
    const extra = snapshot.lineLimit && len > snapshot.lineLimit
      ? ` +${formatLimit(len - snapshot.lineLimit)}` : "";
    badge.textContent = over && snapshot.lineLimit
      ? `${formatLimit(len)}/${snapshot.lineLimit}${extra}` : formatLimit(len);
    badge.classList.toggle("over", !!over);
    badge.classList.toggle("row-over", !!rowOver && !over);
    badge.title = [
      `本行 ${formatLimit(len)} 字`,
      snapshot.lineLimit ? `每行上限 ${formatLimit(snapshot.lineLimit)}` : "",
      over ? "已超限" : (rowOver ? "整段超限" : ""),
      "全角1/半角0.5，Tag不计",
    ].filter(Boolean).join("；");
  });
  const overCount = snapshot.overLines.size + (snapshot.rowOver ? 1 : 0);
  const stat = document.querySelector("#editorStat");
  if (stat) {
    const srcTotal = snapshot.sourceLengths.reduce((sum, n) => sum + n, 0);
    stat.textContent = `${snapshot.lineCount} 行 · ${formatLimit(srcTotal)} / ${formatLimit(snapshot.rowLength)} 字`
      + (overCount ? ` · ${overCount} 行超限` : "");
  }
  const chip = document.querySelector("#limitChip");
  if (chip) {
    chip.textContent = limitChipText(snapshot);
    chip.classList.toggle("over", !!overCount);
  }
  updateEditorLimitHint(seg, snapshot.overLines, snapshot);
}

function updateEditorLimitHint(seg, overLines, snapshot) {
  const el = document.querySelector("#editorLimitHint");
  if (!el) return;
  const limits = limitSettings();
  const parts = [];
  if (limits.lineLimit) parts.push(`每行≤${limits.lineLimit}`);
  if (limits.rowLimit) parts.push(`整段≤${limits.rowLimit}`);
  if (limits.maxLines) parts.push(`≤${limits.maxLines}行`);
  const targetLines = snapshot ? snapshot.lineCount : (seg && seg.tgtLines ? seg.tgtLines.length : 0);
  const targetChars = snapshot ? snapshot.rowLength : weightedLength(seg && seg.tgt);
  const over = overLines && overLines.size ? overLines.size : 0;
  el.textContent = over
    ? `本段 ${targetLines} 行/${formatLimit(targetChars)} 字 · ${over} 行超限`
    : (parts.length ? `本段 ${targetLines} 行/${formatLimit(targetChars)} 字 · 限制 ${parts.join(" / ")}` : `本段 ${targetLines} 行/${formatLimit(targetChars)} 字 · 未设限制`);
  el.classList.toggle("over", !!over);
}

function codeRows(seg, qaLine = -1) {
  const srcLineRuns = tagWritePlan.locateSourceRuns(runsFor(seg, "src"), sourceTokensFromRuns(seg));
  const tgtLineRuns = runsFor(seg, "tgt");
  const srcPairInfo = f3PairInfoFromRuns(srcLineRuns, `src-${seg.key || seg.no}`);
  const tgtPairInfo = f3PairInfoFromRuns(tgtLineRuns, `tgt-${seg.key || seg.no}`);
  // Render rows from the normalized run projection. `srcLines`/`tgtLines` can
  // still contain a stale extra line after token/newline normalization; using
  // their raw max created phantom rows that ArrowUp/Down could enter.
  const srcLineCount = Math.max(1, srcLineRuns.length);
  const tgtLineCount = Math.max(1, tgtLineRuns.length);
  const rows = [];
  const targets = [];
  const targetNumbers = [];
  // Source rows are owned only by the source. Target newline tags may create
  // more target rows, but they must not manufacture blank source rows.
  for (let i = 0; i < srcLineCount; i++) {
    const classes = ["code-row"];
    if (i === state.currentLine) classes.push("current");
    if (i === qaLine) classes.push("qa-row");
    const srcRuns = srcLineRuns[i] || [];
    rows.push(`<div class="${classes.join(" ")}" data-line="${i}">
      <div class="line-no">${String(i + 1).padStart(2, "0")}</div>
      <div class="line-text source-text">${renderRuns(srcRuns, srcPairInfo, "source")}</div>
      <div class="row-divider"></div>
      <div class="line-no target-line-no">${String(i + 1).padStart(2, "0")}</div>
      <div class="line-text target-gap" data-target-gap aria-hidden="true"></div>
      <span class="line-limit" data-line="${i}" aria-hidden="true"></span>
    </div>`);
  }
  for (let i = 0; i < tgtLineCount; i++) {
    const tgtRuns = tgtLineRuns[i] || [];
    targets.push(`<div class="line-text target-text target-line b-target-line${i === state.currentLine ? " current" : ""}${i === qaLine ? " qa-row" : ""}" data-line="${i}" spellcheck="false">${renderRuns(tgtRuns, tgtPairInfo, "target")}</div>`);
    targetNumbers.push(`<div class="b-target-line-number" data-line="${i}">${String(i + 1).padStart(2, "0")}</div>`);
  }
  // Route B: one target contenteditable for the whole segment. Source rows and
  // target line numbers stay in the read-only grid; the editor overlay supplies
  // the target text column and lets a native selection cross line blocks.
  const locked = !!seg.locked;
  const targetEditor = `<div class="target-editor b-target-editor${locked ? " locked" : ""}" id="targetEditor" contenteditable="${locked ? "false" : "true"}" spellcheck="false" aria-label="译文编辑区"${locked ? ' aria-readonly="true" data-locked="1"' : ""}>${targets.join("")}</div>`;
  const targetNumberStack = `<div class="b-target-line-numbers" aria-hidden="true">${targetNumbers.join("")}</div>`;
  return `<div class="b-source-stack">${rows.join("")}</div>${targetNumberStack}${targetEditor}`;
}

function targetEditorLines() {
  return window.SerapiEditorDom.lines();
}

function normalizeTargetEditorLines() {
  window.SerapiEditorDom.normalizeLines();
}

function normalizeTargetEditorDom() {
  window.SerapiEditorDom.normalize();
}

function normalizeTargetEditorRoot() {
  window.SerapiEditorDom.normalizeRoot();
}

function syncTargetEditorGeometry() {
  const pane = document.querySelector("#codePane");
  const editor = document.querySelector("#codePane .b-target-editor");
  if (!pane || !editor) return null;
  normalizeTargetEditorRoot();
  const gaps = Array.from(pane.querySelectorAll(".target-gap[data-target-gap]"));
  const rows = Array.from(pane.querySelectorAll(".code-row"));
  const lines = targetEditorLines();
  if (!gaps.length || !lines.length) {
    const numberStack = pane.querySelector(".b-target-line-numbers");
    if (numberStack) numberStack.replaceChildren();
    return null;
  }
  const paneRect = pane.getBoundingClientRect();
  const first = gaps[0].getBoundingClientRect();
  const numberCol = pane.querySelector(".target-line-no");
  const numberStack = pane.querySelector(".b-target-line-numbers");
  editor.style.left = `${Math.round(first.left - paneRect.left + pane.scrollLeft)}px`;
  editor.style.top = `${Math.round(first.top - paneRect.top + pane.scrollTop)}px`;
  editor.style.width = `${Math.round(first.width)}px`;
  if (numberCol && numberStack) {
    const numberRect = numberCol.getBoundingClientRect();
    numberStack.style.left = `${Math.round(numberRect.left - paneRect.left + pane.scrollLeft)}px`;
    numberStack.style.top = `${Math.round(first.top - paneRect.top + pane.scrollTop)}px`;
    numberStack.style.width = `${Math.round(numberRect.width)}px`;
  }
  return { pane, editor, gaps, rows, lines, numberStack, first };
}

function syncTargetEditorLayout() {
  const layout = syncTargetEditorGeometry();
  if (!layout) return;
  const { pane, editor, lines, rows, numberStack, first } = layout;
  if (numberStack) {
    // Rebuild from the live line blocks. Native edits can add/remove target
    // rows without a full renderEditor, and stale numbers are worse than none.
    numberStack.innerHTML = lines.map((line, index) => (
      `<div class="b-target-line-number" data-line="${line.dataset.line ?? index}">${String(index + 1).padStart(2, "0")}</div>`
    )).join("");
  }
  // Measure natural heights before assigning shared heights; otherwise a
  // previously forced height feeds back into the next measurement.
  rows.forEach((row) => { row.style.height = "auto"; });
  lines.forEach((line) => { line.style.height = "auto"; });
  // Batch all reads before any height writes. The old per-row read→write loop
  // forced a synchronous layout for every target line; a long segment could
  // therefore block the renderer for hundreds of milliseconds on its own.
  const lineHeights = lines.map((line) => line.getBoundingClientRect().height);
  const rowHeights = rows.map((row) => row.getBoundingClientRect().height);
  const heights = lines.map((line, index) => index < rows.length
    ? Math.max(36, Math.round(Math.max(rowHeights[index], lineHeights[index])))
    : lineHeights[index]);
  rows.forEach((row, index) => { if (lines[index]) row.style.height = heights[index] + "px"; });
  lines.forEach((line, index) => { if (index < rows.length) line.style.height = heights[index] + "px"; });
  const editorHeight = heights.reduce((sum, height) => sum + height, 0);
  editor.style.height = `${editorHeight}px`;
  if (numberStack) {
    const numbers = Array.from(numberStack.children);
    numbers.forEach((number, index) => {
      if (lines[index]) number.style.height = `${Math.round(heights[index])}px`;
    });
  }
  // Absolute target rows do not contribute scroll height; the source stack must
  // reserve the taller of source/target so added newline-tag rows stay visible.
  const stack = pane.querySelector(".b-source-stack");
  if (stack) stack.style.minHeight = `${editorHeight}px`;
}
function renderVirtualEditor(seg) {
  $("#editorRow").textContent = "第 " + seg.no + " 段";
  $("#editorKey").textContent = "加载中";
  $("#codePane").innerHTML = '<div class="editor-loading">第 ' + esc(String(seg.no)) + ' 段加载中…</div>';
  const statusCurrent = document.querySelector("#statusCurrent");
  if (statusCurrent) statusCurrent.textContent = `${seg.no} / ${Number(getDocumentRowTotal()) || virtualTotal || seg.no}`;
  $("#railId").textContent = "#" + seg.no;
  $("#targetState").textContent = "加载中";
  $("#statusNote").textContent = `第 ${seg.no} 段 · 加载中…`;
  const extras = document.querySelector("#infoExtras");
  if (extras) extras.innerHTML = '<div class="info-loading">段信息加载中…</div>';
  const preview = document.querySelector("#infoPreviewLines");
  if (preview) { preview.hidden = true; preview.innerHTML = ""; }
}

function repairTargetTagIdentities(seg) {
  if (!seg || !Array.isArray(seg.tgtRuns)) return;
  const targetRuns = [];
  for (const line of runsFor(seg, "tgt")) {
    for (const run of line || []) {
      if (run && run.t === "tag" && run.token) targetRuns.push(run);
    }
  }
  if (!targetRuns.length) return;
  const bound = window.SerapiTagCore.bindSourceTags(
    targetRuns.map((run) => run.token), sourceTokensFromRuns(seg), isProjectNewlineToken);
  let cursor = 0;
  for (const run of targetRuns) {
    const token = bound[cursor++];
    if (!token || token.t !== "tag") continue;
    const previousRef = run.token.nativeRef;
    const nextRef = token.nativeRef;
    if (previousRef && nextRef
        && previousRef.sourceIndex === nextRef.sourceIndex
        && window.SerapiTagCore.nativeKey(previousRef.symbol) === window.SerapiTagCore.nativeKey(nextRef.symbol)
        && run.token.canonicalKey === token.canonicalKey) continue;
    run.token = token;
    run.label = token.display;
    run.name = token.name;
  }
}

// E291/E292：renderEditor 重建 DOM 移除聚焦行会同步触发 focusout；此刻 E290 的
// reconcile 会用半拆除的旧 DOM 覆盖刚合并/删除完成的模型（CDP 插桩实测）。置位跳过。
let editorRendering = false;
// E299（E297 守卫回归）：DOM→model 收编只能发生在“当前 DOM 确属本段”且
// “model 自上次渲染后未变”时。否则：
//   ① 段间切换/自动前进时，旧段 DOM 会被收编进新段，造成上一段译文串到下一段；
//   ② Enter 切行、合并行、撤销、清空、采用相似句等程序化编辑先改 model，
//      旧 DOM 反向覆盖 model，导致新行建不出来/编辑被回滚。
// model 在渲染后有意变化时，model 是权威；只有 DOM 单方面领先于 model
// （IME preedit、遗漏的 input 等）才需要收编。
const renderedModelText = new WeakMap();

function renderEditor(seg, options) {
  if (!seg) return;
  if (seg._virtual || seg._loading) { renderVirtualEditor(seg); return; }
  const pane = $("#codePane");
  const previousEditorKey = document.querySelector("#editorKey")?.textContent || "";
  // E385 follow-up (editor audit): #editorKey alone is not DOM ownership —
  // dense memoQ rowIds can repeat across documents. Every "same DOM" decision
  // below (reconcile custody, scrollTop restore, caret restore) must also match
  // the document generation recorded on the pane by the last render; otherwise
  // switching to another document whose current row shares the old rowId
  // carries the previous document's scrollTop/caret into the fresh editor.
  // Legacy harnesses without a generation provider keep the key-only behavior.
  const hasDocumentGeneration = typeof getDocumentGeneration === "function";
  const currentGeneration = hasDocumentGeneration ? String(Number(getDocumentGeneration()) || 0) : "";
  const currentDocUrl = typeof getCurrentDocumentUrl === "function" ? String(getCurrentDocumentUrl() || "") : "";
  const mountedGeneration = pane && pane.dataset ? String(pane.dataset.editorDocumentGeneration || "") : "";
  const mountedDocUrl = pane && pane.dataset ? String(pane.dataset.editorDocumentUrl || "") : "";
  // A same-document forced reload (e.g. re-selecting the current task document)
  // bumps the generation but keeps the URL. It is still the same document DOM,
  // so its scrollTop/caret restore must not be killed by the generation change;
  // a real document switch changes the URL even when a dense rowId repeats.
  const sameDocumentDom = !hasDocumentGeneration
    || (mountedGeneration !== "" && mountedGeneration === currentGeneration)
    || (!!currentDocUrl && currentDocUrl === mountedDocUrl);
  const sameSegmentDom = sameDocumentDom && !!previousEditorKey && previousEditorKey === String(seg.key);
  // E297（P0-03 不丢译文）：渲染会销毁整幅编辑 DOM，执行前先保证 model 是
  // DOM 的完整投影。DOM 有字而 model 没有（IME preedit 未上屏、input 事件
  // 被跳过等）时，任何一次重渲染都会把 DOM-only 文本顶掉——"同段往下编辑后
  // 回头发现上面被吞字"的结构性根因。仅当编辑器持有焦点/选区监护（用户正在
  // 此段编辑）、DOM 确属当前段，且 model 自上次渲染后未变时收编；程序化编辑、
  // 远端/detail 更新等先改 model 的路径不再被旧 DOM 回滚。合成期间 DOM 含未提交
  // preedit，重建 DOM 会销毁组合，推迟到 compositionend 重放（app.js）。
  if (getSegments()[state.current] === seg && !seg._loading && sameSegmentDom) {
    const ae = document.activeElement;
    const sel = document.getSelection ? document.getSelection() : null;
    const anchorEl = (sel && sel.rangeCount)
      ? (sel.anchorNode && sel.anchorNode.nodeType === 1
        ? sel.anchorNode
        : (sel.anchorNode && sel.anchorNode.parentElement) || null)
      : null;
    const custody = (ae && ae.closest && ae.closest("#codePane") ? true : false)
      || (anchorEl && anchorEl.closest && anchorEl.closest("#codePane") ? true : false);
    if (custody) {
      if (editorInput.isComposing && editorInput.isComposing()) {
        seg._deferredRender = true;
        return;
      }
      const rendered = renderedModelText.get(seg);
      // A programmatic model restore (target one-step undo) reintroduces the
      // previously rendered text while the DOM still shows the later edit.
      // That DOM is stale by contract, not uncommitted user input, so the
      // owner asks this render to skip DOM->model custody.
      if (!(options && options.skipReconcile)
          && rendered !== undefined && String(seg.tgt || "") === rendered) {
        editorInput.reconcile(seg);
      }
    }
  }
  repairTargetTagIdentities(seg);
  const __perfT0 = PERF_ON ? performance.now() : 0, renderSeq = state.editorRenderSeq = (Number(state.editorRenderSeq) || 0) + 1;
  // it after the DOM replacement, otherwise the next ArrowDown has no target.
  const selectionBefore = window.getSelection && window.getSelection();
  let activeBefore = targetElementOf(document.activeElement);
  // E386: when the contenteditable root itself owns focus (the normal state
  // after focusTargetLine), targetElementOf(activeElement) is null even though
  // the caret sits inside a target line. Use the collapsing selection anchor
  // as the caret source so a legitimate repaint restores the exact position
  // instead of dropping it on the floor.
  if (!activeBefore && selectionBefore && selectionBefore.isCollapsed && selectionBefore.anchorNode) {
    const focusEl = document.activeElement;
    const focusInsidePane = !!(focusEl && focusEl.closest && focusEl.closest("#codePane"));
    if (focusInsidePane) activeBefore = targetElementOf(selectionBefore.anchorNode);
  }
  const preserveCaret = !!(activeBefore && activeBefore.closest("#codePane")
    && getSegments()[state.current] === seg && sameSegmentDom
    && selectionBefore && selectionBefore.isCollapsed);
  const preserveLine = preserveCaret
    ? Math.max(0, Number(activeBefore.dataset.line) || 0) : 0;
  const preserveOffset = preserveCaret ? caretTextOffset(activeBefore) : 0;
  $("#editorRow").textContent = "第 " + seg.no + " 段";
  $("#editorKey").textContent = seg.key;
  const limitSnapshot = computeLimitSnapshot(seg);
  const qaLine = getQaFocus() && Number(getQaFocus().no) === Number(seg.no) ? Number(getQaFocus().line) : -1;
  // E281: 替换滚动容器内容会把 scrollTop 归零；同段重渲染（合并/切段、轮询
  // 刷新）必须保持视口，否则退格合并会让窗格不断上爬直到光标行钉在顶部。
  // E385 regression guard: the DOM may flow back into a model only when it was
  // rendered by the current document generation. Dense memoQ rowIds can repeat
  // across documents, so #editorKey alone is not ownership.
  if (pane.dataset) {
    pane.dataset.editorDocumentGeneration = typeof getDocumentGeneration === "function"
      ? String(Number(getDocumentGeneration()) || 0) : "";
    pane.dataset.editorDocumentUrl = typeof getCurrentDocumentUrl === "function"
      ? String(getCurrentDocumentUrl() || "") : "";
  }
  const keepScrollTop = sameSegmentDom;
  const scrollBefore = pane.scrollTop;
  editorRendering = true;
  try {
    pane.innerHTML = codeRows(seg, qaLine);
  } finally {
    editorRendering = false;
  }
  if (applyQaTagWarnings) applyQaTagWarnings(getQaIssues());
  renderedModelText.set(seg, String(seg.tgt || ""));
  if (keepScrollTop) pane.scrollTop = scrollBefore;
  syncTargetEditorLayout();
  requestAnimationFrame(syncTargetEditorLayout);
  applyLimitSnapshot(seg, limitSnapshot);
  applyQaFocus();
  const onTargetInput = (event, fallbackLine) => editorInput.handle(event, fallbackLine, seg);
  $$("#codePane .target-text").forEach((el) => el.addEventListener("input", (event) => onTargetInput(event, el)));
  const targetInputHost = document.querySelector("#codePane .b-target-editor");
  if (targetInputHost) {
    targetInputHost.addEventListener("input", (event) => {
      if (!targetElementOf(event.target)) onTargetInput(event);
    });
  }
  $$("#codePane .code-row").forEach((row) => {
    row.addEventListener("click", () => markTargetLine(row));
  });
  $$("#codePane .b-target-line").forEach((line) => {
    line.addEventListener("click", () => markTargetLine(line));
  });
  $("#targetState").textContent = targetStateText(seg);
  $("#statusNote").textContent = seg.locked
    ? `第 ${seg.no} 段 · memoQ 已锁定（只读）` : `第 ${seg.no} 段 · ${statusLabel(seg.status)}`;
  renderSegmentInfoExtras();
  const totalRows = Number(getDocumentRowTotal()) || (getSegments().length ? getSegments()[getSegments().length - 1].no : seg.no);
  const statusCurrentEl = document.querySelector("#statusCurrent");
  if (statusCurrentEl) statusCurrentEl.textContent = `${seg.no} / ${totalRows}`;
  document.querySelector("#railId").textContent = "#" + seg.no;
  requestAnimationFrame(updateSplitHandle);
  if (PERF_ON) perfAdd("renderEditor", performance.now() - __perfT0,
    { lines: (seg.tgtLines || []).length, tags: Array.isArray(seg.tgtTags) ? seg.tgtTags.length : 0 });
  if (preserveCaret) {
    requestAnimationFrame(() => {
      if (renderSeq !== state.editorRenderSeq || getSegments()[state.current] !== seg) return;
      const target = document.querySelector(`#codePane .b-target-line[data-line="${preserveLine}"]`);
      if (target) placeCaretInTarget(target, preserveOffset);
    });
  }
  if (seg._focusOnRender && getSegments()[state.current] === seg) {
    const atLastLine = !!seg._focusAtLastLine;
    requestAnimationFrame(() => {
      if (renderSeq !== state.editorRenderSeq) return;
      const activeInside = !!(document.activeElement && document.activeElement.closest && document.activeElement.closest("#codePane"));
      if (activeInside && !seg._detailLoading) { seg._focusOnRender = false; seg._focusAtLastLine = false; seg._focusX = null; return; }
      const live = getSegments()[state.current];
      if (!live || String(live.key) !== String(seg.key)) return;
      const targetRows = targetEditorLines();
      const firstLine = targetRows.length ? Number(targetRows[0].dataset.line) || 0 : 0;
      const lastLine = targetRows.length
        ? Number(targetRows[targetRows.length - 1].dataset.line) || 0 : 0;
      const line = atLastLine ? lastLine : firstLine;
      const focusX = Number(seg._focusX);
      const focused = Number.isFinite(focusX)
        ? focusTargetLineAtX(line, focusX, atLastLine)
        : focusTargetLine(line, !atLastLine);
      // Keep the pending focus across the detail-loading repaint: a second
      // renderEditor replaces the editable DOM and would otherwise drop a
      // caret that was just placed on the provisional row. Once detail is
      // settled, consume the pending focus.
      if (focused && !seg._detailLoading) {
        seg._focusOnRender = false;
        seg._focusAtLastLine = false;
        seg._focusX = null;
      }
    });
  }
  // Hits can arrive before or after renderEditor. Re-apply after each render so
  // source ranges are not left pointing at replaced DOM nodes.
  scheduleTermHighlights({ force: true });
}
    return {
      codeRows,
      computeLimitSnapshot,
      applyLimitSnapshot,
      limitNumber,
      limitChipText,
      updateEditorLimitHint,
      targetEditorLines,
      normalizeTargetEditorLines,
      normalizeTargetEditorDom,
      normalizeTargetEditorRoot,
      syncTargetEditorGeometry,
      syncTargetEditorLayout,
      renderVirtualEditor,
      repairTargetTagIdentities,
      renderEditor,
      isEditorRendering: () => editorRendering
    };
  }
  return { create };
})();
