/* Small TTL/LRU cache primitive for workspace data windows. Pure. */
(function () {
  if (window.SerapiCacheCore) return;

  function createTtlCache(options) {
    const max = Math.max(1, Number(options && options.max) || 1);
    const ttl = Math.max(1, Number(options && options.ttl) || 1);
    const now = (options && options.now) || (() => Date.now());
    const map = new Map();

    function prune() {
      const stamp = now();
      for (const [key, entry] of map) {
        if (stamp - entry.at > ttl) map.delete(key);
      }
      while (map.size > max) map.delete(map.keys().next().value);
    }

    return {
      set(key, value) {
        const name = String(key);
        map.delete(name);
        map.set(name, { at: now(), value });
        prune();
        return value;
      },
      get(key) {
        const name = String(key);
        const entry = map.get(name);
        if (!entry) return null;
        if (now() - entry.at > ttl) { map.delete(name); return null; }
        return entry.value;
      },
      peek(key) {
        const entry = map.get(String(key));
        return entry ? entry.value : null;
      },
      delete(key) { return map.delete(String(key)); },
      clear() { map.clear(); },
      size() { return map.size; },
    };
  }

  window.SerapiCacheCore = { createTtlCache };
})();
