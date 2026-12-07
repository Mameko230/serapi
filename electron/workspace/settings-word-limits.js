/* Project word-limit settings and compact limit popover. */
(function () {
  if (window.SerapiSettingsWordLimits) return;

  function create(deps) {
    const document = deps.document;
    const storage = deps.storage;
function readSettingsWordLimits() {
  const num = (id) => {
    const n = Number((document.querySelector(id) || {}).value);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };
  return {
    lineLimit: num("#settingsLineLimit"),
    rowLimit: num("#settingsRowLimit"),
    maxLines: num("#settingsMaxLines"),
    compareSourceLines: (document.querySelector("#settingsCompareMode .active") || {}).dataset?.compareMode === "lines",
    compareSourceMaxLine: (document.querySelector("#settingsCompareMode .active") || {}).dataset?.compareMode === "maxline",
    weighted: true,
  };
}

function updateWordLimitPreview() {
  const limits = readSettingsWordLimits();
  const el = document.querySelector("#settingsLimitPreview");
  if (!el) return;
  const bits = [];
  if (limits.lineLimit) bits.push(`每行 ≤ ${limits.lineLimit} 字`);
  if (limits.rowLimit) bits.push(`整段 ≤ ${limits.rowLimit} 字`);
  if (limits.maxLines) bits.push(`≤ ${limits.maxLines} 行`);
  if (limits.compareSourceLines) bits.push("逐行对比原文");
  if (limits.compareSourceMaxLine) bits.push("不超过原文最长行");
  el.textContent = (bits.length ? bits.join(" · ") + "。" : "当前项目未设置字数限制。")
    + "计数：全角 1 / 半角 0.5，Tag 不计；超限只警告，不拦截保存。";
}

function fillSettingsWordLimits(settings) {
  const data = settings || {};
  const set = (id, value) => { const el = document.querySelector(id); if (el) el.value = value || ""; };
  const check = (id, value) => { const el = document.querySelector(id); if (el) el.checked = !!value; };
  set("#settingsLineLimit", data.lineLimit);
  set("#settingsRowLimit", data.rowLimit);
  set("#settingsMaxLines", data.maxLines);
  const compareMode = data.compareSourceMaxLine ? "maxline" : (data.compareSourceLines ? "lines" : "off");
  document.querySelectorAll("#settingsCompareMode button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.compareMode === compareMode);
  });
  deps.fillProjectQaForm(data);
  fillLimitForm(data);
  updateWordLimitPreview();
}

async function saveSettingsWordLimits() {
  const profile = deps.currentProjectProfile();
  const next = readSettingsWordLimits();
  profile.settings = next;
  deps.tagProfile.saveProjectProfile(storage, profile);
  await deps.refreshTagProfile(true);
  deps.fillProjectQaForm(next);
  const stateEl = document.querySelector("#wordLimitSaveState");
  if (stateEl) { stateEl.textContent = "已同步"; stateEl.classList.add("saved"); }
  updateWordLimitPreview();
  const seg = deps.getSegments()[deps.getState().current];
  if (seg) { seg._detailLoaded = false; await deps.loadSegmentDetail(deps.getState().current); }
}

function fillLimitForm(data) {
  const source = data || {};
  const set = (id, value) => { const el = document.querySelector(id); if (el) el.value = value || ""; };
  set("#limitLineInput", source.lineLimit);
  set("#limitRowInput", source.rowLimit);
  set("#limitMaxLines", source.maxLines);
  const mode = source.compareSourceMaxLine ? "maxline" : (source.compareSourceLines ? "lines" : "off");
  document.querySelectorAll("#limitCompareMode button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.compareMode === mode);
  });
}

function readLimitForm() {
  const num = (id) => deps.limitNumber((document.querySelector(id) || {}).value);
  return {
    lineLimit: num("#limitLineInput"),
    rowLimit: num("#limitRowInput"),
    maxLines: num("#limitMaxLines"),
    compareSourceLines: (document.querySelector("#limitCompareMode .active") || {}).dataset?.compareMode === "lines",
    compareSourceMaxLine: (document.querySelector("#limitCompareMode .active") || {}).dataset?.compareMode === "maxline",
    weighted: true,
  };
}

function openLimitPopover() {
  const pop = document.querySelector("#limitPopover");
  if (!pop) return;
  const settings = (typeof currentProjectProfile === "function")
    ? (deps.currentProjectProfile().settings || tagProfileSettings || {})
    : (deps.getProfileSettings() || {});
  fillLimitForm(settings);
  pop.hidden = false;
}

function closeLimitPopover() {
  const pop = document.querySelector("#limitPopover");
  if (pop) pop.hidden = true;
}

async function applyLimitForm() {
  const next = readLimitForm();
  const set = (id, value) => { const el = document.querySelector(id); if (el) el.value = value || ""; };
  set("#settingsLineLimit", next.lineLimit);
  set("#settingsRowLimit", next.rowLimit);
  set("#settingsMaxLines", next.maxLines);
  const mode = next.compareSourceMaxLine ? "maxline" : (next.compareSourceLines ? "lines" : "off");
  document.querySelectorAll("#settingsCompareMode button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.compareMode === mode);
  });
  closeLimitPopover();
  await saveSettingsWordLimits();
  fillLimitForm(next);
}

function bindLimitPopover() {
  const chip = document.querySelector("#limitChip");
  const pop = document.querySelector("#limitPopover");
  if (!chip || !pop) return;
  chip.addEventListener("click", (event) => {
    event.stopPropagation();
    if (pop.hidden) openLimitPopover();
    else closeLimitPopover();
  });
  document.querySelector("#limitClose")?.addEventListener("click", closeLimitPopover);
  document.querySelector("#limitCancel")?.addEventListener("click", closeLimitPopover);
  document.querySelector("#limitApply")?.addEventListener("click", () => { applyLimitForm().catch(() => {}); });
  document.querySelectorAll("#limitCompareMode button").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#limitCompareMode button").forEach((item) => item.classList.toggle("active", item === btn));
    });
  });
  document.addEventListener("click", (event) => {
    if (pop.hidden) return;
    if (pop.contains(event.target) || chip.contains(event.target)) return;
    closeLimitPopover();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !pop.hidden) closeLimitPopover();
  });
}

function bindSettingsWordLimits() {
  ["#settingsLineLimit", "#settingsRowLimit", "#settingsMaxLines"].forEach((id) => {
    const el = document.querySelector(id);
    if (!el) return;
    el.addEventListener("input", updateWordLimitPreview);
    el.addEventListener("change", () => { saveSettingsWordLimits().catch(() => {}); });
  });
  document.querySelectorAll("#settingsCompareMode button").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#settingsCompareMode button").forEach((item) => item.classList.toggle("active", item === btn));
      updateWordLimitPreview();
      saveSettingsWordLimits().catch(() => {});
    });
  });
}

    return {
      fill: fillSettingsWordLimits,
      read: readSettingsWordLimits,
      preview: updateWordLimitPreview,
      save: saveSettingsWordLimits,
      bindSettings: bindSettingsWordLimits,
      bindPopover: bindLimitPopover,
      openPopover: openLimitPopover,
      closePopover: closeLimitPopover,
      applyForm: applyLimitForm,
    };
  }

  window.SerapiSettingsWordLimits = { create };
})();
