/* Settings shell actions: sections, navigation and control bindings. */
(function () {
  if (window.SerapiSettingsActions) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const storage = deps.storage;
    const TB_DETAIL_PREFS_KEY = "serapi:tbDetailPrefs";
const SETTINGS_SECTION_FOR_ID = {
  settingTheme: "appearance", settingTagDisplay: "appearance", settingTagPalette: "appearance",
  settingFontSize: "editor",
  settingHitOrder: "memory",
  settingQaRules: "quality", settingWordLimits: "quality", settingLineCount: "quality",
  backgroundState: "background", settingBackground: "background",
  updateState: "about", settingUpdate: "about",
};

const SETTINGS_SECTION_KEY = "serapi:lastSettingsSection";
const SETTINGS_SECTIONS = ["appearance", "editor", "memory", "quality", "background", "about"];

function lastSettingsSection() {
  try {
    const value = String(storage.getItem(SETTINGS_SECTION_KEY) || "");
    return SETTINGS_SECTIONS.includes(value) ? value : "appearance";
  } catch (_) { return "appearance"; }
}

function showSettingsSection(name) {
  const section = SETTINGS_SECTIONS.includes(String(name || "")) ? String(name) : "appearance";
  const panel = document.querySelector(`[data-settings-panel="${section}"]`);
  if (!panel) return;
  document.querySelectorAll("[data-settings-panel]").forEach((el) => { el.hidden = el !== panel; });
  document.querySelectorAll("#settingsNav [data-settings-section]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.settingsSection === section);
  });
  try { storage.setItem(SETTINGS_SECTION_KEY, section); } catch (_) {}
}
function initSettings() {
  const overlay = document.querySelector("#settings");
  if (!overlay) return;
  deps.initUpdateProgress();
  deps.initFontSettings();
  deps.initTour();
  deps.applyInfoCollapsed(deps.infoSectionCollapsed());
  document.querySelector("#infoToggleRail")?.addEventListener("click", deps.toggleInfoSection);
  document.querySelector("#infoToggleIcon")?.addEventListener("click", deps.toggleInfoSection);
  document.querySelector("#termBase")?.addEventListener("change", (event) => {
    const select = event.currentTarget;
    const option = select && select.selectedOptions && select.selectedOptions[0];
    if (select && select.value) deps.rememberQuickTerm(select.value, option ? option.textContent : "");
  });
  document.querySelector("#settingsClose").addEventListener("click", () => { overlay.hidden = true; clearSettingHighlight(); });
  document.querySelectorAll("#settingsNav [data-settings-section]").forEach((btn) => {
    btn.addEventListener("click", () => showSettingsSection(btn.dataset.settingsSection));
  });
  deps.bindSettingsWordLimits();
  deps.bindLimitPopover();
  deps.initPunctuationUI();
  document.querySelectorAll("#hitOrder button").forEach((btn) => {
    btn.addEventListener("click", () => deps.saveUiConfig({ hit_order: btn.dataset.hitOrder }));
  });
  document.querySelectorAll("#hitInsertMode button").forEach((btn) => {
    btn.addEventListener("click", () => deps.saveUiConfig({ hit_insert_mode: btn.dataset.hitInsert }));
  });
  overlay.addEventListener("click", (e) => { if (e.target === overlay) { overlay.hidden = true; clearSettingHighlight(); } });
  document.querySelectorAll("#outerTheme button").forEach((btn) => {
    btn.addEventListener("click", () => deps.saveUiConfig({ outer_theme: btn.dataset.outer }));
  });
  document.querySelectorAll("#editorTheme button").forEach((btn) => {
    btn.addEventListener("click", () => deps.saveUiConfig({ editor_theme: btn.dataset.editor }));
  });
  document.querySelector("#tagPalette")?.addEventListener("change", (event) => {
    deps.saveUiConfig({ tag_palette: event.target.value });
  });
  document.querySelectorAll("#tagDisplay button").forEach((btn) => {
    btn.addEventListener("click", () => deps.saveUiConfig({ tag_display: btn.dataset.tagdisplay }));
  });
  document.querySelectorAll("#lineCountMode button").forEach((btn) => {
    btn.addEventListener("click", () => deps.saveUiConfig({ line_count_mode: btn.dataset.linecount === "over" ? "over" : "all" }));
  });
  document.querySelectorAll("#textTone button").forEach((btn) => {
    btn.addEventListener("click", () => deps.saveUiConfig({ text_tone: btn.dataset.texttone }));
  });
  document.querySelectorAll("#uiFontSize button").forEach((btn) => {
    btn.addEventListener("click", () => deps.saveUiConfig({ ui_font_size: btn.dataset.uifont }));
  });
  document.querySelector("#showDictCard")?.addEventListener("change", (event) => {
    deps.saveUiConfig({ show_dict_card: !!(event.target && event.target.checked) });
  });
  document.querySelector("#dictPersonalFirst")?.addEventListener("change", (event) => {
    deps.saveUiConfig({ dict_personal_first: !!(event.target && event.target.checked) });
  });
  document.querySelector("#filterKeepOnStatusChange")?.addEventListener("change", (event) => {
    deps.saveUiConfig({ filter_keep_on_status_change: !!(event.target && event.target.checked) });
  });
  document.querySelectorAll("#lineStyle button").forEach((btn) => {
    btn.addEventListener("click", () => deps.saveUiConfig({ editor_line_style: btn.dataset.line }));
  });
  document.querySelector("#fontMinus").addEventListener("click", () => {
    deps.saveUiConfig({ editor_font_size: Math.max(12, deps.getUiConfig().editor_font_size - 1) });
  });
  document.querySelector("#fontPlus").addEventListener("click", () => {
    deps.saveUiConfig({ editor_font_size: Math.min(28, deps.getUiConfig().editor_font_size + 1) });
  });
  document.querySelector("#detailFontMinus")?.addEventListener("click", () => {
    deps.saveUiConfig({ detail_font_size: Math.max(13, (deps.getUiConfig().detail_font_size || 16) - 1) });
  });
  document.querySelector("#detailFontPlus")?.addEventListener("click", () => {
    deps.saveUiConfig({ detail_font_size: Math.min(20, (deps.getUiConfig().detail_font_size || 16) + 1) });
  });
  document.querySelector("#engineAutoClose")?.addEventListener("change", (event) => {
    deps.applyEngineAutoClose(!!(event.target && event.target.checked));
  });
  document.querySelector("#rememberDocumentSetting")?.addEventListener("change", (event) => {
    if (typeof deps.setRememberDocumentEnabled === "function") {
      deps.setRememberDocumentEnabled(!!(event.target && event.target.checked));
    }
    if (typeof deps.renderSettingsState === "function") deps.renderSettingsState();
  });
  const bindTbPref = (id, key) => {
    document.querySelector(id)?.addEventListener("change", (event) => {
      deps.setTbDetailPrefs({ ...deps.getTbDetailPrefs(), [key]: !!(event.target && event.target.checked) });
      try { storage.setItem(TB_DETAIL_PREFS_KEY, JSON.stringify(deps.getTbDetailPrefs())); } catch (_) {}
      deps.renderHitDetail();
    });
  };
  document.querySelector("#qaRulesEdit")?.addEventListener("click", deps.openQaSettings);
  document.querySelector("#qaSettingsClose")?.addEventListener("click", deps.closeQaSettings);
  document.querySelector("#qaOpenMemoq")?.addEventListener("click", () => {
    if (!window.serapiHost || !window.serapiHost.showEngine) {
      deps.toast("当前没有连接到 memoQ");
      return;
    }
    window.serapiHost.showEngine();
    deps.toast("已打开 memoQ；批量 QA 与一致性检查请在 memoQ 中运行");
  });
  document.querySelector("#qaSettings")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) deps.closeQaSettings();
  });
  bindTbPref("#tbShowLanguages", "languages");
  bindTbPref("#tbShowDefinitions", "definitions");
  bindTbPref("#tbShowExamples", "examples");
  document.querySelector("#quickTermClear")?.addEventListener("click", deps.clearQuickTermMemory);
  document.querySelector("#clearLocalDocumentData")?.addEventListener("click", async () => {
    if (typeof deps.appConfirm !== "function") return;
    const ok = await deps.appConfirm({
      title: "清除本机文档痕迹？",
      body: "将删除本机保存的上次文档地址、全部文档的段记忆、全部项目 Tag 规则和全部本地草稿（包括未保存的译文）。\n此操作不可撤销；不会退出登录，也不会删除词典、服务器列表和其他设置。\n若“记住上次文档”仍开启，继续使用时会重新记录。",
      okText: "清除本机文档痕迹",
    });
    if (!ok) return;
    const core = window.SerapiPersistenceCore;
    if (!core || typeof core.clearLocalDocumentData !== "function") {
      deps.toast("清除失败，请稍后再试");
      return;
    }
    try {
      // Clear in-memory restore timers first so a pending retry cannot rewrite
      // row memory after the confirmed cleanup.
      if (typeof deps.clearSegmentMemory === "function") deps.clearSegmentMemory();
      const result = core.clearLocalDocumentData(storage, { drafts: true });
      if (!result || !result.ok) {
        deps.toast("部分本机文档数据未能清除，请重试");
        return;
      }
      if (typeof deps.refreshTagProfile === "function") {
        try { await deps.refreshTagProfile(true); } catch (_) {}
      }
      deps.toast("已清除本机文档痕迹");
      if (typeof deps.renderSettingsState === "function") deps.renderSettingsState();
    } catch (_) {
      deps.toast("清除失败，请稍后再试");
    }
  });
  document.querySelector("#updateCheck")?.addEventListener("click", () => deps.runUpdateCheck(true));
  const bgFileInput = document.querySelector("#bgFileInput");
  document.querySelector("#backgroundPick")?.addEventListener("click", async () => {
    // Prefer an in-page file picker. Opening a native Electron dialog from a
    // themed workspace window has crashed Electron 45 on some Windows shells.
    if (bgFileInput) { bgFileInput.value = ""; bgFileInput.click(); return; }
    const host = window.serapiHost;
    if (!host || !host.pickBackground) { deps.toast("背景选择不可用"); return; }
    const picked = await host.pickBackground();
    if (picked && picked.ok && picked.dataUrl) {
      deps.applyWindowBackground(picked.dataUrl, true);
      deps.toast("窗口背景已更新");
    } else if (picked && picked.error) {
      deps.toast("背景设置失败：" + picked.error);
    }
  });
  bgFileInput?.addEventListener("change", () => {
    const file = bgFileInput.files && bgFileInput.files[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { deps.toast("图片超过 8MB"); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (!dataUrl) { deps.toast("读取背景图片失败"); return; }
      deps.applyWindowBackground(dataUrl, true);
      deps.toast("窗口背景已更新");
    };
    reader.onerror = () => deps.toast("读取背景图片失败");
    reader.readAsDataURL(file);
  });
  document.querySelector("#backgroundClear")?.addEventListener("click", () => {
    deps.applyWindowBackground("", true);
    deps.toast("窗口背景已清除");
  });
  ["#bgIntensity", "#bgBlur", "#bgDim", "#bgPanelOpacity", "#bgEditorOpacity"].forEach((selector) => {
    document.querySelector(selector)?.addEventListener("input", () => {
      deps.applyWindowBackgroundConfig(deps.readWindowBackgroundConfigFromControls(), true);
    });
  });
  document.querySelector("#bgFit")?.addEventListener("change", () => {
    deps.applyWindowBackgroundConfig(deps.readWindowBackgroundConfigFromControls(), true);
  });
  document.querySelector("#bgEdgeOnly")?.addEventListener("change", () => {
    deps.applyWindowBackgroundConfig(deps.readWindowBackgroundConfigFromControls(), true);
  });
  document.querySelector("#bgClearMode")?.addEventListener("change", () => {
    deps.applyWindowBackgroundConfig(deps.readWindowBackgroundConfigFromControls(), true);
  });
  document.querySelector("#bgPresetClear")?.addEventListener("click", () => {
    const preset = Object.assign({}, deps.readWindowBackgroundConfigFromControls(), {
      intensity: 72, blur: 0, dim: 6, panelOpacity: 70, editorOpacity: 90, clearMode: true,
    });
    deps.applyWindowBackgroundConfig(preset, true);
    deps.toast("已应用清晰壁纸预设");
  });
  document.querySelector("#bgPresetSoft")?.addEventListener("click", () => {
    const preset = Object.assign({}, deps.readWindowBackgroundConfigFromControls(), {
      intensity: 24, blur: 12, dim: 18, panelOpacity: 86, editorOpacity: 96, clearMode: false,
    });
    deps.applyWindowBackgroundConfig(preset, true);
    deps.toast("已恢复柔和毛玻璃预设");
  });
  document.querySelector("#updateSkip")?.addEventListener("click", async () => {
    await deps.skipCurrentUpdate();
  });
  deps.applyEngineAutoClose(deps.engineAutoCloseEnabled());
  deps.restoreWindowBackground();
  deps.renderSettingsState();
}

function clearSettingHighlight() {
  document.querySelectorAll(".setting-row.setting-highlight").forEach((row) => row.classList.remove("setting-highlight"));
}

function openSettings(highlightId) {
  const overlay = document.querySelector("#settings");
  if (!overlay) return;
  overlay.hidden = false;
  deps.renderSettingsState();
  deps.initQaSettings();
  clearSettingHighlight();
  showSettingsSection(SETTINGS_SECTION_FOR_ID[highlightId] || lastSettingsSection());
  if (highlightId) {
    setTimeout(() => {
      const row = document.getElementById(highlightId);
      if (!row) return;
      row.scrollIntoView({ block: "center", behavior: "smooth" });
      row.classList.add("setting-highlight");
    }, 30);
  }
}

    return {
      init: initSettings,
      open: openSettings,
      showSection: showSettingsSection,
      clearHighlight: clearSettingHighlight,
    };
  }

  window.SerapiSettingsActions = { create };
})();
