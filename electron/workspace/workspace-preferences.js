/* Persisted workspace preferences: quick term memory and engine auto-close. */
(function () {
  if (window.SerapiWorkspacePreferences) return;

  function create(deps) {
    const window = deps.window;
    const document = deps.document;
    const storage = deps.storage;
const ENGINE_AUTO_CLOSE_KEY = "serapi:engineAutoClose";
const QUICK_TERM_KEY = "serapi:quickTermMemory";
const QUICK_TERM_MAP_KEY = "serapi:quickTermMemoryByProject";

function engineAutoCloseEnabled() {
  try { return storage.getItem(ENGINE_AUTO_CLOSE_KEY) !== "0"; } catch (_) { return true; }
}

function applyEngineAutoClose(enabled) {
  try { storage.setItem(ENGINE_AUTO_CLOSE_KEY, enabled ? "1" : "0"); } catch (_) {}
  const box = document.querySelector("#engineAutoClose");
  if (box) box.checked = !!enabled;
  if (window.serapiHost && window.serapiHost.setEngineAutoClose) {
    window.serapiHost.setEngineAutoClose(!!enabled).catch(() => {});
  }
}

function quickTermProjectKey() {
  return String(deps.getTagProfileProjectKey() || "").trim() || "default";
}

// P2-03: the map is persisted under the hashed project alias so the real
// origin|projectGuid never appears in localStorage. quickTermProjectKey stays
// the logical key for callers/UI; legacy plaintext map keys are migrated on
// the next read.
function quickTermStorageKey() {
  const project = quickTermProjectKey();
  const core = window.SerapiPersistenceCore;
  if (core && typeof core.hashedKeyAlias === "function") {
    try {
      const alias = core.hashedKeyAlias(project);
      if (alias) return alias;
    } catch (_) {}
  }
  return project;
}

function readQuickTermMap() {
  let data = {};
  try {
    const parsed = JSON.parse(storage.getItem(QUICK_TERM_MAP_KEY) || "{}");
    data = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (_) { data = {}; }
  const core = window.SerapiPersistenceCore;
  if (!core || typeof core.normalizeQuickTermMap !== "function") return data;
  const normalized = core.normalizeQuickTermMap(data);
  if (normalized.changed) {
    try {
      // Read-through migration: serve the normalized map even when the write
      // fails; the legacy plaintext entry stays on disk until a write succeeds.
      storage.setItem(QUICK_TERM_MAP_KEY, JSON.stringify(normalized.map));
    } catch (_) {}
  }
  return normalized.map;
}

function readQuickTermMemory() {
  const map = readQuickTermMap();
  // Compare the logical project key for the "project known?" guard; only the
  // persisted map key uses the hashed alias.
  const project = quickTermProjectKey();
  const storageKey = quickTermStorageKey();
  const scoped = map[storageKey];
  if (scoped && scoped.guid) return scoped;
  // One-time migration from the old global selection. Only migrate after the
  // project key is known, and only when the per-project map is empty; never
  // let the legacy entry leak into every other project.
  if (project !== "default" && Object.keys(map).length === 0) {
    try {
      const data = JSON.parse(storage.getItem(QUICK_TERM_KEY) || "null");
      if (data && data.guid) {
        map[storageKey] = data;
        storage.setItem(QUICK_TERM_MAP_KEY, JSON.stringify(map));
        storage.removeItem(QUICK_TERM_KEY);
        return data;
      }
    } catch (_) {}
  }
  return null;
}

function rememberQuickTerm(tbGuid, tbName) {
  if (!tbGuid) return;
  const entry = { guid: String(tbGuid), name: String(tbName || "") };
  const map = readQuickTermMap();
  map[quickTermStorageKey()] = entry;
  try {
    storage.setItem(QUICK_TERM_MAP_KEY, JSON.stringify(map));
    storage.removeItem(QUICK_TERM_KEY);
  } catch (_) {}
  deps.renderSettingsState();
}

function clearQuickTermMemory() {
  const map = readQuickTermMap();
  delete map[quickTermStorageKey()];
  try {
    storage.setItem(QUICK_TERM_MAP_KEY, JSON.stringify(map));
    storage.removeItem(QUICK_TERM_KEY);
  } catch (_) {}
  deps.renderSettingsState();
}

    return {
      engineAutoCloseEnabled,
      applyEngineAutoClose,
      quickTermProjectKey,
      readQuickTermMap,
      readQuickTermMemory,
      rememberQuickTerm,
      clearQuickTermMemory,
    };
  }

  window.SerapiWorkspacePreferences = { create };
})();
