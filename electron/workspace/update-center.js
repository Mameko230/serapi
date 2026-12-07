/* Update check/overlay/download state. Extracted from app.js; P0 semantics untouched. */
(function () {
  if (window.SerapiUpdateCenter) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const storage = deps.storage;
    const toast = deps.toast;
    const i18nText = deps.i18nText;
    const UPDATE_LAST_KEY = "serapi:updateLastCheck";
    const UPDATE_SKIP_KEY = "serapi:updateSkipped";
    let lastUpdateInfo = null;
function setUpdateState(text) {
  const el = document.querySelector("#updateState");
  if (el) el.textContent = text;
  const home = document.querySelector("#homeUpdateState");
  if (home) home.textContent = text || "尚未检查更新";
}

const UPDATE_DEFER_KEY = "serapi:updateDeferUntil";

function updateDeferUntil() {
  try { return Number(storage.getItem(UPDATE_DEFER_KEY) || 0); } catch (_) { return 0; }
}

function deferUpdateReminder() {
  try { storage.setItem(UPDATE_DEFER_KEY, String(Date.now() + 24 * 60 * 60 * 1000)); } catch (_) {}
  closeUpdateOverlay();
  toast("已设置 24 小时后再提醒");
}

function updateProgressUi(data) {
  const box = document.querySelector("#updateProgress");
  const text = document.querySelector("#updateProgressText");
  const pct = document.querySelector("#updateProgressPct");
  const bar = document.querySelector("#updateProgressBar");
  if (!box) return;
  const phase = String(data && data.phase || "");
  const percent = Math.max(0, Math.min(100, Number(data && data.percent) || 0));
  box.hidden = false;
  if (text) {
    text.textContent = phase === "verified" ? "校验通过，准备安装…"
      : phase === "installing" ? "正在启动安装程序…"
        : phase === "source" ? "正在连接下载源…"
          : phase === "download" ? "正在下载安装包…"
            : "准备下载…";
  }
  if (pct) pct.textContent = `${percent}%`;
  if (bar) bar.style.transform = `scaleX(${percent / 100})`;
}

async function startUpdateDownload(update) {
  const host = window.serapiHost;
  const installer = update && update.installer;
  const button = document.querySelector("#updateDownload");
  if (!host || !host.downloadUpdate || !installer) return;
  if (button) { button.disabled = true; button.textContent = "开始下载…"; }
  updateProgressUi({ phase: "starting", percent: 0 });
  try {
    const result = await host.downloadUpdate({
      version: update.latest,
      url: installer.url,
      digest: installer.digest,
    });
    if (!result || !result.ok) {
      updateProgressUi({ phase: "failed", percent: 0 });
      if (button) { button.disabled = false; button.textContent = "重试下载"; }
      const reason = String(result && result.error || "download-failed");
      const blocked = !!(result && result.code === "permission")
        || /EPERM|EACCES|permission|download-path-unavailable/i.test(reason);
      if (blocked && update.url && host.openExternal) {
        toast(i18nText("workspace.toast.update_download_blocked", null, "自动下载失败：临时目录不可写，已打开 Release 页面"));
        try { await host.openExternal(update.url); } catch (_) {}
      } else {
        toast(i18nText("workspace.toast.update_download_failed", { reason }, "更新下载失败"));
      }
      return;
    }
    if (button) { button.disabled = true; button.textContent = "正在安装…"; }
    updateProgressUi({ phase: "installing", percent: 100 });
  } catch (err) {
    if (button) { button.disabled = false; button.textContent = "重试下载"; }
    toast(i18nText("workspace.toast.update_download_failed", { reason: String(err && err.message || err) }, "更新下载失败"));
  }
}

function initUpdateProgress() {
  if (initUpdateProgress.bound) return;
  initUpdateProgress.bound = true;
  if (window.serapiHost && window.serapiHost.onUpdateProgress) {
    window.serapiHost.onUpdateProgress(updateProgressUi);
  }
}

function closeUpdateOverlay() {
  const overlay = document.querySelector("#updateOverlay");
  if (overlay) overlay.hidden = true;
}

function openUpdateCheckingOverlay() {
  const overlay = document.querySelector("#updateOverlay");
  if (!overlay) return;
  closeSettingsOnUpdateOpen();
  const title = document.querySelector("#updateTitle");
  const current = document.querySelector("#updateCurrent");
  const latest = document.querySelector("#updateLatest");
  const summary = document.querySelector("#updateSummary");
  const notes = document.querySelector("#updateNotes");
  const actions = document.querySelector(".update-actions");
  const progress = document.querySelector("#updateProgress");
  if (title) title.textContent = "检查更新";
  if (current) current.textContent = `当前 ${document.querySelector("#settingsVersion")?.textContent || ""}`.trim();
  if (latest) latest.textContent = "最新 …";
  if (summary) summary.textContent = "正在连接 GitHub 检查更新…";
  if (notes) { notes.hidden = true; notes.textContent = ""; }
  if (progress) progress.hidden = true;
  if (actions) actions.hidden = true;
  overlay.hidden = false;
  const close = document.querySelector("#updateOverlayClose");
  if (close) close.onclick = closeUpdateOverlay;
  overlay.onclick = (event) => { if (event.target === overlay) closeUpdateOverlay(); };
}

function showUpdateCheckResult(message) {
  const overlay = document.querySelector("#updateOverlay");
  if (!overlay || overlay.hidden) return;
  const title = document.querySelector("#updateTitle");
  const summary = document.querySelector("#updateSummary");
  const actions = document.querySelector(".update-actions");
  if (title) title.textContent = "检查更新";
  if (summary) summary.textContent = message;
  if (actions) actions.hidden = true;
}

function openUpdateOverlay(update, manual) {
  const overlay = document.querySelector("#updateOverlay");
  if (!overlay || !update) return;
  const title = document.querySelector("#updateTitle");
  const current = document.querySelector("#updateCurrent");
  const latest = document.querySelector("#updateLatest");
  const summary = document.querySelector("#updateSummary");
  const notes = document.querySelector("#updateNotes");
  if (title) title.textContent = `发现新版本 ${update.latest || ""}`.trim();
  if (current) current.textContent = `当前 ${update.current || ""}`.trim();
  if (latest) latest.textContent = `最新 ${update.latest || ""}`.trim();
  if (summary) {
    summary.textContent = update.installer && update.installer.digest
      ? "点击“下载并安装”后自动下载、校验 SHA256，并调用 Windows 安装程序静默安装。"
      : "当前版本缺少可校验的安装包，将打开 GitHub Release 页面。";
  }
  if (notes) {
    const text = String(update.notes || "").trim();
    notes.hidden = !text;
    notes.textContent = text;
    notes.scrollTop = 0;
  }
  const progress = document.querySelector("#updateProgress");
  if (progress) progress.hidden = true;
  const actions = document.querySelector(".update-actions");
  if (actions) actions.hidden = false;
  // Avoid painting the settings scrim and the update scrim in the same frame.
  if (manual) closeSettingsOnUpdateOpen();
  overlay.hidden = false;
  const bind = (selector, handler) => {
    const el = document.querySelector(selector);
    if (el) el.onclick = handler;
  };
  bind("#updateOverlayClose", closeUpdateOverlay);
  bind("#updateLater", deferUpdateReminder);
  bind("#updateSkipNow", () => {
    try { if (update.latest) storage.setItem(UPDATE_SKIP_KEY, update.latest); } catch (_) {}
    closeUpdateOverlay();
    toast(`已跳过 ${update.latest || "此版本"}`);
    setUpdateState(`新版本 ${update.latest || ""} 已跳过`);
  });
  bind("#updateDownload", async () => {
    const installer = update.installer;
    if (!installer || !installer.url || !installer.digest) {
      try {
        const opened = window.serapiHost && window.serapiHost.openExternal
          ? await window.serapiHost.openExternal(update.url)
          : false;
        if (!opened) toast("无法打开下载页，请稍后重试");
      } catch (_) { toast("无法打开下载页，请稍后重试"); }
      return;
    }
    startUpdateDownload(update);
  });
  overlay.onclick = (event) => { if (event.target === overlay) closeUpdateOverlay(); };
}

function closeSettingsOnUpdateOpen() {
  const settings = document.querySelector("#settings");
  if (settings) settings.hidden = true;
}

async function runUpdateCheck(manual) {
  const host = window.serapiHost;
  if (!host || !host.checkUpdate) { if (manual) toast("更新检查不可用"); return; }
  setUpdateState("正在检查…");
  if (manual) openUpdateCheckingOverlay();
  let update = null;
  try {
    update = await host.checkUpdate({ force: !!manual });
  } catch (error) {
    update = { ok: false, error: String(error && error.message || error) };
  }
  if (!update || !update.ok) {
    let reason = String(update && update.error || "网络不可用");
    if (update && update.code === "rate-limited") {
      const when = Number(update.retryAt) > 0
        ? new Date(Number(update.retryAt)).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false })
        : "";
      reason = "GitHub 接口限流" + (when ? `，${when} 后恢复` : "");
    } else if (update && update.status) {
      reason = "HTTP " + update.status;
    }
    setUpdateState("检查失败：" + reason);
    if (manual) showUpdateCheckResult("检查失败：" + reason);
    else toast(reason);
    return;
  }
  lastUpdateInfo = update;
  try { storage.setItem(UPDATE_LAST_KEY, String(Date.now())); } catch (_) {}
  if (!update.newer) {
    try { storage.removeItem(UPDATE_DEFER_KEY); } catch (_) {}
    setUpdateState(`已是最新版本 ${update.current}`);
    if (manual) showUpdateCheckResult(`已是最新版本 ${update.current}`);
    else toast(`已是最新版本 ${update.current}`);
    return;
  }
  let skipped = "";
  try { skipped = storage.getItem(UPDATE_SKIP_KEY) || ""; } catch (_) {}
  if (!manual && skipped === update.latest) {
    setUpdateState(`新版本 ${update.latest} 已跳过`);
    return;
  }
  if (!manual && Date.now() < updateDeferUntil()) {
    setUpdateState(`新版本 ${update.latest} 已延后提醒`);
    return;
  }
  setUpdateState(`发现新版本 ${update.latest}（当前 ${update.current}）`);
  if (manual || Date.now() >= updateDeferUntil()) openUpdateOverlay(update, !!manual);
}

function maybeAutoUpdateCheck() {
  // Check once on every launch. The update overlay itself is the prompt; user
  // skip/defer choices are still honored by runUpdateCheck(false).
  setTimeout(() => { runUpdateCheck(false).catch(() => {}); }, 2500);
}

    function skipCurrent() {
      const info = lastUpdateInfo;
      if (!info || !info.newer) return "";
      try { storage.setItem(UPDATE_SKIP_KEY, String(info.latest)); } catch (_) {}
      setUpdateState(`新版本 ${info.latest} 已跳过`);
      return String(info.latest || "");
    }

    return {
      init: initUpdateProgress,
      run: runUpdateCheck,
      maybeAuto: maybeAutoUpdateCheck,
      setState: setUpdateState,
      getLast: () => lastUpdateInfo,
      skipCurrent,
      close: closeUpdateOverlay,
    };
  }

  window.SerapiUpdateCenter = { create };
})();
