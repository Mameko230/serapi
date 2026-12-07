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

async function saveAssetCapture() {
  const host = window.serapiHost;
  const term = String((document.querySelector("#assetTerm") || {}).value || "").trim();
  const translation = String((document.querySelector("#assetTranslation") || {}).value || "").trim();
  if (!term || !translation) { toast("词条和释义都不能为空"); return; }
  const reading = String((document.querySelector("#assetReading") || {}).value || "").trim();
  const note = String((document.querySelector("#assetNote") || {}).value || "").trim();
  const tags = String((document.querySelector("#assetTags") || {}).value || "").trim();
  const status = String((document.querySelector("#assetStatus") || {}).value || "验证中").trim();
  const example = String((document.querySelector("#assetExample") || {}).value || "").trim();
  if (assetEditTerm) {
    if (!updateLocalPersonal(assetEditTerm, {
      newTerm: term, reading, tags, status, example, translation, note,
    })) { toast("个人词库更新失败"); return; }
    assetEditTerm = null;
    document.querySelector("#assetCaptureOverlay").hidden = true;
    deps.refreshAssetsPanel();
    toast("个人词条已更新");
    return;
  }
  if (!getAssetsCore().save({ term, translation, reading, note, tags, status, example })) {
    toast("个人词库保存失败");
    return;
  }
  if (host && host.sidecar) {
    host.sidecar.call("dictionary.add", { term, translation, reading, note }).catch(() => {});
  }
  document.querySelector("#assetCaptureOverlay").hidden = true;
  deps.refreshAssetsPanel();
  toast("已加入个人词库（本机）");
}

    return { open: openAssetCapture, save: saveAssetCapture };
  }

  window.SerapiAssetCapture = { create };
})();
