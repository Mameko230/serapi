// Pure normalization for Engine/list row data: some paths return a flat run
// array for one-line rows, while the editor always consumes per-line arrays.
(function () {
  if (window.SerapiRuns) return;
  function toLines(runs) {
    if (!Array.isArray(runs) || !runs.length) return [[]];
    if (Array.isArray(runs[0])) return runs;
    const lines = [[]];
    for (const run of runs) {
      if (!run || typeof run !== 'object') continue;
      if (run.t === 'newline') { lines.push([]); continue; }
      lines[lines.length - 1].push(run);
    }
    return lines.length ? lines : [[]];
  }
  function tagLabel(run, token) {
    const raw = run && (run.label || run.displayText
      || (run.display && typeof run.display === "object" ? run.display.text : run.display)
      || (token && (token.label || token.displayText
        || (token.display && typeof token.display === "object" ? token.display.text : token.display)))
      || run.name || (token && token.name) || "");
    return String(raw || "");
  }

  function cloneValue(value) {
    try { return JSON.parse(JSON.stringify(value)); } catch (_) { return {}; }
  }

  // Ctrl+Shift+S copies the source projection, including Tag identity, into the
  // target. Keep the wrapper shape consumed by renderRuns: {t, name, label, token}.
  function copySource(srcRuns) {
    const lines = toLines(srcRuns).map((line) => (Array.isArray(line) ? line : []).map((run) => {
      if (!run || typeof run !== "object") return null;
      if (run.t === "tag") {
        const token = cloneValue(run.token || run);
        return {
          t: "tag",
          name: String(run.name || token.name || ""),
          label: tagLabel(run, token),
          token,
        };
      }
      if (run.t === "text") return { t: "text", v: String(run.v == null ? (run.text || "") : run.v) };
      return null;
    }).filter(Boolean));
    const textLines = lines.map((line) => line
      .filter((run) => run && run.t === "text").map((run) => run.v).join(""));
    return { lines: textLines, runs: lines.length ? lines : [[]], text: textLines.join(" ") };
  }

  window.SerapiRuns = { toLines, copySource };
})();
