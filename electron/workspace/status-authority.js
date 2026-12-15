/* Status source classification and pending-operation projection authority. */
(function () {
  if (window.SerapiStatusAuthority) return;

  const AUTHORITATIVE = new Set(["ack", "readback", "user-action"]);

  function create(deps) {
    const now = deps.now || Date.now;
    const pending = new Map();

    function classify(source) {
      return AUTHORITATIVE.has(String(source || "")) ? "authoritative" : "non-authoritative";
    }

    function get(key) {
      const normalized = String(key || "");
      const state = pending.get(normalized);
      if (!state) return null;
      if (now() >= state.until) {
        pending.delete(normalized);
        return null;
      }
      return state;
    }

    function begin(key, status, ttlMs, operation) {
      const normalized = String(key || "");
      if (!normalized || !status) return null;
      const until = now() + Math.max(0, Number(ttlMs) || 0);
      // E285：不缩短既有保护窗。ack 的 5s 窗曾把确认的 20s 窗截断，窗满瞬间
      // memoQ listRows 缓存里的旧 edited 投影直接打回已确认行（状态抖动）。
      const existing = get(normalized);
      if (existing && existing.until >= until) return existing;
      const state = {
        key: normalized,
        status: String(status),
        operation: String(operation || "unknown"),
        until,
      };
      pending.set(normalized, state);
      return state;
    }

    function clear(key, expected) {
      const normalized = String(key || "");
      if (expected && pending.get(normalized) !== expected) return false;
      return pending.delete(normalized);
    }

    function clearAll() { pending.clear(); }

    function canProject(input) {
      const data = input || {};
      if (!data.status) return false;
      // Virtual scaffold rows have no key yet, so no keyed operation can be pending.
      if (!data.key) return true;
      if (classify(data.source) === "authoritative") return true;
      // Background observations never settle or outrank an active operation.
      // Only an explicit ack/readback/user action may finish that transaction.
      return !get(data.key);
    }

    function pendingDelay(key) {
      const state = get(key);
      if (!state) return 0;
      return Math.min(2000, Math.max(250, state.until - now()));
    }

    return { begin, get, clear, clearAll, canProject, classify, pendingDelay };
  }

  window.SerapiStatusAuthority = { create };
})();
