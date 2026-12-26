/* Plain-text insertion at the active target caret. P0 behavior is unchanged. */
(function () {
  if (window.SerapiEditorInsert) return;

  function create(deps) {
    const document = deps.document;
    const state = deps.state;
    const getSegments = deps.getSegments;
    const activeTargetText = deps.activeTargetText;
    const targetElementForRange = deps.targetElementForRange;
    const getSavedRange = deps.getSavedRange;
    const rememberTargetSelection = deps.rememberTargetSelection;
    const draftLinesFromDom = deps.draftLinesFromDom;
    const saveDraftSoon = deps.saveDraftSoon;
    const $ = deps.$;
    const autosaveNote = deps.autosaveNote;
    const schedulePunctuationView = deps.schedulePunctuationView;
    const tokensToRuns = deps.tokensToRuns;
    const buildTargetTokensFromDom = deps.buildTargetTokensFromDom;
    const targetTextElements = deps.targetTextElements;
    const selectionCoversAllTargets = deps.selectionCoversAllTargets;
    const clearAllTargetText = deps.clearAllTargetText;
    const renderTagPill = deps.renderTagPill;
    const esc = deps.esc;
    const runsFor = deps.runsFor;
    const targetLineTokens = deps.targetLineTokens;
    const projectLines = deps.projectLines;
    const renderEditor = deps.renderEditor;
    const renderSegmentList = deps.renderSegmentList;
    const focusTargetLine = deps.focusTargetLine;
    const revealCodeRow = deps.revealCodeRow;
    const commitPendingTarget = deps.commitPendingTarget;
    const isComposing = typeof deps.isComposing === "function" ? deps.isComposing : () => false;
    const applyLimitSnapshot = typeof deps.applyLimitSnapshot === "function"
      ? deps.applyLimitSnapshot : null;
    const computeLimitSnapshot = typeof deps.computeLimitSnapshot === "function"
      ? deps.computeLimitSnapshot : null;
    // Single structural-delete owner (target-edit: delete = merge). Used when a
    // programmatic fragment insertion targets a multi-line selection so the
    // selected text is actually replaced at the caret junction instead of the
    // fragment being appended at the end of the last selected line.
    const deleteTargetRange = typeof deps.deleteTargetRange === "function" ? deps.deleteTargetRange : null;

    // E378: programmatic paste/insertion does not rely on a browser input event,
    // so the right-side line/char stats must be refreshed explicitly from the
    // same token projection as renderEditor.
    function refreshLimitSnapshot(seg) {
      if (!seg || !applyLimitSnapshot || !computeLimitSnapshot) return;
      try { applyLimitSnapshot(seg, computeLimitSnapshot(seg)); } catch (_) {}
    }

    // After a structural split the selection can still point at the removed
    // line. Put it at the start of the freshly rendered line before the next
    // pasted line is inserted, so multi-line paste keeps its visual order.
    function placeCaretAtLineStart(lineIndex) {
      const line = document.querySelector(`#codePane .b-target-line[data-line="${lineIndex}"]`);
      if (!line) return false;
      const host = line.closest ? line.closest(".b-target-editor") : null;
      if (host && typeof host.focus === "function") host.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(line);
      range.collapse(true);
      const sel = window.getSelection();
      if (!sel) return false;
      sel.removeAllRanges();
      sel.addRange(range);
      rememberTargetSelection();
      return true;
    }

    function insertText(text) {
      if (isComposing()) return false;
      let el = activeTargetText();
      if (!el) return false;
      const seg = getSegments()[state.current];
      if (seg && seg.locked) return false;
      const savedEl = targetElementForRange(getSavedRange());
      let range = null;
      if (savedEl && savedEl.isConnected) {
        el = savedEl;
        range = getSavedRange().cloneRange();
      }
      const focusHost = el.closest ? el.closest(".b-target-editor") : null;
      // E281: a bare focus() lets Chromium scroll the element into view
      // (the "scrollbar jumps around" report); the caret reveal paths own all
      // scrolling, so programmatic focus must not scroll.
      (focusHost || el).focus({ preventScroll: true });
      const sel = window.getSelection();
      // E416 family: a non-collapsed selection spanning target lines must be
      // replaced structurally first. Base this on the Range (not anchorNode):
      // a backwards selection's anchor lives in a later line, and the old
      // `el.contains(sel.anchorNode)` gate fell through to a line-end insert.
      const editorHost = el.closest ? el.closest(".b-target-editor") : null;
      const liveRange = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
      const crossRange = [liveRange, range].find((candidate) => candidate
        && !candidate.collapsed && editorHost
        && candidate.commonAncestorContainer === editorHost) || null;
      if (crossRange && deleteTargetRange && deleteTargetRange(crossRange)) {
        const afterSel = window.getSelection();
        const afterRange = afterSel && afterSel.rangeCount ? afterSel.getRangeAt(0).cloneRange() : null;
        if (afterRange) {
          const liveEl = targetElementForRange(afterRange);
          if (liveEl) el = liveEl;
          range = afterRange;
        }
      }
      if (range && el.contains(range.commonAncestorContainer)) {
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand("insertText", false, text);
        rememberTargetSelection();
      } else if (sel && sel.rangeCount && el.contains(sel.anchorNode)) {
        document.execCommand("insertText", false, text);
        rememberTargetSelection();
      } else {
        range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand("insertText", false, text);
        rememberTargetSelection();
      }
      if (seg) {
        seg.tgtLines = draftLinesFromDom();
        seg.tgt = seg.tgtLines.join(" ");
        seg._dirty = true;
        seg._userEdited = true;
        seg._localEditSeq = (seg._localEditSeq || 0) + 1;
        saveDraftSoon(seg);
      }
      $("#statusNote").textContent = "草稿 · 有未保存修改";
      $("#targetState").textContent = "草稿";
      if (autosaveNote()) autosaveNote().textContent = "草稿保存中…";
      schedulePunctuationView();
      refreshLimitSnapshot(seg);
      return true;
    }

function insertHtmlAtTarget(html) {
  if (isComposing()) return false;
  let el = activeTargetText();
  if (!el) return false;
  const seg = getSegments()[state.current];
  if (seg && seg.locked) return false;
  const savedEl = targetElementForRange(savedTargetRange);
  let range = null;
  if (savedEl && savedEl.isConnected) {
    el = savedEl;
    range = savedTargetRange.cloneRange();
  }
  const focusHost = el.closest ? el.closest(".b-target-editor") : null;
  const editor = focusHost || document.querySelector("#codePane #targetEditor");
  (editor || el).focus({ preventScroll: true });
  const sel = window.getSelection();
  if (!range || !el.contains(range.commonAncestorContainer)) {
    if (sel && sel.rangeCount && el.contains(sel.anchorNode)) {
      range = sel.getRangeAt(0);
    } else {
      range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
    }
  }
  if (editor && range.commonAncestorContainer === editor) {
    // A non-collapsed range whose common ancestor is the editor root spans
    // several target lines (a real multi-line selection, or a root-level
    // Ctrl+A range). Jumping to the end of the last line left the selected
    // text in place and appended the fragment. Replace through the structural
    // delete owner first (delete = merge), then insert at the junction caret.
    if (!range.collapsed && deleteTargetRange && deleteTargetRange(range)) {
      const selAfter = window.getSelection && window.getSelection();
      range = selAfter && selAfter.rangeCount ? selAfter.getRangeAt(0).cloneRange() : null;
    }
    if (!range || range.commonAncestorContainer === editor) {
      const lines = editor.querySelectorAll(".b-target-line");
      const hostLine = lines[lines.length - 1];
      if (hostLine) {
        range = document.createRange();
        range.selectNodeContents(hostLine);
        range.collapse(false);
      }
    }
  }
  const template = document.createElement("template");
  template.innerHTML = String(html || "");
  const fragment = template.content;
  const last = fragment.lastChild;
  range.deleteContents();
  range.insertNode(fragment);
  if (last) {
    const caret = document.createRange();
    caret.setStartAfter(last);
    caret.collapse(true);
    sel.removeAllRanges();
    sel.addRange(caret);
  }
  rememberTargetSelection();
  if (seg) {
    seg.tgtRuns = tokensToRuns(buildTargetTokensFromDom());
    seg.tgtLines = draftLinesFromDom();
    seg.tgt = seg.tgtLines.join(" ");
    seg._dirty = true;
    seg._userEdited = true;
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    saveDraftSoon(seg);
  }
  // Programmatic/clipboard insertion must not depend on a browser-generated
  // input event; otherwise pasted punctuation and spaces can enter the DOM
  // without any visual layer until the next render.
  $("#statusNote").textContent = "草稿 · 有未保存修改";
  $("#targetState").textContent = "草稿";
  if (autosaveNote()) autosaveNote().textContent = "草稿保存中…";
  schedulePunctuationView();
  refreshLimitSnapshot(seg);
  return true;
}

function insertTokenFragmentAtTarget(tokens) {
  if (isComposing()) return false;
  if (!Array.isArray(tokens) || !tokens.length) return false;
  if (!targetTextElements().length) return false;
  if (selectionCoversAllTargets()) {
    clearAllTargetText();
    rememberTargetSelection();
  }
  const lines = tokensToRuns(tokens);
  for (let i = 0; i < lines.length; i += 1) {
    if (i > 0) {
      // E378: do not let insertLineBreak's deferred focus race the next line;
      // place the caret synchronously at the new line start instead.
      insertLineBreak(activeTargetText(), { focus: false });
      placeCaretAtLineStart(state.currentLine);
    }
    const html = (lines[i] || []).map((run) => run.t === "tag"
      ? renderTagPill(run)
      : esc(run.v || "")).join("");
    if (html && !insertHtmlAtTarget(html)) return false;
  }
  $("#statusNote").textContent = "草稿 · 已插入 TM 片段";
  $("#targetState").textContent = "草稿";
  if (autosaveNote()) autosaveNote().textContent = "草稿保存中…";
  refreshLimitSnapshot(getSegments()[state.current]);
  return true;
}

function insertLineBreak(target, options) {
  if (isComposing()) return false;
  if ((getSegments()[state.current] || {}).locked) return false;
  if (!target) return;
  // E281: keep Chromium's focus-scroll out; focusTargetLine reveals the new
  // line minimally after renderEditor instead.
  target.focus({ preventScroll: true });
  const seg = getSegments()[state.current];
  const row = target.closest("#codePane .code-row") || target.closest(".b-target-line");
  if (!seg || !row) return;
  // E306: a structural edit must not rebuild other lines from a stale model.
  // Flush any DOM-only user text (IME composition / last input) first.
  if (typeof commitPendingTarget === "function") commitPendingTarget(seg);
  let lineIndex = Math.max(0, Number(row.dataset.line) || 0);
  const editorHost = target.closest ? target.closest(".b-target-editor") : null;
  let sel = window.getSelection();
  let range = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
  // E416 family: a non-collapsed selection that spans target lines has the
  // editor root as its common ancestor. Never ignore it / jump to a line end:
  // replace it through target-edit's structural delete (delete = merge) and
  // continue the line split at the merged caret.
  if (range && !range.collapsed && editorHost
      && range.commonAncestorContainer === editorHost
      && deleteTargetRange && deleteTargetRange(range)) {
    sel = window.getSelection();
    range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    // A backwards selection's anchor line is removed by the merge; resolve the
    // split host and its line index from the merged caret instead of the stale
    // target argument.
    if (range) {
      const liveTarget = targetElementForRange(range);
      if (liveTarget) {
        target = liveTarget;
        const liveRow = target.closest("#codePane .code-row") || target.closest(".b-target-line");
        if (liveRow) lineIndex = Math.max(0, Number(liveRow.dataset.line) || 0);
      }
    }
  }
  if (!range || !target.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(false);
  }
  try {
    if (!range.collapsed) range.deleteContents();
    // Remove the old caret-helper BR; the split below creates a real new row.
    while (target.lastChild && target.lastChild.tagName === "BR") target.removeChild(target.lastChild);
    const after = document.createRange();
    after.setStart(range.startContainer, range.startOffset);
    after.setEnd(target, target.childNodes.length);
    const fragment = after.extractContents();
    const holder = document.createElement("div");
    holder.appendChild(fragment);
    const beforeTokens = targetLineTokens(target);
    const afterTokens = targetLineTokens(holder);
    // targetLineTokens returns flat canonical tokens; tgtRuns stores editor
    // runs. Reuse the single projection so a split cannot hide nativeRef.
    const beforeRuns = tokensToRuns(beforeTokens);
    const afterRuns = tokensToRuns(afterTokens);
    // E306: derive the split line's text from the same clean run projection;
    // raw textContent includes Tag pill labels and would pollute seg.tgtLines.
    const firstCleanLine = (runs) => {
      const projected = projectLines({ tgtRuns: runs }, "tgt");
      return projected.length ? String(projected[0].text || "") : "";
    };
    const beforeText = firstCleanLine(beforeRuns);
    const afterText = firstCleanLine(afterRuns);
    let lineRuns = runsFor(seg, "tgt");
    if (!Array.isArray(lineRuns) || !lineRuns.length) lineRuns = [[]];
    lineRuns = lineRuns.slice();
    while (lineRuns.length <= lineIndex) lineRuns.push([]);
    lineRuns.splice(lineIndex, 1, beforeRuns[0] || [], afterRuns[0] || []);
    let textLines = projectLines(seg, "tgt").map((line) => line.text);
    while (textLines.length <= lineIndex) textLines.push("");
    textLines.splice(lineIndex, 1, beforeText, afterText);
    seg.tgtRuns = lineRuns;
    seg.tgtLines = textLines;
    seg.tgt = textLines.join(" ");
    seg._dirty = true;
    seg._userEdited = true;
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    state.currentLine = lineIndex + 1;
    renderEditor(seg);
    renderSegmentList();
    saveDraftSoon(seg);
    $("#statusNote").textContent = `第 ${seg.no} 段 · 已插入第 ${lineIndex + 2} 行`;
    requestAnimationFrame(() => {
      if (options && options.focus === false) return;
      focusTargetLine(lineIndex + 1, true);
    });
  } catch (_) {
    // Last-resort fallback: keep the caret in the same line instead of losing it.
    try { document.execCommand("insertLineBreak"); } catch (_) {}
  }
}
    return { insertText, insertHtml: insertHtmlAtTarget, insertTokenFragment: insertTokenFragmentAtTarget, insertLineBreak: insertLineBreak };
  }

  window.SerapiEditorInsert = { create };
})();
