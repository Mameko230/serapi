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

  // E294/ADR-0013: the draft key/srcLen guard historically used the sidecar
  // source summary length. adr-0013 keeps that value as _legacySrcLen so
  // drafts saved before the canonical full-text baseline stay reachable.
  function draftSourceLength(seg) {
    if (seg && seg._legacySrcLen !== undefined && seg._legacySrcLen !== null) {
      return String(seg._legacySrcLen);
    }
    return String((seg && seg.src) || "").length;
  }

  // E334/P0-03: draft keys include the document identity. rowId is only
  // document-scoped, so key+srcLen alone can collide across two documents and
  // restore one document's unsaved text into another. The legacy unscoped
  // keys are intentionally not auto-adopted (their origin cannot be proven).
  function draftStorageKey(seg, documentKey) {
    const canonical = canonicalDocumentKey(documentKey);
    if (!canonical) return "";
    const scope = documentKeyHash(canonical);
    const rowKey = seg && seg.key !== undefined && seg.key !== null ? seg.key : (seg && seg.no) || "";
    return "serapi:draft:v3:" + scope + ":" + String(rowKey) + ":" + draftSourceLength(seg);
  }

  function canonicalDocumentKey(value) {
    try {
      const u = new URL(String(value || ""));
      if (!/^https?:$/.test(u.protocol)) return "";
      let path = u.pathname.replace(/\/+$/, "");
      if (!path) path = "/";
      return u.origin + path;
    } catch (_) { return ""; }
  }

  function documentKeyHash(canonical) {
    const text = String(canonical || "");
    let a = 0x811c9dc5, b = 0x9e3779b9;
    for (let i = 0; i < text.length; i += 1) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 0x01000193);
      b = Math.imul(b ^ c, 0x85ebca6b);
    }
    return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
  }

  function legacyDraftKeyMatches(key, seg, canonical) {
    const k = String(key || "");
    if (!k.startsWith("serapi:draft:v2:")) return false;
    const rest = k.slice("serapi:draft:v2:".length);
    const sep = rest.indexOf(":");
    if (sep < 1) return false;
    let raw;
    try { raw = decodeURIComponent(rest.slice(0, sep)); } catch (_) { return false; }
    if (canonicalDocumentKey(raw) !== canonical) return false;
    const suffix = ":" + String(seg && seg.key !== undefined && seg.key !== null ? seg.key : (seg && seg.no) || "") + ":" + draftSourceLength(seg);
    return rest.slice(sep) === suffix;
  }

  // Read-through v2 -> v3 migration. Caller supplies Storage; only after v3 is
  // durably written do we remove the old key. Ambiguous/unscoped keys stay.
  function resolveDraftStorageKey(seg, documentKey, storage) {
    const canonical = canonicalDocumentKey(documentKey);
    if (!canonical) return "";
    const next = draftStorageKey(seg, canonical);
    try {
      if (storage.getItem(next) !== null) return next;
      const matches = [];
      for (let i = 0; i < Number(storage.length || 0); i += 1) {
        const candidate = storage.key(i);
        if (legacyDraftKeyMatches(candidate, seg, canonical)) matches.push(candidate);
      }
      for (const oldKey of matches) {
        const value = storage.getItem(oldKey);
        if (value === null) continue;
        storage.setItem(next, value);
        if (storage.getItem(next) === value) storage.removeItem(oldKey);
        return next;
      }
    } catch (_) {}
    return next;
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
      srcLen: draftSourceLength(seg),
      at: Date.now(),
    });
  }

  // Pure restore decision mirroring the app.js restoreDraft checks, kept here
  // so the conflict logic is unit-testable. `data` must be normalized first.
  function planDraftRestore(seg, data, tokenText) {
    if (!seg || !data || !Array.isArray(data.lines)) return { action: "noop" };
    if (String(data.srcLen) !== String(draftSourceLength(seg))) return { action: "noop" };
    // E293 迁移：旧草稿的 lines 取自 textContent，含 Tag 徽章文本。令牌流从来
    // 是干净的——有令牌时以令牌重建文本行，丢弃被污染的 lines。
    let lines = data.lines;
    const tokens = Array.isArray(data.tokens) ? data.tokens : null;
    if (tokens && tokens.length) {
      const projected = typeof tokenText === "function" ? tokenText(tokens) : null;
      const projectedLines = projected && Array.isArray(projected.lines)
        ? projected.lines : (Array.isArray(projected) ? projected : null);
      if (projectedLines) {
        lines = projectedLines.map((line) => String(line == null ? "" : line));
      } else {
        const rebuilt = [];
        let current = "";
        for (const token of tokens) {
          if (!token) continue;
          if (token.t === "newline") { rebuilt.push(current); current = ""; }
          else if (token.t === "text") current += String(token.v == null ? "" : token.v);
        }
        rebuilt.push(current);
        lines = rebuilt;
      }
    }
    const joined = lines.join(" ");
    if (joined === String(seg.tgt || "")) return { action: "noop" };
    // E298：冲突判定同样返回完整载荷——草稿恢复对话框需要展示两侧全文，
    // 且用户在逐行比对后显式选择恢复时必须拿得到内容。决策语义不变。
    if (String(seg.tgt || "") !== String(data.baseTgt || "")) return { action: "conflict", lines: lines.slice(), joined, tokens };
    return { action: "restore", lines: lines.slice(), joined, tokens };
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
    draftSourceLength,
    serializeDraft,
    planDraftRestore,
    draftStorageKey,
    canonicalDocumentKey,
    documentKeyHash,
    resolveDraftStorageKey,
    normalizeTagRules,
    serializeTagRules,
  };
})();
