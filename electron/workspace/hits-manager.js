/* Row-correlated TM/TB request lifecycle. Pure; no DOM or host access. */
(function () {
  if (window.SerapiHitsManager) return;

  function create() {
    let sequence = 0;
    let current = null;
    let termMutationTimer = 0;

    function begin(seg) {
      const rowId = seg && seg.key !== undefined && seg.key !== null ? String(seg.key) : "";
      if (!rowId) throw new Error("hits rowId required");
      current = { id: ++sequence, rowId };
      return current;
    }

    function isCurrent(token) {
      return !!token && token === current && token.id === sequence;
    }

    function matches(token, payload) {
      if (!isCurrent(token)) return false;
      let value = payload;
      if (typeof value === "string") {
        try { value = JSON.parse(value); } catch (_) { return false; }
      }
      return !!value && value.rowId !== undefined && value.rowId !== null
        && String(value.rowId) === token.rowId;
    }

    function invalidate() {
      current = null;
      sequence += 1;
    }

    function afterTermMutation(deps) {
      const seg = deps.getCurrentSegment();
      if (!seg) return 0;
      invalidate();
      deps.setLoadingKey("");
      deps.cache.delete(deps.cacheKeyFor(seg));
      const timerKey = String(seg.key || seg.no);
      clearTimeout(deps.refreshTimers.get(timerKey));
      deps.refreshTimers.delete(timerKey);
      // Pre-mutation rows must not remain available for insertion while the
      // affected row reloads. Other row cache entries and timers stay intact.
      deps.clearVisible();
      clearTimeout(termMutationTimer);
      termMutationTimer = setTimeout(() => {
        if (deps.getCurrentSegment() !== seg) return;
        Promise.resolve(deps.loadHits(seg)).catch(() => {});
      }, 120);
      return termMutationTimer;
    }

    return { begin, isCurrent, matches, invalidate, afterTermMutation };
  }

  window.SerapiHitsManager = { create };
})();
