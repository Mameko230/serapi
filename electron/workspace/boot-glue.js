// boot-glue.js —— app.js 拆分第六批e-2：boot 胶水（偏好/更新/背景/设置/主页/engine 路由/similar 扫描/boot 序列，纯移动，零行为变化）
window.SerapiBootGlue = (() => {
  'use strict';
  function create(deps) {
    const {
    document,
    $,
    $$,
    PERF_ON,
    perfAdd,
    state,
    esc,
    host,
    i18nText,
    toast,
    toastError,
    tagProfileUi,
    tbDetailPrefs,
    appConfirm,
    applyInfoCollapsed,
    applyUiConfig,
    clearAllTargetText,
    closeQaSettings,
    copySourceToTarget,
    currentProjectProfile,
    isComposing,
    fillProjectQaForm,
    infoSectionCollapsed,
    initDictionarySelection,
    initEditorActions,
    initEngineEvents,
    initFontSettings,
    initHitMenu,
    initOverlays,
    initPunctuationUI,
    initQaSettings,
    initSegmentScrollLoader,
    initSplitter,
    insertHit,
    insertNextTag,
    insertTargetLineBreak,
    limitNumber,
    loadBuildInfo,
    loadSegmentDetail,
    loadWorkspaceSnapshot,
    openAssetCapture,
    openConcordance,
    openFindReplace,
    openJumpDialog,
    openQaSettings,
    openTermEditor,
    pollEngineForRealRows,
    quickAddTerm,
    refreshPageMeta,
    refreshTagProfile,
    refreshWorkspaceFromEngine,
    rejectCurrentSegment,
    renderEditor,
    preloadRememberedRowForBoot,
    restoreRememberedRow,
    renderHitDetail,
    renderHits,
    renderQA,
    renderSegmentList, revealSegmentInList,
    renderSimilar,
    resetHeaderPlaceholder,
    restoreTmReturn,
    saveCurrentSegment,
    scheduleEngineRefresh,
    schedulePunctuationView,
    scheduleStatusSync,
    selectAllTargetText,
    selectHits,
    selectionCoversAllTargets,
    setConnectionState,
    syncTargetEditorLayout,
    targetElementOf,
    toggleFilterBar,
    toggleInfoSection,
    updateDataSource,
    visibleHits,
    getWorkspaceSource,
    clearSegmentMemory,
    getCurrentDocumentUrl,
    getVirtualDocumentUrl,
    getUiConfig,
    getSimilarFullCorpus,
    setSimilarFullCorpus,
    getSimilarScanInFlight,
    setSimilarScanInFlight,
    } = deps;
let workspacePreferencesController = null;

function getWorkspacePreferencesController() {
  if (workspacePreferencesController) return workspacePreferencesController;
  const factory = window.SerapiWorkspacePreferences;
  if (!factory || typeof factory.create !== "function") return null;
  workspacePreferencesController = factory.create({
    document,
    window,
    storage: localStorage,
    getTagProfileProjectKey: () => tagProfileUi.getTagProfileProjectKey(),
    renderSettingsState,
  });
  return workspacePreferencesController;
}

function engineAutoCloseEnabled() {
  const controller = getWorkspacePreferencesController();
  return controller ? controller.engineAutoCloseEnabled() : true;
}

function applyEngineAutoClose(enabled) {
  const controller = getWorkspacePreferencesController();
  if (controller) controller.applyEngineAutoClose(enabled);
}

function quickTermProjectKey() {
  const controller = getWorkspacePreferencesController();
  return controller ? controller.quickTermProjectKey() : "default";
}

function readQuickTermMap() {
  const controller = getWorkspacePreferencesController();
  return controller ? controller.readQuickTermMap() : {};
}

function readQuickTermMemory() {
  const controller = getWorkspacePreferencesController();
  return controller ? controller.readQuickTermMemory() : null;
}

function rememberQuickTerm(tbGuid, tbName) {
  const controller = getWorkspacePreferencesController();
  if (controller) controller.rememberQuickTerm(tbGuid, tbName);
}

function clearQuickTermMemory() {
  const controller = getWorkspacePreferencesController();
  if (controller) controller.clearQuickTermMemory();
}

let updateController = null;

function getUpdateController() {
  if (updateController) return updateController;
  const factory = window.SerapiUpdateCenter;
  if (!factory || typeof factory.create !== "function") return null;
  updateController = factory.create({
    document,
    window,
    storage: localStorage,
    toast,
    i18nText,
  });
  return updateController;
}

function setUpdateState(text) {
  const controller = getUpdateController();
  if (controller) controller.setState(text);
}

function initUpdateProgress() {
  const controller = getUpdateController();
  if (controller) controller.init();
}

function getLastUpdateInfo() {
  const controller = getUpdateController();
  return controller ? controller.getLast() : null;
}

async function runUpdateCheck(manual) {
  const controller = getUpdateController();
  if (controller) await controller.run(manual);
}

function maybeAutoUpdateCheck() {
  const controller = getUpdateController();
  if (controller) controller.maybeAuto();
}

async function skipCurrentUpdate() {
  const controller = getUpdateController();
  if (!controller) return;
  if (!controller.getLast()) await controller.run(true);
  const latest = controller.skipCurrent();
  if (latest) toast(`已跳过 ${latest}`);
}

let windowBackgroundController = null;

function getWindowBackgroundController() {
  if (windowBackgroundController) return windowBackgroundController;
  const factory = window.SerapiWindowBackground;
  if (!factory || typeof factory.create !== "function") return null;
  windowBackgroundController = factory.create({
    document,
    window,
    storage: localStorage,
  });
  return windowBackgroundController;
}

function applyWindowBackgroundConfig(config, persist) {
  const controller = getWindowBackgroundController();
  if (controller) controller.applyConfig(config, persist);
}

function readWindowBackgroundConfigFromControls() {
  const controller = getWindowBackgroundController();
  return controller ? controller.readConfigFromControls() : {};
}

function applyWindowBackground(dataUrl, persist) {
  const controller = getWindowBackgroundController();
  if (controller) controller.apply(dataUrl, persist);
}

async function restoreWindowBackground() {
  const controller = getWindowBackgroundController();
  if (controller) await controller.restore();
}


let settingsWordLimitsController = null;

function getSettingsWordLimitsController() {
  if (settingsWordLimitsController) return settingsWordLimitsController;
  const factory = window.SerapiSettingsWordLimits;
  if (!factory || typeof factory.create !== "function") return null;
  settingsWordLimitsController = factory.create({
    document,
    storage: localStorage,
    currentProjectProfile,
    tagProfile: window.SerapiTagProfile,
    refreshTagProfile,
    fillProjectQaForm,
    getSegments: () => segments,
    getState: () => state,
    loadSegmentDetail,
    limitNumber,
    getProfileSettings: () => tagProfileUi.getTagProfileSettings(),
  });
  return settingsWordLimitsController;
}

function fillSettingsWordLimits(settings) {
  const controller = getSettingsWordLimitsController();
  if (controller) controller.fill(settings);
}

function bindSettingsWordLimits() {
  const controller = getSettingsWordLimitsController();
  if (controller) controller.bindSettings();
}

function bindLimitPopover() {
  const controller = getSettingsWordLimitsController();
  if (controller) controller.bindPopover();
}

const settingsView = window.SerapiSettingsView.create({
  document: window.document,
  getUiConfig: () => getUiConfig(),
  rememberDocumentEnabled,
  currentProjectProfile,
  fillSettingsWordLimits,
  engineAutoCloseEnabled,
  tbDetailPrefs,
  readQuickTermMemory,
  getLastUpdateInfo,
  setUpdateState,
});

function renderSettingsState() { return settingsView.render(); }

async function saveUiConfig(patch) {
  applyUiConfig({ ...uiConfig, ...patch });
  const host = window.serapiHost;
  if (!host) return;
  if (!host.sidecar) {
    if (host.applyWindowChrome) host.applyWindowChrome().catch(() => {});
    return;
  }
  try {
    const reply = await host.sidecar.call("config.update", patch);
    if (reply && reply.ok && reply.result && reply.result.ok) {
      applyUiConfig(reply.result.config || { ...uiConfig, ...patch });
    } else if (host.updateUiConfig) {
      const fallback = await host.updateUiConfig(patch);
      if (fallback && fallback.ok && fallback.config) applyUiConfig(fallback.config);
    }
  } catch (_) {}
  // The sidecar writes app.json, but only the main process can repaint the
  // Windows caption. Without this call a theme switch left the old symbol color.
  try {
    if (host.applyWindowChrome) await host.applyWindowChrome();
  } catch (_) {}
}

let onboardingTourController = null;

function getOnboardingTourController() {
  if (onboardingTourController) return onboardingTourController;
  const factory = window.SerapiOnboardingTour;
  if (!factory || typeof factory.create !== "function") return null;
  onboardingTourController = factory.create({
    document,
    window,
    storage: localStorage,
    getSegments: () => segments,
    toast,
  });
  return onboardingTourController;
}

function initTour() {
  const controller = getOnboardingTourController();
  if (controller) controller.init();
}

function maybeShowTour() {
  const controller = getOnboardingTourController();
  if (controller) controller.maybeShow();
}

let settingsActionsController = null;

function getSettingsActionsController() {
  if (settingsActionsController) return settingsActionsController;
  const factory = window.SerapiSettingsActions;
  if (!factory || typeof factory.create !== "function") return null;
  settingsActionsController = factory.create({
    document,
    window,
    storage: localStorage,
    initUpdateProgress,
    initFontSettings,
    initTour,
    applyInfoCollapsed,
    infoSectionCollapsed,
    toggleInfoSection,
    rememberQuickTerm,
    bindSettingsWordLimits,
    bindLimitPopover,
    initPunctuationUI,
    saveUiConfig,
    getUiConfig: () => getUiConfig(),
    setRememberDocumentEnabled,
    engineAutoCloseEnabled,
    applyEngineAutoClose,
    getTbDetailPrefs: () => tbDetailPrefs,
    setTbDetailPrefs: (value) => { tbDetailPrefs = value; },
    renderHitDetail,
    openQaSettings,
    closeQaSettings,
    toast,
    clearQuickTermMemory,
    runUpdateCheck,
    applyWindowBackground,
    readWindowBackgroundConfigFromControls,
    applyWindowBackgroundConfig,
    restoreWindowBackground,
    skipCurrentUpdate,
    renderSettingsState,
    initQaSettings,
    appConfirm,
    clearSegmentMemory,
    refreshTagProfile,
  });
  return settingsActionsController;
}

function initSettings() {
  const controller = getSettingsActionsController();
  if (controller) controller.init();
}

function openSettings(highlightId) {
  const controller = getSettingsActionsController();
  if (controller) controller.open(highlightId);
}

function showSettingsSection(name) {
  const controller = getSettingsActionsController();
  if (controller) controller.showSection(name);
}

function clearSettingHighlight() {
  const controller = getSettingsActionsController();
  if (controller) controller.clearHighlight();
}

function showConnectError(text) {
  const el = document.querySelector("#welcome");
  const err = document.querySelector("#welcomeError");
  if (err) err.textContent = String(text || "memoQ 页面打不开");
  if (!el) return;
  el.hidden = false;
  const input = document.querySelector("#serverInput");
  if (input) setTimeout(() => { try { input.focus(); input.select(); } catch (_) {} }, 30);
}

// Account/server page is an overlay, not a one-way logout. If a workspace is
// already loaded, expose a back action without going through login again.
let homeViewController = null;

function getHomeViewController() {
  if (homeViewController) return homeViewController;
  const factory = window.SerapiHomeView;
  if (!factory || typeof factory.create !== "function") return null;
  homeViewController = factory.create({
    document,
    window,
    storage: localStorage,
    esc,
    appConfirm,
    toast,
    toastError,
    i18nText,
    setConnectionState,
    showConnectError,
    scheduleEngineRefresh,
    updateDataSource,
    applyUiConfig,
    openSettings,
    runUpdateCheck,
    getSegments: () => segments,
    getCurrentDocumentUrl: () => getCurrentDocumentUrl(),
    getVirtualDocumentUrl: () => getVirtualDocumentUrl(),
    clearSegmentMemory,
    refreshTagProfile,
  });
  return homeViewController;
}

function rememberDocumentEnabled() {
  const controller = getHomeViewController();
  return controller ? !!controller.rememberDocumentEnabled() : false;
}

function setRememberDocumentEnabled(enabled) {
  const controller = getHomeViewController();
  if (controller) controller.setRememberDocumentEnabled(!!enabled);
}

function initHome(config) {
  const controller = getHomeViewController();
  if (controller) controller.initHome(config);
}

function initHomeBindings() {
  const controller = getHomeViewController();
  if (controller) controller.initHomeBindings();
}

async function initWelcome(forceShow) {
  const controller = getHomeViewController();
  return controller ? controller.initWelcome(forceShow) : null;
}

function maybeRestoreSession(config) {
  const controller = getHomeViewController();
  if (controller) controller.maybeRestoreSession(config);
}

function enterWorkspaceView(options) {
  const controller = getHomeViewController();
  if (controller) controller.enterWorkspaceView(options);
}

function showHomeView() {
  const controller = getHomeViewController();
  if (controller) controller.showHomeView();
}

function openConnectionSheet() {
  const controller = getHomeViewController();
  if (controller) controller.openConnectionSheet();
}

function setHomeConfig(config) {
  const controller = getHomeViewController();
  if (controller) controller.setHomeConfig(config);
}

function getHomeConfig() {
  const controller = getHomeViewController();
  return controller ? controller.getHomeConfig() : null;
}

function isEngineAuthRequired() {
  const controller = getHomeViewController();
  return controller ? controller.isEngineAuthRequired() : false;
}

function handleEngineRoute(data) {
  const controller = getHomeViewController();
  if (controller) controller.handleRoute(data);
}

function handleEngineNavFailed(message) {
  const controller = getHomeViewController();
  if (controller) controller.handleEngineNavFailed(message);
}

function handleEngineDocumentOpened() {
  const controller = getHomeViewController();
  if (controller) controller.handleEngineDocumentOpened();
}

let editorActionController = null;

function getEditorActionController() {
  if (editorActionController) return editorActionController;
  const factory = window.SerapiEditorActions;
  if (!factory || typeof factory.create !== "function") return null;
  editorActionController = factory.create({
    document,
    window,
    esc,
    perfAdd,
    perfOn: PERF_ON,
    selectionCoversAllTargets,
    targetElementOf,
    selectAllTargetText,
    clearAllTargetText,
    insertTargetLineBreak,
    isComposing,
    saveCurrentSegment,
    copySourceToTarget,
    rejectCurrentSegment,
    insertNextTag,
    openTermEditor,
    quickAddTerm,
    openFindReplace,
    toggleFilterBar,
    openConcordance,
    openAssetCapture,
    openJumpDialog,
    visibleHits,
    selectHits,
    insertHit,
    refreshWorkspaceFromEngine,
  });
  return editorActionController;
}

document.addEventListener("keydown", (event) => {
  const controller = getEditorActionController();
  if (controller) controller.handleKeydown(event);
});

if (location.hash === "#dark") document.body.classList.add("dark");

let similarOverlayController = null;

function getSimilarOverlayController() {
  if (similarOverlayController) return similarOverlayController;
  const factory = window.SerapiSimilarOverlay;
  if (!factory || typeof factory.create !== "function") return null;
  similarOverlayController = factory.create({
    document,
    window,
    storage: localStorage,
    renderSimilar,
  });
  return similarOverlayController;
}

function initSimilarOverlay() {
  const controller = getSimilarOverlayController();
  if (controller) controller.init();
}

async function scanFullDocumentForSimilar() {
  if (getSimilarScanInFlight()) return;
  const host = window.serapiHost;
  const button = document.querySelector("#similarScan");
  const status = document.querySelector("#similarScanStatus");
  if (!host || !host.invokeEngineApi || !host.sidecar) {
    if (status) status.textContent = "Engine 未就绪";
    return;
  }
  setSimilarScanInFlight(true);
  if (button) { button.disabled = true; button.textContent = "扫描中…"; }
  if (status) status.textContent = "读取全文…";
  try {
    const reply = await host.invokeEngineApi("scanRows", [300]);
    if (!reply || !reply.ok || !reply.value || !reply.value.ok) {
      throw new Error((reply && reply.error) || "扫描失败");
    }
    if (status) status.textContent = `整理 ${reply.value.rows.length} 段…`;
    const normalized = await host.sidecar.call("workspace.normalize", {
      rows: reply.value.rows,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    });
    if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) {
      throw new Error("全文化失败");
    }
    setSimilarFullCorpus((normalized.result.segments || []).map((seg) => ({
      no: Number(seg.no), src: String(seg.src || ""), tgt: String(seg.tgt || ""),
      key: seg.key,
    })));
    if (status) status.textContent = `全文 ${getSimilarFullCorpus().length} 段`;
    const scope = document.querySelector("#similarScope");
    if (scope) scope.textContent = `高精度句式 · 全文 ${getSimilarFullCorpus().length} 段`;
    renderSimilar();
  } catch (err) {
    if (status) {
      const failure = String(err && err.message || err).slice(0, 80);
      status.textContent = i18nText("workspace.toast.scan_failed", { reason: failure }, "扫描失败");
    }
  } finally {
    setSimilarScanInFlight(false);
    if (button) { button.disabled = false; button.textContent = "扫描全文"; }
  }
}

function initSimilarScan() {
  document.querySelector("#similarScan")?.addEventListener("click", () => {
    scanFullDocumentForSimilar().catch(() => {});
  });
}

const STARTUP_TONE_KEY = "serapi:startup-tone";
let startupStartedAt = 0;
let startupTimer = 0;
let startupExitFrame = 0;
let startupExitTimer = 0;
let startupExiting = false;
let startupHidden = false;
let startupForced = false;

function startupEl() { return document.querySelector("#startupSplash"); }
function startupReduced() {
  try {
    if (document.body && document.body.classList && document.body.classList.contains("perf-lite")) return true;
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } catch (_) { return false; }
}
function setStartupTone(tone) {
  const el = startupEl();
  if (el) el.dataset.tone = tone === "dark" ? "dark" : "light";
}
function beginStartupVeil() {
  const el = startupEl();
  if (!el) return;
  startupStartedAt = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
  startupHidden = false;
  startupExiting = false;
  startupForced = false;
  let tone = "light";
  try { if (typeof localStorage !== "undefined" && localStorage.getItem(STARTUP_TONE_KEY) === "dark") tone = "dark"; } catch (_) {}
  setStartupTone(tone);
  el.hidden = false;
  el.classList.remove("is-leaving", "is-fading");
  el.style.removeProperty("--startup-hole");
  el.style.removeProperty("opacity");
  document.body.classList.add("startup-booting");
  window.clearTimeout(startupTimer);
  // Never hold the app forever if boot stalls; the veil is not a second boot gate.
  startupTimer = window.setTimeout(() => { startupForced = true; finishStartupVeil(); }, startupReduced() ? 500 : 2800);
}
function endStartupVeil() {
  const el = startupEl();
  if (el) {
    el.hidden = true;
    el.classList.remove("is-leaving", "is-fading");
    el.style.removeProperty("--startup-hole");
    el.style.removeProperty("opacity");
  }
  document.body.classList.remove("startup-booting");
  startupExiting = false;
  startupHidden = true;
  startupExitFrame = 0;
  window.clearTimeout(startupExitTimer);
  if (typeof PERF_ON !== "undefined" && PERF_ON && typeof perfAdd === "function") {
    const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    perfAdd("bootVeilComplete", Math.max(0, now - startupStartedAt));
  }
}
function finishStartupVeil(options) {
  const el = startupEl();
  if (!el) { document.body.classList.remove("startup-booting"); return; }
  if (startupExiting) return;
  const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
  const min = startupReduced() ? 120 : 650;
  if (!startupForced && !(options && options.force) && now - startupStartedAt < min) {
    window.clearTimeout(startupTimer);
    startupTimer = window.setTimeout(() => finishStartupVeil(), min - (now - startupStartedAt));
    return;
  }
  window.clearTimeout(startupTimer);
  if (el.hidden || startupHidden) { document.body.classList.remove("startup-booting"); return; }
  startupExiting = true;
  // Releasing this class lets the real homeScreen settle from blur/scale; the
  // workspace branch simply reveals the already-rendered workspace through the mask.
  document.body.classList.remove("startup-booting");
  el.classList.add("is-leaving");
  if (startupReduced()) {
    el.classList.add("is-fading");
    startupExitTimer = window.setTimeout(endStartupVeil, 200);
    return;
  }
  const started = now;
  const duration = 820;
  const tick = (at) => {
    const raw = Math.max(0, Math.min(1, ((at || started) - started) / duration));
    const hole = (1 - Math.pow(1 - raw, 3)) * 112;
    const fade = raw < .56 ? 1 : Math.max(0, 1 - (raw - .56) / .44);
    el.style.setProperty("--startup-hole", hole.toFixed(2) + "%");
    el.style.opacity = fade.toFixed(3);
    if (raw < 1) startupExitFrame = window.requestAnimationFrame(tick);
    else endStartupVeil();
  };
  startupExitFrame = window.requestAnimationFrame(tick);
}

async function bootWorkspace() {
  beginStartupVeil();
  const bootPerfStart = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
  const bootMark = (name, extra) => {
    if (typeof PERF_ON !== "undefined" && PERF_ON && typeof perfAdd === "function") {
      perfAdd(name, Math.max(0, ((typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now()) - bootPerfStart), extra);
    }
  };
  bootMark("bootStart", { rows: segments.length });
  if (window.serapiHost && window.serapiHost.platform === "win32") {
    document.body.classList.add("platform-win");
  }
  if (window.serapiHost && window.serapiHost.onWindowState) {
    window.serapiHost.onWindowState((state) => {
      const data = state || {};
      document.body.classList.toggle("is-maximized", !!data.maximized);
      document.body.classList.toggle("is-fullscreen", !!data.fullScreen);
      requestAnimationFrame(syncTargetEditorLayout);
      requestAnimationFrame(schedulePunctuationView);
    });
  }
  initSimilarOverlay();
  initSimilarScan();
  initSplitter();
  initSegmentScrollLoader();
  initEditorActions();
  initDictionarySelection();
  document.body.classList.add("workspace-empty");
  document.body.classList.add("workspace-booting");
  await loadWorkspaceSnapshot();
  bootMark("bootSnapshotReady", { rows: segments.length });
  let bootMemoryPreload = null;
  if (typeof preloadRememberedRowForBoot === "function") {
    try { bootMemoryPreload = preloadRememberedRowForBoot(); } catch (_) {}
  }
  await refreshTagProfile(true);
  bootMark("bootTagProfileReady");
  const config = await initWelcome(false);
  bootMark("bootConfigReady", { rows: segments.length });
  // initWelcome already read the persisted config. Keep it available in the
  // workspace branch too, so "切换文档" uses the configured memoQ root instead
  // of guessing a /memoqweb/editor/ route.
  setHomeConfig(config);
  initSettings();
  initOverlays();
  initEngineEvents();
  loadBuildInfo();
  maybeAutoUpdateCheck();
  if (!segments.length) {
    document.body.classList.remove("workspace-booting");
    initHomeBindings();
    initHome(config);
    finishStartupVeil();
    scheduleEngineRefresh(1200);
    pollEngineForRealRows();
    maybeRestoreSession(config);
    return;
  }
  renderSegmentList();
  renderEditor(segments[state.current]);
  renderQA();
  renderHits();
  bootMark("bootFirstRenderDone", { rows: segments.length });
  initSplitter();
  initSegmentScrollLoader();
  resetHeaderPlaceholder();
  scheduleStatusSync(900);
  setInterval(() => { if (getWorkspaceSource() === "engine-listRows") refreshPageMeta(); }, 5000);
  let restoredRememberedRow = false;
  try { if (bootMemoryPreload) await bootMemoryPreload; } catch (_) {}
  try { restoredRememberedRow = await restoreRememberedRow({ totalAuthoritative: false }); } catch (_) {}
  enterWorkspaceView();
  document.body.classList.remove("workspace-booting");
  const bootVisible = segments[state.current];
  if (bootVisible && typeof revealSegmentInList === "function") revealSegmentInList(bootVisible.no, "center");
  finishStartupVeil();
  scheduleEngineRefresh(2500);
  pollEngineForRealRows();
  if (!restoredRememberedRow) loadSegmentDetail(state.current);
  bootMark("bootRestoreDone", { restored: restoredRememberedRow });
}
    return {
      engineAutoCloseEnabled,
      applyEngineAutoClose,
      quickTermProjectKey,
      readQuickTermMap,
      readQuickTermMemory,
      rememberQuickTerm,
      clearQuickTermMemory,
      setUpdateState,
      initUpdateProgress,
      getLastUpdateInfo,
      runUpdateCheck,
      maybeAutoUpdateCheck,
      applyWindowBackgroundConfig,
      readWindowBackgroundConfigFromControls,
      applyWindowBackground,
      restoreWindowBackground,
      fillSettingsWordLimits,
      bindSettingsWordLimits,
      bindLimitPopover,
      renderSettingsState,
      saveUiConfig,
      initTour,
      maybeShowTour,
      initSettings,
      openSettings,
      showSettingsSection,
      clearSettingHighlight,
      showConnectError,
      initHome,
      initHomeBindings,
      initWelcome,
      maybeRestoreSession,
      enterWorkspaceView,
      showHomeView,
      openConnectionSheet,
      setHomeConfig,
      getHomeConfig,
      isEngineAuthRequired,
      handleEngineRoute,
      handleEngineNavFailed,
      handleEngineDocumentOpened,
      getEditorActionController,
      initSimilarOverlay,
      scanFullDocumentForSimilar,
      initSimilarScan,
      bootWorkspace,
    };
  }
  return { create };
})();
