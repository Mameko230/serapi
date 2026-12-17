/* Inline assist v2 pure decision helpers: context, sentence prefix and exact TM. */
(function () {
  if (window.SerapiInlineAssistV2) return;
  const core = window.SerapiInlineAssistCore;
  const TERMINAL = new Set(["。", "！", "？", ".", "!", "?"]);

  function clean(value) {
    return String(value == null ? "" : value).replace(/\u200b/g, "");
  }

  function sentencePrefixState(value) {
    const chars = Array.from(String(value == null ? "" : value));
    let boundary = 0;
    for (let i = 0; i < chars.length; i += 1) {
      const ch = chars[i];
      if (ch === "\n" || ch === "\r") {
        boundary = i + 1;
        continue;
      }
      if (!TERMINAL.has(ch)) continue;
      let end = i;
      while (end + 1 < chars.length && TERMINAL.has(chars[end + 1])) end += 1;
      boundary = end + 1;
      i = end;
    }
    const before = chars.slice(0, boundary).join("");
    return {
      prefix: chars.slice(boundary).join(""),
      completed: boundary ? core.splitSentences(before).length : 0,
      boundary,
    };
  }

  function textBeforeCaret(range, line) {
    if (!range || !line || !line.childNodes) return "";
    let out = "";
    let stopped = false;

    function walk(node) {
      if (stopped || !node) return;
      if (node === range.startContainer) {
        if (node.nodeType === 3) {
          const value = String(node.nodeValue || "");
          const offset = Math.max(0, Math.min(Number(range.startOffset) || 0, value.length));
          out += clean(value.slice(0, offset));
          stopped = true;
          return;
        }
        if (node.nodeType === 1) {
          const children = Array.from(node.childNodes || []);
          const count = Math.max(0, Math.min(Number(range.startOffset) || 0, children.length));
          for (let i = 0; i < count && !stopped; i += 1) walk(children[i]);
          stopped = true;
          return;
        }
        stopped = true;
        return;
      }
      if (node.nodeType === 3) {
        out += clean(node.nodeValue);
        return;
      }
      if (node.nodeType !== 1) return;
      const isTag = node.classList && typeof node.classList.contains === "function"
        && node.classList.contains("tag-pill");
      if (node.tagName === "BR" || isTag) {
        // A Tag is opaque: any prefix crossing it must not match plain text.
        out += node.tagName === "BR" ? "\n" : "\uFFFC";
        return;
      }
      for (const child of Array.from(node.childNodes || [])) {
        walk(child);
        if (stopped) break;
      }
    }

    walk(line);
    return stopped ? out : "";
  }

  function oldRowCandidate(input, sourceUnit, index) {
    let best = null;
    for (const row of input.rows || []) {
      if (!row) continue;
      const rowNo = Number(row.no);
      if (!Number.isFinite(rowNo) || rowNo >= input.currentNo) continue;
      const paired = core.pairSentenceUnits(row.src, row.tgt);
      if (!paired) continue;
      for (let targetIndex = 0; targetIndex < paired.source.length; targetIndex += 1) {
        if (core.normalizeSentence(paired.source[targetIndex]) !== core.normalizeSentence(sourceUnit)) continue;
        const target = String(paired.target[targetIndex] || "");
        if (!target.trim()) continue;
        const unit = row.targetUnits && row.targetUnits[targetIndex];
        const unitHasTags = !!(unit && Array.isArray(unit.tokens)
          && unit.tokens.some((token) => token && token.t === "tag"));
        const candidate = {
          kind: "sentence-reuse",
          label: "句级复用",
          sourceText: sourceUnit,
          targetText: target,
          displayText: target,
          suffix: target,
          sourceIndex: index,
          targetIndex,
          rowNo,
          row,
          hasTags: !!(row.hasTags || row.targetHasTags || unitHasTags),
          sourceLabel: "同文档 #" + rowNo,
          reasonLabel: "完全一致",
        };
        if (!best || rowNo > best.rowNo || (rowNo === best.rowNo && targetIndex < best.targetIndex)) best = candidate;
      }
    }
    return best;
  }

  function exactTmCandidate(input, sourceUnit, index) {
    const wanted = core.normalizeSentence(sourceUnit);
    const hits = input.hits || [];
    for (let i = 0; i < hits.length; i += 1) {
      const hit = hits[i];
      if (!hit || hit.type !== "TM") continue;
      const target = String(hit.tgt || "");
      if (!target.trim()) continue;
      if (core.normalizeSentence(hit.src) !== wanted) continue;
      const sourceLabel = String(hit.res || hit.tmName || "TM");
      const rate = String(hit.rate || "").trim();
      return {
        kind: "tm-reuse",
        label: "TM 精确命中",
        sourceText: sourceUnit,
        targetText: target,
        displayText: target,
        suffix: target,
        sourceIndex: index,
        hitIndex: i,
        hit,
        sourceLabel,
        reasonLabel: "完全一致" + (rate ? " · 命中率 " + rate : ""),
      };
    }
    return null;
  }

  function asContinuation(candidate, prefix) {
    if (!candidate || candidate.hasTags) return null;
    const target = String(candidate.targetText || "");
    if (!prefix || target.length <= prefix.length || !target.startsWith(prefix)) return null;
    return {
      ...candidate,
      kind: "sentence-continuation",
      label: "句级续写",
      suffix: target.slice(prefix.length),
      displayText: target.slice(prefix.length),
      reasonLabel: "前缀匹配",
    };
  }

  function sourceUnitsOf(input) {
    return Array.isArray(input.sourceUnits)
      ? input.sourceUnits.map((unit) => String(unit || ""))
      : core.splitSentences(input.sourceText || "");
  }

  function buildSentenceIndex(input) {
    if (!core || !input) return [];
    const sourceUnits = sourceUnitsOf(input);
    return sourceUnits.map((sourceUnit, index) => ({
      index,
      sourceUnit,
      old: oldRowCandidate(input, sourceUnit, index),
      tm: exactTmCandidate(input, sourceUnit, index),
    }));
  }

  function pickSentenceCandidate(input, preparedIndex) {
    if (!core || !input) return null;
    const sourceUnits = sourceUnitsOf(input);
    if (!sourceUnits.length) return null;
    const state = sentencePrefixState(input.targetBefore);
    const index = state.completed;
    if (index < 0 || index >= sourceUnits.length) return null;
    const prefix = state.prefix;
    const allowFull = input.allowFull !== false;
    const indexed = Array.isArray(preparedIndex) && preparedIndex[index]
      ? preparedIndex[index] : null;
    const oldCandidate = indexed ? indexed.old : oldRowCandidate(input, sourceUnits[index], index);
    const tmCandidate = indexed ? indexed.tm : exactTmCandidate(input, sourceUnits[index], index);

    if (prefix) {
      const continuation = asContinuation(oldCandidate, prefix);
      if (continuation) return continuation;
      return asContinuation(tmCandidate, prefix);
    }

    if (!allowFull) return null;
    // An empty target in a multi-sentence segment does not identify which
    // source sentence the caret is on. Only a completed previous target
    // sentence (or a one-sentence segment) makes proactive reuse unambiguous.
    if (index === 0 && sourceUnits.length > 1) return null;
    return oldCandidate || tmCandidate;
  }

  window.SerapiInlineAssistV2 = {
    sentencePrefixState,
    textBeforeCaret,
    buildSentenceIndex,
    pickSentenceCandidate,
  };
})();
