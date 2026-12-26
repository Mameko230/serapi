/* Personal asset capture dialog. Behavior-preserving extraction from app.js. */
(function () {
  if (window.SerapiAssetCapture) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const getSegments = deps.getSegments;
    const getState = deps.getState;
    const currentLookupWord = deps.currentLookupWord;
    const getAssetsCore = deps.getAssetsCore;
    const toast = deps.toast;
    const syncPersonalLibrary = typeof deps.syncPersonalLibrary === "function" ? deps.syncPersonalLibrary : null;
    const refreshDictionary = typeof deps.refreshDictionary === "function" ? deps.refreshDictionary : null;
    let assetEditTerm = null;
function openAssetCapture(editEntry) {
  const overlay = document.querySelector("#assetCaptureOverlay");
  if (!overlay) return;
  assetEditTerm = editEntry ? String(editEntry.term || "") : null;
  const seg = getSegments()[getState().current];
  const selected = String((window.getSelection() && window.getSelection().toString()) || "").trim();
  const term = editEntry ? String(editEntry.term || "") : (selected || currentLookupWord() || "");
  document.querySelector("#assetTerm").value = term;
  document.querySelector("#assetReading").value = editEntry ? String(editEntry.reading || "") : "";
  document.querySelector("#assetNote").value = editEntry ? String((editEntry.translations && editEntry.translations[0] && editEntry.translations[0].note) || "") : "";
  document.querySelector("#assetTags").value = editEntry ? String(editEntry.tags || "") : "";
  document.querySelector("#assetStatus").value = editEntry ? String(editEntry.status || "验证中") : "验证中";
  document.querySelector("#assetExample").value = editEntry ? String(editEntry.example || "") : (seg ? String(seg.src || "").slice(0, 160) : "");
  document.querySelector("#assetTranslation").value = editEntry
    ? String((editEntry.translations && editEntry.translations[0] && editEntry.translations[0].text) || "")
    : (selected && seg ? String(seg.tgt || "") : "");
  const heading = document.querySelector("#assetCaptureOverlay h2");
  if (heading) heading.textContent = editEntry ? "编辑个人词条" : "捕获到本地词库";
  overlay.hidden = false;
  document.querySelector("#assetTerm").focus();
  document.querySelector("#assetTerm").select();
}

function updateLocalPersonal(term, patch) {
  const core = getAssetsCore();
  return core ? core.update(term, patch) : false;
}

function notifyPersonalChanged() {
  if (refreshDictionary) {
    try { refreshDictionary(); } catch (_) {}
  }
  if (syncPersonalLibrary) {
    try {
      const pending = syncPersonalLibrary();
      if (pending && typeof pending.catch === "function") pending.catch(() => {});
    } catch (_) {}
  }
}

async function saveAssetCapture() {
  const term = String((document.querySelector("#assetTerm") || {}).value || "").trim();
  const translation = String((document.querySelector("#assetTranslation") || {}).value || "").trim();
  if (!term || !translation) { toast("词条和释义都不能为空"); return; }
  const reading = String((document.querySelector("#assetReading") || {}).value || "").trim();
  const note = String((document.querySelector("#assetNote") || {}).value || "").trim();
  const tags = String((document.querySelector("#assetTags") || {}).value || "").trim();
  const status = String((document.querySelector("#assetStatus") || {}).value || "验证中").trim();
  const example = String((document.querySelector("#assetExample") || {}).value || "").trim();
  if (assetEditTerm) {
    const core = getAssetsCore();
    // Renaming onto another existing term is a conflict: keep the dialog open
    // and change nothing (no silent merge, no duplicate primary key).
    if (typeof core.renameConflict === "function" && core.renameConflict(assetEditTerm, term)) {
      toast("已存在同名词条，未做修改");
      return;
    }
    let saved = updateLocalPersonal(assetEditTerm, {
      newTerm: term, reading, tags, status, example, translation, note,
    });
    // A hit can come from a legacy sidecar-only personal entry that was not
    // in the workspace library yet. Saving it creates the local editable copy
    // (same dialog + save path) instead of failing the edit.
    if (!saved) {
      const entries = typeof core.entries === "function" ? (core.entries() || []) : [];
      const localExists = entries.some((item) => String((item && item.term) || "") === assetEditTerm);
      // A local entry that failed to update (write error) must not be turned
      // into a second save: only a missing legacy-only target may be created.
      if (localExists) { toast("个人词库更新失败"); return; }
      saved = core.save({ term, translation, reading, note, tags, status, example });
    }
    if (!saved) { toast("个人词库更新失败"); return; }
    assetEditTerm = null;
    document.querySelector("#assetCaptureOverlay").hidden = true;
    deps.refreshAssetsPanel();
    notifyPersonalChanged();
    toast("个人词条已更新");
    return;
  }
  if (!getAssetsCore().save({ term, translation, reading, note, tags, status, example })) {
    toast("个人词库保存失败");
    return;
  }
  document.querySelector("#assetCaptureOverlay").hidden = true;
  deps.refreshAssetsPanel();
  notifyPersonalChanged();
  toast("已加入个人词库（本机）");
}

    return { open: openAssetCapture, save: saveAssetCapture };
  }

  window.SerapiAssetCapture = { create };
})();
