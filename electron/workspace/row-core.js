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

  function lineTexts(lines) {
    return (lines || []).map((line) => (line || []).map((run) => {
      if (!run) return "";
      if (run.t === "text") return String(run.v || "");
      return String(run.label || run.name || "");
    }).join(""));
  }

  window.SerapiRowCore = { tokensToRuns, lineTexts };
})();
