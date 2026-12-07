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

function readQuickTermMap() {
  try {
    const data = JSON.parse(storage.getItem(QUICK_TERM_MAP_KEY) || "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch (_) { return {}; }
}

function readQuickTermMemory() {
  const map = readQuickTermMap();
  const project = quickTermProjectKey();
  const scoped = map[project];
  if (scoped && scoped.guid) return scoped;
  // One-time migration from the old global selection. Only migrate after the
  // project key is known, and only when the per-project map is empty; never
  // let the legacy entry leak into every other project.
  if (project !== "default" && Object.keys(map).length === 0) {
    try {
      const data = JSON.parse(storage.getItem(QUICK_TERM_KEY) || "null");
      if (data && data.guid) {
        map[project] = data;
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
  map[quickTermProjectKey()] = entry;
  try {
    storage.setItem(QUICK_TERM_MAP_KEY, JSON.stringify(map));
    storage.removeItem(QUICK_TERM_KEY);
  } catch (_) {}
  deps.renderSettingsState();
}

function clearQuickTermMemory() {
  const map = readQuickTermMap();
  delete map[quickTermProjectKey()];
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
