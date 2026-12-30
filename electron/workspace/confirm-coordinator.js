/* Confirm transaction ownership, starting with read-only watchdog verification. */
(function () {
  if (window.SerapiConfirmCoordinator) return;

  function create(deps) {
    const watchdogs = new Map();
    const schedule = deps.setTimeout || setTimeout;
    const unschedule = deps.clearTimeout || clearTimeout;
    // E383: the bridge ack already requires two consecutive confirmed server
    // readbacks. Settlement adds one immediate read-only check after the ack
    // instead of waiting out the legacy 6.5 s window (the window only guarded
    // against the removed view-dispatch autosave). It still never finalizes on
    // a regressed/empty readback and never re-confirms or re-writes.
    const SETTLE_DELAY_MS = 0;
    // A single transiently-low metaOnly read must not be reported as a
    // regression: retry once shortly before declaring the confirm unlanded.
    const SETTLE_REGRESS_RETRY_MS = 250;
    const SETTLE_PIN_MS = 5000;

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
      if (state) {
        if (state.timer) unschedule(state.timer);
        watchdogs.delete(normalized);
      }
      // E383: the pending badge is a projection of confirm transaction
      // ownership. Any cancellation path (new edit, generation switch, ack
      // loss, terminal callback) clears it together with the watchdog, so a
      // non-input edit path can never leave "待核验" stuck forever.
      if (typeof deps.getSegments === "function") {
        const seg = deps.getSegments().find((item) => item && String(item.key) === normalized);
        if (seg) delete seg._confirmSettling;
      }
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
      try { deps.statusAuthority.clear(state.key); } catch (_) {}
      if (deps.onFailure) deps.onFailure({
        seg, key: state.key, reason, status: String(status || ""), localSeq: state.localSeq,
      });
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
        if (state.phase === "settle") {
          if (!status) {
            deps.statusAuthority.clear(key);
            fail(state, seg, "verification-failed", "");
            return;
          }
          const statusValue = String(status);
          const ackRank = deps.statusRank(state.ackStatus || "confirmed");
          if (deps.statusRank(statusValue) < ackRank) {
            state.regressChecks = (state.regressChecks || 0) + 1;
            if (state.regressChecks < 2) { later(state, SETTLE_REGRESS_RETRY_MS); return; }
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
          deps.statusAuthority.clear(key);
          clear(key);
          if (deps.onSettled) {
            deps.onSettled({
              seg, key, status: statusValue, mappedStatus: state.ackStatus,
              rawStatus: state.rawStatus, localSeq: state.localSeq, snapshot: state.snapshot,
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
          // The just-saved edit keeps _userEdited/_dirty true while confirmation
          // is verified. Only a newer _localEditSeq is a new local edit.
          userEdited: false,
          expectedText: state.expectedText,
          currentText: liveText,
        });
        if (decision === "edited") { clear(key); return; }
        if (decision === "reviewer2") {
          deps.statusAuthority.clear(key);
          clear(key);
          if (deps.onSettled) {
            deps.onSettled({
              seg, key, status: String(status), mappedStatus: "reviewer2",
              rawStatus: state.rawStatus, localSeq: state.localSeq, snapshot: state.snapshot,
            });
          }
          return;
        }
        if (decision === "text-changed") { fail(state, seg, decision, status); return; }
        if (deps.statusRank(status) >= deps.statusRank("confirmed")) {
          if ((state.stableChecks || 0) < 4) {
            state.stableChecks = (state.stableChecks || 0) + 1;
            later(state, 1000);
            return;
          }
          deps.statusAuthority.clear(key);
          clear(key);
          if (deps.onSettled) {
            deps.onSettled({
              seg, key, status: String(status), mappedStatus: state.ackStatus || String(status),
              rawStatus: state.rawStatus, localSeq: state.localSeq, snapshot: state.snapshot,
            });
          }
          return;
        }
        // A non-converged confirm is a visible conflict, never permission for a
        // background second confirm or an optimistic local status overwrite.
        fail(state, seg, "not-confirmed", status);
      } catch (_) {
        fail(state, seg, "verification-failed", "");
      }
    }

    function arm(seg, expectedText, localSeq, snapshot) {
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
        regressChecks: 0,
        snapshot: snapshot || null,
        timer: null,
      };
      watchdogs.set(key, state);
      state.timer = schedule(() => run(state), 3000);
    }

    // Called by write-back on a successful terminal ack. The ack is only a
    // candidate: this replaces the pending watchdog with a quiet-window
    // settlement verification and returns true when settlement owns the row.
    function armSettlement(seg, expectedText, localSeq, mappedStatus, rawStatus, snapshot) {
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
        regressChecks: 0,
        snapshot: snapshot || (previous && previous.snapshot) || null,
        timer: null,
      };
      watchdogs.set(key, state);
      // Keep non-authoritative status projections from overwriting the row
      // while verification is in flight. statusAuthority.begin never shortens
      // an existing pin (the confirm pin is 20 s), so this is a floor, not a
      // cap; every terminal/cancel path clears the pin explicitly.
      try {
        if (deps.statusAuthority && deps.statusAuthority.begin) {
          deps.statusAuthority.begin(key, state.ackStatus, SETTLE_PIN_MS, "confirm-settle");
        }
      } catch (_) {}
      state.timer = schedule(() => run(state), SETTLE_DELAY_MS);
      return true;
    }

    return { arm, armSettlement, clear, watchdogDecision };
  }

  window.SerapiConfirmCoordinator = { create };
})();
