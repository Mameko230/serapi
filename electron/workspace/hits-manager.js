/* Row-correlated TM/TB request lifecycle. Pure; no DOM or host access. */
(function () {
  if (window.SerapiHitsManager) return;

  function create() {
    let sequence = 0;
    let current = null;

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

    return { begin, isCurrent, matches, invalidate };
  }

  window.SerapiHitsManager = { create };
})();
