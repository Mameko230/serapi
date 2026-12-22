// tag-profile-ui.js —— app.js 拆分第六批a：Tag 规则 + 配置 UI（纯移动，零行为变化）
window.SerapiTagProfileUi = (() => {
  'use strict';
  function create(deps) {
    const {
    window,
    document,
    state,
    esc,
    appConfirm,
    host,
    loadSegmentDetail,
    refreshTagRuleProjection,
    renderContext,
    renderEditor,
    renderHits,
    renderSegmentList,
    } = deps;
const TAG_RULES_KEY = "serapi:tagRules";
const TAG_RULE_DEFAULTS = {
  newlineTags: ["mq:ch", "\\n"], colorTags: [], boldTags: [], italicTags: [],
  underlineTags: [], placeholderTags: [], hiddenTags: [],
};

function defaultTagRules() {
  return JSON.parse(JSON.stringify(TAG_RULE_DEFAULTS));
}

function loadLegacyTagRules() {
  try {
    return window.SerapiPersistenceCore.normalizeTagRules(
      JSON.parse(localStorage.getItem(TAG_RULES_KEY) || "{}"));
  } catch (_) { return defaultTagRules(); }
}

let tagRules = defaultTagRules();

function normalizeRuleText(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, "");
}

function rulePatternMatches(pattern, name, display) {
  const p = normalizeRuleText(pattern);
  if (!p) return false;
  const values = [normalizeRuleText(name), normalizeRuleText(display)];
  return values.some((value) => {
    if (!value) return false;
    const escaped = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
    try { return new RegExp("^" + escaped + "$").test(value); } catch (_) { return value === p; }
  });
}

function ruleEntries(key) {
  return Array.isArray(tagRules[key]) ? tagRules[key] : [];
}

function findRuleEntry(key, name, display) {
  for (const raw of ruleEntries(key)) {
    const entry = typeof raw === "string" ? { pattern: raw } : (raw || {});
    if (rulePatternMatches(entry.pattern, name, display)) return entry;
  }
  return null;
}

function isNewlineTag(name, display, token) {
  if (token && semanticRuleFor(token)?.kind === "newline") return true;
  return name === "mq:ch" || name === "\\n" || name === "\n"
    || (!name && (display === "\\n" || display === "\n"));
}

const TAG_PROFILE_CATEGORY_LABELS = {
  newline: "换行", color: "颜色", sprite: "Sprite", item: "道具",
  variable: "变量", placeholder: "占位符", style: "样式", hidden: "隐藏",
  bold: "加粗", italic: "斜体", underline: "下划线",
};
let tagProfileEditingId = "";

function currentProjectProfile() {
  const key = tagProfileProjectKey || "";
  return window.SerapiTagProfile.loadProjectProfile(localStorage, key);
}

function currentGlobalProfile() {
  return window.SerapiTagProfile.loadGlobalProfile(localStorage);
}

const GLOBAL_LEGACY_MIGRATED_KEY = "serapi:tagProfile:global:legacyMigrated";

// One-time migration of the legacy global tag rules (serapi:tagRules) into the
// global custom layer. The legacy key is left untouched for rollback; the
// flag makes the merge idempotent across restarts.
function migrateLegacyGlobalTagRules() {
  if (!window.SerapiTagProfile) return 0;
  try {
    if (localStorage.getItem(GLOBAL_LEGACY_MIGRATED_KEY)) return 0;
    const legacy = loadLegacyTagRules();
    const count = window.SerapiTagProfile.legacyCustomCount(legacy);
    localStorage.setItem(GLOBAL_LEGACY_MIGRATED_KEY, "1");
    if (!count) return 0;
    const merged = window.SerapiTagProfile.mergeLegacyRules(currentGlobalProfile(), legacy);
    return window.SerapiTagProfile.saveGlobalProfile(localStorage, merged) ? count : 0;
  } catch (_) { return 0; }
}

function setTagProfileStatus(text) {
  const el = document.querySelector("#tagProfileStatus");
  if (el) el.textContent = text || "";
}


function renderTagProfileList() {
  const list = document.querySelector("#tagProfileList");
  if (!list) return;
  const profile = currentProjectProfile();
  const globalProfile = currentGlobalProfile();
  const resolved = window.SerapiTagProfile.resolveProfile(profile, globalProfile);
  list.innerHTML = resolved.map((rule) => {
    const source = rule.source === "global" ? "全局" : "项目";
    const limits = rule.limits || {};
    const bits = [];
    if (rule.display) bits.push("内容 " + rule.display);
    if (limits.maxChars) bits.push("≤" + limits.maxChars + "字");
    if (limits.maxLines) bits.push("≤" + limits.maxLines + "行");
    if (rule.countForLimit) bits.push("计字数");
    if (!rule.qaExempt) bits.push("参与QA");
    const resetLabel = rule.source === "global" ? "删除" : "恢复默认";
    return `<div class="tag-profile-row" data-rule-id="${esc(rule.id)}">
      <span class="tag-profile-cat">${esc(TAG_PROFILE_CATEGORY_LABELS[rule.category] || rule.category)}</span>
      <span class="tag-profile-pattern">${esc(rule.pattern)}${rule.label ? " · " + esc(rule.label) : ""}<br><span class="tag-profile-meta">${esc(source)}${bits.length ? " · " + esc(bits.join(" · ")) : ""}</span></span>
      <span class="tag-profile-actions">
        <button class="text-btn" data-profile-action="edit">编辑</button>
        <button class="text-btn" data-profile-action="reset">${resetLabel}</button>
      </span>
    </div>`;
  }).join("");
  list.querySelectorAll("[data-profile-action]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const row = btn.closest(".tag-profile-row");
      const id = row && row.dataset.ruleId;
      if (!id) return;
      if (btn.dataset.profileAction === "edit") {
        const rule = resolved.find((item) => String(item.id) === String(id));
        if (rule) openTagProfileEditor(rule);
      } else if (btn.dataset.profileAction === "reset") {
        const rule = resolved.find((item) => String(item.id) === String(id));
        const layer = rule && rule.source === "global" ? "global" : "project";
        const target = layer === "global" ? currentGlobalProfile() : currentProjectProfile();
        target.rules = (target.rules || []).filter((item) => String(item.id) !== String(id));
        // 出厂种子被删除后写入 deleted，防止任何重播种路径复活它。
        if (layer === "global" && String(id).indexOf("builtin:") === 0
            && !(target.deleted || []).includes(String(id))) {
          target.deleted = (target.deleted || []).concat(String(id));
        }
        if (layer === "global") window.SerapiTagProfile.saveGlobalProfile(localStorage, target);
        else window.SerapiTagProfile.saveProjectProfile(localStorage, target);
        setTagProfileStatus(layer === "global" ? "全局规则已删除" : "已恢复默认");
        await refreshTagProfile(true);
        renderTagProfileList();
      }
    });
  });
}

