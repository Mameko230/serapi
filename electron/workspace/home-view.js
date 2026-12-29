/* Home/welcome surface and remembered-document state. */
(function () {
  if (window.SerapiHomeView) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const storage = deps.storage;
function hasLoadedWorkspace() {
  let hasWorkspace = false;
  try {
    const rows = typeof deps.getSegments === "function" ? deps.getSegments() : [];
    const docUrl = typeof deps.getCurrentDocumentUrl === "function" ? deps.getCurrentDocumentUrl() : "";
    const virtualUrl = typeof deps.getVirtualDocumentUrl === "function" ? deps.getVirtualDocumentUrl() : "";
    hasWorkspace = (Array.isArray(rows) && rows.length > 0) || Boolean(String(docUrl || virtualUrl || ""));
  } catch (_) {
    hasWorkspace = false;
  }
  return hasWorkspace;
}

function syncWelcomeBack() {
  const button = document.querySelector("#welcomeBack");
  if (!button) return;
  const hasWorkspace = hasLoadedWorkspace();
  const hasHome = document.body.classList.contains("home-mode");
  const label = hasWorkspace ? "返回工作区" : "返回首页";
  button.hidden = !(hasWorkspace || hasHome);
  button.textContent = label;
  button.setAttribute("aria-label", label);
}

function closeConnectionSheet() {
  const welcome = document.querySelector("#welcome");
  if (welcome) welcome.hidden = true;
  syncWelcomeBack();
  const host = window.serapiHost;
  if (hasLoadedWorkspace() && host && typeof host.hideEngine === "function") {
    Promise.resolve(host.hideEngine()).catch(() => {});
  }
}

document.querySelector("#welcomeBack")?.addEventListener("click", closeConnectionSheet);

const REMEMBER_DOC_KEY = "serapi:rememberLastDocument";
const LAST_DOC_KEY = "serapi:lastDocumentUrl";
let homeConfig = null;
let homeAutoRestoreTimer = 0;
let homeAutoLoading = false;
let engineAuthRequired = false;
let welcomeRefreshHistory = null;

function readRememberLastDocument() {
  try {
    const raw = storage.getItem(REMEMBER_DOC_KEY);
    // P2-03: explicit opt-in only. The old default-on behavior wrote the real
    // document URL without asking; an absent flag now means "off".
    return raw === "1";
  } catch (_) { return false; }
}

function writeRememberLastDocument(enabled) {
  const wasEnabled = readRememberLastDocument();
  try { storage.setItem(REMEMBER_DOC_KEY, enabled ? "1" : "0"); } catch (_) {}
  // Clear project Tag rules / row memory only on the explicit on -> off
  // transition. A connect while the switch is already off must not erase tag
  // profiles the user configured in the meantime.
  if (!enabled && wasEnabled) {
    clearLocalDocumentTraces({ drafts: false });
  }
  syncRememberDocumentControl();
}

function readLastDocument() {
  try {
    return String(storage.getItem(LAST_DOC_KEY) || "").trim();
  } catch (_) { return ""; }
}

function writeLastDocument(url) {
  const text = String(url || "").trim();
  if (!text || !/^https?:\/\//i.test(text)) return;
  try { storage.setItem(LAST_DOC_KEY, text); } catch (_) {}
  updateHomeActions();
}

function clearLastDocument() {
  try { storage.removeItem(LAST_DOC_KEY); } catch (_) {}
  updateHomeActions();
}

// P2-03: one owner for local document traces. Row memory gets its in-memory
// restore state cleared through segment-select; persistence-core removes the
// on-disk keys (last URL, row memory map, project tag profiles) and never
// touches drafts unless the explicit "clear local document traces" entry asks
// for `{ drafts: true }`.
function clearLocalDocumentTraces(options) {
  const opts = options || {};
  try { if (typeof deps.clearSegmentMemory === "function") deps.clearSegmentMemory(); } catch (_) {}
  const core = window.SerapiPersistenceCore;
  let result = null;
  if (core && typeof core.clearLocalDocumentData === "function") {
    try { result = core.clearLocalDocumentData(storage, { drafts: opts.drafts === true }); } catch (_) { result = null; }
  } else {
    try { storage.removeItem(LAST_DOC_KEY); } catch (_) {}
  }
  if (result && result.ok === false && typeof deps.toast === "function") {
    try { deps.toast("本机文档数据未能全部清除，请在“设置 → 术语与记忆”中重试"); } catch (_) {}
  }
  updateHomeActions();
  if (typeof deps.refreshTagProfile === "function") {
    try { Promise.resolve(deps.refreshTagProfile(true)).catch(() => {}); } catch (_) {}
  }
  return result;
}

// Read-through migration at boot: hash legacy row-memory/tag-profile/quick-term
// keys and drop a leftover full document URL when no explicit opt-in is saved.
// Drafts are intentionally untouched (P0-03).
function migrateLocalPrivacyOnBoot() {
  const core = window.SerapiPersistenceCore;
  if (!core || typeof core.migrateLocalPrivacyStorage !== "function") return;
  try {
    core.migrateLocalPrivacyStorage(storage, { dropLastDocument: !readRememberLastDocument() });
  } catch (_) {}
}

function sameOrigin(a, b) {
  try { return new URL(a).origin === new URL(b).origin; } catch (_) { return false; }
}

function isDocumentUrl(url) {
  try {
    const path = new URL(String(url || "")).pathname || "";
    return /\/memoqweb\/editor\/projects\/[^/]+\/docs\//i.test(path);
  } catch (_) { return false; }
}

function syncRememberDocumentControl() {
  const box = document.querySelector("#rememberDocument");
  if (box) box.checked = readRememberLastDocument();
}

function updateHomeActions() {
  const config = homeConfig || {};
  const server = String(config.memoq_url || "").trim();
  const remember = readRememberLastDocument();
  const last = remember ? readLastDocument() : "";
  const hasLast = !!(last && (!server || sameOrigin(last, server)));
  const connect = document.querySelector("#homeConnect");
  const openLast = document.querySelector("#homeOpenLast");
  const openEngine = document.querySelector("#homeOpenEngine");
  if (connect) connect.textContent = server ? "更换连接" : "连接 memoQ";
  if (openLast) openLast.hidden = !hasLast;
  if (openEngine) openEngine.hidden = !server;
}

function setHomeStatus(text, tone) {
  const el = document.querySelector("#homeStatus");
  if (!el) return;
  el.textContent = String(text || "");
  el.classList.toggle("loading", tone === "loading");
  el.classList.toggle("error", tone === "error");
  el.classList.toggle("connected", tone === "connected");
}

function showHomeView() {
  const home = document.querySelector("#homeScreen");
  if (!home) return;
  clearViewTransition();
  if (home.classList) home.classList.remove("is-leaving");
  document.body.classList.remove("view-entering-workspace");
  document.body.classList.add("workspace-empty", "home-mode");
  home.hidden = false;
  const welcome = document.querySelector("#welcome");
  if (welcome) welcome.hidden = true;
  deps.updateDataSource();
}

let viewLeaveTimer = 0;
let viewEnterTimer = 0;

function clearViewTransition() {
  clearTimeout(viewLeaveTimer);
  clearTimeout(viewEnterTimer);
  viewLeaveTimer = 0;
  viewEnterTimer = 0;
}

function enterWorkspaceView(options) {
  const home = document.querySelector("#homeScreen");
  const welcome = document.querySelector("#welcome");
  const animate = !!(options && options.animate);
  let reduced = false;
  try { reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (_) {}
  const fromHome = !!(home && !home.hidden) || document.body.classList.contains("home-mode");
  clearViewTransition();
  if (home && home.classList) home.classList.remove("is-leaving");
  document.body.classList.remove("view-entering-workspace");
  if (animate && fromHome && !reduced && !document.body.classList.contains("startup-booting")) {
    // Welcome/home hands off first; the workspace settles in only after the
    // card has left, so the app grid never lays out two full pages at once.
    if (welcome) welcome.hidden = true;
    homeAutoLoading = false;
    clearTimeout(homeAutoRestoreTimer);
    if (home && home.classList) home.classList.add("is-leaving");
    viewLeaveTimer = setTimeout(() => {
      if (home) { home.hidden = true; if (home.classList) home.classList.remove("is-leaving"); }
      document.body.classList.remove("workspace-empty", "home-mode");
      document.body.classList.add("view-entering-workspace");
      viewEnterTimer = setTimeout(() => document.body.classList.remove("view-entering-workspace"), 420);
    }, 280);
    return;
  }
  if (home) home.hidden = true;
  document.body.classList.remove("workspace-empty", "home-mode", "view-entering-workspace");
  if (welcome) welcome.hidden = true;
  homeAutoLoading = false;
  clearTimeout(homeAutoRestoreTimer);
}

function openConnectionSheet() {
  const welcome = document.querySelector("#welcome");
  if (!welcome) return;
  welcome.hidden = false;
  syncWelcomeBack();
  if (typeof welcomeRefreshHistory === "function") welcomeRefreshHistory().catch(() => {});
  const input = document.querySelector("#serverInput");
  if (input) setTimeout(() => { try { input.focus(); input.select(); } catch (_) {} }, 30);
}

async function rememberCurrentDocument() {
  if (!readRememberLastDocument()) return;
  const host = window.serapiHost;
  if (!host || !host.info) return;
  try {
    const info = await host.info();
    const url = String((info && info.engineUrl) || "");
    if (isDocumentUrl(url)) writeLastDocument(url);
  } catch (_) {}
}

function handleEngineRoute(data) {
  const kind = String((data && data.kind) || "");
  if (!kind) return;
  if (kind === "document") {
    engineAuthRequired = false;
    if (document.body.classList.contains("home-mode")) {
      setHomeStatus("文档已打开，正在载入工作区…", "loading");
    }
    return;
  }
  if (!document.body.classList.contains("home-mode")) return;
  homeAutoLoading = false;
  clearTimeout(homeAutoRestoreTimer);
  if (kind === "login") {
    engineAuthRequired = true;
    deps.setConnectionState(false);
    setHomeStatus("登录已过期。点“连接 memoQ”重新登录。", "error");
  } else if (kind === "server") {
    engineAuthRequired = false;
    deps.setConnectionState(true);
    setHomeStatus("已连接 memoQ。打开任务列表选择文档。", "connected");
    updateHomeActions();
  }
}

async function maybeRestoreSession(config) {
  migrateLocalPrivacyOnBoot();
  const host = window.serapiHost;
  if (!host || !host.loadEngine || !config || !config.memoq_url) {
    setHomeStatus("还没有连接 memoQ。连接后就可以开始翻译。", "");
    return;
  }
  const server = String(config.memoq_url || "").trim();
  const last = readRememberLastDocument() ? readLastDocument() : "";
  const hasLast = !!(last && sameOrigin(last, server));
  homeAutoLoading = true;
  clearTimeout(homeAutoRestoreTimer);
  setHomeStatus(hasLast ? "正在恢复上次文档…" : "正在连接 memoQ…", "loading");
  updateHomeActions();
  try {
    const loaded = await host.loadEngine(hasLast ? last : server, { show: false });
    if (!loaded || !loaded.ok) {
      homeAutoLoading = false;
      setHomeStatus("连接失败。点“连接 memoQ”重试。", "error");
      return;
    }
    homeAutoRestoreTimer = setTimeout(() => {
      if (!document.body.classList.contains("home-mode") || !homeAutoLoading) return;
      homeAutoLoading = false;
      setHomeStatus("连接超时。点“连接 memoQ”或“打开 memoQ”继续。", "error");
      updateHomeActions();
    }, 15000);
  } catch (_) {
    homeAutoLoading = false;
    setHomeStatus("连接失败。点“连接 memoQ”重试。", "error");
  }
}

function initHome(config) {
  migrateLocalPrivacyOnBoot();
  homeConfig = config || {};
  showHomeView();
  updateHomeActions();
  const recent = document.querySelector("#homeRecent");
  if (recent) {
    const names = homeConfig.server_names || {};
    const items = (homeConfig.server_history || []).filter(Boolean).slice(0, 4);
    recent.innerHTML = items.map((url) => {
      let host = url;
      try { host = new URL(url).host || url; } catch (_) {}
      const label = names[url] ? names[url] + " · " + host : host;
      return `<button type="button" data-home-server="${esc(url)}">${esc(label)}</button>`;
    }).join("");
    recent.hidden = !items.length;
    recent.querySelectorAll("[data-home-server]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.querySelector("#serverInput");
        if (input) input.value = btn.dataset.homeServer || "";
        openConnectionSheet();
      });
    });
  }
  setHomeStatus(homeConfig.memoq_url ? "正在准备上次的会话…" : "还没有连接 memoQ。连接后就可以开始翻译。", homeConfig.memoq_url ? "loading" : "");
}

function initHomeBindings() {
  if (initHomeBindings.bound) return;
  initHomeBindings.bound = true;
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
    const welcome = document.querySelector("#welcome");
    if (!welcome || welcome.hidden) return;
    event.preventDefault();
    closeConnectionSheet();
  }, true);
  if (window.serapiHost && typeof window.serapiHost.onCloseWelcome === "function") {
    window.serapiHost.onCloseWelcome(() => {
      const welcome = document.querySelector("#welcome");
      if (welcome && !welcome.hidden) closeConnectionSheet();
    });
  }
  document.querySelector("#homeConnect")?.addEventListener("click", () => openConnectionSheet());
  document.querySelector("#homeOpenLast")?.addEventListener("click", async () => {
    const last = readLastDocument();
    if (!last) { openConnectionSheet(); return; }
    setHomeStatus("正在打开上次文档…", "loading");
    const host = window.serapiHost;
    if (host && host.loadEngine) {
      const loaded = await host.loadEngine(last, { show: false }).catch(() => null);
      if (!loaded || !loaded.ok) setHomeStatus("上次文档打不开，点“连接 memoQ”重试。", "error");
    }
  });
  document.querySelector("#homeOpenEngine")?.addEventListener("click", async () => {
    const host = window.serapiHost;
    if (!host) return;
    if (homeConfig && homeConfig.memoq_url && host.loadEngine) {
      const loaded = await host.loadEngine(homeConfig.memoq_url, { show: true }).catch(() => null);
      if (!loaded || !loaded.ok) { openConnectionSheet(); return; }
    } else if (host.showEngine) {
      host.showEngine();
    }
  });
  document.querySelector("#homeSettings")?.addEventListener("click", () => deps.openSettings());
  document.querySelector("#homeCheckUpdate")?.addEventListener("click", () => deps.runUpdateCheck(true));
}

