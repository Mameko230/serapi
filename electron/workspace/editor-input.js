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
    const tokensToRuns = deps.tokensToRuns;
    const cleanTargetLines = deps.cleanTargetLines;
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
    const getDocumentGeneration = deps.getDocumentGeneration;

    // E385 P0: editor DOM and model belong to one document generation. The
    // remembered-row restore runs before the first new-document render; its
    // reconcile must never adopt the previous document's still-mounted DOM.
    // Legacy unit harnesses without a generation provider keep the old path.
    function ownsDocumentDom(seg) {
      if (!seg || seg._virtual || seg._loading || !seg.key) return false;
      const keyEl = typeof $ === "function" ? $("#editorKey") : null;
      if (!keyEl || String(keyEl.textContent || "").trim() !== String(seg.key).trim()) return false;
      if (typeof getDocumentGeneration !== "function") return true;
      const pane = document && typeof document.querySelector === "function"
        ? document.querySelector("#codePane") : null;
      const rendered = pane && pane.dataset ? pane.dataset.editorDocumentGeneration : undefined;
      if (rendered === undefined || rendered === "") return false;
      return String(rendered) === String(Number(getDocumentGeneration()) || 0);
    }

    // E284：跟踪目标编辑器的 IME 组合状态。组合期间 input 事件 isComposing=true
    // 被 handle 早退，_dirty 保持 false，远端更新闸（_dirty/_userEdited）拦不住——
    // 需要独立的组合中标记让 applyRemoteSegment/detail 合并推迟重放。
    let composing = false;
    let compositionEditor = null;
    function compositionEditorOf(event) {
      const target = event && event.target;
      const node = target && target.nodeType === 3 ? target.parentElement : target;
      return node && node.closest ? node.closest(".b-target-editor") : null;
    }
    function compositionStartsInTarget(event) {
      return !!(targetElementOf(event && event.target) || compositionEditorOf(event));
    }
    document.addEventListener("compositionstart", (event) => {
      if (!compositionStartsInTarget(event)) return;
      composing = true;
      compositionEditor = compositionEditorOf(event);
    }, true);
    function currentTargetEditor(editor) {
      if (!editor) return true;
      if (editor.isConnected === false) return false;
      const current = document.querySelector ? document.querySelector("#codePane .b-target-editor") : null;
      return !current || current === editor;
    }
    document.addEventListener("compositionend", () => {
      const editor = compositionEditor;
      const wasComposing = composing;
      composing = false;
      compositionEditor = null;
      if (!wasComposing || !currentTargetEditor(editor)) return;
      const seg = typeof deps.getCurrentSegment === "function" ? deps.getCurrentSegment() : null;
      if (seg) commit(seg);
    }, true);
    // E290：失焦瞬间（点击切走的路径）DOM 仍持有 preedit，但浏览器在 focusout
    // 之后、click 之前就会丢弃组合文本——selectSegment 里的 reconcile 来不及。
    // 必须在 focusout 捕获阶段立刻收编进 model。
    document.addEventListener("focusout", (event) => {
      // 真实打字焦点在 contenteditable 根（.b-target-editor）上，行 div 不可聚焦，
      // focusout 的 event.target 就是根——只认 .target-text 会把正常失焦全挡掉，
      // 点击切走路径的 preedit 依旧被浏览器丢弃（CDP 探针实测）。门按"是否在
      // 编辑器内"判断，行内可聚焦子元素失焦（若未来有 tabindex 控件）同样命中。
      // E291/E292：renderEditor 重建 DOM 移除聚焦行时会同步触发 focusout——
      // 此刻 DOM 半拆除，收编会用旧行结构覆盖刚合并/删除完成的模型
      // （dev CDP 插桩实测 merge 后 model 被顶回旧行数）。渲染中跳过。
      if (typeof deps.isEditorRendering === "function" && deps.isEditorRendering()) return;
      const t = event.target;
      if (!(t && t.closest && t.closest(".b-target-editor"))) return;
      const seg = typeof deps.getCurrentSegment === "function" ? deps.getCurrentSegment() : null;
      if (seg) reconcile(seg);
    }, true);

    function handle(event, fallbackLine, seg) {
      if (!seg || seg.locked) return;
      if (event && event.isComposing) return;
      // E296: Backspace/Delete 触发的 input 事件 target 是 contenteditable 根
      // 而非行元素；按兄弟处理器（workspace-panels keydown、editor-actions
      // Enter）的同款顺序解析行：事件目标 → 选区锚点 → 调用方回退行 →
      // currentLine。只回退 currentLine 会在其失步时把视口稳定逻辑钉到
      // 错误的行（markTargetLine 依赖 $$ 的历史事故即由此放大成跳顶）。
      const selection = document.getSelection ? document.getSelection() : null;
      const el = (event && targetElementOf(event.target))
        || (selection && selection.rangeCount ? targetElementOf(selection.anchorNode) : null)
        || fallbackLine
        || targetEditorLines()[state.currentLine];
      // E297（P0-03 不丢译文）：不因行未解析而早退。model 从整幅 DOM 重建，
      // 与 el 无关；这里早退会让这次输入的 DOM 文本游离在 model 之外，等任意
      // 一次 renderEditor 销毁 DOM 时表现为"同段编辑后回头发现被吞字"。
      // el 只用于视口稳定与高亮根（均容忍空值）。
      const t0 = perfOn ? performance.now() : 0;
      document.body.classList.remove("target-select-all");
      clearQaFocus();
      $("#statusNote").textContent = "草稿 · 有未保存修改";
      $("#targetState").textContent = "草稿";
      normalizeTargetEditorDom();
      clearConfirmWatchdog(seg.key);
      // E383: a new local edit supersedes any pending confirm verification; the
      // row is a draft again and must not keep showing the pending badge.
      delete seg._confirmSettling;
      deletePendingRowStatus(seg.key);
      seg._dirty = true;
      seg._userEdited = true;
      seg._localEditSeq = (seg._localEditSeq || 0) + 1;
      const targetRows = targetEditorLines();
      // Keep the same per-line wrapped run shape every other editor writer
      // produces ({t:"tag", token}): a flat canonical token array has no
      // `run.token`, so the next renderRepair/renderRuns lost the Tag's native
      // identity, output prefix, pairing, and draft token capture dropped it.
      const domTokens = canonicalizeTagTokens(buildTargetTokensFromDom());
      seg.tgtRuns = tokensToRuns(domTokens);
      // E293: pill badges are decoration, not content — model text must be the
      // clean text runs only (same basis as the server baseline / drafts).
      seg.tgtLines = cleanTargetLines();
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

    // E290（P0-03 不丢译文）：切走前收编 DOM 未同步文本。IME 转换中的
    // preedit 只存在于 DOM（handle 对 isComposing 早退，model/草稿全程无
    // 感知，_dirty 闸也看不见它），切走即被 renderEditor 销毁。比较 DOM 与
    // model，不一致就按 handle 的同款规则同步并置脏，让随后的草稿冲刷和
    // 所有编辑保护门正常接管。返回是否有收编。
    function reconcile(seg) {
      if (!seg || seg.locked || seg._rejecting) return false;
      if (typeof getDocumentGeneration === "function" && !ownsDocumentDom(seg)) return false;
      // E293: compare on a pill-aware basis. Raw textContent includes badge
      // text, so every untouched row with tags falsely read as modified and
      // was adopted as a dirty draft on focusout/switch-away.
      const lines = cleanTargetLines();
      if (lines.join(" ") === String(seg.tgt || "")) return false;
      // A real DOM-only edit (IME preedit captured on focusout, or a missed
      // input event about to be destroyed by a repaint) must go through the
      // single local-edit transaction in handle(): draft schedule, confirm
      // watchdog/badge invalidation, pending-status clear, UI status text,
      // highlights and layout all belong to that one path. Assigning the model
      // fields here skipped all of it (E383 "new local edit clears 待核验").
      handle(null, null, seg);
      return true;
    }

    // E306: Chromium sends the final composition input before compositionend
    // with isComposing=true, so handle() skips it. Commit the live DOM once on
    // compositionend; structural edits (Enter / line merge) also call this
    // before rebuilding from model.
    function commit(seg) {
      if (!seg || seg.locked || composing) return false;
      if (typeof getDocumentGeneration === "function") {
        if (!ownsDocumentDom(seg)) return false;
      } else {
        const keyEl = typeof $ === "function" ? $("#editorKey") : null;
        if (keyEl && keyEl.textContent && String(seg.key || "") !== String(keyEl.textContent)) return false;
      }
      if (cleanTargetLines().join(" ") === String(seg.tgt || "")) return false;
      handle(null, null, seg);
      return true;
    }

    return { handle, reconcile, commit, isComposing: () => composing };
  }

  window.SerapiEditorInput = { create };
})();
