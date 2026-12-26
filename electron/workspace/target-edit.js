/* Target local editing: line merge, delete-with-structure and one-step undo. */
(function () {
  if (window.SerapiTargetEdit) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const isComposing = typeof deps.isComposing === "function" ? deps.isComposing : () => false;
    let targetUndoState = null;
function mergeTargetLineIntoPrevious(target) {
  if (isComposing()) return false;
  const seg = deps.getSegments()[deps.getState().current];
  const row = target && (target.closest("#codePane .code-row") || target.closest(".b-target-line"));
  const rowIndex = row ? Number(row.dataset.line) : -1;
  // P0-07: locked rows are read-only. Backspace-at-line-start reaches this
  // path from the selection (not from the contenteditable attribute), so the
  // owner must reject locked rows itself instead of rebuilding their model.
  if (!seg || seg.locked || rowIndex <= 0) return false;
  // E306: merging rebuilds lines from model; flush DOM-only input first.
  if (typeof deps.commitPendingTarget === "function") deps.commitPendingTarget(seg);
  let lineRuns = deps.runsFor(seg, "tgt");
  if (!Array.isArray(lineRuns) || !lineRuns.length) lineRuns = [[]];
  lineRuns = lineRuns.slice();
  let textLines = Array.isArray(seg.tgtLines) ? seg.tgtLines.slice() : [];
  while (lineRuns.length <= rowIndex) lineRuns.push([]);
  while (textLines.length <= rowIndex) textLines.push("");
  const prevText = String(textLines[rowIndex - 1] || "");
  const mergedRuns = (lineRuns[rowIndex - 1] || []).concat(lineRuns[rowIndex] || []);
  const mergedText = prevText + String(textLines[rowIndex] || "");
  lineRuns.splice(rowIndex - 1, 2, mergedRuns);
  textLines.splice(rowIndex - 1, 2, mergedText);
  seg.tgtRuns = lineRuns;
  seg.tgtLines = textLines;
  seg.tgt = textLines.join(" ");
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  deps.getState().currentLine = rowIndex - 1;
  deps.renderEditor(seg);
  deps.renderSegmentList();
  deps.saveDraftSoon(seg);
  deps.$("#statusNote").textContent = `第 ${seg.no} 段 · 已删除第 ${rowIndex + 1} 行换行`;
  // E291：光标落合并行行首（atStart）——行首退格删换行 Tag 后，落在行尾的下
  // 一次退格删的是字符，用户要连续删换行就得每次手动移回行首。
  requestAnimationFrame(() => deps.focusTargetLine(rowIndex - 1, true));
  return true;
}

function captureTargetUndo() {
  const seg = deps.getSegments()[deps.getState().current];
  if (!seg) return;
  targetUndoState = {
    key: String(seg.key || seg.no),
    lines: Array.isArray(seg.tgtLines) ? seg.tgtLines.slice() : [],
    runs: JSON.parse(JSON.stringify(Array.isArray(seg.tgtRuns) ? seg.tgtRuns : [])),
    tgt: String(seg.tgt || ""),
    at: Date.now(),
  };
}

function restoreTargetUndo() {
  if (isComposing()) return false;
  const saved = targetUndoState;
  const seg = deps.getSegments()[deps.getState().current];
  if (!saved || !seg || seg.locked || String(seg.key || seg.no) !== saved.key) return false;
  targetUndoState = null;
  seg.tgtLines = saved.lines.slice();
  seg.tgtRuns = JSON.parse(JSON.stringify(saved.runs));
  seg.tgt = saved.tgt;
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  // The DOM still shows the post-delete/post-paste content. The restored model
  // is authoritative here; skip the render-time DOM custody reconcile or it
  // would immediately adopt the stale DOM and undo this undo.
  deps.renderEditor(seg, { skipReconcile: true });
  deps.saveDraftSoon(seg);
  deps.$("#statusNote").textContent = `第 ${seg.no} 段 · 已撤销上一步删除`;
  return true;
}

// E292：跨行删除 = 删除即合并。行边界即换行 Tag——保行壳（只清内容留行）
// 会让边界 pill 从行结构里再生（用户实测：删完选区内容和 tag，行壳还在、
// 换行 pill 重新出现）。首行留选区起点之前的内容，末行留选区终点之后的
// 内容，中间行整体移除；末行残余并入首行。全选删除不再特判：全选 = 删全部
// 内容 + 所有边界合并，自然坍缩成一行空行（与 E279 结果一致，少一条路径）。
function deleteTargetRangePreservingLines(range) {
  if (isComposing()) return false;
  const current = deps.getSegments()[deps.getState().current];
  // P0-07: selection deletion is reachable on locked rows too (the DOM has
  // contenteditable=false, but Backspace/Delete on a selection is intercepted
  // by our keydown/beforeinput handlers before the browser sees it). Without
  // this guard the DOM was mutated while handle() ignored the locked row, so
  // DOM and model diverged and the locked text vanished until the next render.
  if (!current || current.locked) return false;
  // E306: include any DOM-only text in the undo snapshot before deleting.
  if (typeof deps.commitPendingTarget === "function") deps.commitPendingTarget(current);
  captureTargetUndo();
  const target = deps.targetElementOf(range.startContainer);
  // E279: the browser-default Ctrl+A range has the contenteditable ROOT as
  // both endpoints, not line nodes. Resolve to first/last line only when the
  // endpoint is the editor itself at full coverage; partial root ranges keep
  // the old bail-out.
  const root = range.startContainer && range.startContainer.nodeType === 1
    && range.startContainer.closest ? range.startContainer.closest(".b-target-editor") : null;
  const editor = root || (target && target.closest(".b-target-editor"));
  if (!editor) return false;
  const lineFor = (node) => {
    const el = node && (node.nodeType === 3 ? node.parentElement : node);
    return el && el.closest ? el.closest(".b-target-line") : null;
  };
  let startLine = lineFor(range.startContainer);
  let endLine = lineFor(range.endContainer);
  if (!startLine && range.startContainer === editor && range.startOffset === 0) {
    startLine = deps.targetEditorLines()[0];
  }
  if (!endLine && range.endContainer === editor && range.endOffset === editor.childNodes.length) {
    const allLines = deps.targetEditorLines();
    endLine = allLines[allLines.length - 1];
  }
  if (!startLine || !endLine) return false;
  let caretNode = null;
  let caretOffset = 0;
  if (startLine === endLine) {
    range.deleteContents();
  } else {
    const lines = deps.targetEditorLines();
    const startIndex = lines.indexOf(startLine);
    const endIndex = lines.indexOf(endLine);
    const first = document.createRange();
    first.setStart(range.startContainer, range.startOffset);
    first.setEnd(startLine, startLine.childNodes.length);
    first.deleteContents();
    for (let i = startIndex + 1; i < endIndex; i += 1) {
      const line = lines[i];
      if (line.remove) line.remove();
      else if (line.parentNode) line.parentNode.removeChild(line);
    }
    const last = document.createRange();
    last.setStart(endLine, 0);
    last.setEnd(range.endContainer, range.endOffset);
    last.deleteContents();
    // 末行残余并入首行，末行行壳移除（其行首换行 pill 已被 last 删掉）。
    const tail = Array.prototype.slice.call(endLine.childNodes || []);
    for (let i = 0; i < tail.length; i += 1) startLine.appendChild(tail[i]);
    if (endLine.remove) endLine.remove();
    else if (endLine.parentNode) endLine.parentNode.removeChild(endLine);
    // 光标落在合并点：尾段第一个文本节点起点；尾段以 pill 开头或无尾段时
    // 退化为首行末尾的元素级位置。
    if (tail.length && tail[0].nodeType === 3) {
      caretNode = tail[0];
      caretOffset = 0;
    } else {
      caretNode = startLine;
      caretOffset = startLine.childNodes.length - tail.length;
    }
  }
  // Keep a collapsed caret at the original selection start. Collapsing to
  // (startLine, 0) made every same-line Backspace/Delete jump back to the line
  // head after deleting a few selected characters. Cross-line merges land at
  // the junction instead (E292).
  const sel = window.getSelection();
  const caret = document.createRange();
  const startNode = caretNode || range.startContainer;
  if (startNode && (startNode === startLine || startLine.contains(startNode))) {
    if (startNode.nodeType === 3) {
      caret.setStart(startNode, Math.min(Number(caretNode ? caretOffset : range.startOffset) || 0,
        String(startNode.nodeValue || "").length));
    } else {
      const children = startNode.childNodes || [];
      caret.setStart(startNode, Math.min(Number(caretNode ? caretOffset : range.startOffset) || 0, children.length));
    }
  } else {
    caret.setStart(startLine, 0);
  }
  caret.collapse(true);
  sel.removeAllRanges();
  sel.addRange(caret);
  deps.setSavedTargetRange(caret.cloneRange());
  deps.markTargetLine(startLine);
  editor.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
  return true;
}

    return {
      mergeLine: mergeTargetLineIntoPrevious,
      captureUndo: captureTargetUndo,
      restoreUndo: restoreTargetUndo,
      deleteRange: deleteTargetRangePreservingLines,
      hasUndo: () => !!targetUndoState && Date.now() - targetUndoState.at <= 15000,
    };
  }

  window.SerapiTargetEdit = { create };
})();
