/* Pure hit model helpers: identity, sorting, and Tag stats. No DOM/state. */
(function () {
  if (window.SerapiHitsCore) return;

  function visibleHits(hits, filter, order) {
    const list = filter === "all"
      ? (Array.isArray(hits) ? hits.slice() : [])
      : (Array.isArray(hits) ? hits.filter((hit) => hit && hit.type === filter) : []);
    const wanted = order === "tb" ? "TB" : "TM";
    return list.sort((a, b) => {
      const ar = a && a.type === wanted ? 0 : 1;
      const br = b && b.type === wanted ? 0 : 1;
      return ar - br;
    });
  }

  function hitIdentity(hit) {
    if (!hit) return "";
    const parts = [
      String(hit.type || ""), String(hit.res || ""), String(hit.doc || ""),
      String(hit.rowNo || ""), String(hit.src || ""),
    ];
    // E282: AR（自动替换建议）行的 tgt 由当前段译文推导，用户每输入一个字符
    // tgt 都会变；纳入身份会让每次刷新都视为“新行”而整行重建（面板闪烁）。
    // AR 行身份不含 tgt，文本变化走 updateRows 原位更新。
    if (hit.type !== "AR") parts.push(String(hit.tgt || ""));
    return parts.join("\u0001");
  }

  function hitDomKey(hit) {
    const value = hitIdentity(hit);
    let hash = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  }

  function hitTagStats(hit, isNewline) {
    const tokens = hit && Array.isArray(hit.tgtTokens) ? hit.tgtTokens : [];
    let tags = 0;
    let newlines = 0;
    for (const token of tokens) {
      if (!token) continue;
      if (token.t === "newline") { newlines += 1; continue; }
      if (token.t !== "tag") continue;
      const name = String(token.name || (token.attrs && token.attrs.name) || "");
      const display = String(token.display || (token.attrs && token.attrs.displayText) || "");
      if (isNewline(name, display)) newlines += 1;
      else tags += 1;
    }
    return { tags, newlines };
  }

  function hitTokenLabel(token) {
    if (!token) return "tag";
    const display = token.display;
    return String((display && display.text) || (typeof display === "string" ? display : "")
      || token.label || token.name || (token.attrs && token.attrs.name) || "tag");
  }

  function normalizeTmJumpText(value) {
    return String(value || "").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\s+/g, " ").trim();
  }

  function tmJumpTextCandidates(...values) {
    const out = [];
    for (const value of values) {
      const list = Array.isArray(value) ? value : [value];
      for (const item of list) {
        const text = normalizeTmJumpText(item);
        if (text && !out.includes(text)) out.push(text);
      }
    }
    return out;
  }

  // Same-document TM lookup is source-text driven. The target may legitimately
  // differ from the old translation in memory; require it only as a tie-break.
  // `ignoreWhitespace` is the second chance for line-break projection: memoQ's
  // hit display may elide spaces that the workspace's srcLines join inserts.
  function tmJumpMatchScore(seg, wantedSrc, wantedTgt, ignoreWhitespace) {
    if (!seg || seg._virtual) return 0;
    const compact = ignoreWhitespace === true;
    const key = (value) => compact ? value.replace(/\s+/g, "") : value;
    const src = key(normalizeTmJumpText(seg.src));
    const tgt = key(normalizeTmJumpText(seg.tgt));
    const sources = tmJumpTextCandidates(wantedSrc).map(key);
    const targets = tmJumpTextCandidates(wantedTgt).map(key);
    if (sources.length) return sources.includes(src) ? (targets.includes(tgt) ? 3 : 2) : 0;
    return targets.includes(tgt) ? 1 : 0;
  }

  function tmJumpPick(rows, wantedSrc, wantedTgt, explicitNo, ignoreWhitespace) {
    let best = null;
    let bestScore = 0;
    let bestExplicit = false;
    for (const seg of rows || []) {
      const score = tmJumpMatchScore(seg, wantedSrc, wantedTgt, ignoreWhitespace);
      if (!score) continue;
      const explicit = !!explicitNo && Number(seg.no) === explicitNo;
      if (score > bestScore || (score === bestScore && explicit && !bestExplicit)) {
        best = seg;
        bestScore = score;
        bestExplicit = explicit;
      }
    }
    return best;
  }

  // E403: a loaded-window match on the current row is not conclusive when
  // another same-source row may sit outside that window. Search the full
  // corpus before saying the TM result is the current row.
  function tmJumpNeedsFullSearch(picked, currentNo, explicitNo) {
    if (!picked || Number(picked.no) === Number(currentNo)) return true;
    // A best-scoring loaded-window row can still be the wrong one when the
    // server supplied an explicit target row outside the loaded window.
    return !!(explicitNo && Number(picked.no) !== Number(explicitNo));
  }

  window.SerapiHitsCore = {
    visibleHits, hitIdentity, hitDomKey, hitTagStats, hitTokenLabel,
    normalizeTmJumpText, tmJumpTextCandidates, tmJumpMatchScore, tmJumpPick, tmJumpNeedsFullSearch,
  };
})();
