/* Target selection, clipboard, and whole/fragment insert helpers. Moved verbatim
   from app.js (batch 2 of the app.js split); app.js keeps one-line shells. */
(function () {
  if (window.SerapiTargetSelection) return;

  function create(deps) {
    const document = deps.document;
    const $ = deps.$;
    const $$ = deps.$$;
    const esc = deps.esc;
    const state = deps.state;
    const getSegments = deps.getSegments;
    const PERF_ON = deps.perfOn;
    const perfAdd = deps.perfAdd;
    const uiConfig = deps.uiConfig;
    const targetEditorLines = deps.targetEditorLines;
    const normalizeTargetEditorRoot = deps.normalizeTargetEditorRoot;
    const syncTargetEditorLayout = deps.syncTargetEditorLayout;
    const getSavedRange = deps.getSavedRange;
    const setSavedRange = deps.setSavedRange;
    const statusAuthority = deps.statusAuthority;
    const saveDraftSoon = deps.saveDraftSoon;
    const localEditState = deps.localEditState;
    const renderEditor = deps.renderEditor;
    const autosaveNote = deps.autosaveNote;
    const schedulePunctuationView = deps.schedulePunctuationView;
    const toast = deps.toast;
    const tokensToRuns = deps.tokensToRuns;
    const runsFor = deps.runsFor;
    const TagCore = deps.TagCore;
    const domTagToken = deps.domTagToken;
    const hitTokenLabel = deps.hitTokenLabel;
    const renderTagPill = deps.renderTagPill;
    const mapHitTokensToSource = deps.mapHitTokensToSource;
    const insertTextAtTarget = deps.insertTextAtTarget;
    const insertHtmlAtTarget = deps.insertHtmlAtTarget;
    const insertTokenFragmentAtTarget = deps.insertTokenFragmentAtTarget;
    const insertTargetLineBreak = deps.insertTargetLineBreak;

// In-app fallback for clipboard managers that drop text/html. Copying a Tag
// stores the canonical tokens here; a matching paste uses tokens directly
// instead of letting the browser reconstruct line blocks from HTML.
let internalTagClipboard = null;

function targetElementOf(node) {
  if (!node) return null;
  const el = node.nodeType === 3 ? node.parentElement : node;
  return el && el.closest ? el.closest(".target-text") : null;
}

function targetTextElements() {
  return targetEditorLines();
}

function selectAllTargetText() {
  const lines = targetTextElements();
  if (!lines.length) return false;
  const first = lines[0];
  const last = lines[lines.length - 1];
  const range = document.createRange();
  range.setStart(first, 0);
  range.setEnd(last, last.childNodes.length);
  const sel = window.getSelection();
  if (!sel) return false;
  first.focus();
  sel.removeAllRanges();
  sel.addRange(range);
  setSavedRange(range.cloneRange());
  document.body.classList.add("target-select-all");
  return true;
}

function selectionCoversAllTargets() {
  const lines = targetTextElements();
  if (!lines.length) return false;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  const last = lines[lines.length - 1];
  return range.startContainer === lines[0] && range.startOffset === 0
    && range.endContainer === last && range.endOffset === last.childNodes.length;
}

function clearAllTargetText() {
  const seg = getSegments()[state.current];
  if (!seg || seg.locked) return false;
  document.body.classList.remove("target-select-all");
  seg.tgtRuns = [[]];
  seg.tgtLines = [""];
  seg.tgt = "";
  state.currentLine = 0;
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  statusAuthority.clear(seg.key);
  saveDraftSoon(seg, seg.tgtLines.slice(), localEditState.tokensFromRuns(seg.tgtRuns));
  renderEditor(seg);
  const first = targetTextElements()[0];
  if (first) {
    first.focus();
    const range = document.createRange();
    range.selectNodeContents(first);
    range.collapse(true);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
  $("#statusNote").textContent = "草稿 · 已清空译文";
  $("#targetState").textContent = "草稿";
  return true;
}

function markTargetLine(rowEl) {
  if (!rowEl) return;
  const line = Math.max(0, Number(rowEl.dataset.line) || 0);
  // only touch the DOM when the active row actually changes
  // Route B has a source row and a target line block per data-line; keep both
  // current markers in sync without forcing a repaint when nothing changes.
  const sourceRow = document.querySelector(`#codePane .code-row[data-line="${line}"]`);
  const targetLine = document.querySelector(`#codePane .b-target-line[data-line="${line}"]`);
  if (sourceRow && !sourceRow.classList.contains("current")) {
    $$("#codePane .code-row.current").forEach((row) => row.classList.remove("current"));
    sourceRow.classList.add("current");
  }
  if (targetLine && !targetLine.classList.contains("current")) {
    $$("#codePane .b-target-line.current").forEach((item) => item.classList.remove("current"));
    targetLine.classList.add("current");
  }
  state.currentLine = line;
}

function markSelectionTags() {
  const selection = window.getSelection && window.getSelection();
  const pills = document.querySelectorAll("#codePane .tag-pill");
  if (!selection || !selection.rangeCount || selection.isCollapsed) {
    pills.forEach((pill) => pill.classList.remove("selection-covered"));
    return;
  }
  const ranges = [];
  for (let i = 0; i < selection.rangeCount; i += 1) ranges.push(selection.getRangeAt(i));
  pills.forEach((pill) => {
    let covered = false;
    for (const range of ranges) {
      try {
        if (range.intersectsNode(pill)) { covered = true; break; }
      } catch (_) {}
    }
    pill.classList.toggle("selection-covered", covered);
  });
}

function rememberTargetSelection() {
  const selection = window.getSelection && window.getSelection();
  if (!selection || !selection.rangeCount) return;
  const range = selection.getRangeAt(0);
  const target = targetElementOf(range.startContainer);
  if (!target) return;
  setSavedRange(range.cloneRange());
  markTargetLine(target.closest(".b-target-line") || target);
}

document.addEventListener("selectionchange", () => {
  const t0 = PERF_ON ? performance.now() : 0;
  rememberTargetSelection();
  markSelectionTags();
  if (document.body.classList.contains("target-select-all") && !selectionCoversAllTargets()) {
    document.body.classList.remove("target-select-all");
  }
  if (PERF_ON) perfAdd("selectionTarget", performance.now() - t0);
});
document.addEventListener("pointerdown", () => {
  document.body.classList.remove("target-select-all");
  const t0 = PERF_ON ? performance.now() : 0;
  rememberTargetSelection();
  if (PERF_ON) perfAdd("selectionPointer", performance.now() - t0);
}, true);

function targetElementForRange(range) {
  if (!range) return null;
  return targetElementOf(range.startContainer) || targetElementOf(range.endContainer);
}

function activeTargetText() {
  const selection = window.getSelection && window.getSelection();
  if (selection && selection.rangeCount) {
    const target = targetElementForRange(selection.getRangeAt(0));
    if (target) return target;
  }
  const active = document.activeElement;
  if (active && active.closest) {
    const target = active.closest(".target-text");
    if (target) return target;
  }
  const savedTarget = targetElementForRange(getSavedRange());
  if (savedTarget && savedTarget.isConnected) return savedTarget;
  normalizeTargetEditorRoot();
  const direct = document.querySelector(`#codePane .b-target-line[data-line="${state.currentLine}"]`);
  if (direct) return direct;
  const lines = targetEditorLines();
  if (lines.length) {
    // Source-only rows can leave the active line beyond the last target line.
    // Fall back to the nearest target line instead of rejecting F9.
    return lines[Math.min(Math.max(0, state.currentLine), lines.length - 1)];
  }
  const editor = document.querySelector("#codePane #targetEditor");
  if (editor) {
    // A prior native delete can remove the line blocks themselves. Keep F9
    // usable by restoring one empty editable line at the caret.
    const line = document.createElement("div");
    line.className = "line-text target-text target-line b-target-line current";
    line.dataset.line = "0";
    line.setAttribute("spellcheck", "false");
    editor.appendChild(line);
    syncTargetEditorLayout();
    return line;
  }
  return document.querySelector("#codePane .target-text");
}

function selectedTokensFromRoot(root, tokens) {
  if (!root || !Array.isArray(tokens) || !tokens.length) return null;
  const sel = window.getSelection && window.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  const indexes = [];
  root.querySelectorAll("[data-token-index]").forEach((el) => {
    if (!range.intersectsNode(el)) return;
    const index = Number(el.dataset.tokenIndex);
    if (Number.isInteger(index) && index >= 0 && index < tokens.length
        && !indexes.includes(index)) indexes.push(index);
  });
  if (!indexes.length) return null;
  indexes.sort((a, b) => a - b);
  return indexes.map((index) => tokens[index]).filter(Boolean);
}

function mapFragmentTokensToSource(seg, tokens) {
  const mapped = mapHitTokensToSource(seg, tokens || []);
  const sourceLines = runsFor(seg, "src") || [];
  const maxNewlines = Math.max(0, sourceLines.length - 1);
  let usedNewlines = 0;
  let dropped = mapped.dropped;
  const out = [];
  for (const token of mapped.tokens) {
    if (token.t === "newline") {
      if (usedNewlines >= maxNewlines) { dropped += 1; continue; }
      usedNewlines += 1;
    }
    out.push(token);
  }
  return { tokens: out, dropped };
}

function wholeInsertMode() {
  return uiConfig.hit_insert_mode === "replace" ? "replace" : "caret";
}

function insertWholeTextAtTarget(text) {
  if (!targetTextElements().length) return false;
  clearAllTargetText();
  return insertTextAtTarget(text);
}

function insertWholeTokensAtTarget(tokens) {
  if (!Array.isArray(tokens) || !tokens.length) return false;
  if (!targetTextElements().length) return false;
  // Multi-line token insert already replaces the whole target structure; for a
  // single line, clear first so the configured replace mode really replaces.
  if (tokensToRuns(tokens).length <= 1) clearAllTargetText();
  return insertTokensAtTarget(tokens);
}

function insertTokensAtTarget(tokens) {
  const seg = getSegments()[state.current];
  if (!seg) return false;
  const lines = tokensToRuns(tokens);
  const hasNewline = lines.length > 1;
  if (!hasNewline) {
    const line = lines[0] || [];
    const html = line.map((run) => run.t === "tag"
      ? renderTagPill(run)
      : esc(run.v || "")).join("");
    return insertHtmlAtTarget(html);
  }
  // Multi-line TM (newline Tag) cannot be represented inside one target cell.
  // Replace the target with the full mapped line structure; the normal save
  // path will reuse the current source's newline tags.
  seg.tgtRuns = lines;
  seg.tgtLines = lines.map((line) => line.filter((run) => run.t === "text")
    .map((run) => run.v).join(""));
  seg.tgt = seg.tgtLines.join(" ");
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  statusAuthority.clear(seg.key);
  saveDraftSoon(seg, seg.tgtLines.slice(), localEditState.tokensFromRuns(seg.tgtRuns));
  renderEditor(seg);
  $("#statusNote").textContent = "草稿 · 已插入含换行 Tag 的 TM（覆盖整段）";
  $("#targetState").textContent = "草稿";
  if (autosaveNote()) autosaveNote().textContent = "草稿保存中…";
  return true;
}

function insertPlainTextAtTarget(text) {
  if ((getSegments()[state.current] || {}).locked) return false;
  const clean = String(text || "").replace(/\r\n?/g, "\n");
  if (!clean) return false;
  if (!targetTextElements().length) return false;
  // If the user selected the whole target, a paste replaces it; otherwise
  // insert at the caret and turn pasted line breaks into real target rows.
  if (selectionCoversAllTargets()) clearAllTargetText();
  const lines = clean.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    if (i > 0) insertTargetLineBreak(activeTargetText());
    if (lines[i]) insertTextAtTarget(lines[i]);
  }
  $("#statusNote").textContent = "草稿 · 已粘贴纯文本";
  $("#targetState").textContent = "草稿";
  schedulePunctuationView();
  return true;
}

const clipboardCore = window.SerapiClipboardCore.create({
  document: window.document,
  DOMParser: window.DOMParser,
  resolveTag: domTagToken,
  renderTag: (token) => renderTagPill({
    t: "tag", label: hitTokenLabel(token), name: String(token.name || ""), token,
  }),
  escape: esc,
});

function clipboardTokensFromRange(range) {
  return clipboardCore.tokensFromRange(range).map((token) => (
    token && token.t === "tag" ? TagCore.copyToken(token) : token
  ));
}
function clipboardTokensFromHtml(html) { return clipboardCore.tokensFromHtml(html); }
function sanitizeTargetClipboardHtml(html) { return clipboardCore.sanitizeHtml(html); }

function selectedTargetContainsTag(event) {
  const sel = window.getSelection && window.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return false;
  const editor = document.querySelector("#codePane");
  if (!editor || !editor.contains(sel.anchorNode) || !editor.contains(sel.focusNode)) return false;
  const range = sel.getRangeAt(0);
  const holder = document.createElement("div");
  holder.appendChild(range.cloneContents());
  let html = holder.innerHTML;
  let text = String(sel.toString() || "");
  let tokens = clipboardTokensFromRange(range);
  if (!holder.querySelector("[data-tag-id]")) {
    // Selecting the contents of a single contenteditable=false pill clones its
    // children, not the pill itself. Keep the Tag identity for that case too.
    let node = range.commonAncestorContainer;
    if (node.nodeType === 3) node = node.parentElement;
    const pill = node && node.closest ? node.closest(".tag-pill") : null;
    if (!pill || !editor.contains(pill)) return false;
    html = pill.outerHTML;
    text = String(pill.textContent || "").trim();
    const token = domTagToken(pill.getAttribute("data-tag-id"));
    tokens = token ? [TagCore.copyToken(token)] : [];
  }
  if (!event.clipboardData) return false;
  event.preventDefault();
  event.clipboardData.setData("text/plain", text);
  event.clipboardData.setData("text/html", html);
  if (tokens.length) {
    internalTagClipboard = { at: Date.now(), text, tokens };
    event.clipboardData.setData("application/x-serapi-fragment",
      JSON.stringify({ v: 1, tokens }));
  }
  return true;
}

async function copyTagPill(pill) {
  if (!pill) return;
  const sourceToken = domTagToken(pill.getAttribute("data-tag-id"));
  if (!sourceToken) return;
  const token = TagCore.copyToken(sourceToken);
  const html = renderTagPill({ t: "tag", label: hitTokenLabel(token), name: String(token.name || ""), token });
  const text = String(pill.textContent || "").trim();
  try {
    if (navigator.clipboard && window.ClipboardItem) {
      await navigator.clipboard.write([new window.ClipboardItem({
        "text/plain": new Blob([text], { type: "text/plain" }),
        "text/html": new Blob([html], { type: "text/html" }),
      })]);
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
    }
    toast("已复制 Tag");
    internalTagClipboard = { at: Date.now(), text, tokens: [token] };
  } catch (_) { toast("复制失败"); }
}

document.addEventListener("copy", (event) => {
  if (!selectedTargetContainsTag(event)) internalTagClipboard = null;
}, true);
window.addEventListener("blur", () => { internalTagClipboard = null; });

document.querySelector("#codePane")?.addEventListener("keydown", (event) => {
  if (!(event.ctrlKey || event.metaKey) || String(event.key).toLowerCase() !== "c") return;
  const pill = document.activeElement;
  if (!pill || !pill.classList || !pill.classList.contains("tag-pill")) return;
  event.preventDefault();
  copyTagPill(pill);
}, true);

document.querySelector("#codePane")?.addEventListener("paste", (event) => {
  const target = targetElementOf(event.target);
  if (!target) return;
  event.preventDefault();
  const data = event.clipboardData;
  const text = data && data.getData ? data.getData("text/plain") : "";
  const cached = internalTagClipboard;
  if (cached && Date.now() - cached.at < 30000
      && (!text || text === cached.text)
      && insertTokenFragmentAtTarget(cached.tokens)) return;
  const fragment = data && data.getData ? data.getData("application/x-serapi-fragment") : "";
  if (fragment) {
    try {
      const parsed = JSON.parse(fragment);
      if (parsed && parsed.v === 1 && Array.isArray(parsed.tokens) && parsed.tokens.length
          && insertTokenFragmentAtTarget(parsed.tokens)) return;
    } catch (_) {}
  }
  const html = data && data.getData ? data.getData("text/html") : "";
  if (html) {
    const tokens = clipboardTokensFromHtml(html);
    if (tokens.length && insertTokenFragmentAtTarget(tokens)) return;
  }
  const tagHtml = html ? sanitizeTargetClipboardHtml(html) : "";
  if (tagHtml && insertHtmlAtTarget(tagHtml)) return;
  if (text) insertPlainTextAtTarget(text);
}, true);

function stripHitTagMarkers(text) {
  return String(text || "").replace(/\[[^\[\]]{1,48}\]/g, "");
}

    return {
      targetElementOf, targetTextElements, selectAllTargetText, selectionCoversAllTargets,
      clearAllTargetText, markTargetLine, rememberTargetSelection, targetElementForRange,
      activeTargetText, selectedTokensFromRoot, mapFragmentTokensToSource, wholeInsertMode,
      insertWholeTextAtTarget, insertWholeTokensAtTarget, insertTokensAtTarget,
      insertPlainTextAtTarget, clipboardTokensFromRange, clipboardTokensFromHtml,
      sanitizeTargetClipboardHtml, copyTagPill, stripHitTagMarkers,
    };
  }

  window.SerapiTargetSelection = { create };
})();
