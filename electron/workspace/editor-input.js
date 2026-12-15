/* Browser input normalization for the target editor. P0 behavior unchanged. */
(function () {
  if (window.SerapiEditorInput) return;

  function create(deps) {
    const document = deps.document;
    const state = deps.state;
    const $ = deps.$;
    const targetElementOf = deps.targetElementOf;
    const targetEditorLines = deps.targetEditorLines;
    const normalizeTargetEditorDom = deps.normalizeTargetEditorDom;
    const buildTargetTokensFromDom = deps.buildTargetTokensFromDom;
    const canonicalizeTagTokens = deps.canonicalizeTagTokens;
    const syncTargetEditorLayout = deps.syncTargetEditorLayout;
    const stabilizeCaretViewport = deps.stabilizeCaretViewport;
    const applyLimitSnapshot = deps.applyLimitSnapshot;
    const computeLimitSnapshot = deps.computeLimitSnapshot;
    const schedulePunctuationView = deps.schedulePunctuationView;
    const scheduleTermHighlights = deps.scheduleTermHighlights;
    const saveDraftSoon = deps.saveDraftSoon;
    const scheduleLiveQaLint = deps.scheduleLiveQaLint;
    const clearQaFocus = deps.clearQaFocus;
    const deletePendingRowStatus = deps.deletePendingRowStatus;
    const clearConfirmWatchdog = deps.clearConfirmWatchdog;
    const perfAdd = deps.perfAdd;
    const perfOn = deps.perfOn;

    // E284：跟踪目标编辑器的 IME 组合状态。组合期间 input 事件 isComposing=true
    // 被 handle 早退，_dirty 保持 false，远端更新闸（_dirty/_userEdited）拦不住——
    // 需要独立的组合中标记让 applyRemoteSegment/detail 合并推迟重放。
    let composing = false;
    document.addEventListener("compositionstart", (event) => {
      if (targetElementOf(event.target)) composing = true;
    }, true);
    document.addEventListener("compositionend", () => { composing = false; }, true);

    function handle(event, fallbackLine, seg) {
      if (!seg || seg.locked) return;
      if (event && event.isComposing) return;
      const el = targetElementOf(event.target) || fallbackLine || targetEditorLines()[state.currentLine];
      if (!el) return;
      const t0 = perfOn ? performance.now() : 0;
      document.body.classList.remove("target-select-all");
      clearQaFocus();
      $("#statusNote").textContent = "草稿 · 有未保存修改";
      $("#targetState").textContent = "草稿";
      normalizeTargetEditorDom();
      clearConfirmWatchdog(seg.key);
      deletePendingRowStatus(seg.key);
      seg._dirty = true;
      seg._userEdited = true;
      seg._localEditSeq = (seg._localEditSeq || 0) + 1;
      const targetRows = targetEditorLines();
      seg.tgtRuns = canonicalizeTagTokens(buildTargetTokensFromDom());
      seg.tgtLines = targetRows.map((line) => String(line.textContent || ""));
      seg.tgt = seg.tgtLines.join(" ");
      syncTargetEditorLayout();
      // E281: keep the caret row stable across the layout sync and minimally
      // reveal it when it left the viewport (typing at the fold must follow).
      if (stabilizeCaretViewport) {
        const lineEl = el && typeof el.closest === "function"
          ? (el.closest(".b-target-line") || el) : el;
        stabilizeCaretViewport(lineEl);
      }
      applyLimitSnapshot(seg, computeLimitSnapshot(seg));
      schedulePunctuationView();
      scheduleTermHighlights({ targetOnly: true, root: el, side: "tgt" });
      saveDraftSoon(seg);
      scheduleLiveQaLint(seg, 320);
      if (perfOn) perfAdd("input", performance.now() - t0,
        { lines: targetRows.length, composing: false });
    }

    return { handle, isComposing: () => composing };
  }

  window.SerapiEditorInput = { create };
})();
