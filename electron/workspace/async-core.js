/* Small generation gate used by workspace async work. Pure: no DOM/timers. */
(function () {
  if (window.SerapiAsyncCore) return;

  function createGate() {
    let sequence = 0;
    const active = new Map();
    return {
      begin(key) {
        const generation = ++sequence;
        active.set(String(key), generation);
        return generation;
      },
      isCurrent(key, generation) {
        return active.get(String(key)) === generation;
      },
      finish(key, generation) {
        const name = String(key);
        if (active.get(name) !== generation) return false;
        active.delete(name);
        return true;
      },
      cancel(key) {
        active.delete(String(key));
        return ++sequence;
      },
      cancelAll() {
        active.clear();
        return ++sequence;
      },
      activeKey(key) {
        return active.has(String(key));
      },
    };
  }

  window.SerapiAsyncCore = { createGate };
})();
