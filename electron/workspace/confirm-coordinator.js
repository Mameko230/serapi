/* Confirm transaction ownership, starting with read-only watchdog verification. */
(function () {
  if (window.SerapiConfirmCoordinator) return;

  function create(deps) {
    const watchdogs = new Map();
    const schedule = deps.setTimeout || setTimeout;
    const unschedule = deps.clearTimeout || clearTimeout;
    // C: a first confirm ack is not terminal. Wait past memoQ's native
    // autosave window (observed ~5 s after a ProseMirror dispatch) and require
    // two consecutive confirmed readbacks before declaring final success.
    const SETTLE_DELAY_MS = 6500;
    const SETTLE_CONFIRM_MS = 1000;

    function normalizeConfirmText(value) {
      return String(value == null ? "" : value)
        .replace(/\r\n?/g, "\n")
        .replace(/\u00a0/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    function watchdogDecision(input) {
      const data = input || {};
      if (data.userEdited) return "edited";
      if (data.status && deps.statusRank(data.status) >= deps.statusRank("reviewer2")) return "reviewer2";
      const expected = normalizeConfirmText(data.expectedText);
      const current = normalizeConfirmText(data.currentText);
      if (expected && current && expected !== current) return "text-changed";
      return "continue";
    }

    function clear(key) {
      const normalized = String(key || "");
      const state = watchdogs.get(normalized);
      if (!state) return;
      if (state.timer) unschedule(state.timer);
      watchdogs.delete(normalized);
    }

    function isCurrent(state) {
      return watchdogs.get(state.key) === state;
    }

    function later(state, delay) {
      if (!isCurrent(state)) return;
      state.timer = schedule(() => run(state), delay);
    }

    function pendingDelay(key) {
      return deps.statusAuthority.pendingDelay(key);
    }

    function fail(state, seg, reason, status) {
      if (!isCurrent(state)) return;
      clear(state.key);
      if (deps.onFailure) deps.onFailure({ seg, key: state.key, reason, status: String(status || "") });
    }

    async function run(state) {
      if (!isCurrent(state)) return;
      const currentGeneration = () => typeof deps.getDocumentGeneration === "function"
        ? Number(deps.getDocumentGeneration()) || 0 : 0;
      if (state.generation !== currentGeneration()) { clear(state.key); return; }
      const host = deps.window.serapiHost;
      const key = state.key;
      if (!host || !host.invokeEngineApi || !key) { clear(key); return; }
      let seg = deps.getSegments().find((item) => String(item.key) === key);
      if (!seg) { clear(key); return; }
      if ((Number(seg._localEditSeq) || 0) !== state.localSeq) { clear(key); return; }
      if (state.phase !== "settle" && seg._userEdited) { clear(key); return; }
      const wait = state.phase === "settle" ? 0 : pendingDelay(key);
      if (wait) { later(state, wait); return; }
      try {
        let status = "";
        const meta = await host.invokeEngineApi("rowStatuses", [[seg.key]]);
        if (!isCurrent(state)) return;
        if (state.generation !== currentGeneration()) { clear(key); return; }
        if (meta && meta.ok && meta.value && Array.isArray(meta.value.rows)) {
          const found = meta.value.rows.find((row) => String(row.rowId) === key);
          if (found) status = String(found.status || "");
        }
        if (!status) {
          const listed = await host.invokeEngineApi("listRows", []);
          if (!isCurrent(state)) return;
          if (state.generation !== currentGeneration()) { clear(key); return; }
          const rows = listed && listed.ok && listed.value && Array.isArray(listed.value.rows)
            ? listed.value.rows : [];
          const row = rows.find((item) => Number(item.rowNo) === Number(seg.no));
          if (row) status = String(row.status || "");
        }
        seg = deps.getSegments().find((item) => String(item.key) === key);
        if (!seg) { clear(key); return; }
        if ((Number(seg._localEditSeq) || 0) !== state.localSeq) { clear(key); return; }
        if (state.phase !== "settle" && seg._userEdited) { clear(key); return; }
        if (state.phase === "settle") {
          if (!status) {
            deps.statusAuthority.clear(key);
            fail(state, seg, "verification-failed", "");
            return;
          }
          const statusValue = String(status);
          const ackRank = deps.statusRank(state.ackStatus || "confirmed");
          if (deps.statusRank(statusValue) < ackRank) {
            deps.statusAuthority.clear(key);
            clear(key);
            if (deps.onRegressed) {
              deps.onRegressed({
                seg, key, status: statusValue, mappedStatus: state.ackStatus,
                rawStatus: state.rawStatus, localSeq: state.localSeq,
              });
            }
            return;
          }
          state.settleStable = (state.settleStable || 0) + 1;
          if (state.settleStable < 2) { later(state, SETTLE_CONFIRM_MS); return; }
          deps.statusAuthority.clear(key);
          clear(key);
          if (deps.onSettled) {
            deps.onSettled({
              seg, key, status: statusValue, mappedStatus: state.ackStatus,
              rawStatus: state.rawStatus, localSeq: state.localSeq,
            });
          }
          return;
        }
        const retryAfter = pendingDelay(key);
        if (retryAfter) { later(state, retryAfter); return; }
        const current = deps.getSegments()[deps.getState().current];
        const liveText = current === seg ? deps.readLines().join(" ") : String(seg.tgt || "");
        const decision = watchdogDecision({
          status,
          userEdited: !!seg._userEdited,
          expectedText: state.expectedText,
          currentText: liveText,
        });
        if (decision === "edited" || decision === "reviewer2") { clear(key); return; }
        if (decision === "text-changed") { fail(state, seg, decision, status); return; }
        if (deps.statusRank(status) >= deps.statusRank("confirmed")) {
          if ((state.stableChecks || 0) < 4) {
            state.stableChecks = (state.stableChecks || 0) + 1;
            later(state, 1000);
            return;
          }
          clear(key);
          return;
        }
        // A non-converged confirm is a visible conflict, never permission for a
        // background second confirm or an optimistic local status overwrite.
        fail(state, seg, "not-confirmed", status);
      } catch (_) {
        fail(state, seg, "verification-failed", "");
      }
    }

    function arm(seg, expectedText, localSeq) {
      if (!seg || !seg.key || deps.getWorkspaceSource() !== "engine-listRows") return;
      const key = String(seg.key);
      clear(key);
      const state = {
        key,
        phase: "pending",
        expectedText: String(expectedText == null ? "" : expectedText),
        localSeq: Number(localSeq) || 0,
        generation: typeof deps.getDocumentGeneration === "function" ? Number(deps.getDocumentGeneration()) || 0 : 0,
        ackStatus: "",
        rawStatus: "",
        stableChecks: 0,
        settleStable: 0,
        timer: null,
      };
      watchdogs.set(key, state);
      state.timer = schedule(() => run(state), 3000);
    }

    // Called by write-back on a successful terminal ack. The ack is only a
    // candidate: this replaces the pending watchdog with a quiet-window
    // settlement verification and returns true when settlement owns the row.
    function armSettlement(seg, expectedText, localSeq, mappedStatus, rawStatus) {
      if (!seg || !seg.key || deps.getWorkspaceSource() !== "engine-listRows") return false;
      const key = String(seg.key);
      const previous = watchdogs.get(key);
      if (previous && previous.timer) unschedule(previous.timer);
      const state = {
        key,
        phase: "settle",
        expectedText: String(expectedText == null ? "" : expectedText),
        localSeq: Number(localSeq) || 0,
        generation: typeof deps.getDocumentGeneration === "function" ? Number(deps.getDocumentGeneration()) || 0 : 0,
        ackStatus: String(mappedStatus || "confirmed"),
        rawStatus: String(rawStatus || ""),
        stableChecks: 0,
        settleStable: 0,
        timer: null,
      };
      watchdogs.set(key, state);
      // Keep non-authoritative status projections from overwriting the row
      // while the quiet-window verification is still in flight (a late ack may
      // arrive after the original confirm pin already expired).
      try {
        if (deps.statusAuthority && deps.statusAuthority.begin) {
          deps.statusAuthority.begin(key, state.ackStatus, SETTLE_DELAY_MS + SETTLE_CONFIRM_MS + 2000, "confirm-settle");
        }
      } catch (_) {}
      state.timer = schedule(() => run(state), SETTLE_DELAY_MS);
      return true;
    }

    return { arm, armSettlement, clear, watchdogDecision };
  }

  window.SerapiConfirmCoordinator = { create };
})();
