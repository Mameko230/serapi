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

  window.SerapiHitsCore = { visibleHits, hitIdentity, hitDomKey, hitTagStats, hitTokenLabel };
})();
