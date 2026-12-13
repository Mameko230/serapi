/* Overlay bindings: close icons, overlay controls and Escape behavior. */
(function () {
  if (window.SerapiOverlayBindings) return;

  function create(deps) {
    const document = deps.document;
    const openConcordance = deps.openConcordance;
    const openJumpDialog = deps.openJumpDialog;
    const closeJumpDialog = deps.closeJumpDialog;
    const performJumpToSegment = deps.performJumpToSegment;
    const closeConcordance = deps.closeConcordance;
    const setConcordanceDirection = deps.setConcordanceDirection;
    const runConcordance = deps.runConcordance;
    const insertConcordance = deps.insertConcordance;
    const selectConcordance = deps.selectConcordance;
    const closeAssetsPanel = deps.closeAssetsPanel;
    const openAssetCapture = deps.openAssetCapture;
    const renderAssetsPanel = deps.renderAssetsPanel;
    const exportAssets = deps.exportAssets;
    const importAssetsFromFile = deps.importAssetsFromFile;
    const closeTagRules = deps.closeTagRules;
    const saveTagRulesEditor = deps.saveTagRulesEditor;
    const resetTagRulesEditor = deps.resetTagRulesEditor;
    const closeTermEditor = deps.closeTermEditor;
    const submitTermAdd = deps.submitTermAdd;
    const addTagRuleFromBuilder = deps.addTagRuleFromBuilder;
    const deleteTagRule = deps.deleteTagRule;
    const saveAssetCapture = deps.saveAssetCapture;
    const finishConfirm = deps.finishConfirm;
    const requestSwitchDocument = deps.requestSwitchDocument;
    const closeSwitchDocDialog = deps.closeSwitchDocDialog;
    const rememberSwitchDocChoice = deps.rememberSwitchDocChoice;
    const performSwitchDocument = deps.performSwitchDocument;
    const closeTaskPicker = deps.closeTaskPicker;
    const openNativeTaskList = deps.openNativeTaskList;
function initCloseIcons() {
  document.querySelectorAll(".overlay-head > .text-btn, .settings-head > .text-btn").forEach((button) => {
    const id = String(button.id || "");
    if (!/Close$/.test(id)) return;
    button.classList.add("icon-close");
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    button.title = "关闭";
    button.setAttribute("aria-label", "关闭");
  });
}

function initOverlays() {
  initCloseIcons();
  const command = document.querySelector("#commandBtn");
  if (command) command.addEventListener("click", () => deps.openConcordance());
  document.querySelector("#jumpBtn")?.addEventListener("click", openJumpDialog);
document.querySelector("#jumpClose")?.addEventListener("click", closeJumpDialog);
document.querySelector("#jumpGo")?.addEventListener("click", () => deps.performJumpToSegment());
document.querySelector("#jumpInput")?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") { event.preventDefault(); deps.performJumpToSegment(); }
  if (event.key === "Escape") { event.preventDefault(); deps.closeJumpDialog(); }
});
document.addEventListener("click", (event) => {
  const popover = document.querySelector("#jumpPopover");
  if (!popover || popover.hidden) return;
  if (!event.target.closest("#jumpPopover") && !event.target.closest("#jumpBtn")) deps.closeJumpDialog();
});
document.querySelector("#concordanceClose")?.addEventListener("click", closeConcordance);
  document.querySelectorAll("#concordanceDirection button").forEach((btn) => {
    btn.addEventListener("click", () => {
      deps.setConcordanceDirection(btn.dataset.direction);
      const input = document.querySelector("#concordanceQuery");
      if (input && String(input.value || "").trim()) deps.runConcordance();
    });
  });
  document.querySelector("#concordanceRun")?.addEventListener("click", runConcordance);
  document.querySelector("#concordanceInsert")?.addEventListener("click", () => deps.insertConcordance(false));
  document.querySelector("#concordanceInsertFragment")?.addEventListener("click", () => deps.insertConcordance(true));
  const input = document.querySelector("#concordanceQuery");
  input?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); deps.runConcordance(); }
    if (e.key === "Escape") { e.preventDefault(); deps.closeConcordance(); }
  });
  const list = document.querySelector("#concordanceList");
  list?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); deps.selectConcordance(deps.concordanceState.selected + 1); }
    if (e.key === "ArrowUp") { e.preventDefault(); deps.selectConcordance(deps.concordanceState.selected - 1); }
    if (e.key === "Enter") { e.preventDefault(); deps.insertConcordance(false); }
  });
  document.querySelector("#helpClose")?.addEventListener("click", () => { document.querySelector("#helpOverlay").hidden = true; });
  document.querySelector("#assetCaptureClose")?.addEventListener("click", () => { document.querySelector("#assetCaptureOverlay").hidden = true; });
  document.querySelector("#assetsPanelClose")?.addEventListener("click", closeAssetsPanel);
  document.querySelector("#assetsAdd")?.addEventListener("click", () => { deps.closeAssetsPanel(); deps.openAssetCapture(); });
  document.querySelector("#assetsSearch")?.addEventListener("input", renderAssetsPanel);
  document.querySelector("#assetsExport")?.addEventListener("click", exportAssets);
  document.querySelector("#assetsImport")?.addEventListener("click", () => document.querySelector("#assetsImportFile")?.click());
  document.querySelector("#assetsImportFile")?.addEventListener("change", async (event) => {
    const file = event.target && event.target.files && event.target.files[0];
    if (event.target) event.target.value = "";
    await deps.importAssetsFromFile(file);
  });
  document.querySelector("#tagRulesClose")?.addEventListener("click", closeTagRules);
  document.querySelector("#tagRulesSave")?.addEventListener("click", saveTagRulesEditor);
  document.querySelector("#tagRulesReset")?.addEventListener("click", resetTagRulesEditor);
  document.querySelector("#termClose")?.addEventListener("click", closeTermEditor);
  document.querySelector("#termSubmit")?.addEventListener("click", submitTermAdd);
  document.querySelector("#ruleAdd")?.addEventListener("click", addTagRuleFromBuilder);
  document.querySelector("#ruleKind")?.addEventListener("change", () => {
    const color = document.querySelector("#ruleColorValue");
    if (color) color.style.display = document.querySelector("#ruleKind").value === "colorTags" ? "" : "none";
  });
  document.querySelector("#tagRuleList")?.addEventListener("click", (event) => {
    const btn = event.target && event.target.closest ? event.target.closest("[data-rule-delete]") : null;
    if (!btn) return;
    const parts = String(btn.dataset.ruleDelete || "").split(":");
    deps.deleteTagRule(parts[0], Number(parts[1]));
  });
  document.querySelector("#assetCaptureSave")?.addEventListener("click", saveAssetCapture);
  document.querySelector("#confirmCancel")?.addEventListener("click", () => deps.finishConfirm(false));
  document.querySelector("#confirmOk")?.addEventListener("click", () => deps.finishConfirm(true));
  document.querySelector("#confirmOverlay")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) deps.finishConfirm(false);
  });
  document.querySelector("#switchDocBtn")?.addEventListener("click", requestSwitchDocument);
  document.querySelector("#switchDocCancel")?.addEventListener("click", closeSwitchDocDialog);
  document.querySelector("#switchDocSave")?.addEventListener("click", () => {
    if (document.querySelector("#switchDocRemember")?.checked) deps.rememberSwitchDocChoice("save");
    deps.closeSwitchDocDialog();
    deps.performSwitchDocument("save");
  });
  document.querySelector("#switchDocDiscard")?.addEventListener("click", () => {
    if (document.querySelector("#switchDocRemember")?.checked) deps.rememberSwitchDocChoice("discard");
    deps.closeSwitchDocDialog();
    deps.performSwitchDocument("discard");
  });
  document.querySelector("#switchDocOverlay")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) deps.closeSwitchDocDialog();
  });
  document.querySelector("#taskPickerClose")?.addEventListener("click", closeTaskPicker);
  document.querySelector("#taskPickerNative")?.addEventListener("click", openNativeTaskList);
  document.querySelector("#taskPickerOverlay")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) deps.closeTaskPicker();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !document.querySelector("#taskPickerOverlay")?.hidden) {
      event.preventDefault();
      deps.closeTaskPicker();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !document.querySelector("#switchDocOverlay")?.hidden) {
      event.preventDefault();
      deps.closeSwitchDocDialog();
    }
  });
  document.querySelectorAll("#concordanceOverlay, #helpOverlay, #assetCaptureOverlay, #assetsPanelOverlay, #tagRulesOverlay, #termOverlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.hidden = true; });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && deps.confirmDialog.hasPending()) { e.preventDefault(); deps.finishConfirm(false); return; }
    if (e.key === "Escape") {
      deps.closeConcordance();
      const help = document.querySelector("#helpOverlay");
      if (help) help.hidden = true;
      const assets = document.querySelector("#assetCaptureOverlay");
      if (assets) assets.hidden = true;
      deps.closeTagRules();
      deps.closeAssetsPanel();
      deps.closeTermEditor();
    }
    if (!e.ctrlKey && !e.metaKey && e.key === "?" &&
        !(document.activeElement && document.activeElement.closest && document.activeElement.closest("input, textarea, [contenteditable=true]"))) {
      e.preventDefault();
      const help = document.querySelector("#helpOverlay");
      if (help) help.hidden = false;
    }
  });
}

    return { init: initOverlays };
  }

  window.SerapiOverlayBindings = { create };
})();
