/* Target local editing: line merge, delete-with-structure and one-step undo. */
(function () {
  if (window.SerapiTargetEdit) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    let targetUndoState = null;
function mergeTargetLineIntoPrevious(target) {
  const seg = deps.getSegments()[deps.getState().current];
  const row = target && (target.closest("#codePane .code-row") || target.closest(".b-target-line"));
  const rowIndex = row ? Number(row.dataset.line) : -1;
  if (!seg || rowIndex <= 0) return false;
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
  requestAnimationFrame(() => deps.focusTargetLine(rowIndex - 1, false));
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
  deps.renderEditor(seg);
  deps.saveDraftSoon(seg);
  deps.$("#statusNote").textContent = `第 ${seg.no} 段 · 已撤销上一步删除`;
  return true;
}

// E279: Ctrl+A 全选删除覆盖每一行时视为「清空整个段」，折叠为单一空行；
// 部分选择永远保留行结构。纯谓词导出供离线测试。
function isWholeEditorDelete(startIndex, endIndex, lineCount) {
  return lineCount > 1 && startIndex === 0 && endIndex === lineCount - 1;
}

function deleteTargetRangePreservingLines(range) {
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
  if (startLine === endLine) {
    range.deleteContents();
  } else {
    const lines = deps.targetEditorLines();
    const startIndex = lines.indexOf(startLine);
    const endIndex = lines.indexOf(endLine);
    if (isWholeEditorDelete(startIndex, endIndex, lines.length)) {
      // E279: Ctrl+A 全选删除 = 清空整个段。换行 Tag 与普通 pill 一并删除，
      // 折叠为单一空行；Undo 一步恢复。部分选择仍走保行结构路径。
      for (let i = lines.length - 1; i > 0; i -= 1) {
        const line = lines[i];
        if (line.remove) line.remove();
        else if (line.parentNode) line.parentNode.removeChild(line);
      }
      while (startLine.firstChild) startLine.removeChild(startLine.firstChild);
    } else {
      const first = document.createRange();
      first.setStart(range.startContainer, range.startOffset);
      first.setEnd(startLine, startLine.childNodes.length);
      first.deleteContents();
      for (let i = startIndex + 1; i < endIndex; i += 1) {
        while (lines[i].firstChild) lines[i].removeChild(lines[i].firstChild);
      }
      const last = document.createRange();
      last.setStart(endLine, 0);
      last.setEnd(range.endContainer, range.endOffset);
      last.deleteContents();
    }
  }
  // Keep a collapsed caret at the original selection start. Collapsing to
  // (startLine, 0) made every same-line Backspace/Delete jump back to the line
  // head after deleting a few selected characters.
  const sel = window.getSelection();
  const caret = document.createRange();
  const startNode = range.startContainer;
  if (startNode && startLine.contains(startNode)) {
    if (startNode.nodeType === 3) {
      caret.setStart(startNode, Math.min(Number(range.startOffset) || 0,
        String(startNode.nodeValue || "").length));
    } else {
      const children = startNode.childNodes || [];
      caret.setStart(startNode, Math.min(Number(range.startOffset) || 0, children.length));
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
      isWholeEditorDelete,
      hasUndo: () => !!targetUndoState && Date.now() - targetUndoState.at <= 15000,
    };
  }

  window.SerapiTargetEdit = { create };
})();
