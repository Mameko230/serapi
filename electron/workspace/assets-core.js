/* Personal asset model: local entries, lookup, import normalization and export. */
(function () {
  if (window.SerapiAssetsCore) return;

  function create(deps) {
    const storage = deps.storage;
    const key = deps.key;
function localPersonalEntries() {
  try {
    const data = JSON.parse(storage.getItem(key) || "[]");
    return Array.isArray(data) ? data : [];
  } catch (_) { return []; }
}

function saveLocalPersonal(entry) {
  const entries = localPersonalEntries();
  const term = String(entry.term || "").trim();
  const translation = String(entry.translation || "").trim();
  if (!term || !translation) return false;
  let item = entries.find((x) => String(x.term || "") === term);
  if (!item) { item = { term, reading: "", translations: [], created: Date.now() }; entries.push(item); }
  if (entry.reading) item.reading = String(entry.reading).trim();
  if (entry.tags !== undefined) item.tags = String(entry.tags || "").trim();
  if (entry.status) item.status = String(entry.status || "验证中");
  if (entry.example !== undefined) item.example = String(entry.example || "").trim();
  item.translations = item.translations || [];
  item.translations.unshift({ text: translation, note: String(entry.note || "").trim() });
  try { storage.setItem(key, JSON.stringify(entries)); return true; } catch (_) { return false; }
}

function localPersonalLookup(word) {
  const needle = String(word || "").trim();
  if (!needle) return null;
  const entry = localPersonalEntries().find((item) => String(item.term || "") === needle);
  if (!entry) return null;
  const translation = (entry.translations && entry.translations[0]) || null;
  if (!translation) return null;
  return { word: entry.term, name: "个人词库（本机）", entry: String(translation.text || "") };
}

function assetExportPayload() {
  return {
    format: "serapi-personal-assets",
    version: 1,
    exportedAt: new Date().toISOString(),
    entries: sanitizeAssetEntries().map((entry) => ({
      term: String(entry.term || "").trim(),
      reading: String(entry.reading || "").trim(),
      tags: String(entry.tags || "").trim(),
      status: String(entry.status || "验证中").trim() || "验证中",
      example: String(entry.example || "").trim(),
      created: Number(entry.created) || Date.now(),
      translations: (Array.isArray(entry.translations) ? entry.translations : [])
        .filter((tr) => tr && String(tr.text || "").trim())
        .map((tr) => ({ text: String(tr.text).trim(), note: String(tr.note || "").trim() })),
    })).filter((entry) => entry.term && entry.translations.length),
  };
}

function normalizeImportedAssets(raw) {
  const source = raw && Array.isArray(raw.entries) ? raw.entries : (Array.isArray(raw) ? raw : null);
  if (!source) throw new Error("文件不是 Serapi 个人资产 JSON");
  const out = [];
  const seen = new Set();
  for (const item of source) {
    if (!item || typeof item !== "object") continue;
    const term = String(item.term || "").trim();
    if (!term || seen.has(term)) continue;
    const translations = (Array.isArray(item.translations) ? item.translations : [])
      .filter((tr) => tr && String(tr.text || "").trim())
      .map((tr) => ({ text: String(tr.text).trim(), note: String(tr.note || "").trim() }));
    if (!translations.length) continue;
    seen.add(term);
    out.push({
      term,
      reading: String(item.reading || "").trim(),
      tags: String(item.tags || "").trim(),
      status: String(item.status || "验证中").trim() || "验证中",
      example: String(item.example || "").trim(),
      created: Number(item.created) || Date.now(),
      translations,
    });
    if (out.length >= 5000) break;
  }
  return out;
}

function sanitizeAssetEntries() {
  return localPersonalEntries().filter((e) => e && String(e.term || "").trim());
}


    function replaceAll(entries) {
      try { storage.setItem(key, JSON.stringify(Array.isArray(entries) ? entries : [])); return true; }
      catch (_) { return false; }
    }

    function remove(term) {
      const next = localPersonalEntries().filter((entry) => String(entry.term || "") !== String(term || ""));
      if (!replaceAll(next)) return null;
      return next;
    }

    // True when renaming/adopting `newTerm` would land on a different existing
    // entry, using the same exact term lookup as localPersonalLookup/save/remove.
    function renameConflict(term, newTerm) {
      const from = String(term == null ? "" : term);
      const to = String(newTerm == null ? "" : newTerm);
      if (!to || to === from) return false;
      return localPersonalEntries().some((entry) => String((entry && entry.term) || "") === to);
    }

    function update(term, patch) {
      const entries = localPersonalEntries();
      const item = entries.find((entry) => String(entry.term || "") === String(term || ""));
      if (!item) return false;
      if (patch.newTerm && patch.newTerm !== item.term) {
        // Renaming onto another existing term would create two entries with
        // the same primary key (lookup/remove use the exact term). Fail
        // explicitly before mutating anything in the stored library.
        if (entries.some((entry) => entry !== item && String(entry.term || "") === String(patch.newTerm))) {
          return false;
        }
        item.term = patch.newTerm;
      }
      if (patch.reading !== undefined) item.reading = String(patch.reading || "");
      if (patch.tags !== undefined) item.tags = String(patch.tags || "");
      if (patch.status !== undefined) item.status = String(patch.status || "验证中");
      if (patch.example !== undefined) item.example = String(patch.example || "");
      item.translations = item.translations || [];
      if (patch.translation !== undefined) {
        if (!item.translations.length) item.translations.push({ text: String(patch.translation), note: "" });
        else item.translations[0].text = String(patch.translation);
      }
      if (patch.note !== undefined && item.translations.length) item.translations[0].note = String(patch.note || "");
      return replaceAll(entries);
    }

    function mergeImported(imported) {
      const entries = sanitizeAssetEntries().slice();
      for (const entry of imported || []) {
        const existing = entries.find((item) => String(item.term || "") === entry.term);
        if (!existing) { entries.push(entry); continue; }
        existing.reading = existing.reading || entry.reading;
        existing.tags = existing.tags || entry.tags;
        existing.status = existing.status || entry.status;
        existing.example = existing.example || entry.example;
        existing.translations = Array.isArray(existing.translations) ? existing.translations : [];
        for (const tr of entry.translations || []) {
          if (!existing.translations.some((old) => old && old.text === tr.text && String(old.note || "") === tr.note)) {
            existing.translations.push(tr);
          }
        }
      }
      return replaceAll(entries) ? entries : null;
    }

    let legacyMergePromise = null;
    const legacyMergeKey = () => String(key || "serapi:personal") + ":legacyMerged";

    // Best-effort mirror of the workspace personal library into personal.json
    // / StarDict. The workspace copy stays authoritative when sidecar writes
    // are blocked, so callers never wait for this to finish before rendering.
    async function syncHost(host) {
      if (!host || !host.sidecar || typeof host.sidecar.call !== "function") return false;
      try {
        const reply = await host.sidecar.call("dictionary.personal.replace", {
          entries: assetExportPayload().entries,
        });
        return !!(reply && reply.ok && reply.result && reply.result.ok);
      } catch (_) { return false; }
    }

    // One-time merge of legacy personal.json entries into the workspace
    // library. Existing workspace fields (notably the user's chosen status)
    // win; legacy-only entries/translations are kept. The marker prevents a
    // failed sidecar mirror write from resurrecting renamed/deleted entries.
    async function ensureLegacyMerged(host) {
      try { if (storage.getItem(legacyMergeKey()) === "1") return false; } catch (_) {}
      if (!host || !host.sidecar || typeof host.sidecar.call !== "function") return false;
      if (legacyMergePromise) return legacyMergePromise;
      legacyMergePromise = (async () => {
        let reply;
        try {
          reply = await host.sidecar.call("dictionary.personal.export", {});
        } catch (_) { return false; }
        const result = reply && reply.ok ? reply.result : null;
        if (!result || !result.ok) return false;
        const legacy = normalizeImportedAssets({ entries: result.entries || [] });
        if (legacy.length) {
          const merged = mergeImported(legacy);
          if (!merged) return false;
        }
        try { storage.setItem(legacyMergeKey(), "1"); } catch (_) {}
        // Do not make the first dictionary lookup wait for a best-effort
        // sidecar/StarDict mirror write; the workspace library is ready now.
        syncHost(host).catch(() => {});
        return true;
      })().finally(() => { legacyMergePromise = null; });
      return legacyMergePromise;
    }

    return {
      entries: localPersonalEntries,
      save: saveLocalPersonal,
      lookup: localPersonalLookup,
      sanitize: sanitizeAssetEntries,
      exportPayload: assetExportPayload,
      normalizeImported: normalizeImportedAssets,
      replaceAll,
      remove,
      update,
      renameConflict,
      mergeImported,
      ensureLegacyMerged,
      syncHost,
    };
  }

  window.SerapiAssetsCore = { create };
})();