async function initWelcome(forceShow) {
  migrateLocalPrivacyOnBoot();
  const el = document.querySelector("#welcome");
  const host = window.serapiHost;
  if (!el) return;
  if (!host || !host.sidecar) return;
  let config = null;
  try {
    const reply = await host.sidecar.call("config.get", {});
    config = reply && reply.ok ? reply.result : null;
  } catch (_) {}
  deps.applyUiConfig(config);
  const query = new URLSearchParams(window.location.search);
  const force = query.has("welcome") || window.location.hash === "#welcome";
  // The connection form is an explicit surface. Boot shows home instead;
  // ?welcome remains available for diagnostics and smoke tests.
  const shouldShow = !!forceShow || force;
  const input = document.querySelector("#serverInput");
  const nameInput = document.querySelector("#serverName");
  const remember = document.querySelector("#serverRemember");
  const history = document.querySelector("#serverHistory");
  let nameFromHistory = false;
  let selectedHistoryUrl = "";
  if (config && config.memoq_url) input.value = config.memoq_url;
  if (config && config.memoq_url && nameInput) {
    nameInput.value = String((config.server_names || {})[config.memoq_url] || "");
  }
  const serverLabel = (url, names) => {
    const name = String((names || {})[url] || "").trim();
    let host = url;
    try { host = new URL(url).host || url; } catch (_) {}
    return name ? `（${name}）${host}` : host;
  };
  const renderHistory = (cfg) => {
    if (!history) return;
    const names = (cfg && cfg.server_names) || {};
    const items = ((cfg && cfg.server_history) || []).filter(Boolean).slice(0, 4);
    history.innerHTML = items.map((url) => `
      <span class="quick-server" title="${esc(url)}">
        <button type="button" class="quick-server-fill" data-url="${esc(url)}">${esc(serverLabel(url, names))}</button>
        <button type="button" class="quick-server-remove" data-url="${esc(url)}" title="从常用服务器中移除">×</button>
      </span>`).join("");
    history.querySelectorAll(".quick-server-fill").forEach((btn) => {
      btn.addEventListener("click", () => {
        input.value = btn.dataset.url;
        selectedHistoryUrl = btn.dataset.url;
        nameFromHistory = true;
        if (nameInput) nameInput.value = String(names[btn.dataset.url] || "");
        if (remember) remember.checked = true;
        input.focus();
      });
    });
    history.querySelectorAll(".quick-server-remove").forEach((btn) => {
      btn.addEventListener("click", async (event) => {
        event.stopPropagation();
        const url = btn.dataset.url;
        const ok = await appConfirm({
          title: "移除这台服务器？",
          body: `${serverLabel(url, names)}\n会从本机历史移除这台服务器，不会退出当前账号。\n同时清除本机记住的上次文档、全部段记忆和项目 Tag 规则（未保存的草稿会保留，可在“设置 → 术语与记忆 → 清除本机文档痕迹”中单独清除）。`,
          okText: "移除",
        });
        if (!ok) return;
        try {
          const reply = await host.sidecar.call("config.forget_server", { url });
          if (!reply || !reply.ok || !reply.result || !reply.result.ok) {
            toast("移除失败，请稍后再试");
            return;
          }
          // Only after the server forget succeeded do we drop document traces.
          clearLocalDocumentTraces({ drafts: false });
          config = reply.result.config || config;
          renderHistory(config);
          if (input.value.trim() === url) {
            input.value = "";
            if (nameInput) nameInput.value = "";
            selectedHistoryUrl = "";
            nameFromHistory = false;
          }
        } catch (_) {
          toast("移除失败，请稍后再试");
        }
      });
    });
  };
  if (config) renderHistory(config);
  syncRememberDocumentControl();
  const rememberDocument = document.querySelector("#rememberDocument");
  rememberDocument?.addEventListener("change", () => {
    writeRememberLastDocument(!!rememberDocument.checked);
  });
  welcomeRefreshHistory = async () => {
    try {
      const reply = await host.sidecar.call("config.get", {});
      if (!reply || !reply.ok || !reply.result) return;
      config = reply.result;
      renderHistory(config);
      if (config.memoq_url) input.value = config.memoq_url;
      if (nameInput) nameInput.value = String((config.server_names || {})[input.value.trim()] || "");
    } catch (_) {}
  };
  if (shouldShow) {
    el.hidden = false;
    input.focus();
    input.select();
  }

  const error = document.querySelector("#welcomeError");
  const connect = async () => {
    const raw = String(input.value || "").trim();
    if (!/^https?:\/\/[^\s]+$/i.test(raw)) {
      error.textContent = "请输入完整的 http(s) 服务器地址。";
      input.focus();
      return;
    }
    const name = String((nameInput && nameInput.value) || "").trim().slice(0, 120);
    const shouldSave = !remember || !!remember.checked;
    const rememberDoc = document.querySelector("#rememberDocument");
    // Default opt-out must hold even if the checkbox is unavailable.
    writeRememberLastDocument(!!(rememberDoc && rememberDoc.checked));
    const previousLast = readLastDocument();
    if (previousLast && !sameOrigin(previousLast, raw)) clearLastDocument();
    homeConfig = Object.assign({}, homeConfig || {}, { memoq_url: raw });
    updateHomeActions();
    error.textContent = "";
    const btn = document.querySelector("#connectBtn");
    btn.disabled = true;
    btn.textContent = "连接中…";
    try {
      if (shouldSave) {
        const saved = await host.sidecar.call("config.remember_server", { url: raw, name });
        let savedOk = !!(saved && saved.ok && saved.result && saved.result.ok);
        if (!savedOk && host.rememberServer) {
          const fallback = await host.rememberServer(raw, name);
          savedOk = !!(fallback && fallback.ok);
        }
        if (!savedOk) {
          // Some Windows profiles deny writes to ~/.serapi. Do not block the
          // actual connection for a persistence failure; warn and continue.
          error.textContent = "";
          toast("服务器地址未能保存，但本次连接继续");
        }
      }
      const loaded = await host.loadEngine(raw);
      if (!loaded || !loaded.ok) {
        const reason = deps.toastError(loaded && loaded.error);
        error.textContent = deps.i18nText("workspace.toast.open_engine_failed", { reason }, reason);
        return;
      }
      el.hidden = true;
    } catch (err) {
      const reason = String(err && err.message || err);
      error.textContent = deps.i18nText("workspace.toast.connect_failed", { reason }, reason);
    } finally {
      btn.disabled = false;
      btn.textContent = "连接";
    }
  };
  document.querySelector("#connectBtn").addEventListener("click", connect);
  input.addEventListener("input", () => {
    if (nameFromHistory && input.value.trim() !== selectedHistoryUrl) {
      if (nameInput) nameInput.value = "";
      nameFromHistory = false;
      selectedHistoryUrl = "";
    }
  });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") connect(); });
  if (nameInput) {
    nameInput.addEventListener("input", () => { nameFromHistory = false; });
    nameInput.addEventListener("keydown", (e) => { if (e.key === "Enter") connect(); });
  }
  return config;
}

