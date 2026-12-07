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
      source: typeof data.source === "string" ? data.source : null,
      at: Number(data.at) || 0,
    };
  }

  function serializeDraft(seg, lines, tokens) {
    const source = String(seg && seg.src || "");
    return JSON.stringify({
      v: DRAFT_SCHEMA_VERSION,
      lines: (Array.isArray(lines) ? lines : []).map((line) => String(line == null ? "" : line)),
      tokens: Array.isArray(tokens) ? tokens : null,
      baseTgt: seg && seg._serverTgt === undefined ? String(seg && seg.tgt || "") : String(seg && seg._serverTgt || ""),
      srcLen: source.length,
      source,
      at: Date.now(),
    });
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
    normalizeTagRules,
    serializeTagRules,
  };
})();