let tagProfileEditingLayer = "project";

// Which editor fields matter per category: newline needs no color/icon/limits,
// sprite needs no color/limits, variable/placeholder owns the limit fields.
const TAG_PROFILE_CATEGORY_FIELDS = {
  newline: ["pattern", "display", "label", "qa"],
  color: ["pattern", "display", "label", "color", "close", "qa"],
  sprite: ["pattern", "display", "label", "icon", "qa"],
  item: ["pattern", "display", "label", "icon", "qa"],
  variable: ["pattern", "display", "label", "count", "maxChars", "maxLines", "qa"],
  placeholder: ["pattern", "display", "label", "count", "maxChars", "maxLines", "qa"],
  style: ["pattern", "display", "label", "close", "qa"],
  bold: ["pattern", "display", "label", "close", "qa"],
  italic: ["pattern", "display", "label", "close", "qa"],
  underline: ["pattern", "display", "label", "close", "qa"],
  hidden: ["pattern", "display", "label", "qa"],
  unknown: ["pattern", "display", "label", "qa"],
};

function updateTagProfileFormVisibility(category) {
  const fields = TAG_PROFILE_CATEGORY_FIELDS[category] || TAG_PROFILE_CATEGORY_FIELDS.unknown;
  document.querySelectorAll("#tagProfileEditor [data-tpf]").forEach((el) => {
    el.hidden = !fields.includes(el.dataset.tpf);
  });
}

