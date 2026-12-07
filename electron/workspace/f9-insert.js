/* F9: insert the next missing source Tag into the target editor. */
(function () {
  if (window.SerapiF9Insert) return;

  function create(deps) {
    const document = deps.document;
    const state = deps.state;
    const getSegments = deps.getSegments;
    const getWorkspaceSource = deps.getWorkspaceSource;
    const setSavedRange = deps.setSavedRange;
    const normalizeTargetEditorDom = deps.normalizeTargetEditorDom;
    const buildTargetTokensFromDom = deps.buildTargetTokensFromDom;
    const draftLinesFromDom = deps.draftLinesFromDom;
    const tokensToRuns = deps.tokensToRuns;
    const saveDraftSoon = deps.saveDraftSoon;
    const activeTargetText = deps.activeTargetText;
    const markTargetLine = deps.markTargetLine;
    const revealCodeRow = deps.revealCodeRow;
    const renderTagPill = deps.renderTagPill;
    const toast = deps.toast;
    const $ = deps.$;
    const autosaveNote = deps.autosaveNote;
    const runsFor = deps.runsFor;
    const canonicalTagToken = deps.canonicalTagToken;
    const canonicalizeTagTokens = deps.canonicalizeTagTokens;
    const tagSignature = deps.tagSignature;
    const tagVisualKey = deps.tagVisualKey;
    const isNewlineTag = deps.isNewlineTag;

function insertNextTag() {
  const host = window.serapiHost;
  const seg = getSegments()[state.current];
  if (!host || !seg) return;
  if (seg.locked) { toast("该段已被 memoQ 锁定，不能编辑"); return; }
  if (getWorkspaceSource() !== "engine-listRows") { toast("当前没有连接到 memoQ"); return; }
  normalizeTargetEditorDom();
  const sourceTags = [];
  for (const line of runsFor(seg, "src")) for (const run of line) if (run.t === "tag" && run.token) sourceTags.push(canonicalTagToken(run.token));
  const targetTags = canonicalizeTagTokens(buildTargetTokensFromDom()).filter((token) => token.t === "tag");
  const have = {};
  const haveVisual = {};
  for (const token of targetTags) {
    const sig = tagSignature(token);
    have[sig] = (have[sig] || 0) + 1;
    const visual = tagVisualKey(token);
    haveVisual[visual] = (haveVisual[visual] || 0) + 1;
  }
  let missing = null;
  let remaining = 0;
  for (const token of sourceTags) {
    const sig = tagSignature(token);
    const tokenName = String(token.name || (token.attrs && token.attrs.name) || "");
    const tokenDisplay = String(token.display && token.display.text || token.display
      || (token.attrs && token.attrs.displayText) || "");
    if (sig === "newline:mq:ch" || isNewlineTag(tokenName, tokenDisplay)) continue;
    const visual = tagVisualKey(token);
    if (have[sig] > 0) {
      have[sig] -= 1;
      if (haveVisual[visual] > 0) haveVisual[visual] -= 1;
      continue;
    }
    // A TM/old write can strip attrs while keeping the same visible Tag. Do not
    // insert a duplicate #1 just because its exact signature lost attributes;
    // F9 is visual/identity matching first, writeback hydration handles attrs.
    if (haveVisual[visual] > 0) { haveVisual[visual] -= 1; continue; }
    if (!missing) missing = token;
    remaining += 1;
  }
  if (!missing) { toast("没有缺少的 Tag"); return; }
  const rawDisplay = missing.display || (missing.attrs && missing.attrs.displayText) || missing.name || "tag";
  const display = String(typeof rawDisplay === "object" ? (rawDisplay.text || "") : rawDisplay);
  const run = { t: "tag", label: display, name: String(missing.name || ""), token: missing };
  const html = renderTagPill(run);
  const target = activeTargetText();
  if (!target) { toast("请先点进译文行"); return; }
  target.focus();
  const marker = `f9-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const wrapped = typeof html === "string"
    ? `<span data-f9-insert="${marker}">${html}</span>` : html;
  const sel = window.getSelection();
  const wrapper = document.createElement("span");
  wrapper.setAttribute("data-f9-insert", marker);
  wrapper.innerHTML = wrapped;
  let range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
  // At a line boundary the browser selection can point at the line element
  // itself. Insert into the line's DOM instead of letting execCommand put the
  // tag beside the line block (which then caused a second fallback insert).
  if (!range || !target.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(false);
  }
  try {
    if (!range.collapsed) range.deleteContents();
    range.insertNode(wrapper);
  } catch (_) {
    target.appendChild(wrapper);
  }
  let inserted = wrapper;
  wrapper.removeAttribute("data-f9-insert");
  const pill = wrapper.querySelector ? wrapper.querySelector(".tag-pill") : null;
  if (pill && pill !== wrapper && wrapper.parentNode) {
    wrapper.parentNode.replaceChild(pill, wrapper);
    inserted = pill;
  }
  if (inserted) {
    const caret = document.createRange();
    caret.setStartAfter(inserted);
    caret.collapse(true);
    sel.removeAllRanges();
    sel.addRange(caret);
    setSavedRange(caret.cloneRange());
    markTargetLine(target.closest(".b-target-line") || target);
    requestAnimationFrame(() => revealCodeRow(target.closest(".code-row")));
  }
  seg.tgtLines = draftLinesFromDom();
  seg.tgt = seg.tgtLines.join(" ");
  seg.tgtRuns = tokensToRuns(buildTargetTokensFromDom());
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  saveDraftSoon(seg);
  $("#statusNote").textContent = `已插入 Tag · 还剩 ${Math.max(0, remaining - 1)} 个`;
  if (autosaveNote()) autosaveNote().textContent = "草稿保存中…";
}

    return { insertNextTag };
  }

  window.SerapiF9Insert = { create };
})();
