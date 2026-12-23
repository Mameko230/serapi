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
let updateDownloadAttempt = null;

function updateDeferUntil() {
  try { return Number(storage.getItem(UPDATE_DEFER_KEY) || 0); } catch (_) { return 0; }
}

function deferUpdateReminder() {
  try { storage.setItem(UPDATE_DEFER_KEY, String(Date.now() + 24 * 60 * 60 * 1000)); } catch (_) {}
  closeUpdateOverlay();
  toast("已设置 24 小时后再提醒");
}

function updateProgressUi(data) {
  const text = document.querySelector("#updateProgressText");
  const pct = document.querySelector("#updateProgressPct");
  const bar = document.querySelector("#updateProgressBar");
  const phase = String(data && data.phase || "");
  const percent = Math.max(0, Math.min(100, Number(data && data.percent) || 0));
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

function hideUpdateProgress() {
  updateDownloadAttempt = null;
  const progress = document.querySelector("#updateProgress");
  if (progress) progress.hidden = true;
}

async function startUpdateDownload(update, withTomoshi) {
  const host = window.serapiHost;
  const installer = update && update.installer;
  const button = document.querySelector("#updateDownload");
  if (!host || !host.downloadUpdate || !installer) return;
  const attempt = { phase: "starting" };
  updateDownloadAttempt = attempt;
  const progress = document.querySelector("#updateProgress");
  if (progress) progress.hidden = false;
  if (button) { button.disabled = true; button.textContent = "开始下载…"; }
  updateProgressUi({ phase: "starting", percent: 0 });
  const showRetry = () => {
    if (updateDownloadAttempt !== attempt) return;
    hideUpdateProgress();
    if (button) { button.disabled = false; button.textContent = "重试下载"; }
  };
  try {
    const result = await host.downloadUpdate({
      version: update.latest,
      url: installer.url,
      digest: installer.digest,
      tomoshi: !!withTomoshi,
    });
    if (!result || !result.ok) {
      showRetry();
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
    if (updateDownloadAttempt !== attempt) return;
    updateDownloadAttempt = null;
    if (button) { button.disabled = true; button.textContent = "正在安装…"; }
    updateProgressUi({ phase: "installing", percent: 100 });
  } catch (err) {
    showRetry();
    toast(i18nText("workspace.toast.update_download_failed", { reason: String(err && err.message || err) }, "更新下载失败"));
  }
}

function initUpdateProgress() {
  if (initUpdateProgress.bound) return;
  initUpdateProgress.bound = true;
  window.serapiHost?.onUpdateProgress?.((data) => {
    const attempt = updateDownloadAttempt;
    const phase = data?.phase;
    if (!attempt || attempt.phase === "installing") return;
    if (attempt.phase === "verified" && phase !== "source" && phase !== "installing") return;
    attempt.phase = phase;
    updateProgressUi(data);
  });
}

function closeUpdateOverlay() {
  const overlay = document.querySelector("#updateOverlay");
  if (overlay) overlay.hidden = true;
  hideUpdateProgress();
}

function setUpdateOverlayContent(title, detail, available = false) {
  const overlay = document.querySelector("#updateOverlay");
  if (!overlay) return;
  overlay.querySelector("#updateTitle").textContent = title;
  overlay.querySelector("#updateSummary").textContent = detail;
  overlay.querySelector(".update-version").hidden = !available;
  overlay.querySelector(".update-actions").hidden = !available;
  const notes = overlay.querySelector("#updateNotes");
  notes.hidden = true;
  notes.textContent = "";
  const tomoshiRow = overlay.querySelector("#updateTomoshiRow");
  const tomoshiBox = overlay.querySelector("#updateTomoshi");
  if (tomoshiRow) tomoshiRow.hidden = true;
  if (tomoshiBox) tomoshiBox.checked = false;
  hideUpdateProgress();
  const close = overlay.querySelector("#updateOverlayClose");
  close.textContent = available ? "稍后" : "关闭";
  close.onclick = closeUpdateOverlay;
  overlay.onclick = (event) => { if (event.target === overlay) closeUpdateOverlay(); };
  return overlay;
}

function openUpdateCheckingOverlay() {
  const overlay = setUpdateOverlayContent("检查更新", "正在连接 GitHub 检查更新…");
  if (!overlay) return;
  closeSettingsOnUpdateOpen();
  overlay.hidden = false;
}

function showUpdateCheckResult(title, detail) {
  const overlay = document.querySelector("#updateOverlay");
  if (!overlay || overlay.hidden) return;
  setUpdateOverlayContent(title, detail);
}

function openUpdateOverlay(update, manual) {
  if (!update) return;
  const host = window.serapiHost;
  const installer = update.installer;
  const hasInstaller = !!(installer?.url && installer.digest);
  const canInstall = hasInstaller && !!host?.downloadUpdate;
  const canOpenRelease = !hasInstaller && !!(update.url && host?.openExternal);
  const detail = canInstall
    ? "点击“下载并安装”后自动下载、校验 SHA256，并调用 Windows 安装程序静默安装。"
    : canOpenRelease ? "将通过系统浏览器打开 GitHub Release 页面。" : "暂无可用的下载方式。";
  const overlay = setUpdateOverlayContent(`发现新版本 ${update.latest || ""}`.trim(), detail, true);
  if (!overlay) return;
  overlay.querySelector("#updateCurrent").textContent = `当前 ${update.current || ""}`.trim();
  overlay.querySelector("#updateLatest").textContent = `最新 ${update.latest || ""}`.trim();
  const notes = overlay.querySelector("#updateNotes");
  const releaseNotes = String(update.notes || "").trim();
  notes.hidden = !releaseNotes;
  notes.textContent = releaseNotes;
  notes.scrollTop = 0;
  const tomoshiRow = overlay.querySelector("#updateTomoshiRow");
  const tomoshiBox = overlay.querySelector("#updateTomoshi");
  if (tomoshiRow) tomoshiRow.hidden = !(canInstall && tomoshiBox && !update.tomoshiInstalled);
  if (tomoshiBox) tomoshiBox.checked = false;
  // Avoid painting the settings scrim and the update scrim in the same frame.
  if (manual) closeSettingsOnUpdateOpen();
  overlay.hidden = false;
  overlay.querySelector("#updateLater").onclick = deferUpdateReminder;
  overlay.querySelector("#updateSkipNow").onclick = () => {
    try { if (update.latest) storage.setItem(UPDATE_SKIP_KEY, update.latest); } catch (_) {}
    closeUpdateOverlay();
    toast(`已跳过 ${update.latest || "此版本"}`);
    setUpdateState(`新版本 ${update.latest || ""} 已跳过`);
  };
  const download = overlay.querySelector("#updateDownload");
  download.disabled = false;
  download.hidden = !canInstall && !canOpenRelease;
  download.textContent = canInstall ? "下载并安装" : "打开下载页";
  download.onclick = async () => {
    if (canInstall) {
      return startUpdateDownload(update, !!(tomoshiBox && tomoshiRow && !tomoshiRow.hidden && tomoshiBox.checked));
    }
    if (!canOpenRelease) return;
    try {
      const opened = await host.openExternal(update.url);
      if (!opened) toast("无法打开下载页，请稍后重试");
    } catch (_) { toast("无法打开下载页，请稍后重试"); }
  };
}

function closeSettingsOnUpdateOpen() {
  const settings = document.querySelector("#settings");
  if (settings) settings.hidden = true;
}

async function runUpdateCheck(manual) {
  const host = window.serapiHost;
  if (!host?.checkUpdate && !manual) return;
  setUpdateState("正在检查…");
  if (manual) openUpdateCheckingOverlay();
  let update = null;
  try {
    update = host?.checkUpdate
      ? await host.checkUpdate({ force: !!manual })
      : { ok: false, error: "更新检查不可用" };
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
    if (manual) showUpdateCheckResult("检查失败", reason);
    else toast(reason);
    return;
  }
  lastUpdateInfo = update;
  try { storage.setItem(UPDATE_LAST_KEY, String(Date.now())); } catch (_) {}
  if (!update.newer) {
    try { storage.removeItem(UPDATE_DEFER_KEY); } catch (_) {}
    setUpdateState(`已是最新版本 ${update.current}`);
    if (manual) showUpdateCheckResult("已是最新版本", update.current);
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
