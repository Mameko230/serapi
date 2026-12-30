/* Draft + local-document privacy persistence schema. Pure validation/migration
 * helpers; the caller supplies the Storage object (no direct localStorage). */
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

  // P2-03: stable 64-bit hash used for every persisted document/project
  // identity. Draft keys keep the exact same output as before (E334); row
  // memory and saved server profiles reuse it so the real URL / project GUID
  // never becomes a localStorage key or a stored field.
  function stableKeyHash(value) {
    const text = String(value == null ? "" : value);
    let a = 0x811c9dc5, b = 0x9e3779b9;
    for (let i = 0; i < text.length; i += 1) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 0x01000193);
      b = Math.imul(b ^ c, 0x85ebca6b);
    }
    return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
  }

  function documentKeyHash(canonical) {
    return stableKeyHash(canonical);
  }

  function documentKeyHashForUrl(value) {
    const canonical = canonicalDocumentKey(value);
    return canonical ? documentKeyHash(canonical) : "";
  }

  const HASHED_ALIAS_PATTERN = /^h:[0-9a-f]{16}$/;
  const ROW_HASH_PATTERN = /^[0-9a-f]{16}$/;
  const LAST_DOCUMENT_KEY = "serapi:lastDocumentUrl";
  const ROW_MEMORY_KEY = "serapi:lastSegmentByDocument";
  const TAG_PROFILE_PREFIX = "serapi:tagProfile:";
  const GLOBAL_TAG_PROFILE_KEY = "serapi:tagProfile:global";
  const QUICK_TERM_MAP_KEY = "serapi:quickTermMemoryByProject";
  const DRAFT_KEY_PREFIX = "serapi:draft:";

  function isHashedKeyAlias(value) {
    return HASHED_ALIAS_PATTERN.test(String(value || ""));
  }

  // Project identity (origin|projectGuid) never reaches localStorage. The
  // alias is idempotent so already-aliased rows stay unchanged when rewritten.
  function hashedKeyAlias(value) {
    const text = String(value || "");
    if (!text) return "";
    if (isHashedKeyAlias(text)) return text;
    return "h:" + stableKeyHash(text);
  }

  // Old row memory was a map keyed by the full document URL. Rewrite every
  // canonical URL key to its hash; a pre-existing hashed entry wins over a
  // duplicate legacy entry. Non-URL keys are left as-is (they cannot carry a
  // real memoQ document URL and are not matched by the restore path).
  function normalizeRowMemoryMap(raw) {
    const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const next = {};
    let changed = false;
    for (const key of Object.keys(source)) {
      if (ROW_HASH_PATTERN.test(key)) next[key] = source[key];
    }
    for (const key of Object.keys(source)) {
      if (ROW_HASH_PATTERN.test(key)) continue;
      const target = documentKeyHashForUrl(key);
      if (!target) {
        if (!Object.prototype.hasOwnProperty.call(next, key)) next[key] = source[key];
        continue;
      }
      changed = true;
      if (!Object.prototype.hasOwnProperty.call(next, target)) next[target] = source[key];
    }
    return { map: next, changed };
  }

  function normalizeQuickTermMap(raw) {
    const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const next = {};
    let changed = false;
    for (const key of Object.keys(source)) {
      if (isHashedKeyAlias(key)) next[key] = source[key];
    }
    for (const key of Object.keys(source)) {
      if (isHashedKeyAlias(key)) continue;
      const target = hashedKeyAlias(key);
      if (!target) continue;
      changed = true;
      if (!Object.prototype.hasOwnProperty.call(next, target)) next[target] = source[key];
    }
    return { map: next, changed };
  }

  function isProjectTagProfileKey(key) {
    const text = String(key || "");
    if (!text.startsWith(TAG_PROFILE_PREFIX)) return false;
    if (text === GLOBAL_TAG_PROFILE_KEY || text.startsWith(GLOBAL_TAG_PROFILE_KEY + ":")) return false;
    return true;
  }

  function storageKeys(storage) {
    const keys = [];
    try {
      if (typeof storage.length === "number" && typeof storage.key === "function") {
        for (let i = 0; i < storage.length; i += 1) {
          const key = storage.key(i);
          if (key) keys.push(String(key));
        }
        return keys;
      }
      if (storage && typeof storage === "object") {
        for (const key of Object.keys(storage)) {
          if (typeof storage.getItem === "function" && storage.getItem(key) === null) continue;
          keys.push(String(key));
        }
      }
    } catch (_) {}
    return keys;
  }

  function writeVerified(storage, key, serialized) {
    try {
      storage.setItem(key, serialized);
      return storage.getItem(key) === serialized;
    } catch (_) { return false; }
  }

  // Migrate legacy `serapi:tagProfile:<origin>|<projectGuid>` entries to
  // `serapi:tagProfile:h:<hash>` with an alias projectKey in the body. The
  // plaintext key is removed only after the hashed copy (existing or newly
  // written) is verified. A failed write leaves the legacy profile readable.
  function migrateTagProfiles(storage) {
    const result = { migrated: 0, removed: 0, errors: 0 };
    if (!storage) return result;
    for (const key of storageKeys(storage)) {
      if (!isProjectTagProfileKey(key)) continue;
      const suffix = key.slice(TAG_PROFILE_PREFIX.length);
      if (isHashedKeyAlias(suffix)) continue;
      let raw = null;
      try { raw = JSON.parse(storage.getItem(key) || "null"); } catch (_) { raw = null; }
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
      const alias = hashedKeyAlias(suffix);
      const targetKey = TAG_PROFILE_PREFIX + alias;
      try {
        let targetValid = false;
        try {
          const target = JSON.parse(storage.getItem(targetKey) || "null");
          targetValid = !!(target && typeof target === "object" && !Array.isArray(target));
        } catch (_) { targetValid = false; }
        if (!targetValid) {
          const body = Object.assign({}, raw, { projectKey: alias });
          if (!writeVerified(storage, targetKey, JSON.stringify(body))) {
            result.errors += 1;
            continue;
          }
          result.migrated += 1;
        }
        if (storage.getItem(targetKey) !== null) {
          storage.removeItem(key);
          if (storage.getItem(key) === null) result.removed += 1;
          else result.errors += 1;
        }
      } catch (_) { result.errors += 1; }
    }
    return result;
  }

  // Boot-time read-through migration run by home-view before the home screen
  // reads any preference. Row memory / tag profiles / quick-term map are
  // rewritten without plaintext keys. `dropLastDocument` removes the full URL
  // left by the old default-on behavior when no explicit opt-in is stored.
  // Drafts are never touched here.
  function migrateLocalPrivacyStorage(storage, options) {
    const opts = options || {};
    const result = {
      rowMemory: false, tagProfiles: 0, quickTermMap: false,
      lastDocumentRemoved: false, errors: 0,
    };
    if (!storage) return result;
    try {
      const raw = storage.getItem(ROW_MEMORY_KEY);
      if (raw) {
        let parsed = null;
        try { parsed = JSON.parse(raw); } catch (_) { parsed = null; }
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const normalized = normalizeRowMemoryMap(parsed);
          if (normalized.changed) {
            if (writeVerified(storage, ROW_MEMORY_KEY, JSON.stringify(normalized.map))) result.rowMemory = true;
            else result.errors += 1;
          }
        }
      }
    } catch (_) { result.errors += 1; }
    try {
      const migrated = migrateTagProfiles(storage);
      result.tagProfiles = migrated.migrated;
      result.errors += migrated.errors;
    } catch (_) { result.errors += 1; }
    try {
      const raw = storage.getItem(QUICK_TERM_MAP_KEY);
      if (raw) {
        let parsed = null;
        try { parsed = JSON.parse(raw); } catch (_) { parsed = null; }
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const normalized = normalizeQuickTermMap(parsed);
          if (normalized.changed) {
            if (writeVerified(storage, QUICK_TERM_MAP_KEY, JSON.stringify(normalized.map))) result.quickTermMap = true;
            else result.errors += 1;
          }
        }
      }
    } catch (_) { result.errors += 1; }
    if (opts.dropLastDocument) {
      try {
        if (storage.getItem(LAST_DOCUMENT_KEY) !== null) {
          storage.removeItem(LAST_DOCUMENT_KEY);
          result.lastDocumentRemoved = storage.getItem(LAST_DOCUMENT_KEY) === null;
          if (!result.lastDocumentRemoved) result.errors += 1;
        }
      } catch (_) { result.errors += 1; }
    }
    return result;
  }

  // Explicit cleanup owned by the "clear local document traces" entry and by
  // the remember-off / forget-server paths. Drafts are deleted only when the
  // caller explicitly passes `{ drafts: true }`; the global tag layer, login
  // state, dictionaries and unrelated settings are never touched.
  function clearLocalDocumentData(storage, options) {
    const opts = options || {};
    const includeDrafts = opts.drafts === true;
    const removed = { lastDocument: 0, rowMemory: 0, tagProfiles: 0, drafts: 0 };
    if (!storage) return { ok: false, removed, errors: 1 };
    let errors = 0;
    const removeKey = (key) => {
      try {
        if (storage.getItem(key) === null) return false;
        storage.removeItem(key);
        if (storage.getItem(key) === null) return true;
        errors += 1;
        return false;
      } catch (_) { errors += 1; return false; }
    };
    if (removeKey(LAST_DOCUMENT_KEY)) removed.lastDocument += 1;
    if (removeKey(ROW_MEMORY_KEY)) removed.rowMemory += 1;
    const enumerable = typeof storage.length === "number" && typeof storage.key === "function";
    if (!enumerable) errors += 1;
    for (const key of (enumerable ? storageKeys(storage) : [])) {
      if (isProjectTagProfileKey(key)) {
        if (removeKey(key)) removed.tagProfiles += 1;
      } else if (includeDrafts && key.startsWith(DRAFT_KEY_PREFIX)) {
        if (removeKey(key)) removed.drafts += 1;
      }
    }
    return { ok: errors === 0, removed, errors };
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

  // E474: localStorage can contain several historical aliases for the same
  // document row (v2 URL spellings, v3 srcLen transitions). A successful save
  // or explicit discard invalidates all of them for that row only; never touch
  // another row, another document, or an ambiguous unscoped legacy draft.
  function removeDraftStorage(seg, documentKey, storage) {
    const canonical = canonicalDocumentKey(documentKey);
    const rowKey = seg && seg.key !== undefined && seg.key !== null
      ? String(seg.key) : (seg ? String(seg.no || "") : "");
    if (!canonical || !rowKey || !storage || typeof storage.length !== "number"
        || typeof storage.key !== "function" || typeof storage.removeItem !== "function") return 0;
    const v3Prefix = "serapi:draft:v3:" + documentKeyHash(canonical) + ":" + rowKey + ":";
    const v2Prefix = "serapi:draft:v2:";
    const targets = [];
    let length = 0;
    try { length = Number(storage.length) || 0; } catch (_) { return 0; }
    for (let i = 0; i < length; i += 1) {
      let key = "";
      try { key = String(storage.key(i) || ""); } catch (_) { continue; }
      if (key.startsWith(v3Prefix)) { targets.push(key); continue; }
      if (!key.startsWith(v2Prefix)) continue;
      const rest = key.slice(v2Prefix.length);
      const sep = rest.indexOf(":");
      if (sep < 1) continue;
      let raw = "";
      try { raw = decodeURIComponent(rest.slice(0, sep)); } catch (_) { continue; }
      if (canonicalDocumentKey(raw) !== canonical) continue;
      const suffix = rest.slice(sep + 1);
      const rowSep = suffix.lastIndexOf(":");
      if (rowSep > 0 && suffix.slice(0, rowSep) === rowKey) targets.push(key);
    }
    let removed = 0;
    for (const key of targets) {
      try {
        storage.removeItem(key);
        if (storage.getItem(key) === null) removed += 1;
      } catch (_) {}
    }
    return removed;
  }

  // Enumerate row numbers that have a persisted draft for one document.
  // This is used by the standalone "drafts" filter so rows whose details have
  // not been loaded yet are still visible before the user exits.
  function draftRowNumbers(segments, documentKey, storage) {
    const canonical = canonicalDocumentKey(documentKey);
    const list = Array.isArray(segments) ? segments : [];
    if (!canonical || !storage || typeof storage.length !== "number"
        || typeof storage.key !== "function") return [];
    const byKey = new Map();
    for (const seg of list) {
      if (!seg || seg.key === undefined || seg.key === null) continue;
      byKey.set(String(seg.key), Number(seg.no));
    }
    const rowNoFor = (rowKey) => {
      const mapped = byKey.get(String(rowKey));
      if (Number.isFinite(mapped) && mapped >= 1) return mapped;
      if (/^\d+$/.test(String(rowKey))) {
        const no = Number(rowKey) + 1;
        if (no >= 1 && no <= list.length) return no;
      }
      return 0;
    };
    const prefix = "serapi:draft:v3:" + documentKeyHash(canonical) + ":";
    const out = new Set();
    let length = 0;
    try { length = Number(storage.length) || 0; } catch (_) { return []; }
    for (let i = 0; i < length; i += 1) {
      let key = "";
      try { key = String(storage.key(i) || ""); } catch (_) { continue; }
      let rowKey = "";
      if (key.startsWith(prefix)) {
        const rest = key.slice(prefix.length);
        const split = rest.lastIndexOf(":");
        if (split > 0) rowKey = rest.slice(0, split);
      } else if (key.startsWith("serapi:draft:v2:")) {
        const rest = key.slice("serapi:draft:v2:".length);
        const split = rest.indexOf(":");
        if (split <= 0) continue;
        let raw = "";
        try { raw = decodeURIComponent(rest.slice(0, split)); } catch (_) { continue; }
        if (canonicalDocumentKey(raw) !== canonical) continue;
        const suffix = rest.slice(split + 1);
        const rowSplit = suffix.lastIndexOf(":");
        if (rowSplit > 0) rowKey = suffix.slice(0, rowSplit);
      }
      const no = rowKey ? rowNoFor(rowKey) : 0;
      if (no >= 1) out.add(no);
    }
    return Array.from(out).sort((a, b) => a - b);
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
    documentKeyHashForUrl,
    stableKeyHash,
    hashedKeyAlias,
    draftRowNumbers,
    removeDraftStorage,
    isHashedKeyAlias,
    normalizeRowMemoryMap,
    normalizeQuickTermMap,
    migrateLocalPrivacyStorage,
    clearLocalDocumentData,
    resolveDraftStorageKey,
    normalizeTagRules,
    serializeTagRules,
  };
})();
