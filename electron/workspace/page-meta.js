/* Page metadata, language labels and build stamp. */
(function () {
  if (window.SerapiPageMeta) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const ctx = deps.ctx;
    let lastMetaGeneration = null;
async function refreshPageMeta() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) return;
  try {
    const requestGeneration = Number(ctx.documentGeneration) || 0;
    const reply = await host.invokeEngineApi("pageMeta", []);
    if ((Number(ctx.documentGeneration) || 0) !== requestGeneration) return;
    const meta = reply && reply.ok && reply.value && reply.value.ok ? reply.value : null;
    if (!meta) return;
    const previousFile = String(ctx.projectInfo.file || "");
    let project = String(meta.project || "memoQ").trim() || "memoQ";
    let file = String(meta.file || "").trim();
    let lang = Array.isArray(meta.languages) && meta.languages.length ? String(meta.languages[0]).trim() : "";
    if (host.projectInfo) {
      try {
        const info = await host.projectInfo();
        if (info && info.ok) {
          if (info.project) project = String(info.project).trim() || project;
          if (info.file) file = String(info.file).trim() || file;
          if (!lang && info.sourceLang && info.targetLang) lang = info.sourceLang + " → " + info.targetLang;
          if (info.counts && typeof info.counts === "object") ctx.nativeCounts = info.counts;
        }
      } catch (_) {}
    }
    if ((Number(ctx.documentGeneration) || 0) !== requestGeneration) return;
    let srcLang = "";
    let tgtLang = "";
    const pair = Array.isArray(meta.languages) && meta.languages.length ? String(meta.languages[0]) : "";
    const pairMatch = /^\s*([^\u2192\-–/|]+?)\s*(?:\u2192|-|–|\/|\|)\s*(.+?)\s*$/.exec(pair);
    if (pairMatch) { srcLang = pairMatch[1].trim(); tgtLang = pairMatch[2].trim(); }
    if (!srcLang || !tgtLang) {
      try {
        const info = await host.projectInfo();
        if (info && info.ok) {
          srcLang = String(info.sourceLang || "").trim() || srcLang;
          tgtLang = String(info.targetLang || "").trim() || tgtLang;
          if (info.counts && typeof info.counts === "object") ctx.nativeCounts = info.counts;
        }
      } catch (_) {}
    }
    const languageName = (raw) => {
      const value = String(raw || "").trim();
      if (!value) return "";
      const lower = value.toLowerCase();
      if (/^(ja|jpn|jp)(-|$)/.test(lower) || value === "日本語") return "日本語";
      if (/^(zh|zho|chi|chs|cht|cn)(-|$)/.test(lower) || /中文|汉语|漢語/.test(value)) return "中文";
      if (/^(en|eng)(-|$)/.test(lower)) return "English";
      return value;
    };
    const sourceLabel = document.querySelector(".col-label.source");
    const targetLabel = document.querySelector(".col-label.target");
    if (sourceLabel) {
      const hint = sourceLabel.querySelector(".col-hint");
      sourceLabel.textContent = "原文 · " + (languageName(srcLang) || "原文语言") + " ";
      if (hint) sourceLabel.appendChild(hint);
    }
    if (targetLabel) {
      const hint = targetLabel.querySelector(".col-hint");
      targetLabel.textContent = "译文 · " + (languageName(tgtLang) || "译文语言") + " ";
      if (hint) targetLabel.appendChild(hint);
    }
    const projectEl = document.querySelector(".crumb-project");
    const fileEl = document.querySelector(".crumb-file");
    const langEl = document.querySelector(".crumb .lang");
    const sep = document.querySelector(".crumb svg");
    if (projectEl) projectEl.textContent = project;
    if (fileEl) { fileEl.textContent = file; fileEl.style.display = file ? "" : "none"; }
    if (langEl) { langEl.textContent = lang; langEl.style.display = lang ? "" : "none"; }
    if (sep) sep.style.display = file ? "" : "none";
    const documentChanged = !!((lastMetaGeneration !== null && requestGeneration !== lastMetaGeneration)
      || (previousFile && file && previousFile !== file));
    if (documentChanged) {
      deps.clearTmReturn();
      ctx.nativeProgress = null;
      ctx.nativeCounts = null;
      ctx.termBaseNameByGuid = Object.create(null);
      ctx.termBaseLookupPending = false;
      ctx.termBaseLookupDone = false;
      ctx.nativeProgressAt = 0;
      ctx.nativeProgressAttemptAt = 0;
    }
    ctx.projectInfo = Object.assign({}, ctx.projectInfo, {
      name: project || ctx.projectInfo.name || "memoQ",
      file: file || ctx.projectInfo.file || "",
      sourceLang: srcLang || ctx.projectInfo.sourceLang || "",
      targetLang: tgtLang || ctx.projectInfo.targetLang || "",
    });
    lastMetaGeneration = requestGeneration;
    deps.applyFontSettings();
    deps.renderNativeProgress();
    // A changed document must bypass the 8s rowMeta throttle (and queue
    // behind an old in-flight request instead of reusing its stale result).
    deps.refreshNativeProgress(documentChanged).catch(() => {});
  } catch (_) {}
}

function resetForDocumentChange() {
  ctx.nativeProgress = null; ctx.nativeCounts = null; ctx.nativeProgressAt = 0; ctx.nativeProgressAttemptAt = 0;
  deps.renderNativeProgress();
  deps.refreshNativeProgress(true).catch(() => {});
}

async function loadBuildInfo() {
  const host = window.serapiHost;
  const el = document.querySelector("#buildInfo");
  if (!host || !host.info || !el) return;
  try {
    const info = await host.info();
    if (info) deps.setConnectionState(!!info.engineBridgeReady || ctx.workspaceSource === "engine-listRows");
    if (info && info.version && info.build) {
      const stamp = String(info.build);
      const local = new Date(stamp);
      el.textContent = `Serapi ${info.version} · ${local.toLocaleString("zh-CN", { hour12: false })}`;
      el.title = `app.asar mtime: ${stamp}`;
    }
    const versionEl = document.querySelector("#settingsVersion");
    if (versionEl && info && info.version) versionEl.textContent = `v${info.version}`;
  } catch (_) {}
}

    return { refreshPageMeta, loadBuildInfo, resetForDocumentChange };
  }

  window.SerapiPageMeta = { create };
})();
