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
    let termIntervals = new Map();
    let rangePositions = new WeakMap();
    let srcHighlight = null;
    let tgtHighlight = null;
    let initialized = false;
    let timer = null;
    const pending = { force: false, targetOnly: false, roots: new Map() };

    // E379: highlight trimmed TB terms of two or more Unicode code points, plus
    // exactly one Han character (CJK Unified Ideographs, Ext A, compatibility
    // and astral Han via \p{Script=Han}). Single Latin letters/digits/
    // punctuation/spaces and other singletons stay out to avoid noise. Count
    // code points, not UTF-16 units, so an astral Han surrogate pair is one.
    const SINGLE_HAN = /^\p{Script=Han}$/u;
    function isHighlightableTerm(term) {
      const chars = Array.from(term);
      if (chars.length >= 2) return true;
      return chars.length === 1 && SINGLE_HAN.test(chars[0]);
    }

    function termsForSide(side) {
      const terms = [];
      for (const hit of selectHits()) {
        if (!hit || hit.type !== "TB") continue;
        const value = side === "src" ? hit.src : hit.tgt;
        const term = String(value || "").trim();
        if (isHighlightableTerm(term) && !terms.includes(term)) terms.push(term);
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

    function mergeIntervals(raw) {
      if (!raw.length) return [];
      raw.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const merged = [raw[0].slice()];
      for (let i = 1; i < raw.length; i += 1) {
        const current = raw[i];
        const last = merged[merged.length - 1];
        if (current[0] <= last[1]) {
          if (current[1] > last[1]) last[1] = current[1];
        } else {
          merged.push(current.slice());
        }
      }
      return merged;
    }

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

    function rangesIn(root, list, out, intervals) {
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
      for (const entry of entries) {
        rangePositions.set(entry.node, { root, start: entry.start, end: entry.end });
      }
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
            if (intervals) intervals.push([at, end]);
          }
          from = at + Math.max(1, needle.length);
        }
      }
    }

    function rebuildSide(side, list) {
      const highlight = highlightObject(side);
      const map = mapFor(side);
      for (const [root, entry] of termIntervals) {
        if (entry.side === side) termIntervals.delete(root);
      }
      try { highlight.clear(); } catch (_) {}
      map.clear();
      for (const root of roots(side)) {
        if (!root.isConnected) continue;
        const ranges = [];
        const intervals = [];
        rangesIn(root, list, ranges, intervals);
        if (!ranges.length) continue;
        map.set(root, ranges);
        termIntervals.set(root, { side, intervals: mergeIntervals(intervals) });
        for (const range of ranges) highlight.add(range);
      }
      return map.size > 0;
    }

    function updateRoot(side, root, list) {
      if (!root || !root.isConnected) return false;
      const map = mapFor(side);
      const oldRanges = map.get(root) || [];
      const nextRanges = [];
      const intervals = [];
      rangesIn(root, list, nextRanges, intervals);
      if (sameRangeList(oldRanges, nextRanges)) {
        // The term ranges can stay at the same node/offset while a sibling text
        // node earlier in the line changes length. Keep the flat overlap index
        // in sync with the positions just refreshed above even when no CSS
        // Highlight range needs to be replaced.
        if (nextRanges.length) termIntervals.set(root, { side, intervals: mergeIntervals(intervals) });
        else termIntervals.delete(root);
        return false;
      }
      const highlight = highlightObject(side);
      for (const range of oldRanges) {
        try { highlight.delete(range); } catch (_) {}
      }
      for (const range of nextRanges) highlight.add(range);
      if (nextRanges.length) {
        map.set(root, nextRanges);
        termIntervals.set(root, { side, intervals: mergeIntervals(intervals) });
      } else {
        map.delete(root);
        termIntervals.delete(root);
      }
      return true;
    }

    function overlapsTerm(range) {
      if (!range) return false;
      const startEntry = rangePositions.get(range.startContainer);
      const endEntry = rangePositions.get(range.endContainer);
      if (startEntry && endEntry && startEntry.root === endEntry.root) {
        const indexed = termIntervals.get(startEntry.root);
        if (!indexed || !indexed.intervals.length) return false;
        const start = startEntry.start + Number(range.startOffset);
        const end = endEntry.start + Number(range.endOffset);
        const intervals = indexed.intervals;
        let low = 0;
        let high = intervals.length - 1;
        while (low <= high) {
          const mid = (low + high) >> 1;
          const current = intervals[mid];
          if (end <= current[0]) high = mid - 1;
          else if (start >= current[1]) low = mid + 1;
          else return true;
        }
        return false;
      }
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