function openTagProfileEditor(rule) {
  const editor = document.querySelector("#tagProfileEditor");
  if (!editor) return;
  tagProfileEditingId = String(rule && rule.id || "");
  tagProfileEditingLayer = rule && rule.source === "global" ? "global" : "project";
  const isNew = !tagProfileEditingId;
  const set = (sel, value) => { const el = document.querySelector(sel); if (el) el.value = value; };
  const check = (sel, value) => { const el = document.querySelector(sel); if (el) el.checked = !!value; };
  set("#tagProfileCategory", rule.category || "variable");
  set("#tagProfilePattern", rule.pattern || "");
  set("#tagProfileDisplayPattern", rule.display || "");
  set("#tagProfileLabel", rule.label || "");
  set("#tagProfileIcon", rule.icon || "");
  set("#tagProfileColor", rule.color || "#e11d48");
  set("#tagProfileClosePattern", rule.close || "");
  set("#tagProfileMaxChars", rule.limits && rule.limits.maxChars || "");
  set("#tagProfileMaxLines", rule.limits && rule.limits.maxLines || "");
  check("#tagProfileCountForLimit", rule.countForLimit);
  check("#tagProfileQaExempt", rule.qaExempt !== false);
  check("#tagProfileScopeProject", true);
  // 新规则由用户选作用域；编辑已有规则时保存回原层，只显示层标识。
  const scopeRow = document.querySelector("#tagProfileScopeRow");
  if (scopeRow) scopeRow.hidden = !isNew;
  const badge = document.querySelector("#tagProfileLayerBadge");
  if (badge) {
    badge.hidden = isNew;
    badge.textContent = tagProfileEditingLayer === "global" ? "全局规则" : "项目规则";
  }
  updateTagProfileFormVisibility(rule.category || "variable");
  setTagProfileStatus(isNew
    ? (tagProfileProjectKey ? "新的项目 Tag 规则：选择分类与保存位置" : "未识别项目：只能保存为全局规则")
    : (tagProfileEditingLayer === "global" ? "编辑全局规则" : "编辑项目规则"));
  editor.hidden = false;
  editor.scrollIntoView({ block: "nearest" });
}

function readTagProfileForm(existingId) {
  const val = (sel) => String((document.querySelector(sel) || {}).value || "").trim();
  const checked = (sel) => !!(document.querySelector(sel) || {}).checked;
  const limit = (sel) => {
    const n = Number(val(sel));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };
  return {
    id: existingId || ("project:" + Date.now()),
    category: val("#tagProfileCategory") || "variable",
    pattern: val("#tagProfilePattern"),
    display: val("#tagProfileDisplayPattern"),
    label: val("#tagProfileLabel"),
    icon: val("#tagProfileIcon"),
    color: val("#tagProfileColor"),
    close: val("#tagProfileClosePattern"),
    priority: 0,
    enabled: true,
    countForLimit: checked("#tagProfileCountForLimit"),
    qaExempt: checked("#tagProfileQaExempt"),
    limits: {
      maxChars: limit("#tagProfileMaxChars") || null,
      maxLines: limit("#tagProfileMaxLines") || null,
    },
  };
}

