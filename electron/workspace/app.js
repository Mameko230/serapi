// Serapi Web Workspace — real Engine rows only; empty state uses welcome.
let segments = [];
// Server-side row model: full row-number scaffold + blocks loaded near viewport.
const VIRTUAL_BLOCK_SIZE = 100;
let virtualRowsEnabled = false;
let virtualTotal = 0;
let virtualDocumentUrl = "";
const virtualLoadedBlocks = new Set();
const virtualLoadingBlocks = new Set();
const virtualBlockPromises = new Map();
let virtualScrollTimer = 0;
let virtualHoverTimer = 0;
let virtualPriorityUntil = 0;
const similarSeen = new Map();
let similarCandidates = [];
let similarFullCorpus = null;
let similarScanInFlight = false;
let similarSelected = 0;
let similarDetailOpen = false;
let similarRefreshTimer = null;
let qaFocus = null;
let contextLines = [];
let previewRows = {};
let qaIssues = [];
let hits = [];
let hitsLoadSeq = 0;
let hitsLoading = false;
let hitsLoadingKey = '';
const hitsCache = new Map();
const HITS_CACHE_LIMIT = 24;
const HITS_CACHE_TTL_MS = 60000;
const HITS_REVALIDATE_AFTER_MS = 5000;
const HITS_AUTO_REFRESH_MS = 20000;
let hitsAutoRefreshTimer = 0;
let termHighlightTimer = null;
let projectInfo = {};
let nativeProgress = null;
let nativeCounts = null;
let nativeProgressAt = 0;
let nativeProgressAttemptAt = 0;
let nativeProgressInFlight = false;
let welcomeRefreshHistory = null;
let workspaceSource = "empty";
let dataSourceAnnounced = false;
let qaConfig = null;
let uiConfig = { outer_theme: "paper", editor_theme: "follow", tag_palette: "follow", editor_font_size: 16, editor_line_style: "zebra", tag_display: "long", hit_order: "tm", text_tone: "standard" };

const TB_DETAIL_PREFS_KEY = "serapi:tbDetailPrefs";
function readTbDetailPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(TB_DETAIL_PREFS_KEY) || "{}");
    return { languages: raw.languages !== false, definitions: raw.definitions !== false, examples: raw.examples !== false };
  } catch (_) {
    return { languages: true, definitions: true, examples: true };
  }
}
let tbDetailPrefs = readTbDetailPrefs();
const tbDetailPending = new Map();
let tbDetailReqSeq = 0;
let termDeletePending = null;

const TAG_RULES_KEY = "serapi:tagRules";
const TAG_RULE_DEFAULTS = {
  newlineTags: ["mq:ch"], colorTags: [], boldTags: [], italicTags: [],
  underlineTags: [], placeholderTags: [], hiddenTags: [],
};

function defaultTagRules() {
  return JSON.parse(JSON.stringify(TAG_RULE_DEFAULTS));
}

function loadTagRules() {
  try {
    const raw = JSON.parse(localStorage.getItem(TAG_RULES_KEY) || "{}");
    const out = defaultTagRules();
    for (const key of Object.keys(out)) {
      if (Array.isArray(raw[key])) out[key] = raw[key];
    }
    return out;
  } catch (_) { return defaultTagRules(); }
}

let tagRules = loadTagRules();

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

function isNewlineTag(name, display) {
  if (name === "mq:ch" || display === "br") return true;
  return !!findRuleEntry("newlineTags", name, display);
}

const TAG_PROFILE_CATEGORY_LABELS = {
  newline: "换行", color: "颜色", sprite: "Sprite", item: "道具",
  variable: "变量", placeholder: "占位符", style: "样式", hidden: "隐藏",
};
let tagProfileEditingId = "";
let tagProfileEditingBuiltin = false;

function currentProjectProfile() {
  const key = tagProfileProjectKey || "";
  return window.SerapiTagProfile.loadProjectProfile(localStorage, key);
}

function setTagProfileStatus(text) {
  const el = document.querySelector("#tagProfileStatus");
  if (el) el.textContent = text || "";
}

function tagProfileRuleSource(profile, ruleId) {
  if ((profile.rules || []).some((rule) => String(rule.id) === String(ruleId))) {
    return String(ruleId).indexOf("builtin:") === 0 ? "项目覆盖" : "项目新增";
  }
  return "默认";
}

function renderTagProfileList() {
  const list = document.querySelector("#tagProfileList");
  if (!list) return;
  const profile = currentProjectProfile();
  const resolved = window.SerapiTagProfile.resolveProfile(profile);
  list.innerHTML = resolved.map((rule) => {
    const source = tagProfileRuleSource(profile, rule.id);
    const inherited = source === "默认";
    const limits = rule.limits || {};
    const bits = [];
    if (limits.maxChars) bits.push("≤" + limits.maxChars + "字");
    if (limits.maxLines) bits.push("≤" + limits.maxLines + "行");
    if (rule.countForLimit) bits.push("计字数");
    if (!rule.qaExempt) bits.push("参与QA");
    return `<div class="tag-profile-row ${inherited ? "inherited" : "overridden"}" data-rule-id="${esc(rule.id)}">
      <span class="tag-profile-cat">${esc(TAG_PROFILE_CATEGORY_LABELS[rule.category] || rule.category)}</span>
      <span class="tag-profile-pattern">${esc(rule.pattern)}${rule.label ? " · " + esc(rule.label) : ""}<br><span class="tag-profile-meta">${esc(source)}${bits.length ? " · " + esc(bits.join(" · ")) : ""}</span></span>
      <span class="tag-profile-actions">
        <button class="text-btn" data-profile-action="edit">${rule.category === "unknown" ? "编辑" : "编辑"}</button>
        ${inherited ? "" : '<button class="text-btn" data-profile-action="reset">恢复默认</button>'}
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
        const profileNow = currentProjectProfile();
        profileNow.rules = (profileNow.rules || []).filter((item) => String(item.id) !== String(id));
        if (String(id).indexOf("builtin:") === 0 && !profileNow.deleted.includes(String(id))) {
          profileNow.deleted.push(String(id));
        }
        window.SerapiTagProfile.saveProjectProfile(localStorage, profileNow);
        setTagProfileStatus("已恢复默认");
        await refreshTagProfile(true);
        renderTagProfileList();
      }
    });
  });
}

function openTagProfileEditor(rule) {
  const editor = document.querySelector("#tagProfileEditor");
  if (!editor) return;
  tagProfileEditingId = String(rule && rule.id || "");
  tagProfileEditingBuiltin = tagProfileEditingId.indexOf("builtin:") === 0;
  const profile = currentProjectProfile();
  const inherited = tagProfileRuleSource(profile, tagProfileEditingId) === "默认";
  const set = (sel, value) => { const el = document.querySelector(sel); if (el) el.value = value; };
  const check = (sel, value) => { const el = document.querySelector(sel); if (el) el.checked = !!value; };
  set("#tagProfileCategory", rule.category || "variable");
  set("#tagProfilePattern", rule.pattern || "");
  set("#tagProfileLabel", rule.label || "");
  set("#tagProfileIcon", rule.icon || "");
  set("#tagProfileColor", rule.color || "#e11d48");
  set("#tagProfileMaxChars", rule.limits && rule.limits.maxChars || "");
  set("#tagProfileMaxLines", rule.limits && rule.limits.maxLines || "");
  check("#tagProfileCountForLimit", rule.countForLimit);
  check("#tagProfileQaExempt", rule.qaExempt !== false);
  setTagProfileStatus(inherited ? "默认规则只读；保存后成为项目覆盖" : "编辑项目规则");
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
    label: val("#tagProfileLabel"),
    icon: val("#tagProfileIcon"),
    color: val("#tagProfileColor"),
    close: "",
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
  const profile = currentProjectProfile();
  profile.rules = (profile.rules || []).filter((item) => String(item.id) !== String(rule.id));
  profile.rules.push(rule);
  profile.deleted = (profile.deleted || []).filter((id) => String(id) !== String(rule.id));
  window.SerapiTagProfile.saveProjectProfile(localStorage, profile);
  await refreshTagProfile(true);
  renderTagProfileList();
  document.querySelector("#tagProfileEditor").hidden = true;
  setTagProfileStatus("规则已保存");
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
    project.textContent = tagProfileProjectKey || "未识别项目：当前只使用默认规则";
    project.title = tagProfileProjectKey || "";
  }
  const profile = currentProjectProfile();
  fillProjectQaForm(profile.settings || {});
  document.querySelector("#tagProfileEditor").hidden = true;
  renderTagProfileList();
  setTagProfileStatus("");
  overlay.hidden = false;
}

function closeTagProfile() {
  const overlay = document.querySelector("#tagProfileOverlay");
  if (overlay) overlay.hidden = true;
}

function initTagProfileUi() {
  if (window.__tagProfileUiBound) return;
  window.__tagProfileUiBound = true;
  document.querySelector("#tagProfileClose")?.addEventListener("click", closeTagProfile);
  document.querySelector("#tagProfileOverlay")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeTagProfile();
  });
  document.querySelector("#tagProfileEdit")?.addEventListener("click", openTagProfile);
  document.querySelector("#tagProfileNew")?.addEventListener("click", () => {
    openTagProfileEditor({ id: "", category: "variable", pattern: "", label: "", qaExempt: true, countForLimit: false, limits: {} });
    tagProfileEditingId = "";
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
  return null;
}

async function refreshTagProfile(force) {
  const host = window.serapiHost;
  if (!host || !host.info || !window.SerapiTagProfile) return;
  try {
    const info = await host.info();
    const key = window.SerapiTagProfile.projectKeyFromUrl((info && info.engineUrl) || '');
    if (!force && key === tagProfileProjectKey && tagProfileResolved) return;
    tagProfileProjectKey = key;
    const profile = window.SerapiTagProfile.loadProjectProfile(localStorage, key);
    tagProfileProjectKey = key;
    tagProfileSettings = profile.settings || null;
    tagProfileResolved = window.SerapiTagProfile.resolveProfile(profile);
    if (segments.length) {
      renderSegmentList();
      renderContext();
      renderEditor(segments[state.current]);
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



// The Engine hands back raw memoQ statuses (manuallyConfirmed, proofread,
// partiallyEdited, translated) as well as the normalized ones. A missing entry
// used to render the literal string "undefined" in the segment list — a real
// document with one partially edited row showed it. Unknown future statuses get
// a dash instead of leaking an identifier.
const statusLabels = {
  confirmed: "已确认", edited: "编辑", reviewer1: "R1", reviewer2: "R2",
  rejected: "拒绝", untranslated: "未译", draft: "草稿",
  manuallyConfirmed: "已确认", proofread: "R1", partiallyEdited: "编辑", translated: "草稿"
};
const statusClass = {
  confirmed: "confirmed", edited: "edited", reviewer1: "r1", reviewer2: "r2",
  rejected: "rejected", untranslated: "untranslated", draft: "edited",
  manuallyConfirmed: "confirmed", proofread: "r1", partiallyEdited: "edited", translated: "edited"
};
function statusLabel(status) {
  return statusLabels[status] || "—";
}
function statusClassOf(status) {
  return statusClass[status] || "edited";
}

function updateDataSource() {
  const el = document.querySelector("#dataSource");
  if (!el) return;
  if (workspaceSource === "engine-listRows") {
    el.textContent = `数据：memoQ 实时 · ${segments.length} 段`;
    el.classList.add("live");
    if (!dataSourceAnnounced) {
      dataSourceAnnounced = true;
      toast(`已加载 memoQ 实时数据：${segments.length} 段`);
    }
  } else {
    el.textContent = "数据：未连接";
    el.classList.remove("live");
  }
}

function progressUnitLabel(unit) {
  const key = String(unit || "").toLowerCase();
  if (key === "words" || key === "word") return "词";
  if (key === "characters" || key === "character" || key === "chars") return "字";
  if (key === "segments" || key === "segment") return "段";
  return key ? String(unit) : "";
}

function isJaZhPair() {
  const src = String(projectInfo.sourceLang || "").toLowerCase();
  const tgt = String(projectInfo.targetLang || "").toLowerCase();
  return /^(ja|jpn|jp)(-|$)/.test(src) && /^(zh|zho|chi|chs|cht|cn)(-|$)/.test(tgt);
}

// memoQ 的 /rows/meta 只按它自己的统计单位返回 completed/all；不能用 words
// 冒充字符数。日→中在 memoQ 个人设置切到字符后，unit 会变成 characters，
// 这里随 unit 显示；否则如实显示词，并在 title 里给出原生总字符数。
function renderNativeProgress() {
  const status = document.querySelector("#statusProgress");
  const foot = document.querySelector("#progressText");
  const bar = document.querySelector(".mini-progress i");
  const progress = nativeProgress && nativeProgress.progress;
  if (!progress || !Number.isFinite(Number(progress.all))) {
    if (status) status.textContent = "—";
    if (foot) foot.textContent = "—";
    if (bar) bar.style.width = "0%";
    return;
  }
  const unit = progressUnitLabel(progress.unit);
  const done = Number(progress.completed) || 0;
  const all = Number(progress.all) || 0;
  const percent = Math.max(0, Math.min(100, Number(progress.percentage) || 0));
  const doneText = done.toLocaleString();
  const allText = all.toLocaleString();
  const suffix = unit ? " " + unit : "";
  const totalChars = Number((nativeCounts || {}).characters);
  const charHint = (isJaZhPair() && progress.unit === "words"
    && Number.isFinite(totalChars) && totalChars > 0)
    ? ` · 总 ${totalChars.toLocaleString()} 字` : "";
  if (foot) foot.textContent = `${doneText} / ${allText}${suffix}`;
  if (status) {
    status.textContent = `${doneText} / ${allText}${suffix} · ${percent.toFixed(1)}%${charHint}`;
    status.title = "";
  }
  if (bar) bar.style.width = `${percent}%`;
  if (status && charHint) {
    status.title = `memoQ 当前按词统计（${doneText} / ${allText} 词）。原生总字符数 ${totalChars.toLocaleString()} 字；如需精确字符进度，请在 memoQ 个人设置中把统计单位切换为字符。`;
  }
}

async function refreshNativeProgress(force = false) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) return false;
  if (nativeProgressInFlight) return false;
  const now = Date.now();
  if (!force && now - nativeProgressAttemptAt < 8000) return false;
  nativeProgressAttemptAt = now;
  nativeProgressInFlight = true;
  try {
    const reply = await host.invokeEngineApi("rowMeta", []);
    const value = reply && reply.ok ? reply.value : null;
    if (!value || !value.ok || !value.progress) return false;
    nativeProgress = { progress: value.progress, counts: value.counts || {} };
    nativeProgressAt = Date.now();
    renderNativeProgress();
    return true;
  } catch (_) {
    return false;
  } finally {
    nativeProgressInFlight = false;
  }
}

async function refreshPageMeta() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) return;
  try {
    const reply = await host.invokeEngineApi("pageMeta", []);
    const meta = reply && reply.ok && reply.value && reply.value.ok ? reply.value : null;
    if (!meta) return;
    const previousFile = String(projectInfo.file || "");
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
          if (info.counts && typeof info.counts === "object") nativeCounts = info.counts;
        }
      } catch (_) {}
    }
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
          if (info.counts && typeof info.counts === "object") nativeCounts = info.counts;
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
    if (previousFile && file && previousFile !== file) {
      nativeProgress = null;
      nativeCounts = null;
      nativeProgressAt = 0;
      nativeProgressAttemptAt = 0;
    }
    projectInfo = Object.assign({}, projectInfo, {
      name: project || projectInfo.name || "memoQ",
      file: file || projectInfo.file || "",
      sourceLang: srcLang || projectInfo.sourceLang || "",
      targetLang: tgtLang || projectInfo.targetLang || "",
    });
    renderNativeProgress();
    refreshNativeProgress().catch(() => {});
  } catch (_) {}
}

async function loadBuildInfo() {
  const host = window.serapiHost;
  const el = document.querySelector("#buildInfo");
  if (!host || !host.info || !el) return;
  try {
    const info = await host.info();
    if (info && info.version && info.build) {
      const stamp = String(info.build);
      const local = new Date(stamp);
      el.textContent = `Electron ${info.version} · ${local.toLocaleString("zh-CN", { hour12: false })}`;
      el.title = `app.asar mtime: ${stamp}`;
    }
  } catch (_) {}
}

function applySnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.segments) || !snapshot.segments.length) return false;
  document.body.classList.remove("workspace-empty");
  const welcome = document.querySelector("#welcome");
  if (welcome) welcome.hidden = true;
  // 段列表快照来自 Engine 行缓存，可能比服务端旧。已确认/已审校的行不能被
  // 一次旧快照批量降级成“已编辑”；真实降级由 refreshVisibleStatuses() 的
  // 服务端只读状态刷新来确认（它会绕过这里）。
  const previousStatus = new Map(segments.map((seg) => [String(seg.key), seg.status]));
  segments = snapshot.segments;
  let snapshotChanges = 0;
  for (const seg of segments) {
    const prev = previousStatus.get(String(seg.key));
    if (!prev) continue;
    if (!statusDowngradeAllowed.has(String(seg.key))
        && freshStatusAvailable !== false
        && statusRank(prev) >= statusRank("confirmed") && statusRank(seg.status) < statusRank(prev)) {
            seg.status = prev;
    } else if (prev !== seg.status && snapshotChanges < 20) {
      snapshotChanges += 1;
          }
  }
  contextLines = Array.isArray(snapshot.contextLines) ? snapshot.contextLines : [];
  qaIssues = Array.isArray(snapshot.qa) ? snapshot.qa : [];
  hits = Array.isArray(snapshot.hits) ? snapshot.hits : [];
  projectInfo = Object.assign({}, projectInfo, snapshot.project || {});
  workspaceSource = snapshot.source || (snapshot.synthetic ? "synthetic" : "engine-listRows");
  state.current = Math.max(0, Math.min(segments.length - 1, Number(snapshot.current) || 0));
  state.currentLine = Math.max(0, Number(snapshot.currentLine) || 0);
  state.selectedHit = 0;
  renderNativeProgress();
  document.querySelector("#contextPanel").hidden = contextLines.length === 0;
  const dictionary = snapshot.dictionary || null;
  if (dictionary) {
    // 真实 Engine 快照固定 dictionary:null；不要因此隐藏用户主动查到的结果。
    document.querySelector("#dictSection").hidden = false;
    document.querySelector("#dictTerm").textContent = dictionary.term || "";
    document.querySelector("#dictReading").textContent = dictionary.reading || "";
    document.querySelector("#dictMeaning").textContent = dictionary.meaning || "";
    document.querySelector(".dict-source").textContent = dictionary.source || "个人库";
  }
  updateDataSource();
  scheduleSimilarRefresh(120);
  return true;
}

async function loadEngineSnapshot() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return false;
  // The engine page may still be loading when the workspace boots. Retry
  // briefly; with no data the welcome screen takes over instead of demo rows.
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const listed = await host.invokeEngineApi("listRows", []);
      if (listed && listed.ok && listed.value && listed.value.ok) {
        const rows = listed.value.rows;
        if (Array.isArray(rows) && rows.length) {
          const normalized = await host.sidecar.call("workspace.normalize", {
            rows,
            project: { name: "memoQ", file: "", languages: "", progress: null },
          });
          if (normalized && normalized.ok && normalized.result) {
            lastRowsSignature = rowsSignature(rows);
            documentRowTotal = Number(listed.value.total) || rows.length;
            const applied = applySnapshot(normalized.result);
            if (!virtualRowsEnabled && documentRowTotal > segments.length) {
              enableVirtualRows(documentRowTotal, segments);
              renderSegmentList();
              loadVirtualBlock(segments[state.current] ? segments[state.current].no : 1).catch(() => {});
            }
            // Seed the document identity on first load. Without this, the first
            // periodic refresh sees docChanged=true and resets the virtual row
            // scaffold, leaving segments full but virtualRowsEnabled=false.
            try {
              const info = await host.info();
              const engineUrl = String((info && info.engineUrl) || "");
              if (engineUrl) currentDocumentUrl = engineUrl;
            } catch (_) {}
            return applied;
          }
        }
      }
    } catch (_) {}
    await new Promise((resolve) => setTimeout(resolve, 180));
  }
  return false;
}

function makeVirtualPlaceholder(no) {
  return {
    no, key: null, src: "", tgt: "", srcLines: [], tgtLines: [""],
    srcRuns: [[]], tgtRuns: [[]], srcTags: [], tgtTags: [],
    status: "untranslated", rate: null, tmRate: 0, locked: false, maxLen: 0,
    comments: 0, contextId: "", speaker: "", _virtual: true, _loading: true,
  };
}

function enableVirtualRows(total, loadedRows) {
  if (total <= segments.length) return false;
  const byNo = new Map();
  for (const row of loadedRows || []) {
    if (row && Number(row.no) >= 1) byNo.set(Number(row.no), row);
  }
  const next = new Array(total);
  for (let i = 1; i <= total; i += 1) next[i - 1] = byNo.get(i) || makeVirtualPlaceholder(i);
  segments = next;
  virtualRowsEnabled = true;
  virtualTotal = total;
  virtualDocumentUrl = currentDocumentUrl;
  documentRowTotal = total;
  return true;
}

function mergeVirtualRows(rows) {
  if (!Array.isArray(rows)) return false;
  let changed = false;
  for (const row of rows) {
    const no = Number(row && row.no);
    if (!Number.isFinite(no) || no < 1 || no > segments.length) continue;
    const placeholder = makeVirtualPlaceholder(no);
    segments[no - 1] = Object.assign(placeholder, row, { _virtual: false, _loading: false });
    changed = true;
  }
  return changed;
}

function loadVirtualBlock(rowNo, background) {
  if (!virtualRowsEnabled) return Promise.resolve(false);
  const blockStart = Math.max(0, Math.floor((Number(rowNo) - 1) / VIRTUAL_BLOCK_SIZE) * VIRTUAL_BLOCK_SIZE);
  const blockKey = blockStart + 1;
  if (virtualLoadedBlocks.has(blockKey)) return Promise.resolve(true);
  if (virtualBlockPromises.has(blockKey)) return virtualBlockPromises.get(blockKey);
  const promise = loadVirtualBlockNow(rowNo, background).finally(() => {
    virtualBlockPromises.delete(blockKey);
  });
  virtualBlockPromises.set(blockKey, promise);
  return promise;
}

async function loadVirtualBlockNow(rowNo, background) {
  if (!virtualRowsEnabled) return false;
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return false;
  const blockStart = Math.max(0, Math.floor((Number(rowNo) - 1) / VIRTUAL_BLOCK_SIZE) * VIRTUAL_BLOCK_SIZE);
  const blockKey = blockStart + 1;
  if (virtualLoadedBlocks.has(blockKey) || virtualLoadingBlocks.has(blockKey)) return false;
  virtualLoadingBlocks.add(blockKey);
  try {
    const reply = await host.invokeEngineApi("windowRows", [blockStart, VIRTUAL_BLOCK_SIZE]);
    if (!reply || !reply.ok || !reply.value || !reply.value.ok || !Array.isArray(reply.value.rows)
        || !reply.value.rows.length) return false;
    let normalized = await host.sidecar.call("workspace.normalize", {
      rows: reply.value.rows,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    });
    if (!normalized || !normalized.ok || !normalized.result) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      normalized = await host.sidecar.call("workspace.normalize", {
        rows: reply.value.rows,
        project: { name: "memoQ", file: "", languages: "", progress: null },
      }).catch(() => null);
    }
    if (!normalized || !normalized.ok || !normalized.result) return false;
    const list = document.querySelector("#segList");
    const top = list ? list.scrollTop : 0;
    const focusIndex = state.current;
    const focusWasVirtual = !!(segments[focusIndex] && segments[focusIndex]._virtual);
    mergeVirtualRows(normalized.result.segments || []);
    virtualLoadedBlocks.add(blockKey);
    // Bound the row cache: keep the current block and its immediate neighbors.
    if (virtualLoadedBlocks.size > 8) {
      const keepMin = blockKey - VIRTUAL_BLOCK_SIZE * 2;
      const keepMax = blockKey + VIRTUAL_BLOCK_SIZE * 2;
      for (const key of Array.from(virtualLoadedBlocks)) {
        if (key >= keepMin && key <= keepMax) continue;
        for (let no = key; no < key + VIRTUAL_BLOCK_SIZE; no += 1) {
          if (!segments[no - 1] || segments[no - 1]._virtual) continue;
          if (state.current === no - 1) continue;
          if (segments[no - 1]._dirty || segments[no - 1]._userEdited) continue;
          segments[no - 1] = makeVirtualPlaceholder(no);
        }
        virtualLoadedBlocks.delete(key);
      }
    }
    renderSegmentList();
    if (list) list.scrollTop = top;
    // Do not re-render a normal editor during background block loads: it would
    // steal the caret. Resolve only an editor that is currently showing the
    // skeleton for the focus row.
    const editorLoading = !!document.querySelector("#codePane .editor-loading");
    const focusSeg = segments[focusIndex];
    if (focusSeg && !focusSeg._virtual && (focusWasVirtual || editorLoading)) {
      renderEditor(focusSeg);
      loadSegmentDetail(focusIndex);
    }
    return true;
  } catch (_) {
    return false;
  } finally {
    virtualLoadingBlocks.delete(blockKey);
  }
}

function scheduleVirtualScroll() {
  if (!virtualRowsEnabled) return;
  clearTimeout(virtualScrollTimer);
  virtualScrollTimer = setTimeout(() => {
    const list = document.querySelector("#segList");
    if (!list) return;
    const box = list.getBoundingClientRect();
    let anchor = 0;
    const nodes = list.querySelectorAll(".seg");
    for (let i = 0; i < nodes.length; i += 1) {
      if (nodes[i].getBoundingClientRect().bottom > box.top + 8) {
        anchor = Number(nodes[i].dataset.no) || 1;
        break;
      }
    }
    if (!anchor) anchor = 1;
    // Scrolling only loads data around the viewport. It must never change the
    // current/focus row: memoQ keeps the selected row until the user selects
    // another one, and TM/TB belong to that focus row.
    loadVirtualBlock(anchor);
    if (Date.now() >= virtualPriorityUntil) {
      loadVirtualBlock(anchor + VIRTUAL_BLOCK_SIZE);
      loadVirtualBlock(Math.max(1, anchor - VIRTUAL_BLOCK_SIZE));
    } else {
      setTimeout(() => {
        if (Date.now() >= virtualPriorityUntil) {
          loadVirtualBlock(anchor + VIRTUAL_BLOCK_SIZE);
          loadVirtualBlock(Math.max(1, anchor - VIRTUAL_BLOCK_SIZE));
        }
      }, 300);
    }
  }, 90);
}

async function loadWorkspaceSnapshot() {
  return loadEngineSnapshot();
}

const state = { current: 2, currentLine: 3, statusFilter: "all", hitFilter: "all", selectedHit: 0, contextCollapsed: false, filterText: "", filterConditions: [] };
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* Opt-in performance diagnostics (SERAPI_PERF=1). Aggregates durations only;
   never logs selection text or document content. */
const PERF_ON = !!(window.serapiHost && window.serapiHost.perf);
const perfBuckets = new Map();
const perfLongTasks = [];
const perfLongFrames = [];
function perfAdd(name, ms, extra) {
  if (!PERF_ON) return;
  const value = Number(ms);
  if (!Number.isFinite(value)) return;
  const b = perfBuckets.get(name) || { count: 0, total: 0, max: 0, slow: 0 };
  b.count += 1;
  b.total += value;
  b.max = Math.max(b.max, value);
  if (value >= 50) b.slow += 1;
  if (extra) {
    b.meta = b.meta || {};
    for (const key of Object.keys(extra)) {
      if (typeof extra[key] === "number" || typeof extra[key] === "boolean") b.meta[key] = extra[key];
    }
  }
  perfBuckets.set(name, b);
}
function perfFlush() {
  if (!PERF_ON || !perfBuckets.size || !window.serapiHost.perfLog) return;
  const buckets = {};
  for (const [name, b] of perfBuckets) {
    buckets[name] = {
      count: b.count,
      avg: Number((b.total / Math.max(1, b.count)).toFixed(2)),
      max: Number(b.max.toFixed(2)),
      slow: b.slow,
      meta: b.meta || {},
    };
  }
  perfBuckets.clear();
  window.serapiHost.perfLog({
    at: Date.now(),
    hidden: !!document.hidden,
    focused: document.hasFocus(),
    buckets,
    longTasks: perfLongTasks.splice(0, perfLongTasks.length),
    longFrames: perfLongFrames.splice(0, perfLongFrames.length),
  }).catch(() => {});
}
if (PERF_ON) {
  setInterval(perfFlush, 5000);
  try {
    if (window.PerformanceObserver) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          perfLongTasks.push({ start: Math.round(entry.startTime), ms: Math.round(entry.duration) });
          if (perfLongTasks.length > 40) perfLongTasks.shift();
        }
      }).observe({ entryTypes: ["longtask"] });
    }
  } catch (_) {}
  try {
    if (window.PerformanceObserver
        && PerformanceObserver.supportedEntryTypes
        && PerformanceObserver.supportedEntryTypes.includes("event")) {
      // Input latency as the browser measures it: start of event -> next paint.
      // Only events >=16ms are surfaced; buckets keep numeric fields only.
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry || !entry.name) continue;
          if (entry.name === "input" || entry.name === "compositionupdate") {
            perfAdd("eventInput", entry.duration, {
              delay: Math.round((entry.processingStart || entry.startTime) - entry.startTime),
              handler: Math.round((entry.processingEnd || entry.processingStart) - (entry.processingStart || entry.startTime)),
            });
          } else if (entry.name === "keydown") {
            perfAdd("eventKeydown", entry.duration, {
              delay: Math.round((entry.processingStart || entry.startTime) - entry.startTime),
              handler: Math.round((entry.processingEnd || entry.processingStart) - (entry.processingStart || entry.startTime)),
            });
          }
        }
      }).observe({ type: "event", buffered: true, durationThreshold: 16 });
    }
  } catch (_) {}
  try {
    if (window.PerformanceObserver
        && PerformanceObserver.supportedEntryTypes
        && PerformanceObserver.supportedEntryTypes.includes("long-animation-frame")) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          perfLongFrames.push({
            start: Math.round(entry.startTime),
            ms: Math.round(entry.duration),
            blocking: Math.round(entry.blockingDuration || 0),
            render: Math.round((entry.renderStart || 0)),
            layout: Math.round((entry.styleAndLayoutStart || 0)),
          });
          if (perfLongFrames.length > 40) perfLongFrames.shift();
        }
      }).observe({ type: "long-animation-frame", buffered: true });
    }
  } catch (_) {}
  window.addEventListener("beforeunload", perfFlush);
}

const DRAFT_PREFIX = "serapi:draft:";
const draftTimers = new Map();

function draftKey(seg) {
  return DRAFT_PREFIX + String(seg.key || seg.no) + ":" + String(seg.src || "").length;
}

function draftLinesFromDom() {
  return Array.from(document.querySelectorAll("#codePane .code-row:not(.source-only) .target-text"))
    .map((el) => String(el.textContent || ""));
}

function saveDraft(seg, lines, tokens) {
  if (!seg || !Array.isArray(lines)) return;
  const __perfT0 = PERF_ON ? performance.now() : 0;
  try {
    localStorage.setItem(draftKey(seg), JSON.stringify({
      lines, tokens: Array.isArray(tokens) ? tokens : null,
      baseTgt: seg._serverTgt === undefined ? String(seg.tgt || "") : String(seg._serverTgt || ""),
      srcLen: String(seg.src || "").length, at: Date.now(),
    }));
  } catch (_) {}
  if (PERF_ON) perfAdd("draft", performance.now() - __perfT0, { chars: lines.join(" ").length });
}

function saveDraftSoon(seg) {
  if (!seg) return;
  const note = document.querySelector("#autosaveNote");
  if (note) note.textContent = "草稿保存中…";
  clearTimeout(draftTimers.get(seg.key));
  draftTimers.set(seg.key, setTimeout(() => {
    saveDraft(seg, draftLinesFromDom(), buildTargetTokensFromDom());
    draftTimers.delete(seg.key);
    if (note) note.textContent = "草稿已保存";
  }, 280));
}

function restoreDraft(seg) {
  if (!seg) return false;
  try {
    const raw = localStorage.getItem(draftKey(seg));
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.lines)) return false;
    if (String(data.srcLen) !== String(String(seg.src || "").length)) return false;
    const joined = data.lines.join(" ");
    if (joined === String(seg.tgt || "")) return false;
    if (data.baseTgt !== undefined && String(seg.tgt || "") !== String(data.baseTgt || "")) {
      // The server row changed since this draft was captured. Do not silently
      // overwrite the newer server version; keep the local draft for recovery.
      seg._draftConflict = true;
      return false;
    }
    seg.tgtLines = data.lines.slice();
    seg.tgt = joined;
    if (Array.isArray(data.tokens)) seg.tgtRuns = tokensToRuns(data.tokens);
    seg._draftRestored = true;
    return true;
  } catch (_) { return false; }
}

function clearDraft(seg) {
  if (!seg) return;
  clearTimeout(draftTimers.get(seg.key));
  draftTimers.delete(seg.key);
  try { localStorage.removeItem(draftKey(seg)); } catch (_) {}
}

function autosaveNote() {
  return document.querySelector("#autosaveNote");
}


function segmentSearchText(seg) {
  const parts = [
    String(seg.src || ""),
    String(seg.tgt || ""),
    String(seg.speaker || ""),
    ...(Array.isArray(seg.srcTags) ? seg.srcTags.map((tag) => String((tag && (tag.label || tag.name)) || "")) : []),
    ...(Array.isArray(seg.tgtTags) ? seg.tgtTags.map((tag) => String((tag && (tag.label || tag.name)) || "")) : []),
    ...(Array.isArray(seg.srcLines) ? seg.srcLines.map(String) : []),
    ...(Array.isArray(seg.tgtLines) ? seg.tgtLines.map(String) : []),
  ];
  return parts.join("\n");
}

function visibleSegments() {
  // 全文过滤结果（filterHits）是整份文档的真实段号；列表只渲染命中段，
  // 段号/rowId 仍是文档里的原始值。没有过滤时完整骨架照常渲染。
  if (filterIsActive) {
    const rows = [];
    for (let i = 0; i < filterHits.length; i += 1) {
      const seg = segments[filterHits[i] - 1];
      if (seg) rows.push(seg);
    }
    return rows;
  }
  return segments;
}

function segTagsHtml(seg) {
  const tags = Array.isArray(seg.srcTags) ? seg.srcTags : [];
  return tags.slice(0, 8).map((tag) => {
    const label = String(tag.label || tag.name || "tag");
    return `<span class="seg-tag" title="${esc(label)}">${esc(label)}</span>`;
  }).join("");
}

function inlineRunHtml(seg, runs, fallbackText, tags, tagClass) {
  const cls = tagClass || "seg-tag";
  const tagList = Array.isArray(tags) ? tags : [];
  if (Array.isArray(runs) && runs.length) {
    const lines = Array.isArray(runs[0]) ? runs : [runs];
    let tagIndex = 0;
    return lines.map((lineRuns) => lineRuns.map((run) => {
      if (run && run.t === "tag") {
        const known = tagList[tagIndex++] || {};
        const label = String(run.label || run.display || known.label || known.name || run.name || "tag");
        return `<span class="${cls}" title="${esc(label)}">${esc(label)}</span>`;
      }
      return esc(String(run && (run.v != null ? run.v : run.text) || ""))
        .replace(/\n/g, "<br>");
    }).join("")).join("<br>");
  }
  let text = String(fallbackText || "");
  let tagIndex = 0;
  return esc(text).replace(/\[(\/?)(?:mq:)?([^\[\]\s]+)\]/g, (whole) => {
    if (!tagList.length || tagIndex >= tagList.length) return whole;
    const tag = tagList[tagIndex++];
    const label = String(tag.label || tag.name || "tag");
    return `<span class="${cls}" title="${esc(label)}">${esc(label)}</span>`;
  });
}

function sourceInlineHtml(seg, tagClass) {
  return inlineRunHtml(seg, seg && seg.srcRuns, seg && seg.src, seg && seg.srcTags, tagClass);
}

function targetInlineHtml(seg, tagClass) {
  return inlineRunHtml(seg, seg && seg.tgtRuns, seg && seg.tgt, seg && seg.tgtTags, tagClass || "seg-tag");
}

let segListDelegationBound = false;
let segLoadMoreInFlight = false;
let segLoadMoreCooldownUntil = 0;
const SEGMENT_PAGE_SIZE = 200;
const SEGMENT_WINDOW_SIZE = 300;
const SEGMENT_WINDOW_OVERLAP = 100;

async function applySegmentWindow(startNo, motionAnchorNo) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return false;
  const reply = await host.invokeEngineApi("windowRows", [Math.max(0, Number(startNo) || 0), SEGMENT_WINDOW_SIZE]);
  if (!reply || !reply.ok || !reply.value || !reply.value.ok || !Array.isArray(reply.value.rows)
      || !reply.value.rows.length) return false;
  const normalized = await host.sidecar.call("workspace.normalize", {
    rows: reply.value.rows,
    project: { name: "memoQ", file: "", languages: "", progress: null },
  });
  if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) return false;
  const anchorNo = Number(motionAnchorNo) || Number(reply.value.rows[0].rowNo) || 1;
  documentRowTotal = Math.max(Number(documentRowTotal) || 0, Number(reply.value.total) || 0);
  applySnapshot(normalized.result);
  const anchorIndex = segments.findIndex((seg) => Number(seg.no) === Number(anchorNo));
  state.current = anchorIndex >= 0 ? anchorIndex : 0;
  renderSegmentList();
  renderContext();
  renderEditor(segments[state.current]);
  loadSegmentDetail(state.current);
  return true;
}

async function loadMoreSegments(direction = "down") {
  if (virtualRowsEnabled) return false;
  if (segLoadMoreInFlight || workspaceSource !== "engine-listRows") return false;
  if (Date.now() < segLoadMoreCooldownUntil) return false;
  const list = document.querySelector("#segList");
  const host = window.serapiHost;
  if (!list || !host || !host.invokeEngineApi) return false;
  // 全文过滤使用显式的整份文档命中段号；过滤期间不滑动可见窗口。
  if (filterIsActive) return false;
  if (!segments.length) return false;
  const active = segments[state.current];
  // Never slide the data window while the current editor has unsaved edits.
  if (active && (active._userEdited || active._dirty)) return false;
  const firstNo = Number(segments[0].no);
  const lastNo = Number(segments[segments.length - 1].no);
  if (direction === "down" && documentRowTotal && lastNo >= documentRowTotal) return false;
  if (direction === "up" && firstNo <= 1) return false;
  const startNo = direction === "down"
    ? Math.max(0, lastNo - 1 - SEGMENT_WINDOW_OVERLAP)
    : Math.max(0, firstNo - 1 - (SEGMENT_WINDOW_SIZE - SEGMENT_WINDOW_OVERLAP));
  if (segments.length >= SEGMENT_WINDOW_SIZE && Number(segments[0].no) === startNo + 1) return false;
  segLoadMoreInFlight = true;
  try {
    const motionAnchorNo = direction === "up" ? firstNo : lastNo;
    const reply = await host.invokeEngineApi("windowRows", [startNo, SEGMENT_WINDOW_SIZE]);
    if (!reply || !reply.ok || !reply.value || !reply.value.ok
        || !Array.isArray(reply.value.rows) || !reply.value.rows.length) return false;
    const normalized = await host.sidecar.call("workspace.normalize", {
      rows: reply.value.rows,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    });
    if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) return false;
    documentRowTotal = Math.max(Number(documentRowTotal) || 0, Number(reply.value.total) || 0);
    applySnapshot(normalized.result);
    const anchorIndex = segments.findIndex((seg) => Number(seg.no) === Number(motionAnchorNo));
    state.current = anchorIndex >= 0 ? anchorIndex : 0;
    renderSegmentList();
    renderContext();
    renderEditor(segments[state.current]);
    loadSegmentDetail(state.current);
    requestAnimationFrame(() => {
      const row = document.querySelector(`#segList .seg[data-no="${motionAnchorNo}"]`);
      if (row) row.scrollIntoView({ block: direction === "up" ? "end" : "start", behavior: "auto" });
    });
    return true;
  } catch (_) {
    return false;
  } finally {
    segLoadMoreInFlight = false;
    segLoadMoreCooldownUntil = Date.now() + 420;
  }
}

function initSegmentScrollLoader() {
  const list = document.querySelector("#segList");
  if (!list || list.dataset.loadMoreBound) return;
  list.dataset.loadMoreBound = "1";
  list.addEventListener("pointerdown", (event) => {
    if (!virtualRowsEnabled) return;
    const row = event.target && event.target.closest ? event.target.closest(".seg") : null;
    const no = row ? Number(row.dataset.no) : 0;
    if (no) {
      virtualPriorityUntil = Date.now() + 1200;
      loadVirtualBlock(no);
    }
  }, { passive: true });
  list.addEventListener("pointerover", (event) => {
    if (!virtualRowsEnabled) return;
    const row = event.target && event.target.closest ? event.target.closest(".seg") : null;
    const no = row ? Number(row.dataset.no) : 0;
    if (!no || Date.now() < virtualPriorityUntil) return;
    clearTimeout(virtualHoverTimer);
    virtualHoverTimer = setTimeout(() => loadVirtualBlock(no), 70);
  }, { passive: true });
  list.addEventListener("scroll", () => {
    if (virtualRowsEnabled) { scheduleVirtualScroll(); return; }
    if (segLoadMoreInFlight) return;
    if (list.scrollTop <= 70) loadMoreSegments("up");
    else if (list.scrollTop + list.clientHeight >= list.scrollHeight - 90) loadMoreSegments("down");
  }, { passive: true });
}

function renderSegmentList() {
  const __perfT0 = PERF_ON ? performance.now() : 0;
  const rows = visibleSegments();
  $("#segList").innerHTML = rows.map((s) => {
    const active = segments[state.current] && Number(segments[state.current].no) === Number(s.no);
    if (s._virtual || s._loading) {
      // 状态过滤命中但正文还没加载的行：状态来自全文状态索引，先显示真实
      // 状态徽标，正文仍显示 skeleton，不拿占位状态冒充。
      const known = filterIsActive && s._filterStatusKnown && statusLabels[s.status];
      const badge = known
        ? `<span class="badge ${statusClass[s.status] || ""}">${esc(statusLabels[s.status])}</span>`
        : "加载中";
      return `<div class="seg ${active ? "active" : ""} loading" data-no="${s.no}">
        <div class="seg-no">${s.no}</div><div class="seg-indicator"></div>
        <div class="seg-txt"><div class="seg-src seg-skeleton"></div><div class="seg-tgt seg-skeleton short"></div>
          <div class="seg-meta"><span class="badge">${badge}</span></div>
        </div></div>`;
    }
    const rate = s.rate === null ? "—" : s.rate + "%";
    const qa = s.qa ? `<span class="seg-qas">● ${s.qa}</span>` : "";
    return `<div class="seg ${active ? "active" : ""}" data-no="${s.no}" data-status="${s.status}">
      <div class="seg-no">${s.no}</div><div class="seg-indicator"></div>
      <div class="seg-txt"><div class="seg-src">${sourceInlineHtml(s)}</div><div class="seg-tgt">${targetInlineHtml(s)}</div>
        <div class="seg-meta"><span class="badge ${statusClassOf(s.status)}">${statusLabel(s.status)}</span>${qa}<span class="seg-rate">${rate}</span></div>
      </div></div>`;
  }).join("");
  if (!rows.length && filterIsActive && !filterBusy) {
    $("#segList").innerHTML = '<div class="seg-empty" role="status">没有符合条件的段</div>';
  }
  $("#segCount").textContent = filterIsActive
    ? `${rows.length} / ${Number(filterMeta && filterMeta.total) || Number(documentRowTotal) || rows.length}`
    : virtualRowsEnabled ? virtualTotal : rows.length;
  if (PERF_ON) perfAdd("renderSegmentList", performance.now() - __perfT0, { rows: rows.length });
  if (!segListDelegationBound) {
    segListDelegationBound = true;
    $("#segList").addEventListener("click", (event) => {
      const row = event.target && event.target.closest ? event.target.closest(".seg") : null;
      if (row && row.dataset.no) selectSegment(Number(row.dataset.no));
    });
  }
}

function formatContextText(text) {
  const escaped = esc(text);
  return escaped.replace(/\[(\/?)([^\[\]\s]+)\]/g, (whole, slash, rawName) => {
    const name = String(rawName || "");
    if (!/^mq:|^[A-Za-z][A-Za-z0-9:_-]*$/.test(name)) return whole;
    let label = "◆";
    if (/^mq:ch$/i.test(name) || /^br$/i.test(name)) label = "↵";
    else if (/rxt|rtx|color|style/i.test(name)) label = "◆";
    return `<span class="ctx-tag" title="${esc(label)}">${slash ? "/" : ""}${label}</span>`;
  });
}

function contextSpeaker(seg) {
  const preview = previewFor(seg);
  return String(preview.speaker || seg.speaker || "").trim();
}

function speakerTranslations(seg) {
  const speaker = contextSpeaker(seg);
  if (!speaker) return [];
  const seen = new Set();
  const out = [];
  for (const item of segments) {
    if (Number(item.no) === Number(seg.no)) continue;
    if (contextSpeaker(item) !== speaker) continue;
    const target = String(item.tgt || "").trim();
    if (!target || seen.has(target)) continue;
    seen.add(target);
    out.push({ no: item.no, target, source: String(item.src || "") });
    if (out.length >= 8) break;
  }
  return out;
}

function renderSpeakerTranslations(seg) {
  const box = document.querySelector("#ctxSpeakerTm");
  const list = document.querySelector("#ctxTmList");
  const count = document.querySelector("#ctxTmCount");
  if (!box || !list || !count) return;
  const entries = speakerTranslations(seg);
  if (!entries.length) { box.hidden = true; return; }
  box.hidden = false;
  count.textContent = entries.length + " 条";
  list.innerHTML = entries.map((entry) => `<button class="ctx-tm" data-no="${entry.no}" title="${esc(entry.source)}">${esc(entry.target)}<small>行 ${entry.no}</small></button>`).join("");
}

function renderContext() {
  const seg = segments[state.current];
  if (!seg) return;
  const speaker = contextSpeaker(seg);
  const currentIndex = segments.findIndex((item) => Number(item.no) === Number(seg.no));
  const sameSpeaker = (item) => speaker && contextSpeaker(item) === speaker;
  const before = [];
  const after = [];
  for (let i = currentIndex - 1; i >= 0 && before.length < 2; i -= 1) {
    if (sameSpeaker(segments[i])) before.unshift(segments[i]);
  }
  for (let i = currentIndex + 1; i < segments.length && after.length < 2; i += 1) {
    if (sameSpeaker(segments[i])) after.push(segments[i]);
  }
  // Fill with adjacent dialogue when the current speaker has fewer context
  // lines; the speaker chip still tells the user which lines belong to whom.
  for (let i = currentIndex - 1; i >= 0 && before.length < 2; i -= 1) {
    if (!before.includes(segments[i])) before.unshift(segments[i]);
  }
  for (let i = currentIndex + 1; i < segments.length && after.length < 2; i += 1) {
    if (!after.includes(segments[i])) after.push(segments[i]);
  }
  const cards = [];
  const seen = new Set();
  const add = (item, label, rel) => {
    if (!item || seen.has(item.no)) return;
    seen.add(item.no);
    const preview = previewFor(item);
    cards.push({ seg: item, label, rel, speaker: String(preview.speaker || item.speaker || "").trim() });
  };
  before.forEach((item, i) => add(item, "前 " + (before.length - i), "before"));
  add(seg, "当前", "current");
  after.forEach((item, i) => add(item, "后 " + (i + 1), "after"));
  const preview = previewFor(seg);
  const inherited = !!(preview.speakerInherited && speaker);
  const speakerLabel = (speaker || "—") + (inherited ? " ↳" : "");
  const chip = $("#ctxSpeaker");
  chip.textContent = speakerLabel;
  if (speaker && inherited) {
    const from = Number(preview.speakerFrom) || 0;
    chip.title = `角色：${speaker}（继承自${from ? `第 ${from} 段` : "上一条"}；客户文件此处未填写）`;
    chip.setAttribute("aria-label", `${speaker}，继承角色`);
  } else {
    chip.title = speaker ? "同角色语境" : "memoQ 没有返回该段角色";
    chip.removeAttribute("aria-label");
  }
  chip.classList.toggle("inherited", inherited);
  $("#contextTrack").innerHTML = cards.map((card) => {
    const item = card.seg;
    const src = String(item.src || "");
    const tgt = String(item.tgt || "");
    const speakerName = card.speaker ? `<span class="ctx-speaker">${esc(card.speaker)}</span>` : "";
    return `<div class="ctx-item ${card.rel === "current" ? "current" : ""}" data-no="${item.no}">
      <div class="ctx-no">${card.rel === "current" ? '<span class="ctx-current-mark"></span>' : ""}${esc(card.label)}${speakerName}</div>
      <div class="ctx-src">${sourceInlineHtml(item, "ctx-tag")}</div>
      ${tgt ? `<div class="ctx-tgt">${esc(tgt)}</div>` : ""}
    </div>`;
  }).join("");
  $("#contextPanel").hidden = cards.length === 0;
  renderSpeakerTranslations(seg);
}

function tokensToRuns(tokens) {
  const lines = [[]];
  for (const token of tokens || []) {
    if (!token || typeof token !== "object") continue;
    if (token.t === "newline") { lines.push([]); continue; }
    if (token.t === "text") {
      const v = String(token.v || "");
      if (!v) continue;
      const last = lines[lines.length - 1][lines[lines.length - 1].length - 1];
      if (last && last.t === "text") last.v += v;
      else lines[lines.length - 1].push({ t: "text", v });
    } else if (token.t === "tag") {
      const display = token.display;
      const label = String((display && display.text) || (typeof display === "string" ? display : "") || token.label || token.name || "tag");
      const name = String(token.name || (token.attrs && token.attrs.name) || "");
      if (isNewlineTag(name, label)) { lines.push([]); continue; }
      lines[lines.length - 1].push({ t: "tag", label, name, token });
    }
  }
  return lines.length ? lines : [[]];
}

function runsFor(seg, side) {
  const runs = side === "src" ? seg.srcRuns : seg.tgtRuns;
  if (Array.isArray(runs)) {
    if (window.SerapiRuns) return window.SerapiRuns.toLines(runs);
    return [runs];
  }
  const lines = side === "src" ? (seg.srcLines || []) : (seg.tgtLines || []);
  return lines.map((line) => (line ? [{ t: "text", v: String(line) }] : []));
}

// One read-only projection for every consumer that needs visual lines:
// renderer, line limits, QA line indexes and row badges. The token/run stream
// is authoritative; tgtLines must never be a second, independently updated copy.
function projectLines(seg, side) {
  const lines = runsFor(seg, side);
  return lines.map((runs, index) => {
    const text = runs
      .filter((run) => run && run.t === "text")
      .map((run) => String(run.v || ""))
      .join("");
    return { index, runs, text, length: weightedLength(text) };
  });
}

function tagPillClass(run, rule) {
  const r = rule || tagRuleFor(run.token || {});
  if (r.kind === "placeholder") return "tag-placeholder";
  if (r.kind === "hidden") return "tag-hidden";
  if (r.kind === "color") return "tag-color";
  if (r.kind === "sprite") return "tag-sprite";
  if (r.kind === "item") return "tag-item";
  if (r.kind === "bold") return "tag-bold";
  if (r.kind === "italic") return "tag-italic";
  if (r.kind === "underline") return "tag-underline";
  return "tag-default";
}

function tagOutputOf(token) {
  if (!token || typeof token !== "object") return "";
  for (const box of [token.attrs, token]) {
    if (!box || typeof box !== "object") continue;
    for (const key of ["output", "id"]) {
      const value = box[key];
      if (value !== undefined && value !== null && String(value).trim() !== "") return String(value).trim();
    }
  }
  return "";
}

function tagValueOf(token) {
  const attrs = token && token.attrs;
  if (!attrs || typeof attrs !== "object") return "";
  const raw = attrs.attributes;
  const items = Array.isArray(raw) ? raw : (raw && typeof raw === "object" ? Object.values(raw) : []);
  let val = "";
  let display = "";
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const key = String(item.name || "").toLowerCase();
    let value = item.value;
    if (value && typeof value === "object") value = value.value;
    const text = value === undefined || value === null ? "" : String(value);
    if (!text) continue;
    if (key === "val" && !val) val = text;
    else if (key === "displaytext" && !display) display = text;
  }
  return (val || display || "").replace(/\r?\n/g, "↵").slice(0, 48);
}

function tagDisplayLabel(run, rule) {
  const r = rule || tagRuleFor(run.token || {});
  const token = run.token || {};
  const output = tagOutputOf(token);
  const prefix = output ? "#" + output : "";
  const fallback = String(run.label || run.name || "tag").replace(/^mq:/, "");
  const value = tagValueOf(token);
  // No matching rule must never hide the tag: the translator has to confirm
  // the value. Matched rules may style it, but keep the value visible too.
  if (r.kind === "color") return [prefix, value || fallback || "C"].filter(Boolean).join(" ");
  if (r.kind === "placeholder" || r.kind === "variable") return [prefix, value || fallback || "占位"].filter(Boolean).join(" ");
  if (r.kind === "sprite" || r.kind === "item") return [prefix, value || r.label || fallback].filter(Boolean).join(" ");
  if (r.kind === "bold") return [prefix, value || fallback || "B"].filter(Boolean).join(" ");
  if (r.kind === "italic") return [prefix, value || fallback || "I"].filter(Boolean).join(" ");
  if (r.kind === "underline") return [prefix, value || fallback || "U"].filter(Boolean).join(" ");
  if (r.kind === "hidden") return prefix || fallback.slice(0, 8);
  if (uiConfig.tag_display === "short") return [prefix, value].filter(Boolean).join(" ") || fallback.slice(0, 8);
  return [prefix, value || fallback].filter(Boolean).join(" ") || "tag";
}

function tagIconSrc(rule) {
  const r = rule || {};
  if (r.kind !== "sprite" && r.kind !== "item") return "";
  const custom = String(r.icon || "").trim();
  if (custom) return custom;
  return r.kind === "item" ? "icons/item.svg" : "icons/sprite.svg";
}

function renderTagPill(run, rule) {
  const r = rule || tagRuleFor(run.token || {});
  const token = JSON.stringify(run.token || { t: "tag", name: run.name || "", display: { text: run.label || "" } });
  const style = r.kind === "color" && r.color ? ` style="--tag-accent:${esc(r.color)}"` : "";
  const icon = tagIconSrc(r);
  const label = esc(tagDisplayLabel(run, r));
  const content = icon
    ? `<img class="tag-icon" src="${esc(icon)}" alt="" draggable="false"><span>${label}</span>`
    : label;
  return `<span class="tag-pill ${tagPillClass(run, r)}"${style} contenteditable="false" title="${esc(tagDisplayLabel(run, r))}" data-token="${esc(token)}">${content}</span>`;
}

function tagCloseMatches(rule, token) {
  if (!rule || !rule.close) return false;
  const name = String(token && token.name || "");
  const display = String(token && (token.display && token.display.text || token.display) || "");
  return rulePatternMatches(rule.close, name, display);
}

function textStyleSpan(text, state) {
  const styles = [];
  if (state.bold) styles.push("font-weight:700");
  if (state.italic) styles.push("font-style:italic");
  if (state.underline) styles.push("text-decoration:underline");
  if (state.color) styles.push("color:" + state.color);
  return styles.length ? `<span style="${styles.join(";")}">${text}</span>` : text;
}

function renderRuns(lineRuns) {
  if (!Array.isArray(lineRuns)) return "";
  let out = "";
  const state = { bold: false, italic: false, underline: false, color: null };
  for (const run of lineRuns) {
    if (run.t === "text") { out += textStyleSpan(esc(run.v || ""), state); continue; }
    if (run.t !== "tag") continue;
    const rule = tagRuleFor(run.token || {});
    if (rule.kind === "newline") continue;
    const name = String(run.name || (run.token && run.token.name) || "");
    const isClose = /^\$?\/|close/i.test(String((run.token && (run.token.tagKind || run.token.kind)) || "")) || tagCloseMatches(rule, run.token);
    if (rule.kind === "bold") state.bold = !isClose;
    else if (rule.kind === "italic") state.italic = !isClose;
    else if (rule.kind === "underline") state.underline = !isClose;
    else if (rule.kind === "color") state.color = isClose ? null : rule.color;
    out += renderTagPill(run, rule);
  }
  return out;
}
function focusTargetLine(lineIndex, atStart = true) {
  const target = document.querySelector(`#codePane .code-row[data-line="${lineIndex}"] .target-text`);
  if (!target) return;
  target.focus();
  const range = document.createRange();
  if (atStart) {
    range.setStart(target, 0);
  } else {
    range.selectNodeContents(target);
    range.collapse(false);
  }
  range.collapse(true);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

function insertTargetLineBreak(target) {
  if (!target) return;
  target.focus();
  const seg = segments[state.current];
  const row = target.closest("#codePane .code-row");
  if (!seg || !row) return;
  const lineIndex = Math.max(0, Number(row.dataset.line) || 0);
  const sel = window.getSelection();
  let range = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
  if (!range || !target.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(false);
  }
  try {
    if (!range.collapsed) range.deleteContents();
    // Remove the old caret-helper BR; the split below creates a real new row.
    while (target.lastChild && target.lastChild.tagName === "BR") target.removeChild(target.lastChild);
    const after = document.createRange();
    after.setStart(range.startContainer, range.startOffset);
    after.setEnd(target, target.childNodes.length);
    const fragment = after.extractContents();
    const holder = document.createElement("div");
    holder.appendChild(fragment);
    const beforeText = String(target.textContent || "").replace(/\u200b/g, "");
    const afterText = String(holder.textContent || "").replace(/\u200b/g, "");
    const beforeTokens = targetLineTokens(target);
    const afterTokens = targetLineTokens(holder);
    let lineRuns = runsFor(seg, "tgt");
    if (!Array.isArray(lineRuns) || !lineRuns.length) lineRuns = [[]];
    lineRuns = lineRuns.slice();
    while (lineRuns.length <= lineIndex) lineRuns.push([]);
    lineRuns.splice(lineIndex, 1, beforeTokens, afterTokens);
    let textLines = projectLines(seg, "tgt").map((line) => line.text);
    while (textLines.length <= lineIndex) textLines.push("");
    textLines.splice(lineIndex, 1, beforeText, afterText);
    seg.tgtRuns = lineRuns;
    seg.tgtLines = textLines;
    seg.tgt = textLines.join(" ");
    seg._dirty = true;
    seg._userEdited = true;
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    state.currentLine = lineIndex + 1;
    renderEditor(seg);
    renderSegmentList();
    saveDraftSoon(seg);
    $("#statusNote").textContent = `第 ${seg.no} 段 · 已插入第 ${lineIndex + 2} 行`;
    requestAnimationFrame(() => focusTargetLine(lineIndex + 1, true));
  } catch (_) {
    // Last-resort fallback: keep the caret in the same line instead of losing it.
    try { document.execCommand("insertLineBreak"); } catch (_) {}
  }
}
function targetLineTokens(lineEl) {
  const tokens = [];
  const pushText = (value) => {
    if (!value) return;
    const last = tokens[tokens.length - 1];
    if (last && last.t === "text") last.v += value;
    else tokens.push({ t: "text", v: value });
  };
  const walk = (node) => {
    if (node.nodeType === 3) {
      const value = String(node.nodeValue || "").replace(/\u200b/g, "");
      pushText(value);
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.tagName === "BR") { tokens.push({ t: "newline" }); return; }
    if (node.classList && node.classList.contains("tag-pill")) {
      try {
        const token = JSON.parse(node.getAttribute("data-token") || "{}");
        if (token && token.t === "tag") tokens.push(token);
      } catch (_) {}
      return;
    }
    for (const child of node.childNodes) walk(child);
  };
  if (lineEl) {
    for (const child of lineEl.childNodes) walk(child);
    // Browsers may append a trailing <br>; it is only a caret helper.
  }
  return tokens;
}

function buildTargetTokensFromDom() {
  const lines = Array.from(document.querySelectorAll("#codePane .code-row:not(.source-only) .target-text"));
  const tokens = [];
  lines.forEach((line, i) => {
    if (i) tokens.push({ t: "newline" });
    tokens.push(...targetLineTokens(line));
  });
  return tokens;
}

function tagSignature(token) {
  if (!token) return "";
  if (token.t === "newline" || token.name === "mq:ch") return "newline:mq:ch";
  const attrs = token.attrs && typeof token.attrs === "object" ? token.attrs : {};
  const attrValues = {};
  const rawAttrs = attrs.attributes;
  if (Array.isArray(rawAttrs)) {
    for (const item of rawAttrs) if (item && typeof item === "object") attrValues[String(item.name || "")] = String(item.value || "");
  } else if (rawAttrs && typeof rawAttrs === "object") {
    for (const key of Object.keys(rawAttrs)) {
      const item = rawAttrs[key];
      attrValues[key] = String(item && typeof item === "object" ? (item.value || "") : item);
    }
  }
  return "sig:" + JSON.stringify({
    name: String(attrs.name || token.name || ""),
    type: String(attrs.type || token.tagType || ""),
    display: String(attrs.displayText || token.display || ""),
    attributes: attrValues,
    kind: String(token.kind || token.tagKind || ""),
  });
}

async function insertNextTag() {
  const host = window.serapiHost;
  const seg = segments[state.current];
  if (!host || !seg) return;
  if (workspaceSource !== "engine-listRows") { toast("当前是演示数据"); return; }
  const sourceTags = [];
  for (const line of runsFor(seg, "src")) for (const run of line) if (run.t === "tag" && run.token) sourceTags.push(run.token);
  const targetTags = [];
  for (const line of runsFor(seg, "tgt")) for (const run of line) if (run.t === "tag" && run.token) targetTags.push(run.token);
  const have = {};
  for (const token of targetTags) {
    const sig = tagSignature(token);
    have[sig] = (have[sig] || 0) + 1;
  }
  let missing = null;
  let remaining = 0;
  for (const token of sourceTags) {
    const sig = tagSignature(token);
    if (sig === "newline:mq:ch") continue;
    if (have[sig] > 0) { have[sig] -= 1; continue; }
    if (!missing) missing = token;
    remaining += 1;
  }
  if (!missing) { toast("没有缺少的 Tag"); return; }
  const converted = { ...missing, t: "tag", tagKind: missing.kind || missing.tagKind || "empty" };
  const rawDisplay = missing.display || (missing.attrs && missing.attrs.displayText) || missing.name || "tag";
  const display = String(typeof rawDisplay === "object" ? (rawDisplay.text || "") : rawDisplay);
  const run = { t: "tag", label: display, name: String(missing.name || ""), token: converted };
  const html = renderTagPill(run);
  const target = activeTargetText();
  if (!target) { toast("请先点进译文行"); return; }
  target.focus();
  const sel = window.getSelection();
  if (sel && sel.rangeCount && target.contains(sel.anchorNode)) {
    document.execCommand("insertHTML", false, html);
  } else {
    target.insertAdjacentHTML("beforeend", html);
  }
  seg.tgtLines = draftLinesFromDom();
  seg.tgt = seg.tgtLines.join(" ");
  seg.tgtRuns = tokensToRuns(buildTargetTokensFromDom());
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  saveDraftSoon(seg);
  $("#statusNote").textContent = `已插入 Tag · 还剩 ${Math.max(0, remaining - 1)} 个`;
  if (autosaveNote()) autosaveNote().textContent = "草稿保存中…";
}
function codeRows(seg, qaLine = -1) {
  const tgtLineCount = Math.max(1, (seg.tgtLines || []).length, runsFor(seg, "tgt").length);
  const count = Math.max(seg.srcLines.length, tgtLineCount, runsFor(seg, "src").length);
  const rows = [];
  for (let i = 0; i < count; i++) {
    const classes = ["code-row"];
    if (i === state.currentLine) classes.push("current");
    if (i === qaLine) classes.push("qa-row");
    if (i >= tgtLineCount) classes.push("source-only");
    const srcRuns = runsFor(seg, "src")[i] || [];
    const tgtRuns = i < tgtLineCount ? (runsFor(seg, "tgt")[i] || []) : [];
    rows.push(`<div class="${classes.join(" ")}" data-line="${i}">
      <div class="line-no">${String(i + 1).padStart(2, "0")}</div>
      <div class="line-text source-text">${renderRuns(srcRuns)}</div>
      <div class="row-divider"></div>
      <div class="line-no">${String(i + 1).padStart(2, "0")}</div>
      <div class="line-text target-text" contenteditable="true" spellcheck="false">${renderRuns(tgtRuns)}</div>
      <span class="line-limit" data-line="${i}" aria-hidden="true"></span>
    </div>`);
  }
  return rows.join("");
}

document.addEventListener("click", (event) => {
  const chip = event.target && event.target.closest ? event.target.closest("#ctxTmList .ctx-tm") : null;
  if (!chip) return;
  selectSegment(Number(chip.dataset.no));
});

function openTagProfileFromPill(pill) {
  if (!pill || !window.SerapiTagProfile) return;
  let token = null;
  try { token = JSON.parse(pill.dataset.token || "null"); } catch (_) { return; }
  if (!token) return;
  const name = String(token.name || (token.attrs && token.attrs.name) || "");
  const display = String(token.display && (token.display.text || token.display) || "");
  if (!name && !display) return;
  const hit = tagProfileResolved
    ? window.SerapiTagProfile.classifyToken(token, tagProfileResolved)
    : null;
  let rule = hit && hit.rule ? { ...hit.rule } : null;
  if (!rule) {
    rule = {
      id: "",
      category: "variable",
      pattern: name || display,
      label: tagValueOf(token) || display,
      icon: "",
      color: "",
      close: "",
      qaExempt: true,
      countForLimit: false,
      limits: { maxChars: null, maxLines: null },
    };
  }
  openTagProfile();
  openTagProfileEditor(rule);
  setTagProfileStatus(rule.id ? "从原文 Tag 编辑对应规则" : "新的项目 Tag 规则：选择分类后保存");
}

document.addEventListener("click", (event) => {
  const pill = event.target && event.target.closest
    ? event.target.closest("#codePane .source-text .tag-pill") : null;
  if (!pill) return;
  event.preventDefault();
  event.stopPropagation();
  openTagProfileFromPill(pill);
});

// 全角 1 / 半角 0.5，Tag 不计；和 bridge/lint.js、PyQt6 的计数一致。
function weightedLength(text) {
  const value = String(text == null ? "" : text);
  let total = 0;
  for (let i = 0; i < value.length; i++) {
    total += value.charCodeAt(i) < 128 ? 0.5 : 1;
  }
  return total;
}

function limitNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function formatLimit(value) {
  const n = Number(value) || 0;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function limitSettings() {
  return (typeof tagProfileSettings !== "undefined" && tagProfileSettings) ? tagProfileSettings : {};
}

// 轻量实时限制：只算行数/逐行加权长度/整段长度，不跑全量 QA。
function computeLimitSnapshot(seg) {
  const limits = limitSettings();
  const projectedTarget = seg ? projectLines(seg, "tgt") : [];
  const projectedSource = seg ? projectLines(seg, "src") : [];
  const lengths = projectedTarget.map((line) => line.length);
  const sourceLengths = projectedSource.map((line) => line.length);
  const rowLength = lengths.reduce((sum, n) => sum + n, 0);
  const lineLimit = limitNumber(limits.lineLimit);
  const rowLimit = limitNumber(limits.rowLimit);
  const maxLines = limitNumber(limits.maxLines);
  const overLines = new Set();
  if (lineLimit) lengths.forEach((len, i) => { if (len > lineLimit) overLines.add(i); });
  if (limits.compareSourceLines) {
    lengths.forEach((len, i) => {
      if (sourceLengths[i] !== undefined && len > sourceLengths[i]) overLines.add(i);
    });
  }
  if (limits.compareSourceMaxLine && sourceLengths.length) {
    const sourceMax = Math.max(...sourceLengths);
    lengths.forEach((len, i) => { if (len > sourceMax) overLines.add(i); });
  }
  if (maxLines && lengths.length > maxLines) {
    for (let i = maxLines; i < lengths.length; i++) overLines.add(i);
  }
  const rowOver = !!(rowLimit && rowLength > rowLimit);
  const maxOver = !!(maxLines && lengths.length > maxLines);
  return {
    lineCount: lengths.length,
    lengths,
    sourceLengths,
    rowLength,
    maxLine: lengths.length ? Math.max(...lengths) : 0,
    sourceMaxLine: sourceLengths.length ? Math.max(...sourceLengths) : 0,
    overLines,
    rowOver,
    maxOver,
    lineLimit,
    rowLimit,
    maxLines,
    compareSourceLines: !!limits.compareSourceLines,
    compareSourceMaxLine: !!limits.compareSourceMaxLine,
  };
}

function limitChipText(snapshot) {
  if (!snapshot) return "限制 —";
  const bits = [];
  if (snapshot.lineLimit) bits.push(String(snapshot.lineLimit));
  if (snapshot.rowLimit) bits.push(String(snapshot.rowLimit));
  if (snapshot.maxLines) bits.push(`${snapshot.maxLines} 行`);
  return bits.length ? `限制 ${bits.join(" / ")}` : "限制 —";
}

function applyLimitSnapshot(seg, snapshot) {
  if (!seg || !snapshot) return;
  const pane = document.querySelector("#codePane");
  if (!pane) return;
  const rows = Array.from(pane.querySelectorAll(".code-row"));
  rows.forEach((row, i) => {
    const len = snapshot.lengths[i];
    const over = snapshot.overLines.has(i);
    const sourceOnly = row.classList.contains("source-only");
    const rowOver = snapshot.rowOver && i === rows.length - 1 && !over;
    row.classList.toggle("over-limit", !sourceOnly && (over || rowOver));
    const badge = row.querySelector(".line-limit");
    if (badge) {
      if (sourceOnly) {
        badge.textContent = "";
        badge.classList.remove("over");
      } else if (snapshot.lineLimit || over) {
        const extra = snapshot.lineLimit && len > snapshot.lineLimit
          ? ` +${formatLimit(len - snapshot.lineLimit)}` : "";
        badge.textContent = snapshot.lineLimit
          ? `${formatLimit(len)}/${snapshot.lineLimit}${extra}` : formatLimit(len);
        badge.classList.toggle("over", !!over);
      } else {
        badge.textContent = "";
        badge.classList.remove("over");
      }
    }
  });
  const overCount = snapshot.overLines.size + (snapshot.rowOver ? 1 : 0);
  const stat = document.querySelector("#editorStat");
  if (stat) {
    const srcTotal = snapshot.sourceLengths.reduce((sum, n) => sum + n, 0);
    stat.textContent = `${snapshot.lineCount} 行 · ${formatLimit(srcTotal)} / ${formatLimit(snapshot.rowLength)} 字`
      + (overCount ? ` · ${overCount} 行超限` : "");
  }
  const summary = document.querySelector("#editorLimitSummary");
  if (summary) {
    const hasLimits = !!(snapshot.lineLimit || snapshot.rowLimit || snapshot.maxLines
      || snapshot.compareSourceLines || snapshot.compareSourceMaxLine);
    summary.hidden = !hasLimits && !overCount;
    summary.classList.toggle("over", !!overCount);
    if (!summary.hidden) {
      const bits = [`本段 ${snapshot.lineCount} 行`];
      bits.push(`最长 ${formatLimit(snapshot.maxLine)}${snapshot.lineLimit ? `/${snapshot.lineLimit}` : ""}`);
      bits.push(`整段 ${formatLimit(snapshot.rowLength)}${snapshot.rowLimit ? `/${snapshot.rowLimit}` : ""}`);
      if (snapshot.maxLines) bits.push(`限制 ${snapshot.maxLines} 行`);
      const sourceBits = [];
      if (snapshot.compareSourceLines) sourceBits.push("逐行对照原文");
      if (snapshot.compareSourceMaxLine) sourceBits.push(`原文最长 ${formatLimit(snapshot.sourceMaxLine)}`);
      summary.innerHTML = bits.map((bit) => `<span>${esc(bit)}</span>`).join("<span>·</span>")
        + (sourceBits.length ? `<span>·</span><span>${esc(sourceBits.join(" / "))}</span>` : "")
        + (overCount ? `<span>·</span><b>${overCount} 行超限</b>` : "");
    }
  }
  const chip = document.querySelector("#limitChip");
  if (chip) {
    chip.textContent = limitChipText(snapshot);
    chip.classList.toggle("over", !!overCount);
  }
  updateEditorLimitHint(seg, snapshot.overLines, snapshot);
}

function updateEditorLimitHint(seg, overLines, snapshot) {
  const el = document.querySelector("#editorLimitHint");
  if (!el) return;
  const limits = limitSettings();
  const parts = [];
  if (limits.lineLimit) parts.push(`每行≤${limits.lineLimit}`);
  if (limits.rowLimit) parts.push(`整段≤${limits.rowLimit}`);
  if (limits.maxLines) parts.push(`≤${limits.maxLines}行`);
  const targetLines = snapshot ? snapshot.lineCount : (seg && seg.tgtLines ? seg.tgtLines.length : 0);
  const targetChars = snapshot ? snapshot.rowLength : weightedLength(seg && seg.tgt);
  const over = overLines && overLines.size ? overLines.size : 0;
  el.textContent = over
    ? `本段 ${targetLines} 行/${formatLimit(targetChars)} 字 · ${over} 行超限`
    : (parts.length ? `本段 ${targetLines} 行/${formatLimit(targetChars)} 字 · 限制 ${parts.join(" / ")}` : `本段 ${targetLines} 行/${formatLimit(targetChars)} 字 · 未设限制`);
  el.classList.toggle("over", !!over);
}

function selRowsUpTo(index) {
  return Array.from(document.querySelectorAll("#codePane .code-row"))
    .filter((row) => Number(row.dataset.line) <= Number(index));
}

/* ---- 标点/空格显形：只做视觉层，不改正文。
   CSS Custom Highlight 负责标点下划线；绝对定位 overlay 负责空格蓝点。
   overlay 是 pointer-events:none，不进入 contenteditable，也不参与写回。 */
const PUNCT_FULL = new Set("、。，．！？：；「」『』（）［］｛｝〜～…—・");
const PUNCT_HALF = new Set(", .!?:;()[]{}~");
const PUNCT_PAIR_FULL_TO_HALF = {
  "、": ",", "。": ".", "，": ",", "．": ".", "！": "!", "？": "?", "：": ":",
  "；": ";", "（": "(", "）": ")", "［": "[", "］": "]", "｛": "{", "｝": "}",
  "〜": "~", "～": "~", "・": "·", "…": "...", "—": "-",
};
const PUNCT_PAIR_HALF_TO_FULL = {
  ",": "，", ".": "。", "!": "！", "?": "？", ":": "：", ";": "；",
  "(": "（", ")": "）", "[": "［", "]": "］", "{": "｛", "}": "｝",
  "~": "～", "-": "—", "·": "・",
};
const PUNCT_NAMES = {
  "～": "全角波浪号", "~": "半角波浪号", "〜": "波型 dash", "・": "全角中点",
  "·": "半角中点", "　": "全角空格", " ": "半角空格", "！": "全角感叹号",
  "!": "半角感叹号", "？": "全角问号", "?": "半角问号", "：": "全角冒号",
  ":": "半角冒号", "，": "全角逗号", ",": "半角逗号", "。": "句号",
  ".": "半角句点", "、": "顿号", "「": "左引号", "」": "右引号",
};
let punctMode = "weak";
let showSpaces = true;
let perfLite = false;
let punctRaf = 0;
let punctComposing = false;
let punctTipTarget = null;
let punctTipTimer = 0;

function loadPunctuationPrefs() {
  try {
    const mode = localStorage.getItem("serapi:punctMode");
    if (["weak", "strong", "off"].includes(mode)) punctMode = mode;
    const spaces = localStorage.getItem("serapi:showSpaces");
    if (spaces === "0" || spaces === "false") showSpaces = false;
  } catch (_) {}
}

function savePunctuationPrefs() {
  try {
    localStorage.setItem("serapi:punctMode", punctMode);
    localStorage.setItem("serapi:showSpaces", showSpaces ? "1" : "0");
  } catch (_) {}
}

function loadPerformanceMode() {
  try { perfLite = localStorage.getItem("serapi:perfLite") === "1"; } catch (_) {}
}

function savePerformanceMode() {
  try { localStorage.setItem("serapi:perfLite", perfLite ? "1" : "0"); } catch (_) {}
}

function applyPerformanceMode() {
  document.body.classList.toggle("perf-lite", perfLite);
  const toggle = document.querySelector("#perfLiteToggle");
  if (toggle) toggle.checked = perfLite;
}

function applyPunctuationMode() {
  document.body.classList.remove("punct-weak", "punct-strong", "punct-off");
  document.body.classList.add("punct-" + punctMode);
  document.querySelectorAll("#punctMode button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.punctMode === punctMode);
  });
  const check = document.querySelector("#showSpacesToggle");
  if (check) check.checked = showSpaces;
}

function punctKind(ch) {
  if (ch === " " || ch === "　") return "space";
  if (PUNCT_FULL.has(ch)) return "full";
  if (PUNCT_HALF.has(ch)) return "half";
  return "";
}

function punctNodes() {
  const pane = document.querySelector("#codePane");
  if (!pane) return [];
  const out = [];
  const walker = document.createTreeWalker(pane, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest(".tag-pill, .punct-overlay")) return NodeFilter.FILTER_REJECT;
      if (!parent.closest(".line-text")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let node = walker.nextNode();
  while (node) { out.push(node); node = walker.nextNode(); }
  return out;
}

function renderPunctuationView() {
  const pane = document.querySelector("#codePane");
  if (!pane) return;
  const canHighlight = typeof CSS !== "undefined" && CSS.highlights && typeof Highlight !== "undefined";
  let full = null;
  let half = null;
  if (canHighlight) {
    full = new Highlight();
    half = new Highlight();
  }
  const nodes = punctNodes();
  let count = 0;
  for (const node of nodes) {
    const text = node.nodeValue || "";
    for (let i = 0; i < text.length && count < 4000; i++) {
      const ch = text[i];
      const kind = punctKind(ch);
      if (!kind || kind === "space") continue;
      if (!canHighlight) continue;
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      if (kind === "full") full.add(range);
      else half.add(range);
      count += 1;
    }
  }
  if (canHighlight) {
    if (punctMode === "off") {
      CSS.highlights.delete("punct-full");
      CSS.highlights.delete("punct-half");
    } else {
      CSS.highlights.set("punct-full", full);
      CSS.highlights.set("punct-half", half);
    }
  }

  let overlay = pane.querySelector(".punct-overlay");
  if (!showSpaces) {
    if (overlay) overlay.innerHTML = "";
    return;
  }
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.className = "punct-overlay";
    overlay.setAttribute("aria-hidden", "true");
    pane.appendChild(overlay);
  }
  overlay.innerHTML = "";
  const paneRect = pane.getBoundingClientRect();
  overlay.style.width = `${Math.max(pane.scrollWidth, pane.clientWidth)}px`;
  overlay.style.height = `${Math.max(pane.scrollHeight, pane.clientHeight)}px`;
  const frag = document.createDocumentFragment();
  let dots = 0;
  for (const node of nodes) {
    const text = node.nodeValue || "";
    for (let i = 0; i < text.length && dots < 800; i++) {
      const ch = text[i];
      if (ch !== " " && ch !== "　") continue;
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) continue;
      const dot = document.createElement("span");
      dot.className = "space-dot " + (ch === "　" ? "full" : "half");
      dot.style.left = `${rect.left - paneRect.left + pane.scrollLeft + rect.width / 2}px`;
      dot.style.top = `${rect.top - paneRect.top + pane.scrollTop + rect.height * 0.64}px`;
      frag.appendChild(dot);
      dots += 1;
    }
  }
  overlay.appendChild(frag);
}

function schedulePunctuationView() {
  if (punctComposing) return;
  if (punctRaf) return;
  punctRaf = requestAnimationFrame(() => {
    punctRaf = 0;
    try { renderPunctuationView(); } catch (_) {}
  });
}

function hidePunctTip() {
  clearTimeout(punctTipTimer);
  const tip = document.querySelector("#punctTip");
  if (tip) tip.hidden = true;
  punctTipTarget = null;
}

function scheduleHidePunctTip(delay) {
  clearTimeout(punctTipTimer);
  punctTipTimer = setTimeout(hidePunctTip, delay || 220);
}

function punctuationRect(node, offset) {
  try {
    const range = document.createRange();
    range.setStart(node, offset);
    range.setEnd(node, offset + 1);
    const rect = range.getBoundingClientRect();
    return rect && (rect.width > 0 || rect.height > 0) ? rect : null;
  } catch (_) {
    return null;
  }
}

function showPunctTip(node, offset, ch, anchorRect) {
  const tip = document.querySelector("#punctTip");
  if (!tip) return;
  const sameTarget = punctTipTarget && punctTipTarget.node === node
    && punctTipTarget.offset === offset && punctTipTarget.ch === ch;
  const kind = punctKind(ch);
  const code = "U+" + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
  const name = (PUNCT_NAMES[ch] || (kind === "space" ? "空白字符" : "标点"))
    + (kind === "space" ? (ch === "　" ? "（全角）" : "（半角）") : "");
  const target = node.parentElement && node.parentElement.closest('[contenteditable="true"]');
  let replacement = "";
  if (kind === "space") replacement = ch === " " ? "　" : " ";
  else if (kind === "full") replacement = PUNCT_PAIR_FULL_TO_HALF[ch] || "";
  else if (kind === "half") replacement = PUNCT_PAIR_HALF_TO_FULL[ch] || "";
  document.querySelector("#punctTipCode").textContent = code;
  document.querySelector("#punctTipName").textContent = name;
  const convert = document.querySelector("#punctConvert");
  if (convert) {
    convert.hidden = !(target && replacement);
    convert.textContent = replacement
      ? (kind === "space" ? (replacement === "　" ? "转全角空格" : "转半角空格") : (kind === "full" ? "转半角" : "转全角"))
      : "转换";
  }
  if (!sameTarget) {
    // Position relative to the punctuation glyph, never the pointer. A
    // line-end pointer therefore cannot summon a popover across the line.
    tip.hidden = false;
    const width = tip.offsetWidth || 240;
    const height = tip.offsetHeight || 100;
    let left = anchorRect.left + anchorRect.width / 2 - width / 2;
    let top = anchorRect.top - height - 8;
    if (top < 8) top = anchorRect.bottom + 8;
    left = Math.min(window.innerWidth - width - 8, Math.max(8, left));
    top = Math.min(window.innerHeight - height - 8, Math.max(8, top));
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  } else {
    tip.hidden = false;
  }
  punctTipTarget = { node, offset, ch, replacement, target };
}

function convertPunctTarget() {
  const hit = punctTipTarget;
  if (!hit || !hit.node || !hit.replacement) return;
  try {
    if (!hit.node.isConnected) return;
    const text = hit.node.nodeValue || "";
    if (text[hit.offset] !== hit.ch) return;
    hit.node.nodeValue = text.slice(0, hit.offset) + hit.replacement + text.slice(hit.offset + 1);
    if (hit.target) hit.target.dispatchEvent(new Event("input", { bubbles: true }));
    hidePunctTip();
    schedulePunctuationView();
  } catch (_) {}
}

function initPunctuationUI() {
  loadPunctuationPrefs();
  loadPerformanceMode();
  applyPunctuationMode();
  applyPerformanceMode();
  const perfToggle = document.querySelector("#perfLiteToggle");
  if (perfToggle) {
    perfToggle.addEventListener("click", (event) => event.stopPropagation());
    perfToggle.addEventListener("change", () => {
      perfLite = !!perfToggle.checked;
      savePerformanceMode();
      applyPerformanceMode();
    });
  }
  document.querySelectorAll("#punctMode button").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      punctMode = btn.dataset.punctMode || "weak";
      applyPunctuationMode();
      savePunctuationPrefs();
      renderPunctuationView();
    });
  });
  const spaces = document.querySelector("#showSpacesToggle");
  if (spaces) {
    spaces.addEventListener("click", (event) => event.stopPropagation());
    spaces.addEventListener("change", () => {
      showSpaces = !!spaces.checked;
      savePunctuationPrefs();
      renderPunctuationView();
    });
  }
  const pane = document.querySelector("#codePane");
  if (pane) {
    pane.addEventListener("mousemove", (event) => {
      if (punctComposing) return;
      const doc = document;
      const pos = doc.caretPositionFromPoint
        ? doc.caretPositionFromPoint(event.clientX, event.clientY)
        : null;
      if (!pos || !pos.offsetNode || pos.offsetNode.nodeType !== 3) { scheduleHidePunctTip(260); return; }
      const node = pos.offsetNode;
      if (!node.parentElement || !node.parentElement.closest(".line-text")
          || node.parentElement.closest(".tag-pill, .punct-overlay")) { scheduleHidePunctTip(260); return; }
      const text = node.nodeValue || "";
      // caretPositionFromPoint returns the *nearest* caret, even when the
      // pointer is half a line away from any glyph. Only accept the character
      // whose actual glyph box contains the pointer.
      const candidates = [pos.offset, pos.offset - 1];
      let found = null;
      for (const offset of candidates) {
        if (offset < 0 || offset >= text.length) continue;
        const ch = text[offset];
        const kind = punctKind(ch);
        if (!kind) continue;
        if (kind !== "space" && punctMode === "off") continue;
        const rect = punctuationRect(node, offset);
        if (!rect) continue;
        const pad = 2;
        if (event.clientX < rect.left - pad || event.clientX > rect.right + pad
            || event.clientY < rect.top - pad || event.clientY > rect.bottom + pad) continue;
        found = { offset, ch, rect };
        break;
      }
      if (!found) { scheduleHidePunctTip(140); return; }
      clearTimeout(punctTipTimer);
      showPunctTip(node, found.offset, found.ch, found.rect);
    });
    pane.addEventListener("mouseleave", () => {
      scheduleHidePunctTip(220);
    });
  }
  const tip = document.querySelector("#punctTip");
  if (tip) {
    tip.addEventListener("mouseenter", () => { clearTimeout(punctTipTimer); });
    tip.addEventListener("mouseleave", () => { hidePunctTip(); });
    document.querySelector("#punctConvert")?.addEventListener("click", (event) => {
      event.stopPropagation();
      convertPunctTarget();
    });
    document.querySelector("#punctIgnore")?.addEventListener("click", (event) => {
      event.stopPropagation();
      hidePunctTip();
    });
  }
  document.addEventListener("compositionstart", () => { punctComposing = true; hidePunctTip(); });
  document.addEventListener("compositionend", () => { punctComposing = false; schedulePunctuationView(); });
  window.addEventListener("resize", schedulePunctuationView);
  document.querySelector("#codePane")?.addEventListener("scroll", hidePunctTip, { passive: true });
  schedulePunctuationView();
}

function renderVirtualEditor(seg) {
  $("#editorRow").textContent = "第 " + seg.no + " 段";
  $("#editorKey").textContent = "加载中";
  $("#codePane").innerHTML = '<div class="editor-loading">第 ' + esc(String(seg.no)) + ' 段加载中…</div>';
  $("#statusCurrent").textContent = `${seg.no} / ${Number(documentRowTotal) || virtualTotal || seg.no}`;
  $("#railId").textContent = "#" + seg.no;
  $("#targetState").textContent = "加载中";
  $("#statusNote").textContent = `第 ${seg.no} 段 · 加载中…`;
  $("#infoSpeaker").textContent = "加载中…";
  $("#infoContext").textContent = "加载中…";
  $("#infoComments").textContent = "加载中…";
  $("#infoLocked").textContent = "加载中…";
  const extras = document.querySelector("#infoExtras");
  if (extras) extras.innerHTML = '<div class="info-loading">段信息加载中…</div>';
  const raw = document.querySelector("#infoPreviewLines");
  if (raw) { raw.hidden = true; raw.innerHTML = ""; }
}

function renderEditor(seg) {
  if (!seg) return;
  if (seg._virtual || seg._loading) { renderVirtualEditor(seg); return; }
  const __perfT0 = PERF_ON ? performance.now() : 0;
  $("#editorRow").textContent = "第 " + seg.no + " 段";
  $("#editorKey").textContent = seg.key;
  const limitSnapshot = computeLimitSnapshot(seg);
  const qaLine = qaFocus && Number(qaFocus.no) === Number(seg.no) ? Number(qaFocus.line) : -1;
  $("#codePane").innerHTML = codeRows(seg, qaLine);
  applyLimitSnapshot(seg, limitSnapshot);
  applyQaFocus();
  $$("#codePane .target-text").forEach((el) => el.addEventListener("input", (event) => {
    const __perfT0 = PERF_ON ? performance.now() : 0;
    document.body.classList.remove("target-select-all");
    qaFocus = null;
    clearQaFocusHighlight();
    $("#statusNote").textContent = "草稿 · 有未保存修改";
    $("#targetState").textContent = "草稿";
    pendingRowStatus.delete(String(seg.key));
    seg._dirty = true;
    seg._userEdited = true;
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    const row = el.closest(".code-row");
    const rowIndex = row ? Number(row.dataset.line) : 0;
    if (row && row.classList.contains("source-only")) {
      let lineRuns = runsFor(seg, "tgt");
      if (!Array.isArray(lineRuns) || !lineRuns.length) lineRuns = [[]];
      lineRuns = lineRuns.slice();
      let textLines = Array.isArray(seg.tgtLines) ? seg.tgtLines.slice() : [];
      while (lineRuns.length <= rowIndex) lineRuns.push([]);
      while (textLines.length <= rowIndex) textLines.push("");
      selRowsUpTo(rowIndex).forEach((r) => r.classList.remove("source-only"));
      lineRuns[rowIndex] = targetLineTokens(el);
      seg.tgtRuns = lineRuns;
      seg.tgtLines = textLines;
    }
    // Keep the model in sync with all target cells, not only the edited one.
    const targetRows = Array.from(document.querySelectorAll("#codePane .code-row:not(.source-only)"));
    seg.tgtRuns = targetRows.map((r) => targetLineTokens(r.querySelector(".target-text")));
    seg.tgtLines = draftLinesFromDom();
    seg.tgt = seg.tgtLines.join(" ");
    applyLimitSnapshot(seg, computeLimitSnapshot(seg));
    schedulePunctuationView();
    saveDraftSoon(seg);
    if (PERF_ON) perfAdd("input", performance.now() - __perfT0,
      { lines: targetRows.length, composing: !!(event && event.isComposing) });
  }));
  $$("#codePane .code-row").forEach((row) => {
    row.addEventListener("click", () => {
      state.currentLine = Number(row.dataset.line);
      $$("#codePane .code-row.current").forEach((r) => r.classList.remove("current"));
      row.classList.add("current");
    });
  });
  $("#targetState").textContent = statusLabel(seg.status);
  const detailLoading = !!seg._detailLoading;
  const detailUnavailable = !!seg._detailUnavailable;
  const infoInherited = !!(seg.speakerInherited && seg.speaker);
  if (detailLoading) {
    $("#infoSpeaker").textContent = "加载中…";
    $("#infoSpeaker").title = "段详情加载中";
    $("#infoContext").textContent = "加载中…";
    $("#infoComments").textContent = "加载中…";
    $("#infoLocked").textContent = "加载中…";
  } else if (detailUnavailable) {
    $("#infoSpeaker").textContent = "—";
    $("#infoSpeaker").title = "该段详情尚未就绪";
    $("#infoContext").textContent = "—";
    $("#infoComments").textContent = "—";
    $("#infoLocked").textContent = seg.locked ? "是" : "—";
  } else {
    $("#infoSpeaker").textContent = (seg.speaker || "—") + (infoInherited ? " ↳" : "");
    $("#infoSpeaker").title = infoInherited
      ? `客户文件此处未填写，继承${seg.speakerFrom ? `自第 ${seg.speakerFrom} 段` : "上一条"}`
      : "";
    $("#infoContext").textContent = seg.contextId || "—";
    $("#infoComments").textContent = Number.isFinite(seg.comments) ? seg.comments : "—";
    $("#infoLocked").textContent = seg.locked ? "是" : "—";
  }
  renderSegmentInfoExtras();
  const totalRows = Number(documentRowTotal) || (segments.length ? segments[segments.length - 1].no : seg.no);
  document.querySelector("#statusCurrent").textContent = `${seg.no} / ${totalRows}`;
  document.querySelector("#railId").textContent = "#" + seg.no;
  requestAnimationFrame(updateSplitHandle);
  if (PERF_ON) perfAdd("renderEditor", performance.now() - __perfT0,
    { lines: (seg.tgtLines || []).length, tags: Array.isArray(seg.tgtTags) ? seg.tgtTags.length : 0 });
  schedulePunctuationView();
}

function renderSegmentInfoExtras() {
  const seg = segments[state.current];
  const host = document.querySelector("#infoExtras");
  if (!host) return;
  if (!seg) { host.innerHTML = ""; return; }
  if (seg._detailLoading) {
    host.innerHTML = '<div class="info-loading">段信息加载中…</div>';
    renderPreviewTextLines(seg);
    return;
  }
  const preview = previewFor(seg);
  const extras = Array.isArray(preview.extras) ? preview.extras : [];
  const speaker = String(preview.speaker || seg.speaker || "").trim();
  if (speaker) {
    const inherited = !!(preview.speakerInherited && speaker);
    const el = document.querySelector("#infoSpeaker");
    if (el) {
      el.textContent = speaker + (inherited ? " ↳" : "");
      el.title = inherited
        ? `客户文件此处未填写，继承${preview.speakerFrom ? `自第 ${preview.speakerFrom} 段` : "上一条"}`
        : "";
    }
  }
  if (Array.isArray(preview.extras)) {
    const ctx = preview.extras.find((x) => x && x.kind === "context");
    if (ctx && ctx.value) document.querySelector("#infoContext").textContent = String(ctx.value);
    const comments = preview.extras.filter((x) => x && x.kind === "comment" && x.value);
    if (comments.length) {
      const values = comments.map((x) => String(x.value));
      const first = values[0].replace(/\s+/g, " ").slice(0, 32);
      document.querySelector("#infoComments").textContent = values.length > 1 ? `${values.length} 条：${first}…` : first;
      document.querySelector("#infoComments").title = values.join("\n");
    }
  }
  const labels = { maxLen: "字数上限", speaker: "角色", context: "上下文", comment: "注释" };
  host.innerHTML = extras.filter((x) => x && x.kind !== "speaker").slice(0, 6).map((x) => {
    const label = labels[x.kind] || x.label || "信息";
    return `<div><span>${esc(label)}</span><b>${esc(String(x.value == null ? "" : x.value))}</b></div>`;
  }).join("");
  renderPreviewTextLines(seg);
}

function renderPreviewTextLines(seg) {
  const host = document.querySelector("#infoPreviewLines");
  if (!host) return;
  if (!seg || seg._detailLoading) {
    host.hidden = true;
    host.innerHTML = "";
    return;
  }
  const lines = Array.isArray(seg && seg.previewTextLines) ? seg.previewTextLines : [];
  const useful = lines.filter((line) => {
    if (!line || (!line.label && !line.value)) return false;
    const label = String(line.label || "");
    if (/原文|翻译|source|target/i.test(label)) return false;
    return true;
  }).slice(0, 12);
  if (!useful.length) { host.hidden = true; host.innerHTML = ""; return; }
  host.hidden = false;
  host.innerHTML = useful.map((line) => {
    const label = String(line.label || "").replace(/\s+/g, " ").trim();
    const value = String(line.value || "").replace(/\s+/g, " ").trim();
    return `<div><span>${esc(label || "预览")}</span><b>${esc(value || "—")}</b></div>`;
  }).join("");
}

function renderQA() {
  const errors = qaIssues.filter((q) => q.severity === "error").length;
  const warnings = qaIssues.filter((q) => q.severity === "warn").length;
  $("#qaCount").textContent = qaIssues.length;
  const qualityBadge = document.querySelector("#railQualityCount");
  if (qualityBadge) qualityBadge.textContent = qaIssues.length ? String(qaIssues.length) : "";
  const severity = $("#qaSeverity");
  severity.innerHTML = qaIssues.length
    ? `${errors ? '<i class="dot error"></i>' + errors + " 错误 " : ""}${warnings ? '<i class="dot warn"></i>' + warnings + " 警告" : ""}`
    : "无问题";
  $("#qaList").innerHTML = qaIssues.length ? qaIssues.map((q, i) => `<div class="qa-item ${q.severity}" data-index="${i}" tabindex="0">
    <div class="qa-icon">!</div><div class="qa-line">${q.line + 1}</div>
    <div><div class="qa-rule">${q.rule}</div><div class="qa-msg">${esc(q.msg)}</div></div></div>`).join("") : '<div class="rail-empty">当前段没有质量问题</div>';
  $$("#qaList .qa-item").forEach((el) => {
    el.addEventListener("click", () => focusQA(Number(el.dataset.index)));
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); focusQA(Number(el.dataset.index)); } });
  });
}

function visibleHits() {
  const list = state.hitFilter === "all" ? hits.slice() : hits.filter((h) => h.type === state.hitFilter);
  const order = uiConfig.hit_order === "tb" ? "TB" : "TM";
  return list.sort((a, b) => {
    const ar = a && a.type === order ? 0 : 1;
    const br = b && b.type === order ? 0 : 1;
    return ar - br;
  });
}

function termHighlightTerms() {
  const terms = [];
  for (const hit of hits) {
    if (!hit || hit.type !== "TB") continue;
    for (const value of [hit.src, hit.tgt]) {
      const term = String(value || "").trim();
      if (term.length >= 2 && !terms.includes(term)) terms.push(term);
    }
  }
  return terms.sort((a, b) => b.length - a.length).slice(0, 80);
}

function termRangesIn(root, terms, out) {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (parent && parent.closest(".tag-pill")) return NodeFilter.FILTER_REJECT;
      return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  while (walker.nextNode() && out.length < 300) {
    const node = walker.currentNode;
    const text = String(node.nodeValue || "");
    const lower = text.toLocaleLowerCase();
    for (const term of terms) {
      const needle = term.toLocaleLowerCase();
      let from = 0;
      while (from <= lower.length - needle.length && out.length < 300) {
        const at = lower.indexOf(needle, from);
        if (at < 0) break;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + needle.length);
        out.push(range);
        from = at + Math.max(1, needle.length);
      }
    }
  }
}

function applyTermHighlights() {
  if (!window.CSS || !CSS.highlights || typeof Highlight === "undefined") return;
  const terms = termHighlightTerms();
  const sourceRanges = [];
  const targetRanges = [];
  if (terms.length) {
    for (const root of document.querySelectorAll("#codePane .source-text, #segList .seg-src")) termRangesIn(root, terms, sourceRanges);
    for (const root of document.querySelectorAll("#codePane .target-text, #segList .seg-tgt")) termRangesIn(root, terms, targetRanges);
  }
  if (sourceRanges.length) CSS.highlights.set("serapi-term-src", new Highlight(...sourceRanges));
  else CSS.highlights.delete("serapi-term-src");
  if (targetRanges.length) CSS.highlights.set("serapi-term-tgt", new Highlight(...targetRanges));
  else CSS.highlights.delete("serapi-term-tgt");
}

function scheduleTermHighlights() {
  clearTimeout(termHighlightTimer);
  termHighlightTimer = setTimeout(applyTermHighlights, 40);
}

function renderHits() {
  const list = visibleHits();
  $("#hitCount").textContent = list.length;
  const counts = {
    all: hits.length,
    TM: hits.filter((h) => h.type === "TM").length,
    TB: hits.filter((h) => h.type === "TB").length,
    AR: hits.filter((h) => h.type === "AR").length,
  };
  $$("#hitFilters .mini-filter").forEach((btn) => {
    const type = btn.dataset.type;
    const label = type === "all" ? "全部" : type;
    btn.innerHTML = `${label}<span class="hit-filter-count">${counts[type] || 0}</span>`;
  });
  if (!list.length && hitsLoading) {
    $("#hitList").innerHTML = '<div class="rail-empty">正在读取记忆与术语…</div>';
    renderHitDetail();
    return;
  }
  $("#hitList").innerHTML = list.length ? list.map((h, i) => {
    const idx = hits.indexOf(h);
    const typeClass = `hit-type-${String(h.type || "").toLowerCase()}`;
    const rateText = h.type === "TM" ? String(h.rate || "TM") : h.type;
    return `<div class="hit ${typeClass} ${idx === state.selectedHit ? "selected" : ""}" data-index="${idx}" tabindex="0" title="Ctrl+${i + 1} 插入">
      <div class="hit-no">${i + 1}</div>
      <div class="hit-rate ${h.type === "TB" ? "tb" : (h.type === "AR" ? "ar" : "")}">${rateText}</div>
      <div class="hit-text"><div class="hit-src">${esc(h.src)}</div><div class="hit-tgt">${esc(h.tgt)}</div>${hitTagBadge(h)}</div></div>`;
  }).join("") : '<div class="rail-empty">当前段没有记忆或术语命中</div>';
  $$("#hitList .hit").forEach((el) => {
    const choose = () => selectHit(Number(el.dataset.index));
    el.addEventListener("click", choose);
    el.addEventListener("dblclick", (e) => { e.preventDefault(); insertHit(Number(el.dataset.index)); });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(); } });
  });
  renderHitDetail();
  scheduleTermHighlights();
}

function rememberSimilarSegments() {
  for (const seg of segments) {
    if (!seg || !String(seg.src || "").trim()) continue;
    similarSeen.set(String(seg.no), seg);
  }
}

function similarDiffHtml(currentSource, candidateSource) {
  const ops = window.SerapiSimilar
    ? window.SerapiSimilar.diffOps(currentSource, candidateSource) : [];
  return ops.map((op) => {
    if (op.t === "equal") return esc(op.v);
    const cls = op.t === "remove" ? "similar-diff-remove" : "similar-diff-add";
    return `<span class="${cls}">${esc(op.v)}</span>`;
  }).join("");
}

function similarTemplateFor(candidate, current) {
  if (!window.SerapiSimilar || !candidate || !current) return null;
  const candidateTags = runsFor(candidate.candidateSeg, "tgt")
    .some((line) => line.some((run) => run && run.t === "tag"));
  if (candidateTags) return null;
  return window.SerapiSimilar.clauseTemplate(
    current.src || "", current.tgt || "",
    candidate.candidateSeg.src || "", candidate.candidateSeg.tgt || "",
  );
}

function scheduleSimilarRefresh(delay = 120) {
  clearTimeout(similarRefreshTimer);
  similarRefreshTimer = setTimeout(renderSimilar, delay);
}

function renderSimilar() {
  const current = segments[state.current];
  const listEl = document.querySelector("#similarList");
  const detailEl = document.querySelector("#similarDetail");
  const countEl = document.querySelector("#similarCount");
  const scopeEl = document.querySelector("#similarScope");
  if (!listEl || !detailEl) return;
  rememberSimilarSegments();
  if (!current || !window.SerapiSimilar) {
    similarCandidates = [];
    similarDetailOpen = false;
    if (countEl) countEl.textContent = "0";
    listEl.innerHTML = '<div class="similar-empty">没有当前段</div>';
    detailEl.innerHTML = "";
    detailEl.hidden = true;
    return;
  }
  const corpus = Array.isArray(similarFullCorpus) && similarFullCorpus.length
    ? similarFullCorpus : Array.from(similarSeen.values());
  // Prefer grammatical skeleton groups. The lexical similarity path is kept
  // only as a fallback for old documents without the pattern module.
  similarCandidates = window.SerapiPatterns
    ? window.SerapiPatterns.buildCandidates(corpus, current.no, {
        limit: 6, maxLength: 6, threshold: 0.68,
      })
    : window.SerapiSimilar.buildCandidates(corpus, current.no, { limit: 6 });
  similarSelected = Math.max(0, Math.min(similarSelected, similarCandidates.length - 1));
  if (countEl) countEl.textContent = String(similarCandidates.length);
  const toggle = document.querySelector("#similarToggle");
  if (toggle) {
    toggle.classList.toggle("has-hits", similarCandidates.length > 0);
    toggle.title = similarCandidates.length
      ? `发现 ${similarCandidates.length} 组高置信度句式，点击查看`
      : "查找同句式组";
  }
  if (scopeEl) scopeEl.textContent = `已看 ${corpus.length} 段`;
  if (!similarCandidates.length) {
    similarDetailOpen = false;
    listEl.innerHTML = '<div class="similar-empty">当前已加载/滚动过的段里没有相似句；继续加载后会自动更新。</div>';
    detailEl.innerHTML = "";
    detailEl.hidden = true;
    return;
  }
  listEl.innerHTML = similarCandidates.map((candidate, index) => {
    const selected = index === similarSelected ? " selected" : "";
    const currentLine = candidate.group[candidate.offset] || candidate.group[0] || {};
    return `<div class="similar-card${selected}" data-index="${index}" tabindex="0" title="组相似 ${Math.round(candidate.score * 100)}%">
      <div class="similar-card-top"><span class="similar-score">${Math.round(candidate.score * 100)}%</span><span>第 ${candidate.startNo}–${candidate.endNo} 段</span><span>· ${candidate.length} 句</span></div>
      <div class="similar-preview">${esc(currentLine.src || "")}</div>
      <div class="similar-preview target">${esc(currentLine.tgt || "（该段暂无译文）")}</div>
    </div>`;
  }).join("");
  const candidate = similarCandidates[similarSelected];
  if (!candidate) { detailEl.innerHTML = ""; detailEl.hidden = true; return; }
  if (!similarDetailOpen) {
    detailEl.innerHTML = "";
    detailEl.hidden = true;
    return;
  }
  detailEl.hidden = false;
  const template = similarTemplateFor(candidate, current);
  const groupHtml = candidate.group.map((row, index) => {
    const isCurrent = index === candidate.offset;
    const src = isCurrent
      ? similarDiffHtml(current.src || "", row.src || "")
      : esc(row.src || "");
    return `<div class="similar-line${isCurrent ? " current" : ""}">
      <span class="similar-no">${row.no}</span>
      <div class="similar-src">${src}</div>
      <div class="similar-tgt">${esc(row.tgt || "—")}</div>
    </div>`;
  }).join("");
  detailEl.innerHTML = `<div class="similar-detail-head"><b>第 ${candidate.startNo}–${candidate.endNo} 段</b><span>组相似 ${Math.round(candidate.score * 100)}%</span><span>当前对应第 ${candidate.candidateNo} 段</span><span class="spacer"></span><button class="similar-close" data-similar-action="close">收起</button></div>
    <div class="similar-group">${groupHtml}</div>
    ${template ? `<div class="similar-template-preview">模板：${esc(template.text).replace(/〔([^〕]*)〕/g, '<span class="similar-placeholder">〔$1〕</span>')}</div>` : ""}
    <div class="similar-actions">
      <button class="similar-adopt" data-similar-action="adopt">采用当前句</button>
      ${template ? '<button class="similar-template" data-similar-action="template">采用模板</button>' : ""}
      <button class="similar-copy" data-similar-action="copy">复制译文</button>
    </div>`;
}

async function adoptSimilarCandidate(action) {
  if (action === "close") {
    similarDetailOpen = false;
    renderSimilar();
    return;
  }
  const current = segments[state.current];
  const candidate = similarCandidates[similarSelected];
  if (!current || !candidate) return;
  if (action === "copy") {
    try {
      await navigator.clipboard.writeText(String(candidate.candidateSeg.tgt || ""));
      toast("已复制相似句译文");
    } catch (_) { toast("复制失败"); }
    return;
  }
  const hasExisting = !!String(current.tgt || "").trim()
    || targetTextElements().some((el) => String(el.textContent || "").trim());
  if (hasExisting) {
    const ok = await appConfirm({
      title: "替换当前译文？",
      body: "采用相似句会覆盖当前译文。这个操作只改本地草稿，不会自动保存或确认。",
      okText: "替换",
    });
    if (!ok) return;
  }
  if (action === "template") {
    const template = similarTemplateFor(candidate, current);
    if (!template) { toast("当前段没有可用的模板对齐"); return; }
    setCurrentTargetFromTokens([{ t: "text", v: template.text }]);
    toast(`已采用模板 · ${template.changed} 处需核对`);
    return;
  }
  const tokens = [];
  const lines = runsFor(candidate.candidateSeg, "tgt");
  lines.forEach((line, index) => {
    if (index) tokens.push({ t: "newline" });
    for (const run of line) {
      if (!run) continue;
      if (run.t === "text") tokens.push({ t: "text", v: String(run.v || "") });
      else if (run.t === "tag" && run.token) tokens.push(run.token);
    }
  });
  const mapped = mapHitTokensToSource(current, tokens);
  const sourceTags = tokens.some((token) => token && token.t === "tag");
  if (sourceTags && mapped.dropped) {
    toast(`相似句含 ${mapped.dropped} 个当前原文没有的 Tag，未采用（避免丢 Tag）`);
    return;
  }
  setCurrentTargetFromTokens(mapped.tokens);
  toast("已采用相似句译文，记得核对差异");
}

function setCurrentTargetFromTokens(tokens) {
  const seg = segments[state.current];
  if (!seg) return;
  const lines = tokensToRuns(tokens || []);
  seg.tgtRuns = lines;
  seg.tgtLines = lines.map((line) => line.filter((run) => run && run.t === "text")
    .map((run) => String(run.v || "")).join(""));
  seg.tgt = seg.tgtLines.join(" ");
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  pendingRowStatus.delete(String(seg.key));
  saveDraftSoon(seg);
  renderEditor(seg);
  const first = targetTextElements()[0];
  if (first) first.focus();
  $("#statusNote").textContent = "草稿 · 已采用相似句，尚未保存";
  $("#targetState").textContent = "草稿";
}

document.querySelector("#similarList")?.addEventListener("click", (event) => {
  const card = event.target.closest(".similar-card");
  if (!card) return;
  similarSelected = Number(card.dataset.index) || 0;
  similarDetailOpen = true;
  renderSimilar();
});
document.querySelector("#similarList")?.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target.closest(".similar-card");
  if (!card) return;
  event.preventDefault();
  similarSelected = Number(card.dataset.index) || 0;
  similarDetailOpen = true;
  renderSimilar();
});
document.querySelector("#similarDetail")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-similar-action]");
  if (!button) return;
  adoptSimilarCandidate(button.dataset.similarAction).catch(() => {});
});

function selectHit(index) {
  state.selectedHit = index;
  renderHits();
}
function requestTbDetail(h) {
  if (!h || h.type !== "TB" || !h.tbGuid || !h.entryId) return;
  if (h._tbDetail || h._tbDetailLoading) return;
  h._tbDetailLoading = true;
  const req = `tb-detail-${++tbDetailReqSeq}`;
  tbDetailPending.set(req, h);
  window.serapiHost.invokeEngineApi("termDetailReq", [req, { tbGuid: h.tbGuid, entryId: h.entryId }])
    .catch((err) => {
      h._tbDetailLoading = false;
      h._tbDetailError = String(err && err.message || err);
      if (hits[state.selectedHit] === h) renderHitDetail();
    });
}

function tbLanguageCards(h) {
  const d = h._tbDetail || {};
  const details = Array.isArray(d.languageDetails) ? d.languageDetails
    : (Array.isArray(d.languages) ? d.languages : []);
  let cards = details.filter((item) => item && (item.code || (item.terms && item.terms.length)));
  if (!tbDetailPrefs.languages && cards.length) {
    const pair = [String(d.sourceLang || ""), String(d.targetLang || "")].filter(Boolean);
    const filtered = cards.filter((item) => pair.includes(String(item.code || "")));
    cards = filtered.length ? filtered : cards.slice(0, 2);
  }
  return cards;
}

function tbDetailHtml(h) {
  if (!h || h.type !== "TB") return "";
  if (h._tbDetailError) return `<div class="detail-meta">术语详情读取失败：${esc(h._tbDetailError)}</div>`;
  if (!h._tbDetail) return h._tbDetailLoading ? '<div class="tb-detail-loading">正在读取术语详情…</div>' : "";
  const d = h._tbDetail;
  const cards = tbLanguageCards(h);
  // The detail endpoint's language picker can be reversed for JA->CHS; identify
  // the source/target languages by which language actually contains the hit terms.
  const codeForTerm = (text) => {
    const needle = String(text || "").trim();
    if (!needle) return "";
    const found = cards.find((card) => (card.terms || []).some((term) => String(term).trim() === needle));
    return found ? String(found.code || "") : "";
  };
  const sourceCode = codeForTerm(h.src) || String(d.sourceLang || "");
  const targetCode = codeForTerm(h.tgt) || String(d.targetLang || "");
  const roleFor = (code) => {
    if (String(code) === sourceCode) return "原文";
    if (String(code) === targetCode) return "译文";
    return "";
  };
  cards.sort((a, b) => {
    const rank = (card) => String(card.code || "") === sourceCode ? 0 : (String(card.code || "") === targetCode ? 1 : 2);
    return rank(a) - rank(b);
  });
  let html = '<div class="tb-detail">';
  for (const card of cards) {
    const terms = Array.isArray(card.terms) ? card.terms.filter(Boolean) : [];
    const definition = String(card.definition || "").trim();
    const examples = Array.isArray(card.examples) ? card.examples.filter(Boolean) : [];
    if (!terms.length && !definition && !examples.length) continue;
    const role = roleFor(card.code);
    html += `<div class="tb-lang"><div class="tb-lang-head"><b>${esc(card.code || "?")}</b>${role ? `<span class="tb-lang-role">${role}</span>` : ""}</div>`;
    if (terms.length && tbDetailPrefs.languages) {
      html += `<div class="tb-terms">${terms.map((term) => `<span class="tb-term">${esc(term)}</span>`).join("")}</div>`;
    }
    if (definition && tbDetailPrefs.definitions) {
      html += `<div class="tb-def"><b>定义</b>${esc(definition)}</div>`;
    }
    if (examples.length && tbDetailPrefs.examples) {
      html += `<div class="tb-example"><b>例句</b>${examples.map(esc).join(" / ")}</div>`;
    }
    html += "</div>";
  }
  if (cards.length && tbDetailPrefs.examples) {
    const hasExamples = cards.some((card) => (card.examples || []).some(Boolean));
    if (!hasExamples) {
      for (const [label, value] of [["原文例句", d.sourceExamples], ["译文例句", d.targetExamples]]) {
        const text = Array.isArray(value) ? value.filter(Boolean).join(" / ") : String(value || "");
        if (String(text || "").trim()) html += `<div class="tb-example"><b>${label}</b>${esc(text)}</div>`;
      }
    }
  }
  // Fallback: flat fields from the term-entry payload.
  if (!cards.length) {
    if (tbDetailPrefs.definitions) {
      for (const [label, value] of [["原文定义", d.sourceDefinition], ["译文定义", d.targetDefinition]]) {
        if (String(value || "").trim()) html += `<div class="tb-def"><b>${label}</b>${esc(value)}</div>`;
      }
    }
    if (tbDetailPrefs.examples) {
      for (const [label, value] of [["原文例句", d.sourceExamples], ["译文例句", d.targetExamples]]) {
        const text = Array.isArray(value) ? value.filter(Boolean).join(" / ") : String(value || "");
        if (String(text || "").trim()) html += `<div class="tb-example"><b>${label}</b>${esc(text)}</div>`;
      }
    }
  }
  html += "</div>";
  return html;
}

function diffTokens(text) {
  const value = String(text || "");
  if (!value) return [];
  try {
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      const segmenter = new Intl.Segmenter("ja", { granularity: "word" });
      const parts = Array.from(segmenter.segment(value), (item) => item.segment);
      if (parts.length <= 220) return parts;
    }
  } catch (_) {}
  return Array.from(value);
}

function lcsDiff(a, b) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { ops.push({ t: "equal", v: a[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ t: "del", v: a[i] }); i++; }
    else { ops.push({ t: "add", v: b[j] }); j++; }
  }
  while (i < n) { ops.push({ t: "del", v: a[i++] }); }
  while (j < m) { ops.push({ t: "add", v: b[j++] }); }
  return ops;
}

function diffPlainText(text) {
  return String(text || "")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\b(?:mq:[A-Za-z0-9:_-]+|mqrxt|mqch)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hitRateValue(hit) {
  const raw = hit && hit.rate;
  const value = parseFloat(String(raw == null ? "" : raw).replace(/[^0-9.]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

function tmDiffHtml(hit) {
  const seg = segments[state.current];
  if (!seg || !hit || hit.type !== "TM") return "";
  const current = diffPlainText(seg.src || "");
  const candidate = diffPlainText(hit.src || "");
  if (!current || !candidate) return "";
  // 100%+ is already "原文一致" from memoQ's perspective. Tag placeholder
  // notation must not create a fake diff; below 100% compare plain text too.
  if (hitRateValue(hit) >= 100 || current === candidate) return "";
  const ops = lcsDiff(diffTokens(current), diffTokens(candidate));
  if (!ops.some((op) => op.t !== "equal")) {
    return `<div class="tm-diff"><div class="tm-diff-head"><b>原文差异</b><span>与当前原文一致</span></div></div>`;
  }
  const currentHtml = ops.filter((op) => op.t !== "add").map((op) =>
    op.t === "del" ? `<span class="diff-add">${esc(op.v)}</span>` : `<span class="diff-equal">${esc(op.v)}</span>`).join("");
  const candidateHtml = ops.filter((op) => op.t !== "del").map((op) =>
    op.t === "add" ? `<span class="diff-del">${esc(op.v)}</span>` : `<span class="diff-equal">${esc(op.v)}</span>`).join("");
  return `<div class="tm-diff">
    <div class="tm-diff-head"><b>原文差异</b><span>当前 vs TM</span></div>
    <div class="diff-line"><b>当前</b>${currentHtml || "—"}</div>
    <div class="diff-line"><b>TM</b>${candidateHtml || "—"}</div>
    <div class="diff-legend"><span class="diff-add">当前独有</span><span class="diff-del">TM 独有</span></div>
  </div>`;
}

function renderHitDetail() {
  const h = hits[state.selectedHit];
  if (!h) { $("#hitDetail").innerHTML = ""; return; }
  const typeLabel = h.type === "TB" ? "术语" : (h.type === "AR" ? "AR 增强替换" : "TM 记忆");
  const detail = h.type === "TB" ? tbDetailHtml(h) : "";
  $("#hitDetail").innerHTML = `<div class="detail-title"><span class="detail-rate">${h.type === "TB" ? "TB" : (h.type === "AR" ? "AR" : h.rate)}</span><span>${typeLabel}</span>${hitTagBadge(h)}</div>
    <div class="detail-meta">${esc(h.meta)}</div>
    <div class="detail-segments"><div><span>原文</span><p>${esc(h.src)}</p></div><div><span>译文</span><p>${hitTargetPreview(h)}</p></div></div>
    ${h.type === "TM" ? tmDiffHtml(h) : ""}
    ${detail}
    <div class="detail-actions"><b>双击插入</b><span>·</span><span>Ctrl+数字快捷插入</span>${h.type === "TB" && h.tbGuid && h.entryId ? `<span class="spacer"></span><span>右键编辑/删除</span>` : ""}</div>`;
  if (h.type === "TB" && h.tbGuid && h.entryId) requestTbDetail(h);
}

let savedTargetRange = null;

function targetElementOf(node) {
  if (!node) return null;
  const el = node.nodeType === 3 ? node.parentElement : node;
  return el && el.closest ? el.closest(".target-text") : null;
}

function targetTextElements() {
  return Array.from(document.querySelectorAll("#codePane .code-row:not(.source-only) .target-text"));
}

function selectAllTargetText() {
  const lines = targetTextElements();
  if (!lines.length) return false;
  const first = lines[0];
  const last = lines[lines.length - 1];
  const range = document.createRange();
  range.setStart(first, 0);
  range.setEnd(last, last.childNodes.length);
  const sel = window.getSelection();
  if (!sel) return false;
  first.focus();
  sel.removeAllRanges();
  sel.addRange(range);
  savedTargetRange = range.cloneRange();
  document.body.classList.add("target-select-all");
  return true;
}

function selectionCoversAllTargets() {
  const lines = targetTextElements();
  if (!lines.length) return false;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  const last = lines[lines.length - 1];
  return range.startContainer === lines[0] && range.startOffset === 0
    && range.endContainer === last && range.endOffset === last.childNodes.length;
}

function clearAllTargetText() {
  const seg = segments[state.current];
  if (!seg) return false;
  document.body.classList.remove("target-select-all");
  seg.tgtRuns = [[]];
  seg.tgtLines = [""];
  seg.tgt = "";
  state.currentLine = 0;
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  pendingRowStatus.delete(String(seg.key));
  saveDraftSoon(seg);
  renderEditor(seg);
  const first = targetTextElements()[0];
  if (first) {
    first.focus();
    const range = document.createRange();
    range.selectNodeContents(first);
    range.collapse(true);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
  $("#statusNote").textContent = "草稿 · 已清空译文";
  $("#targetState").textContent = "草稿";
  return true;
}

function markTargetLine(rowEl) {
  if (!rowEl) return;
  $$("#codePane .code-row.current").forEach((row) => row.classList.remove("current"));
  rowEl.classList.add("current");
  state.currentLine = Math.max(0, Number(rowEl.dataset.line) || 0);
}

function rememberTargetSelection() {
  const selection = window.getSelection && window.getSelection();
  if (!selection || !selection.rangeCount) return;
  const range = selection.getRangeAt(0);
  const target = targetElementOf(range.startContainer);
  if (!target) return;
  savedTargetRange = range.cloneRange();
  markTargetLine(target.closest(".code-row"));
}

document.addEventListener("selectionchange", () => {
  const t0 = PERF_ON ? performance.now() : 0;
  rememberTargetSelection();
  if (document.body.classList.contains("target-select-all") && !selectionCoversAllTargets()) {
    document.body.classList.remove("target-select-all");
  }
  if (PERF_ON) perfAdd("selectionTarget", performance.now() - t0);
});
document.addEventListener("pointerdown", () => {
  document.body.classList.remove("target-select-all");
  const t0 = PERF_ON ? performance.now() : 0;
  rememberTargetSelection();
  if (PERF_ON) perfAdd("selectionPointer", performance.now() - t0);
}, true);

function targetElementForRange(range) {
  if (!range) return null;
  return targetElementOf(range.startContainer) || targetElementOf(range.endContainer);
}

function activeTargetText() {
  const selection = window.getSelection && window.getSelection();
  if (selection && selection.rangeCount) {
    const target = targetElementForRange(selection.getRangeAt(0));
    if (target) return target;
  }
  const active = document.activeElement;
  if (active && active.closest) {
    const target = active.closest(".target-text");
    if (target) return target;
  }
  const savedTarget = targetElementForRange(savedTargetRange);
  if (savedTarget && savedTarget.isConnected) return savedTarget;
  return document.querySelector("#codePane .code-row.current .target-text")
    || document.querySelector("#codePane .target-text");
}

function insertTextAtTarget(text) {
  let el = activeTargetText();
  if (!el) return false;
  const seg = segments[state.current];
  const savedEl = targetElementForRange(savedTargetRange);
  let range = null;
  if (savedEl && savedEl.isConnected) {
    el = savedEl;
    range = savedTargetRange.cloneRange();
  }
  el.focus();
  const sel = window.getSelection();
  if (range && el.contains(range.commonAncestorContainer)) {
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand("insertText", false, text);
    rememberTargetSelection();
  } else if (sel && sel.rangeCount && el.contains(sel.anchorNode)) {
    document.execCommand("insertText", false, text);
    rememberTargetSelection();
  } else {
    range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand("insertText", false, text);
    rememberTargetSelection();
  }
  if (seg) {
    seg.tgtLines = draftLinesFromDom();
    seg.tgt = seg.tgtLines.join(" ");
    seg._dirty = true;
    seg._userEdited = true;
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    saveDraftSoon(seg);
  }
  $("#statusNote").textContent = "草稿 · 有未保存修改";
  $("#targetState").textContent = "草稿";
  if (autosaveNote()) autosaveNote().textContent = "草稿保存中…";
  return true;
}

function hitTagStats(hit) {
  const tokens = hit && Array.isArray(hit.tgtTokens) ? hit.tgtTokens : [];
  let tags = 0;
  let newlines = 0;
  for (const token of tokens) {
    if (!token) continue;
    if (token.t === "newline") { newlines += 1; continue; }
    if (token.t !== "tag") continue;
    const name = String(token.name || (token.attrs && token.attrs.name) || "");
    const display = String(token.display || (token.attrs && token.attrs.displayText) || "");
    if (isNewlineTag(name, display)) newlines += 1;
    else tags += 1;
  }
  return { tags, newlines };
}

function hitTagBadge(hit) {
  const stats = hitTagStats(hit);
  if (!stats.tags && !stats.newlines) return "";
  const bits = [];
  if (stats.tags) bits.push(`Tag ×${stats.tags}`);
  if (stats.newlines) bits.push(`换行 ×${stats.newlines}`);
  return `<span class="hit-tag-badge" title="该命中带 Tag；插入时按当前原文映射">${bits.join(" · ")}</span>`;
}

function hitTokenLabel(token) {
  const display = token.display;
  return String((display && display.text) || (typeof display === "string" ? display : "")
    || token.label || token.name || (token.attrs && token.attrs.name) || "tag");
}

function hitTargetPreview(hit) {
  const tokens = hit && Array.isArray(hit.tgtTokens) ? hit.tgtTokens : [];
  if (!tokens.length) return esc(hit && hit.tgt || "");
  return tokens.map((token) => {
    if (!token) return "";
    if (token.t === "text") return esc(token.v || "");
    if (token.t === "newline") return '<span class="tm-newline">↵</span>';
    if (token.t === "tag") {
      const label = hitTokenLabel(token);
      const name = String(token.name || (token.attrs && token.attrs.name) || "");
      const display = String(token.display || (token.attrs && token.attrs.displayText) || "");
      return isNewlineTag(name, display)
        ? '<span class="tm-newline">↵</span>'
        : `<span class="tm-tag-preview" title="${esc(name || label)}">${esc(label)}</span>`;
    }
    return "";
  }).join("");
}

function mapHitTokensToSource(seg, tokens) {
  const pool = [];
  for (const line of runsFor(seg, "src")) {
    for (const run of line) {
      if (run && run.t === "tag" && run.token) pool.push(run.token);
    }
  }
  const bySig = new Map();
  for (const tag of pool) {
    const sig = tagSignature(tag);
    if (!bySig.has(sig)) bySig.set(sig, []);
    bySig.get(sig).push(tag);
  }
  const used = new Map();
  const out = [];
  let dropped = 0;
  for (const token of tokens || []) {
    if (!token) continue;
    if (token.t === "text") {
      if (token.v) out.push({ t: "text", v: String(token.v) });
      continue;
    }
    if (token.t === "newline") { out.push({ t: "newline" }); continue; }
    if (token.t !== "tag") continue;
    const name = String(token.name || (token.attrs && token.attrs.name) || "");
    const display = String(token.display || (token.attrs && token.attrs.displayText) || "");
    if (isNewlineTag(name, display)) { out.push({ t: "newline" }); continue; }
    const sig = tagSignature(token);
    const candidates = bySig.get(sig) || [];
    const index = used.get(sig) || 0;
    const sourceTag = candidates[index];
    if (!sourceTag) { dropped += 1; continue; }
    used.set(sig, index + 1);
    out.push({ t: "tag", label: hitTokenLabel(token), name, token: sourceTag });
  }
  return { tokens: out, dropped };
}

function insertHtmlAtTarget(html) {
  let el = activeTargetText();
  if (!el) return false;
  const seg = segments[state.current];
  const savedEl = targetElementForRange(savedTargetRange);
  let range = null;
  if (savedEl && savedEl.isConnected) {
    el = savedEl;
    range = savedTargetRange.cloneRange();
  }
  el.focus();
  const sel = window.getSelection();
  if (range && el.contains(range.commonAncestorContainer)) {
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand("insertHTML", false, html);
    rememberTargetSelection();
  } else if (sel && sel.rangeCount && el.contains(sel.anchorNode)) {
    document.execCommand("insertHTML", false, html);
    rememberTargetSelection();
  } else {
    range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand("insertHTML", false, html);
    rememberTargetSelection();
  }
  if (seg) {
    seg.tgtRuns = tokensToRuns(buildTargetTokensFromDom());
    seg.tgtLines = draftLinesFromDom();
    seg.tgt = seg.tgtLines.join(" ");
    seg._dirty = true;
    seg._userEdited = true;
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    saveDraftSoon(seg);
  }
  $("#statusNote").textContent = "草稿 · 有未保存修改";
  $("#targetState").textContent = "草稿";
  if (autosaveNote()) autosaveNote().textContent = "草稿保存中…";
  return true;
}

function insertTokensAtTarget(tokens) {
  const seg = segments[state.current];
  if (!seg) return false;
  const lines = tokensToRuns(tokens);
  const hasNewline = lines.length > 1;
  if (!hasNewline) {
    const line = lines[0] || [];
    const html = line.map((run) => run.t === "tag"
      ? renderTagPill(run)
      : esc(run.v || "")).join("");
    return insertHtmlAtTarget(html);
  }
  // Multi-line TM (newline Tag) cannot be represented inside one target cell.
  // Replace the target with the full mapped line structure; the normal save
  // path will reuse the current source's newline tags.
  seg.tgtRuns = lines;
  seg.tgtLines = lines.map((line) => line.filter((run) => run.t === "text")
    .map((run) => run.v).join(""));
  seg.tgt = seg.tgtLines.join(" ");
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  pendingRowStatus.delete(String(seg.key));
  saveDraftSoon(seg);
  renderEditor(seg);
  $("#statusNote").textContent = "草稿 · 已插入含换行 Tag 的 TM（覆盖整段）";
  $("#targetState").textContent = "草稿";
  if (autosaveNote()) autosaveNote().textContent = "草稿保存中…";
  return true;
}

function insertPlainTextAtTarget(text) {
  const clean = String(text || "").replace(/\r\n?/g, "\n");
  if (!clean) return false;
  if (!targetTextElements().length) return false;
  // If the user selected the whole target, a paste replaces it; otherwise
  // insert at the caret and turn pasted line breaks into real target rows.
  if (selectionCoversAllTargets()) clearAllTargetText();
  const lines = clean.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    if (i > 0) insertTargetLineBreak(activeTargetText());
    if (lines[i]) insertTextAtTarget(lines[i]);
  }
  $("#statusNote").textContent = "草稿 · 已粘贴纯文本";
  $("#targetState").textContent = "草稿";
  return true;
}

document.querySelector("#codePane")?.addEventListener("paste", (event) => {
  const target = targetElementOf(event.target);
  if (!target) return;
  event.preventDefault();
  const text = event.clipboardData && event.clipboardData.getData
    ? event.clipboardData.getData("text/plain") : "";
  if (text) insertPlainTextAtTarget(text);
}, true);

function stripHitTagMarkers(text) {
  return String(text || "").replace(/\[[^\[\]]{1,48}\]/g, "");
}

function insertHit(index) {
  const h = visibleHits()[index];
  if (!h) { toast("没有可插入的命中"); return; }
  const seg = segments[state.current];
  if (h.type === "TM" && seg && Array.isArray(h.tgtTokens) && h.tgtTokens.length) {
    const stats = hitTagStats(h);
    if (stats.tags || stats.newlines) {
      const mapped = mapHitTokensToSource(seg, h.tgtTokens);
      const keptTags = mapped.tokens.filter((t) => t.t === "tag" || t.t === "newline").length;
      if (!keptTags || mapped.dropped) {
        toast(`该 TM 含 ${stats.tags} 个 Tag（换行 ${stats.newlines} 个），当前原文没有全部对应，未插入（避免丢 Tag）`);
        return;
      }
      if (!insertTokensAtTarget(mapped.tokens)) { toast("请先点进译文行"); return; }
      toast(`已插入 TM（${stats.tags} 个 Tag${stats.newlines ? `，含 ${stats.newlines} 个换行` : ""}）`);
      return;
    }
  }
  // Plain TM/TB: keep the old text insertion path (no tags to map).
  const text = h.type === "TM"
    ? String(h.tgtPlain || stripHitTagMarkers(h.tgt || "")).trim()
    : String(h.tgt || "");
  if (!text) { toast("该命中没有译文"); return; }
  if (!insertTextAtTarget(text)) { toast("请先点进译文行"); return; }
  toast(`已插入 ${h.type === "TB" ? "术语" : "TM"} 命中`);
}

function currentLookupWord() {
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed) {
    const text = String(sel.toString() || "").trim();
    if (text && text.length <= 40) return text;
  }
  const active = document.activeElement;
  if (!active || !active.classList || !active.classList.contains("target-text")) return "";
  if (!sel || !sel.rangeCount) return "";
  const range = sel.getRangeAt(0).cloneRange();
  const node = range.startContainer;
  const offset = range.startOffset;
  if (node.nodeType !== 3) return "";
  const text = String(node.textContent || "");
  const isWord = (ch) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ーA-Za-z0-9_]/u.test(ch);
  let start = offset;
  let end = offset;
  while (start > 0 && isWord(text[start - 1])) start -= 1;
  while (end < text.length && isWord(text[end])) end += 1;
  return text.slice(start, end).trim();
}

function lookupCurrentWord() {
  const word = currentLookupWord();
  if (!word) { toast("请先选中要查的词，或在译文里放置光标"); return; }
  lookupSelectedWord(word);
}

function openAssetCapture(editEntry) {
  const overlay = document.querySelector("#assetCaptureOverlay");
  if (!overlay) return;
  assetEditTerm = editEntry ? String(editEntry.term || "") : null;
  const seg = segments[state.current];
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
  const entries = localPersonalEntries();
  const item = entries.find((entry) => String(entry.term || "") === String(term || ""));
  if (!item) return false;
  if (patch.newTerm && patch.newTerm !== item.term) item.term = patch.newTerm;
  if (patch.reading !== undefined) item.reading = String(patch.reading || "");
  if (patch.tags !== undefined) item.tags = String(patch.tags || "");
  if (patch.status !== undefined) item.status = String(patch.status || "验证中");
  if (patch.example !== undefined) item.example = String(patch.example || "");
  item.translations = item.translations || [];
  if (patch.translation !== undefined) {
    if (!item.translations.length) item.translations.push({ text: String(patch.translation), note: "" });
    else item.translations[0].text = String(patch.translation);
  }
  if (patch.note !== undefined && item.translations.length) item.translations[0].note = String(patch.note || "");
  try { localStorage.setItem(PERSONAL_KEY, JSON.stringify(entries)); return true; } catch (_) { return false; }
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
    if (!document.querySelector("#assetsPanelOverlay").hidden) renderAssetsPanel();
    toast("个人词条已更新");
    return;
  }
  if (!saveLocalPersonal({ term, translation, reading, note, tags, status, example })) {
    toast("个人词库保存失败");
    return;
  }
  if (host && host.sidecar) {
    host.sidecar.call("dictionary.add", { term, translation, reading, note }).catch(() => {});
  }
  document.querySelector("#assetCaptureOverlay").hidden = true;
  if (!document.querySelector("#assetsPanelOverlay").hidden) renderAssetsPanel();
  toast("已加入个人词库（本机）");
}

let termReqSeq = 0;
let termPending = null;
let termQuickContext = null;
let termEditing = null;

function nextTermReq() {
  termReqSeq += 1;
  return "term-" + termReqSeq;
}

// Chromium has one document Selection, so the source selection disappears as
// soon as the user selects the target (or vice versa). Remember the last
// non-empty selection from each pane independently; Ctrl+E can then fill both
// term boxes even though the two selections cannot coexist visually.
const paneSelectionMemory = { source: "", target: "" };
const paneSelectionRanges = { source: null, target: null };
const paneHighlightNames = { source: "serapi-source-memory", target: "serapi-target-memory" };

function setPaneSelectionHighlight(kind, range) {
  paneSelectionRanges[kind] = range ? range.cloneRange() : null;
  try {
    if (!window.CSS || !CSS.highlights || typeof Highlight !== "function") return;
    if (!range) { CSS.highlights.delete(paneHighlightNames[kind]); return; }
    CSS.highlights.set(paneHighlightNames[kind], new Highlight(range.cloneRange()));
  } catch (_) {}
}

function clearPaneSelectionHighlights() {
  paneSelectionRanges.source = null;
  paneSelectionRanges.target = null;
  try {
    if (!window.CSS || !CSS.highlights) return;
    CSS.highlights.delete(paneHighlightNames.source);
    CSS.highlights.delete(paneHighlightNames.target);
  } catch (_) {}
}

function capturePaneSelectionRange(selector) {
  const selection = window.getSelection && window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  const node = range.commonAncestorContainer;
  const el = node && (node.nodeType === 3 ? node.parentElement : node);
  if (!el || !el.closest || !el.closest(selector)) return null;
  return range.cloneRange();
}

function selectedTextIn(selector) {
  const selection = window.getSelection && window.getSelection();
  if (!selection || selection.rangeCount === 0) return "";
  const text = String(selection.toString() || "").trim();
  if (!text) return "";
  let node = selection.anchorNode;
  if (node && node.nodeType === 3) node = node.parentElement;
  if (node && node.closest && node.closest(selector)) return text;
  return "";
}

function rememberPaneSelections() {
  const source = selectedTextIn(".source-text");
  const target = selectedTextIn(".target-text");
  if (source) {
    paneSelectionMemory.source = source.slice(0, 240);
    setPaneSelectionHighlight("source", capturePaneSelectionRange(".source-text"));
  }
  if (target) {
    paneSelectionMemory.target = target.slice(0, 240);
    setPaneSelectionHighlight("target", capturePaneSelectionRange(".target-text"));
  }
}
document.addEventListener("selectionchange", () => {
  const t0 = PERF_ON ? performance.now() : 0;
  rememberPaneSelections();
  if (PERF_ON) perfAdd("selectionPanes", performance.now() - t0);
});

function setTermStatus(text, error) {
  const el = document.querySelector("#termStatus");
  if (!el) return;
  el.textContent = String(text || "");
  el.classList.toggle("error", !!error);
}

function closeTermEditor() {
  const overlay = document.querySelector("#termOverlay");
  if (overlay) overlay.hidden = true;
  termPending = null;
  termQuickContext = null;
  termEditing = null;
}

function setTermMode(editing) {
  const title = document.querySelector("#termTitle");
  const submit = document.querySelector("#termSubmit");
  const base = document.querySelector("#termBase");
  if (title) title.textContent = editing ? "编辑术语" : "添加术语";
  if (submit) submit.textContent = editing ? "保存修改" : "添加到术语库";
  if (base) base.disabled = !!editing;
}

async function openTermEdit(tbGuid, entryId, fallback) {
  const overlay = document.querySelector("#termOverlay");
  if (!overlay || !tbGuid || entryId === undefined || entryId === null || entryId === "") {
    toast("缺少术语条目信息，无法编辑");
    return;
  }
  overlay.hidden = false;
  termEditing = { tbGuid: String(tbGuid), entryId: String(entryId), readOnly: false };
  setTermMode(true);
  const select = document.querySelector("#termBase");
  if (select) select.innerHTML = `<option value="${esc(String(tbGuid))}">${esc((fallback && fallback.meta) || "术语库")}</option>`;
  document.querySelector("#termSource").value = String(fallback && fallback.src || "");
  document.querySelector("#termTarget").value = String(fallback && fallback.tgt || "");
  for (const id of ["#termSourceDef", "#termTargetDef", "#termSourceExample", "#termTargetExample"]) {
    const el = document.querySelector(id);
    if (el) el.value = "";
  }
  setTermStatus("正在读取术语条目…");
  const req = nextTermReq();
  termPending = { kind: "entry", req, tbGuid: String(tbGuid), entryId: String(entryId) };
  try {
    const reply = await window.serapiHost.invokeEngineApi("termEntryReq", [req, {
      tbGuid: String(tbGuid), entryId: String(entryId),
    }]);
    if (!reply || !reply.ok) setTermStatus("读取术语条目失败", true);
  } catch (err) {
    setTermStatus("读取术语条目失败：" + String(err && err.message || err), true);
  }
}

function renderTermBases(items, selected) {
  const select = document.querySelector("#termBase");
  if (!select) return;
  const list = Array.isArray(items) ? items : [];
  select.innerHTML = list.map((item) => {
    const label = String(item.name || item.guid || "");
    const readonly = item.readOnly ? "（只读）" : "";
    return `<option value="${esc(item.guid || "")}">${esc(label + readonly)}</option>`;
  }).join("");
  if (selected) select.value = String(selected);
  if (!list.length) setTermStatus("没有可用的 memoQ 术语库", true);
}

async function openTermEditor() {
  const overlay = document.querySelector("#termOverlay");
  if (!overlay) return;
  const source = selectedTextIn(".source-text") || paneSelectionMemory.source;
  const target = selectedTextIn(".target-text") || paneSelectionMemory.target;
  document.querySelector("#termSource").value = source;
  document.querySelector("#termTarget").value = target;
  for (const id of ["#termSourceDef", "#termTargetDef", "#termSourceExample", "#termTargetExample"]) {
    const el = document.querySelector(id);
    if (el) el.value = "";
  }
  termEditing = null;
  setTermMode(false);
  const select = document.querySelector("#termBase");
  if (select) { select.disabled = false; select.innerHTML = '<option value="">正在读取术语库…</option>'; }
  setTermStatus("正在读取当前项目的术语库…");
  overlay.hidden = false;
  const req = nextTermReq();
  termPending = { kind: "context", req };
  try {
    const reply = await window.serapiHost.invokeEngineApi("termContextReq", [req]);
    if (!reply || !reply.ok) setTermStatus("读取术语库失败：" + String(reply && (reply.error || reply.value && reply.value.err) || "unknown"), true);
  } catch (err) {
    setTermStatus("读取术语库失败：" + String(err && err.message || err), true);
  }
  document.querySelector("#termSource")?.focus();
}

async function submitTermAdd() {
  const source = String((document.querySelector("#termSource") || {}).value || "").trim();
  const target = String((document.querySelector("#termTarget") || {}).value || "").trim();
  const tbGuid = String((document.querySelector("#termBase") || {}).value || "").trim();
  if (!source || !target) { setTermStatus("原文术语和译文术语都需要填写", true); return; }
  if (!tbGuid) { setTermStatus("请选择目标术语库", true); return; }
  const params = {
    source, target, tbGuid,
    sourceDefinition: String((document.querySelector("#termSourceDef") || {}).value || "").trim(),
    targetDefinition: String((document.querySelector("#termTargetDef") || {}).value || "").trim(),
    sourceExample: String((document.querySelector("#termSourceExample") || {}).value || "").trim(),
    targetExample: String((document.querySelector("#termTargetExample") || {}).value || "").trim(),
  };
  const req = nextTermReq();
  if (termEditing) {
    termPending = { kind: "edit", req };
    setTermStatus("正在保存术语修改…");
    try {
      const reply = await window.serapiHost.invokeEngineApi("termEditReq", [req, {
        tbGuid: termEditing.tbGuid, entryId: termEditing.entryId,
        source: params.source, target: params.target,
        sourceDefinition: params.sourceDefinition, targetDefinition: params.targetDefinition,
        sourceExample: params.sourceExample, targetExample: params.targetExample,
      }]);
      if (!reply || !reply.ok) {
        setTermStatus("保存失败：" + String(reply && (reply.error || reply.value && reply.value.err) || "unknown"), true);
        termPending = null;
      }
    } catch (err) {
      setTermStatus("保存失败：" + String(err && err.message || err), true);
      termPending = null;
    }
    return;
  }
  termPending = { kind: "add", req };
  setTermStatus("正在写入 memoQ 术语库…");
  try {
    const reply = await window.serapiHost.invokeEngineApi("termAddReq", [req, params]);
    if (!reply || !reply.ok) {
      setTermStatus("添加失败：" + String(reply && (reply.error || reply.value && reply.value.err) || "unknown"), true);
      termPending = null;
    }
  } catch (err) {
    setTermStatus("添加失败：" + String(err && err.message || err), true);
    termPending = null;
  }
}

async function quickAddTerm() {
  const source = selectedTextIn(".source-text");
  const target = selectedTextIn(".target-text");
  if (!source || !target) {
    toast("Ctrl+Q：请分别在原文和译文里选中术语");
    return;
  }
  const req = nextTermReq();
  const memory = readQuickTermMemory();
  termQuickContext = { req, source, target };
  try {
    const reply = await window.serapiHost.invokeEngineApi("termQuickAddReq", [req, { source, target, tbGuid: memory ? memory.guid : "" }]);
    if (!reply || !reply.ok) toast("快速添加术语失败：" + String(reply && (reply.error || reply.value && reply.value.err) || "unknown"));
  } catch (err) {
    toast("快速添加术语失败：" + String(err && err.message || err));
  }
}

async function handleTermEvent(event) {
  const data = event.data || {};
  if (event.type === "term-context") {
    if (!termPending || termPending.kind !== "context" || String(termPending.req) !== String(data.req)) return;
    renderTermBases(data.items || [], data.selected || "");
    setTermStatus("选择术语库后点击添加。");
    return;
  }
  if (event.type === "term-pick-tb") {
    const items = Array.isArray(data.items) ? data.items : [];
    if (!items.length) { toast("没有可用的术语库"); return; }
    const picked = String(data.selected || "").trim() || String(items[0].guid || "");
    const pickedItem = items.find((item) => String(item.guid || "") === picked) || items[0];
    rememberQuickTerm(picked, pickedItem && pickedItem.name);
    const source = String(data.source || (termQuickContext && termQuickContext.source) || "");
    const target = String(data.target || (termQuickContext && termQuickContext.target) || "");
    const req = nextTermReq();
    window.serapiHost.invokeEngineApi("termQuickAddReq", [req, { source, target, tbGuid: picked }])
      .catch((err) => toast("快速添加术语失败：" + String(err && err.message || err)));
    return;
  }
  if (event.type === "term-detail" || event.type === "term-entry") {
    const detailHit = tbDetailPending.get(String(data.req));
    if (detailHit) {
      tbDetailPending.delete(String(data.req));
      detailHit._tbDetailLoading = false;
      if (data.ok === false || data.err) detailHit._tbDetailError = String(data.err || "读取失败");
      else detailHit._tbDetail = data;
      if (hits[state.selectedHit] === detailHit) renderHitDetail();
      return;
    }
    if (!termPending || termPending.kind !== "entry" || String(termPending.req) !== String(data.req)) return;
    // New-editor term-entry events are successful payloads without an explicit
    // ok flag; only emit failure when an err is present or ok is false.
    if (data.ok === false || data.err) {
      setTermStatus("读取术语条目失败：" + String(data.err || "memoQ 拒绝"), true);
      return;
    }
    if (data.tbGuid) termEditing.tbGuid = String(data.tbGuid);
    if (data.entryId !== undefined) termEditing.entryId = String(data.entryId);
    termEditing.readOnly = !!data.readOnly;
    document.querySelector("#termSource").value = String(data.source || "");
    document.querySelector("#termTarget").value = String(data.target || "");
    document.querySelector("#termSourceDef").value = String(data.sourceDefinition || "");
    document.querySelector("#termTargetDef").value = String(data.targetDefinition || "");
    document.querySelector("#termSourceExample").value = String(data.sourceExample || "");
    document.querySelector("#termTargetExample").value = String(data.targetExample || "");
    const submit = document.querySelector("#termSubmit");
    if (submit) submit.disabled = !!data.readOnly;
    setTermStatus(data.readOnly ? "该术语库为只读，无法保存" : "修改后点击保存。", !!data.readOnly);
    return;
  }
  if (event.type === "term-edit-result") {
    if (!termPending || termPending.kind !== "edit" || String(termPending.req) !== String(data.req)) return;
    if (data.ok) {
      closeTermEditor();
      toast("术语修改已保存");
      refreshWorkspaceFromEngine();
    } else {
      setTermStatus("保存失败：" + String(data.err || "memoQ 拒绝"), true);
      termPending = null;
    }
    return;
  }
  if (event.type === "term-add-result") {
    if (!termPending || termPending.kind !== "add" || String(termPending.req) !== String(data.req)) return;
    if (data.ok) {
      const select = document.querySelector("#termBase");
      const option = select && select.selectedOptions && select.selectedOptions[0];
      rememberQuickTerm(select && select.value, option ? option.textContent.replace(/（只读）$/, "") : "");
      closeTermEditor();
      toast("术语已写入 memoQ 术语库");
      refreshWorkspaceFromEngine();
    } else {
      setTermStatus("添加失败：" + String(data.err || "memoQ 拒绝添加"), true);
      termPending = null;
    }
    return;
  }
  if (event.type === "term-quick-result") {
    if (data.ok) toast("术语已添加到 memoQ" + (data.tbName ? "：" + data.tbName : ""));
    else toast("添加术语失败：" + String(data.err || "unknown"));
    return;
  }
  if (event.type === "term-quick-err") {
    toast("添加术语失败：" + String(data.err || "unknown"));
  }
  if (event.type === "term-delete") {
    if (!termDeletePending || String(termDeletePending.req) !== String(data.req)) return;
    const hit = termDeletePending.hit;
    termDeletePending = null;
    if (data.ok) {
      hits = hits.filter((item) => !(item.type === "TB" && hit && item.tbGuid === hit.tbGuid && String(item.entryId) === String(hit.entryId)));
      if (state.selectedHit >= hits.length) state.selectedHit = Math.max(0, hits.length - 1);
      renderHits();
      scheduleTermHighlights();
      toast("术语条目已删除");
      const seg = segments[state.current];
      if (seg) {
        try { await window.serapiHost.invokeEngineApi("refreshRowCacheByRow", [seg.no]); } catch (_) {}
        loadHitsForSegment(seg, state.current);
      }
    } else {
      toast("删除失败：" + String(data.err || "memoQ 拒绝"));
    }
  }
}

async function openFindReplace() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) { toast("Engine 未就绪"); return; }
  const reply = await host.invokeEngineApi("openFindReplace", []);
  if (reply && reply.ok) {
    host.showEngine();
    toast("已打开 memoQ 查找替换");
  } else {
    toast("查找替换不可用：" + String((reply && (reply.error || (reply.value && reply.value.err))) || "未知错误"));
  }
}

let jumpBusy = false;
let documentRowTotal = 0;

function renderJumpPopover() {
  const seg = segments[state.current];
  const total = documentRowTotal || segments.length;
  const current = document.querySelector("#jumpCurrent");
  const totalEl = document.querySelector("#jumpTotal");
  const inline = document.querySelector("#jumpTotalInline");
  if (current) current.textContent = seg ? String(seg.no) : "—";
  if (totalEl) totalEl.textContent = String(total);
  if (inline) inline.textContent = String(total);
  const presets = document.querySelector("#jumpPresets");
  if (presets) {
    const picks = segments.slice(0, 8).map((item) => item.no);
    presets.innerHTML = picks.map((no) => `<button type="button" data-jump-preset="${no}">${no}</button>`).join("");
    presets.querySelectorAll("[data-jump-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.querySelector("#jumpInput");
        if (input) { input.value = btn.dataset.jumpPreset; input.focus(); }
      });
    });
  }
}

function closeJumpDialog() {
  const popover = document.querySelector("#jumpPopover");
  if (popover) popover.hidden = true;
}

function openJumpDialog() {
  const popover = document.querySelector("#jumpPopover");
  const input = document.querySelector("#jumpInput");
  if (!popover || !input) return;
  renderJumpPopover();
  popover.hidden = false;
  input.value = "";
  input.focus();
  input.select();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

async function performJumpToSegment() {
  const input = document.querySelector("#jumpInput");
  const target = Number(String(input ? input.value : "").trim());
  if (!Number.isFinite(target) || target < 1) { toast("请输入有效段号"); return; }
  jumpBusy = true;
  workspaceEpoch += 1;
  engineRefreshQuietUntil = Date.now() + 15000;
  try {
    closeJumpDialog();
    const loaded = segments.find((item) => Number(item.no) === target);
    const host = window.serapiHost;
    if (!host || !host.invokeEngineApi) { toast("Engine 未就绪"); return; }
    const max = documentRowTotal || segments.length;
    if (max && target > max) { toast(`段号超出范围（共 ${max} 段）`); return; }
    if (filterIsActive && filterHits.indexOf(target) < 0) {
      toast(`第 ${target} 段不在当前筛选结果中，先清除筛选再跳行`);
      return;
    }
    if (virtualRowsEnabled) {
      await loadVirtualBlock(target).catch(() => {});
      const index = Math.max(0, Math.min(segments.length - 1, target - 1));
      state.current = index;
      renderSegmentList();
      renderContext();
      renderEditor(segments[index]);
      renderQA();
      renderHits();
      loadSegmentDetail(index);
      jumpLockTarget = target;
      jumpLockUntil = Infinity;
      const row = document.querySelector(`#segList .seg[data-no="${target}"]`);
      if (row) row.scrollIntoView({ block: "center", behavior: "auto" });
      toast(`已定位到第 ${target} 段`);
      return;
    }
    // Primary path: Engine loads the target window and returns the rows in the
    // same call. Applying that snapshot atomically avoids the stale-window race
    // where an old row (often row 1) replaced the target row.
    const jumped = await withTimeout(host.invokeEngineApi("jumpToRows", [target]), 12000).catch(() => null);
    const payload = jumped && jumped.ok ? jumped.value : null;
    if (payload && payload.ok && Array.isArray(payload.rows) && payload.rows.length) {
      documentRowTotal = Number(payload.total) || documentRowTotal;
      const normalized = await host.sidecar.call("workspace.normalize", {
        rows: payload.rows,
        project: { name: "memoQ", file: "", languages: "", progress: null },
      }).catch(() => null);
      if (normalized && normalized.ok && normalized.result) {
        applySnapshot(normalized.result);
        updateDataSource();
        const idx = segments.findIndex((item) => Number(item.no) === target);
        if (idx >= 0) {
          state.current = idx;
          renderSegmentList();
          renderContext();
          renderEditor(segments[idx]);
          renderQA();
          renderHits();
          selectSegment(target);
          jumpLockTarget = target;
          jumpLockUntil = Infinity;
          toast(`已定位到第 ${target} 段`);
          return;
        }
      }
    }
    // Older Engine bridge fallback: jump then force a fresh snapshot.
    const oldJump = await withTimeout(host.invokeEngineApi("jumpToRow", [target]), 8000).catch(() => null);
    if (!oldJump || !oldJump.ok) {
      toast("跳转失败：" + String((payload && payload.err) || (oldJump && (oldJump.error || (oldJump.value && oldJump.value.err))) || "Engine 未响应").slice(0, 100));
      return;
    }
    await host.invokeEngineApi("activateRow", [target]).catch(() => {});
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await sleep(400);
      await refreshWorkspaceFromEngine(true);
      const idx = segments.findIndex((item) => Number(item.no) === target);
      if (idx >= 0) {
        state.current = idx;
        renderSegmentList();
        renderEditor(segments[idx]);
        selectSegment(target);
        jumpLockTarget = target;
        jumpLockUntil = Infinity;
        toast(`已定位到第 ${target} 段`);
        return;
      }
    }
    toast(`已跳到第 ${target} 段，但段列表尚未返回该段`);
  } catch (err) {
    toast("跳转失败：" + String((err && err.message) || err).slice(0, 100));
  } finally {
    jumpBusy = false;
  }
}
function clearQaFocusHighlight() {
  try {
    if (window.CSS && CSS.highlights) CSS.highlights.delete("qa-focus");
  } catch (_) {}
  document.querySelectorAll("#codePane .code-row.qa-focus, #codePane .code-row.qa-row").forEach((row) => {
    row.classList.remove("qa-focus", "qa-row");
  });
}

function rangesForQaMatch(root, needle) {
  const query = String(needle || "");
  if (!root || !query) return [];
  const nodes = [];
  let joined = "";
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (parent && parent.closest(".tag-pill")) return NodeFilter.FILTER_REJECT;
      return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  while (walker.nextNode()) {
    const node = walker.currentNode;
    nodes.push({ node, start: joined.length });
    joined += String(node.nodeValue || "");
  }
  let at = joined.indexOf(query);
  if (at < 0) at = joined.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  if (at < 0) return [];
  const end = at + query.length;
  const ranges = [];
  for (const entry of nodes) {
    const nodeEnd = entry.start + entry.node.nodeValue.length;
    if (nodeEnd <= at || entry.start >= end) continue;
    const range = document.createRange();
    range.setStart(entry.node, Math.max(0, at - entry.start));
    range.setEnd(entry.node, Math.min(entry.node.nodeValue.length, end - entry.start));
    ranges.push(range);
  }
  return ranges;
}

function applyQaFocus() {
  const current = segments[state.current];
  clearQaFocusHighlight();
  if (!current || !qaFocus || Number(qaFocus.no) !== Number(current.no)) return;
  const row = $("#codePane").querySelector(`.code-row[data-line="${Number(qaFocus.line)}"]`);
  if (!row) return;
  $$("#codePane .code-row.current").forEach((other) => other.classList.remove("current"));
  row.classList.add("current", "qa-focus");
  const target = row.querySelector(".target-text");
  const ranges = target ? rangesForQaMatch(target, qaFocus.match) : [];
  if (ranges.length && window.CSS && CSS.highlights && typeof Highlight !== "undefined") {
    try { CSS.highlights.set("qa-focus", new Highlight(...ranges)); } catch (_) {}
  }
}

function focusQA(index) {
  const q = qaIssues[index];
  if (!q) return;
  const current = segments[state.current];
  if (!current) return;
  qaFocus = {
    no: Number(current.no),
    index: Number(index),
    line: Math.max(0, Number(q.line) || 0),
    match: String(q.match || ""),
  };
  state.currentLine = qaFocus.line;
  applyQaFocus();
  const row = $("#codePane").querySelector(`.code-row[data-line="${qaFocus.line}"]`);
  if (row) row.scrollIntoView({ block: "center", behavior: "smooth" });
  $("#statusNote").textContent = `QA · ${q.rule} · 第 ${current.no} 段`;
}

function localQaRules() {
  try {
    const data = JSON.parse(localStorage.getItem("serapi:qaRules") || "{}");
    return data && typeof data === "object" ? data : {};
  } catch (_) { return {}; }
}

async function ensureQaConfig() {
  if (qaConfig) {
    return { ...qaConfig, rules: { ...qaConfig.rules, ...localQaRules() } };
  }
  try {
    const reply = await window.serapiHost.sidecar.call("qa.config", {});
    qaConfig = reply && reply.ok && reply.result
      ? { rules: reply.result.rules || {}, options: reply.result.options || {} }
      : { rules: {}, options: {} };
  } catch (_) {
    qaConfig = { rules: {}, options: {} };
  }
  return { ...qaConfig, rules: { ...qaConfig.rules, ...localQaRules() } };
}

const QA_RULE_LABELS = { digits: "数字", tags: "Tag", width: "全半角", terms: "术语", lineLength: "行长度" };

function renderQaSettings() {
  const box = document.querySelector("#qaRules");
  if (!box) return;
  const rules = (qaConfig && qaConfig.rules) || {};
  box.innerHTML = Object.keys(QA_RULE_LABELS).map((key) => {
    const on = rules[key] !== false;
    return `<button class="qa-toggle${on ? " active" : ""}" data-qa="${key}" aria-pressed="${on}">${QA_RULE_LABELS[key]}</button>`;
  }).join("");
  const summary = document.querySelector("#qaRulesSummary");
  if (summary) {
    const active = Object.keys(QA_RULE_LABELS).filter((key) => rules[key] !== false).map((key) => QA_RULE_LABELS[key]);
    summary.textContent = active.length ? active.join(" / ") : "未启用任何规则";
  }
  box.querySelectorAll(".qa-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.qa;
      const next = !btn.classList.contains("active");
      const local = localQaRules();
      local[key] = next;
      try { localStorage.setItem("serapi:qaRules", JSON.stringify(local)); } catch (_) {}
      if (qaConfig) qaConfig.rules[key] = next;
      btn.classList.toggle("active", next);
      btn.setAttribute("aria-pressed", String(next));
      const seg = segments[state.current];
      if (seg) { seg._detailLoaded = false; loadSegmentDetail(state.current); }
    });
  });
}

async function initQaSettings() {
  await ensureQaConfig();
  renderQaSettings();
}

function openQaSettings() {
  const overlay = document.querySelector("#qaSettings");
  if (!overlay) return;
  overlay.hidden = false;
  initQaSettings();
}

function closeQaSettings() {
  const overlay = document.querySelector("#qaSettings");
  if (overlay) overlay.hidden = true;
}

function buildAutoreplaceHit(seg, hitList) {
  if (!window.SerapiAutoreplace || !seg) return null;
  const currentSource = String(seg.src || "").trim();
  if (!currentSource) return null;
  const candidates = (Array.isArray(hitList) ? hitList : [])
    .filter((hit) => hit && hit.type === "TM" && hit.src && hit.tgt)
    .sort((a, b) => Number(b.rate || 0) - Number(a.rate || 0));
  for (const hit of candidates) {
    try {
      const built = window.SerapiAutoreplace.buildCandidate(currentSource, String(hit.src), String(hit.tgt));
      if (!built) continue;
      return {
        type: "AR",
        rate: hit.rate,
        src: String(hit.src),
        tgt: built.target,
        meta: "Serapi 增强 · 变量替换",
        changes: built.changes,
      };
    } catch (_) {}
  }
  return null;
}

const hitsPrefetchAt = new Map();
let hitsPrefetchTimer = 0;

function scheduleHitsPrefetch(seg, index) {
  if (workspaceSource !== "engine-listRows") return;
  clearTimeout(hitsPrefetchTimer);
  hitsPrefetchTimer = setTimeout(() => {
    const host = window.serapiHost;
    if (!host || !host.invokeEngineApi) return;
    for (let offset = -2; offset <= 2; offset += 1) {
      if (offset === 0) continue;
      const target = segments[index + offset];
      if (!target || !target.key) continue;
      const key = String(target.key);
      if (Date.now() - (hitsPrefetchAt.get(key) || 0) < 90000) continue;
      hitsPrefetchAt.set(key, Date.now());
      host.invokeEngineApi("prefetchHits", [target.no]).catch(() => {});
    }
  }, 320);
}

function scheduleHitsAutoRefresh(seg, index, cacheKey) {
  clearTimeout(hitsAutoRefreshTimer);
  hitsAutoRefreshTimer = setTimeout(() => {
    if (segments[index] !== seg || state.current !== index) return;
    const entry = hitsCache.get(cacheKey);
    if (!entry || entry.refreshing || hitsLoadingKey === cacheKey) return;
    entry.refreshing = true;
    loadHitsForSegment(seg, index, { background: true }).catch(() => {
      const failed = hitsCache.get(cacheKey);
      if (failed) failed.refreshing = false;
    });
  }, HITS_AUTO_REFRESH_MS);
}

async function loadHitsForSegment(seg, index, options) {
  if (workspaceSource !== "engine-listRows") return;
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return;
  if (!seg || !seg.key) return;
  const background = !!(options && options.background);
  const cacheKey = String(seg.key || seg.no) + ":" + String(seg.src || "").length;
  const cached = hitsCache.get(cacheKey);
  if (cached && Date.now() - cached.at < HITS_CACHE_TTL_MS && !background) {
    hits = cached.hits;
    hitsLoading = false;
    if (hitsLoadingKey === cacheKey) hitsLoadingKey = "";
    state.selectedHit = 0;
    renderHits();
    scheduleTermHighlights();
    scheduleHitsAutoRefresh(seg, index, cacheKey);
    // Show cached TM/TB immediately, then quietly revalidate so a teammate's
    // term/TM update is picked up without blocking the translator.
    if (!cached.refreshing && Date.now() - cached.at > HITS_REVALIDATE_AFTER_MS) {
      cached.refreshing = true;
      setTimeout(() => {
        if (segments[index] === seg && state.current === index) {
          loadHitsForSegment(seg, index, { background: true }).catch(() => {});
        } else {
          const entry = hitsCache.get(cacheKey);
          if (entry) entry.refreshing = false;
        }
      }, 1200);
    }
    return;
  }
  if (hitsLoadingKey === cacheKey) return;
  const seq = ++hitsLoadSeq;
  hitsLoadingKey = cacheKey;
  if (!background) {
    hits = [];
    hitsLoading = true;
    state.selectedHit = 0;
    renderHits();
  }
  try {
    // Hits are fetched by rowId; never activate the Engine row just to read
    // TM/TB. Activation can flash the host and rewrite row status in memoQ.
    const started = await host.invokeEngineApi("tmHitsReq", [seg.no]);
    if (!started || !started.ok) return;
    let raw = null;
    // memoQ can take several seconds on a cold row / long document. The old
    // 1.2s budget left the hit pane permanently empty even though the endpoint
    // did return results later. Poll up to 6s, then retry the request once.
    for (let round = 0; round < 2 && !raw; round += 1) {
      if (round) {
        const retried = await host.invokeEngineApi("tmHitsReq", [seg.no]);
        if (!retried || !retried.ok) return;
      }
      for (let attempt = 0; attempt < 24; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, attempt < 3 ? 80 : 180));
        const polled = await host.invokeEngineApi("tmHitsPoll", []);
        if (!polled || !polled.ok || !polled.value) continue;
        const candidate = polled.value;
        const status = typeof candidate === "string" ? (() => { try { return JSON.parse(candidate).status; } catch (_) { return ""; } })() : candidate.status;
        if (status === "done") { raw = candidate; break; }
        if (status === "error" || status === "failed") return;
      }
    }
    if (!raw) return;
    const normalized = await host.sidecar.call("workspace.normalize_hits", { raw });
    if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) return;
    if (seq !== hitsLoadSeq || segments[index] !== seg || state.current !== index) return;
    const nextHits = normalized.result.hits || [];
    const arHit = buildAutoreplaceHit(seg, nextHits);
    if (arHit) nextHits.unshift(arHit);
    while (hitsCache.size >= HITS_CACHE_LIMIT) hitsCache.delete(hitsCache.keys().next().value);
    hitsCache.set(cacheKey, { hits: nextHits, at: Date.now(), refreshing: false });
    if (segments[index] === seg && state.current === index) scheduleHitsAutoRefresh(seg, index, cacheKey);
    if (!background) {
      hits = nextHits;
      state.selectedHit = 0;
      renderHits();
      scheduleTermHighlights();
    } else if (segments[index] === seg && state.current === index) {
      hits = nextHits;
      state.selectedHit = 0;
      renderHits();
      scheduleTermHighlights();
    }
  } catch (_) {
    const entry = hitsCache.get(cacheKey);
    if (entry) entry.refreshing = false;
  } finally {
    if (hitsLoadingKey === cacheKey) hitsLoadingKey = "";
    if (seq === hitsLoadSeq) {
      hitsLoading = false;
      if (!background && segments[index] === seg && state.current === index) renderHits();
    }
  }
}

function applyPreviewContext(rows) {
  if (!Array.isArray(rows)) return;
  const first = rows[0] || null;
    for (const row of rows) {
    if (!row || !Number.isFinite(Number(row.rowNo))) continue;
    previewRows[Number(row.rowNo)] = row;
    const seg = segments.find((item) => Number(item.no) === Number(row.rowNo));
    if (!seg) continue;
    // Blank speaker is authoritative for this row: clear any previous value
    // instead of falling back to the previous row's speaker.
    if (Object.prototype.hasOwnProperty.call(row, "speaker")) {
      seg.speaker = String(row.speaker || "");
      seg.speakerInherited = false;
      seg.speakerFrom = 0;
    }
    if (row.maxLen) seg.maxLen = Number(row.maxLen) || 0;
    if (Array.isArray(row.extras)) seg.previewExtras = row.extras;
    if (Array.isArray(row.previewTextLines)) seg.previewTextLines = row.previewTextLines;
  }
  renderContext();
  renderSegmentInfoExtras();
}

function previewFor(seg) {
  return (seg && previewRows[Number(seg.no)]) || {};
}

function applySegmentInfo(data) {
  if (!data || data.ok === false) return;
  const rowNo = Number(data.rowNo);
  const seg = segments.find((item) => Number(item.no) === rowNo);
    if (!seg) return;
  if (data.contextId !== undefined) seg.contextId = String(data.contextId || "");
  if (data.originalId !== undefined) seg.originalId = String(data.originalId || "");
  if (Array.isArray(data.comments)) seg.comments = data.comments.length;
  if (data.speaker) seg.speaker = String(data.speaker);
  if (segments[state.current] !== seg) return;
  const info = document.querySelector("#infoContext");
  if (info && data.contextId) info.textContent = String(data.contextId);
  if (Array.isArray(data.comments)) {
    const comments = data.comments.map((x) => String(x || "").trim()).filter(Boolean);
    const target = document.querySelector("#infoComments");
    if (target) {
      if (!comments.length) target.textContent = "0";
      else {
        const first = comments[0].replace(/\s+/g, " ").slice(0, 32);
        target.textContent = comments.length > 1 ? `${comments.length} 条：${first}…` : first;
      }
      target.title = comments.join("\n");
    }
  }
  renderSegmentInfoExtras();
}

async function applyContextRows(rows, currentNo, currentText) {
  const host = window.serapiHost;
  if (!host || !host.sidecar) return;
  try {
    const normalized = await host.sidecar.call("workspace.normalize_context", {
      rows: rows || [], currentNo, currentText: currentText || "",
    });
    if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) return;
    contextLines = normalized.result.contextLines || [];
    renderContext();
    document.querySelector("#contextPanel").hidden = !contextLines.some((line) => line[1]);
  } catch (_) {}
}

async function loadContextForSegment(seg, index) {
  if (workspaceSource !== "engine-listRows") return;
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) return;
  try {
    const started = await host.invokeEngineApi("previewContextReq", []);
    if (segments[index] !== seg) return;
    if (started && started.ok && started.value && Array.isArray(started.value.rows)) {
      applyPreviewContext(started.value.rows);
      await applyContextRows(started.value.rows, seg.no, seg.src);
    }
  } catch (_) {}
}

const PERSONAL_KEY = "serapi:personal";

function localPersonalEntries() {
  try {
    const data = JSON.parse(localStorage.getItem(PERSONAL_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch (_) { return []; }
}

function saveLocalPersonal(entry) {
  const entries = localPersonalEntries();
  const term = String(entry.term || "").trim();
  const translation = String(entry.translation || "").trim();
  if (!term || !translation) return false;
  let item = entries.find((x) => String(x.term || "") === term);
  if (!item) { item = { term, reading: "", translations: [], created: Date.now() }; entries.push(item); }
  if (entry.reading) item.reading = String(entry.reading).trim();
  if (entry.tags !== undefined) item.tags = String(entry.tags || "").trim();
  if (entry.status) item.status = String(entry.status || "验证中");
  if (entry.example !== undefined) item.example = String(entry.example || "").trim();
  item.translations = item.translations || [];
  item.translations.unshift({ text: translation, note: String(entry.note || "").trim() });
  try { localStorage.setItem(PERSONAL_KEY, JSON.stringify(entries)); return true; } catch (_) { return false; }
}

function localPersonalLookup(word) {
  const needle = String(word || "").trim();
  if (!needle) return null;
  const entry = localPersonalEntries().find((item) => String(item.term || "") === needle);
  if (!entry) return null;
  const translation = (entry.translations && entry.translations[0]) || null;
  if (!translation) return null;
  return { word: entry.term, name: "个人词库（本机）", entry: String(translation.text || "") };
}

let dictTimer = null;
let dictLookupSeq = 0;

function dictSetView(term, reading, meaning, source) {
  const section = document.querySelector("#dictSection");
  if (!section) return;
  const termEl = document.querySelector("#dictTerm");
  const readingEl = document.querySelector("#dictReading");
  const meaningEl = document.querySelector("#dictMeaning");
  const sourceEl = document.querySelector("#dictSection .dict-source");
  if (termEl) termEl.textContent = String(term || "");
  if (readingEl) readingEl.textContent = String(reading || "");
  if (meaningEl) meaningEl.textContent = String(meaning || "");
  if (sourceEl) sourceEl.textContent = String(source || "本地词典");
  section.hidden = false;
}

async function lookupSelectedWord(word) {
  const lookupText = String(word || "").trim();
  if (!lookupText) return;
  if (lookupText) rememberAssetQuery(lookupText);
  const host = window.serapiHost;
  const section = document.querySelector("#dictSection");
  if (!host || !host.sidecar || !section) return;
  const seq = ++dictLookupSeq;
  dictSetView(lookupText, "", "查询中…", "本地词典");
  const local = localPersonalLookup(lookupText);
  if (local) {
    if (seq !== dictLookupSeq) return;
    dictSetView(local.word, "", local.entry, local.name);
    return;
  }
  try {
    const reply = await host.sidecar.call("dictionary.query", { word: lookupText });
    if (seq !== dictLookupSeq) return;
    const result = reply && reply.ok ? reply.result : null;
    if (!result || !result.ok) {
      const reason = (result && (result.error || result.detail)) || (reply && reply.error) || "未知错误";
      dictSetView(lookupText, "", "词典查询失败：" + String(reason).slice(0, 120), "本地词典");
      return;
    }
    const hits = Array.isArray(result.hits) ? result.hits : [];
    const hit = hits.find((item) => item && Array.isArray(item.entries) && String(item.entries[0] || "").trim());
    if (!hit) {
      const candidates = Array.isArray(result.candidates) && result.candidates.length
        ? "（候选：" + result.candidates.slice(0, 3).join("、") + "）" : "";
      dictSetView(result.word || lookupText, "", "未找到「" + lookupText + "」" + candidates, "本地词典");
      return;
    }
    const entry = String(hit.entries[0] || "").trim();
    const lines = entry.split("\n");
    const first = lines.shift() || "";
    let reading = "";
    if (first.includes(lookupText)) reading = first.replace(lookupText, "").trim();
    const more = hits.length > 1 ? " · 还有 " + (hits.length - 1) + " 个词库命中" : "";
    dictSetView(result.word || lookupText, reading,
      (lines.join(" · ").trim() || entry) + more, hit.name || "本地词典");
  } catch (err) {
    if (seq !== dictLookupSeq) return;
    dictSetView(lookupText, "", "词典查询失败：" + String(err && err.message || err).slice(0, 120), "本地词典");
  }
}

async function rejectCurrentSegment() {
  if (workspaceSource !== "engine-listRows") return;
  const host = window.serapiHost;
  const seg = segments[state.current];
  if (!host || !seg) return;
  // Only save when there are actual edits. An unconditional write first made
  // memoQ emit an "edited" row update and could leave the Engine status stale
  // after the following reject.
  if (seg._dirty) await saveCurrentSegment(false);
  try {
    const rejected = await host.invokeEngineApi("rejectSegment", [seg.no]);
    if (!rejected || !rejected.ok || !rejected.value || !rejected.value.ok) {
      toast("拒绝失败：" + ((rejected && (rejected.value && rejected.value.err || rejected.error)) || "unknown"));
      return;
    }
    pendingRowStatus.set(String(seg.key), { status: "rejected", until: Date.now() + 8000 });
    seg.status = "rejected";
    noteFilterStatusChange(seg.no, "rejected");
    seg._dirty = false;
    seg._userEdited = false;
    renderSegmentList();
    renderEditor(seg);
    $("#statusNote").textContent = `第 ${seg.no} 段 · 已拒绝`;
    toast("已拒绝当前段");
    refreshNativeProgress(true).catch(() => {});
    // Nudge the native row so its badge/state is re-read after the server action.
    setTimeout(() => {
      try {
        host.invokeEngineApi("refreshRowCacheByRow", [seg.key]).catch(() => {});
        host.invokeEngineApi("activateRow", [seg.no]).catch(() => {});
      } catch (_) {}
    }, 260);
  } catch (err) {
    toast("拒绝失败：" + String(err && err.message || err));
  }
}

function copySourceToTarget() {
  const seg = segments[state.current];
  if (!seg) return;
  const sourceLines = Array.isArray(seg.srcLines) && seg.srcLines.length ? seg.srcLines : [String(seg.src || "")];
  seg.tgtLines = sourceLines.map((line) => String(line || ""));
  seg.tgt = seg.tgtLines.join(" ");
  seg.tgtRuns = seg.tgtLines.map((line) => [{ t: "text", v: line }]);
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  pendingRowStatus.delete(String(seg.key));
  renderEditor(seg);
  const target = document.querySelector("#codePane .target-text");
  if (target) target.focus();
  $("#statusNote").textContent = "已把原文复制到译文，尚未保存";
  toast("已复制原文，Ctrl+S 保存");
}

async function saveCurrentSegment(confirm) {
  if (workspaceSource !== "engine-listRows") {
    toast("当前是合成快照，不能写回 memoQ");
    return;
  }
  const host = window.serapiHost;
  const seg = segments[state.current];
  if (!host || !seg || !seg.key) return;
  const targetEls = Array.from(document.querySelectorAll("#codePane .target-text"));
  const tgtLines = targetEls.map((el) => String(el.textContent || ""));
  const tokens = buildTargetTokensFromDom();
  if (!tokens.length) tokens.push({ t: "text", v: "" });
  const joined = tgtLines.join(" ");
  // Snapshots/detail can replace the segment object and drop the private
  // baseline. An empty baseline must not turn a plain Ctrl+Enter into a PUT.
  const serverTgt = (seg._serverTgt === undefined || seg._serverTgt === null || seg._serverTgt === "")
    ? String(seg.tgt || "")
    : String(seg._serverTgt || "");
  const settled = statusRank(seg.status) >= statusRank("confirmed");
  const userEdited = !!seg._userEdited || !!seg._draftRestored;
  const changed = userEdited || joined !== serverTgt;
  // 目标文本的换行/空白表示可能与服务端规范化结果不同；已确认行只有真实
  // 用户编辑才允许 PUT，否则一条无修改的 Ctrl+S 会把行写成 edited。
  const shouldWrite = userEdited || (!settled && joined !== serverTgt);
    if (!confirm && !userEdited && settled) {
    pendingRowStatus.delete(String(seg.key));
    $("#statusNote").textContent = `第 ${seg.no} 段 · 无修改，未写回`;
    toast("无修改，未写回");
    refreshVisibleStatuses().catch(() => {});
    return;
  }
  // P0-05：没有真实编辑就不要发 PUT。memoQ 收到目标写入会把行记成 edited，
  // 已确认段会被一条“无修改的 Ctrl+S”改成已编辑；也会让行缓存/左栏状态漂移。
  if (!confirm && !changed) {
    pendingRowStatus.delete(String(seg.key));
    $("#statusNote").textContent = `第 ${seg.no} 段 · 无修改，未写回`;
    toast("无修改，未写回");
    refreshVisibleStatuses().catch(() => {});
    return;
  }
  try {
    const stateReply = await host.invokeEngineApi("editorState", []);
    const flags = (stateReply && stateReply.ok && stateReply.value) || {};
    const decisionReply = await host.sidecar.call("write.decide", {
      intent: confirm ? "confirm" : "save",
      state: {
        tracking: !!(flags.tracking || (flags.editFlags && flags.editFlags.tracking)),
        read_only: !!(flags.readOnly || flags.read_only || (flags.editFlags && flags.editFlags.readOnly)),
        locked: !!seg.locked,
        has_row_id: true,
        author: String(flags.author || ""),
      },
    });
    const decision = decisionReply && decisionReply.ok ? decisionReply.result : null;
    if (!decision || !decision.ok || !decision.allowed) {
      toast((decision && (decision.reason || toastError(decision.error)))
        || i18nText("workspace.toast.write_blocked", null, "写入被策略阻止"));
      return;
    }
    if (shouldWrite) {
      const write = await host.invokeEngineApi("writeSegment", [tokens, seg.key]);
      if (!write || !write.ok || !write.value || !write.value.ok) {
        const failure = write && (write.value && write.value.err || write.error);
        toast(i18nText("workspace.toast.write_failed", { reason: toastError(failure) }, toastError(failure)));
        return;
      }
    }
    if (!confirm) {
      // 等只读状态刷新先落地，避免旧缓存快照把刚写入的行短暂显示回旧状态。
      engineRefreshQuietUntil = Math.max(engineRefreshQuietUntil, Date.now() + 900);
    }
    if (confirm) {
      // Confirm with the exact rowId used by writeSegment. Passing only rowNo
      // lets the bridge re-resolve a long document's row from a possibly stale
      // window, so a different row can be confirmed while this one stays edited.
      const confirmed = await host.invokeEngineApi("confirmSegment", [seg.no, seg.key]);
            if (!confirmed || !confirmed.ok || !confirmed.value || !confirmed.value.ok) {
        toast("保存完成，但确认失败");
        return;
      }
      const confirmedRowId = String(confirmed.value.rowId || "");
      if (confirmedRowId && confirmedRowId !== String(seg.key)) {
        toast(`确认行不一致（写入 ${seg.key}，确认 ${confirmedRowId}），请重试`);
        return;
      }
      // confirmSegment returns "pending"; the real status arrives through a
      // bridge row-action-result event. Keep the optimistic state briefly and
      // suppress list refreshes that would race the native action.
      pendingRowStatus.set(String(seg.key), { status: "confirmed", until: Date.now() + 12000 });
      engineRefreshQuietUntil = Date.now() + 2500;
    }
    seg.tgtLines = tgtLines;
    seg.tgt = joined;
    seg.tgtRuns = tokensToRuns(tokens);
    seg._serverTgt = joined;
    seg._hasTags = tokens.some((token) => token && token.t === "tag");
    // 保存不等于“已编辑”：状态以服务端 meta.status 为准。
    // 确认先乐观 confirmed（pending 12s），等 row-action-result/只读刷新回填。
    if (confirm) seg.status = "confirmed";
    // 全文过滤缓存同步：正文写回后补语料，状态补索引并在缓存上重算命中。
    patchFilterCorpusRow(seg);
    noteFilterStatusChange(seg.no, seg.status);
    seg._dirty = false;
    seg._userEdited = false;
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    seg._draftRestored = false;
    seg._detailLoaded = false;
    if (confirm) statusDowngradeAllowed.delete(String(seg.key));
    else if (shouldWrite) statusDowngradeAllowed.add(String(seg.key));
    // memoQ 的新版 Engine 会在写 View 后约 5 秒自动 PUT 一次同内容。确认后
    // 这次原生 autosave 会把行改回 edited；watchdog 在 autosave 窗口后核对内容，
    // 内容未变才允许补一次 confirm，绝不覆盖用户后续编辑。
    if (confirm) armConfirmWatchdog(seg, joined, seg._localEditSeq);
    clearDraft(seg);
    if (autosaveNote()) autosaveNote().textContent = "草稿已保存";
    renderSegmentList();
    renderEditor(seg);
    $("#statusNote").textContent = confirm
      ? `第 ${seg.no} 段 · 已保存并确认`
      : `第 ${seg.no} 段 · 已保存`;
    toast(confirm ? "已确认当前段" : "已保存当前段");
    refreshNativeProgress(true).catch(() => {});
    if (!confirm) {
      pendingRowStatus.delete(String(seg.key));
      // 旧版编辑器没有 rowStatuses：保留原来的“保存即 edited”语义；
      // 新版由只读状态刷新回填，不能用本地乐观值。
      if (!(await canUseFreshStatuses(host))) seg.status = "edited";
      refreshVisibleStatuses().catch(() => {});
      scheduleStatusSync(300);
    } else {
      // 确认回执/服务端状态可能晚到；用只读状态刷新收敛左栏。
      setTimeout(() => { refreshVisibleStatuses().catch(() => {}); }, 800);
      setTimeout(() => { refreshVisibleStatuses().catch(() => {}); }, 2200);
    }
    if (confirm) {
      const confirmedNo = seg.no;
      setTimeout(() => {
        const current = segments[state.current];
        if (!current || Number(current.no) !== Number(confirmedNo)) return;
        // If the translator already started typing (e.g. after a fast
        // auto-advance or on the newly selected row), don't yank the editor.
        if (current._userEdited) return;
        const start = segments.findIndex((item) => Number(item.no) === Number(confirmedNo));
        const next = nextVisibleSegmentFrom(start);
        if (next) {
          selectSegment(next.no, "auto-advance");
          toast(`已确认第 ${confirmedNo} 段，跳到第 ${next.no} 段`);
        }
      }, 1100);
    }
  } catch (err) {
    toast(i18nText("workspace.toast.write_error", { reason: toastError(err) }, toastError(err)));
  }
}

const concordanceState = { req: 0, items: [], selected: 0, text: "", query: "", direction: "source", timer: null };

function setConcordanceDirection(direction) {
  concordanceState.direction = direction === "target" ? "target" : "source";
  document.querySelectorAll("#concordanceDirection button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.direction === concordanceState.direction);
  });
}

function openConcordance(prefill) {
  const overlay = document.querySelector("#concordanceOverlay");
  const input = document.querySelector("#concordanceQuery");
  if (!overlay || !input) return;
  overlay.hidden = false;
  const sel = window.getSelection && window.getSelection();
  const node = sel && sel.anchorNode;
  const anchor = node && (node.nodeType === 3 ? node.parentElement : node);
  if (!prefill && anchor && anchor.closest && anchor.closest(".target-text")) setConcordanceDirection("target");
  else if (!prefill) setConcordanceDirection("source");
  const word = String(prefill || currentLookupWord() || "").trim();
  if (word) input.value = word;
  input.focus();
  input.select();
  if (word) runConcordance();
}

function closeConcordance() {
  const overlay = document.querySelector("#concordanceOverlay");
  if (overlay) overlay.hidden = true;
}

async function runConcordance() {
  const host = window.serapiHost;
  const input = document.querySelector("#concordanceQuery");
  const status = document.querySelector("#concordanceStatus");
  const text = String(input && input.value || "").trim();
  if (!text) { if (input) input.focus(); return; }
  concordanceState.query = text;
  const queryLabel = document.querySelector("#concordanceQueryLabel");
  if (queryLabel) queryLabel.textContent = text;
  if (!host || !host.invokeEngineApi) { if (status) status.textContent = "Engine 未就绪"; return; }
  const req = ++concordanceState.req;
  concordanceState.items = [];
  concordanceState.selected = 0;
  const list = document.querySelector("#concordanceList");
  if (list) list.innerHTML = "";
  if (status) status.textContent = "检索中…";
  clearTimeout(concordanceState.timer);
  concordanceState.timer = setTimeout(() => {
    if (status && concordanceState.req === req) status.textContent = "检索超时，请重试";
  }, 12000);
  try {
    const reply = await host.invokeEngineApi("concordanceReq", [req, text, concordanceState.direction]);
    if (!reply || !reply.ok) {
      if (status) status.textContent = "检索失败：" + String((reply && reply.error) || "Engine API 不可用");
    }
  } catch (err) {
    if (status) status.textContent = "检索失败：" + String(err && err.message || err).slice(0, 100);
  }
}

function concordanceHighlightHtml(text, query) {
  const raw = String(text == null ? "" : text);
  const needle = String(query || "");
  if (!needle) return esc(raw);
  const lower = raw.toLowerCase();
  const target = needle.toLowerCase();
  let out = "";
  let from = 0;
  let at = lower.indexOf(target, from);
  while (at >= 0) {
    out += esc(raw.slice(from, at));
    out += `<mark class="ci-hit">${esc(raw.slice(at, at + needle.length))}</mark>`;
    from = at + needle.length;
    at = lower.indexOf(target, from);
  }
  return out + esc(raw.slice(from));
}

function concordanceTokenHtml(tokens, query) {
  if (!Array.isArray(tokens) || !tokens.length) return "";
  let out = "";
  for (const tk of tokens) {
    if (!tk) continue;
    if (tk.t === "newline") { out += "<br>"; continue; }
    if (tk.t === "text") { out += concordanceHighlightHtml(tk.v || "", query); continue; }
    if (tk.t !== "tag") continue;
    const run = {
      t: "tag",
      name: String(tk.name || (tk.attrs && tk.attrs.name) || ""),
      label: String((tk.display && tk.display.text) || tk.display || tk.name || ""),
      token: Object.assign({ t: "tag" }, tk, { t: "tag" }),
    };
    out += renderTagPill(run, tagRuleFor(run.token));
  }
  return out;
}

function selectConcordance(index) {
  const items = concordanceState.items;
  if (!items.length) return;
  concordanceState.selected = Math.max(0, Math.min(items.length - 1, index));
  document.querySelectorAll("#concordanceList .concordance-result").forEach((el, i) => {
    el.classList.toggle("active", i === concordanceState.selected);
  });
  renderConcordanceDetail();
}

function renderConcordanceDetail() {
  const detail = document.querySelector("#concordanceDetail");
  const item = concordanceState.items[concordanceState.selected];
  if (!detail) return;
  if (!item) {
    detail.innerHTML = '<div class="rail-empty">选择左侧结果查看完整上下文</div>';
    return;
  }
  const query = concordanceState.query || "";
  const src = concordanceTokenHtml(item.srcTokens, query) || concordanceHighlightHtml(item.src || "", query);
  const tgt = concordanceTokenHtml(item.tgtTokens, query) || concordanceHighlightHtml(item.tgt || "", query);
  const author = String(item.user || "").trim() || "未知作者";
  const when = String(item.time || "").trim() || "—";
  const project = String(item.project || "").trim() || "—";
  detail.innerHTML = `<div class="cd-top"><span class="cd-kind">翻译记忆</span><span class="cd-author">由 <b>${esc(author)}</b> 留下</span></div>
    <div class="cd-block"><div class="cd-block-head"><b>原文</b><span>${esc(item.langSrc || "源语言")}</span></div><div class="cd-copy">${src || '<span class="rail-empty">（空）</span>'}</div></div>
    <div class="cd-block"><div class="cd-block-head"><b>译文</b><span>${esc(item.langTgt || "目标语言")}</span></div><div class="cd-copy">${tgt || '<span class="rail-empty">（空）</span>'}</div></div>
    <div class="cd-meta"><span>最后修改 <b>${esc(when)}</b></span><span>项目 <b>${esc(project)}</b></span><span>匹配 <b>${esc(item.res || "TM")}</b></span></div>
    <div class="cd-actions"><button class="ghost-btn" data-conc-action="fragment">插入选中片段</button><button class="primary-btn" data-conc-action="all">插入整条译文</button></div>`;
  detail.querySelectorAll("[data-conc-action]").forEach((btn) => {
    btn.addEventListener("click", () => insertConcordance(btn.dataset.concAction === "fragment"));
  });
}

function renderConcordanceResults(data) {
  clearTimeout(concordanceState.timer);
  const list = document.querySelector("#concordanceList");
  const status = document.querySelector("#concordanceStatus");
  const count = document.querySelector("#concordanceCount");
  const items = Array.isArray(data && data.items) ? data.items : [];
  concordanceState.items = items;
  concordanceState.selected = 0;
  if (typeof data.text === "string" && data.text.trim()) concordanceState.query = data.text.trim();
  if (status) status.textContent = items.length ? `共 ${Number(data && data.total || items.length)} 条语词检索结果` : "没有匹配的翻译记忆片段";
  if (count) count.textContent = String(Number(data && data.total || items.length));
  const queryLabel = document.querySelector("#concordanceQueryLabel");
  if (queryLabel && concordanceState.query) queryLabel.textContent = concordanceState.query;
  if (!list) return;
  if (!items.length) {
    list.innerHTML = '<div class="rail-empty concordance-empty">没有匹配的翻译记忆片段。试试更短的词，或检查筛选方向。</div>';
    renderConcordanceDetail();
    return;
  }
  const query = concordanceState.query || "";
  list.innerHTML = items.map((item, i) => {
    const src = concordanceHighlightHtml(item.src || "", query);
    const tgt = concordanceHighlightHtml(item.tgt || "", query);
    const author = String(item.user || "").trim() || "未知作者";
    return `<div class="concordance-result${i === 0 ? " active" : ""}" data-index="${i}" role="option" tabindex="0">
      <div class="cr-src">${src || "—"}</div>
      <div class="cr-tgt">${tgt || "—"}</div>
      <div class="cr-meta"><span>${esc(author)}</span><span>${esc(String(item.time || "").slice(0, 10))}</span></div>
    </div>`;
  }).join("");
  list.querySelectorAll(".concordance-result").forEach((el) => {
    el.addEventListener("click", () => selectConcordance(Number(el.dataset.index)));
    el.addEventListener("dblclick", () => { selectConcordance(Number(el.dataset.index)); insertConcordance(false); });
  });
  renderConcordanceDetail();
}
function concordanceFragment() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed) return "";
  const node = sel.anchorNode;
  const el = node && (node.nodeType === 3 ? node.parentElement : node);
  if (!el || !el.closest || !el.closest("#concordanceList, #concordanceDetail")) return "";
  return String(sel.toString() || "").trim();
}

function insertConcordance(fragmentOnly) {
  const item = concordanceState.items[concordanceState.selected];
  if (!item) { toast("没有可插入的结果"); return; }
  const fragment = concordanceFragment();
  if (fragmentOnly && !fragment) { toast("先在检索结果里选中一个片段"); return; }
  const text = fragment || String(item.tgt || "");
  if (!text) { toast("该结果没有可插入译文"); return; }
  closeConcordance();
  if (!insertTextAtTarget(text)) { toast("请先点进译文行"); return; }
  toast(fragment ? "已插入选中片段" : "已插入语词检索整条");
}

function formatRuleLines(key) {
  return (ruleEntries(key) || []).map((raw) => {
    if (typeof raw === "string") return raw;
    const entry = raw || {};
    if (key === "colorTags") return [entry.pattern || "", entry.color || "", entry.close || ""].filter(Boolean).join(" | ");
    if (["boldTags", "italicTags", "underlineTags"].includes(key)) return [entry.pattern || "", entry.close || ""].filter(Boolean).join(" | ");
    return entry.pattern || "";
  }).join("\n");
}

function parseRuleLines(key, text) {
  const out = [];
  for (const rawLine of String(text || "").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const parts = line.split("|").map((x) => x.trim());
    if (key === "colorTags") {
      if (!parts[0]) continue;
      const item = { pattern: parts[0] };
      if (parts[1]) item.color = parts[1];
      if (parts[2]) item.close = parts[2];
      out.push(item);
    } else if (["boldTags", "italicTags", "underlineTags"].includes(key)) {
      if (!parts[0]) continue;
      const item = { pattern: parts[0] };
      if (parts[1]) item.close = parts[1];
      out.push(item);
    } else if (parts[0]) {
      out.push(parts[0]);
    }
  }
  return out;
}

const TAG_RULE_FIELDS = {
  newlineTags: "#ruleNewline", placeholderTags: "#rulePlaceholder",
  hiddenTags: "#ruleHidden", colorTags: "#ruleColor",
  boldTags: "#ruleBold", italicTags: "#ruleItalic", underlineTags: "#ruleUnderline",
};

const TAG_RULE_LABELS = {
  newlineTags: "换行", placeholderTags: "占位符", hiddenTags: "隐藏",
  colorTags: "标色", boldTags: "加粗", italicTags: "斜体", underlineTags: "下划线",
};

function tagRuleEntries(key) {
  const raw = tagRules[key];
  return Array.isArray(raw) ? raw : [];
}

function tagRuleText(entry) {
  if (typeof entry === "string") return entry;
  if (!entry || typeof entry !== "object") return "";
  return String(entry.pattern || entry.patterns || entry.name || "");
}

function renderTagRuleList() {
  const host = document.querySelector("#tagRuleList");
  if (!host) return;
  const chips = [];
  for (const key of Object.keys(TAG_RULE_FIELDS)) {
    tagRuleEntries(key).forEach((entry, index) => {
      const text = tagRuleText(entry);
      if (!text) return;
      const color = key === "colorTags" && entry && entry.color ? entry.color : "";
      chips.push(`<span class="tag-rule-chip" data-key="${key}" data-index="${index}">
        <i style="${color ? `background:${esc(color)}` : ""}"></i>
        <b>${esc(TAG_RULE_LABELS[key] || key)}</b><span>${esc(text)}</span>
        <button type="button" data-rule-delete="${key}:${index}" title="删除规则">×</button>
      </span>`);
    });
  }
  host.innerHTML = chips.length ? chips.join("") : '<span class="rail-empty">还没有规则；用上方构建器添加</span>';
}

function tagRulePatternForRun(run) {
  const name = String(run && run.name || "").trim();
  const label = String((run && (run.label || run.display)) || "").trim();
  if (label && /[<>$/[\]\\]/.test(label)) return label;
  return name || label;
}

function tagRuleLooksClose(run) {
  const token = (run && run.token) || {};
  const kind = String(token.tagKind || token.kind || run && run.kind || "").toLowerCase();
  const name = String(run && run.name || token.name || "");
  const label = String((run && (run.label || run.display)) || token.display || "");
  return kind === "close" || /^\s*<\//.test(name) || /^\s*\//.test(name)
    || /^\s*<\//.test(label) || /^\s*\//.test(label) || /^\$\/|\/\]$/.test(name);
}

function tagRuleFamily(value) {
  let text = String(value || "").trim().replace(/^\$/, "").replace(/^<\//, "").replace(/^\//, "").replace(/^\[\//, "");
  const match = text.toLowerCase().match(/[a-z0-9_]+(?::[a-z0-9_]+)?/);
  return match ? match[0] : "";
}

function currentTagRuleRuns() {
  const seg = segments[state.current];
  if (!seg) return [];
  const out = [];
  for (const side of ["srcRuns", "tgtRuns"]) {
    const runs = Array.isArray(seg[side]) && Array.isArray(seg[side][0]) ? seg[side].flat() : (seg[side] || []);
    runs.forEach((run) => { if (run && run.t === "tag") out.push(run); });
  }
  return out;
}

function suggestTagRuleClose(pattern) {
  const family = tagRuleFamily(pattern);
  if (!family) return "";
  for (const run of currentTagRuleRuns()) {
    if (!tagRuleLooksClose(run)) continue;
    const candidate = tagRulePatternForRun(run);
    if (candidate && tagRuleFamily(candidate) === family) return candidate;
  }
  return "";
}

function renderTagRuleSuggestions() {
  const select = document.querySelector("#ruleSuggest");
  if (!select) return;
  const seg = segments[state.current];
  const patterns = [];
  const add = (name, label, token) => {
    const nameText = String(name || "").trim();
    const labelText = String(label || "").trim();
    if (!nameText) return;
    const key = nameText + "\u0000" + labelText;
    if (patterns.some((item) => item.key === key)) return;
    patterns.push({ key, name: nameText, label: labelText, token });
  };
  if (seg) {
    (seg.srcTags || []).forEach((tag) => add(tag.name, tag.label, tag));
    currentTagRuleRuns().forEach((run) => add(run.name, run.label || run.display, run.token || run));
  }
  select.innerHTML = '<option value="">当前段 Tag…</option>' + patterns.slice(0, 20).map((item, index) =>
    `<option value="${index}">${esc(item.label && item.label !== item.name ? item.label : (item.name.indexOf("mq:") === 0 ? "Tag" : item.name))}</option>`).join("");
  select.onchange = () => {
    const item = patterns[Number(select.value)];
    const input = document.querySelector("#rulePattern");
    if (item && input) {
      input.value = item.name;
      const closeInput = document.querySelector("#ruleClose");
      const suggested = suggestTagRuleClose(item.name);
      if (suggested && closeInput && !String(closeInput.value || "").trim()) closeInput.value = suggested;
      input.focus();
    }
  };
}

function renderTagRulesEditor() {
  renderTagRuleSuggestions();
  for (const key of Object.keys(TAG_RULE_FIELDS)) {
    const el = document.querySelector(TAG_RULE_FIELDS[key]);
    if (el) el.value = formatRuleLines(key);
  }
  renderTagRuleList();
  const color = document.querySelector("#ruleColor");
  const kind = document.querySelector("#ruleKind");
  if (color && kind) color.style.display = kind.value === "colorTags" ? "" : "none";
}

function addTagRuleFromBuilder() {
  const kind = document.querySelector("#ruleKind");
  const patternInput = document.querySelector("#rulePattern");
  const closeInput = document.querySelector("#ruleClose");
  const colorInput = document.querySelector("#ruleColor");
  const wildcard = document.querySelector("#ruleWildcard");
  const key = kind ? kind.value : "newlineTags";
  let pattern = String(patternInput && patternInput.value || "").trim();
  if (!pattern) { toast("先输入 Tag 模式"); return; }
  if (wildcard && wildcard.checked && pattern.indexOf("*") < 0) pattern += "*";
  const entry = { pattern };
  const close = String(closeInput && closeInput.value || "").trim();
  if (close) entry.close = close;
  if (key === "colorTags") entry.color = String(colorInput && colorInput.value || "#e11d48");
  if (!Array.isArray(tagRules[key])) tagRules[key] = [];
  tagRules[key].push(entry);
  if (patternInput) patternInput.value = "";
  if (closeInput) closeInput.value = "";
  renderTagRulesEditor();
  if (patternInput) patternInput.focus();
}

function deleteTagRule(key, index) {
  if (!Array.isArray(tagRules[key])) return;
  tagRules[key].splice(index, 1);
  renderTagRulesEditor();
}

const ASSET_HISTORY_KEY = "serapi:assetHistory";

function readAssetHistory() {
  try {
    const data = JSON.parse(localStorage.getItem(ASSET_HISTORY_KEY) || "[]");
    return Array.isArray(data) ? data.filter((x) => typeof x === "string" && x.trim()).slice(0, 20) : [];
  } catch (_) { return []; }
}

function rememberAssetQuery(word) {
  const text = String(word || "").trim();
  if (!text) return;
  const next = [text, ...readAssetHistory().filter((item) => item !== text)].slice(0, 20);
  try { localStorage.setItem(ASSET_HISTORY_KEY, JSON.stringify(next)); } catch (_) {}
  renderAssetHistory();
}

function assetExportPayload() {
  return {
    format: "serapi-personal-assets",
    version: 1,
    exportedAt: new Date().toISOString(),
    entries: sanitizeAssetEntries().map((entry) => ({
      term: String(entry.term || "").trim(),
      reading: String(entry.reading || "").trim(),
      tags: String(entry.tags || "").trim(),
      status: String(entry.status || "验证中").trim() || "验证中",
      example: String(entry.example || "").trim(),
      created: Number(entry.created) || Date.now(),
      translations: (Array.isArray(entry.translations) ? entry.translations : [])
        .filter((tr) => tr && String(tr.text || "").trim())
        .map((tr) => ({ text: String(tr.text).trim(), note: String(tr.note || "").trim() })),
    })).filter((entry) => entry.term && entry.translations.length),
  };
}

function exportAssets() {
  const payload = assetExportPayload();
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
  const source = raw && Array.isArray(raw.entries) ? raw.entries : (Array.isArray(raw) ? raw : null);
  if (!source) throw new Error("文件不是 Serapi 个人资产 JSON");
  const out = [];
  const seen = new Set();
  for (const item of source) {
    if (!item || typeof item !== "object") continue;
    const term = String(item.term || "").trim();
    if (!term || seen.has(term)) continue;
    const translations = (Array.isArray(item.translations) ? item.translations : [])
      .filter((tr) => tr && String(tr.text || "").trim())
      .map((tr) => ({ text: String(tr.text).trim(), note: String(tr.note || "").trim() }));
    if (!translations.length) continue;
    seen.add(term);
    out.push({
      term,
      reading: String(item.reading || "").trim(),
      tags: String(item.tags || "").trim(),
      status: String(item.status || "验证中").trim() || "验证中",
      example: String(item.example || "").trim(),
      created: Number(item.created) || Date.now(),
      translations,
    });
    if (out.length >= 5000) break;
  }
  return out;
}

async function importAssetsFromFile(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { toast("文件超过 5MB，未导入"); return; }
  let imported;
  try {
    imported = normalizeImportedAssets(JSON.parse(await file.text()));
  } catch (err) {
    toast("导入失败：" + String(err && err.message || err));
    return;
  }
  if (!imported.length) { toast("没有可导入的有效词条"); return; }
  const ok = await appConfirm({
    title: "导入个人词库？",
    body: `将合并 ${imported.length} 条词条。同名词条会保留两边释义，不会覆盖现有其他词条。`,
    okText: "导入",
  });
  if (!ok) return;
  const entries = sanitizeAssetEntries().slice();
  for (const entry of imported) {
    const existing = entries.find((item) => String(item.term || "") === entry.term);
    if (!existing) { entries.push(entry); continue; }
    existing.reading = existing.reading || entry.reading;
    existing.tags = existing.tags || entry.tags;
    existing.status = existing.status || entry.status;
    existing.example = existing.example || entry.example;
    existing.translations = Array.isArray(existing.translations) ? existing.translations : [];
    for (const tr of entry.translations) {
      if (!existing.translations.some((old) => old && old.text === tr.text && String(old.note || "") === tr.note)) {
        existing.translations.push(tr);
      }
    }
  }
  try {
    localStorage.setItem(PERSONAL_KEY, JSON.stringify(entries));
  } catch (_) {
    toast("导入失败：本地存储空间不足");
    return;
  }
  selectedAssetIndex = 0;
  renderAssetsPanel();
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

let selectedAssetIndex = -1;
let assetEditTerm = null;

function sanitizeAssetEntries() {
  return localPersonalEntries().filter((e) => e && String(e.term || "").trim());
}

function renderAssetsPanel() {
  const list = document.querySelector("#assetsList");
  const detail = document.querySelector("#assetsDetail");
  if (!list || !detail) return;
  const query = String((document.querySelector("#assetsSearch") || {}).value || "").trim().toLowerCase();
  const entries = sanitizeAssetEntries().filter((e) => {
    if (!query) return true;
    const translation = (e.translations && e.translations[0] && e.translations[0].text) || "";
    return (String(e.term || "") + " " + translation).toLowerCase().indexOf(query) >= 0;
  });
  if (!entries.length) {
    list.innerHTML = '<div class="rail-empty">还没有本地词条<br><span>按 Ctrl+Shift+D 或点“新增词条”</span></div>';
    detail.innerHTML = '<div class="rail-empty">词库为空</div>';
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
      const all = sanitizeAssetEntries().filter((e) => String(e.term || "") !== String(target.term || ""));
      try { localStorage.setItem(PERSONAL_KEY, JSON.stringify(all)); } catch (_) {}
      selectedAssetIndex = Math.max(0, Math.min(index, all.length - 1));
      renderAssetsPanel();
    });
  });
  const entry = entries[selectedAssetIndex];
  const tr = (entry.translations && entry.translations[0]) || {};
  detail.innerHTML = `<h3>${esc(entry.term)}</h3>
    <div class="asset-reading">${esc(entry.reading || "未填写读音")}</div>
    <div class="asset-translation">${esc(tr.text || "")}</div>
    ${tr.note ? `<div class="asset-note">备注：${esc(tr.note)}</div>` : ""}
    ${entry.example ? `<div class="asset-note">例句：${esc(entry.example)}</div>` : ""}
    ${entry.tags ? `<div class="asset-note">标签：${esc(entry.tags)}</div>` : ""}
    <div class="asset-note">状态：${esc(entry.status || "验证中")} · 本机个人库 · 共 ${entry.translations ? entry.translations.length : 0} 条释义</div>
    <div class="asset-detail-actions"><button class="ghost-btn" id="assetEditButton">编辑词条</button></div>`;
  document.querySelector("#assetEditButton")?.addEventListener("click", () => openAssetCapture(entry));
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

function openTagRules() {
  const overlay = document.querySelector("#tagRulesOverlay");
  if (!overlay) return;
  renderTagRulesEditor();
  overlay.hidden = false;
}

function closeTagRules() {
  const overlay = document.querySelector("#tagRulesOverlay");
  if (overlay) overlay.hidden = true;
}

function saveTagRulesEditor() {
  const next = {};
  for (const key of Object.keys(TAG_RULE_FIELDS)) {
    const el = document.querySelector(TAG_RULE_FIELDS[key]);
    next[key] = parseRuleLines(key, el ? el.value : "");
  }
  tagRules = next;
  try { localStorage.setItem(TAG_RULES_KEY, JSON.stringify(next)); } catch (_) {}
  closeTagRules();
  if (segments.length) renderEditor(segments[state.current]);
  toast("Tag 规则已保存");
}

function resetTagRulesEditor() {
  tagRules = defaultTagRules();
  try { localStorage.removeItem(TAG_RULES_KEY); } catch (_) {}
  renderTagRulesEditor();
  if (segments.length) renderEditor(segments[state.current]);
  toast("已恢复默认 Tag 规则");
}

function initCloseIcons() {
  document.querySelectorAll(".overlay-head > .text-btn, .settings-head > .text-btn").forEach((button) => {
    const id = String(button.id || "");
    if (!/Close$/.test(id)) return;
    button.classList.add("icon-close");
    button.textContent = "×";
    button.title = "关闭";
    button.setAttribute("aria-label", "关闭");
  });
}

function initOverlays() {
  initCloseIcons();
  const command = document.querySelector("#commandBtn");
  if (command) command.addEventListener("click", () => openConcordance());
  document.querySelector("#jumpBtn")?.addEventListener("click", openJumpDialog);
document.querySelector("#jumpClose")?.addEventListener("click", closeJumpDialog);
document.querySelector("#jumpGo")?.addEventListener("click", () => performJumpToSegment());
document.querySelector("#jumpInput")?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") { event.preventDefault(); performJumpToSegment(); }
  if (event.key === "Escape") { event.preventDefault(); closeJumpDialog(); }
});
document.addEventListener("click", (event) => {
  const popover = document.querySelector("#jumpPopover");
  if (!popover || popover.hidden) return;
  if (!event.target.closest("#jumpPopover") && !event.target.closest("#jumpBtn")) closeJumpDialog();
});
document.querySelector("#concordanceClose")?.addEventListener("click", closeConcordance);
  document.querySelectorAll("#concordanceDirection button").forEach((btn) => {
    btn.addEventListener("click", () => {
      setConcordanceDirection(btn.dataset.direction);
      const input = document.querySelector("#concordanceQuery");
      if (input && String(input.value || "").trim()) runConcordance();
    });
  });
  document.querySelector("#concordanceRun")?.addEventListener("click", runConcordance);
  document.querySelector("#concordanceInsert")?.addEventListener("click", () => insertConcordance(false));
  document.querySelector("#concordanceInsertFragment")?.addEventListener("click", () => insertConcordance(true));
  const input = document.querySelector("#concordanceQuery");
  input?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); runConcordance(); }
    if (e.key === "Escape") { e.preventDefault(); closeConcordance(); }
  });
  const list = document.querySelector("#concordanceList");
  list?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); selectConcordance(concordanceState.selected + 1); }
    if (e.key === "ArrowUp") { e.preventDefault(); selectConcordance(concordanceState.selected - 1); }
    if (e.key === "Enter") { e.preventDefault(); insertConcordance(false); }
  });
  document.querySelector("#helpClose")?.addEventListener("click", () => { document.querySelector("#helpOverlay").hidden = true; });
  document.querySelector("#assetCaptureClose")?.addEventListener("click", () => { document.querySelector("#assetCaptureOverlay").hidden = true; });
  document.querySelector("#assetsPanelClose")?.addEventListener("click", closeAssetsPanel);
  document.querySelector("#assetsAdd")?.addEventListener("click", () => { closeAssetsPanel(); openAssetCapture(); });
  document.querySelector("#assetsSearch")?.addEventListener("input", renderAssetsPanel);
  document.querySelector("#assetsExport")?.addEventListener("click", exportAssets);
  document.querySelector("#assetsImport")?.addEventListener("click", () => document.querySelector("#assetsImportFile")?.click());
  document.querySelector("#assetsImportFile")?.addEventListener("change", async (event) => {
    const file = event.target && event.target.files && event.target.files[0];
    if (event.target) event.target.value = "";
    await importAssetsFromFile(file);
  });
  document.querySelector("#tagRulesClose")?.addEventListener("click", closeTagRules);
  document.querySelector("#tagRulesSave")?.addEventListener("click", saveTagRulesEditor);
  document.querySelector("#tagRulesReset")?.addEventListener("click", resetTagRulesEditor);
  document.querySelector("#termClose")?.addEventListener("click", closeTermEditor);
  document.querySelector("#termSubmit")?.addEventListener("click", submitTermAdd);
  document.querySelector("#ruleAdd")?.addEventListener("click", addTagRuleFromBuilder);
  document.querySelector("#ruleKind")?.addEventListener("change", () => {
    const color = document.querySelector("#ruleColor");
    if (color) color.style.display = document.querySelector("#ruleKind").value === "colorTags" ? "" : "none";
  });
  document.querySelector("#tagRuleList")?.addEventListener("click", (event) => {
    const btn = event.target && event.target.closest ? event.target.closest("[data-rule-delete]") : null;
    if (!btn) return;
    const parts = String(btn.dataset.ruleDelete || "").split(":");
    deleteTagRule(parts[0], Number(parts[1]));
  });
  document.querySelector("#assetCaptureSave")?.addEventListener("click", saveAssetCapture);
  document.querySelector("#confirmCancel")?.addEventListener("click", () => finishConfirm(false));
  document.querySelector("#confirmOk")?.addEventListener("click", () => finishConfirm(true));
  document.querySelector("#confirmOverlay")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) finishConfirm(false);
  });
  document.querySelectorAll("#concordanceOverlay, #helpOverlay, #assetCaptureOverlay, #assetsPanelOverlay, #tagRulesOverlay, #termOverlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.hidden = true; });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && confirmResolver) { e.preventDefault(); finishConfirm(false); return; }
    if (e.key === "Escape") {
      closeConcordance();
      const help = document.querySelector("#helpOverlay");
      if (help) help.hidden = true;
      const assets = document.querySelector("#assetCaptureOverlay");
      if (assets) assets.hidden = true;
      closeTagRules();
      closeAssetsPanel();
      closeTermEditor();
    }
    if (!e.ctrlKey && !e.metaKey && e.key === "?" &&
        !(document.activeElement && document.activeElement.closest && document.activeElement.closest("input, textarea, [contenteditable=true]"))) {
      e.preventDefault();
      const help = document.querySelector("#helpOverlay");
      if (help) help.hidden = false;
    }
  });
}

let dictSelectionBound = false;
function initDictionarySelection() {
  if (dictSelectionBound) return;
  if (!window.serapiHost || !window.serapiHost.sidecar) return;
  dictSelectionBound = true;
  const onDictionarySelection = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;
    const text = String(selection.toString() || "").trim();
    if (!text || text.length > 40) return;
    const node = selection.anchorNode;
    const el = node && (node.nodeType === 3 ? node.parentElement : node);
    if (!el || !el.closest || !el.closest("#codePane")) return;
    clearTimeout(dictTimer);
    dictTimer = setTimeout(() => lookupSelectedWord(text), 220);
  };
  document.addEventListener("selectionchange", () => {
    const t0 = PERF_ON ? performance.now() : 0;
    onDictionarySelection();
    if (PERF_ON) perfAdd("selectionDict", performance.now() - t0);
  });
  // Double-click inside a paired row is the deliberate lookup gesture.
  document.querySelector("#codePane").addEventListener("dblclick", () => {
    const selection = window.getSelection();
    const text = String(selection ? selection.toString() : "").trim();
    if (!text) return;
    clearTimeout(dictTimer);
    lookupSelectedWord(text);
  });
}

let workspaceEpoch = 0;
let jumpLockTarget = 0;
let jumpLockUntil = 0;
let engineRefreshTimer = null;
let engineRefreshTries = 0;
let engineRefreshInFlight = false;
let engineRefreshQuietUntil = 0;
let lastRowsSignature = "";
let currentDocumentUrl = "";
const pendingRowStatus = new Map();
// 已确认/已审校行默认不允许被旧快照或 metaOnly 缓存降级；只有本机真的发出
// 一次写回后才放行，避免「确认后等一会又变编辑」和「Ctrl+S 无修改变编辑」。
const statusDowngradeAllowed = new Set();
const statusVerifyTimers = new Map();
const statusVerifyInFlight = new Set();
const confirmWatchdogs = new Map();
const STATUS_RANK = { untranslated: 0, draft: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 };
function statusRank(status) { return STATUS_RANK[String(status || "")] ?? 0; }

function normalizeConfirmText(value) {
  return String(value == null ? "" : value)
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function clearConfirmWatchdog(key) {
  const state = confirmWatchdogs.get(String(key || ""));
  if (!state) return;
  if (state.timer) clearTimeout(state.timer);
  confirmWatchdogs.delete(String(key || ""));
}

async function runConfirmWatchdog(state) {
  const host = window.serapiHost;
  const key = String(state.key || "");
  if (!host || !host.invokeEngineApi || !key) return;
  const seg = segments.find((item) => String(item.key) === key);
  if (!seg) { clearConfirmWatchdog(key); return; }
  // 用户已经继续编辑/重写后，不再用旧确认内容干预。不要用 seg 对象的
  // _localEditSeq 做身份判据：状态刷新会替换 segments 对象，旧对象上的 seq
  // 会丢失，导致 watchdog 误以为用户编辑过而跳过（2026-11-30 真机复现）。
  if (seg._userEdited) {
        clearConfirmWatchdog(key);
    return;
  }
  try {
    let status = "";
    const meta = await host.invokeEngineApi("rowStatuses", [seg.key]).catch(() => null);
    if (meta && meta.ok && meta.value && Array.isArray(meta.value.rows)) {
      const found = meta.value.rows.find((row) => String(row.rowId) === key);
      if (found) status = String(found.status || "");
    }
    if (!status) {
      const listed = await host.invokeEngineApi("listRows", []).catch(() => null);
      const rows = listed && listed.ok && listed.value && Array.isArray(listed.value.rows)
        ? listed.value.rows : [];
      const row = rows.find((item) => Number(item.rowNo) === Number(seg.no));
      if (row) status = String(row.status || "");
    }
    if (statusRank(status) >= statusRank("confirmed")) {
      // 原生 autosave 可能晚到；确认态再观察一个短窗口，避免 watchdog
      // 刚好在 autosave 之前退出。
      if ((state.stableChecks || 0) < 1) {
        state.stableChecks = (state.stableChecks || 0) + 1;
        state.timer = setTimeout(() => runConfirmWatchdog(state), 3500);
        return;
      }
      clearConfirmWatchdog(key);
      return;
    }
    const listed = await host.invokeEngineApi("listRows", []).catch(() => null);
    const rows = listed && listed.ok && listed.value && Array.isArray(listed.value.rows)
      ? listed.value.rows : [];
    const row = rows.find((item) => Number(item.rowNo) === Number(seg.no));
    const actual = normalizeConfirmText(row && row.tgt);
    const expected = normalizeConfirmText(state.expectedText);
    if (!row || actual !== expected) {
      // 服务端内容已经被别的来源改过；不能拿旧内容重新确认。
            clearConfirmWatchdog(key);
      return;
    }
    if (state.attempt >= 1) {
            clearConfirmWatchdog(key);
      return;
    }
    state.attempt += 1;
        const reply = await host.invokeEngineApi("confirmSegment", [seg.no, seg.key]);
    const ok = !!(reply && reply.ok && reply.value && reply.value.ok);
        if (!ok) { clearConfirmWatchdog(key); return; }
    pendingRowStatus.set(key, { status: "confirmed", until: Date.now() + 12000 });
    statusDowngradeAllowed.delete(key);
    seg.status = "confirmed";
    noteFilterStatusChange(seg.no, "confirmed");
    renderSegmentList();
    if (segments[state.current] === seg) renderEditor(seg);
    $("#statusNote").textContent = `第 ${seg.no} 段 · 已重新确认`;
    state.timer = setTimeout(() => runConfirmWatchdog(state), 3500);
  } catch (_) {
    clearConfirmWatchdog(key);
  }
}

function armConfirmWatchdog(seg, expectedText, localSeq) {
  if (!seg || !seg.key || workspaceSource !== "engine-listRows") return;
  const key = String(seg.key);
  clearConfirmWatchdog(key);
  const state = {
    key, expectedText: String(expectedText == null ? "" : expectedText),
    localSeq: Number(localSeq) || 0, attempt: 0, timer: null,
  };
  confirmWatchdogs.set(key, state);
  state.timer = setTimeout(() => runConfirmWatchdog(state), 6000);
  }

function rowsSignature(rows) {
  return (rows || []).map((row) => [
    row && row.rowNo,
    row && (row.rowId || row.key || ""),
    row && row.status || "",
    row && row.locked ? 1 : 0,
    String(row && row.src || "").length,
    String(row && row.tgt || "").length,
    Array.isArray(row && row.srcTags) ? row.srcTags.length : 0,
    Array.isArray(row && row.tgtTags) ? row.tgtTags.length : 0,
    Number(row && row.maxLen) || 0,
  ].join(":" )).join("|");
}

function scheduleEngineRefresh(delay = 700) {
  clearTimeout(engineRefreshTimer);
  engineRefreshTimer = setTimeout(refreshWorkspaceFromEngine, delay);
}

async function refreshWorkspaceFromEngineInner(force = false) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar || engineRefreshInFlight || jumpBusy) return false;
  if (Date.now() < engineRefreshQuietUntil) return false;
  const activeEditing = segments[state.current];
  if (!force && activeEditing && (activeEditing._userEdited || activeEditing._dirty)) return false;
  const epoch = workspaceEpoch;
  const activeKey = segments[state.current] ? segments[state.current].key : "";
  engineRefreshInFlight = true;
  try {
    let info = null;
    try { info = await host.info(); } catch (_) {}
    const docUrl = String((info && info.engineUrl) || "");
    const docChanged = !!docUrl && docUrl !== currentDocumentUrl;
    if (docChanged) {
      jumpLockTarget = 0;
      jumpLockUntil = 0;
      statusDowngradeAllowed.clear();
      pendingRowStatus.clear();
      similarSeen.clear();
      similarFullCorpus = null;
      similarCandidates = [];
      virtualRowsEnabled = false;
      virtualTotal = 0;
      virtualDocumentUrl = "";
      virtualLoadedBlocks.clear();
      virtualLoadingBlocks.clear();
      similarDetailOpen = false;
      scheduleSimilarRefresh(180);
      resetDocumentFilterForDocumentChange();
      for (const timer of statusVerifyTimers.values()) clearTimeout(timer);
      statusVerifyTimers.clear();
    }
    const listed = await host.invokeEngineApi("listRows", []);
    if (listed && listed.ok && listed.value && listed.value.ok
        && Array.isArray(listed.value.rows) && listed.value.rows.length) {
      const rows = listed.value.rows;
      documentRowTotal = Number(listed.value.total) || rows.length;
      // A page reload can race the first periodic refresh: the full scaffold is
      // already in memory, but the document URL has not been seeded yet and the
      // reset above flipped the virtual flag. Re-activate the existing scaffold
      // instead of replacing it with the bridge's current row window.
      if (!virtualRowsEnabled && documentRowTotal
          && segments.length === documentRowTotal && segments.some((seg) => seg._virtual)) {
        virtualRowsEnabled = true;
        virtualTotal = documentRowTotal;
        virtualDocumentUrl = docUrl || currentDocumentUrl;
        if (docUrl) currentDocumentUrl = docUrl;
        renderSegmentList();
        return true;
      }
      if (virtualRowsEnabled && !docChanged && virtualTotal === documentRowTotal) {
        for (const row of rows) {
          const no = Number(row && row.rowNo);
          const seg = no >= 1 && no <= segments.length ? segments[no - 1] : null;
          if (!seg || seg._virtual) continue;
          if (row.status) seg.status = row.status;
          if (row.tgt !== undefined) seg.tgt = String(row.tgt || "");
          if (row.src !== undefined) seg.src = String(row.src || "");
          if (row.locked !== undefined) seg.locked = !!row.locked;
          if (row.maxLen !== undefined) seg.maxLen = Number(row.maxLen) || 0;
        }
        renderSegmentList();
        return true;
      }
      const signature = rowsSignature(rows);
      if (!force && workspaceSource === "engine-listRows" && segments.length && signature === lastRowsSignature) {
        return true;
      }
      const preservedKey = segments[state.current] ? segments[state.current].key : "";
      const normalized = await host.sidecar.call("workspace.normalize", {
        rows: listed.value.rows,
        project: { name: "memoQ", file: "", languages: "", progress: null },
      });
      if (normalized && normalized.ok && normalized.result) {
        if (epoch !== workspaceEpoch) return false;
        const liveActive = segments[state.current];
        if (!force && liveActive && (liveActive._userEdited || liveActive._dirty)) return false;
        // A periodic/status refresh must not replace the currently selected row
        // with a different window from the same document. That was the race that
        // pulled a successfully jumped row back to the previous active row.
        if (!force && activeKey && !docChanged
            && !normalized.result.segments.some((row) => row.key === activeKey)) {
          return false;
        }
        applySnapshot(normalized.result);
        if (docUrl) currentDocumentUrl = docUrl;
        if (!virtualRowsEnabled && documentRowTotal > segments.length) {
          enableVirtualRows(documentRowTotal, segments);
          renderSegmentList();
          const currentNo = segments[state.current] ? segments[state.current].no : 1;
          loadVirtualBlock(currentNo).catch(() => {});
        }
        updateDataSource();
        // Do not let an older list snapshot overwrite a just-confirmed row
        // before the native row-action result arrives.
        for (const seg of segments) {
          const pending = pendingRowStatus.get(String(seg.key));
          if (!pending) continue;
          if (Date.now() < pending.until && statusRank(seg.status) < statusRank(pending.status)) {
            // A list snapshot older than the last native action must not pull the
            // row status backwards (the "confirmed then draft" jitter).
            seg.status = pending.status;
          } else {
            pendingRowStatus.delete(String(seg.key));
          }
        }
        if (preservedKey && !docChanged) {
          const idx = segments.findIndex((seg) => seg.key === preservedKey);
          if (idx >= 0) state.current = idx;
        }
        renderSegmentList();
        renderContext();
        renderEditor(segments[state.current]);
        renderQA();
        renderHits();
        updateDataSource();
        lastRowsSignature = signature;
        // 快照状态来自行缓存；立即用服务端只读状态校正一次，避免旧缓存把
        // 已确认行批量降级成已编辑（左栏 6 行误报的直接来源）。
        setTimeout(() => { refreshVisibleStatuses().catch(() => {}); }, 0);
        loadSegmentDetail(state.current);
        engineRefreshTries = 0;
        toast(`memoQ 文档已就绪：${segments.length} 段`);
        return true;
      }
    }
  } catch (_) {}
  finally {
    engineRefreshInFlight = false;
  }
  engineRefreshTries += 1;
  if (engineRefreshTries < 40) {
    clearTimeout(engineRefreshTimer);
    engineRefreshTimer = setTimeout(refreshWorkspaceFromEngine, 3000);
  }
  return false;
}

async function refreshWorkspaceFromEngine(force = false) {
  const __perfT0 = PERF_ON ? performance.now() : 0;
  try {
    return await refreshWorkspaceFromEngineInner(force);
  } finally {
    if (PERF_ON) perfAdd("workspaceRefresh", performance.now() - __perfT0, { force: !!force });
  }
}

let engineDataPollTimer = null;

async function pollEngineForRealRows() {
  const host = window.serapiHost;
  if (!host || !host.info) return;
  try {
    // Do not gate this poll on Engine visibility: after login the user may open
    // a document while Engine is still hidden behind the workspace, and the
    // warm-attached BrowserView can serve listRows. Signature checks inside
    // refreshWorkspaceFromEngine keep this from re-rendering an unchanged list.
    await refreshWorkspaceFromEngine();
  } catch (_) {}
  engineDataPollTimer = setTimeout(pollEngineForRealRows, 3000);
}

function resetHeaderPlaceholder() {
  const projectEl = document.querySelector(".crumb-project");
  const fileEl = document.querySelector(".crumb-file");
  const langEl = document.querySelector(".crumb .lang");
  const sep = document.querySelector(".crumb svg");
  if (projectEl) projectEl.textContent = "memoQ";
  if (fileEl) { fileEl.textContent = ""; fileEl.style.display = "none"; }
  if (langEl) { langEl.textContent = ""; langEl.style.display = "none"; }
  if (sep) sep.style.display = "none";
  refreshPageMeta();
}

let statusSyncTimer = null;
let statusSyncInFlight = false;
let statusRefreshSeq = 0;

function scheduleStatusSync(delay) {
  clearTimeout(statusSyncTimer);
  statusSyncTimer = setTimeout(syncRowStatuses, delay || 1800);
}

function segmentRowId(seg) {
  const key = Number(seg && seg.key);
  if (Number.isFinite(key) && key >= 0) return key;
  const no = Number(seg && seg.no);
  return Number.isFinite(no) && no > 0 ? no - 1 : null;
}

// 左栏状态必须以服务端 meta.status 为准。listRows 返回的是 Engine 行缓存，
// 写入回包/旧窗口都可能让它比服务器旧；缓存快照一应用就会把已确认行批量
// 降级成“已编辑”。这里只做一次 metaOnly 只读刷新，不碰正文和缓存窗。
let freshStatusAvailable = null;
async function canUseFreshStatuses(host) {
  if (freshStatusAvailable !== null) return freshStatusAvailable;
  try {
    const caps = await host.invokeEngineApi("capabilities", []);
    freshStatusAvailable = !!(caps && caps.ok && caps.value && caps.value.ok
      && caps.value.features && caps.value.features.rowStatuses);
  } catch (_) {
    freshStatusAvailable = false;
  }
  return freshStatusAvailable;
}

// 旧版编辑器没有 rowStatuses：保留原来的 listRows 状态同步。
async function legacySyncRowStatuses(host) {
  try {
    const listed = await host.invokeEngineApi("listRows", []);
    if (!listed || !listed.ok || !listed.value || !listed.value.ok
        || !Array.isArray(listed.value.rows)) return false;
    const byNo = new Map();
    for (const row of listed.value.rows) byNo.set(Number(row.rowNo), row.status);
    let changed = false;
    for (const seg of segments) {
      const status = byNo.get(Number(seg.no));
      if (!status || status === seg.status) continue;
      const key = String(seg.key);
      if (!statusDowngradeAllowed.has(key)
          && statusRank(seg.status) >= statusRank("confirmed")
          && statusRank(status) < statusRank(seg.status)) {
        scheduleStatusVerification(seg);
        continue;
      }
      const pending = pendingRowStatus.get(key);
      if (pending && Date.now() < pending.until && statusRank(status) < statusRank(pending.status)) continue;
      seg.status = status;
      noteFilterStatusChange(seg.no, status);
      changed = true;
    }
    if (changed) {
      renderSegmentList();
      const current = segments[state.current];
      if (current) {
        $("#targetState").textContent = statusLabel(current.status);
        $("#statusNote").textContent = `第 ${current.no} 段 · ${statusLabel(current.status)}`;
      }
    }
    return changed;
  } catch (_) {
    return false;
  }
}

function applyVerifiedStatus(seg, status) {
  if (!seg || !status || seg.status === status) return false;
  seg.status = status;
  noteFilterStatusChange(seg.no, status);
  renderSegmentList();
  const current = segments[state.current];
  if (current && String(current.key) === String(seg.key)) {
    $("#targetState").textContent = statusLabel(current.status);
    $("#statusNote").textContent = `第 ${current.no} 段 · ${statusLabel(current.status)}`;
  }
  return true;
}

// A stale metaOnly/listRows read must not downgrade a just-confirmed row. If
// two independent native reads agree on a lower status, the local optimistic
// value is wrong and must be corrected (e.g. a confirm that never reached the
// server). If they disagree, keep the higher local status.
async function verifyStatusWithTwoSources(key, expectedStatus) {
  if (statusVerifyInFlight.has(key)) return;
  statusVerifyInFlight.add(key);
  try {
    const seg = segments.find((item) => String(item.key) === String(key));
    if (!seg || seg.status !== expectedStatus) return;
    const pending = pendingRowStatus.get(key);
    if (pending && Date.now() < pending.until) return;
    const id = segmentRowId(seg);
    if (id === null) return;
    const host = window.serapiHost;
    if (!host || !host.invokeEngineApi) return;
    let current = segments.find((item) => String(item.key) === String(key));
    if (!current || current.status !== expectedStatus) return;
    const readSources = async () => {
      const [metaReply, listReply] = await Promise.all([
        host.invokeEngineApi("rowStatuses", [id]),
        host.invokeEngineApi("listRows", []),
      ]);
      const metaRows = metaReply && metaReply.ok && metaReply.value && metaReply.value.rows;
      const metaStatus = Array.isArray(metaRows) && metaRows[0] ? metaRows[0].status : "";
      const listed = listReply && listReply.ok && listReply.value && listReply.value.rows;
      const listRow = Array.isArray(listed)
        ? listed.find((row) => Number(row.rowNo) === Number(current.no)) : null;
      const listStatus = listRow && listRow.status ? listRow.status : "";
      return { metaStatus, listStatus };
    };
    let { metaStatus, listStatus } = await readSources();
    current = segments.find((item) => String(item.key) === String(key));
    if (!current || current.status !== expectedStatus) return;
    const lower = (status) => !!status && statusRank(status) < statusRank(current.status);
    const accepted = () => {
      const metaLower = lower(metaStatus);
      const listLower = lower(listStatus);
      return (metaLower && listLower)
        || (!metaStatus && listLower)
        || (metaLower && !listStatus);
    };
    // A conflict or a missing metaOnly row is not enough to decide. Refresh the
    // single Engine row cache (read-only) and ask again; this is also the path
    // that catches an edit made directly in memoQ before the next bulk poll.
    let forcedRefresh = false;
    if (!accepted() && (lower(metaStatus) || lower(listStatus) || !metaStatus || !listStatus)) {
      await host.invokeEngineApi("refreshRowCacheByRow", [current.no]).catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 320));
      const reread = await readSources();
      metaStatus = reread.metaStatus;
      listStatus = reread.listStatus;
      current = segments.find((item) => String(item.key) === String(key));
      if (!current || current.status !== expectedStatus) return;
      forcedRefresh = true;
    }
    if (forcedRefresh) {
      // After a forced single-row read, the Engine row cache is the tie-breaker:
      // it is what memoQ's own grid shows. metaOnly may still be stale.
      if (listStatus && statusRank(listStatus) < statusRank(current.status)) {
        applyVerifiedStatus(current, listStatus);
      } else if (!listStatus && metaStatus && statusRank(metaStatus) < statusRank(current.status)) {
        applyVerifiedStatus(current, metaStatus);
      }
    } else if (accepted()) {
      applyVerifiedStatus(current, metaStatus || listStatus);
    }
  } catch (_) {
  } finally {
    statusVerifyInFlight.delete(key);
  }
}

function scheduleStatusVerification(seg) {
  if (!seg || !seg.key) return;
  const key = String(seg.key);
  if (statusVerifyTimers.has(key)) return;
  const expectedStatus = seg.status;
  const timer = setTimeout(() => {
    statusVerifyTimers.delete(key);
    verifyStatusWithTwoSources(key, expectedStatus).catch(() => {});
  }, 2400);
  statusVerifyTimers.set(key, timer);
}

const pendingStatusEventIds = new Set();
let statusEventTimer = null;
let statusEventInFlight = false;

function applyEventStatus(seg, status) {
  if (!seg || !status || seg.status === status) return false;
  const key = String(seg.key);
  const pending = pendingRowStatus.get(key);
  if (pending && Date.now() < pending.until && statusRank(status) < statusRank(pending.status)) return false;
    if (pending) pendingRowStatus.delete(key);
  seg.status = status;
  noteFilterStatusChange(seg.no, status);
  return true;
}

// Engine 的状态单元格变化会带 rowIds；只刷新这几行，不重新拉全文档。
// 这是“实时同步”的主路径；metaOnly 批量刷新只做兜底。
function scheduleStatusForRowIds(rowIds) {
  const list = Array.isArray(rowIds) ? rowIds : [];
  for (const id of list) {
    if (id !== null && id !== undefined && String(id) !== "") pendingStatusEventIds.add(String(id));
  }
  if (!pendingStatusEventIds.size) return;
  clearTimeout(statusEventTimer);
  statusEventTimer = setTimeout(() => {
    const ids = Array.from(pendingStatusEventIds);
    pendingStatusEventIds.clear();
    refreshStatusesForRowIds(ids).catch(() => {});
  }, 120);
}

async function refreshStatusesForRowIds(rowIds) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !segments.length) return false;
  if (statusEventInFlight) return false;
  const wanted = new Set((rowIds || []).map((id) => String(id)));
  const targets = segments.filter((seg) => wanted.has(String(segmentRowId(seg))));
  if (!targets.length) return false;
  statusEventInFlight = true;
  try {
    const [metaReply, listReply] = await Promise.all([
      host.invokeEngineApi("rowStatuses", Array.from(wanted)),
      host.invokeEngineApi("listRows", []),
    ]);
    const value = metaReply && metaReply.ok ? metaReply.value : null;
    const fresh = new Map();
    if (value && value.ok && Array.isArray(value.rows)) {
      for (const row of value.rows) fresh.set(String(row.rowId), row.status);
    }
    const listed = listReply && listReply.ok && listReply.value && listReply.value.rows;
    const byNo = new Map(Array.isArray(listed)
      ? listed.map((row) => [Number(row.rowNo), row.status]) : []);
    let changed = false;
    const unresolved = [];
    for (const seg of targets) {
      const metaStatus = fresh.get(String(segmentRowId(seg))) || "";
      const listStatus = byNo.get(Number(seg.no)) || "";
      if (metaStatus && listStatus && metaStatus !== listStatus) {
        // An Engine status-cell event is the strongest signal; when the two
        // native reads disagree, refresh this single row and decide below.
        unresolved.push(seg);
        continue;
      }
      const status = listStatus || metaStatus;
      if (status) {
        if (applyEventStatus(seg, status)) changed = true;
      } else {
        unresolved.push(seg);
      }
    }
    // metaOnly 偶尔省略行或与 Engine 快照冲突；强制刷新这几行的完整缓存再读。
    if (unresolved.length) {
      for (const seg of unresolved) {
        await host.invokeEngineApi("refreshRowCacheByRow", [seg.no]).catch(() => {});
      }
      await new Promise((resolve) => setTimeout(resolve, 280));
      const after = await host.invokeEngineApi("listRows", []);
      const rows = after && after.ok && after.value && after.value.rows;
      if (Array.isArray(rows)) {
        const resolved = new Map(rows.map((row) => [Number(row.rowNo), row.status]));
        for (const seg of unresolved) {
          const status = resolved.get(Number(seg.no));
          if (status && applyEventStatus(seg, status)) changed = true;
        }
      }
    }
    if (changed) {
      renderSegmentList();
      const current = segments[state.current];
      if (current) {
        $("#targetState").textContent = statusLabel(current.status);
        $("#statusNote").textContent = `第 ${current.no} 段 · ${statusLabel(current.status)}`;
      }
    }
    return changed;
  } catch (_) {
    return false;
  } finally {
    statusEventInFlight = false;
  }
}

async function refreshVisibleStatuses() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return false;
  if (workspaceSource !== "engine-listRows" || !segments.length) return false;
  if (statusSyncInFlight || segLoadMoreInFlight || jumpBusy) return false;
  if (!(await canUseFreshStatuses(host))) return legacySyncRowStatuses(host);
  const ids = segments.map(segmentRowId).filter((id) => id !== null);
  if (!ids.length) return false;
  const __perfT0 = PERF_ON ? performance.now() : 0;
  statusSyncInFlight = true;
  const seq = ++statusRefreshSeq;
  try {
    const reply = await host.invokeEngineApi("rowStatuses", [ids]);
    if (seq !== statusRefreshSeq) return false;
    const value = reply && reply.ok ? reply.value : null;
    if (!value || !value.ok || !Array.isArray(value.rows)) return false;
    const fresh = new Map();
    for (const row of value.rows) fresh.set(String(row.rowId), row.status);
    let changed = false;
    let missingSettled = 0;
    for (const seg of segments) {
      const status = fresh.get(String(segmentRowId(seg)));
      if (!status) {
        // metaOnly can omit a row entirely. For settled rows, verify through
        // the row cache instead of silently keeping a stale local status.
        if (missingSettled < 8 && statusRank(seg.status) >= statusRank("confirmed")) {
          scheduleStatusVerification(seg);
          missingSettled += 1;
        }
        continue;
      }
      const key = String(seg.key);
      const allowDowngrade = statusDowngradeAllowed.has(key);
      // metaOnly 也可能比服务端状态旧；没有本机写回时，不能把已确认/已审校
      // 行降级成已编辑（E71 长文档实测的直接症状）。
      if (!allowDowngrade && statusRank(seg.status) >= statusRank("confirmed")
          && statusRank(status) < statusRank(seg.status)) {
        scheduleStatusVerification(seg);
        continue;
      }
      const pending = pendingRowStatus.get(key);
      // 确认/拒绝的请求还在途时，允许短暂保留乐观状态；过期后以服务端为准。
      if (pending && Date.now() < pending.until && statusRank(status) < statusRank(pending.status)) continue;
      if (pending) pendingRowStatus.delete(key);
      if (seg.status !== status) {
                seg.status = status;
        noteFilterStatusChange(seg.no, status);
        changed = true;
        if (allowDowngrade && statusRank(status) < statusRank("confirmed")) statusDowngradeAllowed.delete(key);
      }
    }
    if (changed) {
      renderSegmentList();
      const current = segments[state.current];
      if (current) {
        $("#targetState").textContent = statusLabel(current.status);
        $("#statusNote").textContent = `第 ${current.no} 段 · ${statusLabel(current.status)}`;
      }
    }
    return changed;
  } catch (_) {
    return false;
  } finally {
    statusSyncInFlight = false;
    if (PERF_ON) perfAdd("rowStatuses", performance.now() - __perfT0, { rows: ids.length });
  }
}

async function syncRowStatuses() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) { scheduleStatusSync(2500); return; }
  if (workspaceSource !== "engine-listRows") { scheduleStatusSync(2500); return; }
  if (segLoadMoreInFlight || jumpBusy) { scheduleStatusSync(2500); return; }
  await refreshVisibleStatuses();
  // Bulk reconciliation only. Real edits arrive through rows-updated rowIds and
  // refresh 1–2 rows immediately; polling all 628 rows every 3s was unnecessary.
  const delay = segments.length > 1200 ? 18000 : segments.length > 400 ? 12000 : 8000;
  scheduleStatusSync(delay);
}

let loadedStatusRefreshTimer = null;
let loadedStatusRefreshInFlight = false;

function scheduleLoadedStatusRefresh(delay) {
  clearTimeout(loadedStatusRefreshTimer);
  loadedStatusRefreshTimer = setTimeout(async () => {
    if (loadedStatusRefreshInFlight || workspaceSource !== "engine-listRows") return;
    if (!segments.length || segments.length > 30) return;
    loadedStatusRefreshInFlight = true;
    try {
      for (const seg of segments) {
        await host().invokeEngineApi("refreshRowCacheByRow", [seg.no]).catch(() => {});
      }
    } finally {
      loadedStatusRefreshInFlight = false;
      scheduleStatusSync(120);
    }
  }, delay || 350);
}

function host() { return window.serapiHost; }

let detailSyncTimer = null;
let detailSyncInFlight = false;

function scheduleDetailSync(delay) {
  clearTimeout(detailSyncTimer);
  detailSyncTimer = setTimeout(async () => {
    if (detailSyncInFlight || workspaceSource !== "engine-listRows") return;
    const seg = segments[state.current];
    if (!seg) return;
    detailSyncInFlight = true;
    try {
      seg._detailLoaded = false;
      await loadSegmentDetail(state.current);
    } catch (_) {}
    detailSyncInFlight = false;
  }, delay || 700);
}

function initEngineEvents() {
  const host = window.serapiHost;
  if (!host || !host.onEngineEvent) return;
  host.onEngineEvent((event) => {
    if (!event) return;
if (event.type === "row-action-result") {
      const d = event.data || {};
          }
    if (event.type === "segment-info") {
      const d = event.data || {};
          }
    if (event.type === "preview-context") {
      const d = event.data || {};
      const first = Array.isArray(d.rows) ? d.rows[0] : null;
          }
    if (event.type === "engine-nav-failed") {
      // The host already moved focus back to the workspace; show why instead of
      // leaving the user with a blank Engine pane.
      showConnectError(String((event.data && event.data.message) || "memoQ 页面打不开"));
      return;
    }
    if (event.type === "bridge-ready" || event.type === "rows-updated" || event.type === "row-changed") {
      const evRows = event.data && Array.isArray(event.data.rowIds) ? event.data.rowIds : [];
            if (event.type === "bridge-ready") freshStatusAvailable = null;
      if (event.type === "bridge-ready" || event.type === "rows-updated") { refreshPageMeta(); refreshTagProfile(false); }
      if (event.type === "rows-updated" && event.data && Array.isArray(event.data.rowIds)
          && event.data.rowIds.length) {
        scheduleStatusForRowIds(event.data.rowIds);
      }
      scheduleStatusSync(250);
      if (event.type === "rows-updated") scheduleLoadedStatusRefresh(300);
      if (event.type === "rows-updated" || event.type === "row-changed") noteRowsUpdatedForFilter();
      scheduleDetailSync(750);
      engineRefreshTries = 0;
      scheduleEngineRefresh(event.type === "bridge-ready" ? 1200 : 500);
      return;
    }
    if (event.type === "filter-error") {
      toast("memoQ 过滤失败：" + String((event.data && event.data.err) || "unknown"));
      return;
    }
    if (event.type === "concordance-results") {
      if (String(event.data && event.data.req) !== String(concordanceState.req)) return;
      renderConcordanceResults(event.data || {});
      return;
    }
    if (event.type === "concordance-error") {
      if (String(event.data && event.data.req) !== String(concordanceState.req)) return;
      clearTimeout(concordanceState.timer);
      const status = document.querySelector("#concordanceStatus");
      if (status) status.textContent = "检索失败：" + String((event.data && event.data.err) || "未知错误").slice(0, 140);
      return;
    }
    if (event.type === "row-action-result") {
      const d = event.data || {};
      const rowNo = Number(d.rowNo);
      const seg = segments.find((s2) => Number(s2.no) === rowNo);
      if (!seg) return;
      if (d.ok) {
        const raw = String(d.mappedStatus || d.status || "").toLowerCase();
        const mapped = d.mappedStatus
          || (/reviewer2|proofread|r2/.test(raw) ? "reviewer2"
            : /reviewer1|r1/.test(raw) ? "reviewer1"
            : /confirm/.test(raw) ? "confirmed" : "edited");
        seg.status = mapped;
        seg._hasUnsaved = false;
        noteFilterStatusChange(seg.no, mapped);
        // 只保护很短一段时间，让随后到达的只读状态刷新收敛；不再永久钉住，
        // 否则服务端真的回退时左栏会一直显示“已确认”。
        pendingRowStatus.set(String(seg.key), { status: mapped, until: Date.now() + 5000 });
        clearDraft(seg);
        renderSegmentList();
        if (segments[state.current] === seg) renderEditor(seg);
        $("#statusNote").textContent = `第 ${seg.no} 段 · ${statusLabels[mapped] || mapped}`;
        toast(`第 ${seg.no} 段 · ${statusLabels[mapped] || mapped}`);
        setTimeout(() => { refreshVisibleStatuses().catch(() => {}); }, 500);
      } else {
        pendingRowStatus.delete(String(seg.key));
        renderSegmentList();
        if (segments[state.current] === seg) renderEditor(seg);
        $("#statusNote").textContent = `第 ${seg.no} 段 · 确认未生效`;
        toast("确认未生效：" + String(d.err || "服务端未返回确认状态").slice(0, 100));
        refreshVisibleStatuses().catch(() => {});
      }
      return;
    }
    if (/^term-/.test(String(event.type || ""))) { handleTermEvent(event); return; }
    if (event.type === "segment-info") { applySegmentInfo(event.data || {}); return; }
    if (event.type !== "preview-context") return;
    const data = event.data || {};
    if (!data.ok || !Array.isArray(data.rows) || !segments[state.current]) return;
    applyPreviewContext(data.rows);
    applyContextRows(data.rows, segments[state.current].no, segments[state.current].src);
  });
}

async function loadSegmentDetail(index) {
  if (workspaceSource !== "engine-listRows") return;
  const host = window.serapiHost;
  const seg = segments[index];
  if (!host || !host.invokeEngineApi || !host.sidecar || !seg) return;
  if (seg._virtual || !seg.key) {
    virtualPriorityUntil = Date.now() + 1200;
    loadVirtualBlock(seg.no).catch(() => {});
    return;
  }
  if (seg._detailLoaded) {
    // The detail endpoint only runs once per segment. TM/TB must still refresh
    // when the translator comes back to this row; the hits cache makes it instant.
    if (segments[state.current] === seg) loadHitsForSegment(seg, index);
    return;
  }
  seg._detailLoaded = true;
  seg._detailLoading = true;
  seg._detailUnavailable = false;
  if (segments[state.current] === seg) renderEditor(seg);
  const editSeqAtRead = Number(seg._localEditSeq) || 0;
  if (workspaceSource === "engine-listRows") {
    qaIssues = [];
    hits = [];
    renderQA();
    renderHits();
  }
  try {
    let raw = null;
    let detail = null;
    const readDetail = async () => {
      const reply = await host.invokeEngineApi("readSegment", [seg.key]);
      if (!reply || !reply.ok || !reply.value) return null;
      const normalized = await host.sidecar.call("workspace.normalize_segment", { segment: reply.value });
      if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) return null;
      const candidate = normalized.result.segment || {};
      // readSegment can fall back to the active view. A detail for another row
      // must never overwrite this row's identity (no/key/rowId).
      if (Number(candidate.no) !== Number(seg.no)) return null;
      if (candidate.key !== undefined && String(candidate.key) !== String(seg.key)) return null;
      raw = reply;
      return candidate;
    };
    // Plain selection/auto-advance must never focus the Engine row: activating
    // a row can flash the Engine surface and make memoQ rewrite its status.
    // If the virtual grid has not rendered this row, keep the loading
    // placeholder instead of activating or showing old detail.
    detail = await readDetail();
    if (!detail) {
      seg._detailLoaded = false;
      seg._detailLoading = false;
      seg._detailUnavailable = true;
      if (segments[state.current] === seg) {
        renderEditor(seg);
        // Hits are rowId-based and do not need the Engine detail view. Load
        // them even when the virtual row is not rendered/activated.
        loadHitsForSegment(seg, index).catch(() => {});
        scheduleHitsPrefetch(seg, index);
      }
      return;
    }
    seg._detailUnavailable = false;
    const safeDetail = Object.assign({}, detail);
    delete safeDetail.no; delete safeDetail.key; delete safeDetail.rowId;
    const localEditing = !!seg._userEdited
      || (Number(seg._localEditSeq) || 0) !== editSeqAtRead;
    let restoredDraft = false;
    if (localEditing) {
      // The request may have been issued before the translator started typing.
      // Merge metadata/status only; never replace the live target model or DOM.
      const metadata = Object.assign({}, safeDetail);
      delete metadata.tgt;
      delete metadata.tgtLines;
      delete metadata.tgtRuns;
      delete metadata.tgtTags;
      Object.assign(seg, metadata);
      seg._hasTags = Array.isArray(seg.tgtRuns)
        && seg.tgtRuns.some((line) => Array.isArray(line)
          && line.some((run) => run && run.t === "tag"));
    } else {
      Object.assign(seg, safeDetail);
      seg._serverTgt = String(seg.tgt || "");
      restoredDraft = restoreDraft(seg);
      seg._hasTags = Array.isArray(raw.value.tokens) && raw.value.tokens.some((t) => t && t.t === "tag");
    }
    if (segments[state.current] !== seg) return;
    // Start the slow TM/TB request alongside segmentInfo/QA instead of after
    // all detail work finishes. The hits pane owns its own loading state.
    loadHitsForSegment(seg, index).catch(() => {});
    try {
      const info = await host.invokeEngineApi("segmentInfo", [seg.no]);
      if (info && info.ok && info.value && info.value.ok) {
        seg.contextId = info.value.contextId || "";
        seg.originalId = info.value.originalId || "";
        seg.comments = Array.isArray(info.value.comments) ? info.value.comments.length : 0;
        if (info.value.speaker) seg.speaker = String(info.value.speaker);
      }
    } catch (_) {}
    if (!localEditing && host.lintEngine) {
      const config = await ensureQaConfig();
      const projectQa = tagProfileSettings || {};
      const lint = await host.lintEngine({
        rules: config.rules,
        options: config.options,
        source: raw.value.srcTokens || [],
        target: raw.value.tokens || [],
        terms: [],
        lineLimit: Number(projectQa.lineLimit) || 0,
        rowLimit: Number(projectQa.rowLimit) || 0,
        maxLines: Number(projectQa.maxLines) || 0,
        compareSourceLines: !!projectQa.compareSourceLines,
        compareSourceMaxLine: !!projectQa.compareSourceMaxLine,
        weighted: projectQa.weighted !== false,
      });
      if (lint && lint.ok && lint.result && lint.result.ok) {
        qaIssues = (lint.result.warnings || []).map((w) => ({
          severity: ["digits", "terms", "tags"].includes(w.rule) ? "error" : "warn",
          rule: w.label || w.rule || "",
          ruleKey: w.rule || "",
          msg: w.message || "",
          line: Math.max(0, Number(w.line) || 0),
          match: "",
          tagLabel: w.tagLabel || w.tagValue || "",
          tagNo: w.tagNo || "",
          tagMissing: !!w.tagMissing,
        }));
        seg.qa = qaIssues.length;
      }
    }
    renderSegmentList();
    renderQA();
    if (!localEditing) {
      renderEditor(seg);
    } else {
      // Keep the caret/content exactly where the translator left it.
      $("#targetState").textContent = statusLabels[seg.status] || seg.status;
      applyLimitSnapshot(seg, computeLimitSnapshot(seg));
    }
    seg._detailLoading = false;
    if (restoredDraft) toast("已恢复本地草稿");
    else if (seg._draftConflict) toast("本地草稿与服务器版本不一致，未自动覆盖");
    loadHitsForSegment(seg, index);
    scheduleHitsPrefetch(seg, index);
    loadContextForSegment(seg, index);
    $("#statusNote").textContent = localEditing
      ? `第 ${seg.no} 段 · 本地编辑已保留`
      : `第 ${seg.no} 段 · 已载入译文`;
  } catch (_) {
    seg._detailLoaded = false;
    seg._detailLoading = false;
    seg._detailUnavailable = true;
    if (segments[state.current] === seg) renderEditor(seg);
  }
}

function selectSegment(no, source) {
  const idx = segments.findIndex((s) => Number(s.no) === Number(no)); if (idx < 0) return;
    if (jumpLockTarget && Number(no) !== jumpLockTarget) { jumpLockTarget = 0; jumpLockUntil = 0; }
  paneSelectionMemory.source = "";
  paneSelectionMemory.target = "";
  clearPaneSelectionHighlights();
  const previous = segments[state.current];
  if (previous && previous._dirty) saveDraft(previous, draftLinesFromDom(), buildTargetTokensFromDom());
  state.current = idx;
  qaFocus = null;
  clearQaFocusHighlight();
  clearTimeout(hitsAutoRefreshTimer);
  hits = [];
  hitsLoading = true;
  state.selectedHit = 0;
  const chosen = segments[idx];
  if (chosen) {
    if (!chosen.previewTextLines) chosen.previewTextLines = [];
    if (!chosen._detailLoaded) {
      chosen._detailLoading = true;
      chosen._detailUnavailable = false;
    }
  }
  renderHits();
  renderSegmentList(); renderContext(); renderEditor(chosen);
  $("#statusNote").textContent = `第 ${segments[idx].no} 段 · ${statusLabels[segments[idx].status]}`;
  document.querySelector(`#segList .seg[data-no="${no}"]`)?.scrollIntoView({ block: "nearest" });
  loadSegmentDetail(idx);
  similarDetailOpen = false;
  scheduleSimilarRefresh(100);
}

/* ---- 全文过滤：状态分类 + 原文/译文条件 ----
 *
 * 策略（与 docs/FULL_DOCUMENT_OPS.md 一致）：
 *   1) 分类（全部/确认/R1/R2/拒绝）只做一次整份文档状态扫描
 *      （rowStatuses metaOnly，分块），之后在全文状态索引上按分类重新判定；
 *   2) 原文/译文本搜索与叠加条件复用一次整份文档扫描（scanRows entireRow），
 *      结果缓存复用，输入 debounce 后只过滤一次；
 *   3) 两者都用“整份文档命中段号”驱动段列表，段号保持真实文档段号，
 *      写回/确认仍按 rowId；不再在已加载块上做局部状态过滤冒充全文；
 *   4) memoQ 新版 filterSet 只有 source/target 文本字段证据，没有状态字段证据，
 *      因此状态分类不走原生 filter（待真机验证原生字段）；原生过滤代码仍保留在
 *      bridge/filter_api.js 供后续真机确认。
 */
const filterBar = document.querySelector("#filterBar");
const filterText = document.querySelector("#filterText");
const filterClear = document.querySelector("#filterClear");
const FILTER_STATUS_TTL_MS = 5000;
const FILTER_CORPUS_TTL_MS = 120000;
const FILTER_STATUS_CHUNK = 800;
const FILTER_SCAN_CHUNK = 300;
const FILTER_TEXT_DEBOUNCE_MS = 350;
const filterRunState = window.SerapiFullFilter ? window.SerapiFullFilter.createRunState() : { seq: 0 };
let filterStatusIndex = { doc: "", at: 0, total: 0, byNo: new Map(), inFlight: null, inFlightKey: "", gen: 0 };
let filterTextCorpus = { doc: "", at: 0, total: 0, rows: [], byNo: new Map(), inFlight: null, inFlightKey: "", gen: 0 };
let filterHits = [];
let filterMeta = null;
let filterIsActive = false;
let filterBusy = false;
let filterSavedScrollTop = null;
let filterDebounceTimer = 0;
let filterRecomputeTimer = 0;

function filterDocumentKey() {
  const fromUrl = String(currentDocumentUrl || virtualDocumentUrl || "");
  if (fromUrl) return fromUrl;
  return workspaceSource === "engine-listRows" ? "rows:" + (Number(documentRowTotal) || 0) : "";
}

function resetDocumentFilterCaches() {
  const statusCache = filterStatusIndex;
  statusCache.gen += 1;
  statusCache.doc = ""; statusCache.at = 0; statusCache.total = 0;
  statusCache.byNo = new Map(); statusCache.inFlight = null; statusCache.inFlightKey = "";
  const corpus = filterTextCorpus;
  corpus.gen += 1;
  corpus.doc = ""; corpus.at = 0; corpus.total = 0; corpus.patchedAt = 0;
  corpus.rows = []; corpus.byNo = new Map(); corpus.inFlight = null; corpus.inFlightKey = "";
}

function setFilterInfo(text, busy) {
  const el = document.querySelector("#filterInfo");
  if (!el) return;
  el.textContent = text || "";
  el.hidden = !text;
  el.classList.toggle("busy", !!busy);
}

function setFilterBusy(busy, text) {
  filterBusy = !!busy;
  const list = document.querySelector("#segList");
  if (list) list.setAttribute("aria-busy", busy ? "true" : "false");
  if (busy) {
    setFilterInfo(text || "筛选中…", true);
    const count = document.querySelector("#segCount");
    if (count) count.textContent = "…";
  } else {
    setFilterInfo("", false);
  }
}

function renderFilterSummary() {
  if (filterBusy) return;
  if (!filterIsActive || !filterMeta) { setFilterInfo(""); return; }
  const mod = window.SerapiFullFilter;
  const total = Number(filterMeta.total) || Number(documentRowTotal) || segments.length;
  const parts = [];
  const label = mod && filterMeta.category !== "all" ? mod.categoryLabel(filterMeta.category) : "";
  if (label) parts.push("状态 " + label);
  const query = String(filterMeta.query || "").trim();
  if (query) parts.push("关键词 " + (query.length > 12 ? query.slice(0, 12) + "…" : query));
  const condCount = Array.isArray(filterMeta.conditions) ? filterMeta.conditions.length : 0;
  if (condCount) parts.push("条件 " + condCount);
  parts.push("全文 " + Number(total).toLocaleString() + " 段");
  parts.push("命中 " + filterHits.length.toLocaleString() + " 段");
  if (filterMeta.unknownStatus) parts.push(filterMeta.unknownStatus + " 段状态未知未计入");
  if (filterMeta.missingRows) parts.push(filterMeta.missingRows + " 段正文缺失未计入");
  setFilterInfo(parts.join(" · "));
}

function filterStatusIndexFresh() {
  const cache = filterStatusIndex;
  const doc = filterDocumentKey();
  const total = Number(documentRowTotal) || 0;
  return !!doc && cache.doc === doc && cache.total === total && cache.byNo.size > 0
    && (Date.now() - cache.at) < FILTER_STATUS_TTL_MS;
}

function filterTextCorpusFresh() {
  const cache = filterTextCorpus;
  const doc = filterDocumentKey();
  const total = Number(documentRowTotal) || 0;
  return !!doc && cache.doc === doc && cache.total === total && cache.byNo.size > 0
    && cache.rows.length >= total && (Date.now() - cache.at) < FILTER_CORPUS_TTL_MS;
}

// 全文状态扫描：整份文档的归一化状态（rowStatuses metaOnly，不读正文）。
// 缺失行重试一次；仍缺失则按“状态未知”计数，绝不猜状态、也不把局部结果当全文。
async function loadFullStatusIndex() {
  const host = window.serapiHost;
  const doc = filterDocumentKey();
  const total = Number(documentRowTotal) || 0;
  if (!host || !host.invokeEngineApi) throw new Error("Engine 未就绪");
  if (!doc) throw new Error("文档尚未就绪");
  if (!total) throw new Error("文档总段数未知");
  if (!(await canUseFreshStatuses(host))) throw new Error("当前编辑器不支持全文状态读取");
  const cache = filterStatusIndex;
  if (filterStatusIndexFresh()) return { doc, total, byNo: cache.byNo };
  const key = doc + "|" + total;
  if (cache.inFlight && cache.inFlightKey === key) return cache.inFlight;
  const gen = cache.gen;
  const collect = (rows) => {
    const byNo = new Map();
    for (const row of rows || []) {
      const status = String((row && row.status) || "");
      let no = Number(row && row.rowNo);
      if (!Number.isFinite(no) || no < 1) no = Number(row && row.rowId) + 1;
      if (Number.isFinite(no) && no >= 1 && status) byNo.set(no, status);
    }
    return byNo;
  };
  let promise;
  promise = (async () => {
    const ids = [];
    for (let i = 0; i < total; i += 1) ids.push(i);
    const byNo = new Map();
    for (let start = 0; start < ids.length; start += FILTER_STATUS_CHUNK) {
      const chunk = ids.slice(start, start + FILTER_STATUS_CHUNK);
      const reply = await host.invokeEngineApi("rowStatuses", [chunk]);
      if (cache.gen !== gen) throw new Error("全文状态扫描已被文档切换取消");
      if (!reply || !reply.ok || !reply.value || !reply.value.ok || !Array.isArray(reply.value.rows)) {
        throw new Error("全文状态读取失败" + (reply && reply.error ? "：" + String(reply.error) : ""));
      }
      const part = collect(reply.value.rows);
      for (const [no, status] of part) byNo.set(no, status);
    }
    const missing = [];
    for (let no = 1; no <= total; no += 1) if (!byNo.has(no)) missing.push(no - 1);
    if (missing.length && missing.length <= FILTER_STATUS_CHUNK) {
      const reply = await host.invokeEngineApi("rowStatuses", [missing]);
      if (cache.gen !== gen) throw new Error("全文状态扫描已被文档切换取消");
      if (reply && reply.ok && reply.value && reply.value.ok && Array.isArray(reply.value.rows)) {
        const part = collect(reply.value.rows);
        for (const [no, status] of part) byNo.set(no, status);
      }
    }
    const result = { doc, total, byNo };
    if (cache.gen === gen) {
      cache.doc = doc; cache.total = total; cache.byNo = byNo; cache.at = Date.now();
    }
    return result;
  })();
  cache.inFlight = promise;
  cache.inFlightKey = key;
  promise.then(() => {
    if (cache.inFlight === promise) { cache.inFlight = null; cache.inFlightKey = ""; }
  }, () => {
    if (cache.inFlight === promise) { cache.inFlight = null; cache.inFlightKey = ""; }
  });
  return promise;
}

// 全文语料扫描：scanRows（entireRow）一次性读取整份文档，缓存复用；
// 不替换可见窗口，不改变 virtualRowsEnabled 骨架。条数不足时明确失败，
// 不允许把“只读了一部分”的结果当成全文过滤结果。
async function loadFullTextCorpus() {
  const host = window.serapiHost;
  const doc = filterDocumentKey();
  const total = Number(documentRowTotal) || 0;
  if (!host || !host.invokeEngineApi || !host.sidecar) throw new Error("Engine 未就绪");
  if (!doc) throw new Error("文档尚未就绪");
  if (!total) throw new Error("文档总段数未知");
  const cache = filterTextCorpus;
  if (filterTextCorpusFresh()) return { doc, total, rows: cache.rows, byNo: cache.byNo };
  const key = doc + "|" + total;
  if (cache.inFlight && cache.inFlightKey === key) return cache.inFlight;
  const gen = cache.gen;
  let promise;
  promise = (async () => {
    const reply = await host.invokeEngineApi("scanRows", [FILTER_SCAN_CHUNK]);
    if (cache.gen !== gen) throw new Error("全文读取已被文档切换取消");
    if (!reply || !reply.ok || !reply.value || !reply.value.ok || !Array.isArray(reply.value.rows)) {
      throw new Error("全文读取失败" + (reply && reply.error ? "：" + String(reply.error) : ""));
    }
    const rows = reply.value.rows;
    if (rows.length < total) {
      throw new Error(`全文读取不完整（${rows.length}/${total}），已保留上次筛选`);
    }
    const normalized = await host.sidecar.call("workspace.normalize", {
      rows,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    });
    if (cache.gen !== gen) throw new Error("全文读取已被文档切换取消");
    if (!normalized || !normalized.ok || !normalized.result || !Array.isArray(normalized.result.segments)) {
      throw new Error("全文归一化失败，已保留上次筛选");
    }
    const segs = normalized.result.segments;
    if (segs.length < total) {
      throw new Error(`全文归一化不完整（${segs.length}/${total}），已保留上次筛选`);
    }
    const byNo = new Map();
    for (const seg of segs) {
      const no = Number(seg && seg.no);
      if (Number.isFinite(no) && no >= 1) byNo.set(no, seg);
    }
    if (byNo.size < total) {
      throw new Error(`全文段号不完整（${byNo.size}/${total}），已保留上次筛选`);
    }
    const result = { doc, total, rows: segs, byNo };
    if (cache.gen === gen) {
      cache.doc = doc; cache.total = total; cache.rows = segs; cache.byNo = byNo; cache.at = Date.now();
    }
    return result;
  })();
  cache.inFlight = promise;
  cache.inFlightKey = key;
  promise.then(() => {
    if (cache.inFlight === promise) { cache.inFlight = null; cache.inFlightKey = ""; }
  }, () => {
    if (cache.inFlight === promise) { cache.inFlight = null; cache.inFlightKey = ""; }
  });
  return promise;
}

// 本地已确认的状态变化（写回/确认/拒绝/只读刷新）先补进全文状态索引与语料，
// 再在缓存上重算命中，避免每次确认都重新扫全文。
function noteFilterStatusChange(no, status) {
  const rowNo = Number(no);
  const value = String(status || "");
  if (!Number.isFinite(rowNo) || rowNo < 1 || !value) return;
  const doc = filterDocumentKey();
  const statusCache = filterStatusIndex;
  if (statusCache.doc === doc && statusCache.byNo && statusCache.byNo.size) {
    statusCache.byNo.set(rowNo, value);
    statusCache.at = Date.now();
  }
  const corpus = filterTextCorpus;
  if (corpus.doc === doc && corpus.byNo && corpus.byNo.size) {
    const row = corpus.byNo.get(rowNo);
    if (row) { row.status = value; corpus.patchedAt = Date.now(); }
  }
  if (filterIsActive) scheduleFilterRecompute(120);
}

// 写回成功后把该行正文补进全文语料；文本过滤命中结果无需整份重扫。
function patchFilterCorpusRow(seg) {
  const corpus = filterTextCorpus;
  if (!seg || !corpus.byNo || !corpus.byNo.size) return;
  const no = Number(seg.no);
  const row = Number.isFinite(no) ? corpus.byNo.get(no) : null;
  if (!row) return;
  for (const key of ["src", "tgt", "srcLines", "tgtLines", "srcRuns", "tgtRuns",
    "srcTags", "tgtTags", "speaker", "status", "key"]) {
    if (seg[key] !== undefined) row[key] = seg[key];
  }
  corpus.patchedAt = Date.now();
}

// 引擎自己产生的外部更新（非本机写回）会让全文语料过期；本机刚补过的行不清。
function noteRowsUpdatedForFilter() {
  const corpus = filterTextCorpus;
  if (!corpus.byNo || !corpus.byNo.size) return;
  if (Date.now() - (Number(corpus.patchedAt) || 0) < 4000) return;
  corpus.at = 0;
  if (filterIsActive && (String(state.filterText || "").trim()
      || (state.filterConditions || []).length)) {
    scheduleDocumentFilterRun(1200, "external-update");
  }
}

function mergeFilterCorpusRowsForHits() {
  const corpus = filterTextCorpus;
  if (!corpus.byNo || !corpus.byNo.size) return;
  for (const no of filterHits) {
    const seg = segments[no - 1];
    if (!seg) continue;
    // 正在编辑/已保存的行保持本地对象，不能被旧语料覆盖。
    if (seg._dirty || seg._userEdited) continue;
    if (!seg._virtual && !seg._loading) continue;
    const row = corpus.byNo.get(no);
    if (!row) continue;
    segments[no - 1] = row;
  }
}

function markFilterHitStatuses() {
  const statusMap = filterStatusIndex.byNo;
  const corpusMap = filterTextCorpus.byNo;
  for (const no of filterHits) {
    const seg = segments[no - 1];
    if (!seg || (!seg._virtual && !seg._loading)) continue;
    let status = statusMap && statusMap.get(no);
    if (!status && corpusMap && corpusMap.size) {
      const row = corpusMap.get(no);
      if (row && row.status) status = row.status;
    }
    if (!status) continue;
    seg.status = status;
    seg._filterStatusKnown = true;
  }
}

function prefetchFilteredBlocks() {
  if (!virtualRowsEnabled || !filterIsActive) return;
  const list = document.querySelector("#segList");
  if (!list) return;
  const box = list.getBoundingClientRect();
  const nodes = list.querySelectorAll(".seg");
  const blocks = new Set();
  const limit = Math.min(nodes.length, 300);
  for (let i = 0; i < limit; i += 1) {
    const node = nodes[i];
    const no = Number(node.dataset.no);
    if (!no) continue;
    const seg = segments[no - 1];
    if (!seg || !seg._virtual) continue;
    const rect = node.getBoundingClientRect();
    if (rect.bottom < box.top - 240 || rect.top > box.bottom + 480) continue;
    const blockStart = Math.max(0, Math.floor((no - 1) / VIRTUAL_BLOCK_SIZE) * VIRTUAL_BLOCK_SIZE);
    blocks.add(blockStart);
    if (blocks.size >= 6) break;
  }
  for (const start of blocks) loadVirtualBlock(start + 1).catch(() => {});
}

function applyFilterFocus(options) {
  const opts = options || {};
  const list = document.querySelector("#segList");
  const current = segments[state.current];
  const currentNo = current ? Number(current.no) : 0;
  const inHits = currentNo > 0 && filterHits.indexOf(currentNo) >= 0;
  if (opts.recompute) {
    if (current) renderEditor(current);
    return;
  }
  // 当前段被过滤掉时，像 memoQ 过滤一样落到第一个命中段；否则保持焦点。
  if (!inHits && filterHits.length) {
    selectSegment(filterHits[0], "filter");
    return;
  }
  if (list) list.scrollTop = 0;
  const row = document.querySelector(`#segList .seg[data-no="${currentNo}"]`);
  if (row) row.scrollIntoView({ block: "nearest" });
}

// 自动跳段/快捷键导航只走当前可见列表：过滤状态下不会跳到被过滤掉的段。
function nextVisibleSegmentFrom(startIndex) {
  if (filterIsActive) {
    const currentNo = segments[startIndex] ? Number(segments[startIndex].no) : 0;
    let nextNo = 0;
    for (const no of filterHits) {
      if (Number(no) > currentNo) { nextNo = Number(no); break; }
    }
    return nextNo ? (segments[nextNo - 1] || null) : null;
  }
  const start = Number(startIndex);
  if (!Number.isFinite(start) || start < 0) return null;
  return segments.slice(start + 1).find((item) => !item.locked) || null;
}

function applyDocumentFilterResult(result, meta, options) {
  const mod = window.SerapiFullFilter;
  const hits = Array.isArray(result && result.hits) ? result.hits.slice() : [];
  const opts = options || {};
  const total = Number(meta && meta.total) || Number(documentRowTotal) || segments.length;
  if (!virtualRowsEnabled && total > segments.length) enableVirtualRows(total, segments);
  if (!filterIsActive && !opts.keepScroll) {
    const list = document.querySelector("#segList");
    filterSavedScrollTop = list ? list.scrollTop : 0;
  }
  filterIsActive = true;
  filterHits = hits;
  filterMeta = {
    total,
    category: String((meta && meta.category) || state.statusFilter || "all"),
    query: String((meta && meta.query) || ""),
    conditions: (meta && meta.conditions) || [],
    unknownStatus: Number(result && result.unknownStatus) || 0,
    missingRows: Number(result && result.missingRows) || 0,
  };
  mergeFilterCorpusRowsForHits();
  markFilterHitStatuses();
  setFilterBusy(false);
  renderSegmentList();
  renderFilterSummary();
  applyFilterFocus(opts);
  prefetchFilteredBlocks();
}

function clearAppliedFilter(options) {
  const opts = options || {};
  const wasActive = filterIsActive;
  // 清除后迟到的全文扫描结果不能再恢复筛选。
  if (window.SerapiFullFilter) window.SerapiFullFilter.cancel(filterRunState);
  clearTimeout(filterDebounceTimer);
  filterIsActive = false;
  filterHits = [];
  filterMeta = null;
  clearTimeout(filterRecomputeTimer);
  setFilterBusy(false);
  renderSegmentList();
  renderFilterSummary();
  const list = document.querySelector("#segList");
  if (wasActive && list && filterSavedScrollTop !== null && !opts.keepScroll) {
    list.scrollTop = filterSavedScrollTop;
  }
  if (!opts.keepScroll) filterSavedScrollTop = null;
  const current = segments[state.current];
  if (current) renderEditor(current);
  if (!opts.silent) setFilterInfo("");
}

function scheduleFilterRecompute(delay) {
  clearTimeout(filterRecomputeTimer);
  filterRecomputeTimer = setTimeout(() => { recomputeDocumentFilter(); }, Math.max(0, Number(delay) || 0));
}

// 只用现有全文缓存重算命中（状态被本地确认等场景），不重新读取全文。
function recomputeDocumentFilter() {
  if (!filterIsActive) return false;
  const mod = window.SerapiFullFilter;
  if (!mod) return false;
  const category = String(state.statusFilter || "all");
  const query = String(state.filterText || "").trim();
  const conditions = mod.normalizeConditions(state.filterConditions);
  const needsStatus = mod.categoryStatuses(category) !== null;
  const needsText = !!query || conditions.length > 0;
  if (!needsStatus && !needsText) { clearAppliedFilter(); return true; }
  if (needsStatus && (!filterStatusIndex.byNo || !filterStatusIndex.byNo.size)) return false;
  if (needsText && (!filterTextCorpus.byNo || !filterTextCorpus.byNo.size)) return false;
  const total = Number(documentRowTotal) || segments.length;
  const result = mod.computeHits({
    total, category, query, conditions,
    statusAt: (no) => (filterStatusIndex.byNo.get(no) || ""),
    rowAt: (no) => (filterTextCorpus.byNo.get(no) || null),
    matcher: window.SerapiFilter ? window.SerapiFilter.matches : null,
  });
  applyDocumentFilterResult(result, { total, category, query, conditions }, { keepScroll: true, recompute: true });
  return true;
}

async function runDocumentFilter(reason) {
  const mod = window.SerapiFullFilter;
  if (!mod) return;
  const category = String(state.statusFilter || "all");
  const query = String(state.filterText || "").trim();
  const conditions = mod.normalizeConditions(state.filterConditions);
  const needsStatus = mod.categoryStatuses(category) !== null;
  const needsText = !!query || conditions.length > 0;
  if (!needsStatus && !needsText) { clearAppliedFilter(); return; }
  if (workspaceSource !== "engine-listRows") {
    setFilterBusy(false);
    setFilterInfo("当前是合成数据，不能执行全文过滤");
    toast("当前是合成数据，不能执行全文过滤");
    return;
  }
  const total = Number(documentRowTotal) || segments.length;
  if (!total) {
    setFilterBusy(false);
    setFilterInfo("文档尚未就绪，稍后再试");
    return;
  }
  const needsScan = (needsStatus && !filterStatusIndexFresh()) || (needsText && !filterTextCorpusFresh());
  await mod.run(filterRunState, {
    requirements: () => ({ status: needsStatus, text: needsText }),
    onStart: () => {
      if (needsScan) setFilterBusy(true, needsText ? "正在读取全文…" : "正在读取全文状态…");
    },
    loadStatuses: () => loadFullStatusIndex(),
    loadCorpus: () => loadFullTextCorpus(),
    evaluate: ({ statuses, corpus }) => mod.computeHits({
      total,
      category,
      query,
      conditions,
      statusAt: (no) => (statuses && statuses.byNo.get(no) || ""),
      rowAt: (no) => (corpus && corpus.byNo.get(no) || null),
      matcher: window.SerapiFilter ? window.SerapiFilter.matches : null,
    }),
    onApplied: (result) => applyDocumentFilterResult(result, { total, category, query, conditions }),
    onFailed: (err) => {
      setFilterBusy(false);
      const message = String(err && err.message || err).slice(0, 120);
      const text = i18nText("workspace.toast.filter_failed", { reason: message }, message);
      setFilterInfo(text);
      toast(text);
    },
  });
}

function scheduleDocumentFilterRun(delay, reason) {
  clearTimeout(filterDebounceTimer);
  filterDebounceTimer = setTimeout(() => {
    runDocumentFilter(reason).catch((err) => {
      setFilterBusy(false);
      const message = String(err && err.message || err).slice(0, 100);
      setFilterInfo(i18nText("workspace.toast.filter_failed", { reason: message }, message));
    });
  }, Math.max(0, Number(delay) || 0));
}

function renderFilterButtons() {
  $$("#filters .filter").forEach((btn) => {
    const active = String(btn.dataset.filter || "all") === String(state.statusFilter || "all");
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function setStatusCategory(key) {
  const mod = window.SerapiFullFilter;
  state.statusFilter = mod && mod.category(key) ? String(key) : "all";
  renderFilterButtons();
  scheduleDocumentFilterRun(0, "category");
}

function clearFilterConditionsAndText() {
  state.filterText = "";
  state.filterConditions = [];
  if (filterText) filterText.value = "";
  renderFilterChips();
  renderFilterConditionEditor();
}

// 文档切换时旧文档的命中/缓存全部作废；筛选条件归零，避免把上一份文档的
// 全文命中套到新文档上。
function resetDocumentFilterForDocumentChange() {
  clearTimeout(filterDebounceTimer);
  clearTimeout(filterRecomputeTimer);
  if (window.SerapiFullFilter) window.SerapiFullFilter.cancel(filterRunState);
  resetDocumentFilterCaches();
  state.statusFilter = "all";
  state.filterText = "";
  state.filterConditions = [];
  filterIsActive = false;
  filterHits = [];
  filterMeta = null;
  filterSavedScrollTop = null;
  filterBusy = false;
  renderFilterButtons();
  if (filterText) filterText.value = "";
  renderFilterChips();
  renderFilterConditionEditor();
  setFilterBusy(false);
  setFilterInfo("");
  if (segments.length) renderSegmentList();
}

$$("#filters .filter").forEach((btn) => btn.addEventListener("click", () => {
  setStatusCategory(String(btn.dataset.filter || "all"));
}));
function toggleFilterBar(show) {
  if (!filterBar) return;
  const next = show === undefined ? filterBar.hidden : !!show;
  filterBar.hidden = !next;
  if (next && filterText) { filterText.focus(); filterText.select(); }
}
document.querySelector("#filterBtn")?.addEventListener("click", () => toggleFilterBar());

function filterFieldOptions(selected) {
  const labels = window.SerapiFilter ? window.SerapiFilter.FIELD_LABELS : {};
  return (window.SerapiFilter ? window.SerapiFilter.FIELDS : ["source", "target", "full", "tag", "speaker"])
    .map((field) => `<option value="${field}"${field === selected ? " selected" : ""}>${labels[field] || field}</option>`).join("");
}

function filterOpOptions(selected) {
  const labels = window.SerapiFilter ? window.SerapiFilter.OP_LABELS : {};
  return (window.SerapiFilter ? window.SerapiFilter.OPS : ["contains", "notContains", "regex"])
    .map((op) => `<option value="${op}"${op === selected ? " selected" : ""}>${labels[op] || op}</option>`).join("");
}

function filterConditionRow(condition, index) {
  const c = window.SerapiFilter ? window.SerapiFilter.normalizeCondition(condition) : condition;
  return `<div class="filter-condition" data-index="${index}">
    <span class="filter-condition-no">${index + 1}</span>
    <select data-filter-field>${filterFieldOptions(c.field)}</select>
    <select data-filter-op>${filterOpOptions(c.op)}</select>
    <input data-filter-value value="${esc(c.value)}" placeholder="输入条件" autocomplete="off">
    <button class="filter-condition-remove" type="button" data-filter-remove="${index}" title="删除条件">×</button>
  </div>`;
}

function renderFilterConditionEditor() {
  const list = document.querySelector("#filterConditionList");
  if (!list) return;
  list.innerHTML = state.filterConditions.map(filterConditionRow).join("");
}

function renderFilterChips() {
  const chips = document.querySelector("#filterChips");
  const count = document.querySelector("#filterConditionCount");
  const advanced = document.querySelector("#filterAdvanced");
  const conditions = state.filterConditions.filter((c) => c.value);
  if (count) { count.textContent = String(conditions.length); count.hidden = !conditions.length; }
  if (advanced) advanced.classList.toggle("active", conditions.length > 0);
  if (!chips) return;
  chips.hidden = !conditions.length;
  if (!conditions.length) { chips.innerHTML = ""; return; }
  chips.innerHTML = conditions.map((condition, index) => {
    const field = window.SerapiFilter.FIELD_LABELS[condition.field] || condition.field;
    const op = window.SerapiFilter.OP_LABELS[condition.op] || condition.op;
    return `<button class="filter-chip" type="button" data-filter-chip="${index}" title="移除条件"><span>${index + 1}</span>${esc(field)}${esc(op)} <b>${esc(condition.value)}</b> ×</button>`;
  }).join("");
}

function applyFilterConditions() {
  const list = document.querySelector("#filterConditionList");
  const next = [];
  if (list) {
    list.querySelectorAll(".filter-condition").forEach((row) => {
      const field = row.querySelector("[data-filter-field]")?.value;
      const op = row.querySelector("[data-filter-op]")?.value;
      const value = String(row.querySelector("[data-filter-value]")?.value || "").trim();
      if (value) next.push({ field, op, value });
    });
  }
  state.filterConditions = next;
  renderFilterChips();
  renderFilterConditionEditor();
  scheduleDocumentFilterRun(0, "conditions");
}

function openFilterPopover() {
  const popover = document.querySelector("#filterPopover");
  if (!popover) return;
  renderFilterConditionEditor();
  popover.hidden = false;
  document.querySelector("#filterText")?.focus();
}

function closeFilterPopover() {
  const popover = document.querySelector("#filterPopover");
  if (popover) popover.hidden = true;
}

filterText?.addEventListener("input", () => {
  state.filterText = filterText.value;
  // memoQ 式响应：停止输入后只触发一次全文过滤，旧请求由序号守卫丢弃。
  scheduleDocumentFilterRun(FILTER_TEXT_DEBOUNCE_MS, "text");
});
document.querySelector("#filterAdvanced")?.addEventListener("click", (event) => {
  event.stopPropagation();
  const popover = document.querySelector("#filterPopover");
  if (popover && !popover.hidden) closeFilterPopover();
  else openFilterPopover();
});
document.querySelector("#filterAdd")?.addEventListener("click", () => {
  state.filterConditions.push({ field: "source", op: "contains", value: "" });
  renderFilterConditionEditor();
  const list = document.querySelector("#filterConditionList");
  list?.lastElementChild?.querySelector("[data-filter-value]")?.focus();
});
document.querySelector("#filterApply")?.addEventListener("click", () => {
  applyFilterConditions();
  closeFilterPopover();
});
document.querySelector("#filterPopoverClear")?.addEventListener("click", () => {
  state.filterConditions = [];
  renderFilterChips();
  renderFilterConditionEditor();
  scheduleDocumentFilterRun(0, "conditions-clear");
});
document.querySelector("#filterChips")?.addEventListener("click", (event) => {
  const chip = event.target.closest("[data-filter-chip]");
  if (!chip) return;
  state.filterConditions.splice(Number(chip.dataset.filterChip), 1);
  renderFilterChips();
  renderFilterConditionEditor();
  scheduleDocumentFilterRun(0, "condition-remove");
});
document.querySelector("#filterConditionList")?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-filter-remove]");
  if (!btn) return;
  applyFilterConditions();
  const row = btn.closest(".filter-condition");
  const index = row ? Number(row.dataset.index) : -1;
  if (index >= 0) state.filterConditions.splice(index, 1);
  renderFilterChips();
  renderFilterConditionEditor();
  scheduleDocumentFilterRun(0, "condition-remove");
});
filterClear?.addEventListener("click", () => {
  // 清除 = 回到「全部」，同时清空搜索词与叠加条件；列表恢复全文骨架。
  state.statusFilter = "all";
  clearFilterConditionsAndText();
  renderFilterButtons();
  clearAppliedFilter();
  setFilterInfo("");
});
document.addEventListener("click", (event) => {
  const popover = document.querySelector("#filterPopover");
  if (!popover || popover.hidden) return;
  if (!event.target.closest("#filterPopover") && !event.target.closest("#filterAdvanced")) closeFilterPopover();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeFilterPopover();
});
$$("#hitFilters .mini-filter").forEach((btn) => btn.addEventListener("click", () => {
  $$("#hitFilters .mini-filter").forEach((b) => b.classList.toggle("active", b === btn));
  state.hitFilter = btn.dataset.type; renderHits();
}));
$("#ctxToggle").addEventListener("click", () => {
  state.contextCollapsed = !state.contextCollapsed;
  $("#contextPanel").classList.toggle("collapsed", state.contextCollapsed);
  $("#ctxToggle").textContent = state.contextCollapsed ? "展开" : "收起";
});
$("#themeToggle").addEventListener("click", () => {
  const next = uiConfig.outer_theme === "graphite" ? "paper" : "graphite";
  saveUiConfig({ outer_theme: next, editor_theme: "follow" });
});
$("#moreBtn").addEventListener("click", (e) => {
  e.stopPropagation();
  const open = $("#moreMenu").classList.toggle("open");
  $("#moreBtn").setAttribute("aria-expanded", String(open));
});
document.addEventListener("click", (e) => {
  if (!e.target.closest("#moreMenu") && !e.target.closest("#moreBtn")) $("#moreMenu").classList.remove("open");
});
$$("[data-action]").forEach((el) => el.addEventListener("click", async () => {
  const action = el.dataset.action;
  if (action === "引擎" && window.serapiHost) {
    window.serapiHost.showEngine();
    toast("切换到 memoQ Engine WebView");
  } else if (action === "资产") {
    openAssetsPanel();
  } else if (action === "账号" && window.serapiHost) {
    const welcome = document.querySelector("#welcome");
    if (welcome) welcome.hidden = false;
    if (typeof welcomeRefreshHistory === "function") welcomeRefreshHistory().catch(() => {});
  } else if (action === "设置" || action === "主题与背景" || action === "编辑器字号" || action === "Tag 显示长短") {
    openSettings(el.dataset.setting || "");
  } else if (action === "Tag 规则") {
    openTagRules();
  } else if (action === "检查更新") {
    await runUpdateCheck(true);
  } else if (action === "快捷键") {
    document.querySelector("#helpOverlay").hidden = false;
  } else if (action === "查找替换") {
    await openFindReplace();
  } else {
    toast(`${action} · 待迁移`);
  }
  $("#moreMenu").classList.remove("open");
}));
$("#openDict").addEventListener("click", () => lookupCurrentWord());

// Prefixes belong in the catalog too: concatenating a literal prefix with a
// translated tail produced mixed-language output ("写回失败：This segment is read-only…").
function i18nText(key, params, fallback) {
  const i18n = window.serapiI18n;
  const text = i18n && typeof i18n.t === "function" ? i18n.t(key, params) : "";
  return text || fallback || "";
}

// Sidecar failures reach the toast as a code; show the localized text (electron.error.<code>).
function toastError(input) {
  const i18n = window.serapiI18n;
  if (i18n && typeof i18n.error === "function") return i18n.error(input);
  const raw = input && typeof input === "object" ? (input.code || input.error || input.message) : input;
  return String(raw || "");
}

function toast(text) {
  const el = $("#toast"); el.textContent = text; el.classList.add("show");
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("show"), 1800);
}

$("#segList").addEventListener("keydown", (e) => {
  if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
  e.preventDefault();
  if (filterIsActive) {
    if (!filterHits.length) return;
    const currentNo = segments[state.current] ? Number(segments[state.current].no) : 0;
    const index = filterHits.indexOf(currentNo);
    const base = index < 0 ? 0 : index;
    const next = Math.max(0, Math.min(filterHits.length - 1, base + (e.key === "ArrowDown" ? 1 : -1)));
    selectSegment(filterHits[next]);
    return;
  }
  const next = Math.max(0, Math.min(segments.length - 1, state.current + (e.key === "ArrowDown" ? 1 : -1)));
  selectSegment(segments[next].no);
});

/* column splitter: one handle, CSS variables, persisted ratio */
const split = { value: 40 };
try { const saved = Number(localStorage.getItem("serapi:split")); if (saved >= 28 && saved <= 65) split.value = saved; } catch (_) {}

function applySplit(value) {
  split.value = Math.max(28, Math.min(65, value));
  const body = document.querySelector(".editor-body");
  if (body) {
    body.style.setProperty("--src-fr", split.value + "fr");
    body.style.setProperty("--tgt-fr", (100 - split.value) + "fr");
  }
  requestAnimationFrame(updateSplitHandle);
}
function updateSplitHandle() {
  const handle = document.querySelector("#colResizer");
  const pane = document.querySelector("#codePane");
  const first = pane && pane.querySelector(".code-row");
  if (!handle) return;
  if (!first) { handle.hidden = true; return; }
  handle.hidden = false;
  const body = document.querySelector(".editor-body");
  const bodyRect = body.getBoundingClientRect();
  const source = first.querySelector(".source-text");
  if (!source) return;
  handle.style.left = (source.getBoundingClientRect().right - bodyRect.left + 8) + "px";
  schedulePunctuationView();
}
function initSplitter() {
  const handle = document.querySelector("#colResizer");
  const body = document.querySelector(".editor-body");
  if (!handle || !body) return;
  if (handle.dataset.splitterBound) { applySplit(split.value); return; }
  handle.dataset.splitterBound = "1";
  applySplit(split.value);

  let dragging = false;
  const onMove = (e) => {
    if (!dragging) return;
    const pane = document.querySelector("#codePane");
    const first = pane && pane.querySelector(".code-row");
    if (!first) return;
    const bodyRect = body.getBoundingClientRect();
    const source = first.querySelector(".source-text");
    if (!source) return;
    const left = bodyRect.left + 30 + 7;
    const right = bodyRect.right - 16 - 30 - 7;
    const pct = ((e.clientX - left) / Math.max(1, right - left)) * 100;
    applySplit(pct);
  };
  const stop = () => {
    dragging = false;
    handle.classList.remove("dragging");
    try { localStorage.setItem("serapi:split", String(Math.round(split.value))); } catch (_) {}
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", stop);
  };
  handle.addEventListener("pointerdown", (e) => {
    dragging = true;
    handle.classList.add("dragging");
    handle.setPointerCapture?.(e.pointerId);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stop);
  });
  handle.addEventListener("dblclick", () => applySplit(40));
  handle.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    applySplit(split.value + (e.key === "ArrowLeft" ? -2 : 2));
    try { localStorage.setItem("serapi:split", String(Math.round(split.value))); } catch (_) {}
  });
  window.addEventListener("resize", updateSplitHandle);
  if (window.ResizeObserver) {
    try {
      window.__splitResizeObserver?.disconnect?.();
      window.__splitResizeObserver = new ResizeObserver(() => updateSplitHandle());
      window.__splitResizeObserver.observe(body);
    } catch (_) {}
  }
  updateSplitHandle();
}

/* Web welcome / account surface (step 4 skeleton). */
const LEGACY_OUTER_THEMES = { teal: "paper", blue: "mist", violet: "mist", warm: "paper", dark: "graphite" };
const LEGACY_EDITOR_THEMES = { light: "follow", sepia: "follow", green: "follow", dark: "graphite" };
const OUTER_THEMES = ["paper", "mist", "graphite"];
const EDITOR_THEMES = ["follow", "paper", "mist", "graphite"];
const TAG_PALETTES = ["follow", "neutral", "jade", "mist", "plum", "sand", "rose"];

function applyUiConfig(config) {
  if (!config) return;
  const outer = LEGACY_OUTER_THEMES[config.outer_theme] || config.outer_theme || uiConfig.outer_theme;
  const editorTheme = LEGACY_EDITOR_THEMES[config.editor_theme] || config.editor_theme || uiConfig.editor_theme;
  const palette = config.tag_palette || uiConfig.tag_palette || "follow";
  uiConfig = {
    outer_theme: OUTER_THEMES.includes(outer) ? outer : "paper",
    editor_theme: EDITOR_THEMES.includes(editorTheme) ? editorTheme : "follow",
    tag_palette: TAG_PALETTES.includes(palette) ? palette : "follow",
    editor_font_size: Number(config.editor_font_size) || uiConfig.editor_font_size,
    editor_line_style: config.editor_line_style || uiConfig.editor_line_style,
    tag_display: config.tag_display || uiConfig.tag_display,
    hit_order: config.hit_order === "tb" ? "tb" : "tm",
    text_tone: ["standard", "strong", "high"].includes(config.text_tone)
      ? config.text_tone : (uiConfig.text_tone || "standard"),
  };
  document.body.classList.remove(
    "dark", "theme-blue", "theme-violet", "theme-warm",
    "theme-paper", "theme-mist", "theme-graphite",
    "tag-palette-neutral", "tag-palette-jade", "tag-palette-mist",
    "tag-palette-plum", "tag-palette-sand", "tag-palette-rose",
    "text-tone-standard", "text-tone-strong", "text-tone-high",
  );
  document.body.classList.add("theme-" + uiConfig.outer_theme);
  document.body.classList.add("text-tone-" + uiConfig.text_tone);
  document.body.classList.toggle("dark", uiConfig.outer_theme === "graphite");
  if (uiConfig.tag_palette !== "follow") document.body.classList.add("tag-palette-" + uiConfig.tag_palette);
  document.documentElement.style.setProperty("--editor-fs", uiConfig.editor_font_size + "px");
  const body = document.querySelector(".editor-body");
  if (body) body.classList.toggle("focus-lines", uiConfig.editor_line_style === "focus");
  const editor = document.querySelector(".editor");
  if (editor) {
    editor.classList.remove(
      "editor-theme-light", "editor-theme-sepia", "editor-theme-dark", "editor-theme-green",
      "editor-theme-paper", "editor-theme-mist", "editor-theme-graphite",
    );
    const resolvedEditor = uiConfig.editor_theme === "follow" ? uiConfig.outer_theme : uiConfig.editor_theme;
    editor.classList.add("editor-theme-" + resolvedEditor);
  }
  renderSettingsState();
  if (typeof segments !== "undefined" && segments.length) renderEditor(segments[state.current]);
}

let confirmResolver = null;
function appConfirm(options) {
  const overlay = document.querySelector("#confirmOverlay");
  if (!overlay) return Promise.resolve(false);
  const opts = options || {};
  document.querySelector("#confirmTitle").textContent = String(opts.title || "确认操作");
  document.querySelector("#confirmBody").textContent = String(opts.body || "");
  document.querySelector("#confirmOk").textContent = String(opts.okText || "确定");
  overlay.hidden = false;
  return new Promise((resolve) => {
    if (confirmResolver) confirmResolver(false);
    confirmResolver = resolve;
  });
}

function finishConfirm(value) {
  const overlay = document.querySelector("#confirmOverlay");
  if (overlay) overlay.hidden = true;
  const resolve = confirmResolver;
  confirmResolver = null;
  if (resolve) resolve(!!value);
}

function closeHitMenu() {
  const menu = document.querySelector("#hitMenu");
  if (menu) menu.hidden = true;
}

function openHitMenu(hit, x, y) {
  const menu = document.querySelector("#hitMenu");
  if (!menu || !hit) return;
  const canEdit = hit.type === "TB" && hit.tbGuid && hit.entryId;
  // memoQ's new editor exposes GET/POST for term entries but returns HTTP 405
  // for DELETE (probed 2026-11-29). Do not offer an action the server refuses;
  // term deletion has to happen in memoQ's own term-base UI until an API exists.
  const canDelete = false;
  menu.querySelectorAll('[data-hit-action="edit"]').forEach((el) => { el.hidden = !canEdit; });
  menu.querySelectorAll('[data-hit-action="delete"]').forEach((el) => { el.hidden = !canDelete; });
  menu.querySelectorAll('.hit-menu-sep').forEach((el) => { el.hidden = !(canEdit || canDelete); });
  menu.hidden = false;
  const rect = menu.getBoundingClientRect();
  menu.style.left = `${Math.min(x, window.innerWidth - rect.width - 8)}px`;
  menu.style.top = `${Math.min(y, window.innerHeight - rect.height - 8)}px`;
}

function initHitMenu() {
  if (window.__hitMenuBound) return;
  const list = document.querySelector("#hitList");
  const menu = document.querySelector("#hitMenu");
  if (!list || !menu) return;
  window.__hitMenuBound = true;
  list.addEventListener("contextmenu", (event) => {
    const row = event.target.closest ? event.target.closest(".hit") : null;
    if (!row) return;
    const index = Number(row.dataset.index);
    const hit = hits[index];
    if (!hit) return;
    event.preventDefault();
    selectHit(index);
    openHitMenu(hit, event.clientX, event.clientY);
  });
  const detail = document.querySelector("#hitDetail");
  if (detail) {
    detail.addEventListener("contextmenu", (event) => {
      const hit = hits[state.selectedHit];
      if (!hit || hit.type !== "TB" || !hit.tbGuid || !hit.entryId) return;
      event.preventDefault();
      openHitMenu(hit, event.clientX, event.clientY);
    });
  }
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target)) closeHitMenu();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeHitMenu(); });
  window.addEventListener("blur", closeHitMenu);
  menu.addEventListener("click", async (event) => {
    const button = event.target.closest ? event.target.closest("[data-hit-action]") : null;
    if (!button) return;
    const action = button.dataset.hitAction;
    const hit = hits[state.selectedHit];
    closeHitMenu();
    if (!hit) return;
    if (action === "insert") { insertHit(state.selectedHit); return; }
    if (action === "copy-src") {
      try { await navigator.clipboard.writeText(String(hit.src || "")); toast("已复制原文"); } catch (_) { toast("复制失败"); }
      return;
    }
    if (action === "copy-tgt") {
      try { await navigator.clipboard.writeText(String(hit.tgt || "")); toast("已复制译文"); } catch (_) { toast("复制失败"); }
      return;
    }
    if (action === "edit") { openTermEdit(hit.tbGuid, hit.entryId, hit); return; }
    if (action === "delete") {
      const ok = await appConfirm({
        title: "删除术语条目？",
        body: "这个条目会从当前术语库移除。\n此操作不可撤销。",
        okText: "删除",
      });
      if (!ok) return;
      const req = nextTermReq();
      termDeletePending = { req, hit };
      try {
        const reply = await window.serapiHost.invokeEngineApi("termDeleteReq", [req, { tbGuid: hit.tbGuid, entryId: hit.entryId }]);
        if (!reply || !reply.ok) {
          termDeletePending = null;
          toast("删除失败：" + String(reply && (reply.error || reply.value && reply.value.err) || "memoQ 拒绝"));
        }
      } catch (err) {
        termDeletePending = null;
        toast("删除失败：" + String(err && err.message || err));
      }
    }
  });
}

function caretTextNodes(el) {
  const nodes = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (parent && parent.closest(".tag-pill")) return NodeFilter.FILTER_REJECT;
      return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  while (walker.nextNode()) nodes.push(walker.currentNode);
  return nodes;
}

function caretTextOffset(el) {
  const selection = window.getSelection && window.getSelection();
  if (!selection || !selection.rangeCount) return 0;
  const range = selection.getRangeAt(0);
  if (!el.contains(range.startContainer)) return 0;
  const probe = document.createRange();
  try {
    probe.selectNodeContents(el);
    probe.setEnd(range.startContainer, range.startOffset);
    return probe.toString().length;
  } catch (_) { return 0; }
}

function placeCaretInTarget(el, offset) {
  if (!el) return;
  const nodes = caretTextNodes(el);
  let left = Math.max(0, Number(offset) || 0);
  let node = nodes[nodes.length - 1] || null;
  let local = node ? node.nodeValue.length : 0;
  for (const candidate of nodes) {
    if (left <= candidate.nodeValue.length) { node = candidate; local = left; break; }
    left -= candidate.nodeValue.length;
  }
  const range = document.createRange();
  if (node) range.setStart(node, Math.max(0, Math.min(local, node.nodeValue.length)));
  else { range.selectNodeContents(el); range.collapse(false); }
  range.collapse(true);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  el.focus();
  markTargetLine(el.closest(".code-row"));
  savedTargetRange = range.cloneRange();
}

function moveTargetCaret(delta) {
  const active = targetElementOf(document.activeElement) || targetElementOf((window.getSelection() && window.getSelection().anchorNode));
  if (!active) return false;
  const row = active.closest(".code-row");
  if (!row) return false;
  // Paired layout: one .target-text per .code-row. Arrow keys move between
  // adjacent visual lines/rows, not inside a single contenteditable cell.
  const rows = Array.from(document.querySelectorAll("#codePane .code-row"));
  const index = rows.indexOf(row);
  const next = rows[index + delta];
  if (!next) return false;
  const target = next.querySelector(".target-text");
  if (!target) return false;
  placeCaretInTarget(target, caretTextOffset(active));
  return true;
}

function mergeTargetLineIntoPrevious(target) {
  const seg = segments[state.current];
  const row = target && target.closest("#codePane .code-row");
  const rowIndex = row ? Number(row.dataset.line) : -1;
  if (!seg || rowIndex <= 0) return false;
  let lineRuns = runsFor(seg, "tgt");
  if (!Array.isArray(lineRuns) || !lineRuns.length) lineRuns = [[]];
  lineRuns = lineRuns.slice();
  let textLines = Array.isArray(seg.tgtLines) ? seg.tgtLines.slice() : [];
  while (lineRuns.length <= rowIndex) lineRuns.push([]);
  while (textLines.length <= rowIndex) textLines.push("");
  const prevText = String(textLines[rowIndex - 1] || "");
  const mergedRuns = (lineRuns[rowIndex - 1] || []).concat(lineRuns[rowIndex] || []);
  const mergedText = prevText + String(textLines[rowIndex] || "");
  lineRuns.splice(rowIndex - 1, 2, mergedRuns);
  textLines.splice(rowIndex - 1, 2, mergedText);
  seg.tgtRuns = lineRuns;
  seg.tgtLines = textLines;
  seg.tgt = textLines.join(" ");
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  state.currentLine = rowIndex - 1;
  renderEditor(seg);
  renderSegmentList();
  saveDraftSoon(seg);
  $("#statusNote").textContent = `第 ${seg.no} 段 · 已删除第 ${rowIndex + 1} 行换行`;
  requestAnimationFrame(() => focusTargetLine(rowIndex - 1, false));
  return true;
}

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing) return;
  if (event.key !== "Backspace") return;
  const target = targetElementOf(event.target);
  if (!target) return;
  const sel = window.getSelection && window.getSelection();
  if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
  if (caretTextOffset(target) !== 0) return;
  const row = target.closest("#codePane .code-row");
  if (!row || Number(row.dataset.line) <= 0) return;
  event.preventDefault();
  mergeTargetLineIntoPrevious(target);
}, true);

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing) return;
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const target = targetElementOf(event.target);
  if (!target) return;
  event.preventDefault();
  moveTargetCaret(event.key === "ArrowDown" ? 1 : -1);
}, true);

const ENGINE_AUTO_CLOSE_KEY = "serapi:engineAutoClose";
const QUICK_TERM_KEY = "serapi:quickTermMemory";
const UPDATE_LAST_KEY = "serapi:updateLastCheck";
const UPDATE_SKIP_KEY = "serapi:updateSkipped";
let lastUpdateInfo = null;

function engineAutoCloseEnabled() {
  try { return localStorage.getItem(ENGINE_AUTO_CLOSE_KEY) !== "0"; } catch (_) { return true; }
}

function applyEngineAutoClose(enabled) {
  try { localStorage.setItem(ENGINE_AUTO_CLOSE_KEY, enabled ? "1" : "0"); } catch (_) {}
  const box = document.querySelector("#engineAutoClose");
  if (box) box.checked = !!enabled;
  if (window.serapiHost && window.serapiHost.setEngineAutoClose) {
    window.serapiHost.setEngineAutoClose(!!enabled).catch(() => {});
  }
}

function readQuickTermMemory() {
  try {
    const data = JSON.parse(localStorage.getItem(QUICK_TERM_KEY) || "null");
    return data && data.guid ? data : null;
  } catch (_) { return null; }
}

function rememberQuickTerm(tbGuid, tbName) {
  if (!tbGuid) return;
  try { localStorage.setItem(QUICK_TERM_KEY, JSON.stringify({ guid: String(tbGuid), name: String(tbName || "") })); } catch (_) {}
  renderSettingsState();
}

function clearQuickTermMemory() {
  try { localStorage.removeItem(QUICK_TERM_KEY); } catch (_) {}
  renderSettingsState();
}

function setUpdateState(text) {
  const el = document.querySelector("#updateState");
  if (el) el.textContent = text;
}

const UPDATE_DEFER_KEY = "serapi:updateDeferUntil";

function updateDeferUntil() {
  try { return Number(localStorage.getItem(UPDATE_DEFER_KEY) || 0); } catch (_) { return 0; }
}

function deferUpdateReminder() {
  try { localStorage.setItem(UPDATE_DEFER_KEY, String(Date.now() + 24 * 60 * 60 * 1000)); } catch (_) {}
  closeUpdateOverlay();
  toast("已设置 24 小时后再提醒");
}

function closeUpdateOverlay() {
  const overlay = document.querySelector("#updateOverlay");
  if (overlay) overlay.hidden = true;
}

function openUpdateOverlay(update, manual) {
  const overlay = document.querySelector("#updateOverlay");
  if (!overlay || !update) return;
  const title = document.querySelector("#updateTitle");
  const current = document.querySelector("#updateCurrent");
  const latest = document.querySelector("#updateLatest");
  const summary = document.querySelector("#updateSummary");
  if (title) title.textContent = `发现新版本 ${update.latest || ""}`.trim();
  if (current) current.textContent = `当前 ${update.current || ""}`.trim();
  if (latest) latest.textContent = `最新 ${update.latest || ""}`.trim();
  if (summary) summary.textContent = "下载并安装后即可使用新功能与修复。下载在系统浏览器中进行。";
  overlay.hidden = false;
  const bind = (selector, handler) => {
    const el = document.querySelector(selector);
    if (el) el.onclick = handler;
  };
  bind("#updateOverlayClose", closeUpdateOverlay);
  bind("#updateLater", deferUpdateReminder);
  bind("#updateSkipNow", () => {
    try { if (update.latest) localStorage.setItem(UPDATE_SKIP_KEY, update.latest); } catch (_) {}
    closeUpdateOverlay();
    toast(`已跳过 ${update.latest || "此版本"}`);
    setUpdateState(`新版本 ${update.latest || ""} 已跳过`);
  });
  bind("#updateDownload", async () => {
    try {
      const opened = window.serapiHost && window.serapiHost.openExternal
        ? await window.serapiHost.openExternal(update.url)
        : false;
      if (!opened) toast("无法打开下载页，请稍后重试");
    } catch (_) { toast("无法打开下载页，请稍后重试"); }
  });
  overlay.onclick = (event) => { if (event.target === overlay) closeUpdateOverlay(); };
  if (manual) closeSettingsOnUpdateOpen();
}

function closeSettingsOnUpdateOpen() {
  // Keep settings usable: the overlay sits above it, and closing the overlay
  // returns to the same panel.
}

async function runUpdateCheck(manual) {
  const host = window.serapiHost;
  if (!host || !host.checkUpdate) { if (manual) toast("更新检查不可用"); return; }
  setUpdateState("正在检查…");
  const update = await host.checkUpdate();
  if (!update || !update.ok) {
    setUpdateState("检查失败：" + String(update && update.error || "网络不可用"));
    if (manual) toast("检查更新失败");
    return;
  }
  lastUpdateInfo = update;
  try { localStorage.setItem(UPDATE_LAST_KEY, String(Date.now())); } catch (_) {}
  if (!update.newer) {
    try { localStorage.removeItem(UPDATE_DEFER_KEY); } catch (_) {}
    setUpdateState(`已是最新版本 ${update.current}`);
    if (manual) toast(`已是最新版本 ${update.current}`);
    return;
  }
  let skipped = "";
  try { skipped = localStorage.getItem(UPDATE_SKIP_KEY) || ""; } catch (_) {}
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
  try {
    const last = Number(localStorage.getItem(UPDATE_LAST_KEY) || 0);
    if (Date.now() - last < 24 * 60 * 60 * 1000) return;
    if (Date.now() < updateDeferUntil()) return;
  } catch (_) {}
  setTimeout(() => { runUpdateCheck(false).catch(() => {}); }, 7000);
}

const WINDOW_BG_KEY = "serapi:windowBackground";
const WINDOW_BG_CONFIG_KEY = "serapi:windowBackgroundConfig";
const DEFAULT_WINDOW_BG_CONFIG = { intensity: 24, blur: 12, dim: 18, panelOpacity: 86, editorOpacity: 96, fit: "cover", edgeOnly: false };
let windowBackgroundConfig = { ...DEFAULT_WINDOW_BG_CONFIG };
let windowBackgroundDataUrl = "";
let windowBackgroundObjectUrl = "";
let backgroundPersistTimer = null;

function normalizeWindowBgConfig(raw) {
  const cfg = raw && typeof raw === "object" ? raw : {};
  const clamp = (value, min, max, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
  };
  return {
    intensity: clamp(cfg.intensity, 0, 100, DEFAULT_WINDOW_BG_CONFIG.intensity),
    blur: clamp(cfg.blur, 0, 40, DEFAULT_WINDOW_BG_CONFIG.blur),
    dim: clamp(cfg.dim, 0, 60, DEFAULT_WINDOW_BG_CONFIG.dim),
    panelOpacity: clamp(cfg.panelOpacity, 20, 100, DEFAULT_WINDOW_BG_CONFIG.panelOpacity),
    editorOpacity: clamp(cfg.editorOpacity, 20, 100, DEFAULT_WINDOW_BG_CONFIG.editorOpacity),
    fit: cfg.fit === "contain" ? "contain" : "cover",
    edgeOnly: !!cfg.edgeOnly,
  };
}

function loadWindowBackgroundConfig() {
  try {
    windowBackgroundConfig = normalizeWindowBgConfig(JSON.parse(localStorage.getItem(WINDOW_BG_CONFIG_KEY) || "null"));
  } catch (_) {
    windowBackgroundConfig = { ...DEFAULT_WINDOW_BG_CONFIG };
  }
  return windowBackgroundConfig;
}

function backgroundImageValue() {
  return String(windowBackgroundDataUrl || "").trim();
}

function persistBackgroundToHost() {
  clearTimeout(backgroundPersistTimer);
  backgroundPersistTimer = setTimeout(async () => {
    const host = window.serapiHost;
    if (!host || !host.saveBackground) return;
    try {
      await host.saveBackground({ dataUrl: windowBackgroundDataUrl, config: windowBackgroundConfig });
    } catch (_) {}
  }, 220);
}

function updateBackgroundState() {
  const hasImage = !!backgroundImageValue();
  const cfg = windowBackgroundConfig;
  const text = hasImage
    ? `已设置自定义背景 · ${cfg.intensity}% / ${cfg.blur}px / ${cfg.dim}% · 面板 ${cfg.panelOpacity}% / 编辑器 ${cfg.editorOpacity}%`
    : "未设置；建议浅色图片";
  ["#backgroundState", "#backgroundTuneState"].forEach((selector) => {
    const el = document.querySelector(selector);
    if (el) el.textContent = text;
  });
  const intensity = document.querySelector("#bgIntensity");
  const blur = document.querySelector("#bgBlur");
  const dim = document.querySelector("#bgDim");
  const panelOpacity = document.querySelector("#bgPanelOpacity");
  const editorOpacity = document.querySelector("#bgEditorOpacity");
  const fit = document.querySelector("#bgFit");
  const edge = document.querySelector("#bgEdgeOnly");
  if (intensity && Number(intensity.value) !== cfg.intensity) intensity.value = String(cfg.intensity);
  if (blur && Number(blur.value) !== cfg.blur) blur.value = String(cfg.blur);
  if (dim && Number(dim.value) !== cfg.dim) dim.value = String(cfg.dim);
  if (panelOpacity && Number(panelOpacity.value) !== cfg.panelOpacity) panelOpacity.value = String(cfg.panelOpacity);
  if (editorOpacity && Number(editorOpacity.value) !== cfg.editorOpacity) editorOpacity.value = String(cfg.editorOpacity);
  if (fit && fit.value !== cfg.fit) fit.value = cfg.fit;
  if (edge) edge.checked = !!cfg.edgeOnly;
  const intensityOut = document.querySelector("#bgIntensityValue");
  const blurOut = document.querySelector("#bgBlurValue");
  const dimOut = document.querySelector("#bgDimValue");
  const panelOpacityOut = document.querySelector("#bgPanelOpacityValue");
  const editorOpacityOut = document.querySelector("#bgEditorOpacityValue");
  if (intensityOut) intensityOut.textContent = cfg.intensity + "%";
  if (blurOut) blurOut.textContent = cfg.blur + "px";
  if (dimOut) dimOut.textContent = cfg.dim + "%";
  if (panelOpacityOut) panelOpacityOut.textContent = cfg.panelOpacity + "%";
  if (editorOpacityOut) editorOpacityOut.textContent = cfg.editorOpacity + "%";
}

function applyWindowBackgroundConfig(config, persist) {
  windowBackgroundConfig = normalizeWindowBgConfig(config);
  const cfg = windowBackgroundConfig;
  const style = document.documentElement.style;
  style.setProperty("--window-bg-opacity", String(cfg.intensity / 100));
  style.setProperty("--window-bg-blur", cfg.blur + "px");
  style.setProperty("--window-bg-dim", String(cfg.dim / 100));
  style.setProperty("--window-bg-size", cfg.fit);
  style.setProperty("--panel-alpha", String(cfg.panelOpacity / 100));
  style.setProperty("--editor-alpha", String(cfg.editorOpacity / 100));
  document.body.classList.toggle("has-window-bg", !!backgroundImageValue());
  document.body.classList.toggle("bg-edge-only", !!cfg.edgeOnly);
  if (persist) {
    try { localStorage.setItem(WINDOW_BG_CONFIG_KEY, JSON.stringify(cfg)); } catch (_) {}
    persistBackgroundToHost();
  }
  updateBackgroundState();
}

function readWindowBackgroundConfigFromControls() {
  const value = (selector) => document.querySelector(selector);
  return normalizeWindowBgConfig({
    intensity: value("#bgIntensity") ? value("#bgIntensity").value : windowBackgroundConfig.intensity,
    blur: value("#bgBlur") ? value("#bgBlur").value : windowBackgroundConfig.blur,
    dim: value("#bgDim") ? value("#bgDim").value : windowBackgroundConfig.dim,
    panelOpacity: value("#bgPanelOpacity") ? value("#bgPanelOpacity").value : windowBackgroundConfig.panelOpacity,
    editorOpacity: value("#bgEditorOpacity") ? value("#bgEditorOpacity").value : windowBackgroundConfig.editorOpacity,
    fit: value("#bgFit") ? value("#bgFit").value : windowBackgroundConfig.fit,
    edgeOnly: value("#bgEdgeOnly") ? value("#bgEdgeOnly").checked : windowBackgroundConfig.edgeOnly,
  });
}

function dataUrlToBlob(dataUrl) {
  const match = /^data:([^;]+);base64,([\s\S]+)$/.exec(String(dataUrl || ""));
  if (!match) return null;
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: match[1] || "image/png" });
}

function backgroundDisplayCss(value) {
  if (!value) return "none";
  try {
    const blob = dataUrlToBlob(value);
    if (blob) {
      if (windowBackgroundObjectUrl) URL.revokeObjectURL(windowBackgroundObjectUrl);
      windowBackgroundObjectUrl = URL.createObjectURL(blob);
      return `url("${windowBackgroundObjectUrl}")`;
    }
  } catch (_) {}
  // Small/legacy values can still use the data URL directly.
  return `url("${value}")`;
}

function applyWindowBackground(dataUrl, persist) {
  const value = String(dataUrl || "");
  windowBackgroundDataUrl = value;
  // Large data URLs can be silently dropped from a CSS custom property. Keep
  // the raw data URL for host persistence but render through a short blob URL.
  document.documentElement.style.setProperty("--window-bg-image", backgroundDisplayCss(value));
  document.body.classList.toggle("has-window-bg", !!value);
  if (persist) {
    try {
      if (value) localStorage.setItem(WINDOW_BG_KEY, value);
      else localStorage.removeItem(WINDOW_BG_KEY);
    } catch (_) {}
    persistBackgroundToHost();
  }
  applyWindowBackgroundConfig(windowBackgroundConfig, false);
}

async function restoreWindowBackground() {
  loadWindowBackgroundConfig();
  let localImage = "";
  try { localImage = localStorage.getItem(WINDOW_BG_KEY) || ""; } catch (_) {}
  let hostImage = "";
  let hostConfig = null;
  const host = window.serapiHost;
  if (host && host.loadBackground) {
    try {
      const stored = await host.loadBackground();
      if (stored && stored.ok) {
        hostImage = String(stored.dataUrl || "");
        if (stored.config && typeof stored.config === "object") hostConfig = stored.config;
      }
    } catch (_) {}
  }
  if (hostConfig) windowBackgroundConfig = normalizeWindowBgConfig(hostConfig);
  const image = hostImage || localImage;
  applyWindowBackground(image, false);
  applyWindowBackgroundConfig(windowBackgroundConfig, false);
  // The first run after an upgrade may only have localStorage (or neither);
  // copy it into the stable user-data file so the next upgrade keeps it.
  if (image && !hostImage) persistBackgroundToHost();
}

const SETTINGS_SECTION_FOR_ID = {
  settingTheme: "appearance", settingTagDisplay: "appearance", settingTagPalette: "appearance",
  settingFontSize: "editor",
  settingHitOrder: "memory",
  settingQaRules: "quality", settingWordLimits: "quality",
  backgroundState: "background", settingBackground: "background",
  updateState: "about", settingUpdate: "about",
};

function showSettingsSection(name) {
  const panel = document.querySelector(`[data-settings-panel="${name}"]`);
  if (!panel) return;
  document.querySelectorAll("[data-settings-panel]").forEach((el) => { el.hidden = el !== panel; });
  document.querySelectorAll("#settingsNav [data-settings-section]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.settingsSection === name);
  });
}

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
    + "计数：全角 1 / 半角 0.5，Tag 不计（与 PyQt6 一致）；超限只警告，不拦截保存。";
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
  fillProjectQaForm(data);
  fillLimitForm(data);
  updateWordLimitPreview();
}

async function saveSettingsWordLimits() {
  const profile = currentProjectProfile();
  const next = readSettingsWordLimits();
  profile.settings = next;
  window.SerapiTagProfile.saveProjectProfile(localStorage, profile);
  await refreshTagProfile(true);
  fillProjectQaForm(next);
  const stateEl = document.querySelector("#wordLimitSaveState");
  if (stateEl) { stateEl.textContent = "已同步"; stateEl.classList.add("saved"); }
  updateWordLimitPreview();
  const seg = segments[state.current];
  if (seg) { seg._detailLoaded = false; await loadSegmentDetail(state.current); }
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
  const num = (id) => limitNumber((document.querySelector(id) || {}).value);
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
    ? (currentProjectProfile().settings || tagProfileSettings || {})
    : (tagProfileSettings || {});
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
  document.querySelectorAll("[data-limit-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.limitPreset;
      if (preset === "game") fillLimitForm({ lineLimit: 30, rowLimit: 120, maxLines: 4 });
      else if (preset === "novel") fillLimitForm({ lineLimit: 40, rowLimit: 200, maxLines: 6 });
      else fillLimitForm({});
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

function renderSettingsState() {
  const font = document.querySelector("#fontValue");
  if (font) font.textContent = String(uiConfig.editor_font_size);
  document.querySelectorAll("#outerTheme button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.outer === uiConfig.outer_theme);
  });
  document.querySelectorAll("#editorTheme button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.editor === uiConfig.editor_theme);
  });
  const tagPalette = document.querySelector("#tagPalette");
  if (tagPalette) tagPalette.value = uiConfig.tag_palette;
  document.querySelectorAll("#textTone button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.texttone === (uiConfig.text_tone || "standard"));
  });
  document.querySelectorAll("#tagDisplay button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tagdisplay === uiConfig.tag_display);
  });
  document.querySelectorAll("#lineStyle button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.line === uiConfig.editor_line_style);
  });
  document.querySelectorAll("#hitOrder button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.hitOrder === uiConfig.hit_order);
  });
  const currentSettings = (typeof currentProjectProfile === "function")
    ? (currentProjectProfile().settings || {}) : {};
  fillSettingsWordLimits(currentSettings);
  const autoClose = document.querySelector("#engineAutoClose");
  if (autoClose) autoClose.checked = engineAutoCloseEnabled();
  const tbLangs = document.querySelector("#tbShowLanguages");
  if (tbLangs) tbLangs.checked = !!tbDetailPrefs.languages;
  const tbDefs = document.querySelector("#tbShowDefinitions");
  if (tbDefs) tbDefs.checked = !!tbDetailPrefs.definitions;
  const tbExamples = document.querySelector("#tbShowExamples");
  if (tbExamples) tbExamples.checked = !!tbDetailPrefs.examples;
  const memory = readQuickTermMemory();
  const memoryEl = document.querySelector("#quickTermMemory");
  if (memoryEl) memoryEl.textContent = memory ? (memory.name || memory.guid).slice(0, 40) : "未记忆";
  if (!lastUpdateInfo) setUpdateState("尚未检查");
}

async function saveUiConfig(patch) {
  applyUiConfig({ ...uiConfig, ...patch });
  const host = window.serapiHost;
  if (!host) return;
  if (!host.sidecar) {
    if (host.applyWindowChrome) host.applyWindowChrome().catch(() => {});
    return;
  }
  try {
    const reply = await host.sidecar.call("config.update", patch);
    if (reply && reply.ok && reply.result && reply.result.ok) {
      applyUiConfig(reply.result.config || { ...uiConfig, ...patch });
    } else if (host.updateUiConfig) {
      const fallback = await host.updateUiConfig(patch);
      if (fallback && fallback.ok && fallback.config) applyUiConfig(fallback.config);
    }
  } catch (_) {}
  // The sidecar writes app.json, but only the main process can repaint the
  // Windows caption. Without this call a theme switch left the old symbol color.
  try {
    if (host.applyWindowChrome) await host.applyWindowChrome();
  } catch (_) {}
}

function initSettings() {
  const overlay = document.querySelector("#settings");
  if (!overlay) return;
  document.querySelector("#settingsClose").addEventListener("click", () => { overlay.hidden = true; clearSettingHighlight(); });
  document.querySelectorAll("#settingsNav [data-settings-section]").forEach((btn) => {
    btn.addEventListener("click", () => showSettingsSection(btn.dataset.settingsSection));
  });
  bindSettingsWordLimits();
  bindLimitPopover();
  initPunctuationUI();
  document.querySelectorAll("#hitOrder button").forEach((btn) => {
    btn.addEventListener("click", () => saveUiConfig({ hit_order: btn.dataset.hitOrder }));
  });
  overlay.addEventListener("click", (e) => { if (e.target === overlay) { overlay.hidden = true; clearSettingHighlight(); } });
  document.querySelectorAll("#outerTheme button").forEach((btn) => {
    btn.addEventListener("click", () => saveUiConfig({ outer_theme: btn.dataset.outer }));
  });
  document.querySelectorAll("#editorTheme button").forEach((btn) => {
    btn.addEventListener("click", () => saveUiConfig({ editor_theme: btn.dataset.editor }));
  });
  document.querySelector("#tagPalette")?.addEventListener("change", (event) => {
    saveUiConfig({ tag_palette: event.target.value });
  });
  document.querySelectorAll("#tagDisplay button").forEach((btn) => {
    btn.addEventListener("click", () => saveUiConfig({ tag_display: btn.dataset.tagdisplay }));
  });
  document.querySelectorAll("#textTone button").forEach((btn) => {
    btn.addEventListener("click", () => saveUiConfig({ text_tone: btn.dataset.texttone }));
  });
  document.querySelectorAll("#lineStyle button").forEach((btn) => {
    btn.addEventListener("click", () => saveUiConfig({ editor_line_style: btn.dataset.line }));
  });
  document.querySelector("#fontMinus").addEventListener("click", () => {
    saveUiConfig({ editor_font_size: Math.max(12, uiConfig.editor_font_size - 1) });
  });
  document.querySelector("#fontPlus").addEventListener("click", () => {
    saveUiConfig({ editor_font_size: Math.min(28, uiConfig.editor_font_size + 1) });
  });
  document.querySelector("#engineAutoClose")?.addEventListener("change", (event) => {
    applyEngineAutoClose(!!(event.target && event.target.checked));
  });
  const bindTbPref = (id, key) => {
    document.querySelector(id)?.addEventListener("change", (event) => {
      tbDetailPrefs = { ...tbDetailPrefs, [key]: !!(event.target && event.target.checked) };
      try { localStorage.setItem(TB_DETAIL_PREFS_KEY, JSON.stringify(tbDetailPrefs)); } catch (_) {}
      renderHitDetail();
    });
  };
  document.querySelector("#qaRulesEdit")?.addEventListener("click", openQaSettings);
  document.querySelector("#qaSettingsClose")?.addEventListener("click", closeQaSettings);
  document.querySelector("#qaSettings")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeQaSettings();
  });
  bindTbPref("#tbShowLanguages", "languages");
  bindTbPref("#tbShowDefinitions", "definitions");
  bindTbPref("#tbShowExamples", "examples");
  document.querySelector("#quickTermClear")?.addEventListener("click", clearQuickTermMemory);
  document.querySelector("#updateCheck")?.addEventListener("click", () => runUpdateCheck(true));
  const bgFileInput = document.querySelector("#bgFileInput");
  document.querySelector("#backgroundPick")?.addEventListener("click", async () => {
    // Prefer an in-page file picker. Opening a native Electron dialog from a
    // themed workspace window has crashed Electron 45 on some Windows shells.
    if (bgFileInput) { bgFileInput.value = ""; bgFileInput.click(); return; }
    const host = window.serapiHost;
    if (!host || !host.pickBackground) { toast("背景选择不可用"); return; }
    const picked = await host.pickBackground();
    if (picked && picked.ok && picked.dataUrl) {
      applyWindowBackground(picked.dataUrl, true);
      toast("窗口背景已更新");
    } else if (picked && picked.error) {
      toast("背景设置失败：" + picked.error);
    }
  });
  bgFileInput?.addEventListener("change", () => {
    const file = bgFileInput.files && bgFileInput.files[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { toast("图片超过 8MB"); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (!dataUrl) { toast("读取背景图片失败"); return; }
      applyWindowBackground(dataUrl, true);
      toast("窗口背景已更新");
    };
    reader.onerror = () => toast("读取背景图片失败");
    reader.readAsDataURL(file);
  });
  document.querySelector("#backgroundClear")?.addEventListener("click", () => {
    applyWindowBackground("", true);
    toast("窗口背景已清除");
  });
  ["#bgIntensity", "#bgBlur", "#bgDim", "#bgPanelOpacity", "#bgEditorOpacity"].forEach((selector) => {
    document.querySelector(selector)?.addEventListener("input", () => {
      applyWindowBackgroundConfig(readWindowBackgroundConfigFromControls(), true);
    });
  });
  document.querySelector("#bgFit")?.addEventListener("change", () => {
    applyWindowBackgroundConfig(readWindowBackgroundConfigFromControls(), true);
  });
  document.querySelector("#bgEdgeOnly")?.addEventListener("change", () => {
    applyWindowBackgroundConfig(readWindowBackgroundConfigFromControls(), true);
  });
  document.querySelector("#updateSkip")?.addEventListener("click", async () => {
    if (!lastUpdateInfo) await runUpdateCheck(true);
    if (lastUpdateInfo && lastUpdateInfo.newer) {
      try { localStorage.setItem(UPDATE_SKIP_KEY, String(lastUpdateInfo.latest)); } catch (_) {}
      setUpdateState(`新版本 ${lastUpdateInfo.latest} 已跳过`);
      toast(`已跳过 ${lastUpdateInfo.latest}`);
    }
  });
  applyEngineAutoClose(engineAutoCloseEnabled());
  restoreWindowBackground();
  renderSettingsState();
}

function clearSettingHighlight() {
  document.querySelectorAll(".setting-row.setting-highlight").forEach((row) => row.classList.remove("setting-highlight"));
}

function openSettings(highlightId) {
  const overlay = document.querySelector("#settings");
  if (!overlay) return;
  overlay.hidden = false;
  renderSettingsState();
  initQaSettings();
  clearSettingHighlight();
  showSettingsSection(SETTINGS_SECTION_FOR_ID[highlightId] || "appearance");
  if (highlightId) {
    setTimeout(() => {
      const row = document.getElementById(highlightId);
      if (!row) return;
      row.scrollIntoView({ block: "center", behavior: "smooth" });
      row.classList.add("setting-highlight");
    }, 30);
  }
}

function showConnectError(text) {
  const el = document.querySelector("#welcome");
  const err = document.querySelector("#welcomeError");
  if (err) err.textContent = String(text || "memoQ 页面打不开");
  if (!el) return;
  el.hidden = false;
  const input = document.querySelector("#serverInput");
  if (input) setTimeout(() => { try { input.focus(); input.select(); } catch (_) {} }, 30);
}

async function initWelcome(forceShow) {
  const el = document.querySelector("#welcome");
  const host = window.serapiHost;
  if (!el) return;
  if (!host || !host.sidecar) return;
  let config = null;
  try {
    const reply = await host.sidecar.call("config.get", {});
    config = reply && reply.ok ? reply.result : null;
  } catch (_) {}
  applyUiConfig(config);
  const query = new URLSearchParams(location.search);
  const force = query.has("welcome") || location.hash === "#welcome";
  const shouldShow = !query.has("workspace") && (forceShow || force || !config || !config.memoq_url);
  const input = document.querySelector("#serverInput");
  const nameInput = document.querySelector("#serverName");
  const remember = document.querySelector("#serverRemember");
  const history = document.querySelector("#serverHistory");
  let nameFromHistory = false;
  let selectedHistoryUrl = "";
  if (config && config.memoq_url) input.value = config.memoq_url;
  if (config && config.memoq_url && nameInput) {
    nameInput.value = String((config.server_names || {})[config.memoq_url] || "");
  }
  const serverLabel = (url, names) => {
    const name = String((names || {})[url] || "").trim();
    let host = url;
    try { host = new URL(url).host || url; } catch (_) {}
    return name ? `（${name}）${host}` : host;
  };
  const renderHistory = (cfg) => {
    if (!history) return;
    const names = (cfg && cfg.server_names) || {};
    const items = ((cfg && cfg.server_history) || []).filter(Boolean).slice(0, 4);
    history.innerHTML = items.map((url) => `
      <span class="quick-server" title="${esc(url)}">
        <button type="button" class="quick-server-fill" data-url="${esc(url)}">${esc(serverLabel(url, names))}</button>
        <button type="button" class="quick-server-remove" data-url="${esc(url)}" title="从常用服务器中移除">×</button>
      </span>`).join("");
    history.querySelectorAll(".quick-server-fill").forEach((btn) => {
      btn.addEventListener("click", () => {
        input.value = btn.dataset.url;
        selectedHistoryUrl = btn.dataset.url;
        nameFromHistory = true;
        if (nameInput) nameInput.value = String(names[btn.dataset.url] || "");
        if (remember) remember.checked = true;
        input.focus();
      });
    });
    history.querySelectorAll(".quick-server-remove").forEach((btn) => {
      btn.addEventListener("click", async (event) => {
        event.stopPropagation();
        const url = btn.dataset.url;
        const ok = await appConfirm({
          title: "移除这台服务器？",
          body: `${serverLabel(url, names)}\n只会删除本机历史，不会退出当前账号。`,
          okText: "移除",
        });
        if (!ok) return;
        try {
          const reply = await host.sidecar.call("config.forget_server", { url });
          if (!reply || !reply.ok || !reply.result || !reply.result.ok) {
            toast("移除失败，请稍后再试");
            return;
          }
          config = reply.result.config || config;
          renderHistory(config);
          if (input.value.trim() === url) {
            input.value = "";
            if (nameInput) nameInput.value = "";
            selectedHistoryUrl = "";
            nameFromHistory = false;
          }
        } catch (_) {
          toast("移除失败，请稍后再试");
        }
      });
    });
  };
  if (config) renderHistory(config);
  welcomeRefreshHistory = async () => {
    try {
      const reply = await host.sidecar.call("config.get", {});
      if (!reply || !reply.ok || !reply.result) return;
      config = reply.result;
      renderHistory(config);
      if (config.memoq_url) input.value = config.memoq_url;
      if (nameInput) nameInput.value = String((config.server_names || {})[input.value.trim()] || "");
    } catch (_) {}
  };
  if (shouldShow) {
    el.hidden = false;
    input.focus();
    input.select();
  }

  const error = document.querySelector("#welcomeError");
  const connect = async () => {
    const raw = String(input.value || "").trim();
    if (!/^https?:\/\/[^\s]+$/i.test(raw)) {
      error.textContent = "请输入完整的 http(s) 服务器地址。";
      input.focus();
      return;
    }
    const name = String((nameInput && nameInput.value) || "").trim().slice(0, 120);
    const shouldSave = !remember || !!remember.checked;
    error.textContent = "";
    const btn = document.querySelector("#connectBtn");
    btn.disabled = true;
    btn.textContent = "连接中…";
    try {
      if (shouldSave) {
        const saved = await host.sidecar.call("config.remember_server", { url: raw, name });
        let savedOk = !!(saved && saved.ok && saved.result && saved.result.ok);
        if (!savedOk && host.rememberServer) {
          const fallback = await host.rememberServer(raw, name);
          savedOk = !!(fallback && fallback.ok);
        }
        if (!savedOk) {
          // Some Windows profiles deny writes to ~/.serapi. Do not block the
          // actual connection for a persistence failure; warn and continue.
          error.textContent = "";
          toast("服务器地址未能保存，但本次连接继续");
        }
      }
      const loaded = await host.loadEngine(raw);
      if (!loaded || !loaded.ok) {
        const reason = toastError(loaded && loaded.error);
        error.textContent = i18nText("workspace.toast.open_engine_failed", { reason }, reason);
        return;
      }
      el.hidden = true;
    } catch (err) {
      const reason = String(err && err.message || err);
      error.textContent = i18nText("workspace.toast.connect_failed", { reason }, reason);
    } finally {
      btn.disabled = false;
      btn.textContent = "连接";
    }
  };
  document.querySelector("#connectBtn").addEventListener("click", connect);
  input.addEventListener("input", () => {
    if (nameFromHistory && input.value.trim() !== selectedHistoryUrl) {
      if (nameInput) nameInput.value = "";
      nameFromHistory = false;
      selectedHistoryUrl = "";
    }
  });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") connect(); });
  if (nameInput) {
    nameInput.addEventListener("input", () => { nameFromHistory = false; });
    nameInput.addEventListener("keydown", (e) => { if (e.key === "Enter") connect(); });
  }
}

document.addEventListener("keydown", (e) => {
  if (PERF_ON && e.isComposing) {
    perfAdd("keydownComposing", 0, { enter: e.key === "Enter" });
  }
  if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey
      && e.target && e.target.closest && e.target.closest("#codePane .target-text")) {
    e.preventDefault();
    if (selectionCoversAllTargets()) {
      clearAllTargetText();
      return;
    }
    insertTargetLineBreak(e.target.closest("#codePane .target-text"));
    return;
  }
  if (e.key === "Backspace" && !e.ctrlKey && !e.metaKey
      && targetElementOf(e.target) && selectionCoversAllTargets()) {
    e.preventDefault();
    clearAllTargetText();
    return;
  }
  const ctrlSelectAll = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a"
    && targetElementOf(e.target);
  if (ctrlSelectAll) {
    e.preventDefault();
    selectAllTargetText();
    return;
  }
  if (e.key === "Enter" && e.shiftKey && !e.ctrlKey && !e.metaKey) {
    if (!e.target || !e.target.closest || !e.target.closest("#codePane")) return;
    e.preventDefault();
    rejectCurrentSegment();
    return;
  }
  if (e.key === "F9") {
    e.preventDefault();
    insertNextTag();
    return;
  }
  const ctrl = e.ctrlKey || e.metaKey;
  if (!ctrl) return;
  const targetTag = String((e.target && e.target.tagName) || "").toLowerCase();
  if (targetTag === "input" || targetTag === "textarea" || targetTag === "select") return;
  if (e.key.toLowerCase() === "h") {
    e.preventDefault();
    openFindReplace();
    return;
  }
  if (e.key.toLowerCase() === "e") {
    e.preventDefault();
    openTermEditor();
    return;
  }
  if (e.key.toLowerCase() === "q") {
    e.preventDefault();
    quickAddTerm();
    return;
  }
  if (e.key.toLowerCase() === "f" && e.shiftKey) {
    e.preventDefault();
    toggleFilterBar();
    return;
  }
  if (e.key.toLowerCase() === "k") {
    e.preventDefault();
    openConcordance();
    return;
  }
  if (e.key.toLowerCase() === "d") {
    e.preventDefault();
    openAssetCapture();
    return;
  }
  if (e.key.toLowerCase() === "g") {
    e.preventDefault();
    openJumpDialog();
    return;
  }
  if (/^[1-9]$/.test(e.key)) {
    e.preventDefault();
    insertHit(Number(e.key) - 1);
    return;
  }
  if (e.key.toLowerCase() === "r") {
    e.preventDefault();
    refreshWorkspaceFromEngine();
  } else if (e.key.toLowerCase() === "s") {
    e.preventDefault();
    if (e.shiftKey) copySourceToTarget();
    else saveCurrentSegment(false);
  } else if (e.key === "Enter") {
    e.preventDefault();
    saveCurrentSegment(true);
  }
});

if (location.hash === "#dark") document.body.classList.add("dark");

function initSimilarOverlay() {
  const button = document.querySelector("#similarToggle");
  const drawer = document.querySelector("#similarOverlay");
  const close = document.querySelector("#similarClose");
  if (!button || !drawer) return;
  const open = () => {
    drawer.hidden = false;
    renderSimilar();
    const list = document.querySelector("#similarList");
    if (list) list.focus();
  };
  const shut = () => { drawer.hidden = true; };
  button.addEventListener("click", open);
  close?.addEventListener("click", shut);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !drawer.hidden) shut();
  });
}

async function scanFullDocumentForSimilar() {
  if (similarScanInFlight) return;
  const host = window.serapiHost;
  const button = document.querySelector("#similarScan");
  const status = document.querySelector("#similarScanStatus");
  if (!host || !host.invokeEngineApi || !host.sidecar) {
    if (status) status.textContent = "Engine 未就绪";
    return;
  }
  similarScanInFlight = true;
  if (button) { button.disabled = true; button.textContent = "扫描中…"; }
  if (status) status.textContent = "读取全文…";
  try {
    const reply = await host.invokeEngineApi("scanRows", [300]);
    if (!reply || !reply.ok || !reply.value || !reply.value.ok) {
      throw new Error((reply && reply.error) || "扫描失败");
    }
    if (status) status.textContent = `整理 ${reply.value.rows.length} 段…`;
    const normalized = await host.sidecar.call("workspace.normalize", {
      rows: reply.value.rows,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    });
    if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) {
      throw new Error("全文化失败");
    }
    similarFullCorpus = (normalized.result.segments || []).map((seg) => ({
      no: Number(seg.no), src: String(seg.src || ""), tgt: String(seg.tgt || ""),
      key: seg.key,
    }));
    if (status) status.textContent = `全文 ${similarFullCorpus.length} 段`;
    const scope = document.querySelector("#similarScope");
    if (scope) scope.textContent = `高精度句式 · 全文 ${similarFullCorpus.length} 段`;
    renderSimilar();
  } catch (err) {
    if (status) {
      const failure = String(err && err.message || err).slice(0, 80);
      status.textContent = i18nText("workspace.toast.scan_failed", { reason: failure }, "扫描失败");
    }
  } finally {
    similarScanInFlight = false;
    if (button) { button.disabled = false; button.textContent = "扫描全文"; }
  }
}

function initSimilarScan() {
  document.querySelector("#similarScan")?.addEventListener("click", () => {
    scanFullDocumentForSimilar().catch(() => {});
  });
}

async function bootWorkspace() {
  if (window.serapiHost && window.serapiHost.platform === "win32") {
    document.body.classList.add("platform-win");
  }
  if (window.serapiHost && window.serapiHost.onWindowState) {
    window.serapiHost.onWindowState((state) => {
      const data = state || {};
      document.body.classList.toggle("is-maximized", !!data.maximized);
      document.body.classList.toggle("is-fullscreen", !!data.fullScreen);
    });
  }
  initSimilarOverlay();
  initSimilarScan();
  initSplitter();
  initSegmentScrollLoader();
  initDictionarySelection();
  document.body.classList.add("workspace-empty");
  await loadWorkspaceSnapshot();
  await refreshTagProfile(true);
  if (!segments.length) {
    await initWelcome(true);
    initSettings();
    initOverlays();
    initEngineEvents();
    scheduleEngineRefresh(1200);
    pollEngineForRealRows();
    maybeAutoUpdateCheck();
    return;
  }
  renderSegmentList();
  renderContext();
  renderEditor(segments[state.current]);
  renderQA();
  renderHits();
  initSplitter();
  initSegmentScrollLoader();
  loadBuildInfo();
  resetHeaderPlaceholder();
  scheduleStatusSync(900);
  setInterval(() => { if (workspaceSource === "engine-listRows") refreshPageMeta(); }, 5000);
  initWelcome();
  initSettings();
  initOverlays();
  initEngineEvents();
  scheduleEngineRefresh(2500);
  pollEngineForRealRows();
  loadSegmentDetail(state.current);
  maybeAutoUpdateCheck();
}
initHitMenu();
bootWorkspace();
