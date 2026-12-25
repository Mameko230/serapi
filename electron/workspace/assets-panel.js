/* Personal assets panel: history, import/export, list/detail and capture entry. */
(function () {
  if (window.SerapiAssetsPanel) return;

  function create(deps) {
    const document = deps.document;
    const storage = deps.storage;
    const getAssetsCore = deps.getAssetsCore;
    const toast = deps.toast;
    const appConfirm = deps.appConfirm;
    const esc = deps.esc;
    const syncPersonalLibrary = typeof deps.syncPersonalLibrary === "function" ? deps.syncPersonalLibrary : null;
    let selectedAssetIndex = -1;
const ASSET_HISTORY_KEY = "serapi:assetHistory";

function notifyPersonalChanged() {
  if (!syncPersonalLibrary) return;
  try {
    const pending = syncPersonalLibrary();
    if (pending && typeof pending.catch === "function") pending.catch(() => {});
  } catch (_) {}
}

function readAssetHistory() {
  try {
    const data = JSON.parse(storage.getItem(ASSET_HISTORY_KEY) || "[]");
    return Array.isArray(data) ? data.filter((x) => typeof x === "string" && x.trim()).slice(0, 20) : [];
  } catch (_) { return []; }
}

function rememberAssetQuery(word) {
  const text = String(word || "").trim();
  if (!text) return;
  const next = [text, ...readAssetHistory().filter((item) => item !== text)].slice(0, 20);
  try { storage.setItem(ASSET_HISTORY_KEY, JSON.stringify(next)); } catch (_) {}
  renderAssetHistory();
}


function exportAssets() {
  const payload = getAssetsCore().exportPayload();
  if (!payload.entries.length) { toast("个人词库为空，无法导出"); return; }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `serapi-assets-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(`已导出 ${payload.entries.length} 条个人词条`);
}

function normalizeImportedAssets(raw) {
  const core = getAssetsCore();
  if (!core) throw new Error("个人词库模块未加载");
  return core.normalizeImported(raw);
}

function showAssetImportFormat(message) {
  const text = String(message || "个人词库只支持 Serapi JSON 文件");
  toast(text);
  const detail = document.querySelector("#assetsDetail");
  if (!detail) return;
  const sample = {
    format: "serapi-personal-assets",
    entries: [{
      term: "示例术语", reading: "", tags: "", status: "验证中", example: "",
      translations: [{ text: "示例译文", note: "" }],
    }],
  };
  detail.innerHTML = `<div class="empty-state compact">
    <b>个人词库格式</b>
    <span>${esc(text)} XLSX / CSV / ZIP 或 memoQ 项目术语库请勿从这里导入。</span>
    <pre class="asset-format-sample">${esc(JSON.stringify(sample, null, 2))}</pre>
  </div>`;
}

async function importAssetsFromFile(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { toast("文件超过 5MB，未导入"); return; }
  const name = String(file.name || "").toLowerCase();
  const type = String(file.type || "").toLowerCase();
  if (!name.endsWith(".json") && type !== "application/json" && type !== "text/json") {
    showAssetImportFormat("只能导入 Serapi 个人词库 JSON 文件（.json）。");
    return;
  }
  let imported;
  try {
    const text = String(await file.text() || "").replace(/^\uFEFF/, "").trim();
    if (!text.startsWith("{") && !text.startsWith("[")) {
      showAssetImportFormat("文件内容不是 Serapi 个人词库 JSON。");
      return;
    }
    imported = getAssetsCore().normalizeImported(JSON.parse(text));
  } catch (_) {
    // Never echo parser text such as "Unexpected token 'P'…" — it can leak
    // arbitrary file bytes and does not tell the user what import accepts.
    showAssetImportFormat("文件内容不是有效的 Serapi 个人词库 JSON。");
    return;
  }
  if (!imported.length) {
    showAssetImportFormat("JSON 中没有可导入的「term + translations」词条。");
    return;
  }
  const ok = await appConfirm({
    title: "导入个人词库？",
    body: `将合并 ${imported.length} 条词条。同名词条会保留两边释义，不会覆盖现有其他词条。`,
    okText: "导入",
  });
  if (!ok) return;
  const merged = getAssetsCore().mergeImported(imported);
  if (!merged) {
    toast("个人词库保存失败：本地存储空间不足");
    return;
  }
  const entries = merged;
  selectedAssetIndex = 0;
  renderAssetsPanel();
  notifyPersonalChanged();
  toast(`已导入 ${imported.length} 条词条`);
}


function renderAssetHistory() {
  const host = document.querySelector("#assetsHistory");
  if (!host) return;
  const items = readAssetHistory();
  host.hidden = !items.length;
  host.innerHTML = items.map((word) => `<button type="button" data-history-word="${esc(word)}">${esc(word)}</button>`).join("");
  host.querySelectorAll("[data-history-word]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const search = document.querySelector("#assetsSearch");
      if (search) { search.value = btn.dataset.historyWord; renderAssetsPanel(); search.focus(); }
    });
  });
}



function renderAssetsPanel() {
  const list = document.querySelector("#assetsList");
  const detail = document.querySelector("#assetsDetail");
  if (!list || !detail) return;
  const query = String((document.querySelector("#assetsSearch") || {}).value || "").trim().toLowerCase();
  const allEntries = getAssetsCore().sanitize();
  const entries = allEntries.filter((e) => {
    if (!query) return true;
    const translation = (e.translations && e.translations[0] && e.translations[0].text) || "";
    return (String(e.term || "") + " " + translation).toLowerCase().indexOf(query) >= 0;
  });
  if (!entries.length) {
    if (!allEntries.length) {
      list.innerHTML = `<div class="empty-state">
        <svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M8 8h8M8 12h6"/></svg>
        <b>还没有个人词条</b>
        <span>导入现有术语表，或先新增一条词条。</span>
        <div class="empty-actions">
          <button class="primary-btn" type="button" data-asset-empty="import">导入第一个术语表</button>
          <button class="ghost-btn" type="button" data-asset-empty="add">新增第一条词条</button>
          <button class="text-btn" type="button" data-asset-empty="sample">先看看示例格式</button>
        </div></div>`;
      detail.innerHTML = '<div class="rail-empty">导入或新增词条后，这里会显示释义。</div>';
    } else {
      list.innerHTML = `<div class="empty-state compact">
        <b>没有匹配词条</b><span>试试更短的关键词，或清空搜索查看全部。</span>
        <div class="empty-actions"><button class="ghost-btn" type="button" data-asset-empty="clear">清空搜索</button></div></div>`;
      detail.innerHTML = '<div class="rail-empty">没有匹配的词条。</div>';
    }
    list.querySelectorAll("[data-asset-empty]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.assetEmpty;
        if (action === "import") document.querySelector("#assetsImport")?.click();
        else if (action === "add") document.querySelector("#assetsAdd")?.click();
        else if (action === "clear") {
          const input = document.querySelector("#assetsSearch");
          if (input) { input.value = ""; renderAssetsPanel(); }
        } else if (action === "sample") {
          const sample = {
            format: "serapi-personal-assets",
            entries: [{ term: "示例术语", reading: "", tags: "", status: "验证中", example: "示例例句",
              translations: [{ text: "示例译文", note: "可选备注" }] }],
          };
          detail.innerHTML = `<div class="empty-state compact"><b>个人词库 JSON 格式</b>
            <span>导入时会合并条目；同名词条不会覆盖已有释义。</span>
            <pre class="asset-format-sample">${esc(JSON.stringify(sample, null, 2))}</pre></div>`;
        }
      });
    });
    return;
  }
  if (selectedAssetIndex < 0 || selectedAssetIndex >= entries.length) selectedAssetIndex = 0;
  list.innerHTML = entries.map((entry, i) => {
    const tr = (entry.translations && entry.translations[0]) || {};
    return `<button class="asset-row${i === selectedAssetIndex ? " active" : ""}" data-index="${i}">
      <span class="asset-term">${esc(entry.term)}</span>
      <span class="asset-del" data-delete="${i}" title="删除">删除</span>
    </button>`;
  }).join("");
  list.querySelectorAll(".asset-row").forEach((el) => {
    el.addEventListener("click", (event) => {
      if (event.target && event.target.dataset && event.target.dataset.delete !== undefined) return;
      selectedAssetIndex = Number(el.dataset.index);
      renderAssetsPanel();
    });
  });
  list.querySelectorAll(".asset-del").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      const index = Number(btn.dataset.delete);
      const target = entries[index];
      if (!target) return;
      const all = getAssetsCore().remove(target.term);
      if (!all) { toast("个人词库删除失败"); return; }
      selectedAssetIndex = Math.max(0, Math.min(index, all.length - 1));
      renderAssetsPanel();
      notifyPersonalChanged();
    });
  });
  const entry = entries[selectedAssetIndex];
  const tr = (entry.translations && entry.translations[0]) || {};
  const rawStatus = String(entry.status || "验证中").trim();
  const status = ["验证中", "已验证", "废弃"].includes(rawStatus) ? rawStatus : "验证中";
  const statusClass = status === "已验证" ? "is-verified" : (status === "废弃" ? "is-deprecated" : "is-pending");
  detail.innerHTML = `<h3>${esc(entry.term)}</h3>
    <div class="asset-reading">${esc(entry.reading || "未填写读音")}</div>
    <div class="asset-translation">${esc(tr.text || "")}</div>
    ${tr.note ? `<div class="asset-note">备注：${esc(tr.note)}</div>` : ""}
    ${entry.example ? `<div class="asset-note">例句：${esc(entry.example)}</div>` : ""}
    ${entry.tags ? `<div class="asset-note">标签：${esc(entry.tags)}</div>` : ""}
    <div class="asset-detail-meta"><span class="asset-status-pill ${statusClass}">${esc(status)}</span><span>本机个人库 · 共 ${entry.translations ? entry.translations.length : 0} 条释义</span></div>
    <div class="asset-detail-actions"><button class="ghost-btn" id="assetEditButton">编辑词条</button></div>`;
  document.querySelector("#assetEditButton")?.addEventListener("click", () => deps.openCapture(entry));
}

function openAssetsPanel() {
  const overlay = document.querySelector("#assetsPanelOverlay");
  if (!overlay) return;
  selectedAssetIndex = -1;
  overlay.hidden = false;
  renderAssetHistory();
  renderAssetsPanel();
  document.querySelector("#assetsSearch").focus();
}

function closeAssetsPanel() {
  const overlay = document.querySelector("#assetsPanelOverlay");
  if (overlay) overlay.hidden = true;
}



    function open() {
      const overlay = document.querySelector("#assetsPanelOverlay");
      if (!overlay) return;
      selectedAssetIndex = -1;
      overlay.hidden = false;
      renderAssetHistory();
      renderAssetsPanel();
      document.querySelector("#assetsSearch")?.focus();
    }

    function close() {
      const overlay = document.querySelector("#assetsPanelOverlay");
      if (overlay) overlay.hidden = true;
    }

    return {
      open,
      close,
      render: renderAssetsPanel,
      renderHistory: renderAssetHistory,
      rememberQuery: rememberAssetQuery,
      exportAssets,
      importFromFile: importAssetsFromFile,
    };
  }

  window.SerapiAssetsPanel = { create };
})();