async function saveTagProfileRule() {
  const rule = readTagProfileForm(tagProfileEditingId);
  if (!rule.pattern) { setTagProfileStatus("请填写 Tag 模式"); return; }
  const isNew = !tagProfileEditingId;
  let layer = isNew
    ? ((document.querySelector("#tagProfileScopeGlobal") || {}).checked ? "global" : "project")
    : tagProfileEditingLayer;
  if (!tagProfileProjectKey) layer = "global"; // 未识别项目时只能保存为全局规则
  rule.source = layer;
  const profile = layer === "global" ? currentGlobalProfile() : currentProjectProfile();
  profile.rules = (profile.rules || []).filter((item) => String(item.id) !== String(rule.id));
  profile.rules.push(rule);
  profile.deleted = (profile.deleted || []).filter((id) => String(id) !== String(rule.id));
  const ok = layer === "global"
    ? window.SerapiTagProfile.saveGlobalProfile(localStorage, profile)
    : window.SerapiTagProfile.saveProjectProfile(localStorage, profile);
  if (!ok) { setTagProfileStatus("保存失败"); return; }
  let savedStatus = layer === "global" ? "全局规则已保存" : "项目规则已保存";
  if (layer === "global") {
    let conflicts = window.SerapiTagProfile.findGlobalRuleConflicts(localStorage, rule) || [];
    if (conflicts.length) {
      const label = rule.label || rule.pattern;
      const unify = await appConfirm({
        title: "统一到全局 Tag 规则？",
        body: `发现 ${conflicts.length} 条旧的项目级规则与「${label}」同语义，它们排在全局规则之前，会让新全局规则不生效。是否统一到全局并移除这些旧项目规则？`,
        okText: "统一到全局",
      });
      if (unify) {
        const removed = window.SerapiTagProfile.removeGlobalRuleConflicts(localStorage, rule);
        conflicts = window.SerapiTagProfile.findGlobalRuleConflicts(localStorage, rule) || [];
        savedStatus = removed ? `全局规则已保存，已统一 ${removed} 条旧项目规则` : "全局规则已保存；统一失败，旧项目规则仍优先";
      } else {
        savedStatus = `全局规则已保存；${conflicts.length} 条旧项目规则仍优先`;
      }
    }
  }
  await refreshTagProfile(true);
  renderTagProfileList();
  document.querySelector("#tagProfileEditor").hidden = true;
  setTagProfileStatus(savedStatus);
}

function readProjectQaForm() {
  const val = (sel) => String((document.querySelector(sel) || {}).value || "").trim();
  const num = (sel) => { const n = Number(val(sel)); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };
  return {
    lineLimit: num("#profileLineLimit"),
    rowLimit: num("#profileRowLimit"),
    maxLines: num("#profileMaxLines"),
    compareSourceLines: !!(document.querySelector("#profileCompareSourceLines") || {}).checked,
    compareSourceMaxLine: !!(document.querySelector("#profileCompareSourceMax") || {}).checked,
    weighted: true,
  };
}

function fillProjectQaForm(settings) {
  const set = (sel, value) => { const el = document.querySelector(sel); if (el) el.value = value || ""; };
  const check = (sel, value) => { const el = document.querySelector(sel); if (el) el.checked = !!value; };
  set("#profileLineLimit", settings.lineLimit);
  set("#profileRowLimit", settings.rowLimit);
  set("#profileMaxLines", settings.maxLines);
  check("#profileCompareSourceLines", settings.compareSourceLines);
  check("#profileCompareSourceMax", settings.compareSourceMaxLine);
}

async function saveProjectQaSettings() {
  const profile = currentProjectProfile();
  profile.settings = readProjectQaForm();
  window.SerapiTagProfile.saveProjectProfile(localStorage, profile);
  await refreshTagProfile(true);
  const seg = segments[state.current];
  if (seg) { seg._detailLoaded = false; await loadSegmentDetail(state.current); }
  setTagProfileStatus("项目字数限制已保存");
}

async function openTagProfile() {
  const overlay = document.querySelector("#tagProfileOverlay");
  if (!overlay) return;
  const project = document.querySelector("#tagProfileProject");
  if (project) {
    project.textContent = tagProfileProjectKey || "未识别项目：规则将保存到全局层";
    project.title = tagProfileProjectKey || "";
  }
  const profile = currentProjectProfile();
  fillProjectQaForm(profile.settings || {});
  document.querySelector("#tagProfileEditor").hidden = true;
  renderTagProfileList();
  switchTagProfileTab("rules");
  setTagProfileStatus("");
  overlay.hidden = false;
}

function switchTagProfileTab(name) {
  const rules = name !== "qa";
  const rulesPanel = document.querySelector("#tagProfilePanelRules");
  const qaPanel = document.querySelector("#tagProfilePanelQa");
  if (rulesPanel) rulesPanel.hidden = !rules;
  if (qaPanel) qaPanel.hidden = rules;
  document.querySelector("#tagProfileTabRules")?.classList.toggle("tab-active", rules);
  document.querySelector("#tagProfileTabQa")?.classList.toggle("tab-active", !rules);
}

function closeTagProfile() {
  const overlay = document.querySelector("#tagProfileOverlay");
  if (overlay) overlay.hidden = true;
}

