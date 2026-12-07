/* QA focus/highlight: row current state + CSS Custom Highlight ranges. */
(function () {
  if (window.SerapiQaFocus) return;

  function create(deps) {
    const document = deps.document;
    const $ = deps.$;
    const $$ = deps.$$;
    const state = deps.state;
    const getSegments = deps.getSegments;
    const selectQaIssues = deps.selectQaIssues;
    const getQuoteIssues = deps.getQuoteIssues;
    const getFocus = deps.getFocus;
    const setFocus = deps.setFocus;

    function clearHighlight() {
      try {
        if (window.CSS && CSS.highlights) {
          CSS.highlights.delete("qa-focus");
          CSS.highlights.delete("qa-source-focus");
        }
      } catch (_) {}
      document.body.classList.remove("qa-focus-mode");
      document.querySelectorAll("#codePane .code-row.qa-focus, #codePane .code-row.qa-row, #codePane .b-target-line.qa-focus, #codePane .b-target-line.qa-row").forEach((row) => {
        row.classList.remove("qa-focus", "qa-row");
      });
    }

    function rangesForMatch(root, needle) {
      const query = String(needle || "");
      if (!root || !query) return [];
      const nodes = [];
      let joined = "";
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (parent && parent.closest(".tag-pill")) return NodeFilter.FILTER_REJECT;
          return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        },
      });
      while (walker.nextNode()) {
        const node = walker.currentNode;
        nodes.push({ node, start: joined.length });
        joined += String(node.nodeValue || "");
      }
      let at = joined.indexOf(query);
      if (at < 0) at = joined.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
      if (at < 0) return [];
      const end = at + query.length;
      const ranges = [];
      for (const entry of nodes) {
        const nodeEnd = entry.start + entry.node.nodeValue.length;
        if (nodeEnd <= at || entry.start >= end) continue;
        const range = document.createRange();
        range.setStart(entry.node, Math.max(0, at - entry.start));
        range.setEnd(entry.node, Math.min(entry.node.nodeValue.length, end - entry.start));
        ranges.push(range);
      }
      return ranges;
    }

    function apply() {
      const focus = getFocus();
      const current = getSegments()[state.current];
      clearHighlight();
      if (!current || !focus || Number(focus.no) !== Number(current.no)) return;
      const row = $("#codePane").querySelector(`.code-row[data-line="${Number(focus.line)}"]`);
      const target = $("#codePane").querySelector(`.b-target-line[data-line="${Number(focus.line)}"]`);
      if (!row && !target) return;
      $$("#codePane .code-row.current, #codePane .b-target-line.current").forEach((other) => other.classList.remove("current"));
      if (row) row.classList.add("current", "qa-focus");
      if (target) target.classList.add("current", "qa-focus");
      const source = row && row.querySelector(".source-text");
      const side = focus.side === "source" ? "source" : (focus.side === "target" ? "target" : "");
      const primary = side === "source" ? source : target;
      const secondary = side === "source" ? target : source;
      let ranges = primary ? rangesForMatch(primary, focus.match) : [];
      let highlightName = side === "source" ? "qa-source-focus" : "qa-focus";
      if (!ranges.length && secondary) {
        ranges = rangesForMatch(secondary, focus.match);
        highlightName = side === "source" ? "qa-focus" : "qa-source-focus";
      }
      document.body.classList.add("qa-focus-mode");
      if (window.CSS && CSS.highlights && typeof Highlight !== "undefined") {
        try {
          if (ranges.length) CSS.highlights.set(highlightName, new Highlight(...ranges));
        } catch (_) {}
      }
    }

    function focus(index) {
      const qaIssues = selectQaIssues();
      const quoteIssues = getQuoteIssues();
      const q = index < qaIssues.length ? qaIssues[index] : quoteIssues[index - qaIssues.length];
      if (!q) return;
      const current = getSegments()[state.current];
      if (!current) return;
      const next = {
        no: Number(current.no),
        index: Number(index),
        line: Math.max(0, Number(q.line) || 0),
        match: String(q.match || ""),
        side: String(q.side || (q.ruleKey === "terms" || q.ruleKey === "digits" ? "source" : "")),
      };
      setFocus(next);
      state.currentLine = next.line;
      apply();
      const row = $("#codePane").querySelector(`.code-row[data-line="${next.line}"]`);
      const target = $("#codePane").querySelector(`.b-target-line[data-line="${next.line}"]`);
      const scrollTo = target || row;
      if (scrollTo) scrollTo.scrollIntoView({ block: "center", behavior: "smooth" });
      $("#statusNote").textContent = `QA · ${q.rule} · 第 ${current.no} 段`;
    }

    return { clearHighlight, rangesForMatch, apply, focus };
  }

  window.SerapiQaFocus = { create };
})();
