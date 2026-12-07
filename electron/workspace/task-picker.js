/* Task picker: online task list rendering, grouping and refresh. */
(function () {
  if (window.SerapiTaskPicker) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const storage = deps.storage;
const TASK_STATUS_LABELS = {
  trNotStarted: "未开始", trInProgress: "编辑中", trConfirmed: "已确认",
  r1NotStarted: "R1 未开始", r1InProgress: "R1 编辑中", r1Confirmed: "R1 已确认",
  r2NotStarted: "R2 未开始", r2InProgress: "R2 编辑中", r2Confirmed: "R2 已确认",
  rejected: "拒绝",
};

function taskStatusLabel(status) {
  const value = String(status || "");
  if (TASK_STATUS_LABELS[value]) return TASK_STATUS_LABELS[value];
  return value.replace(/InProgress/g, "编辑中").replace(/NotStarted/g, "未开始")
    .replace(/Confirmed/g, "已确认").replace(/^tr/, "TR ").replace(/^r1/, "R1 ").replace(/^r2/, "R2 ");
}

function taskRoleProgress(task, role) {
  // memoQ returns translatorConfirmed/reviewer1Confirmed/reviewer2Confirmed as
  // percentages, not counts. Do not divide by wordsAll again.
  const raw = role === "tr" ? Number(task.wordsTranslatorConfirmed)
    : role === "r1" ? Number(task.wordsReviewer1Confirmed)
      : Number(task.wordsReviewer2Confirmed);
  return {
    pct: Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : null,
  };
}

function taskRoleBar(task, role) {
  const info = taskRoleProgress(task, role);
  const label = role === "tr" ? "TR" : role.toUpperCase();
  // Show every workflow role, not only the current user's role: a reviewer still
  // needs to see whether TR is finished.
  const width = info.pct === null ? 0 : info.pct;
  const value = info.pct === null ? "—" : info.pct + "%";
  return `<span class="task-role${info.pct !== null && info.pct >= 100 ? " done" : ""}${info.pct === null ? " muted" : ""}"
    role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100"
    aria-valuenow="${info.pct === null ? 0 : info.pct}" title="${label} ${value}">
    <span class="task-role-label">${label}</span>
    <span class="task-role-track"><i style="width:${width}%"></i></span>
    <b class="task-role-pct">${value}</b>
  </span>`;
}

function projectProgress(tasks) {
  let weight = 0;
  let weighted = 0;
  for (const task of tasks) {
    const pct = taskRoleProgress(task, "tr").pct;
    if (pct === null) continue;
    const w = Number(task.wordsAll) || Number(task.charactersAll) || 1;
    weight += w;
    weighted += pct * w;
  }
  return weight ? Math.max(0, Math.min(100, Math.round(weighted / weight))) : null;
}

function taskProjectMemoryKey(guid) {
  // Opaque local key only; never persist task names or raw project GUIDs.
  let hash = 2166136261;
  for (const ch of String(guid || "")) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return "p" + (hash >>> 0).toString(36);
}

function rememberTaskProject(guid) {
  if (!guid) return;
  try { storage.setItem("serapi:lastTaskProject", taskProjectMemoryKey(guid)); } catch (_) {}
}

function lastTaskProjectKey() {
  try { return String(storage.getItem("serapi:lastTaskProject") || ""); } catch (_) { return ""; }
}

function closeTaskPicker() {
  const overlay = document.querySelector("#taskPickerOverlay");
  if (overlay) overlay.hidden = true;
  deps.taskPicker.tasks = [];
  deps.taskPicker.loading = false;
  deps.taskPicker.expanded.clear();
  deps.taskPicker.seq += 1;
  const list = document.querySelector("#taskPickerList");
  if (list) list.innerHTML = "";
}

function renderTaskPicker() {
  const list = document.querySelector("#taskPickerList");
  const status = document.querySelector("#taskPickerStatus");
  if (!list) return;
  if (!deps.taskPicker.tasks.length) {
    list.innerHTML = '<div class="task-picker-empty">没有可用的在线任务</div>';
    if (status) { status.textContent = "在线任务列表为空"; status.classList.remove("error"); }
    return;
  }
  const groups = [];
  const byProject = new Map();
  deps.taskPicker.tasks.forEach((task, index) => {
    const key = String(task.projectGuid || task.projectName || "unknown");
    let group = byProject.get(key);
    if (!group) {
      group = { key, name: task.projectName || "未命名项目", tasks: [] };
      byProject.set(key, group);
      groups.push(group);
    }
    group.tasks.push({ task, index });
  });
  list.innerHTML = groups.map((group) => {
    const open = deps.taskPicker.expanded.has(group.key);
    const pct = projectProgress(group.tasks.map((entry) => entry.task));
    const rows = group.tasks.map(({ task, index }) => {
      const workflow = taskStatusLabel(task.workflowStatus);
      const roles = ["tr", "r1", "r2"].map((role) => taskRoleBar(task, role)).join("");
      return `<button class="task-picker-row" type="button" data-task-index="${index}">
        <div class="task-picker-main"><b>${deps.esc(task.documentName || "未命名文档")}</b><span>${deps.esc(task.sourceLangCode || "?")} → ${deps.esc(task.targetLangCode || "?")} · ${deps.esc(workflow)}</span></div>
        <div class="task-picker-progress">${roles}</div>
        <div class="task-picker-meta">${task.segmentsAll ? `${deps.esc(String(task.segmentsAll))} 段` : ""}${task.deadline ? `<span class="task-deadline">${deps.esc(String(task.deadline).slice(0, 10))}</span>` : ""}</div>
      </button>`;
    }).join("");
    return `<div class="task-project">
      <button class="task-project-head" type="button" data-project-key="${deps.esc(group.key)}" aria-expanded="${open}">
        <span class="task-project-caret">${open ? "▾" : "▸"}</span><b>${deps.esc(group.name)}</b><span class="task-project-count">${group.tasks.length} 个任务</span>
        <span class="task-project-progress" title="项目 TR 进度"><i style="width:${pct === null ? 0 : pct}%"></i></span><span class="task-project-pct">${pct === null ? "—" : "TR " + pct + "%"}</span>
      </button>
      <div class="task-project-body" ${open ? "" : "hidden"}>${rows}</div>
    </div>`;
  }).join("");
  if (status) { status.textContent = `共 ${deps.taskPicker.tasks.length} 个在线任务，${groups.length} 个项目`; status.classList.remove("error"); }
  list.querySelectorAll("[data-task-index]").forEach((row) => {
    row.addEventListener("click", () => deps.openTaskDocument(Number(row.dataset.taskIndex)));
  });
  list.querySelectorAll("[data-project-key]").forEach((head) => {
    head.addEventListener("click", () => {
      const key = String(head.dataset.projectKey || "");
      if (deps.taskPicker.expanded.has(key)) {
        deps.taskPicker.expanded.delete(key);
      } else {
        deps.taskPicker.expanded.add(key);
        rememberTaskProject(key);
      }
      renderTaskPicker();
    });
  });
}

async function openTaskPicker() {
  if (!window.serapiHost || !window.serapiHost.invokeEngineApi) return;
  const overlay = document.querySelector("#taskPickerOverlay");
  if (!overlay) return;
  // "Switch document" must always put the workspace picker in front. If the
  // user was last in the native Engine page, leaving it visible makes the
  // forced-exit flow look like it opened the native task page instead.
  try {
    if (window.serapiHost && window.serapiHost.hideEngine) await window.serapiHost.hideEngine();
  } catch (_) {}
  overlay.hidden = false;
  const status = document.querySelector("#taskPickerStatus");
  const list = document.querySelector("#taskPickerList");
  // Stale-while-revalidate: a cached task list opens instantly and can be
  // selected immediately; the network refresh updates it in the background.
  const cachedTasks = Array.isArray(deps.taskPickerCache.tasks) ? deps.taskPickerCache.tasks : [];
  if (cachedTasks.length) {
    deps.taskPicker.tasks = cachedTasks.slice();
    deps.taskPicker.loading = false;
    deps.taskPicker.expanded.clear();
    const lastKey = lastTaskProjectKey();
    if (lastKey) {
      const remembered = deps.taskPicker.tasks.find((task) =>
        taskProjectMemoryKey(task.projectGuid) === lastKey);
      if (remembered) deps.taskPicker.expanded.add(String(remembered.projectGuid));
    }
    renderTaskPicker();
    if (status) status.textContent = "正在刷新在线任务…";
  } else {
    deps.taskPicker.tasks = [];
    deps.taskPicker.expanded.clear();
    deps.taskPicker.loading = true;
    if (status) { status.textContent = "正在读取在线任务…"; status.classList.remove("error"); }
    if (list) list.innerHTML = "";
  }
  const refreshSeq = ++deps.taskPicker.seq;
  try {
    const reply = await window.serapiHost.invokeEngineApi("onlineTasksReq", []);
    if (!reply || !reply.ok || !reply.value || !reply.value.ok) {
      throw new Error(reply && (reply.error || (reply.value && reply.value.error)) || "读取失败");
    }
    if (refreshSeq !== deps.taskPicker.seq) return;
    const nextTasks = Array.isArray(reply.value.tasks) ? reply.value.tasks : [];
    deps.taskPickerCache.tasks = nextTasks.slice();
    deps.taskPickerCache.at = Date.now();
    deps.taskPicker.tasks = nextTasks;
    deps.taskPicker.expanded.clear();
    const lastKey = lastTaskProjectKey();
    if (lastKey) {
      const remembered = deps.taskPicker.tasks.find((task) =>
        taskProjectMemoryKey(task.projectGuid) === lastKey);
      if (remembered) deps.taskPicker.expanded.add(String(remembered.projectGuid));
    }
    renderTaskPicker();
  } catch (error) {
    if (refreshSeq !== deps.taskPicker.seq) return;
    if (!deps.taskPicker.tasks.length) {
      if (status) { status.textContent = "读取在线任务失败：" + String(error && error.message || error); status.classList.add("error"); }
      if (list) list.innerHTML = '<div class="task-picker-empty">可以打开原生任务页继续选择。</div>';
    } else if (status) {
      status.textContent = "在线任务刷新失败，显示上次列表";
      status.classList.add("error");
    }
  } finally {
    if (refreshSeq === deps.taskPicker.seq) deps.taskPicker.loading = false;
  }
}

    return {
      open: openTaskPicker,
      close: closeTaskPicker,
      render: renderTaskPicker,
      rememberProject: rememberTaskProject,
      lastProjectKey: lastTaskProjectKey,
      statusLabel: taskStatusLabel,
    };
  }

  window.SerapiTaskPicker = { create };
})();