function openTagProfileFromPill(pill) {
  if (!pill || !window.SerapiTagProfile) return;
  const token = tagRender.domTagToken(pill.dataset.tagId);
  if (!token) return;
  const name = String(token.name || (token.attrs && token.attrs.name) || "");
  const display = String(token.display && (token.display.text || token.display) || "");
  if (!name && !display) return;
  const action = tagProfileUi.getTagProfileResolved()
    ? window.SerapiTagProfile.pillRuleAction(token, tagProfileUi.getTagProfileResolved())
    : { mode: "new", pattern: name, display, label: "" };
  openTagProfile();
  if (action.mode === "edit" && action.rule) {
    openTagProfileEditor(action.rule);
    setTagProfileStatus(action.rule.source === "global" ? "命中全局规则，编辑后保存回全局" : "命中项目规则，编辑后保存回本项目");
  } else {
    openTagProfileEditor({
      id: "", category: "variable", pattern: action.pattern || name,
      display: action.display || display,
      label: deps.TagCore.suggestRuleLabel(token, tagRender.tagValueOf(token)),
      icon: "", color: "", close: "", qaExempt: true, countForLimit: false,
      limits: { maxChars: null, maxLines: null },
    });
    setTagProfileStatus("未命中规则：按这个 Tag 的具体身份新增，选择分类与保存位置");
  }
}


function initTagProfileUi() {
  if (window.__tagProfileUiBound) return;
  window.__tagProfileUiBound = true;
  document.addEventListener("click", (event) => {
    const pill = event.target && event.target.closest ? event.target.closest("#codePane .source-text .tag-pill") : null;
    if (!pill) return;
    event.preventDefault();
    event.stopPropagation();
    openTagProfileFromPill(pill);
  });
  document.querySelector("#tagProfileClose")?.addEventListener("click", closeTagProfile);
  document.querySelector("#tagProfileOverlay")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeTagProfile();
  });
  document.querySelector("#tagProfileEdit")?.addEventListener("click", openTagProfile);
  document.querySelector("#tagProfileNew")?.addEventListener("click", () => {
    openTagProfileEditor({ id: "", category: "variable", pattern: "", display: "", label: "", qaExempt: true, countForLimit: false, limits: {} });
    tagProfileEditingId = "";
  });
  document.querySelector("#tagProfileTabRules")?.addEventListener("click", () => switchTagProfileTab("rules"));
  document.querySelector("#tagProfileTabQa")?.addEventListener("click", () => switchTagProfileTab("qa"));
  document.querySelector("#tagProfileCategory")?.addEventListener("change", (event) => {
    updateTagProfileFormVisibility(String((event.target || {}).value || "unknown"));
  });
  document.querySelector("#tagProfileSave")?.addEventListener("click", saveTagProfileRule);
  document.querySelector("#tagProfileCancel")?.addEventListener("click", () => { document.querySelector("#tagProfileEditor").hidden = true; });
  document.querySelector("#tagProfileQaSave")?.addEventListener("click", saveProjectQaSettings);
  document.querySelector("#tagProfileReset")?.addEventListener("click", async () => {
    const ok = await appConfirm({ title: "恢复默认 Tag 方案？", body: "会清除本项目的覆盖规则、自定义规则和项目字数限制。", okText: "恢复默认" });
    if (!ok) return;
    window.SerapiTagProfile.removeProjectProfile(localStorage, tagProfileProjectKey);
    await refreshTagProfile(true);
    openTagProfile();
    setTagProfileStatus("已恢复默认");
  });
}

initTagProfileUi();

let tagProfileResolved = null;
let tagProfileProjectKey = '';
let tagProfileSettings = null;

function semanticRuleFor(token) {
  if (!window.SerapiTagProfile || !tagProfileResolved) return null;
  let hit;
  try { hit = window.SerapiTagProfile.classifyToken(token || {}, tagProfileResolved); } catch (_) { return null; }
  if (!hit || !hit.rule || hit.category === 'unknown') return null;
  const rule = hit.rule || {};
  if (hit.category === 'newline') return { kind: 'newline' };
  if (hit.category === 'hidden') return { kind: 'hidden' };
  if (hit.category === 'color') return { kind: 'color', color: rule.color || '#e11d48', close: rule.close || '' };
  if (hit.category === 'placeholder' || hit.category === 'variable') return { kind: 'placeholder', rule };
  if (hit.category === 'sprite' || hit.category === 'item') return { kind: hit.category, icon: rule.icon || '', label: rule.label || '' };
  if (['bold', 'italic', 'underline'].includes(hit.category)) return { kind: hit.category, close: rule.close || '' };
  return null;
}

