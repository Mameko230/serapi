/* Settings panel reflects UI config/prefs; all writes stay in app actions. */
(function () {
  if (window.SerapiSettingsView) return;

  function create(deps) {
    const document = deps.document;
    const readUiConfig = typeof deps.getUiConfig === "function" ? deps.getUiConfig : () => deps.uiConfig;
    const currentProjectProfile = deps.currentProjectProfile;
    const fillSettingsWordLimits = deps.fillSettingsWordLimits;
    const engineAutoCloseEnabled = deps.engineAutoCloseEnabled;
    const rememberDocumentEnabled = typeof deps.rememberDocumentEnabled === "function"
      ? deps.rememberDocumentEnabled : () => false;
    const tbDetailPrefs = deps.tbDetailPrefs;
    const readQuickTermMemory = deps.readQuickTermMemory;
    const getLastUpdateInfo = deps.getLastUpdateInfo;
    const setUpdateState = deps.setUpdateState;

    function render() {
      const uiConfig = readUiConfig() || {};
      const font = document.querySelector("#fontValue");
      if (font) font.textContent = String(uiConfig.editor_font_size);
      const detailFont = document.querySelector("#detailFontValue");
      if (detailFont) detailFont.textContent = String(uiConfig.detail_font_size || 16);
      document.querySelectorAll("#outerTheme button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.outer === uiConfig.outer_theme);
      });
      document.querySelectorAll("#editorTheme button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.editor === uiConfig.editor_theme);
      });
      const tagPalette = document.querySelector("#tagPalette");
      if (tagPalette) tagPalette.value = uiConfig.tag_palette;
      document.querySelectorAll("#textTone button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.texttone === (uiConfig.text_tone || "standard"));
      });
      document.querySelectorAll("#uiFontSize button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.uifont === (uiConfig.ui_font_size || "standard"));
      });
      document.querySelectorAll("#tagDisplay button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tagdisplay === uiConfig.tag_display);
      });
      document.querySelectorAll("#lineCountMode button").forEach((btn) => {
        btn.classList.toggle("active", (btn.dataset.linecount || "all") === (uiConfig.line_count_mode || "all"));
      });
      document.querySelectorAll("#lineStyle button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.line === uiConfig.editor_line_style);
      });
      document.querySelectorAll("#hitOrder button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.hitOrder === uiConfig.hit_order);
      });
      document.querySelectorAll("#hitInsertMode button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.hitInsert === (uiConfig.hit_insert_mode || "caret"));
      });
      const currentSettings = currentProjectProfile ? (currentProjectProfile().settings || {}) : {};
      fillSettingsWordLimits(currentSettings);
      const autoClose = document.querySelector("#engineAutoClose");
      if (autoClose) autoClose.checked = engineAutoCloseEnabled();
      const rememberDocument = document.querySelector("#rememberDocumentSetting");
      if (rememberDocument) rememberDocument.checked = rememberDocumentEnabled();
      const showDictCard = document.querySelector("#showDictCard");
      if (showDictCard) showDictCard.checked = uiConfig.show_dict_card === true;
      const dictPersonalFirst = document.querySelector("#dictPersonalFirst");
      if (dictPersonalFirst) dictPersonalFirst.checked = uiConfig.dict_personal_first !== false;
      const filterKeep = document.querySelector("#filterKeepOnStatusChange");
      if (filterKeep) filterKeep.checked = uiConfig.filter_keep_on_status_change !== false;
      const tbLangs = document.querySelector("#tbShowLanguages");
      if (tbLangs) tbLangs.checked = !!tbDetailPrefs.languages;
      const tbDefs = document.querySelector("#tbShowDefinitions");
      if (tbDefs) tbDefs.checked = !!tbDetailPrefs.definitions;
      const tbExamples = document.querySelector("#tbShowExamples");
      if (tbExamples) tbExamples.checked = !!tbDetailPrefs.examples;
      const memory = readQuickTermMemory();
      const memoryEl = document.querySelector("#quickTermMemory");
      if (memoryEl) memoryEl.textContent = memory ? (memory.name || memory.guid).slice(0, 40) : "未记忆";
      if (!getLastUpdateInfo()) setUpdateState("尚未检查");
    }

    return { render };
  }

  window.SerapiSettingsView = { create };
})();
