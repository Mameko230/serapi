/* Document switch: task document opening and unsaved-draft choice. */
(function () {
  if (window.SerapiDocumentSwitch) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const storage = deps.storage;
    const getSegments = deps.getSegments;
    const getState = deps.getState;
const SWITCH_DOC_CHOICE_KEY = "serapi:switchDocumentChoice";
let switchDocBusy = false;

function switchDocTargetUrl() {
  // "我的任务 → 在线任务" is the task list; the server root lands on project
  // administration instead.
  const onlineTasksPath = "/memoqweb/webpm/webtrans/online-tasks";
  const configured = String((deps.getHomeConfig() && deps.getHomeConfig().memoq_url) || "").trim();
  if (configured) {
    try { return new URL(configured).origin + onlineTasksPath; } catch (_) {}
  }
  try {
    const current = new URL(String(deps.getCurrentDocumentUrl() || ""));
    return current.origin + onlineTasksPath;
  } catch (_) { return ""; }
}

function dirtySegmentsForSwitch() {
  return getSegments().filter((seg) => seg && !seg._virtual && (seg._dirty || seg._userEdited));
}

function draftTokensForRow(seg) {
  // E410/P0-03: a non-current dirty row has no live editor DOM, so its draft
  // must be saved with the target tokens rebuilt from seg.tgtRuns. Passing
  // null tokens made the restored draft keep the old server tgtRuns, and the
  // editor projection (runsFor) then showed the stale server text again. The
  // canonical runs->tokens conversion is owned by local-edit-state.
  const localEditState = window && window.SerapiLocalEditState;
  if (!localEditState || typeof localEditState.tokensFromRuns !== "function") return null;
  const tokens = localEditState.tokensFromRuns(seg && seg.tgtRuns);
  return tokens && tokens.length ? tokens : null;
}

function saveDraftsForSwitch() {
  const current = getSegments()[getState().current];
  for (const seg of dirtySegmentsForSwitch()) {
    // saveNow cancels the old timer before persisting an explicit snapshot.
    if (seg === current) deps.saveDraftNow(seg);
    else deps.saveDraftNow(seg, Array.isArray(seg.tgtLines) ? seg.tgtLines : [String(seg.tgt || "")], draftTokensForRow(seg));
  }
}

function discardDraftForSwitch(seg) {
  if (!seg) return;
  deps.clearDraft(seg);
  // Force exit means the local draft is gone, not merely its storage
  // entry. Leave the flags behind and the next document refresh would still be
  // blocked as if the old row were dirty.
  seg._dirty = false;
  seg._userEdited = false;
  seg._draftRestored = false;
  seg._draftConflict = false;
}

function rememberSwitchDocChoice(choice) {
  try { storage.setItem(SWITCH_DOC_CHOICE_KEY, String(choice || "")); } catch (_) {}
}

function rememberedSwitchDocChoice() {
  try {
    const value = storage.getItem(SWITCH_DOC_CHOICE_KEY);
    return value === "save" || value === "discard" ? value : "";
  } catch (_) { return ""; }
}

function sameEnginePath(left, right) {
  try {
    const a = new URL(String(left || ""));
    const b = new URL(String(right || ""));
    return a.origin === b.origin && a.pathname.replace(/\/+$/, "") === b.pathname.replace(/\/+$/, "");
  } catch (_) { return false; }
}

async function waitForTaskDocument(documentUrl, seq) {
  const host = window.serapiHost;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (seq !== deps.taskPicker.seq) return false;
    let info = null;
    try { info = await host.info(); } catch (_) {}
    if (sameEnginePath(info && info.engineUrl, documentUrl)) {
      const listed = await host.invokeEngineApi("listRows", []).catch(() => null);
      if (listed && listed.ok && listed.value && listed.value.ok
          && Array.isArray(listed.value.rows) && listed.value.rows.length) {
        rememberWorkspaceRows(documentUrl, listed.value.rows,
          Number(listed.value.total) || listed.value.rows.length);
        return {
          rows: listed.value.rows,
          total: Number(listed.value.total) || listed.value.rows.length,
          docUrl: documentUrl,
        };
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  return false;
}

async function readEngineRowsForSwitch(documentUrl, seq) {
  const host = window.serapiHost;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (seq !== deps.taskPicker.seq) return null;
    let info = null;
    try { info = await host.info(); } catch (_) {}
    if (sameEnginePath(info && info.engineUrl, documentUrl)) {
      const listed = await host.invokeEngineApi("listRows", []).catch(() => null);
      if (listed && listed.ok && listed.value && listed.value.ok
          && Array.isArray(listed.value.rows) && listed.value.rows.length) {
        rememberWorkspaceRows(documentUrl, listed.value.rows,
          Number(listed.value.total) || listed.value.rows.length);
        return {
          rows: listed.value.rows,
          total: Number(listed.value.total) || listed.value.rows.length,
          docUrl: documentUrl,
        };
      }
    }
    await new Promise((resolve) => setTimeout(resolve, attempt < 2 ? 180 : 320));
  }
  return null;
}

async function openTaskDocument(index) {
  const task = deps.taskPicker.tasks[Number(index)];
  if (!task || !task.projectGuid || !task.documentGuid || deps.taskPicker.loading) return;
  deps.rememberTaskProject(task.projectGuid);
  let origin = "";
  try { origin = new URL(switchDocTargetUrl()).origin; } catch (_) {}
  if (!origin) { deps.toast("没有可用的 memoQ 地址"); return; }
  const documentUrl = origin + "/memoqweb/editor/projects/"
    + encodeURIComponent(task.projectGuid) + "/docs/" + encodeURIComponent(task.documentGuid);
  const seq = ++deps.taskPicker.seq;
  const expectedTotal = Math.max(0, Number(task.segmentsAll) || 0);
  deps.taskPicker.loading = true;
  const status = document.querySelector("#taskPickerStatus");
  if (status) {
    status.textContent = `正在打开 ${task.documentName || "文档"}…`;
    status.classList.remove("error");
  }
  let switchStarted = false;
  try {
    // Register the switch transaction before navigation starts. The
    // document-opened refresh may race this function and must already know the
    // task's authoritative total so it does not build a partial row scaffold
    // or discard a remembered deep segment.
    switchStarted = deps.beginDocumentSwitch(documentUrl, expectedTotal);
    if (!switchStarted) {
      if (status) {
        status.textContent = "另一个文档切换尚未完成，请稍后重试。";
        status.classList.add("error");
      }
      return;
    }
    const loaded = await window.serapiHost.loadEngine(documentUrl, { show: false });
    if (seq !== deps.taskPicker.seq) return;
    if (!loaded || !loaded.ok) throw new Error("load-engine-failed");
    const ready = await deps.waitForEngineReady(seq, 15000);
    if (seq !== deps.taskPicker.seq) return;
    if (!ready) {
      deps.clearWorkspaceForUnavailableDocument("memoQ 返回无权查看该文档，或文档已被移除。请重新选择在线任务。");
      if (status) {
        status.textContent = "无法打开：memoQ 返回无权查看或文档已不可用。请选择其他任务。";
        status.classList.add("error");
      }
      return;
    }
    const cachedRows = deps.cachedWorkspaceRows(documentUrl);
    let preloaded = null;
    // The document-opened refresh usually installs the target while this task
    // picker is still waiting. Do not duplicate its listRows round-trip before
    // the transaction waiter; the waiter still enforces restore completion.
    if (!sameEnginePath(deps.getCurrentDocumentUrl(), documentUrl)) {
      preloaded = cachedRows
        ? { rows: cachedRows.rows, total: cachedRows.total, docUrl: documentUrl }
        : await readEngineRowsForSwitch(documentUrl, seq);
      if (seq !== deps.taskPicker.seq) return;
      if (!preloaded) {
        // Legacy fallback for a bridge that reports ready before listRows is
        // materialized. Reuse its rows instead of issuing another read that can
        // observe a different document state.
        preloaded = await waitForTaskDocument(documentUrl, seq);
        if (seq !== deps.taskPicker.seq) return;
        if (!preloaded) {
          deps.clearWorkspaceForUnavailableDocument("memoQ 返回无权查看该文档，或文档已被移除。请重新选择在线任务。");
          if (status) {
            status.textContent = "无法打开：memoQ 返回无权查看或文档已不可用。请选择其他任务。";
            status.classList.add("error");
          }
          return;
        }
      }
      if (expectedTotal > 0) {
        preloaded = Object.assign({}, preloaded, {
          total: Math.max(Number(preloaded.total) || 0, expectedTotal),
        });
      }
    }
    if (status) status.textContent = "正在载入工作区…";
    // E303: keep the picker open and the workspace non-interactive until the
    // target rows are installed and the remembered segment restore has settled.
    // The old code closed the picker before refresh; a dropped/in-flight refresh
    // left the old list clickable during the transition.
    const switched = await deps.refreshWorkspaceForDocumentSwitch(documentUrl, preloaded).catch(() => false);
    if (seq !== deps.taskPicker.seq) return;
    if (!switched) {
      if (status) {
        status.textContent = "工作区载入未完成，请重试。";
        status.classList.add("error");
      }
      return;
    }
    deps.closeTaskPicker();
    // Cached rows paint the same document immediately; a fresh listRows then
    // revalidates in the background. Without cache, readiness rows are passed
    // through so the workspace does not issue a second listRows round-trip.
    if (cachedRows) {
      setTimeout(() => {
        deps.refreshWorkspaceFromEngine().catch(() => {});
      }, 350);
    }
  } catch (_) {
    if (seq !== deps.taskPicker.seq) return;
    deps.clearWorkspaceForUnavailableDocument("无法打开该文档。请重新选择在线任务。");
    if (status) {
      status.textContent = "无法打开文档，请选择其他任务。";
      status.classList.add("error");
    }
  } finally {
    if (switchStarted) deps.endDocumentSwitch();
    if (seq === deps.taskPicker.seq) deps.taskPicker.loading = false;
  }
}

function openNativeTaskList() {
  deps.closeTaskPicker();
  const url = switchDocTargetUrl();
  if (!url) { deps.toast("没有可用的 memoQ 地址"); return; }
  window.serapiHost.loadEngine(url, { show: true }).catch(() => deps.toast("打开任务列表失败"));
}

async function performSwitchDocument(mode) {
  if (switchDocBusy) return;
  switchDocBusy = true;
  const button = document.querySelector("#switchDocBtn");
  if (button) button.disabled = true;
  try {
    if (mode === "save") saveDraftsForSwitch();
    else if (mode === "discard") {
      for (const seg of dirtySegmentsForSwitch()) discardDraftForSwitch(seg);
    }
    await deps.openTaskPicker();
  } finally {
    switchDocBusy = false;
    if (button) button.disabled = false;
  }
}

function closeSwitchDocDialog() {
  const overlay = document.querySelector("#switchDocOverlay");
  if (overlay) overlay.hidden = true;
}

function requestSwitchDocument() {
  const dirty = dirtySegmentsForSwitch();
  if (!dirty.length) { performSwitchDocument(""); return; }
  const remembered = rememberedSwitchDocChoice();
  if (remembered) { performSwitchDocument(remembered); return; }
  const overlay = document.querySelector("#switchDocOverlay");
  if (!overlay) return;
  const body = document.querySelector("#switchDocBody");
  if (body) {
    body.textContent = `当前文档有 ${dirty.length} 段未保存的本地草稿。`
      + "“保存草稿并退出”只保存到本机，不会写回服务器；强制退出会放弃这些本地草稿。";
  }
  const remember = document.querySelector("#switchDocRemember");
  if (remember) remember.checked = false;
  overlay.hidden = false;
}

    return {
      targetUrl: switchDocTargetUrl,
      dirtySegments: dirtySegmentsForSwitch,
      rememberChoice: rememberSwitchDocChoice,
      openTaskDocument,
      openNativeTaskList,
      perform: performSwitchDocument,
      closeDialog: closeSwitchDocDialog,
      request: requestSwitchDocument,
      samePath: sameEnginePath,
    };
  }

  window.SerapiDocumentSwitch = { create };
})();