function handleEngineNavFailed(message) {
  deps.setConnectionState(false);
  if (document.body.classList.contains("home-mode")
      && document.querySelector("#welcome")?.hidden) {
    homeAutoLoading = false;
    clearTimeout(homeAutoRestoreTimer);
    setHomeStatus("memoQ 页面打不开。点“连接 memoQ”重试。", "error");
    updateHomeActions();
    return;
  }
  deps.showConnectError(String(message || "memoQ 页面打不开"));
}

function handleEngineDocumentOpened() {
  engineAuthRequired = false;
  deps.setConnectionState(true);
  rememberCurrentDocument();
  if (document.body.classList.contains("home-mode")) {
    setHomeStatus("文档已打开，正在载入工作区…", "loading");
  }
  deps.scheduleEngineRefresh(60);
}


    return {
      initHome,
      initHomeBindings,
      initWelcome,
      maybeRestoreSession,
      enterWorkspaceView,
      showHomeView,
      openConnectionSheet,
      closeConnectionSheet,
      setHomeConfig: (config) => { homeConfig = config || homeConfig || {}; },
      getHomeConfig: () => homeConfig,
      rememberDocumentEnabled: readRememberLastDocument,
      setRememberDocumentEnabled: (enabled) => { writeRememberLastDocument(!!enabled); },
      isEngineAuthRequired: () => engineAuthRequired,
      handleRoute: handleEngineRoute,
      handleEngineNavFailed,
      handleEngineDocumentOpened,
    };
  }

  window.SerapiHomeView = { create };
})();
