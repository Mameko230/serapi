/* Draft snapshot capture and debounced local-save timer lifecycle. */
(function () {
  if (window.SerapiAutosaveManager) return;

  function create(deps) {
    const timers = new Map();
    const delay = Number.isFinite(deps.delay) ? deps.delay : 280;
    const schedule = deps.setTimeout || setTimeout;
    const unschedule = deps.clearTimeout || clearTimeout;

    function rowKey(seg) {
      return String(seg.key || seg.no);
    }

    function capture(seg, lines, tokens) {
      return {
        seg,
        documentUrl: typeof deps.getDocumentUrl === "function" ? String(deps.getDocumentUrl() || "") : "",
        lines: (Array.isArray(lines) ? lines : deps.readLines()).slice(),
        tokens: tokens === null ? null
          : (Array.isArray(tokens) ? tokens : deps.readTokens()),
      };
    }

    function note(text) {
      const el = deps.getNote && deps.getNote();
      if (el) el.textContent = text;
    }

    function cancel(seg) {
      if (!seg) return;
      const key = timerKey(seg);
      unschedule(timers.get(key));
      timers.delete(key);
    }

    function persist(snapshot) {
      return deps.saveDraft(snapshot.seg, snapshot.lines, snapshot.tokens);
    }

    function timerKey(seg, documentUrl) {
      const url = typeof documentUrl === "string"
        ? documentUrl : (typeof deps.getDocumentUrl === "function" ? String(deps.getDocumentUrl() || "") : "");
      return url + "\u0000" + rowKey(seg);
    }

    function noteStored(stored) {
      // E289：指示必须诚实——基线未知导致拒存（E280）时不得显示「已保存」。
      note(stored === false ? "草稿未落盘（等待段详情）" : "草稿已保存");
    }

    function saveNow(seg, lines, tokens) {
      if (!seg) return;
      cancel(seg);
      noteStored(persist(capture(seg, lines, tokens)));
    }

    function saveSoon(seg, lines, tokens) {
      if (!seg) return;
      // Capture before yielding: the timer may run after another row/document
      // has replaced the editor DOM. Later snapshots for the same row win.
      // Callers that just changed the model programmatically must pass that
      // new snapshot explicitly; the DOM has not rendered it yet.
      const snapshot = capture(seg, lines, tokens);
      const key = timerKey(seg, snapshot.documentUrl);
      note("草稿保存中…");
      cancel(seg);
      const timer = schedule(() => {
        if (timers.get(key) !== timer) return;
        timers.delete(key);
        // A delayed save never crosses documents. The active row was already
        // flushed synchronously by docChanged before the URL changed; any
        // older pending timer is dropped instead of writing to the new key.
        if (snapshot.documentUrl
            && typeof deps.getDocumentUrl === "function"
            && String(deps.getDocumentUrl() || "") !== snapshot.documentUrl) return;
        noteStored(persist(snapshot));
      }, delay);
      timers.set(key, timer);
    }

    return { saveSoon, saveNow, cancel };
  }

  window.SerapiAutosaveManager = { create };
})();
