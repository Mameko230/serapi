/* Draft persistence schema. Pure validation/migration, no localStorage. */
(function () {
  if (window.SerapiPersistenceCore) return;

  const DRAFT_SCHEMA_VERSION = 2;

  function normalizeDraft(data) {
    if (!data || typeof data !== "object" || !Array.isArray(data.lines)) return null;
    const version = Number(data.v) || 1;
    if (version > DRAFT_SCHEMA_VERSION) return null;
    return {
      v: DRAFT_SCHEMA_VERSION,
      lines: data.lines.map((line) => String(line == null ? "" : line)),
      tokens: Array.isArray(data.tokens) ? data.tokens : null,
      baseTgt: data.baseTgt === undefined ? "" : String(data.baseTgt || ""),
      srcLen: data.srcLen === undefined ? null : String(data.srcLen),
      at: Number(data.at) || 0,
    };
  }

  function serializeDraft(seg, lines, tokens) {
    // E280: without a loaded server baseline (_serverTgt) the fallback would
    // store the user's own first keystroke as baseTgt, which guarantees a false
    // "draft conflict" on every restore. Refuse to persist instead; the next
    // keystroke after the detail load captures a trustworthy base.
    if (!seg || seg._serverTgt === undefined || seg._serverTgt === null) return null;
    return JSON.stringify({
      v: DRAFT_SCHEMA_VERSION,
      lines: (Array.isArray(lines) ? lines : []).map((line) => String(line == null ? "" : line)),
      tokens: Array.isArray(tokens) ? tokens : null,
      baseTgt: String(seg._serverTgt || ""),
      srcLen: String(seg.src || "").length,
      at: Date.now(),
    });
  }

  // Pure restore decision mirroring the app.js restoreDraft checks, kept here
  // so the conflict logic is unit-testable. `data` must be normalized first.
  function planDraftRestore(seg, data) {
    if (!seg || !data || !Array.isArray(data.lines)) return { action: "noop" };
    if (String(data.srcLen) !== String(String(seg.src || "").length)) return { action: "noop" };
    const joined = data.lines.join(" ");
    if (joined === String(seg.tgt || "")) return { action: "noop" };
    if (String(seg.tgt || "") !== String(data.baseTgt || "")) return { action: "conflict" };
    return { action: "restore", lines: data.lines.slice(), joined, tokens: Array.isArray(data.tokens) ? data.tokens : null };
  }

  function normalizeTagRules(data) {
    if (!data || typeof data !== "object") return null;
    const raw = data.rules && typeof data.rules === "object" && !Array.isArray(data.rules)
      ? data.rules : data;
    const out = {};
    let found = false;
    for (const key of Object.keys(raw)) {
      if (!Array.isArray(raw[key])) continue;
      out[key] = raw[key].slice();
      found = true;
    }
    return found ? out : null;
  }

  function serializeTagRules(rules) {
    return JSON.stringify({ v: 2, rules: rules && typeof rules === "object" ? rules : {} });
  }

  window.SerapiPersistenceCore = {
    DRAFT_SCHEMA_VERSION,
    normalizeDraft,
    serializeDraft,
    planDraftRestore,
    normalizeTagRules,
    serializeTagRules,
  };
})();
