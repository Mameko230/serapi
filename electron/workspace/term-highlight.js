/* Term highlight ranges: CSS Custom Highlight state + incremental roots. */
(function () {
  if (window.SerapiTermHighlight) return;

  function create(deps) {
    const document = deps.document;
    const selectHits = deps.selectHits;
    const scheduleHighlightView = deps.scheduleHighlightView;
    const RangeCtor = deps.Range || window.Range;
    const HighlightCtor = deps.Highlight || window.Highlight;

    let sourceRanges = [];
    let targetRanges = [];
    let allRanges = [];
    let sourceTerms = [];
    let targetTerms = [];
    let srcMap = new Map();
    let tgtMap = new Map();
    let srcHighlight = null;
    let tgtHighlight = null;
    let initialized = false;
    let timer = null;
    const pending = { force: false, targetOnly: false, roots: new Map() };

    function termsForSide(side) {
      const terms = [];
      for (const hit of selectHits()) {
        if (!hit || hit.type !== "TB") continue;
        const value = side === "src" ? hit.src : hit.tgt;
        const term = String(value || "").trim();
        if (term.length >= 2 && !terms.includes(term)) terms.push(term);
      }
      return terms.sort((a, b) => b.length - a.length).slice(0, 80);
    }

    function terms() {
      const result = [];
      for (const side of ["src", "tgt"]) {
        for (const term of termsForSide(side)) {
          if (!result.includes(term)) result.push(term);
        }
      }
      return result.sort((a, b) => b.length - a.length).slice(0, 80);
    }

    function sideName(side) {
      return side === "src" ? "serapi-term-src" : "serapi-term-tgt";
    }

    function highlightObject(side) {
      let highlight = side === "src" ? srcHighlight : tgtHighlight;
      if (!highlight) {
        highlight = new HighlightCtor();
        if (side === "src") srcHighlight = highlight;
        else tgtHighlight = highlight;
      }
      const name = sideName(side);
      if (CSS.highlights.get(name) !== highlight) CSS.highlights.set(name, highlight);
      return highlight;
    }

    function mapFor(side) { return side === "src" ? srcMap : tgtMap; }

    function roots(side) {
      return Array.from(document.querySelectorAll(
        side === "src" ? "#codePane .source-text" : "#codePane .target-text"));
    }

    function sameRangeList(left, right) {
      if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
      for (let i = 0; i < left.length; i += 1) {
        const a = left[i];
        const b = right[i];
        if (!a || !b || a.startContainer !== b.startContainer || a.startOffset !== b.startOffset
            || a.endContainer !== b.endContainer || a.endOffset !== b.endOffset) return false;
      }
      return true;
    }

    function refreshIndex() {
      sourceRanges = [];
      for (const ranges of srcMap.values()) sourceRanges.push(...ranges);
      targetRanges = [];
      for (const ranges of tgtMap.values()) targetRanges.push(...ranges);
      allRanges = sourceRanges.concat(targetRanges);
    }

    function rangesIn(root, list, out) {
      if (!root) return;
      // Terms can cross text-node boundaries: a leading symbol and a Latin
      // token may be rendered as separate nodes (e.g. "@" + .font-latin).
      // Flatten text-node offsets, keep a placeholder for Tag pills so a term
      // can never match across a Tag, then map hits back to DOM ranges.
      const entries = [];
      let flat = "";
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) { return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; },
      });
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const parent = node.parentElement;
        if (parent && parent.closest(".tag-pill")) { flat += "\uFFFC"; continue; }
        const text = String(node.nodeValue || "");
        const start = flat.length;
        flat += text;
        entries.push({ node, start, end: flat.length });
      }
      if (!entries.length) return;
      const lowerFlat = flat.toLocaleLowerCase();
      const entryAt = (offset, isEnd) => {
        for (const entry of entries) {
          if (isEnd ? (offset > entry.start && offset <= entry.end)
            : (offset >= entry.start && offset < entry.end)) return entry;
        }
        return null;
      };
      for (const term of list) {
        const needle = String(term || "").toLocaleLowerCase();
        if (!needle) continue;
        let from = 0;
        while (from <= lowerFlat.length - needle.length && out.length < 300) {
          const at = lowerFlat.indexOf(needle, from);
          if (at < 0) break;
          const end = at + needle.length;
          const startEntry = entryAt(at, false);
          const endEntry = entryAt(end, true);
          if (startEntry && endEntry) {
            const range = document.createRange();
            range.setStart(startEntry.node, at - startEntry.start);
            range.setEnd(endEntry.node, end - endEntry.start);
            out.push(range);
          }
          from = at + Math.max(1, needle.length);
        }
      }
    }

    function rebuildSide(side, list) {
      const highlight = highlightObject(side);
      const map = mapFor(side);
      try { highlight.clear(); } catch (_) {}
      map.clear();
      for (const root of roots(side)) {
        if (!root.isConnected) continue;
        const ranges = [];
        rangesIn(root, list, ranges);
        if (!ranges.length) continue;
        map.set(root, ranges);
        for (const range of ranges) highlight.add(range);
      }
      return map.size > 0;
    }

    function updateRoot(side, root, list) {
      if (!root || !root.isConnected) return false;
      const map = mapFor(side);
      const oldRanges = map.get(root) || [];
      const nextRanges = [];
      rangesIn(root, list, nextRanges);
      if (sameRangeList(oldRanges, nextRanges)) return false;
      const highlight = highlightObject(side);
      for (const range of oldRanges) {
        try { highlight.delete(range); } catch (_) {}
      }
      for (const range of nextRanges) highlight.add(range);
      if (nextRanges.length) map.set(root, nextRanges);
      else map.delete(root);
      return true;
    }

    function overlapsTerm(range) {
      for (const term of allRanges) {
        try {
          if (range.compareBoundaryPoints(RangeCtor.START_TO_END, term) < 0
              && range.compareBoundaryPoints(RangeCtor.END_TO_START, term) > 0) return true;
        } catch (_) {}
      }
      return false;
    }

    function apply(options) {
      if (!window.CSS || !CSS.highlights || typeof HighlightCtor === "undefined") return;
      const opts = options || {};
      const nextSource = termsForSide("src");
      const nextTarget = termsForSide("tgt");
      const termsChanged = nextSource.join("\u0001") !== sourceTerms.join("\u0001")
        || nextTarget.join("\u0001") !== targetTerms.join("\u0001");
      const force = !!opts.force || !initialized;
      let changed = false;
      if (force || termsChanged) {
        rebuildSide("src", nextSource);
        rebuildSide("tgt", nextTarget);
        changed = true;
      } else if (opts.roots && opts.roots.size) {
        for (const [root, side] of opts.roots) {
          if (updateRoot(side, root, side === "src" ? nextSource : nextTarget)) changed = true;
        }
      } else if (opts.targetOnly) {
        for (const root of roots("tgt")) {
          if (updateRoot("tgt", root, nextTarget)) changed = true;
        }
      }
      sourceTerms = nextSource;
      targetTerms = nextTarget;
      initialized = true;
      if (!changed) return;
      refreshIndex();
      scheduleHighlightView();
    }

    function schedule(options) {
      const opts = options || {};
      if (opts.force) pending.force = true;
      if (opts.targetOnly) pending.targetOnly = true;
      if (opts.root) pending.roots.set(opts.root, opts.side || "tgt");
      clearTimeout(timer);
      timer = setTimeout(() => {
        const next = {
          force: pending.force,
          targetOnly: pending.targetOnly,
          roots: new Map(pending.roots),
        };
        pending.force = false;
        pending.targetOnly = false;
        pending.roots.clear();
        apply(next);
      }, 35);
    }

    return { termsForSide, terms, overlapsTerm, apply, schedule };
  }

  window.SerapiTermHighlight = { create };
})();