function isProjectNewlineToken(token) {
  const semantic = semanticRuleFor(token);
  return semantic && semantic.kind === 'newline';
}

function isProjectCustomNewlineToken(token) {
  if (!window.SerapiTagProfile || !tagProfileResolved) return false;
  const hit = window.SerapiTagProfile.classifyToken(token || {}, tagProfileResolved);
  return !!(hit && hit.category === 'newline' && hit.rule && hit.rule.source === 'project');
}

async function refreshTagProfile(force) {
  const host = window.serapiHost;
  if (!host || !host.info || !window.SerapiTagProfile) return;
  try {
    const info = await host.info();
    const key = window.SerapiTagProfile.projectKeyFromUrl((info && info.engineUrl) || '');
    if (!force && key === tagProfileProjectKey && tagProfileResolved) return;
    const projectChanged = key !== tagProfileProjectKey;
    const previousStructure = window.SerapiTagProfile.structureSignature(tagProfileResolved || []);
    tagProfileProjectKey = key;
    migrateLegacyGlobalTagRules();
    const globalProfile = window.SerapiTagProfile.loadGlobalProfile(localStorage);
    const profile = window.SerapiTagProfile.loadProjectProfile(localStorage, key);
    tagProfileSettings = profile.settings || null;
    tagProfileResolved = window.SerapiTagProfile.resolveProfile(profile, globalProfile);
    tagRules = window.SerapiTagProfile.tagRulesFromProfile(tagProfileResolved);
    if (segments.length) {
      const structureChanged = previousStructure
        !== window.SerapiTagProfile.structureSignature(tagProfileResolved);
      if (projectChanged || structureChanged) {
        renderSegmentList();
        renderContext();
        renderEditor(segments[state.current]);
      } else {
        refreshTagRuleProjection();
      }
      renderHits();
    }
  } catch (_) {}
}

function tagRuleFor(token) {
  if (token && token.t === 'newline') return { kind: 'newline' };
  const semantic = semanticRuleFor(token);
  if (semantic) return semantic;
  const name = String((token && (token.name || (token.attrs && token.attrs.name))) || "");
  const display = String((token && (token.display && token.display.text || token.display || token.attrs && token.attrs.displayText)) || "");
  if (isNewlineTag(name, display)) return { kind: "newline" };
  const placeholder = findRuleEntry("placeholderTags", name, display);
  if (placeholder) return { kind: "placeholder" };
  const hidden = findRuleEntry("hiddenTags", name, display);
  if (hidden) return { kind: "hidden" };
  const color = findRuleEntry("colorTags", name, display);
  if (color) return { kind: "color", color: color.color || "#e11d48", close: color.close || "" };
  for (const kind of ["bold", "italic", "underline"]) {
    const entry = findRuleEntry(kind + "Tags", name, display);
    if (entry) return { kind, close: entry.close || "" };
  }
  return { kind: "normal" };
}
    return {
      defaultTagRules,
      loadLegacyTagRules,
      normalizeRuleText,
      rulePatternMatches,
      ruleEntries,
      findRuleEntry,
      isNewlineTag,
      currentProjectProfile,
      currentGlobalProfile,
      migrateLegacyGlobalTagRules,
      setTagProfileStatus,
      renderTagProfileList,
      updateTagProfileFormVisibility,
      openTagProfileEditor,
      readTagProfileForm,
      saveTagProfileRule,
      readProjectQaForm,
      fillProjectQaForm,
      saveProjectQaSettings,
      openTagProfile,
      switchTagProfileTab,
      closeTagProfile,
      initTagProfileUi,
      semanticRuleFor,
      isProjectNewlineToken,
      isProjectCustomNewlineToken,
      refreshTagProfile,
      tagRuleFor,
      getTagProfileResolved: () => tagProfileResolved,
      getTagProfileProjectKey: () => tagProfileProjectKey,
      getTagProfileSettings: () => tagProfileSettings,
      openTagProfileFromPill
    };
  }
  return { create };
})();
