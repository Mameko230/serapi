/* Inline assist controller: read-only ghost lifecycle for target suggestions.
 * Ghost text never enters contenteditable/model; Tab uses the normal insert path. */
(function () {
  if (window.SerapiInlineAssist) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const core = window.SerapiInlineAssistCore;
    const v2 = window.SerapiInlineAssistV2;
    const v3Layer = window.SerapiInlineAssistV3 && deps.scanDocumentPage
      ? window.SerapiInlineAssistV3.create(deps) : null;
    let active = null;
    let ghost = null;
    let compositionTimer = 0;
    let sentenceSchedule = 0;
    let sentenceScheduleIsFrame = false;
    let sentenceEntryKey = null;
    let sentenceIndexCache = null;

    function elementOf(node) {
      if (!node) return null;
      return node.nodeType === 3 ? node.parentElement : node;
    }

    function closest(node, selector) {
      const el = elementOf(node);
      return el && typeof el.closest === "function" ? el.closest(selector) : null;
    }

    function within(node, container) {
      return node === container || !!(container && typeof container.contains === "function"
        && container.contains(node));
    }

    function getSelection() {
      return window && typeof window.getSelection === "function" ? window.getSelection() : null;
    }

    function targetContext(selection) {
      if (!core || !selection || !selection.rangeCount || !selection.isCollapsed) return null;
      const range = selection.getRangeAt(0);
      if (!range || range.collapsed === false) return null;
      const editor = closest(range.startContainer, ".b-target-editor");
      if (!editor) return null;
      const line = closest(range.startContainer, ".b-target-line")
        || closest(range.startContainer, ".target-text");
      if (!line || !within(line, editor)) return null;
      if (editor.isConnected === false || line.isConnected === false) return null;
      return { range, editor, line };
    }

    function validRect(rect) {
      return !!(rect
        && Number.isFinite(Number(rect.left)) && Number.isFinite(Number(rect.right))
        && Number.isFinite(Number(rect.top)) && Number.isFinite(Number(rect.bottom)));
    }

    function rangeRect(range) {
      let rect = null;
      try {
        rect = range && typeof range.getBoundingClientRect === "function"
          ? range.getBoundingClientRect() : null;
      } catch (_) {}
      if (validRect(rect) && (Number(rect.width) > 0 || Number(rect.height) > 0)) return rect;
      try {
        const rects = range && typeof range.getClientRects === "function" ? range.getClientRects() : null;
        if (rects) {
          for (const item of Array.from(rects)) {
            if (validRect(item) && (Number(item.width) > 0 || Number(item.height) > 0)) return item;
          }
        }
      } catch (_) {}
      return null;
    }

    function caretRect(range, line) {
      const direct = rangeRect(range);
      if (direct) return direct;
      // Collapsed ranges can report a 0×0 rect (notably at the edge of a
      // contenteditable line). Probe the nearest character only for geometry;
      // never insert a probe node into the editor DOM.
      try {
        const probe = range.cloneRange();
        const node = probe.startContainer;
        let leftIsAfter = false;
        if (node && node.nodeType === 3) {
          const at = Number(probe.startOffset) || 0;
          if (at < node.nodeValue.length) probe.setEnd(node, at + 1);
          else if (at > 0) {
            probe.setStart(node, at - 1);
            leftIsAfter = true;
          }
        } else if (node && node.nodeType === 1) {
          const children = node.childNodes || [];
          const at = Math.max(0, Math.min(Number(probe.startOffset) || 0, children.length));
          const child = children[Math.min(at, children.length - 1)];
          if (child) probe.selectNodeContents(child);
          leftIsAfter = at >= children.length;
        }
        const probed = rangeRect(probe);
        if (probed) {
          const left = leftIsAfter ? probed.right : probed.left;
          return {
            left, right: left, top: probed.top, bottom: probed.bottom,
            width: 0, height: probed.height,
          };
        }
      } catch (_) {}
      let rect = null;
      try {
        rect = line && typeof line.getBoundingClientRect === "function"
          ? line.getBoundingClientRect() : null;
      } catch (_) {}
      return validRect(rect) ? rect : null;
    }

    function ensureGhost() {
      if (ghost && ghost.root && ghost.root.isConnected !== false) return ghost;
      if (!document || typeof document.createElement !== "function" || !document.body) return null;
      const root = document.createElement("div");
      root.id = "inlineAssistGhost";
      root.className = "inline-assist-ghost";
      root.hidden = true;
      root.setAttribute("aria-hidden", "true");
      const text = document.createElement("span");
      text.className = "inline-assist-text";
      const meta = document.createElement("span");
      meta.className = "inline-assist-meta";
      root.appendChild(text);
      root.appendChild(meta);
      document.body.appendChild(root);
      let preview = null;
      try {
        const bar = typeof document.querySelector === "function" ? document.querySelector(".statusbar") : null;
        preview = bar ? document.createElement("div") : null; if (preview) { preview.className = "inline-assist-preview"; preview.hidden = true; bar.appendChild(preview); }
      } catch (_) {}
      ghost = { root, text, meta, preview };
      return ghost;
    }

    function hide() {
      if (compositionTimer) {
        clearTimeout(compositionTimer);
        compositionTimer = 0;
      }
      cancelSentenceSchedule();
      active = null;
      if (ghost && ghost.root) {
        ghost.root.hidden = true;
        if (ghost.root.style) ghost.root.style.visibility = "";
      }
      if (ghost && ghost.preview) { ghost.preview.hidden = true; ghost.preview.textContent = ""; }
    }

    function ghostVisible() {
      return !!(ghost && ghost.root && ghost.root.hidden === false
        && (!ghost.root.style || ghost.root.style.visibility !== "hidden"));
    }

    function showGhost(candidate, rect) {
      const g = ensureGhost();
      if (!g) return false;
      const fullText = String(candidate.displayText || candidate.suffix || "");
      g.text.textContent = fullText;
      let meta = candidate.label || "建议";
      if (candidate.sourceLabel) meta += " · " + candidate.sourceLabel;
      if (candidate.reasonLabel) meta += " · " + candidate.reasonLabel;
      meta += (candidate.overwrite ? " · Tab 替换句尾 · Esc 关闭" : " · Tab 接受 · Esc 关闭");
      if (candidate.droppedTags) meta += " · 将跳过 " + candidate.droppedTags + " 个 Tag";
      g.meta.textContent = meta;
      g.root.className = "inline-assist-ghost";
      g.root.hidden = false;
      if (g.root.style) g.root.style.visibility = "hidden";
      let width = Number(g.root.offsetWidth) || 0;
      let height = Number(g.root.offsetHeight) || 0;
      const layout = window.SerapiInlineAssistV3Core;
      let pos = layout.placeGhost(rect, width, height, Number(window.innerWidth) || 0, Number(window.innerHeight) || 0);
      if (candidate.overwrite || layout.overlapsEditorText(document, pos.left, pos.top, width, height)) {
        if (g.preview) { g.preview.textContent = (candidate.overwrite ? "将替换句尾：" : "") + fullText; g.preview.hidden = false; }
        g.root.className = "inline-assist-ghost compact";
        g.text.textContent = "Tab 续写 · " + Array.from(fullText).length + " 字";
        width = Number(g.root.offsetWidth) || 0; height = Number(g.root.offsetHeight) || 0;
        pos = layout.placeGhost(rect, width, height, Number(window.innerWidth) || 0, Number(window.innerHeight) || 0);
        if (layout.overlapsEditorText(document, pos.left, pos.top, width, height)) {
          g.root.hidden = true;
          if (g.preview) { g.preview.hidden = true; g.preview.textContent = ""; }
          return false;
        }
      } else if (g.preview) {
        g.preview.hidden = true; g.preview.textContent = "";
      }
      if (g.root.style) {
        g.root.style.left = Math.round(pos.left) + "px";
        g.root.style.top = Math.round(pos.top) + "px";
        g.root.style.visibility = "visible";
      }
      return true;
    }

    function candidateFor(hits, source, fragment) {
      const prefix = core.termPrefixCandidate({ hits, source, fragment });
      const candidate = prefix || core.nearTermCandidate({ hits, source, fragment });
      if (!candidate) return null;
      const hit = (hits || []).find((item) => item && item.type === "TB"
        && String(item.tgt || "").replace(/\u200b/g, "") === String(candidate.targetText || ""));
      if (hit) {
        const name = String(hit.tbName || "").trim();
        if (name) candidate.sourceLabel = name;
      }
      candidate.reasonLabel = candidate.kind === "term-prefix"
        ? "前缀匹配" : "编辑距离 " + core.editDistance(candidate.targetText, candidate.fragment);
      return candidate;
    }

    function sentenceUnitsFor(seg, side) {
      if (!core || !deps.getRuns) return [];
      const lines = deps.getRuns(seg, side);
      return core.sentenceUnitsFromTokens(core.lineRunsToTokens(lines));
    }

    function savedTargetText(seg) {
      if (!seg || seg._virtual || seg._loading) return "";
      if (seg._dirty || seg._userEdited || seg._writeDiverged) return "";
      const tgt = String(seg.tgt || "");
      if (!tgt.trim()) return "";
      if (seg._serverTgt !== undefined && seg._serverTgt !== null
          && String(seg._serverTgt) !== tgt) return "";
      return tgt;
    }

    // Build an ephemeral, in-memory index from the rows already loaded in the
    // current document. It is never persisted and is rebuilt only for a new
    // entry into the target editor, not on every keystroke.
    function sentenceCandidateFor(seg, targetBefore, allowFull, tailInfo) {
      if (!core || !v2 || !deps.getSegments || !deps.getRuns) return null;
      if (v3Layer) {
        v3Layer.prepare();
        const v3candidate = v3Layer.candidateFor(seg, targetBefore, allowFull);
        if (v3candidate) {
          if (v3candidate.kind && v3candidate.kind.endsWith("continuation")
              && (v3candidate.hasTags || v3candidate.hasNewlines)) return null;
          if (v3candidate.kind === "sentence-v3-continuation") {
            const tail = tailInfo || { text: "", pure: true, range: null };
            if (tail.text) {
              const canReplace = v3candidate.targetCount === 1 && !v3candidate.hasTags
                && !v3candidate.hasNewlines && tail.pure && tail.range;
              if (!canReplace || tail.text === v3candidate.suffix) return null;
              v3candidate.overwrite = true;
              v3candidate.overwriteRange = tail.range;
              v3candidate.reasonLabel = (v3candidate.reasonLabel || "") + " · 替换句尾";
            }
          }
          return v3candidate;
        }
        if (v3Layer.getSnapshot()) return null;
      }
      const currentNo = Number(seg && seg.no);
      if (!Number.isFinite(currentNo)) return null;
      const currentSourceUnits = sentenceUnitsFor(seg, "src");
      if (!currentSourceUnits.length) return null;
      const sourceTexts = currentSourceUnits.map((unit) => unit.text);
      const cacheKey = `${segmentEntryKey(seg)}|${deps.getHitsEpoch ? deps.getHitsEpoch() : 0}|${sourceTexts.join("\u0001")}`;
      if (!sentenceIndexCache || sentenceIndexCache.key !== cacheKey) {
        const rows = [];
        const liveRows = deps.getSegments() || [];
        for (const row of liveRows) {
          if (!row || row._virtual || row._loading) continue;
          const rowNo = Number(row.no);
          if (!Number.isFinite(rowNo) || rowNo >= currentNo) continue;
          if (!savedTargetText(row)) continue;
          const sourceUnits = sentenceUnitsFor(row, "src");
          const targetUnits = sentenceUnitsFor(row, "tgt");
          if (!sourceUnits.length || sourceUnits.length !== targetUnits.length) continue;
          rows.push({
            no: rowNo,
            src: sourceUnits.map((unit) => unit.text).join("\n"),
            tgt: targetUnits.map((unit) => unit.text).join("\n"),
            targetUnits,
          });
        }
        sentenceIndexCache = {
          key: cacheKey,
          entries: v2.buildSentenceIndex({
            currentNo,
            sourceUnits: sourceTexts,
            rows,
            hits: deps.getHits ? deps.getHits() : [],
          }),
        };
      }
      const candidate = v2.pickSentenceCandidate({
        currentNo,
        sourceUnits: sourceTexts,
        targetBefore: String(targetBefore || ""),
        allowFull: allowFull !== false,
      }, sentenceIndexCache.entries);
      if (!candidate) return null;
      if (candidate.kind === "sentence-continuation") return candidate;
      let sourceTokens = null;
      if (candidate.kind === "sentence-reuse") {
        const targetUnit = candidate.row && candidate.row.targetUnits
          ? candidate.row.targetUnits[candidate.targetIndex] : null;
        sourceTokens = targetUnit && Array.isArray(targetUnit.tokens) ? targetUnit.tokens : null;
      } else if (candidate.kind === "tm-reuse" && candidate.hit) {
        const hit = candidate.hit;
        sourceTokens = Array.isArray(hit.tgtTokens) && hit.tgtTokens.length
          ? hit.tgtTokens
          : (Array.isArray(hit.tgtDetailTokens) && hit.tgtDetailTokens.length
            ? hit.tgtDetailTokens : [{ t: "text", v: String(hit.tgt || "") }]);
      }
      if (!Array.isArray(sourceTokens) || !sourceTokens.length) return null;
      let mapped = null;
      if (deps.mapTokensToSource) {
        try { mapped = deps.mapTokensToSource(seg, sourceTokens); } catch (_) { mapped = null; }
      }
      if (!mapped || !Array.isArray(mapped.tokens) || !mapped.tokens.length) return null;
      return {
        ...candidate,
        tokens: mapped.tokens,
        droppedTags: Number(mapped.dropped) || 0,
      };
    }

    function segmentEntryKey(seg) {
      const generation = deps.getDocumentGeneration ? deps.getDocumentGeneration() : 0;
      const id = seg ? (seg.key !== undefined && seg.key !== null ? seg.key : seg.no) : "";
      return String(generation) + "|" + String(id);
    }

    function scheduleSentenceEvaluation() {
      cancelSentenceSchedule();
      const run = function () {
        sentenceSchedule = 0;
        sentenceScheduleIsFrame = false;
        evaluateSentence();
      };
      if (window && typeof window.requestAnimationFrame === "function") {
        sentenceScheduleIsFrame = true;
        sentenceSchedule = window.requestAnimationFrame(run);
      } else {
        sentenceSchedule = setTimeout(run, 0);
      }
    }

    function cancelSentenceSchedule() {
      if (!sentenceSchedule) return;
      if (sentenceScheduleIsFrame && window && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(sentenceSchedule);
      } else clearTimeout(sentenceSchedule);
      sentenceSchedule = 0;
      sentenceScheduleIsFrame = false;
    }

    function evaluateSentence() {
      hide();
      if (!core) return null;
      if (deps.isComposing && deps.isComposing()) return null;
      const seg = deps.getCurrentSegment ? deps.getCurrentSegment() : null;
      if (!seg || seg.locked) return null;
      const context = targetContext(getSelection());
      if (!context) return null;
      if (!document || !document.activeElement || !within(document.activeElement, context.editor)) return null;
      const targetBefore = v2 ? v2.textBeforeCaret(context.range, context.line) : "";
      const tailInfo = v3Layer ? window.SerapiInlineAssistV3Core.sentenceTail(context.range, context.line, document) : null;
      const candidate = sentenceCandidateFor(seg, targetBefore, true, tailInfo);
      if (!candidate) return null;
      const rect = caretRect(context.range, context.line);
      if (!rect) return null;
      if (!showGhost(candidate, rect)) return null;
      active = {
        candidate,
        segment: seg,
        epoch: deps.getHitsEpoch ? deps.getHitsEpoch() : 0,
        editor: context.editor,
        line: context.line,
        startContainer: context.range.startContainer,
        startOffset: context.range.startOffset,
        overwriteRange: candidate.overwriteRange || null,
      };
      return candidate;
    }

    function afterEditorRender() {
      sentenceIndexCache = null;
      hide();
      const seg = deps.getCurrentSegment ? deps.getCurrentSegment() : null;
      if (v3Layer && seg) v3Layer.refreshRow(seg);
      const key = segmentEntryKey(seg);
      if (key !== sentenceEntryKey) {
        sentenceEntryKey = key;
        scheduleSentenceEvaluation();
      }
    }

    function onFocusIn(event) {
      if (!event || !closest(event.target, ".b-target-editor")) return;
      sentenceIndexCache = null;
      hide();
      sentenceEntryKey = segmentEntryKey(deps.getCurrentSegment ? deps.getCurrentSegment() : null);
      scheduleSentenceEvaluation();
    }

    function evaluate() {
      hide();
      if (!core) return null;
      if (deps.isComposing && deps.isComposing()) return null;
      const seg = deps.getCurrentSegment ? deps.getCurrentSegment() : null;
      if (!seg || seg.locked) return null;
      const context = targetContext(getSelection());
      if (!context) return null;
      const fragment = core.fragmentBeforeCaret(context.range, context.line);
      if (!fragment) return null;
      const hits = deps.getHits ? deps.getHits() : [];
      let candidate = candidateFor(hits, seg.src, fragment);
      if (!candidate && v2) {
        const targetBefore = v2.textBeforeCaret(context.range, context.line);
        const tailInfo = v3Layer ? window.SerapiInlineAssistV3Core.sentenceTail(context.range, context.line, document) : null;
        candidate = sentenceCandidateFor(seg, targetBefore, false, tailInfo);
      }
      if (!candidate) return null;
      const rect = caretRect(context.range, context.line);
      if (!rect) return null;
      if (!showGhost(candidate, rect)) return null;
      active = {
        candidate,
        segment: seg,
        epoch: deps.getHitsEpoch ? deps.getHitsEpoch() : 0,
        editor: context.editor,
        line: context.line,
        startContainer: context.range.startContainer,
        startOffset: context.range.startOffset,
        overwriteRange: candidate.overwriteRange || null,
      };
      return candidate;
    }

    function sameCaret(selection) {
      if (!active) return false;
      if (!selection || !selection.rangeCount || !selection.isCollapsed) return false;
      const range = selection.getRangeAt(0);
      return !!range && range.startContainer === active.startContainer
        && range.startOffset === active.startOffset;
    }

    function activeIsValid(state = active, requireVisible = true) {
      if (!state || !core) return false;
      if (requireVisible && !ghostVisible()) return false;
      if (deps.isComposing && deps.isComposing()) return false;
      const seg = deps.getCurrentSegment ? deps.getCurrentSegment() : null;
      if (!seg || seg !== state.segment || seg.locked) return false;
      if (state.editor.isConnected === false || state.line.isConnected === false) return false;
      const selection = getSelection();
      if (!state || !selection || !selection.rangeCount || !selection.isCollapsed) return false;
      const range = selection.getRangeAt(0);
      if (!range || range.startContainer !== state.startContainer || range.startOffset !== state.startOffset) return false;
      if (closest(range.startContainer, ".b-target-editor") !== state.editor) return false;
      const epoch = deps.getHitsEpoch ? deps.getHitsEpoch() : 0;
      if (epoch !== state.epoch) return false;
      if (["sentence-reuse", "sentence-continuation", "tm-reuse", "tm-continuation",
        "sentence-v3-reuse", "sentence-v3-continuation"].includes(state.candidate.kind)) {
        const targetBefore = v2 ? v2.textBeforeCaret(range, state.line) : "";
        const tailInfo = v3Layer ? window.SerapiInlineAssistV3Core.sentenceTail(range, state.line, document) : null;
        const fresh = sentenceCandidateFor(seg, targetBefore, true, tailInfo);
        return !!fresh && fresh.kind === state.candidate.kind
          && fresh.targetText === state.candidate.targetText
          && fresh.suffix === state.candidate.suffix
          && fresh.rowNo === state.candidate.rowNo
          && fresh.rowKey === state.candidate.rowKey
          && fresh.entryKey === state.candidate.entryKey
          && !!fresh.overwrite === !!state.candidate.overwrite
          && fresh.sourceIndex === state.candidate.sourceIndex
          && fresh.targetIndex === state.candidate.targetIndex
          && fresh.hitIndex === state.candidate.hitIndex
          && fresh.droppedTags === state.candidate.droppedTags
          && JSON.stringify(fresh.tokens || null) === JSON.stringify(state.candidate.tokens || null);
      }
      const fragment = core.fragmentBeforeCaret(range, state.line);
      if (fragment !== state.candidate.fragment) return false;
      const fresh = candidateFor(deps.getHits ? deps.getHits() : [], seg.src, fragment);
      return !!fresh && fresh.kind === state.candidate.kind
        && fresh.targetText === state.candidate.targetText
        && fresh.fragment === state.candidate.fragment
        && fresh.suffix === state.candidate.suffix;
    }

    async function handleKeydown(event) {
      if (!event) return;
      cancelSentenceSchedule();
      if (!active) return;
      if (event.isComposing || (deps.isComposing && deps.isComposing())) {
        hide();
        return;
      }
      const pure = !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey;
      if (event.key === "Tab" && pure) {
        if (!activeIsValid()) {
          hide();
          return;
        }
        const candidate = active.candidate;
        const expectedActive = active;
        const overwriteRange = active.overwriteRange || candidate.overwriteRange || null;
        const expectedSegment = active.segment;
        const expectedContainer = active.startContainer;
        const expectedOffset = active.startOffset;
        if (candidate.requiresVerify && v3Layer) {
          if (event.preventDefault) event.preventDefault();
          hide();
          const verified = await v3Layer.verifyCandidate(candidate);
          if (!verified || !verified.ok) {
            if (deps.toast && verified && (verified.changed || verified.stale)) {
              deps.toast("句级候选来源已变化，已取消建议");
            }
            return;
          }
          // The verify await can yield while the caret/prefix/epoch/lock/composing
          // state changes. Re-evaluate the complete acceptance context and do
          // not let this already-consumed Tab insert into a new state.
          if (active || !activeIsValid(expectedActive, false)) return;
          const nowSeg = deps.getCurrentSegment ? deps.getCurrentSegment() : null;
          const nowSelection = getSelection();
          if (nowSeg !== expectedSegment || !nowSelection || !nowSelection.rangeCount
              || !nowSelection.isCollapsed) return;
          const nowRange = nowSelection.getRangeAt(0);
          if (nowRange.startContainer !== expectedContainer || nowRange.startOffset !== expectedOffset) return;
        }
        if (candidate.kind === "sentence-reuse" || candidate.kind === "tm-reuse"
            || candidate.kind === "sentence-v3-reuse") {
          if (event.preventDefault) event.preventDefault();
          hide();
          if (deps.rememberTargetSelection) deps.rememberTargetSelection();
          const inserted = deps.insertTokenFragmentAtTarget
            ? deps.insertTokenFragmentAtTarget(candidate.tokens) : false;
          if (inserted && candidate.droppedTags && deps.toast) {
            deps.toast("已插入" + (candidate.label || "句级复用") + "，跳过 "
              + candidate.droppedTags + " 个无法映射的 Tag");
          }
          return;
        }
        if (candidate.kind === "term-correct") {
          const selection = getSelection();
          const live = selection && selection.rangeCount ? selection.getRangeAt(0) : null;
          const start = live && core.fragmentSelectionStart(live, active.line, candidate.fragment);
          if (!start || !document || typeof document.createRange !== "function") {
            hide();
            return;
          }
          const replacement = document.createRange();
          replacement.setStart(start.startContainer, start.startOffset);
          replacement.setEnd(live.startContainer, live.startOffset);
          if (event.preventDefault) event.preventDefault();
          hide();
          selection.removeAllRanges();
          selection.addRange(replacement);
          if (deps.rememberTargetSelection) deps.rememberTargetSelection();
          if (deps.insertTextAtTarget) deps.insertTextAtTarget(candidate.targetText);
          return;
        }
        if (candidate.overwrite && overwriteRange) {
          if (event.preventDefault) event.preventDefault();
          hide();
          const selection = getSelection();
          if (!selection) return;
          selection.removeAllRanges();
          selection.addRange(overwriteRange);
          if (deps.rememberTargetSelection) deps.rememberTargetSelection();
          if (deps.insertTextAtTarget) deps.insertTextAtTarget(candidate.suffix);
          return;
        }
        const suffix = candidate.suffix;
        if (event.preventDefault) event.preventDefault();
        hide();
        if (deps.rememberTargetSelection) deps.rememberTargetSelection();
        if (deps.insertTextAtTarget) deps.insertTextAtTarget(suffix);
        return;
      }
      if (event.key === "Escape") {
        if (event.preventDefault) event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
        hide();
        return;
      }
      hide();
    }

    function onInput(event) {
      if (event && event.isComposing) {
        hide();
        return;
      }
      if (deps.isComposing && deps.isComposing()) {
        hide();
        return;
      }
      evaluate();
    }

    function onCompositionEnd() {
      if (compositionTimer) clearTimeout(compositionTimer);
      compositionTimer = setTimeout(function () {
        compositionTimer = 0;
        evaluate();
      }, 0);
    }

    function onSelectionChange() {
      if (!active) return;
      if (!sameCaret(getSelection())) hide();
    }

    function invalidate() {
      sentenceIndexCache = null;
      hide();
    }

    function refreshRow(seg) {
      return v3Layer ? v3Layer.refreshRow(seg) : false;
    }

    function invalidateDocument() {
      if (v3Layer) v3Layer.invalidate();
      sentenceIndexCache = null;
      hide();
    }

    if (document && typeof document.addEventListener === "function") {
      document.addEventListener("input", onInput);
      document.addEventListener("compositionstart", hide, true);
      document.addEventListener("compositionend", onCompositionEnd);
      document.addEventListener("selectionchange", onSelectionChange);
      document.addEventListener("keydown", handleKeydown);
      document.addEventListener("pointerdown", hide, true);
      document.addEventListener("focusout", hide, true);
      document.addEventListener("focusin", onFocusIn);
      document.addEventListener("scroll", hide, true);
    }
    if (window && typeof window.addEventListener === "function") {
      window.addEventListener("scroll", hide, true);
      window.addEventListener("resize", hide);
      window.addEventListener("blur", hide);
    }

    return {
      evaluate,
      evaluateSentence,
      hide,
      invalidate,
      invalidateDocument,
      refreshRow,
      afterEditorRender,
      handleKeydown,
      getCandidate: () => active && active.candidate,
      isVisible: () => !!(active && ghost && ghost.root && !ghost.root.hidden),
    };
  }

  window.SerapiInlineAssist = { create };
})();
