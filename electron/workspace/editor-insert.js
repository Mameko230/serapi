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
    const insertTargetLineBreak = deps.insertTargetLineBreak;
    const renderTagPill = deps.renderTagPill;
    const esc = deps.esc;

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

function insertHtmlAtTarget(html) {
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
  (editor || el).focus();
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
    const lines = editor.querySelectorAll(".b-target-line");
    const hostLine = lines[lines.length - 1];
    if (hostLine) {
      range = document.createRange();
      range.selectNodeContents(hostLine);
      range.collapse(false);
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
  return true;
}

function insertTokenFragmentAtTarget(tokens) {
  if (!Array.isArray(tokens) || !tokens.length) return false;
  if (!targetTextElements().length) return false;
  if (selectionCoversAllTargets()) {
    clearAllTargetText();
    rememberTargetSelection();
  }
  const lines = tokensToRuns(tokens);
  for (let i = 0; i < lines.length; i += 1) {
    if (i > 0) {
      insertTargetLineBreak(activeTargetText());
      rememberTargetSelection();
    }
    const html = (lines[i] || []).map((run) => run.t === "tag"
      ? renderTagPill(run)
      : esc(run.v || "")).join("");
    if (html && !insertHtmlAtTarget(html)) return false;
  }
  $("#statusNote").textContent = "草稿 · 已插入 TM 片段";
  $("#targetState").textContent = "草稿";
  if (autosaveNote()) autosaveNote().textContent = "草稿保存中…";
  return true;
}

    return { insertText, insertHtml: insertHtmlAtTarget, insertTokenFragment: insertTokenFragmentAtTarget };
  }

  window.SerapiEditorInsert = { create };
})();
