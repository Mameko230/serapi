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

    function insertText(text) {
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
      (focusHost || el).focus();
      const sel = window.getSelection();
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
      return true;
    }

    return { insertText };
  }

  window.SerapiEditorInsert = { create };
})();
