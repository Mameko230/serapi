/* Pure row/run projection helpers. DOM-free and rule-injected. */
(function () {
  if (window.SerapiRowCore) return;

  function tokensToRuns(tokens, isNewline) {
    const lines = [[]];
    for (const token of tokens || []) {
      if (!token || typeof token !== "object") continue;
      if (token.t === "newline") { lines.push([]); continue; }
      if (token.t === "text") {
        const value = String(token.v || "");
        if (!value) continue;
        const current = lines[lines.length - 1];
        const last = current[current.length - 1];
        if (last && last.t === "text") last.v += value;
        else current.push({ t: "text", v: value });
      } else if (token.t === "tag") {
        const display = token.display;
        const label = String((display && display.text) || (typeof display === "string" ? display : "")
          || token.label || token.name || "tag");
        const name = String(token.name || (token.attrs && token.attrs.name) || "");
        if (isNewline(name, label, token)) { lines.push([]); continue; }
        lines[lines.length - 1].push({ t: "tag", label, name, token });
      }
    }
    return lines.length ? lines : [[]];
  }

  function rawTokens(runs) {
    const tokens = [];
    const append = (run) => {
      if (!run) return;
      if (run.t === "text") tokens.push({ t: "text", v: String(run.v || "") });
      else if (run.t === "tag" && run.token) tokens.push(run.token);
      else if (run.t === "newline") tokens.push(run.token || { t: "newline" });
    };
    if (Array.isArray(runs) && Array.isArray(runs[0])) {
      runs.forEach((line, index) => {
        if (index) tokens.push({ t: "newline" });
        (line || []).forEach(append);
      });
    } else (runs || []).forEach(append);
    return tokens;
  }

  // Engine rowStatuses takes rowIds, not row numbers. Virtual placeholders have
  // no key and must not be turned into ids for every row of a 2,150-row
  // scaffold (that made refreshVisibleStatuses query all rows).
  function rowId(seg) {
    if (!seg) return null;
    const raw = seg.key;
    const key = Number(raw);
    if (raw !== null && raw !== undefined && String(raw).trim() !== ""
        && Number.isFinite(key) && key >= 0) return key;
    if (seg._virtual || seg._loading) return null;
    const no = Number(seg.no);
    return Number.isFinite(no) && no > 0 ? no - 1 : null;
  }

  function lineTexts(lines) {
    return (lines || []).map((line) => (line || []).map((run) => {
      if (!run) return "";
      if (run.t === "text") return String(run.v || "");
      return String(run.label || run.name || "");
    }).join(""));
  }

  window.SerapiRowCore = { tokensToRuns, rawTokens, lineTexts, rowId };
})();
