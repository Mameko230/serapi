// Serapi Web Workspace — real Engine rows only; empty state uses welcome.

// Server-side row model: full row-number scaffold + blocks loaded near viewport.
const VIRTUAL_BLOCK_SIZE = 100;
const SEG_WINDOW_THRESHOLD = 500;
let SEG_ROW_ESTIMATE = 64;
const SEG_WINDOW_OVERSCAN = 320;
let virtualRowsEnabled = false;
const segRowHeights = new Map();
let segWindowState = null;
let virtualTotal = 0;
let virtualDocumentUrl = "";
const virtualLoadedBlocks = new Set();
const virtualLoadingBlocks = new Set();
const virtualBlockPromises = new Map();
const VIRTUAL_BLOCK_TTL_MS = 4000;
const virtualBlockLoadedAt = new Map();
const virtualBlockStale = new Set();
let virtualScrollTimer = 0;
let virtualHoverTimer = 0;
let segListUserScrollAt = 0;
let segProgrammaticScrollUntil = 0;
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
let previewContextDoc = "";
let quoteQaIssues = [];
let tmCompareState = null;
let targetUndoState = null;
const HIT_DETAIL_EXPANDED_KEY = "serapi:hitDetailExpanded";
let hitDetailExpanded = (() => {
  try { return localStorage.getItem(HIT_DETAIL_EXPANDED_KEY) !== "0"; } catch (_) { return true; }
})();
const hitsGate = window.SerapiAsyncCore.createGate();
const hitsCache = new Map();
const hitsRefreshTimers = new Map();
const HITS_CACHE_LIMIT = 24;
const HITS_CACHE_TTL_MS = 60000;
const HITS_REVALIDATE_AFTER_MS = 5000;
const HITS_AUTO_REFRESH_MS = 20000;
let hitsAutoRefreshTimer = 0;
let hitsBridgeDirty = false;
let termBaseNameByGuid = Object.create(null);
let termBaseLookupPending = false;
let termBaseLookupDone = false;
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
let qaLintTimer = 0;
const qaGate = window.SerapiAsyncCore.createGate();
let ambientWorkSeq = 0;
let ambientWorkTimer = 0;
let ambientWorkIdle = 0;

function cancelAmbientWork() {
  ambientWorkSeq += 1;
  clearTimeout(ambientWorkTimer);
  ambientWorkTimer = 0;
  if (ambientWorkIdle && typeof cancelIdleCallback === "function") {
    try { cancelIdleCallback(ambientWorkIdle); } catch (_) {}
  }
  ambientWorkIdle = 0;
}

function scheduleAmbientWork(seg, index, delay) {
  cancelAmbientWork();
  const seq = ambientWorkSeq;
  const run = () => {
    ambientWorkTimer = 0;
    ambientWorkIdle = 0;
    if (seq !== ambientWorkSeq) return;
    const live = segments[state.current];
    if (!live || !seg || String(live.key) !== String(seg.key)) return;
    const t0 = PERF_ON ? performance.now() : 0;
    renderHits();
    renderContext();
    renderQA();
    renderSegmentInfoExtras();
    // renderEditor/renderHits own the shared punctuation/term schedule. Ambient
    // work must never start a second punctuation scan after the first paint:
    // that is the extra pass that made segment-list navigation look like
    // highlight jitter.
    if (PERF_ON) perfAdd("ambientWork", performance.now() - t0, { rows: segments.length });
  };
  const start = () => {
    if (seq !== ambientWorkSeq) return;
    if (typeof requestIdleCallback === "function") {
      ambientWorkIdle = requestIdleCallback(run, { timeout: 200 });
    } else {
      ambientWorkTimer = setTimeout(run, 16);
    }
  };
  if (Number(delay) > 0) ambientWorkTimer = setTimeout(start, Number(delay));
  else start();
}
const SEGMENT_DETAIL_CACHE_TTL_MS = 15000;
const segmentDetailCache = new Map();
const segmentDetailInFlight = new Map();
let uiConfig = { outer_theme: "paper", editor_theme: "follow", tag_palette: "follow", editor_font_size: 16, editor_line_style: "zebra", tag_display: "long", hit_order: "tm", hit_insert_mode: "caret", line_count_mode: "all", text_tone: "standard", ui_font_size: "comfortable", show_context_card: true, show_dict_card: false };

const FONT_SETTINGS_KEY = "serapi:fontSettings";
const FONT_FALLBACK = {
  ja: '"Meiryo", "Yu Gothic", "Yu Mincho", "Noto Sans JP", "Hiragino Sans", sans-serif',
  zh: '"Microsoft YaHei UI", "Microsoft YaHei", "Noto Sans SC", "PingFang SC", "SimSun", sans-serif',
  en: '"Segoe UI", "Noto Sans", Arial, sans-serif',
  ui: '"Microsoft YaHei UI", "Segoe UI", "Yu Gothic UI", system-ui, sans-serif',
};
let fontSettings = { ui: "", latin: "", byLang: {} };
let fontSettingsBound = false;
const LATIN_FONT_CHOICES = [
  ["", "跟随当前语言字体"],
  ["Segoe UI", "Segoe UI"],
  ["Arial", "Arial"],
  ["Calibri", "Calibri"],
  ["Inter", "Inter"],
  ["Roboto", "Roboto"],
  ["Helvetica Neue", "Helvetica Neue"],
  ["Times New Roman", "Times New Roman"],
  ["Georgia", "Georgia"],
  ["Cambria", "Cambria"],
  ["__custom__", "自定义英文字体…"],
];
const FONT_CHOICES = [
  ["", "跟随项目语言"],
  ["Microsoft YaHei UI", "微软雅黑 UI"],
  ["Microsoft YaHei UI Light", "微软雅黑 UI Light"],
  ["Microsoft YaHei", "微软雅黑"],
  ["Microsoft YaHei Light", "微软雅黑 Light"],
  ["DengXian", "等线"],
  ["DengXian Light", "等线 Light"],
  ["STXihei", "华文细黑"],
  ["Source Han Sans SC", "思源黑体"],
  ["Noto Sans CJK SC", "Noto Sans CJK SC"],
  ["Sarasa Gothic SC", "更纱黑体"],
  ["LXGW Neo XiHei", "霞鹜新晰黑"],
  ["MiSans", "MiSans"],
  ["HarmonyOS Sans SC", "HarmonyOS Sans SC"],
  ["Alibaba PuHuiTi", "阿里巴巴普惠体"],
  ["OPPO Sans", "OPPO Sans"],
  ["Yu Gothic UI", "Yu Gothic UI"],
  ["Yu Gothic", "Yu Gothic"],
  ["Meiryo", "Meiryo"],
  ["Yu Mincho", "游明朝"],
  ["Noto Sans JP", "Noto Sans JP"],
  ["Noto Serif JP", "Noto Serif JP"],
  ["Noto Sans SC", "Noto Sans SC"],
  ["Noto Serif SC", "Noto Serif SC"],
  ["Hiragino Sans", "Hiragino Sans"],
  ["PingFang SC", "PingFang SC"],
  ["SimSun", "宋体"],
  ["BIZ UDGothic", "BIZ UDGothic"],
  ["MS Gothic", "MS Gothic"],
  ["Segoe UI", "Segoe UI"],
  ["Cascadia Mono", "Cascadia Mono"],
  ["Consolas", "Consolas"],
  ["Georgia", "Georgia"],
  ["__custom__", "自定义字体…"],
];

function normalizeFontLang(value) {
  const low = String(value || "").trim().toLowerCase();
  if (/^(ja|jpn|jp)(-|$)/.test(low) || /日本語/.test(low)) return "ja";
  if (/^(zh|zho|chi|chs|cht|cn)(-|$)/.test(low) || /中文|汉语|漢語/.test(low)) return "zh";
  if (/^(en|eng)(-|$)/.test(low)) return "en";
  return low || "other";
}

function readFontSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(FONT_SETTINGS_KEY) || "null");
    if (raw && typeof raw === "object") {
      const merged = raw.byLang && typeof raw.byLang === "object" ? { ...raw.byLang } : {};
      // Migrate the short-lived role-keyed shape into the shared language map.
      for (const key of ["sourceByLang", "targetByLang"]) {
        const old = raw[key];
        if (old && typeof old === "object") {
          for (const [lang, family] of Object.entries(old)) {
            if (family && !merged[lang]) merged[lang] = String(family);
          }
        }
      }
      fontSettings = { ui: String(raw.ui || ""), latin: String(raw.latin || ""), byLang: merged };
    }
  } catch (_) {}
}

function saveFontSettings() {
  try { localStorage.setItem(FONT_SETTINGS_KEY, JSON.stringify(fontSettings)); } catch (_) {}
}

function cssFontFamily(value, fallback) {
  const raw = String(value || "").trim();
  if (!raw) return fallback;
  return raw.includes(",") ? raw : `"${raw.replace(/"/g, "")}", ${fallback}`;
}

const CJK_SCRIPT_CHAR = /[\u2e80-\u2fff\u3000-\u303f\u3040-\u30ff\u31f0-\u31ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef\uac00-\ud7af]/;
const LATIN_SCRIPT_CHAR = /[A-Za-z0-9\u00c0-\u024f]/;
const CONTEXT_QUOTE_CHARS = new Set("“”‘’");
const CJK_QUOTE_CHARS = new Set("「」『』");

function fontScriptFallback(side) {
  const lang = currentFontLang(side === "source" ? "source" : "target");
  return /^(ja|jp|zh|chi|ko|kor)/i.test(lang) ? "cjk" : "latin";
}

function splitScriptRuns(text, fallback) {
  const chars = Array.from(String(text || ""));
  const classes = chars.map((ch) => {
    if (CJK_SCRIPT_CHAR.test(ch)) return "cjk";
    if (LATIN_SCRIPT_CHAR.test(ch)) return "latin";
    if (ch === '"' || ch === "'") return "latin";
    if (CJK_QUOTE_CHARS.has(ch)) return "cjk";
    // Curly quotes and neutral punctuation inherit the nearest script. This
    // keeps Chinese “ ” on the CJK font even when a Latin font is configured.
    if (CONTEXT_QUOTE_CHARS.has(ch) || /\s/.test(ch)) return "";
    return "";
  });
  const nearest = (index, direction) => {
    for (let i = index + direction; i >= 0 && i < chars.length; i += direction) {
      if (classes[i]) return classes[i];
    }
    return "";
  };
  for (let i = 0; i < classes.length; i += 1) {
    if (classes[i]) continue;
    classes[i] = nearest(i, -1) || nearest(i, 1) || fallback || "cjk";
  }
  const runs = [];
  for (let i = 0; i < chars.length; i += 1) {
    const script = classes[i] || fallback || "cjk";
    const last = runs[runs.length - 1];
    if (last && last.script === script) last.text += chars[i];
    else runs.push({ script, text: chars[i] });
  }
  return runs;
}

function currentFontLang(role) {
  return normalizeFontLang(role === "source" ? projectInfo.sourceLang : projectInfo.targetLang);
}

function fontValueFor(role) {
  const key = currentFontLang(role);
  return String(fontSettings.byLang[key] || fontSettings.byLang.other || "");
}

function applyFontSettings() {
  const root = document.documentElement;
  const defaultFallback = FONT_FALLBACK.ui;
  root.style.setProperty("--font-ui", cssFontFamily(fontSettings.ui, defaultFallback));
  const sourceLang = currentFontLang("source");
  const targetLang = currentFontLang("target");
  const sourceFallback = FONT_FALLBACK[sourceLang] || FONT_FALLBACK.ui;
  const targetFallback = FONT_FALLBACK[targetLang] || FONT_FALLBACK.ui;
  const latin = String(fontSettings.latin || "").trim();
  // Keep the configured Latin font on Latin-only runs. Prepending it to the
  // whole pane made U+201C/U+201D (shared Chinese/English curly quotes) use the
  // Latin glyph even in Chinese text.
  if (latin) root.style.setProperty("--font-latin", cssFontFamily(latin, "sans-serif"));
  else root.style.removeProperty("--font-latin");
  root.style.setProperty("--font-src", cssFontFamily(fontValueFor("source"), sourceFallback));
  root.style.setProperty("--font-tgt", cssFontFamily(fontValueFor("target"), targetFallback));
  syncFontInputs();
}

function fontLanguageTitle(role) {
  const lang = currentFontLang(role);
  if (lang === "ja") return "日本語字体";
  if (lang === "zh") return "中文（简体）字体";
  if (lang === "en") return "English 字体";
  return role === "source" ? "原文字体" : "译文字体";
}

function fillFontSelect(select, choices, emptyLabel) {
  if (!select || select.dataset.ready) return;
  select.dataset.ready = "1";
  const list = Array.isArray(choices) ? choices : FONT_CHOICES;
  const empty = emptyLabel || (select.id === "uiFont" ? "系统默认" : "跟随项目语言");
  select.innerHTML = list.map(([value, label]) =>
    `<option value="${esc(value)}">${esc(value === "" ? empty : label)}</option>`).join("");
}

function setFontControl(selectId, customId, value, choices, emptyLabel) {
  const select = document.querySelector(selectId);
  const custom = document.querySelector(customId);
  if (!select || !custom) return;
  const list = Array.isArray(choices) ? choices : FONT_CHOICES;
  fillFontSelect(select, list, emptyLabel);
  const known = list.some(([v]) => v && v !== "__custom__" && v === value);
  select.value = value && !known ? "__custom__" : (value || "");
  custom.hidden = select.value !== "__custom__";
  custom.value = select.value === "__custom__" ? value : "";
}

function syncFontInputs() {
  setFontControl("#uiFont", "#uiFontCustom", fontSettings.ui || "");
  setFontControl("#latinFont", "#latinFontCustom", fontSettings.latin || "", LATIN_FONT_CHOICES, "跟随当前语言字体");
  setFontControl("#sourceFont", "#sourceFontCustom", fontValueFor("source"));
  setFontControl("#targetFont", "#targetFontCustom", fontValueFor("target"));
  const sourceTitle = document.querySelector("#sourceFontTitle");
  const targetTitle = document.querySelector("#targetFontTitle");
  if (sourceTitle) sourceTitle.textContent = fontLanguageTitle("source");
  if (targetTitle) targetTitle.textContent = fontLanguageTitle("target");
  const sourceNote = document.querySelector("#sourceFontNote");
  const targetNote = document.querySelector("#targetFontNote");
  if (sourceNote) sourceNote.textContent = projectInfo.sourceLang
    ? `当前原文语言：${projectInfo.sourceLang}；按语言共享字体` : "留空跟随项目原文语言";
  if (targetNote) targetNote.textContent = projectInfo.targetLang
    ? `当前译文语言：${projectInfo.targetLang}；按语言共享字体` : "留空跟随项目译文语言";
}

function initFontSettings() {
  readFontSettings();
  applyFontSettings();
  if (fontSettingsBound) return;
  fontSettingsBound = true;
  const bind = (selectId, customId, apply) => {
    const select = document.querySelector(selectId);
    const custom = document.querySelector(customId);
    if (!select || !custom) return;
    fillFontSelect(select);
    select.addEventListener("change", () => {
      if (select.value === "__custom__") {
        custom.hidden = false;
        custom.focus();
        apply(String(custom.value || "").trim());
        return;
      }
      custom.hidden = true;
      custom.value = "";
      apply(String(select.value || "").trim());
      saveFontSettings();
      applyFontSettings();
    });
    custom.addEventListener("change", () => {
      apply(String(custom.value || "").trim());
      saveFontSettings();
      applyFontSettings();
    });
  };
  bind("#uiFont", "#uiFontCustom", (value) => { fontSettings.ui = value; });
  bind("#latinFont", "#latinFontCustom", (value) => { fontSettings.latin = value; });
  bind("#sourceFont", "#sourceFontCustom", (value) => {
    const key = currentFontLang("source");
    if (value) fontSettings.byLang[key] = value;
    else delete fontSettings.byLang[key];
  });
  bind("#targetFont", "#targetFontCustom", (value) => {
    const key = currentFontLang("target");
    if (value) fontSettings.byLang[key] = value;
    else delete fontSettings.byLang[key];
  });
}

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
  newlineTags: ["mq:ch", "\\n"], colorTags: [], boldTags: [], italicTags: [],
  underlineTags: [], placeholderTags: [], hiddenTags: [],
};

function defaultTagRules() {
  return JSON.parse(JSON.stringify(TAG_RULE_DEFAULTS));
}

function loadTagRules() {
  try {
    const saved = window.SerapiPersistenceCore.normalizeTagRules(
      JSON.parse(localStorage.getItem(TAG_RULES_KEY) || "{}"));
    const out = defaultTagRules();
    for (const key of Object.keys(out)) {
      if (saved && Array.isArray(saved[key])) out[key] = saved[key];
    }
    // Old saved rule sets predate the literal-newline tag. Keep the built-in
    // recognition even when localStorage already has a newlineTags array.
    if (!out.newlineTags.some((entry) => {
      const value = typeof entry === "string" ? entry : entry && entry.pattern;
      return normalizeRuleText(value) === "\\n";
    })) out.newlineTags.push("\\n");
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
  if (name === "mq:ch" || name === "\\n" || name === "\n"
      || display === "br" || display === "\\n" || display === "\n") return true;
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



const statusLabels = {
  confirmed: "已确认", edited: "编辑", reviewer1: "R1", reviewer2: "R2",
  rejected: "拒绝", untranslated: "未译", draft: "草稿"
};
const statusClass = { confirmed: "confirmed", edited: "edited", reviewer1: "r1", reviewer2: "r2", rejected: "rejected", untranslated: "untranslated", draft: "edited" };

// Raw memoQ statuses can reach the workspace through older list/action paths.
// Normalize them once for display, sorting, filters, pending guards and the
// confirm watchdog. partiallyEdited is an in-progress state, not confirmed.
function normalizeStatus(status) {
  const raw = String(status || "").trim();
  const low = raw.toLowerCase().replace(/[\s_-]+/g, "");
  if (!low) return "untranslated";
  if (low === "partiallyedited" || low === "partial" || low === "inprogress") return "edited";
  if (low === "manuallyconfirmed" || low === "trconfirmed" || low === "translated"
      || low === "translatedconfirmed" || low === "confirmed") return "confirmed";
  if (low === "reviewer2confirmed" || low === "r2confirmed" || low === "proofread"
      || low === "proofreader2" || low === "reviewer2") return "reviewer2";
  if (low === "reviewer1confirmed" || low === "r1confirmed" || low === "reviewed"
      || low === "proofreader1" || low === "reviewer1") return "reviewer1";
  if (low === "rejected") return "rejected";
  if (low === "untranslated" || low === "notstarted") return "untranslated";
  if (low === "edited" || low === "draft") return "edited";
  return raw;
}
function statusLabel(status) {
  return statusLabels[normalizeStatus(status)] || "—";
}

function targetStateText(seg) {
  if (!seg) return "—";
  return seg.locked ? `${statusLabel(seg.status)} · 锁定` : statusLabel(seg.status);
}
function statusClassOf(status) {
  return statusClass[normalizeStatus(status)] || "edited";
}

function setConnectionState(connected) {
  const conn = document.querySelector("#connState");
  const text = document.querySelector("#connText");
  if (!conn) return;
  conn.classList.toggle("offline", !connected);
  if (text) text.textContent = connected ? "memoQ 已连接" : "memoQ 未连接";
}

function updateDataSource() {
  const el = document.querySelector("#dataSource");
  if (!el) return;
  if (workspaceSource === "engine-listRows") {
    setConnectionState(true);
    el.textContent = `数据：memoQ 实时 · ${segments.length} 段`;
    el.classList.add("live");
    if (!dataSourceAnnounced) {
      dataSourceAnnounced = true;
      toast(`已加载 memoQ 实时数据：${segments.length} 段`);
    }
  } else {
    setConnectionState(false);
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
      clearTmCompare();
      nativeProgress = null;
      nativeCounts = null;
      termBaseNameByGuid = Object.create(null);
      termBaseLookupPending = false;
      termBaseLookupDone = false;
      nativeProgressAt = 0;
      nativeProgressAttemptAt = 0;
    }
    projectInfo = Object.assign({}, projectInfo, {
      name: project || projectInfo.name || "memoQ",
      file: file || projectInfo.file || "",
      sourceLang: srcLang || projectInfo.sourceLang || "",
      targetLang: tgtLang || projectInfo.targetLang || "",
    });
    applyFontSettings();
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
    if (info) setConnectionState(!!info.engineBridgeReady || workspaceSource === "engine-listRows");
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

function applySnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.segments) || !snapshot.segments.length) return false;
  enterWorkspaceView();
  const welcome = document.querySelector("#welcome");
  if (welcome) welcome.hidden = true;
  // 段列表快照来自 Engine 行缓存，可能比服务端旧。已确认/已审校的行不能被
  // 一次旧快照批量降级成“已编辑”；真实降级由 refreshVisibleStatuses() 的
  // 服务端只读状态刷新来确认（它会绕过这里）。
  const previousStatus = new Map(segments.map((seg) => [String(seg.key), seg.status]));
  setSegments(snapshot.segments);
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
  state.selectedHitKey = "";
  lastHitsRenderSignature = "";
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
  setTimeout(() => { try { maybeShowTour(); } catch (_) {} }, 500);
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
        if (listed.value.filtered) {
          // 工作区重载后引擎仍停在上一次原生状态过滤上：清掉再重试，绝不把
          // 命中数当成文档总段数。
          await clearNativeStatusFilter();
          continue;
        }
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
            ensureVirtualScaffold();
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

function ensureVirtualScaffold() {
  // A first listRows can report total=100 before the bridge sees the real
  // document total. virtualTotal then stays 100 while documentRowTotal grows
  // to 2150; use the larger value so the scaffold is expanded instead of
  // leaving a 100-row window that cannot scroll or jump.
  const total = Math.max(Number(virtualTotal) || 0, Number(documentRowTotal) || 0);
  if (!virtualRowsEnabled || !total || segments.length >= total) return false;
  const loaded = segments.filter((seg) => seg && !seg._virtual);
  if (!enableVirtualRows(total, loaded)) return false;
  virtualTotal = total;
  documentRowTotal = total;
  renderSegmentList();
  const currentNo = segments[state.current] ? segments[state.current].no : 1;
  loadVirtualBlock(currentNo).catch(() => {});
  return true;
}

function enableVirtualRows(total, loadedRows) {
  if (total <= segments.length) return false;
  const byNo = new Map();
  for (const row of loadedRows || []) {
    if (row && Number(row.no) >= 1) byNo.set(Number(row.no), row);
  }
  const next = new Array(total);
  for (let i = 1; i <= total; i += 1) next[i - 1] = byNo.get(i) || makeVirtualPlaceholder(i);
  setSegments(next);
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
    const existing = segments[no - 1];
    if (existing && (existing._dirty || existing._userEdited)) continue;
    const placeholder = makeVirtualPlaceholder(no);
    segments[no - 1] = Object.assign(placeholder, row, { _virtual: false, _loading: false });
    changed = true;
  }
  return changed;
}

const remoteContentRows = new Map();
let remoteContentTimer = 0;
let remoteNormalizeSeq = 0;
let remoteHitsInvalidateTimer = 0;
const remoteConflictNotified = new Set();
const REMOTE_CONTENT_FIELDS = [
  "src", "tgt", "srcLines", "tgtLines", "srcRuns", "tgtRuns",
  "srcTags", "tgtTags", "status", "rate", "locked",
];

function isConfirmedStatusValue(value) {
  const status = normalizeStatus(value);
  return status === "confirmed" || status === "reviewer1" || status === "reviewer2";
}

function virtualBlockKeyForRowNo(rowNo) {
  const no = Number(rowNo);
  if (!Number.isFinite(no) || no < 1) return 0;
  return Math.floor((no - 1) / VIRTUAL_BLOCK_SIZE) * VIRTUAL_BLOCK_SIZE + 1;
}

function markVirtualBlockStaleForRowNo(rowNo) {
  const key = virtualBlockKeyForRowNo(rowNo);
  if (key && virtualLoadedBlocks.has(key)) virtualBlockStale.add(key);
}

function patchSegmentListRow(seg) {
  const listEl = document.querySelector("#segList");
  if (!listEl || !seg) return;
  const row = listEl.querySelector(`.seg[data-no="${Number(seg.no)}"]`);
  if (!row) return;
  const wrap = document.createElement("div");
  wrap.innerHTML = segmentRowHtml(seg, segments[state.current] === seg);
  const next = wrap.firstElementChild;
  if (!next) return;
  row.replaceWith(next);
  requestAnimationFrame(() => {
    try { measureSegmentWindow(); } catch (_) {}
    try { updateSegReturn(); } catch (_) {}
  });
}

function scheduleRemoteHitsInvalidation() {
  hitsEpoch += 1;
  hitsGate.cancel("hits");
  hitsCache.clear();
  hitsBridgeDirty = true;
  clearTimeout(remoteHitsInvalidateTimer);
  remoteHitsInvalidateTimer = setTimeout(() => {
    try {
      const host = window.serapiHost;
      if (host && host.invokeEngineApi) {
        const clear = host.invokeEngineApi("invalidateHits", []);
        if (clear && clear.catch) clear.catch(() => {});
      }
    } catch (_) {}
  }, 180);
}

function applyRemoteSegment(remote) {
  if (!remote || workspaceSource !== "engine-listRows") return;
  const no = Number(remote.no);
  if (!Number.isFinite(no) || no < 1) return;
  const target = segments[no - 1];
  if (!target) return;
  if (target._virtual || target._loading) {
    markVirtualBlockStaleForRowNo(no);
    return;
  }
  const oldStatus = normalizeStatus(target.status);
  const nextStatus = normalizeStatus(remote.status);
  const sourceChanged = String(target.src || "") !== String(remote.src || "");
  const targetChanged = String(target.tgt || "") !== String(remote.tgt || "");
  const textChanged = sourceChanged || targetChanged;
  const statusChanged = oldStatus !== nextStatus;
  const becameConfirmed = isConfirmedStatusValue(nextStatus) && !isConfirmedStatusValue(oldStatus);
  if (!textChanged && !statusChanged) return;
  if (target._dirty || target._userEdited) {
    target._remoteUpdated = true;
    const conflictKey = String(target.key || target.no);
    if (!remoteConflictNotified.has(conflictKey)) {
      remoteConflictNotified.add(conflictKey);
      toast(i18nText("workspace.toast.remote_conflict", { no: target.no }, "远端已更新，本地草稿已保留"));
    }
    return;
  }
  for (const field of REMOTE_CONTENT_FIELDS) {
    if (remote[field] !== undefined) target[field] = remote[field];
  }
  if (remote.key) target.key = remote.key;
  target._remoteUpdatedAt = Date.now();
  if (statusChanged) noteFilterStatusChange(target.no, nextStatus, false);
  if (statusChanged && filterIsActive) scheduleSegmentListRender(60);
  patchSegmentListRow(target);
  if (state.current === no - 1) {
    if (textChanged || statusChanged) {
      target._detailLoaded = false;
      scheduleDetailSync(320);
    }
    if (textChanged) {
      renderEditor(target);
      scheduleLiveQaLint(target, 320);
    }
    $("#targetState").textContent = targetStateText(target);
    $("#statusNote").textContent = `第 ${target.no} 段 · ${statusLabel(target.status)}`;
    if (becameConfirmed) refreshHitsAfterAction(target, "remote-confirm", 150);
    if (sourceChanged) refreshHitsAfterAction(target, "remote-source", 150);
  }
  if (statusChanged) refreshNativeProgress();
}

function queueRemoteContentRows(rows) {
  if (!Array.isArray(rows) || !rows.length || workspaceSource !== "engine-listRows") return;
  let anyConfirmed = false;
  for (const row of rows) {
    const no = Number(row && row.rowNo);
    if (!Number.isFinite(no) || no < 1) continue;
    remoteContentRows.set(no, row);
    const seg = segments[no - 1];
    if (!seg || seg._virtual || seg._loading) markVirtualBlockStaleForRowNo(no);
    if (isConfirmedStatusValue(row.status)) anyConfirmed = true;
  }
  if (anyConfirmed) scheduleRemoteHitsInvalidation();
  if (!remoteContentRows.size) return;
  clearTimeout(remoteContentTimer);
  remoteContentTimer = setTimeout(flushRemoteContentRows, 90);
}

async function flushRemoteContentRows() {
  const rows = Array.from(remoteContentRows.values());
  remoteContentRows.clear();
  if (!rows.length || workspaceSource !== "engine-listRows") return;
  const loaded = [];
  for (const row of rows) {
    const no = Number(row && row.rowNo);
    const seg = no >= 1 ? segments[no - 1] : null;
    if (!seg || seg._virtual || seg._loading) {
      markVirtualBlockStaleForRowNo(no);
      continue;
    }
    loaded.push(row);
  }
  if (!loaded.length) return;
  const host = window.serapiHost;
  if (!host || !host.sidecar) return;
  const seq = ++remoteNormalizeSeq;
  let reply = null;
  try {
    reply = await host.sidecar.call("workspace.normalize", {
      rows: loaded,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    });
  } catch (_) { return; }
  if (seq !== remoteNormalizeSeq) return;
  if (!reply || !reply.ok || !reply.result) return;
  for (const remote of reply.result.segments || []) applyRemoteSegment(remote);
}

function loadVirtualBlock(rowNo, background) {
  if (!virtualRowsEnabled) return Promise.resolve(false);
  const blockStart = Math.max(0, Math.floor((Number(rowNo) - 1) / VIRTUAL_BLOCK_SIZE) * VIRTUAL_BLOCK_SIZE);
  const blockKey = blockStart + 1;
  const loaded = virtualLoadedBlocks.has(blockKey);
  const stale = virtualBlockStale.has(blockKey);
  const expired = loaded && Date.now() - (virtualBlockLoadedAt.get(blockKey) || 0) > VIRTUAL_BLOCK_TTL_MS;
  if (loaded && !stale && !expired) return Promise.resolve(true);
  if (loaded) {
    virtualLoadedBlocks.delete(blockKey);
    virtualBlockStale.delete(blockKey);
  }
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
    virtualBlockLoadedAt.set(blockKey, Date.now());
    virtualBlockStale.delete(blockKey);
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
        virtualBlockLoadedAt.delete(key);
        virtualBlockStale.delete(key);
      }
    }
    // Hover prefetch often loads blocks outside the visible window. Rebuilding
    // the whole list then replaces current/hover rows and makes their highlight
    // flicker. Only repaint when the loaded block intersects rendered rows;
    // otherwise keep the DOM and let the next scroll/window change render it.
    let intersectsRendered = !list;
    if (list) {
      const blockFirst = blockStart + 1;
      const blockLast = blockStart + VIRTUAL_BLOCK_SIZE;
      for (const node of list.querySelectorAll(".seg")) {
        const no = Number(node.dataset.no) || 0;
        if (no >= blockFirst && no <= blockLast) { intersectsRendered = true; break; }
      }
    }
    if (intersectsRendered) renderSegmentList();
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
    // The first boot can finish the virtual-block load before the initial
    // detail request; hydrate the live current row so its segment info and
    // preview context do not require switching away and back.
    const activeIndex = state.current;
    const activeSeg = segments[activeIndex];
    if (activeSeg && !activeSeg._virtual && !activeSeg._detailLoaded) {
      loadSegmentDetail(activeIndex);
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
    let anchor = 0;
    if (segWindowState && segWindowState.rows && segWindowState.offsets) {
      const top = list.scrollTop;
      let lo = 0, hi = segWindowState.rows.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (segWindowState.offsets[mid] + segRowHeight(segWindowState.rows[mid].no) <= top) lo = mid + 1;
        else hi = mid;
      }
      anchor = Number(segWindowState.rows[Math.min(lo, segWindowState.rows.length - 1)]?.no) || 1;
    } else {
      const box = list.getBoundingClientRect();
      const nodes = list.querySelectorAll(".seg");
      for (let i = 0; i < nodes.length; i += 1) {
        if (nodes[i].getBoundingClientRect().bottom > box.top + 8) {
          anchor = Number(nodes[i].dataset.no) || 1;
          break;
        }
      }
    }
    if (!anchor) anchor = 1;
    // Windowed DOM only covers the last rendered viewport; move the window
    // with the scroll position even when the target block is already cached.
    if (segWindowState) renderSegmentList({ followScroll: true });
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

const workspaceStore = window.SerapiStoreCore.createStore({ ui: {} });
function bindStoreGlobal(name, key, initial) {
  workspaceStore.set(key, initial);
  Object.defineProperty(window, name, {
    configurable: true,
    get() { return workspaceStore.get(key); },
    set(value) { workspaceStore.set(key, value); },
  });
}
bindStoreGlobal("segments", "segments", []);
bindStoreGlobal("hits", "hits", []);
bindStoreGlobal("qaIssues", "qaIssues", []);
bindStoreGlobal("filterHits", "filterHits", []);
bindStoreGlobal("filterMeta", "filterMeta", null);
bindStoreGlobal("filterIsActive", "filterIsActive", false);
bindStoreGlobal("hitsLoading", "hitsLoading", false);
bindStoreGlobal("hitsError", "hitsError", "");
bindStoreGlobal("hitsLoadingKey", "hitsLoadingKey", "");
bindStoreGlobal("hitsEpoch", "hitsEpoch", 0);
const state = workspaceStore.slice("ui", {
  current: 2, currentLine: 3, statusFilter: "all", hitFilter: "all",
  selectedHit: 0, selectedHitKey: "", contextCollapsed: false,
  filterText: "", filterConditions: [],
});
// Read-only selectors. Writes still go through the compatibility setters below
// so pending call sites can migrate one domain at a time.
function selectSegments() { return workspaceStore.get("segments"); }
function selectHits() { return workspaceStore.get("hits"); }
function selectQaIssues() { return workspaceStore.get("qaIssues"); }
function selectFilterHits() { return workspaceStore.get("filterHits"); }
function selectFilterMeta() { return workspaceStore.get("filterMeta"); }
function selectFilterIsActive() { return workspaceStore.get("filterIsActive"); }
function selectHitsLoading() { return workspaceStore.get("hitsLoading"); }
function selectHitsError() { return workspaceStore.get("hitsError"); }

function setSegments(value) {
  workspaceStore.set("segments", value);
  return value;
}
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
  return targetEditorLines().map((el) => String(el.textContent || ""));
}

function saveDraft(seg, lines, tokens) {
  if (!seg || !Array.isArray(lines)) return;
  const __perfT0 = PERF_ON ? performance.now() : 0;
  try {
    localStorage.setItem(draftKey(seg), window.SerapiPersistenceCore.serializeDraft(seg, lines, tokens));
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
    const data = window.SerapiPersistenceCore.normalizeDraft(JSON.parse(raw));
    if (!data) return false;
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
  const filterIsActive = selectFilterIsActive();
  const filterHits = selectFilterHits();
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

function inlineRunHtml(seg, runs, fallbackText, tags, tagClass, singleLine) {
  const cls = tagClass || "seg-tag";
  const tagList = Array.isArray(tags) ? tags : [];
  const lineJoin = singleLine ? " " : "<br>";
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
        .replace(/\n/g, lineJoin);
    }).join("")).join(lineJoin);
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

function sourceInlineHtml(seg, tagClass, singleLine) {
  return inlineRunHtml(seg, seg && seg.srcRuns, seg && seg.src, seg && seg.srcTags, tagClass, singleLine);
}

function targetInlineHtml(seg, tagClass, singleLine) {
  return inlineRunHtml(seg, seg && seg.tgtRuns, seg && seg.tgt, seg && seg.tgtTags, tagClass || "seg-tag", singleLine);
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
      scrollSegmentListTo(motionAnchorNo, direction === "up" ? "end" : "start");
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
    const row = event.target && event.target.closest ? event.target.closest(".seg") : null;
    if (!row) segListUserScrollAt = Date.now();
    if (!virtualRowsEnabled) return;
    const no = row ? Number(row.dataset.no) : 0;
    if (no) {
      virtualPriorityUntil = Date.now() + 1200;
      loadVirtualBlock(no);
    }
  }, { passive: true });
  list.addEventListener("wheel", () => { segListUserScrollAt = Date.now(); }, { passive: true });
  list.addEventListener("pointerover", (event) => {
    if (!virtualRowsEnabled) return;
    const row = event.target && event.target.closest ? event.target.closest(".seg") : null;
    const no = row ? Number(row.dataset.no) : 0;
    if (!no || Date.now() < virtualPriorityUntil) return;
    clearTimeout(virtualHoverTimer);
    virtualHoverTimer = setTimeout(() => loadVirtualBlock(no), 70);
  }, { passive: true });
  list.addEventListener("scroll", () => {
    if (Date.now() > segProgrammaticScrollUntil) segListUserScrollAt = Date.now();
    updateSegReturn();
    if (virtualRowsEnabled) { scheduleVirtualScroll(); return; }
    if (segLoadMoreInFlight) return;
    if (list.scrollTop <= 70) loadMoreSegments("up");
    else if (list.scrollTop + list.clientHeight >= list.scrollHeight - 90) loadMoreSegments("down");
  }, { passive: true });
  document.querySelector("#segReturn")?.addEventListener("click", () => {
    const seg = segments[state.current];
    if (seg) revealSegmentInList(seg.no, "center");
  });
}

let segmentListRenderTimer = 0;
function scheduleSegmentListRender(delay) {
  clearTimeout(segmentListRenderTimer);
  segmentListRenderTimer = setTimeout(() => {
    segmentListRenderTimer = 0;
    if (segments.length) renderSegmentList();
  }, Math.max(0, Number(delay) || 0));
}

function segmentRowHtml(s, active) {
  if (s._virtual || s._loading) {
    const known = filterIsActive && s._filterStatusKnown && statusLabel(s.status) !== "—";
    const badge = known
      ? `<span class="badge ${statusClassOf(s.status)}">${esc(statusLabel(s.status))}</span>`
      : "加载中";
    const lock = s.locked
      ? '<span class="seg-lock" title="memoQ 已锁定此行" aria-label="已锁定">锁定</span>' : "";
    return `<div class="seg ${active ? "active" : ""} loading${s.locked ? " locked" : ""}" data-no="${s.no}"${s.locked ? ' data-locked="1"' : ""}>
      <div class="seg-no">${s.no}</div><div class="seg-indicator"></div>
      <div class="seg-txt"><div class="seg-src seg-skeleton"></div><div class="seg-tgt seg-skeleton short"></div>
        <div class="seg-meta"><span class="badge">${badge}</span>${lock}</div>
      </div></div>`;
  }
  const rate = s.rate === null ? "—" : s.rate + "%";
  const qa = s.qa ? `<span class="seg-qas">● ${s.qa}</span>` : "";
  const lock = s.locked
    ? `<span class="seg-lock" title="memoQ 已锁定此行" aria-label="已锁定">锁定</span>`
    : "";
  return `<div class="seg ${active ? "active" : ""}${s.locked ? " locked" : ""}" data-no="${s.no}" data-status="${normalizeStatus(s.status)}"${s.locked ? ' data-locked="1"' : ""}>
    <div class="seg-no">${s.no}</div><div class="seg-indicator"></div>
    <div class="seg-txt"><div class="seg-src">${sourceInlineHtml(s, "seg-tag", true)}</div><div class="seg-tgt">${targetInlineHtml(s, "seg-tag", true)}</div>
      <div class="seg-meta"><span class="badge ${statusClassOf(s.status)}">${statusLabel(s.status)}</span>${lock}${qa}<span class="seg-rate">${rate}</span></div>
    </div></div>`;
}

function segRowHeight(no) {
  return Number(segRowHeights.get(Number(no))) || SEG_ROW_ESTIMATE;
}

function segLayoutMetrics(rows) {
  const offsets = new Array(rows.length);
  let total = 0;
  for (let i = 0; i < rows.length; i += 1) {
    offsets[i] = total;
    total += segRowHeight(rows[i].no);
  }
  return { rows, offsets, total };
}

function segWindowRange(layout, scrollTop, clientHeight) {
  const top = Math.max(0, Number(scrollTop) || 0);
  const height = Math.max(120, Number(clientHeight) || 600);
  let lo = 0, hi = layout.rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (layout.offsets[mid] + segRowHeight(layout.rows[mid].no) <= top) lo = mid + 1;
    else hi = mid;
  }
  const start = Math.max(0, lo);
  let end = start;
  while (end < layout.rows.length
      && layout.offsets[end] < top + height + SEG_WINDOW_OVERSCAN) end += 1;
  return { start, end: Math.min(layout.rows.length, Math.max(start, end)) };
}

function renderSegmentWindow(rows, followScroll) {
  const listEl = document.querySelector("#segList");
  if (!listEl) return;
  const layout = segLayoutMetrics(rows);
  const scrollTop = listEl.scrollTop;
  const anchorNo = !followScroll && segWindowState
    ? (() => {
      const old = segWindowState;
      let idx = 0;
      while (idx + 1 < old.rows.length && old.offsets[idx + 1] <= scrollTop) idx += 1;
      return { no: old.rows[idx] && old.rows[idx].no, delta: scrollTop - (old.offsets[idx] || 0) };
    })() : null;
  const range = segWindowRange(layout, scrollTop, listEl.clientHeight);
  const pieces = [];
  if (range.start > 0) pieces.push(`<div class="seg-spacer" style="height:${layout.offsets[range.start]}px"></div>`);
  for (let i = range.start; i < range.end; i += 1) {
    const s = rows[i];
    const active = segments[state.current] && Number(segments[state.current].no) === Number(s.no);
    pieces.push(segmentRowHtml(s, active));
  }
  const endOffset = range.end < layout.rows.length
    ? layout.offsets[range.end] : layout.total;
  const bottom = Math.max(0, layout.total - endOffset);
  if (bottom > 0) pieces.push(`<div class="seg-spacer" style="height:${bottom}px"></div>`);
  listEl.innerHTML = rows.length ? pieces.join("") : '<div class="seg-empty" role="status">没有符合条件的段</div>';
  if (anchorNo && anchorNo.no) {
    let idx = rows.findIndex((row) => Number(row.no) === Number(anchorNo.no));
    if (idx >= 0) listEl.scrollTop = Math.max(0, layout.offsets[idx] + anchorNo.delta);
    else listEl.scrollTop = scrollTop;
  } else {
    listEl.scrollTop = scrollTop;
  }
  segWindowState = { ...layout, start: range.start, end: range.end };
  requestAnimationFrame(() => measureSegmentWindow());
}

function measureSegmentWindow() {
  const listEl = document.querySelector("#segList");
  if (!listEl || !segWindowState) return;
  let changed = false;
  for (const node of listEl.querySelectorAll(".seg")) {
    const no = Number(node.dataset.no);
    if (!no) continue;
    const h = Math.round(node.getBoundingClientRect().height);
    if (h > 0 && Math.abs((segRowHeights.get(no) || SEG_ROW_ESTIMATE) - h) > 1) {
      segRowHeights.set(no, h);
      changed = true;
    }
  }
  if (changed) {
    const rows = segWindowState.rows;
    const scrollTop = listEl.scrollTop;
    renderSegmentWindow(rows);
    listEl.scrollTop = scrollTop;
  }
}

function updateSegReturn() {
  const btn = document.querySelector("#segReturn");
  const list = document.querySelector("#segList");
  if (!btn || !list) return;
  const seg = segments[state.current];
  if (!seg) { btn.hidden = true; return; }
  const row = list.querySelector(`.seg[data-no="${seg.no}"]`);
  if (!row) { btn.hidden = false; return; }
  const box = list.getBoundingClientRect();
  const rect = row.getBoundingClientRect();
  btn.hidden = rect.bottom > box.top + 4 && rect.top < box.bottom - 4;
}

function revealSegmentInList(no, block) {
  scrollSegmentListTo(no, block || "center");
  // Virtual rows can be replaced after the first paint; re-assert after the
  // window settles so a jump never leaves the selected row off-screen.
  for (const delay of [0, 90, 260]) {
    setTimeout(() => ensureSegmentVisible(no), delay);
  }
}

function ensureSegmentVisible(no) {
  const list = document.querySelector("#segList");
  if (!list || Number(segments[state.current] && segments[state.current].no) !== Number(no)) return;
  // Never fight an intentional wheel/scrollbar gesture after selecting a row.
  if (Date.now() - segListUserScrollAt < 500) return;
  const row = list.querySelector(`.seg[data-no="${no}"]`);
  if (!row) return;
  const box = list.getBoundingClientRect();
  const rect = row.getBoundingClientRect();
  if (rect.top < box.top + 4) list.scrollTop -= (box.top + 4 - rect.top);
  else if (rect.bottom > box.bottom - 4) list.scrollTop += (rect.bottom - box.bottom + 4);
}

function scrollSegmentListTo(no, block) {
  const listEl = document.querySelector("#segList");
  if (!listEl) return;
  const rows = visibleSegments();
  if (!(virtualRowsEnabled && rows.length > SEG_WINDOW_THRESHOLD)) {
    const row = listEl.querySelector(`.seg[data-no="${no}"]`);
    if (row) {
      segProgrammaticScrollUntil = Date.now() + 400;
      // Keep the scroll local to #segList. scrollIntoView can bubble to the
      // page/workspace and cause the visible shake when selecting a filtered
      // row near the viewport edge.
      const box = listEl.getBoundingClientRect();
      const rect = row.getBoundingClientRect();
      if (rect.top < box.top + 4) listEl.scrollTop -= (box.top + 4 - rect.top);
      else if (rect.bottom > box.bottom - 4) listEl.scrollTop += (rect.bottom - box.bottom + 4);
    }
    return;
  }
  const layout = segLayoutMetrics(rows);
  const index = rows.findIndex((row) => Number(row.no) === Number(no));
  if (index < 0) return;
  const viewport = Math.max(120, listEl.clientHeight || 600);
  const rowTop = layout.offsets[index];
  const rowBottom = rowTop + segRowHeight(no);
  const currentTop = listEl.scrollTop;
  const margin = 4;
  const mode = block || "nearest";
  let target = currentTop;
  if (mode === "center") {
    target = rowTop - Math.max(0, (viewport - segRowHeight(no)) / 2);
  } else if (mode === "start") {
    target = rowTop - margin;
  } else if (mode === "end") {
    target = rowBottom - viewport + margin;
  } else if (rowTop < currentTop + margin) {
    target = rowTop - margin;
  } else if (rowBottom > currentTop + viewport - margin) {
    target = rowBottom - viewport + margin;
  } else {
    // "nearest" must not move a row that is already fully visible. The old
    // virtual-list branch treated every non-center mode as "start", which is
    // why arrow/click selection snapped the new row to the top.
    return;
  }
  const nextTop = Math.max(0, Math.min(Math.max(0, layout.total - viewport), target));
  if (Math.abs(nextTop - currentTop) < 1) return;
  segProgrammaticScrollUntil = Date.now() + 400;
  segWindowState = null;
  listEl.scrollTop = nextTop;
  renderSegmentList();
}

function bindSegmentListDelegation() {
  if (segListDelegationBound) return;
  segListDelegationBound = true;
  $("#segList").addEventListener("click", (event) => {
    const row = event.target && event.target.closest ? event.target.closest(".seg") : null;
    if (row && row.dataset.no) selectSegment(Number(row.dataset.no));
  });
}

function renderSegmentList(options) {
  const __perfT0 = PERF_ON ? performance.now() : 0;
  const rows = visibleSegments();
  if (virtualRowsEnabled && rows.length > SEG_WINDOW_THRESHOLD) {
    renderSegmentWindow(rows, !!(options && options.followScroll));
    $("#segCount").textContent = filterIsActive
      ? `${rows.length} / ${Number(filterMeta && filterMeta.total) || Number(documentRowTotal) || rows.length}`
      : virtualTotal;
    if (PERF_ON) perfAdd("renderSegmentList", performance.now() - __perfT0,
      { rows: segWindowState ? segWindowState.end - segWindowState.start : 0 });
    bindSegmentListDelegation();
    updateSegReturn();
    return;
  }
  segWindowState = null;
  const listEl = document.querySelector("#segList");
  // Status refreshes and block loads re-render the whole list. Replacing
  // innerHTML resets scrollTop to 0, which made a jumped/selected deep row
  // appear to jump back to the first viewport. Preserve the top anchor across
  // re-renders; explicit select/jump code still scrolls to its target after.
  const previousTop = listEl ? listEl.scrollTop : 0;
  let anchorNo = 0;
  let anchorOffset = 0;
  if (listEl) {
    const boxTop = listEl.getBoundingClientRect().top;
    for (const node of listEl.querySelectorAll(".seg")) {
      const rect = node.getBoundingClientRect();
      if (rect.bottom > boxTop + 2) {
        anchorNo = Number(node.dataset.no) || 0;
        anchorOffset = rect.top - boxTop;
        break;
      }
    }
  }
  $("#segList").innerHTML = rows.map((s) =>
    segmentRowHtml(s, segments[state.current] && Number(segments[state.current].no) === Number(s.no))
  ).join("");
  if (!rows.length && filterIsActive && !filterBusy) {
    $("#segList").innerHTML = '<div class="seg-empty" role="status">没有符合条件的段</div>';
  }
  if (listEl) {
    if (anchorNo) {
      const anchor = listEl.querySelector(`.seg[data-no="${anchorNo}"]`);
      if (anchor) {
        const nextTop = anchor.getBoundingClientRect().top - listEl.getBoundingClientRect().top;
        listEl.scrollTop = Math.max(0, previousTop + nextTop - anchorOffset);
      } else {
        listEl.scrollTop = previousTop;
      }
    } else {
      listEl.scrollTop = previousTop;
    }
  }
  $("#segCount").textContent = filterIsActive
    ? `${rows.length} / ${Number(filterMeta && filterMeta.total) || Number(documentRowTotal) || rows.length}`
    : virtualRowsEnabled ? virtualTotal : rows.length;
  if (PERF_ON) perfAdd("renderSegmentList", performance.now() - __perfT0, { rows: rows.length });
  bindSegmentListDelegation();
  updateSegReturn();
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
  return String((seg && seg.speaker) || "").trim();
}

function speakerTranslations(seg) {
  const speaker = contextSpeaker(seg);
  if (!speaker) return [];
  const seen = new Set();
  const out = [];
  for (const item of segments) {
    if (Number(item.no) >= Number(seg.no)) continue;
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
  const enabled = uiConfig.show_context_card !== false;
  const currentIndex = segments.findIndex((item) => Number(item.no) === Number(seg.no));
  const previous = [];
  if (enabled && speaker) {
    for (let i = currentIndex - 1; i >= 0 && previous.length < 2; i -= 1) {
      const item = segments[i];
      if (!item || item._virtual) continue;
      if (contextSpeaker(item) === speaker) previous.push(item);
    }
  }
  const chip = $("#ctxSpeaker");
  if (chip) {
    chip.textContent = speaker || "—";
    chip.title = speaker ? "同角色前文" : "memoQ 没有返回该段角色";
    chip.classList.remove("inherited");
  }
  const track = $("#contextTrack");
  if (track) {
    track.innerHTML = previous.map((item, index) => {
      const label = index === 0 ? "上一句" : "上上句";
      const src = String(item.src || "").trim();
      const tgt = String(item.tgt || "").trim();
      return `<div data-no="${item.no}">
        <span>${label}</span>
        <b>${esc(src || "—")}${tgt ? `<small>${esc(tgt)}</small>` : ""}</b>
      </div>`;
    }).join("");
  }
  $("#contextPanel").hidden = !enabled || !speaker || previous.length === 0;
  renderSpeakerTranslations(seg);
}

function applyWorkspaceCardVisibility() {
  const dict = document.querySelector("#dictSection");
  if (dict) dict.hidden = !uiConfig.show_dict_card;
  const context = document.querySelector("#contextPanel");
  if (context && (!uiConfig.show_context_card || !segments.length)) context.hidden = true;
  if (uiConfig.show_context_card && segments.length) renderContext();
}

function tokensToRuns(tokens) {
  return window.SerapiRowCore.tokensToRuns(tokens, isNewlineTag);
}

function runsFor(seg, side) {
  const runs = side === "src" ? seg.srcRuns : seg.tgtRuns;
  const textLines = side === "src" ? (seg.srcLines || []) : (seg.tgtLines || []);
  let lines;
  if (Array.isArray(runs) && runs.length) {
    lines = window.SerapiRuns ? window.SerapiRuns.toLines(runs) : [runs];
  } else if (textLines.length) {
    lines = textLines.map((line) => (line ? [{ t: "text", v: String(line) }] : []));
  } else {
    lines = [[]];
  }
  // A real project newline can arrive as a tag whose display/name is `\n`.
  // Normalize it into the same line structure as mq:ch so the editor equals
  // the preview and no pill is rendered in the middle of a line.
  const out = [[]];
  for (let i = 0; i < lines.length; i += 1) {
    for (const run of lines[i] || []) {
      if (run && run.t === "tag"
          && tagRuleFor(run.token || { t: "tag", name: run.name, display: run.label }).kind === "newline") {
        out.push([]);
        continue;
      }
      out[out.length - 1].push(run);
    }
    if (i < lines.length - 1) out.push([]);
  }
  return out.length ? out : [[]];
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

function f3TagLabel(token) {
  const display = token && token.display;
  return String((display && display.text) || (typeof display === "string" ? display : "")
    || (token && token.label) || (token && token.name) || "tag");
}

function f3TagBase(label) {
  return String(label || "")
    .replace(/^[<{\[]\/?/, "")
    .replace(/[>}\]]$/, "")
    .replace(/^#\s*/, "")
    .trim()
    .split(/\s+/)[0]
    .replace(/=.*$/, "")
    .toLowerCase();
}

function f3TagClose(token) {
  const kind = String((token && (token.tagKind || token.kind))
    || (token && token.attrs && (token.attrs.tagKind || token.attrs.kind)) || "");
  if (/close|end/i.test(kind)) return true;
  if (/open|start/i.test(kind)) return false;
  return /^(<\/|\{\/|\[\/|\$\/)/.test(f3TagLabel(token));
}

function f3PairInfo(tokens, side) {
  const list = (tokens || []).filter((token) => token && token.t === "tag");
  const paired = new Set();
  const intervals = [];
  for (let i = 0; i < list.length; i += 1) {
    const closeToken = list[i];
    if (!f3TagClose(closeToken)) continue;
    const closeBase = f3TagBase(f3TagLabel(closeToken));
    if (!closeBase) continue;
    for (let j = i - 1; j >= 0; j -= 1) {
      if (paired.has(j) || f3TagClose(list[j])) continue;
      if (f3TagBase(f3TagLabel(list[j])) !== closeBase) continue;
      paired.add(j);
      paired.add(i);
      intervals.push({ open: j, close: i });
      break;
    }
  }
  let next = 0;
  const info = new Map();
  for (const span of intervals) {
    const id = `${side || "tag"}-${next += 1}`;
    // Depth is the number of intervals that fully contain this interval.
    const depth = intervals.filter((other) => other !== span
      && other.open < span.open && other.close > span.close).length;
    const openToken = list[span.open];
    const closeToken = list[span.close];
    info.set(openToken, { id, depth, close: false });
    info.set(closeToken, { id, depth, close: true });
  }
  for (let i = 0; i < list.length; i += 1) {
    if (paired.has(i)) continue;
    const token = list[i];
    info.set(token, {
      id: `${side || "tag"}-${next += 1}`,
      depth: 0,
      close: f3TagClose(token),
      standalone: true,
    });
  }
  return info;
}

function f3PairInfoFromRuns(lines, side) {
  const tokens = [];
  for (const line of lines || []) {
    for (const run of line || []) {
      if (run && run.t === "tag" && run.token) tokens.push(run.token);
    }
  }
  return f3PairInfo(tokens, side);
}

const domTagRegistry = new Map();
let domTagSeq = 0;

function registerDomTagToken(token) {
  const canonical = canonicalTagToken(token || { t: "tag", name: "", display: "" });
  const id = `tg-${++domTagSeq}`;
  domTagRegistry.set(id, canonical);
  // Keep hit-detail renders from growing the registry forever while leaving
  // plenty of headroom for the current editor/hit DOM.
  if (domTagRegistry.size > 20000) {
    const excess = domTagRegistry.size - 12000;
    let removed = 0;
    for (const key of domTagRegistry.keys()) {
      domTagRegistry.delete(key);
      if (++removed >= excess) break;
    }
  }
  return id;
}

function domTagToken(id) {
  return id ? domTagRegistry.get(String(id)) || null : null;
}

function renderTagPill(run, rule, pairInfo, focusable) {
  const r = rule || tagRuleFor(run.token || {});
  const token = registerDomTagToken(run.token || { t: "tag", name: run.name || "", display: { text: run.label || "" } });
  const style = r.kind === "color" && r.color ? ` style="--tag-accent:${esc(r.color)}"` : "";
  const icon = tagIconSrc(r);
  const info = pairInfo || {
    id: "",
    depth: 0,
    close: f3TagClose(run.token || {}),
    standalone: true,
  };
  // Closing tags must keep their full identity even when a style rule exists.
  const displayLabel = info.close && run.label
    ? String(run.label)
    : tagDisplayLabel(run, r);
  const label = esc(displayLabel);
  const content = icon
    ? `<img class="tag-icon" src="${esc(icon)}" alt="" draggable="false"><span>${label}</span>`
    : label;
  const depth = Math.max(0, Math.min(3, Number(info.depth) || 0));
  const depthHtml = depth
    ? `<span class="f3-depth" aria-hidden="true">${"<i></i>".repeat(depth)}</span>`
    : "";
  const classes = ["tag-pill", "f3-tag", tagPillClass(run, r)];
  if (info.close) classes.push("f3-close");
  if (["color", "bold", "italic", "underline"].includes(r.kind)) classes.push("f3-mapped");
  return `<span class="${classes.join(" ")}"${style} contenteditable="false"${focusable ? ' tabindex="0"' : ""} title="${esc(displayLabel)}" data-label="${esc(displayLabel)}" data-tag-id="${esc(token)}" data-pair-id="${esc(info.id || "")}" data-tag-depth="${depth}"><span class="f3-dot" aria-hidden="true"></span>${depthHtml}${content}</span>`;
}

let f3PairHoverBound = false;
let f3PinnedPair = "";

function f3ApplyActivePair(pairId, self) {
  document.querySelectorAll(".f3-tag").forEach((tag) => {
    const on = pairId
      ? tag.dataset.pairId === pairId
      : !!self && tag === self;
    tag.classList.toggle("is-pair-active", on);
  });
}

function bindF3PairHover() {
  if (f3PairHoverBound) return;
  f3PairHoverBound = true;
  const closestTag = (target) => target && target.closest ? target.closest(".f3-tag") : null;
  document.addEventListener("pointerover", (event) => {
    const tag = closestTag(event.target);
    if (!tag || f3PinnedPair) return;
    f3ApplyActivePair(tag.dataset.pairId || "", tag);
  });
  document.addEventListener("pointerout", (event) => {
    const tag = closestTag(event.target);
    if (!tag || f3PinnedPair) return;
    if (event.relatedTarget && tag.contains(event.relatedTarget)) return;
    f3ApplyActivePair("", null);
  });
  document.addEventListener("focusin", (event) => {
    const tag = closestTag(event.target);
    if (!tag || f3PinnedPair) return;
    f3ApplyActivePair(tag.dataset.pairId || "", tag);
  });
  document.addEventListener("focusout", (event) => {
    const tag = closestTag(event.target);
    if (!tag || f3PinnedPair) return;
    f3ApplyActivePair("", null);
  });
  document.addEventListener("click", (event) => {
    const tag = closestTag(event.target);
    if (!tag) {
      if (f3PinnedPair) {
        f3PinnedPair = "";
        f3ApplyActivePair("", null);
      }
      return;
    }
    const id = tag.dataset.pairId || "";
    if (!id) {
      f3PinnedPair = "";
      f3ApplyActivePair("", tag);
      return;
    }
    f3PinnedPair = f3PinnedPair === id ? "" : id;
    if (f3PinnedPair) f3ApplyActivePair(id, null);
    else f3ApplyActivePair("", null);
  });
}
bindF3PairHover();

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

function scriptAwareTextHtml(text, state, fallback) {
  return splitScriptRuns(text, fallback).map((run) => {
    const styled = textStyleSpan(esc(run.text), state);
    return run.script === "latin" ? `<span class="font-latin">${styled}</span>` : styled;
  }).join("");
}

function renderRuns(lineRuns, pairInfo, side) {
  if (!Array.isArray(lineRuns)) return "";
  let out = "";
  const state = { bold: false, italic: false, underline: false, color: null };
  const fallback = fontScriptFallback(side || "target");
  for (const run of lineRuns) {
    if (run.t === "text") { out += scriptAwareTextHtml(run.v || "", state, fallback); continue; }
    if (run.t !== "tag") continue;
    const rule = tagRuleFor(run.token || {});
    if (rule.kind === "newline") continue;
    const name = String(run.name || (run.token && run.token.name) || "");
    const info = pairInfo && run.token ? pairInfo.get(run.token) : null;
    const isClose = info ? info.close : (/^\$?\/|close/i.test(String((run.token && (run.token.tagKind || run.token.kind)) || "")) || tagCloseMatches(rule, run.token));
    if (rule.kind === "bold") state.bold = !isClose;
    else if (rule.kind === "italic") state.italic = !isClose;
    else if (rule.kind === "underline") state.underline = !isClose;
    else if (rule.kind === "color") state.color = isClose ? null : rule.color;
    out += renderTagPill(run, rule, info, side === "target");
  }
  return out;
}
function revealCodeRow(row) {
  const scroller = document.querySelector("#codePane");
  if (!row || !scroller) return;
  const rowRect = row.getBoundingClientRect();
  const boxRect = scroller.getBoundingClientRect();
  const margin = 8;
  const rowTop = rowRect.top - boxRect.top + scroller.scrollTop;
  const rowBottom = rowTop + rowRect.height;
  if (rowTop < scroller.scrollTop + margin) {
    scroller.scrollTop = Math.max(0, rowTop - margin);
  } else if (rowBottom > scroller.scrollTop + scroller.clientHeight - margin) {
    scroller.scrollTop = rowBottom - scroller.clientHeight + margin;
  }
}

function focusTargetLine(lineIndex, atStart = true) {
  const target = document.querySelector(`#codePane .b-target-line[data-line="${lineIndex}"]`);
  if (!target) return false;
  target.focus({ preventScroll: true });
  const range = document.createRange();
  // Put the range inside a real text node. A collapsed element-level range
  // (target, 0) can have a 0x0 caret rect in Chromium, which is what made the
  // caret look like it had disappeared after a segment switch.
  const nodes = caretTextNodes(target);
  if (atStart && nodes.length) {
    range.setStart(nodes[0], 0);
  } else if (!atStart && nodes.length) {
    const last = nodes[nodes.length - 1];
    range.setStart(last, last.nodeValue.length);
  } else {
    range.selectNodeContents(target);
    range.collapse(false);
  }
  range.collapse(true);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  const row = target.closest(".code-row");
  requestAnimationFrame(() => revealCodeRow(row));
  return true;
}

function insertTargetLineBreak(target) {
  if ((segments[state.current] || {}).locked) return false;
  if (!target) return;
  target.focus();
  const seg = segments[state.current];
  const row = target.closest("#codePane .code-row") || target.closest(".b-target-line");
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
  return window.SerapiEditorDom.lineTokens(lineEl, domTagToken);
}

function buildTargetTokensFromDom() {
  return window.SerapiEditorDom.buildTokens(domTagToken);
}

function sourceTokensFromRuns(seg) {
  const tokens = [];
  const lines = runsFor(seg, "src");
  lines.forEach((line, i) => {
    if (i) tokens.push({ t: "newline" });
    for (const run of line || []) {
      if (!run) continue;
      if (run.t === "text") tokens.push({ t: "text", v: String(run.v || "") });
      else if (run.t === "tag" && run.token) tokens.push(run.token);
    }
  });
  return tokens;
}

const TagCore = window.SerapiTagCore;
const {
  canonicalToken: canonicalTagToken,
  canonicalize: canonicalizeTagTokens,
  keys: canonicalTagKeys,
  symbolKeys: symbolTagKeys,
  signature: tagSignature,
  visualKey: tagVisualKey,
  displayValue: tagDisplayValue,
} = TagCore;

function insertNextTag() {
  const host = window.serapiHost;
  const seg = segments[state.current];
  if (!host || !seg) return;
  if (seg.locked) { toast("该段已被 memoQ 锁定，不能编辑"); return; }
  if (workspaceSource !== "engine-listRows") { toast("当前没有连接到 memoQ"); return; }
  normalizeTargetEditorDom();
  const sourceTags = [];
  for (const line of runsFor(seg, "src")) for (const run of line) if (run.t === "tag" && run.token) sourceTags.push(canonicalTagToken(run.token));
  const targetTags = canonicalizeTagTokens(buildTargetTokensFromDom()).filter((token) => token.t === "tag");
  const have = {};
  const haveVisual = {};
  for (const token of targetTags) {
    const sig = tagSignature(token);
    have[sig] = (have[sig] || 0) + 1;
    const visual = tagVisualKey(token);
    haveVisual[visual] = (haveVisual[visual] || 0) + 1;
  }
  let missing = null;
  let remaining = 0;
  for (const token of sourceTags) {
    const sig = tagSignature(token);
    const tokenName = String(token.name || (token.attrs && token.attrs.name) || "");
    const tokenDisplay = String(token.display && token.display.text || token.display
      || (token.attrs && token.attrs.displayText) || "");
    if (sig === "newline:mq:ch" || isNewlineTag(tokenName, tokenDisplay)) continue;
    const visual = tagVisualKey(token);
    if (have[sig] > 0) {
      have[sig] -= 1;
      if (haveVisual[visual] > 0) haveVisual[visual] -= 1;
      continue;
    }
    // A TM/old write can strip attrs while keeping the same visible Tag. Do not
    // insert a duplicate #1 just because its exact signature lost attributes;
    // F9 is visual/identity matching first, writeback hydration handles attrs.
    if (haveVisual[visual] > 0) { haveVisual[visual] -= 1; continue; }
    if (!missing) missing = token;
    remaining += 1;
  }
  if (!missing) { toast("没有缺少的 Tag"); return; }
  const rawDisplay = missing.display || (missing.attrs && missing.attrs.displayText) || missing.name || "tag";
  const display = String(typeof rawDisplay === "object" ? (rawDisplay.text || "") : rawDisplay);
  const run = { t: "tag", label: display, name: String(missing.name || ""), token: missing };
  const html = renderTagPill(run);
  const target = activeTargetText();
  if (!target) { toast("请先点进译文行"); return; }
  target.focus();
  const marker = `f9-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const wrapped = typeof html === "string"
    ? `<span data-f9-insert="${marker}">${html}</span>` : html;
  const sel = window.getSelection();
  const wrapper = document.createElement("span");
  wrapper.setAttribute("data-f9-insert", marker);
  wrapper.innerHTML = wrapped;
  let range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
  // At a line boundary the browser selection can point at the line element
  // itself. Insert into the line's DOM instead of letting execCommand put the
  // tag beside the line block (which then caused a second fallback insert).
  if (!range || !target.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(false);
  }
  try {
    if (!range.collapsed) range.deleteContents();
    range.insertNode(wrapper);
  } catch (_) {
    target.appendChild(wrapper);
  }
  let inserted = wrapper;
  wrapper.removeAttribute("data-f9-insert");
  const pill = wrapper.querySelector ? wrapper.querySelector(".tag-pill") : null;
  if (pill && pill !== wrapper && wrapper.parentNode) {
    wrapper.parentNode.replaceChild(pill, wrapper);
    inserted = pill;
  }
  if (inserted) {
    const caret = document.createRange();
    caret.setStartAfter(inserted);
    caret.collapse(true);
    sel.removeAllRanges();
    sel.addRange(caret);
    savedTargetRange = caret.cloneRange();
    markTargetLine(target.closest(".b-target-line") || target);
    requestAnimationFrame(() => revealCodeRow(target.closest(".code-row")));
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
  const srcLineRuns = runsFor(seg, "src");
  const tgtLineRuns = runsFor(seg, "tgt");
  const srcPairInfo = f3PairInfoFromRuns(srcLineRuns, `src-${seg.key || seg.no}`);
  const tgtPairInfo = f3PairInfoFromRuns(tgtLineRuns, `tgt-${seg.key || seg.no}`);
  // Render rows from the normalized run projection. `srcLines`/`tgtLines` can
  // still contain a stale extra line after token/newline normalization; using
  // their raw max created phantom rows that ArrowUp/Down could enter.
  const srcLineCount = Math.max(1, srcLineRuns.length);
  const tgtLineCount = Math.max(1, tgtLineRuns.length);
  const rows = [];
  const targets = [];
  const targetNumbers = [];
  // Source rows are owned only by the source. Target newline tags may create
  // more target rows, but they must not manufacture blank source rows.
  for (let i = 0; i < srcLineCount; i++) {
    const classes = ["code-row"];
    if (i === state.currentLine) classes.push("current");
    if (i === qaLine) classes.push("qa-row");
    const srcRuns = srcLineRuns[i] || [];
    rows.push(`<div class="${classes.join(" ")}" data-line="${i}">
      <div class="line-no">${String(i + 1).padStart(2, "0")}</div>
      <div class="line-text source-text">${renderRuns(srcRuns, srcPairInfo, "source")}</div>
      <div class="row-divider"></div>
      <div class="line-no target-line-no">${String(i + 1).padStart(2, "0")}</div>
      <div class="line-text target-gap" data-target-gap aria-hidden="true"></div>
      <span class="line-limit" data-line="${i}" aria-hidden="true"></span>
    </div>`);
  }
  for (let i = 0; i < tgtLineCount; i++) {
    const tgtRuns = tgtLineRuns[i] || [];
    targets.push(`<div class="line-text target-text target-line b-target-line${i === state.currentLine ? " current" : ""}${i === qaLine ? " qa-row" : ""}" data-line="${i}" spellcheck="false">${renderRuns(tgtRuns, tgtPairInfo, "target")}</div>`);
    targetNumbers.push(`<div class="b-target-line-number" data-line="${i}">${String(i + 1).padStart(2, "0")}</div>`);
  }
  // Route B: one target contenteditable for the whole segment. Source rows and
  // target line numbers stay in the read-only grid; the editor overlay supplies
  // the target text column and lets a native selection cross line blocks.
  const locked = !!seg.locked;
  const targetEditor = `<div class="target-editor b-target-editor${locked ? " locked" : ""}" id="targetEditor" contenteditable="${locked ? "false" : "true"}" spellcheck="false" aria-label="译文编辑区"${locked ? ' aria-readonly="true" data-locked="1"' : ""}>${targets.join("")}</div>`;
  const targetNumberStack = `<div class="b-target-line-numbers" aria-hidden="true">${targetNumbers.join("")}</div>`;
  return `<div class="b-source-stack">${rows.join("")}</div>${targetNumberStack}${targetEditor}`;
}

function targetEditorLines() {
  return window.SerapiEditorDom.lines();
}

function normalizeTargetEditorLines() {
  window.SerapiEditorDom.normalizeLines();
}

function normalizeTargetEditorDom() {
  window.SerapiEditorDom.normalize();
}

function normalizeTargetEditorRoot() {
  window.SerapiEditorDom.normalizeRoot();
}

function syncTargetEditorGeometry() {
  const pane = document.querySelector("#codePane");
  const editor = document.querySelector("#codePane .b-target-editor");
  if (!pane || !editor) return null;
  normalizeTargetEditorRoot();
  const gaps = Array.from(pane.querySelectorAll(".target-gap[data-target-gap]"));
  const rows = Array.from(pane.querySelectorAll(".code-row"));
  const lines = targetEditorLines();
  if (!gaps.length || !lines.length) {
    const numberStack = pane.querySelector(".b-target-line-numbers");
    if (numberStack) numberStack.replaceChildren();
    return null;
  }
  const paneRect = pane.getBoundingClientRect();
  const first = gaps[0].getBoundingClientRect();
  const numberCol = pane.querySelector(".target-line-no");
  const numberStack = pane.querySelector(".b-target-line-numbers");
  editor.style.left = `${Math.round(first.left - paneRect.left + pane.scrollLeft)}px`;
  editor.style.top = `${Math.round(first.top - paneRect.top + pane.scrollTop)}px`;
  editor.style.width = `${Math.round(first.width)}px`;
  if (numberCol && numberStack) {
    const numberRect = numberCol.getBoundingClientRect();
    numberStack.style.left = `${Math.round(numberRect.left - paneRect.left + pane.scrollLeft)}px`;
    numberStack.style.top = `${Math.round(first.top - paneRect.top + pane.scrollTop)}px`;
    numberStack.style.width = `${Math.round(numberRect.width)}px`;
  }
  return { pane, editor, gaps, rows, lines, numberStack, first };
}

function syncTargetEditorLayout() {
  const layout = syncTargetEditorGeometry();
  if (!layout) return;
  const { pane, editor, lines, rows, numberStack, first } = layout;
  if (numberStack) {
    // Rebuild from the live line blocks. Native edits can add/remove target
    // rows without a full renderEditor, and stale numbers are worse than none.
    numberStack.innerHTML = lines.map((line, index) => (
      `<div class="b-target-line-number" data-line="${line.dataset.line ?? index}">${String(index + 1).padStart(2, "0")}</div>`
    )).join("");
  }
  // Measure natural heights before assigning shared heights; otherwise a
  // previously forced height feeds back into the next measurement.
  rows.forEach((row) => { row.style.height = "auto"; });
  lines.forEach((line) => { line.style.height = "auto"; });
  rows.forEach((row, index) => {
    const line = lines[index];
    if (!line) return;
    const h = Math.max(36, Math.round(Math.max(row.getBoundingClientRect().height,
      line.getBoundingClientRect().height)));
    row.style.height = h + "px";
    line.style.height = h + "px";
  });
  const editorHeight = lines.reduce((sum, line) => sum + line.getBoundingClientRect().height, 0);
  editor.style.height = `${editorHeight}px`;
  if (numberStack) {
    const numbers = Array.from(numberStack.children);
    numbers.forEach((number, index) => {
      const line = lines[index];
      if (line) number.style.height = `${Math.round(line.getBoundingClientRect().height)}px`;
    });
  }
  // Absolute target rows do not contribute scroll height; the source stack must
  // reserve the taller of source/target so added newline-tag rows stay visible.
  const stack = pane.querySelector(".b-source-stack");
  if (stack) stack.style.minHeight = `${editorHeight}px`;
}

document.addEventListener("click", (event) => {
  const chip = event.target && event.target.closest ? event.target.closest("#ctxTmList .ctx-tm") : null;
  if (!chip) return;
  selectSegment(Number(chip.dataset.no));
});

function openTagProfileFromPill(pill) {
  if (!pill || !window.SerapiTagProfile) return;
  const token = domTagToken(pill.dataset.tagId);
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
  const showAllCounts = (uiConfig.line_count_mode || "all") !== "over";
  rows.forEach((row, i) => {
    const len = snapshot.lengths[i];
    const over = snapshot.overLines.has(i);
    const sourceOnly = row.classList.contains("source-only");
    const rowOver = snapshot.rowOver && i === rows.length - 1 && !over;
    row.classList.toggle("over-limit", !sourceOnly && (over || rowOver));
    const badge = row.querySelector(".line-limit");
    if (!badge) return;
    if (sourceOnly) {
      badge.textContent = "";
      badge.classList.remove("over", "row-over");
      badge.removeAttribute("title");
      return;
    }
    // 全部行是默认；简化模式只保留真正超限/整段超限的行。普通行只显示
    // 本行字数，超限行才带 /上限 与 +超出量，避免每行都像警告。
    if (!showAllCounts && !over && !rowOver) {
      badge.textContent = "";
      badge.classList.remove("over", "row-over");
      badge.removeAttribute("title");
      return;
    }
    const extra = snapshot.lineLimit && len > snapshot.lineLimit
      ? ` +${formatLimit(len - snapshot.lineLimit)}` : "";
    badge.textContent = over && snapshot.lineLimit
      ? `${formatLimit(len)}/${snapshot.lineLimit}${extra}` : formatLimit(len);
    badge.classList.toggle("over", !!over);
    badge.classList.toggle("row-over", !!rowOver && !over);
    badge.title = [
      `本行 ${formatLimit(len)} 字`,
      snapshot.lineLimit ? `每行上限 ${formatLimit(snapshot.lineLimit)}` : "",
      over ? "已超限" : (rowOver ? "整段超限" : ""),
      "全角1/半角0.5，Tag不计",
    ].filter(Boolean).join("；");
  });
  const overCount = snapshot.overLines.size + (snapshot.rowOver ? 1 : 0);
  const stat = document.querySelector("#editorStat");
  if (stat) {
    const srcTotal = snapshot.sourceLengths.reduce((sum, n) => sum + n, 0);
    stat.textContent = `${snapshot.lineCount} 行 · ${formatLimit(srcTotal)} / ${formatLimit(snapshot.rowLength)} 字`
      + (overCount ? ` · ${overCount} 行超限` : "");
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
const PUNCT_FULL = new Set("、。，．！？：；（）［］｛｝〜～…—・〈〉《》【】〔〕〖〗〘〙〚〛‥");
const PUNCT_HALF = new Set(", .!?:;()[]{}~/\\|<>");
const QUOTE_PUNCT = new Set("“”‘’「」『』\"'＂＇");
const PUNCT_PAIR_FULL_TO_HALF = {
  "、": ",", "。": ".", "，": ",", "．": ".", "！": "!", "？": "?", "：": ":",
  "；": ";", "（": "(", "）": ")", "［": "[", "］": "]", "｛": "{", "｝": "}",
  "〜": "~", "～": "~", "・": "·", "…": "...", "‥": "..", "—": "-",
  "〈": "<", "〉": ">", "《": "<", "》": ">", "【": "[", "】": "]",
  "〔": "(", "〕": ")", "〖": "[", "〗": "]", "〘": "[", "〙": "]",
  "〚": "[", "〛": "]", "／": "/", "＼": "\\", "｜": "|", "＜": "<", "＞": ">",
  "＃": "#", "＆": "&", "＊": "*", "＋": "+", "－": "-", "＝": "=", "＠": "@",
  "＿": "_", "｀": "`", "＄": "$", "％": "%", "＾": "^",
};
const PUNCT_PAIR_HALF_TO_FULL = {
  ",": "，", ".": "。", "!": "！", "?": "？", ":": "：", ";": "；",
  "(": "（", ")": "）", "[": "［", "]": "］", "{": "｛", "}": "｝",
  "~": "～", "-": "—", "·": "・", "/": "／", "\\": "＼", "|": "｜",
  "<": "＜", ">": "＞", "#": "＃", "&": "＆", "*": "＊", "+": "＋",
  "=": "＝", "@": "＠", "_": "＿", "`": "｀", "$": "＄", "%": "％", "^": "＾",
};
const PUNCT_NAMES = {
  "～": "全角波浪号", "~": "半角波浪号", "〜": "波型 dash", "・": "全角中点",
  "·": "半角中点", "　": "全角空格", " ": "半角空格", "！": "全角感叹号",
  "!": "半角感叹号", "？": "全角问号", "?": "半角问号", "：": "全角冒号",
  ":": "半角冒号", "，": "全角逗号", ",": "半角逗号", "。": "句号",
  ".": "半角句点", "、": "顿号", "「": "左引号", "」": "右引号",
  "/": "半角斜杠", "／": "全角斜杠", "\\": "半角反斜杠", "＼": "全角反斜杠",
  "|": "半角竖线", "｜": "全角竖线", "<": "半角小于号", ">": "半角大于号",
  "＜": "全角小于号", "＞": "全角大于号", "《": "书名号", "》": "书名号",
  "【": "方头括号", "】": "方头括号", "〔": "龟甲括号", "〕": "龟甲括号",
};
function isSpaceChar(ch) {
  return ch === " " || ch === "　" || ch === "\u00a0";
}

const QUOTE_OPEN_TO_CLOSE = { "“": "”", "‘": "’", "「": "」", "『": "』" };
const QUOTE_CLOSE_TO_OPEN = { "”": "“", "’": "‘", "」": "「", "』": "『" };
const QUOTE_WORD_CHAR = /[A-Za-z0-9\u00c0-\u024f]/;

function quoteInfo(ch) {
  if (QUOTE_OPEN_TO_CLOSE[ch]) return { open: true, family: ch, close: QUOTE_OPEN_TO_CLOSE[ch] };
  if (QUOTE_CLOSE_TO_OPEN[ch]) return { open: false, family: QUOTE_CLOSE_TO_OPEN[ch], close: ch };
  if (ch === '"') return { open: null, family: "ascii-double", close: '"' };
  if (ch === "'") return { open: null, family: "ascii-single", close: "'" };
  return null;
}

function isApostropheAt(text, index) {
  if (text[index] !== "'") return false;
  const before = text[index - 1] || "";
  const after = text[index + 1] || "";
  // don't / it's 的撇号不是引号；句首/句尾的单引号仍可参与配对。
  return QUOTE_WORD_CHAR.test(before) && QUOTE_WORD_CHAR.test(after);
}

function pairQuoteEvents(events) {
  const stacks = new Map();
  const anyOpen = () => Array.from(stacks.values()).some((stack) => stack.length);
  for (const event of events) {
    const info = quoteInfo(event.ch);
    if (!info) continue;
    event.quoteInfo = info;
    const key = info.family;
    if (!stacks.has(key)) stacks.set(key, []);
    const stack = stacks.get(key);
    if (info.open === true) {
      stack.push(event);
      event.role = "open";
    } else if (info.open === false) {
      if (stack.length) {
        const open = stack.pop();
        open.status = "pair";
        open.role = "open";
        event.status = "pair";
        event.role = "close";
        event.partner = open;
        open.partner = event;
      } else {
        event.role = "close";
        event.status = anyOpen() ? "error" : "boundary";
        event.direction = "backward";
      }
    } else if (stack.length) {
      const open = stack.pop();
      open.status = "pair";
      open.role = "open";
      event.status = "pair";
      event.role = "close";
      event.partner = open;
      open.partner = event;
    } else {
      stack.push(event);
      event.role = "open";
    }
  }
  for (const stack of stacks.values()) {
    for (const event of stack) {
      event.status = "boundary";
      event.role = "open";
      event.direction = "forward";
    }
  }
  return events;
}

function quoteTextEvents(side) {
  const selector = side === "source" ? "#codePane .source-text" : "#codePane .target-text";
  const cells = Array.from(document.querySelectorAll(selector));
  const events = [];
  for (const cell of cells) {
    const row = cell.closest(".code-row");
    const line = row ? Number(row.dataset.line) || 0 : 0;
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || parent.closest(".tag-pill, .punct-overlay")) return NodeFilter.FILTER_REJECT;
        return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    let node = walker.nextNode();
    while (node) {
      const text = node.nodeValue || "";
      for (let i = 0; i < text.length; i += 1) {
        if (!quoteInfo(text[i])) continue;
        if (isApostropheAt(text, i)) continue;
        events.push({ node, offset: i, ch: text[i], line, side, text });
      }
      node = walker.nextNode();
    }
  }
  return pairQuoteEvents(events);
}

function quoteIssuesFromLines(lines, fallback) {
  const events = [];
  (Array.isArray(lines) ? lines : []).forEach((line, lineIndex) => {
    const text = String(line || "");
    for (let i = 0; i < text.length; i += 1) {
      if (!quoteInfo(text[i])) continue;
      if (isApostropheAt(text, i)) continue;
      events.push({ ch: text[i], line: lineIndex, offset: i, text, side: "target" });
    }
  });
  return pairQuoteEvents(events).filter((event) => event.status !== "pair").map((event) => {
    const open = event.role === "open";
    const quoteName = event.ch === "「" || event.ch === "」" ? "日文引号"
      : event.ch === "『" || event.ch === "』" ? "日文双引号"
        : "引号";
    const expected = open ? event.quoteInfo.close : QUOTE_CLOSE_TO_OPEN[event.ch] || event.ch;
    return {
      severity: event.status === "error" ? "error" : "warn",
      rule: "引号",
      line: event.line,
      msg: open
        ? `段末有开${quoteName} ${event.ch}，可能跨段；找另一头核对`
        : `段首有闭${quoteName} ${event.ch}，可能跨段；找另一头核对`,
      quote: event.ch,
      expected,
      direction: open ? "forward" : "backward",
      quoteFind: event.status === "boundary",
      quoteStatus: event.status,
    };
  });
}
let punctMode = "weak";
let showSpaces = true;
let punctTipEnabled = true;
let perfLite = false;
let punctRaf = 0;
let punctComposing = false;
let punctTipTarget = null;
let punctTipTimer = 0;
let quoteHighlightLine = -1;

function loadPunctuationPrefs() {
  try {
    const mode = localStorage.getItem("serapi:punctMode");
    if (["weak", "strong", "off"].includes(mode)) punctMode = mode;
    const spaces = localStorage.getItem("serapi:showSpaces");
    if (spaces === "0" || spaces === "false") showSpaces = false;
    punctTipEnabled = localStorage.getItem("serapi:punctTip") !== "0";
  } catch (_) {}
}

function savePunctuationPrefs() {
  try {
    localStorage.setItem("serapi:punctMode", punctMode);
    localStorage.setItem("serapi:showSpaces", showSpaces ? "1" : "0");
    localStorage.setItem("serapi:punctTip", punctTipEnabled ? "1" : "0");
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
  const tipCheck = document.querySelector("#punctTipToggle");
  if (tipCheck) tipCheck.checked = punctTipEnabled;
}

function punctKind(ch) {
  if (!ch) return "";
  if (isSpaceChar(ch)) return "space";
  if (QUOTE_PUNCT.has(ch)) return "";
  if (PUNCT_FULL.has(ch)) return "full";
  if (PUNCT_HALF.has(ch)) return "half";
  const cp = ch.codePointAt(0);
  // CJK punctuation / fullwidth forms. The explicit sets above are still
  // needed for conversion names, but this catches the long tail automatically.
  if ((cp >= 0xff01 && cp <= 0xff5e)
      || (cp >= 0x3000 && cp <= 0x303f)
      || (cp >= 0xfe10 && cp <= 0xfe19)
      || (cp >= 0xfe30 && cp <= 0xfe4f)
      || (cp >= 0xfe50 && cp <= 0xfe6b)) return "full";
  if (ch === "·") return "half";
  if (/\p{P}/u.test(ch) || /[|<>$+^=]/.test(ch)) return cp < 0x80 ? "half" : "full";
  return "";
}

function punctReplacement(ch, kind) {
  if (kind === "space") return isSpaceChar(ch) && ch !== " " ? " " : "　";
  const table = kind === "full" ? PUNCT_PAIR_FULL_TO_HALF : PUNCT_PAIR_HALF_TO_FULL;
  if (table[ch]) return table[ch];
  const cp = ch.codePointAt(0);
  if (kind === "full" && cp >= 0xff01 && cp <= 0xff5e) {
    return String.fromCodePoint(cp - 0xfee0);
  }
  if (kind === "half" && cp >= 0x21 && cp <= 0x7e) {
    return String.fromCodePoint(cp + 0xfee0);
  }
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

const highlightRangeCache = new Map();

function sameHighlightRanges(left, right) {
  if (left === right) return true;
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    const a = left[i];
    const b = right[i];
    if (!a || !b) return false;
    if (a.startContainer !== b.startContainer || a.startOffset !== b.startOffset
        || a.endContainer !== b.endContainer || a.endOffset !== b.endOffset) return false;
  }
  return true;
}

function updateCssHighlight(name, ranges) {
  if (typeof CSS === "undefined" || !CSS.highlights || typeof Highlight === "undefined") return;
  const cached = highlightRangeCache.get(name);
  if (!ranges.length) {
    if (CSS.highlights.get(name)) CSS.highlights.delete(name);
    highlightRangeCache.delete(name);
    return;
  }
  if (cached && sameHighlightRanges(cached, ranges) && CSS.highlights.get(name)) return;
  const highlight = new Highlight();
  for (const range of ranges) highlight.add(range);
  CSS.highlights.set(name, highlight);
  highlightRangeCache.set(name, ranges.slice());
}

function reconcilePunctuationOverlay(overlay, items) {
  const existing = Array.from(overlay.querySelectorAll(".space-dot, .quote-dot"));
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    let node = existing[i];
    if (!node) {
      node = document.createElement("span");
      overlay.appendChild(node);
    }
    if (node.className !== item.className) node.className = item.className;
    const left = `${item.left}px`;
    const top = `${item.top}px`;
    if (node.style.left !== left) node.style.left = left;
    if (node.style.top !== top) node.style.top = top;
  }
  for (let i = items.length; i < existing.length; i += 1) existing[i].remove();
}

function renderPunctuationView() {
  const pane = document.querySelector("#codePane");
  if (!pane) return;
  // A segment switch paints a provisional editor before readSegment returns,
  // then replaces the DOM with the authoritative detail. Painting highlights
  // on the provisional nodes and again on the replacement looks like a flash;
  // wait for the detail render, which schedules the single real pass.
  const activeSeg = segments[state.current];
  if (activeSeg && activeSeg._detailLoading) return;
  const canHighlight = typeof CSS !== "undefined" && CSS.highlights && typeof Highlight !== "undefined";
  const nodes = punctNodes();
  const fullRanges = [];
  const halfRanges = [];
  let count = 0;
  if (canHighlight && punctMode !== "off") {
    for (const node of nodes) {
      const text = node.nodeValue || "";
      for (let i = 0; i < text.length && count < 4000; i++) {
        const ch = text[i];
        const kind = punctKind(ch);
        if (!kind || kind === "space") continue;
        const range = document.createRange();
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        // A term that contains punctuation keeps the term's dotted underline;
        // never stack a second punctuation style on the same glyph.
        if (rangeOverlapsTerm(range)) continue;
        if (kind === "full") fullRanges.push(range);
        else halfRanges.push(range);
        count += 1;
      }
    }
  }
  updateCssHighlight("punct-full", fullRanges);
  updateCssHighlight("punct-half", halfRanges);

  const quoteEvents = punctMode === "off"
    ? []
    : [...quoteTextEvents("source"), ...quoteTextEvents("target")];
  const quoteBoundaryRanges = [];
  const quoteErrorRanges = [];
  for (const event of quoteEvents) {
    if (event.status !== "boundary" && event.status !== "error") continue;
    const range = document.createRange();
    range.setStart(event.node, event.offset);
    range.setEnd(event.node, event.offset + 1);
    if (event.status === "error") quoteErrorRanges.push(range);
    else quoteBoundaryRanges.push(range);
  }
  // Paired quotes stay unstyled by default; only a pairing problem gets a
  // visible warning. Keep the registry cleared so old paint cannot survive.
  updateCssHighlight("quote-pair", []);
  updateCssHighlight("quote-boundary", quoteBoundaryRanges);
  updateCssHighlight("quote-error", quoteErrorRanges);

  let overlay = pane.querySelector(".punct-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.className = "punct-overlay";
    overlay.setAttribute("aria-hidden", "true");
    pane.appendChild(overlay);
  }
  const paneRect = pane.getBoundingClientRect();
  const overlayWidth = `${Math.max(pane.scrollWidth, pane.clientWidth)}px`;
  const overlayHeight = `${Math.max(pane.scrollHeight, pane.clientHeight)}px`;
  if (overlay.style.width !== overlayWidth) overlay.style.width = overlayWidth;
  if (overlay.style.height !== overlayHeight) overlay.style.height = overlayHeight;
  const items = [];
  let dots = 0;
  if (showSpaces) {
    for (const node of nodes) {
      const text = node.nodeValue || "";
      for (let i = 0; i < text.length && dots < 800; i++) {
        const ch = text[i];
        if (!isSpaceChar(ch)) continue;
        const range = document.createRange();
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const rect = range.getBoundingClientRect();
        if (!rect || rect.width <= 0 || rect.height <= 0) continue;
        items.push({
          className: "space-dot " + (ch === "　" ? "full" : "half"),
          left: Math.round(rect.left - paneRect.left + pane.scrollLeft + rect.width / 2),
          top: Math.round(rect.top - paneRect.top + pane.scrollTop + rect.height * 0.52),
        });
        dots += 1;
      }
    }
  }
  if (punctMode !== "off") {
    for (const event of quoteEvents) {
      if (event.status !== "boundary" && event.status !== "error") continue;
      const range = document.createRange();
      range.setStart(event.node, event.offset);
      range.setEnd(event.node, event.offset + 1);
      const rect = range.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) continue;
      items.push({
        className: "quote-dot " + event.status,
        left: Math.round(rect.left - paneRect.left + pane.scrollLeft + rect.width - 1),
        top: Math.round(rect.top - paneRect.top + pane.scrollTop - 1),
      });
    }
  }
  reconcilePunctuationOverlay(overlay, items);
}

// One coalesced entry point for punctuation, quote, and term-adjacent repaint.
// Term highlighting still has its own debounce, but it must not start a second
// independent paint pass.
function scheduleHighlightView() {
  if (punctComposing) return;
  if (punctRaf) return;
  punctRaf = requestAnimationFrame(() => {
    punctRaf = 0;
    try { renderPunctuationView(); } catch (_) {}
  });
}

function schedulePunctuationView() {
  scheduleHighlightView();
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
  if (!tip || !punctTipEnabled) return;
  const sameTarget = punctTipTarget && punctTipTarget.node === node
    && punctTipTarget.offset === offset && punctTipTarget.ch === ch;
  const kind = punctKind(ch);
  const code = "U+" + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
  const name = (PUNCT_NAMES[ch] || (kind === "space" ? "空白字符" : "标点"))
    + (kind === "space" ? (ch === "　" ? "（全角）" : ch === "\u00a0" ? "（不换行空格）" : "（半角）") : "");
  const target = node.parentElement && node.parentElement.closest('[contenteditable="true"]');
  const replacement = punctReplacement(ch, kind);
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
  document.addEventListener("selectionchange", () => {
    if (punctMode === "off") return;
    const line = Number(state.currentLine) || 0;
    if (line === quoteHighlightLine) return;
    quoteHighlightLine = line;
    schedulePunctuationView();
  });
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
  const tipToggle = document.querySelector("#punctTipToggle");
  if (tipToggle) {
    tipToggle.addEventListener("click", (event) => event.stopPropagation());
    tipToggle.addEventListener("change", () => {
      punctTipEnabled = !!tipToggle.checked;
      savePunctuationPrefs();
      if (!punctTipEnabled) hidePunctTip();
    });
  }
  const pane = document.querySelector("#codePane");
  if (pane) {
    pane.addEventListener("mousemove", (event) => {
      if (punctComposing || !punctTipEnabled) return;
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
  document.addEventListener("compositionend", () => { punctComposing = false; schedulePunctuationView(); scheduleTermHighlights({ targetOnly: true }); });
  window.addEventListener("resize", () => {
    schedulePunctuationView();
    // Fullscreen/maximize changes the source/target column widths. The target
    // editor is an absolutely positioned overlay, so it must be re-measured.
    requestAnimationFrame(syncTargetEditorLayout);
  });
  if (window.ResizeObserver) {
    const layoutObserver = new ResizeObserver(() => requestAnimationFrame(syncTargetEditorLayout));
    layoutObserver.observe(document.body);
    const pane = document.querySelector("#codePane");
    if (pane) layoutObserver.observe(pane);
  }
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
  const extras = document.querySelector("#infoExtras");
  if (extras) extras.innerHTML = '<div class="info-loading">段信息加载中…</div>';
  const preview = document.querySelector("#infoPreviewLines");
  if (preview) { preview.hidden = true; preview.innerHTML = ""; }
}

function repairTargetTagIdentities(seg) {
  if (!seg || !Array.isArray(seg.tgtRuns)) return;
  const toLines = (runs) => {
    if (window.SerapiRuns && typeof window.SerapiRuns.toLines === "function") {
      try { return window.SerapiRuns.toLines(runs || []); } catch (_) {}
    }
    return Array.isArray(runs) && Array.isArray(runs[0]) ? runs : [runs || []];
  };
  const srcTags = [];
  for (const line of toLines(seg.srcRuns)) {
    for (const run of (Array.isArray(line) ? line : [])) {
      if (run && run.t === "tag" && run.token) srcTags.push(canonicalTagToken(run.token));
    }
  }
  if (!srcTags.length) return;
  const displayOf = (token) => tagDisplayValue(token) || tagValueOf(token);
  const used = new Set();
  for (const line of toLines(seg.tgtRuns)) {
    for (const run of (Array.isArray(line) ? line : [])) {
      if (!run || run.t !== "tag" || !run.token) continue;
      const token = run.token;
      const attrs = token.attrs && typeof token.attrs === "object" ? token.attrs : {};
      const name = String(token.name || attrs.name || "");
      const display = displayOf(token);
      const hasAttrs = Array.isArray(attrs.attributes) && attrs.attributes.length > 0;
      if (hasAttrs && display && display !== name) continue;
      const genericDisplay = !display || display === name || display === "rxt";
      let match = -1;
      for (let i = 0; i < srcTags.length; i += 1) {
        if (used.has(i)) continue;
        const candidate = srcTags[i];
        if (String(candidate.name || (candidate.attrs && candidate.attrs.name) || "") !== name) continue;
        const candidateDisplay = displayOf(candidate);
        if (!genericDisplay && candidateDisplay && candidateDisplay !== display) continue;
        match = i;
        break;
      }
      if (match < 0) continue;
      const source = srcTags[match];
      used.add(match);
      const sourceDisplay = displayOf(source) || display || name;
      const canonical = canonicalTagToken({
        t: "tag",
        name: String(source.name || (source.attrs && source.attrs.name) || name),
        display: sourceDisplay,
        tagType: source.tagType,
        attrs: source.attrs,
        raw: source.raw || source,
      });
      Object.assign(token, canonical);
      run.token = token;
      run.label = canonical.display;
      run.name = canonical.name;
    }
  }
}

function renderEditor(seg) {
  if (!seg) return;
  if (seg._virtual || seg._loading) { renderVirtualEditor(seg); return; }
  repairTargetTagIdentities(seg);
  const __perfT0 = PERF_ON ? performance.now() : 0;
  // Status/detail refreshes can re-render the same editable row while the
  // translator is arrowing through it. Capture a collapsed caret and restore
  // it after the DOM replacement, otherwise the next ArrowDown has no target.
  const activeBefore = targetElementOf(document.activeElement);
  const selectionBefore = window.getSelection && window.getSelection();
  const previousEditorKey = document.querySelector("#editorKey")?.textContent || "";
  const preserveCaret = !!(activeBefore && activeBefore.closest("#codePane")
    && segments[state.current] === seg && previousEditorKey === String(seg.key)
    && selectionBefore && selectionBefore.isCollapsed);
  const preserveLine = preserveCaret
    ? Math.max(0, Number(activeBefore.dataset.line) || 0) : 0;
  const preserveOffset = preserveCaret ? caretTextOffset(activeBefore) : 0;
  $("#editorRow").textContent = "第 " + seg.no + " 段";
  $("#editorKey").textContent = seg.key;
  const limitSnapshot = computeLimitSnapshot(seg);
  const qaLine = qaFocus && Number(qaFocus.no) === Number(seg.no) ? Number(qaFocus.line) : -1;
  $("#codePane").innerHTML = codeRows(seg, qaLine);
  syncTargetEditorLayout();
  requestAnimationFrame(syncTargetEditorLayout);
  applyLimitSnapshot(seg, limitSnapshot);
  applyQaFocus();
  const onTargetInput = (event, fallbackLine) => {
    if (seg.locked) return;
    // Never move/normalize the editable DOM while an IME composition is open.
    // Chrome keeps composing against the same text node; normalizing it here
    // can commit the same punctuation twice.
    if (event && event.isComposing) return;
    const el = targetElementOf(event.target) || fallbackLine || targetEditorLines()[state.currentLine];
    if (!el) return;
    const __perfT0 = PERF_ON ? performance.now() : 0;
    document.body.classList.remove("target-select-all");
    qaFocus = null;
    clearQaFocusHighlight();
    $("#statusNote").textContent = "草稿 · 有未保存修改";
    $("#targetState").textContent = "草稿";
    // One structural boundary for every browser input: fold root/block debris
    // before reading the model, then store one flat canonical token stream
    // (runsFor/toLines still accepts both shapes during migration).
    normalizeTargetEditorDom();
    pendingRowStatus.delete(String(seg.key));
    seg._dirty = true;
    seg._userEdited = true;
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    const targetRows = targetEditorLines();
    seg.tgtRuns = canonicalizeTagTokens(buildTargetTokensFromDom());
    seg.tgtLines = targetRows.map((line) => String(line.textContent || ""));
    seg.tgt = seg.tgtLines.join(" ");
    syncTargetEditorLayout();
    applyLimitSnapshot(seg, computeLimitSnapshot(seg));
    schedulePunctuationView();
    if (!(event && event.isComposing)) {
      scheduleTermHighlights({ targetOnly: true, root: el, side: "tgt" });
    }
    saveDraftSoon(seg);
    scheduleLiveQaLint(seg, 320);
    // TM/TB rates can change after the target edit. Keep the list responsive:
    // debounce, keep old rows visible, and invalidate the Engine row cache.
    if (!(event && event.isComposing)) scheduleHitsRefresh(seg, "edit", 700);
    if (PERF_ON) perfAdd("input", performance.now() - __perfT0,
      { lines: targetRows.length, composing: !!(event && event.isComposing) });
  };
  $$("#codePane .target-text").forEach((el) => el.addEventListener("input", (event) => onTargetInput(event, el)));
  const targetInputHost = document.querySelector("#codePane .b-target-editor");
  if (targetInputHost) {
    targetInputHost.addEventListener("input", (event) => {
      if (!targetElementOf(event.target)) onTargetInput(event);
    });
  }
  $$("#codePane .code-row").forEach((row) => {
    row.addEventListener("click", () => markTargetLine(row));
  });
  $$("#codePane .b-target-line").forEach((line) => {
    line.addEventListener("click", () => markTargetLine(line));
  });
  $("#targetState").textContent = targetStateText(seg);
  $("#statusNote").textContent = seg.locked
    ? `第 ${seg.no} 段 · memoQ 已锁定（只读）` : `第 ${seg.no} 段 · ${statusLabel(seg.status)}`;
  renderSegmentInfoExtras();
  const totalRows = Number(documentRowTotal) || (segments.length ? segments[segments.length - 1].no : seg.no);
  document.querySelector("#statusCurrent").textContent = `${seg.no} / ${totalRows}`;
  document.querySelector("#railId").textContent = "#" + seg.no;
  requestAnimationFrame(updateSplitHandle);
  if (PERF_ON) perfAdd("renderEditor", performance.now() - __perfT0,
    { lines: (seg.tgtLines || []).length, tags: Array.isArray(seg.tgtTags) ? seg.tgtTags.length : 0 });
  if (preserveCaret) {
    requestAnimationFrame(() => {
      if (segments[state.current] !== seg) return;
      const target = document.querySelector(`#codePane .b-target-line[data-line="${preserveLine}"]`);
      if (target) placeCaretInTarget(target, preserveOffset);
    });
  }
  if (seg._focusOnRender && segments[state.current] === seg) {
    const atLastLine = !!seg._focusAtLastLine;
    requestAnimationFrame(() => {
      const live = segments[state.current];
      if (!live || String(live.key) !== String(seg.key)) return;
      const targetRows = targetEditorLines();
      const firstLine = targetRows.length ? Number(targetRows[0].dataset.line) || 0 : 0;
      const lastLine = targetRows.length
        ? Number(targetRows[targetRows.length - 1].dataset.line) || 0 : 0;
      const line = atLastLine ? lastLine : firstLine;
      const focusX = Number(seg._focusX);
      const focused = Number.isFinite(focusX)
        ? focusTargetLineAtX(line, focusX, atLastLine)
        : focusTargetLine(line, !atLastLine);
      // Keep the pending focus across the detail-loading repaint: a second
      // renderEditor replaces the editable DOM and would otherwise drop a
      // caret that was just placed on the provisional row. Once detail is
      // settled, consume the pending focus.
      if (focused && !seg._detailLoading) {
        seg._focusOnRender = false;
        seg._focusAtLastLine = false;
        seg._focusX = null;
      }
    });
  }
  // Hits can arrive before or after renderEditor. Re-apply after each render so
  // source ranges are not left pointing at replaced DOM nodes.
  scheduleTermHighlights({ force: true });
}

function previewInfoLines(seg) {
  // The virtual scaffold can replace a loaded row object after preview data
  // arrives. Keep the row map as the source of truth instead of relying only
  // on seg.previewTextLines copied at event time.
  const row = seg ? previewRows[Number(seg.no)] : null;
  const lines = row && Array.isArray(row.previewTextLines)
    ? row.previewTextLines
    : (Array.isArray(seg && seg.previewTextLines) ? seg.previewTextLines : []);
  return lines.filter((line) => {
    if (!line || (!line.label && !line.value)) return false;
    return !/原文|翻译|source|target/i.test(String(line.label || ""));
  }).slice(0, 12);
}

function renderSegmentInfoExtras() {
  const seg = segments[state.current];
  const host = document.querySelector("#infoExtras");
  if (!host) return;
  if (!seg) { host.innerHTML = ""; renderPreviewTextLines(null); updateInfoSummary(null); return; }
  const previewRow = previewRows[Number(seg.no)] || null;
  const maxLen = Number((previewRow && previewRow.maxLen) || seg.maxLen) || 0;
  const lines = previewInfoLines(seg);
  const section = document.querySelector("#infoSection");
  if (section) section.hidden = !maxLen && !lines.length;
  host.innerHTML = maxLen
    ? `<div><span>字数上限</span><b>${maxLen}</b></div>`
    : "";
  renderPreviewTextLines(seg);
  updateInfoSummary(seg);
}

function renderPreviewTextLines(seg) {
  const host = document.querySelector("#infoPreviewLines");
  if (!host) return;
  const useful = previewInfoLines(seg);
  if (!useful.length) {
    host.hidden = true;
    host.innerHTML = "";
    return;
  }
  host.hidden = false;
  host.innerHTML = useful.map((line) => {
    const label = String(line.label || "").replace(/\s+/g, " ").trim();
    const value = String(line.value || "").replace(/\s+/g, " ").trim();
    return `<div><span>${esc(label || "信息")}</span><b>${esc(value || "—")}</b></div>`;
  }).join("");
}

const INFO_COLLAPSE_KEY = "serapi:infoCollapsed";

function infoSectionCollapsed() {
  try { return localStorage.getItem(INFO_COLLAPSE_KEY) === "1"; } catch (_) { return false; }
}

function applyInfoCollapsed(collapsed) {
  const section = document.querySelector("#infoSection");
  if (!section) return;
  section.classList.toggle("collapsed", !!collapsed);
  for (const id of ["#infoToggleRail", "#infoToggleIcon"]) {
    const el = document.querySelector(id);
    if (!el) continue;
    el.setAttribute("aria-expanded", String(!collapsed));
    if (id === "#infoToggleIcon") {
      el.classList.toggle("active", !collapsed);
      el.title = collapsed ? "展开段信息" : "收起段信息";
    }
  }
}

function toggleInfoSection() {
  const next = !document.querySelector("#infoSection")?.classList.contains("collapsed");
  try { localStorage.setItem(INFO_COLLAPSE_KEY, next ? "1" : "0"); } catch (_) {}
  applyInfoCollapsed(next);
}

function updateInfoSummary(seg) {
  const el = document.querySelector("#infoSummary");
  if (!el) return;
  const total = (seg && Number(seg.maxLen) > 0 ? 1 : 0) + previewInfoLines(seg).length;
  el.textContent = total ? `${total} 条` : "";
}

function activeQaRuleCount() {
  const defaults = { digits: true, tags: true, width: true, terms: true, lineLength: true };
  const merged = Object.assign({}, defaults,
    (qaConfig && qaConfig.rules) || {}, localQaRules());
  return Object.keys(merged).filter((key) => merged[key] !== false).length;
}

function renderQA() {
  const qaIssues = selectQaIssues();
  const seg = segments[state.current];
  quoteQaIssues = seg ? quoteIssuesFromLines(seg.tgtLines || []) : [];
  const allIssues = qaIssues.concat(quoteQaIssues);
  const errors = allIssues.filter((q) => q.severity === "error").length;
  const warnings = allIssues.filter((q) => q.severity === "warn").length;
  $("#qaCount").textContent = allIssues.length;
  const qualityBadge = document.querySelector("#railQualityCount");
  if (qualityBadge) qualityBadge.textContent = allIssues.length ? String(allIssues.length) : "";
  const severity = $("#qaSeverity");
  severity.innerHTML = allIssues.length
    ? `${errors ? '<i class="dot error"></i>' + errors + " 错误 " : ""}${warnings ? '<i class="dot warn"></i>' + warnings + " 警告" : ""}`
    : "无问题";
  if (!allIssues.length && !activeQaRuleCount()) {
    $("#qaSeverity").textContent = "未启用规则";
    $("#qaList").innerHTML = `<div class="empty-state compact">
      <svg viewBox="0 0 24 24"><path d="m12 3 2.6 5.2 5.7.8-4.1 4 1 5.7-5.2-2.7-5.2 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>
      <b>还没有启用检查规则</b><span>打开规则面板，选择需要提醒的项目。</span>
      <div class="empty-actions"><button class="primary-btn" type="button" data-qa-empty="open">添加第一条检查规则</button></div></div>`;
    document.querySelector("[data-qa-empty='open']")?.addEventListener("click", () => openQaSettings());
  } else {
    $("#qaList").innerHTML = allIssues.length ? allIssues.map((q, i) => `<div class="qa-item ${q.severity}" data-index="${i}" tabindex="0">
      <div class="qa-icon">!</div><div class="qa-line">${q.line + 1}</div>
      <div><div class="qa-rule">${q.rule}</div><div class="qa-msg">${esc(q.msg)}</div>
      ${q.quoteFind ? `<button class="qa-quote-find" type="button" data-quote-find="${i}">找另一头</button>` : ""}</div></div>`).join("") : '<div class="rail-empty">当前段没有质量问题</div>';
  }
  $$("#qaList .qa-item").forEach((el) => {
    el.addEventListener("click", () => focusQA(Number(el.dataset.index)));
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); focusQA(Number(el.dataset.index)); } });
  });
  $$("#qaList [data-quote-find]").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      const index = Number(btn.dataset.quoteFind) - qaIssues.length;
      const issue = quoteQaIssues[index];
      if (issue) findQuoteOtherSide(issue);
    });
  });
}

function visibleHits() {
  const hits = selectHits();
  const list = state.hitFilter === "all" ? hits.slice() : hits.filter((h) => h.type === state.hitFilter);
  const order = uiConfig.hit_order === "tb" ? "TB" : "TM";
  return list.sort((a, b) => {
    const ar = a && a.type === order ? 0 : 1;
    const br = b && b.type === order ? 0 : 1;
    return ar - br;
  });
}

function termHighlightTermsForSide(side) {
  const terms = [];
  for (const hit of selectHits()) {
    if (!hit || hit.type !== "TB") continue;
    const value = side === "src" ? hit.src : hit.tgt;
    const term = String(value || "").trim();
    if (term.length >= 2 && !terms.includes(term)) terms.push(term);
  }
  return terms.sort((a, b) => b.length - a.length).slice(0, 80);
}

function termHighlightTerms() {
  const terms = [];
  for (const side of ["src", "tgt"]) {
    for (const term of termHighlightTermsForSide(side)) {
      if (!terms.includes(term)) terms.push(term);
    }
  }
  return terms.sort((a, b) => b.length - a.length).slice(0, 80);
}

let termHighlightSourceRanges = [];
let termHighlightTargetRanges = [];
let termHighlightRanges = [];
let termHighlightSourceTerms = [];
let termHighlightTargetTerms = [];
let termHighlightSrcMap = new Map();
let termHighlightTgtMap = new Map();
let termHighlightSrc = null;
let termHighlightTgt = null;
let termHighlightInitialized = false;
const termHighlightPending = { force: false, targetOnly: false, roots: new Map() };

function termHighlightSideName(side) {
  return side === "src" ? "serapi-term-src" : "serapi-term-tgt";
}

function termHighlightObject(side) {
  let highlight = side === "src" ? termHighlightSrc : termHighlightTgt;
  if (!highlight) {
    highlight = new Highlight();
    if (side === "src") termHighlightSrc = highlight;
    else termHighlightTgt = highlight;
  }
  const name = termHighlightSideName(side);
  if (CSS.highlights.get(name) !== highlight) CSS.highlights.set(name, highlight);
  return highlight;
}

function termHighlightMap(side) {
  return side === "src" ? termHighlightSrcMap : termHighlightTgtMap;
}

function termHighlightRoots(side) {
  return Array.from(document.querySelectorAll(
    side === "src" ? "#codePane .source-text" : "#codePane .target-text"));
}

function sameTermRangeList(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    const a = left[i];
    const b = right[i];
    if (!a || !b || a.startContainer !== b.startContainer || a.startOffset !== b.startOffset
        || a.endContainer !== b.endContainer || a.endOffset !== b.endOffset) return false;
  }
  return true;
}

function refreshTermRangeIndex() {
  termHighlightSourceRanges = [];
  for (const ranges of termHighlightSrcMap.values()) termHighlightSourceRanges.push(...ranges);
  termHighlightTargetRanges = [];
  for (const ranges of termHighlightTgtMap.values()) termHighlightTargetRanges.push(...ranges);
  termHighlightRanges = termHighlightSourceRanges.concat(termHighlightTargetRanges);
}

function rebuildTermHighlightSide(side, terms) {
  const highlight = termHighlightObject(side);
  const map = termHighlightMap(side);
  try { highlight.clear(); } catch (_) {}
  map.clear();
  for (const root of termHighlightRoots(side)) {
    if (!root.isConnected) continue;
    const ranges = [];
    termRangesIn(root, terms, ranges);
    if (!ranges.length) continue;
    map.set(root, ranges);
    for (const range of ranges) highlight.add(range);
  }
  return map.size > 0;
}

function updateTermHighlightRoot(side, root, terms) {
  if (!root || !root.isConnected) return false;
  const map = termHighlightMap(side);
  const oldRanges = map.get(root) || [];
  const nextRanges = [];
  termRangesIn(root, terms, nextRanges);
  if (sameTermRangeList(oldRanges, nextRanges)) return false;
  const highlight = termHighlightObject(side);
  for (const range of oldRanges) {
    try { highlight.delete(range); } catch (_) {}
  }
  for (const range of nextRanges) highlight.add(range);
  if (nextRanges.length) map.set(root, nextRanges);
  else map.delete(root);
  return true;
}

function rangeOverlapsTerm(range) {
  for (const term of termHighlightRanges) {
    try {
      if (range.compareBoundaryPoints(Range.START_TO_END, term) < 0
          && range.compareBoundaryPoints(Range.END_TO_START, term) > 0) return true;
    } catch (_) {}
  }
  return false;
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

function applyTermHighlights(options) {
  if (!window.CSS || !CSS.highlights || typeof Highlight === "undefined") return;
  const opts = options || {};
  const sourceTerms = termHighlightTermsForSide("src");
  const targetTerms = termHighlightTermsForSide("tgt");
  const termsChanged = sourceTerms.join("\u0001") !== termHighlightSourceTerms.join("\u0001")
    || targetTerms.join("\u0001") !== termHighlightTargetTerms.join("\u0001");
  const force = !!opts.force || !termHighlightInitialized;
  let changed = false;
  if (force || termsChanged) {
    rebuildTermHighlightSide("src", sourceTerms);
    rebuildTermHighlightSide("tgt", targetTerms);
    changed = true;
  } else if (opts.roots && opts.roots.size) {
    for (const [root, side] of opts.roots) {
      if (updateTermHighlightRoot(side, root, side === "src" ? sourceTerms : targetTerms)) changed = true;
    }
  } else if (opts.targetOnly) {
    for (const root of termHighlightRoots("tgt")) {
      if (updateTermHighlightRoot("tgt", root, targetTerms)) changed = true;
    }
  }
  termHighlightSourceTerms = sourceTerms;
  termHighlightTargetTerms = targetTerms;
  termHighlightInitialized = true;
  if (!changed) return;
  refreshTermRangeIndex();
  scheduleHighlightView();
}

function scheduleTermHighlights(options) {
  const opts = options || {};
  if (opts.force) termHighlightPending.force = true;
  if (opts.targetOnly) termHighlightPending.targetOnly = true;
  if (opts.root) termHighlightPending.roots.set(opts.root, opts.side || "tgt");
  clearTimeout(termHighlightTimer);
  termHighlightTimer = setTimeout(() => {
    const pending = {
      force: termHighlightPending.force,
      targetOnly: termHighlightPending.targetOnly,
      roots: new Map(termHighlightPending.roots),
    };
    termHighlightPending.force = false;
    termHighlightPending.targetOnly = false;
    termHighlightPending.roots.clear();
    applyTermHighlights(pending);
  }, 35);
}

function termBaseDisplayName(hit) {
  if (!hit) return "";
  const mapped = hit.tbGuid ? termBaseNameByGuid[String(hit.tbGuid)] : "";
  return String(hit.tbName || mapped || "").trim();
}

function requestTermBaseNames() {
  const overlay = document.querySelector("#termOverlay");
  if (termBaseLookupDone || termBaseLookupPending || (overlay && !overlay.hidden)) return;
  const missing = hits.some((hit) => hit && hit.type === "TB" && hit.tbGuid
    && !String(hit.tbName || termBaseNameByGuid[String(hit.tbGuid)] || "").trim());
  if (!missing) return;
  termBaseLookupPending = true;
  termBaseLookupDone = true;
  const req = nextTermReq();
  try {
    const task = window.serapiHost.invokeEngineApi("termContextReq", [req]);
    if (task && task.catch) task.catch(() => { termBaseLookupPending = false; termBaseLookupDone = false; });
  } catch (_) { termBaseLookupPending = false; }
}

function normalizeDocName(value) {
  return String(value || "").trim().replace(/\\/g, "/").split("/").pop().toLowerCase();
}

function tmHitSameDocument(hit) {
  if (!hit || hit.type !== "TM") return false;
  const hitDoc = normalizeDocName(hit.doc);
  const currentDoc = normalizeDocName(projectInfo.file
    || (document.querySelector(".crumb-file") || {}).textContent);
  return !!(hitDoc && currentDoc && hitDoc === currentDoc);
}

function tmCompareSnapshot(seg, line) {
  if (!seg) return null;
  const clip = (value) => {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    return text.length > 68 ? text.slice(0, 68) + "…" : text;
  };
  return {
    no: Number(seg.no),
    line: Math.max(0, Number(line) || 0),
    src: clip(seg.src),
    tgt: clip(seg.tgt),
    scrollTop: Math.max(0, Number(document.querySelector("#segList")?.scrollTop) || 0),
  };
}

function renderTmCompare() {
  const box = document.querySelector("#tmCompare");
  const rows = document.querySelector("#tmCompareRows");
  if (!box || !rows) return;
  if (!tmCompareState || !tmCompareState.origin || !tmCompareState.target) {
    box.hidden = true;
    rows.innerHTML = "";
    return;
  }
  box.hidden = false;
  const items = [
    { key: "origin", label: "原", item: tmCompareState.origin },
    { key: "target", label: "跳转", item: tmCompareState.target },
  ];
  rows.innerHTML = items.map(({ key, label, item }) => `<div class="tm-compare-row" data-tm-compare="${key}" role="button" tabindex="0" title="查看第 ${item.no} 段">
    <span class="tm-compare-no">${label} #${item.no}</span>
    <span class="tm-compare-text"><b>${esc(item.src || "（无原文）")}</b>${item.tgt ? " · " + esc(item.tgt) : ""}</span>
  </div>`).join("");
  rows.querySelectorAll("[data-tm-compare]").forEach((row) => {
    const reveal = async () => {
      const stateItem = row.dataset.tmCompare === "origin"
        ? tmCompareState.origin : tmCompareState.target;
      if (!stateItem) return;
      await ensureSegmentSelected(stateItem.no, stateItem.line);
    };
    row.addEventListener("click", reveal);
    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); reveal(); }
    });
  });
}

function clearTmCompare() {
  tmCompareState = null;
  renderTmCompare();
}

async function restoreTmCompare() {
  const saved = tmCompareState;
  if (!saved || !saved.origin) return;
  tmCompareState = null;
  renderTmCompare();
  await ensureSegmentSelected(saved.origin.no, saved.origin.line);
  requestAnimationFrame(() => {
    const list = document.querySelector("#segList");
    if (list) list.scrollTop = saved.origin.scrollTop || 0;
  });
}

async function ensureSegmentSelected(no, line) {
  const targetNo = Number(no);
  if (!Number.isFinite(targetNo) || targetNo < 1) return false;
  if (!segments.some((seg) => Number(seg.no) === targetNo)) {
    if (virtualRowsEnabled) {
      await loadVirtualBlock(targetNo).catch(() => {});
    } else {
      await applySegmentWindow(targetNo - 1, targetNo).catch(() => {});
    }
  }
  const jumped = jumpSelectTarget(targetNo);
  if (jumped) {
    requestAnimationFrame(() => {
      if (Number(line) > 0) focusTargetLine(Number(line), false);
      else focusTargetLine(0, true);
    });
  }
  return jumped;
}

async function jumpToTmHit(hit) {
  if (!tmHitSameDocument(hit)) return;
  const current = segments[state.current];
  if (!current) return;
  const origin = tmCompareSnapshot(current, state.currentLine);
  const wantedSrc = String(hit.srcPlain || hit.src || "").replace(/\s+/g, " ").trim();
  const wantedTgt = String(hit.tgtPlain || hit.tgt || "").replace(/\s+/g, " ").trim();
  const matches = (seg) => {
    if (!seg || seg._virtual) return false;
    const src = String(seg.src || "").replace(/\s+/g, " ").trim();
    const tgt = String(seg.tgt || "").replace(/\s+/g, " ").trim();
    if (wantedSrc && wantedTgt) return src === wantedSrc && tgt === wantedTgt;
    return (wantedSrc && src === wantedSrc) || (wantedTgt && tgt === wantedTgt);
  };
  let targetNo = 0;
  const loaded = segments.find(matches);
  if (loaded) targetNo = Number(loaded.no);
  if (!targetNo) {
    const status = document.querySelector("#statusNote");
    if (status) status.textContent = "正在同一文档中查找 TM 对应段…";
    let corpus = null;
    try { corpus = await loadFullTextCorpus(); } catch (_) {}
    const candidate = corpus && corpus.rows ? corpus.rows.find(matches) : null;
    if (candidate) targetNo = Number(candidate.no);
  }
  // Only fall back to an explicit row number (when the Engine supplied one)
  // after text matching; do not trust an unknown 0-/1-based convention.
  if (!targetNo && Number(hit.rowNo) > 0) targetNo = Number(hit.rowNo);
  if (!targetNo) {
    toast("同一文档中未找到对应的 TM 段");
    return;
  }
  if (targetNo === Number(current.no)) {
    toast("TM 结果就是当前段");
    return;
  }
  const targetSeg = segments.find((seg) => Number(seg.no) === targetNo)
    || (await (async () => {
      try {
        const corpus = await loadFullTextCorpus();
        return corpus.byNo ? corpus.byNo.get(targetNo) : null;
      } catch (_) { return null; }
    })());
  const jumped = await ensureSegmentSelected(targetNo, 0);
  if (!jumped) {
    toast(`TM 对应段 #${targetNo} 暂时无法定位`);
    return;
  }
  const liveTarget = segments.find((seg) => Number(seg.no) === targetNo) || targetSeg;
  tmCompareState = {
    origin,
    target: tmCompareSnapshot(liveTarget, 0),
    at: Date.now(),
  };
  renderTmCompare();
  toast(`已跳到 TM 对应段 #${targetNo}；左栏可对比，点“恢复原左栏”返回`);
}

function hitIdentity(hit) {
  if (!hit) return "";
  return [
    String(hit.type || ""), String(hit.res || ""), String(hit.doc || ""),
    String(hit.rowNo || ""), String(hit.src || ""), String(hit.tgt || ""),
  ].join("\u0001");
}

function hitDomKey(hit) {
  const value = hitIdentity(hit);
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function rememberSelectedHitKey() {
  state.selectedHitKey = hitIdentity(selectHits()[state.selectedHit]);
}

function restoreSelectedHit(key) {
  const hits = selectHits();
  if (key) {
    const index = hits.findIndex((hit) => hitIdentity(hit) === key);
    if (index >= 0) {
      state.selectedHit = index;
      state.selectedHitKey = key;
      return;
    }
    state.selectedHit = 0;
  } else {
    const index = Math.max(0, Math.min(hits.length - 1, Number(state.selectedHit) || 0));
    state.selectedHit = index;
  }
  state.selectedHitKey = hitIdentity(hits[state.selectedHit]);
}

function visibleHitRows() {
  const hits = selectHits();
  const list = visibleHits();
  return list.map((h) => ({ hit: h, index: hits.indexOf(h) }));
}

function hitsRenderSignature(rows) {
  return [
    state.selectedHit,
    state.hitFilter,
    state.filterText,
    state.filterConditions.map((x) => JSON.stringify(x)).join("|"),
    hitsLoading ? "1" : "0",
    hitsError,
    rows.map(({ hit, index }) => [
      index, hitIdentity(hit), hit.rate || "", hit.type || "",
      hitTagStats(hit).tags, hitTagStats(hit).newlines,
    ].join("\u0002")).join("\u0003"),
  ].join("\u0001");
}

let lastHitsRenderSignature = "";

function bindHitRow(el) {
  if (!el || el.dataset.bound === "1") return;
  el.dataset.bound = "1";
  const choose = () => selectHit(Number(el.dataset.index));
  el.addEventListener("click", choose);
  el.addEventListener("dblclick", (e) => { e.preventDefault(); insertHit(Number(el.dataset.index)); });
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(); } });
}

function updateHitRows(rows) {
  const hitList = $("#hitList");
  if (!hitList) return;
  const existing = new Map();
  for (const el of Array.from(hitList.querySelectorAll(".hit"))) {
    const key = el.dataset.hitKey || "";
    if (!key || existing.has(key)) el.remove();
    else existing.set(key, el);
  }
  let previous = null;
  const seen = new Set();
  rows.forEach(({ hit, index }, position) => {
    const typeClass = `hit-type-${String(hit.type || "").toLowerCase()}`;
    const rateText = hit.type === "TM" ? String(hit.rate || "TM") : hit.type;
    const tbLabel = hit.type === "TB" ? termBaseDisplayName(hit) : "";
    const stats = hitTagStats(hit);
    const inlineTag = stats.tags ? `<span class="hit-tag-inline" title="该命中带 Tag">Tag ×${stats.tags}</span>` : "";
    const jump = tmHitSameDocument(hit)
      ? `<button class="hit-jump" type="button" data-hit-jump="${index}" title="跳到同一文档中的对应段">跳转</button>` : "";
    const key = hitDomKey(hit);
    let el = existing.get(key);
    if (!seen.has(key) && el) {
      seen.add(key);
      el.className = `hit ${typeClass} ${index === state.selectedHit ? "selected" : ""}`;
      el.dataset.index = String(index);
      el.dataset.hitKey = key;
      el.title = `Ctrl+${position + 1} 插入`;
      const no = el.querySelector(".hit-no");
      const rate = el.querySelector(".hit-rate");
      const src = el.querySelector(".hit-src");
      const tgt = el.querySelector(".hit-tgt");
      if (no) no.textContent = String(position + 1);
      if (rate) {
        rate.textContent = rateText;
        rate.className = `hit-rate ${hit.type === "TB" ? "tb" : (hit.type === "AR" ? "ar" : "")}`;
      }
      if (src) src.textContent = String(hit.src || "");
      if (tgt) tgt.textContent = String(hit.tgt || "");
      const oldTag = el.querySelector(".hit-tag-inline");
      if (stats.tags && !oldTag) {
        const badge = document.createElement("span");
        badge.className = "hit-tag-inline";
        badge.title = "该命中带 Tag";
        badge.textContent = `Tag ×${stats.tags}`;
        tgt?.after(badge);
      } else if (!stats.tags && oldTag) oldTag.remove();
      const oldJump = el.querySelector("[data-hit-jump]");
      if (jump && !oldJump) {
        const btn = document.createElement("button");
        btn.className = "hit-jump";
        btn.type = "button";
        btn.dataset.hitJump = String(index);
        btn.title = "跳到同一文档中的对应段";
        btn.textContent = "跳转";
        btn.addEventListener("click", (event) => {
          event.stopPropagation();
          const next = hits[Number(btn.dataset.hitJump)];
          if (next) jumpToTmHit(next);
        });
        tgt?.after(btn);
      } else if (!jump && oldJump) oldJump.remove();
    } else {
      const holder = document.createElement("div");
      holder.innerHTML = `<div class="hit ${typeClass} ${index === state.selectedHit ? "selected" : ""}" data-index="${index}" data-hit-key="${key}" tabindex="0" title="Ctrl+${position + 1} 插入">
        <div class="hit-no">${position + 1}</div>
        <div class="hit-rate ${hit.type === "TB" ? "tb" : (hit.type === "AR" ? "ar" : "")}">${rateText}</div>
        <div class="hit-text">
          <div class="hit-line"><div class="hit-src">${esc(hit.src)}</div>${tbLabel ? `<span class="hit-tb-inline">· ${esc(tbLabel)}</span>` : ""}</div>
          <div class="hit-line"><div class="hit-tgt">${esc(hit.tgt)}</div>${inlineTag}${jump}</div>
        </div></div>`;
      el = holder.firstElementChild;
      seen.add(key);
    }
    bindHitRow(el);
    el.querySelectorAll("[data-hit-jump]").forEach((btn) => {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        const next = hits[Number(btn.dataset.hitJump)];
        if (next) jumpToTmHit(next);
      });
    });
    if (previous) {
      if (previous.nextElementSibling !== el) previous.after(el);
    } else if (hitList.firstElementChild !== el) {
      hitList.prepend(el);
    }
    previous = el;
  });
  while (previous && previous.nextElementSibling) previous.nextElementSibling.remove();
  if (!rows.length) hitList.innerHTML = "";
}

function renderHits() {
  const hits = selectHits();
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
  const hitList = $("#hitList");
  if (!list.length && hitsLoading) {
    hitList.innerHTML = '<div class="rail-empty">正在读取记忆与术语…</div>';
    renderHitDetail();
    return;
  }
  if (!list.length && hitsError) {
    hitList.innerHTML = `<div class="empty-state compact">
      <svg viewBox="0 0 24 24"><path d="M12 3 3 20h18z"/><path d="M12 9v5M12 17h.01"/></svg>
      <b>记忆与术语读取失败</b><span>${esc(hitsError)}</span>
      <div class="empty-actions"><button class="primary-btn" type="button" data-hits-retry>重试</button><button class="text-btn" type="button" data-hits-open>打开 memoQ</button></div></div>`;
    bindHitsEmptyActions();
    renderHitDetail();
    return;
  }
  const inlineError = hitsError && hits.length
    ? `<div class="hits-error-inline">刷新失败：${esc(hitsError)} <button class="text-btn" type="button" data-hits-retry>重试</button></div>`
    : "";
  const empty = hits.length
    ? `<div class="empty-state compact"><b>当前筛选没有命中</b><span>当前段有 ${hits.length} 条命中，但都不属于这个类型。</span><div class="empty-actions"><button class="ghost-btn" type="button" data-hits-clear-filter>查看全部</button></div></div>`
    : `<div class="empty-state compact"><svg viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/></svg><b>当前段没有记忆或术语命中</b><span>可以继续翻译，或打开 memoQ 选择其他段。</span><div class="empty-actions"><button class="ghost-btn" type="button" data-hits-open>打开 memoQ</button></div></div>`;
  const rows = visibleHitRows();
  const signature = hitsRenderSignature(rows);
  if (!inlineError && rows.length && signature === lastHitsRenderSignature
      && hitList.querySelector(".hit")) {
    // Data and selection are unchanged. Do not replace otherwise identical
    // rows every auto-refresh; this was the source of the periodic flash.
    return;
  }
  lastHitsRenderSignature = signature;
  if (!inlineError && rows.length) {
    updateHitRows(rows);
  } else {
    hitList.innerHTML = inlineError + (rows.length ? rows.map(({ hit: h, index: idx }, i) => {
      const typeClass = `hit-type-${String(h.type || "").toLowerCase()}`;
      const rateText = h.type === "TM" ? String(h.rate || "TM") : h.type;
      const tbLabel = h.type === "TB" ? termBaseDisplayName(h) : "";
      const tags = hitTagStats(h);
      const inlineTag = tags.tags ? `<span class="hit-tag-inline" title="该命中带 Tag">Tag ×${tags.tags}</span>` : "";
      const jump = tmHitSameDocument(h)
        ? `<button class="hit-jump" type="button" data-hit-jump="${idx}" title="跳到同一文档中的对应段">跳转</button>` : "";
      return `<div class="hit ${typeClass} ${idx === state.selectedHit ? "selected" : ""}" data-index="${idx}" data-hit-key="${hitDomKey(h)}" tabindex="0" title="Ctrl+${i + 1} 插入">
        <div class="hit-no">${i + 1}</div>
        <div class="hit-rate ${h.type === "TB" ? "tb" : (h.type === "AR" ? "ar" : "")}">${rateText}</div>
        <div class="hit-text">
          <div class="hit-line"><div class="hit-src">${esc(h.src)}</div>${tbLabel ? `<span class="hit-tb-inline">· ${esc(tbLabel)}</span>` : ""}</div>
          <div class="hit-line"><div class="hit-tgt">${esc(h.tgt)}</div>${inlineTag}${jump}</div>
        </div></div>`;
    }).join("") : empty);
    $$("#hitList .hit").forEach(bindHitRow);
    $$("#hitList [data-hit-jump]").forEach((btn) => {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        const hit = hits[Number(btn.dataset.hitJump)];
        if (hit) jumpToTmHit(hit);
      });
    });
  }
  bindHitsEmptyActions();
  renderHitDetail();
  // Hits carry the TB terms used by the editor highlight pass. Schedule a
  // coalesced pass here (shared with renderEditor's timer), but never do an
  // immediate second scan from ambient work.
  scheduleTermHighlights();
  requestTermBaseNames();
}

function bindHitsEmptyActions() {
  document.querySelector("[data-hits-retry]")?.addEventListener("click", () => {
    const seg = segments[state.current];
    if (seg) loadHitsForSegment(seg, state.current, { force: true }).catch(() => {});
  });
  document.querySelector("[data-hits-clear-filter]")?.addEventListener("click", () => {
    state.hitFilter = "all";
    $$("#hitFilters .mini-filter").forEach((btn) => btn.classList.toggle("active", btn.dataset.type === "all"));
    renderHits();
  });
  document.querySelector("[data-hits-open]")?.addEventListener("click", () => {
    if (window.serapiHost && window.serapiHost.showEngine) window.serapiHost.showEngine();
  });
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
  // The drawer is closed by default. Building pattern candidates over a long
  // corpus costs seconds; do it only when the user can actually see the list.
  const drawer = document.querySelector("#similarOverlay");
  if (drawer && drawer.hidden) return;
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
  state.selectedHitKey = hitIdentity(selectHits()[index]);
  renderHits();
}
function requestTbDetail(h) {
  if (!h || h.type !== "TB" || !h.tbGuid || !h.entryId) return;
  if (h._tbDetail || h._tbDetailLoading) return;
  // The hit payload already carries the TB language layers. Prefer it over a
  // second detail request; the old detail endpoint can 401 on the new editor.
  if (h.detail && typeof h.detail === "object") {
    h._tbDetail = h.detail;
    h._tbDetailLoading = false;
    if (selectHits()[state.selectedHit] === h) renderHitDetail();
    return;
  }
  h._tbDetailLoading = true;
  const req = `tb-detail-${++tbDetailReqSeq}`;
  tbDetailPending.set(req, h);
  window.serapiHost.invokeEngineApi("termDetailReq", [req, {
    tbGuid: h.tbGuid, entryId: h.entryId,
    sourceLang: projectInfo.sourceLang, targetLang: projectInfo.targetLang,
    source: h.src, target: h.tgt,
  }])
    .catch((err) => {
      h._tbDetailLoading = false;
      h._tbDetailError = String(err && err.message || err);
      if (selectHits()[state.selectedHit] === h) renderHitDetail();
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

function detailBodyHtml(value) {
  return esc(String(value == null ? "" : value)).replace(/\r?\n/g, '<span class="tm-newline" title="换行">↵</span>');
}

function displayTimestamp(value) {
  return String(value || "").replace("T", " ").replace(/Z$/, "").slice(0, 19);
}

function detailMetaParts(h) {
  const result = {
    res: String((h && h.res) || "").trim(),
    creator: String((h && h.creator) || "").trim(),
    created: String((h && h.created) || "").trim(),
    modifiedBy: String((h && h.modifiedBy) || "").trim(),
    modifiedTime: String((h && h.modifiedTime) || "").trim(),
  };
  // Compatibility with hits normalized before structured metadata existed.
  if (!result.creator && !result.created && h && h.meta) {
    const parts = String(h.meta).split(" · ").map((s) => s.trim()).filter(Boolean);
    const timeIndex = parts.findIndex((part) => /^\d{4}-\d{2}-\d{2}(?:[T ]|$)/.test(part));
    if (timeIndex >= 0) {
      result.created = parts[timeIndex];
      if (timeIndex > 0) result.creator = parts[timeIndex - 1];
      if (timeIndex > 1) result.res = parts[0];
    }
  }
  return result;
}

function detailHistoryHtml(h) {
  const info = detailMetaParts(h);
  const created = displayTimestamp(info.created);
  const createdBy = info.creator;
  const updated = displayTimestamp(info.modifiedTime);
  const updatedBy = info.modifiedBy;
  const hasUpdated = !!(updated || updatedBy);
  const hasCreated = !!(created || createdBy);
  const createdDiffers = !hasUpdated || created !== updated || createdBy !== updatedBy;
  if (!hasUpdated && !hasCreated) return "";
  let html = '<div class="detail-history">';
  if (hasUpdated) {
    html += `<div class="detail-updated"><span>更新</span><b>${esc(updated || "—")}</b>${updatedBy ? `<span>· ${esc(updatedBy)}</span>` : ""}</div>`;
  }
  if (hasCreated && createdDiffers) {
    html += `<div class="detail-created"><span>创建</span><b>${esc(created || "—")}</b>${createdBy ? `<span>· ${esc(createdBy)}</span>` : ""}</div>`;
  }
  return html + "</div>";
}

function renderHitDetail() {
  const h = selectHits()[state.selectedHit];
  const host = $("#hitDetail");
  if (!h) { host.innerHTML = ""; host.classList.remove("expanded"); return; }
  host.classList.toggle("expanded", hitDetailExpanded);
  const typeLabel = h.type === "TB" ? "术语" : (h.type === "AR" ? "AR 增强替换" : "TM 记忆");
  const detail = h.type === "TB" ? tbDetailHtml(h) : "";
  host.innerHTML = `<div class="detail-head"><div class="detail-title"><span class="detail-rate">${h.type === "TB" ? "TB" : (h.type === "AR" ? "AR" : h.rate)}</span><span>${typeLabel}</span>${hitTagBadge(h)}</div><button class="detail-toggle" id="hitDetailToggle" type="button">${hitDetailExpanded ? "收起" : "展开"}</button></div>
    ${h.type === "TB" && termBaseDisplayName(h) ? `<div class="detail-tb"><span>术语库</span><b>${esc(termBaseDisplayName(h))}</b></div>` : ""}
    ${(() => {
      const info = detailMetaParts(h);
      const primary = info.res || (!info.creator && !info.created && !info.modifiedBy && !info.modifiedTime ? h.meta : "");
      return primary && primary !== termBaseDisplayName(h) ? `<div class="detail-meta">${esc(primary)}</div>` : "";
    })()}
    ${detailHistoryHtml(h)}
    <div class="detail-segments"><div><span>原文</span><p data-hit-side="src" data-token-root="hit-src">${hitSourcePreview(h)}</p></div><div><span>译文</span><p data-hit-side="tgt" data-token-root="hit-tgt">${hitTargetPreview(h)}</p></div></div>
    ${h.type === "TM" ? tmDiffHtml(h) : ""}
    ${detail}
    <div class="detail-actions"><b>双击插入</b><span>·</span><span>Ctrl+数字快捷插入</span>${h.type === "TB" && h.tbGuid && h.entryId ? `<span class="spacer"></span><span>右键编辑/删除</span>` : ""}</div>`;
  const toggle = document.querySelector("#hitDetailToggle");
  if (toggle) toggle.addEventListener("click", (event) => {
    event.stopPropagation();
    hitDetailExpanded = !hitDetailExpanded;
    try { localStorage.setItem(HIT_DETAIL_EXPANDED_KEY, hitDetailExpanded ? "1" : "0"); } catch (_) {}
    renderHitDetail();
  });
  if (h.type === "TB" && h.tbGuid && h.entryId) requestTbDetail(h);
}

let savedTargetRange = null;
// In-app fallback for clipboard managers that drop text/html. Copying a Tag
// stores the canonical tokens here; a matching paste uses tokens directly
// instead of letting the browser reconstruct line blocks from HTML.
let internalTagClipboard = null;

function targetElementOf(node) {
  if (!node) return null;
  const el = node.nodeType === 3 ? node.parentElement : node;
  return el && el.closest ? el.closest(".target-text") : null;
}

function targetTextElements() {
  return targetEditorLines();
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
  if (!seg || seg.locked) return false;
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
  const line = Math.max(0, Number(rowEl.dataset.line) || 0);
  // only touch the DOM when the active row actually changes
  // Route B has a source row and a target line block per data-line; keep both
  // current markers in sync without forcing a repaint when nothing changes.
  const sourceRow = document.querySelector(`#codePane .code-row[data-line="${line}"]`);
  const targetLine = document.querySelector(`#codePane .b-target-line[data-line="${line}"]`);
  if (sourceRow && !sourceRow.classList.contains("current")) {
    $$("#codePane .code-row.current").forEach((row) => row.classList.remove("current"));
    sourceRow.classList.add("current");
  }
  if (targetLine && !targetLine.classList.contains("current")) {
    $$("#codePane .b-target-line.current").forEach((item) => item.classList.remove("current"));
    targetLine.classList.add("current");
  }
  state.currentLine = line;
}

function markSelectionTags() {
  const selection = window.getSelection && window.getSelection();
  const pills = document.querySelectorAll("#targetEditor .tag-pill");
  if (!selection || !selection.rangeCount || selection.isCollapsed) {
    pills.forEach((pill) => pill.classList.remove("selection-covered"));
    return;
  }
  const ranges = [];
  for (let i = 0; i < selection.rangeCount; i += 1) ranges.push(selection.getRangeAt(i));
  pills.forEach((pill) => {
    let covered = false;
    for (const range of ranges) {
      try {
        if (range.intersectsNode(pill)) { covered = true; break; }
      } catch (_) {}
    }
    pill.classList.toggle("selection-covered", covered);
  });
}

function rememberTargetSelection() {
  const selection = window.getSelection && window.getSelection();
  if (!selection || !selection.rangeCount) return;
  const range = selection.getRangeAt(0);
  const target = targetElementOf(range.startContainer);
  if (!target) return;
  savedTargetRange = range.cloneRange();
  markTargetLine(target.closest(".b-target-line") || target);
}

document.addEventListener("selectionchange", () => {
  const t0 = PERF_ON ? performance.now() : 0;
  rememberTargetSelection();
  markSelectionTags();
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
  normalizeTargetEditorRoot();
  const direct = document.querySelector(`#codePane .b-target-line[data-line="${state.currentLine}"]`);
  if (direct) return direct;
  const lines = targetEditorLines();
  if (lines.length) {
    // Source-only rows can leave the active line beyond the last target line.
    // Fall back to the nearest target line instead of rejecting F9.
    return lines[Math.min(Math.max(0, state.currentLine), lines.length - 1)];
  }
  const editor = document.querySelector("#codePane #targetEditor");
  if (editor) {
    // A prior native delete can remove the line blocks themselves. Keep F9
    // usable by restoring one empty editable line at the caret.
    const line = document.createElement("div");
    line.className = "line-text target-text target-line b-target-line current";
    line.dataset.line = "0";
    line.setAttribute("spellcheck", "false");
    editor.appendChild(line);
    syncTargetEditorLayout();
    return line;
  }
  return document.querySelector("#codePane .target-text");
}

function insertTextAtTarget(text) {
  let el = activeTargetText();
  if (!el) return false;
  const seg = segments[state.current];
  if (seg && seg.locked) return false;
  const savedEl = targetElementForRange(savedTargetRange);
  let range = null;
  if (savedEl && savedEl.isConnected) {
    el = savedEl;
    range = savedTargetRange.cloneRange();
  }
  const focusHost = el.closest ? el.closest(".b-target-editor") : null;
  (focusHost || el).focus();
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
  schedulePunctuationView();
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

function hitTokenPreview(tokens, side, fallback) {
  if (!Array.isArray(tokens) || !tokens.length) return detailBodyHtml(fallback || "");
  const pairInfo = f3PairInfo(tokens, side || "hit");
  return tokens.map((token, index) => {
    if (!token) return "";
    let content = "";
    if (token.t === "text") content = esc(token.v || "");
    else if (token.t === "newline") content = '<span class="tm-newline f3-newline">&#8629;</span>';
    else if (token.t === "tag") {
      const label = hitTokenLabel(token);
      const name = String(token.name || (token.attrs && token.attrs.name) || "");
      const display = String(token.display || (token.attrs && token.attrs.displayText) || "");
      // Match Ctrl+K: every tag, including mq:ch/newline, keeps its Tag pill
      // identity and label in the detail pane.
      content = renderTagPill(
        { t: "tag", label, name, token },
        tagRuleFor(token),
        pairInfo.get(token),
        true,
      );
    }
    return content ? `<span class="f3-token" data-token-index="${index}">${content}</span>` : "";
  }).join("");
}

function hitDetailFallback(hit, side) {
  const value = hit && (side === "src" ? hit.src : hit.tgt);
  return value == null ? "" : String(value);
}

function hitDetailTokensMatch(hit, side, tokens) {
  const expected = side === "src" ? (hit && hit.src) : (hit && hit.tgt);
  if (expected == null || !Array.isArray(tokens) || !tokens.length) return false;
  const actual = tokens
    .filter((token) => token && token.t === "text")
    .map((token) => String(token.v || ""))
    .join("");
  // hit.src/tgt is the TM list's display string and may include tag labels.
  // Strip those labels before comparing; text-only comparison keeps tag/newline
  // tokens available for rendering instead of falling back to plain text.
  let display = String(expected);
  for (const token of tokens) {
    if (token && token.t === "tag") {
      const label = String(hitTokenLabel(token));
      if (label) display = display.split(label).join("");
    }
  }
  return actual.replace(/\s+/g, " ").trim() === display.replace(/\s+/g, " ").trim();
}

function hitSourcePreview(hit) {
  const tokens = hit && hit.srcTokens;
  if (hitDetailTokensMatch(hit, "src", tokens)) {
    return hitTokenPreview(tokens, "src-hit", hit && hit.src || "");
  }
  const detailTokens = hit && hit.srcDetailTokens;
  if (hitDetailTokensMatch(hit, "src", detailTokens)) {
    return hitTokenPreview(detailTokens, "src-hit", hit && hit.src || "");
  }
  return detailBodyHtml(hitDetailFallback(hit, "src"));
}

function hitTargetPreview(hit) {
  const tokens = hit && hit.tgtTokens;
  if (hitDetailTokensMatch(hit, "tgt", tokens)) {
    return hitTokenPreview(tokens, "tgt-hit", hit && hit.tgt || "");
  }
  const detailTokens = hit && hit.tgtDetailTokens;
  if (hitDetailTokensMatch(hit, "tgt", detailTokens)) {
    return hitTokenPreview(detailTokens, "tgt-hit", hit && hit.tgt || "");
  }
  return detailBodyHtml(hitDetailFallback(hit, "tgt"));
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
  const usedSource = new Set();
  const displayOf = (token) => tagDisplayValue(token);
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
    const display = displayOf(token);
    if (isNewlineTag(name, display)) { out.push({ t: "newline" }); continue; }
    const sig = tagSignature(token);
    const candidates = bySig.get(sig) || [];
    const index = used.get(sig) || 0;
    let sourceTag = candidates[index];
    if (sourceTag) {
      used.set(sig, index + 1);
      usedSource.add(sourceTag);
    } else {
      // TM target symbols may omit the source attributes array. In that case
      // the exact signature is intentionally different, but name+display still
      // identifies the source tag unambiguously.
      const label = hitTokenLabel(token);
      sourceTag = pool.find((candidate) => (
        !usedSource.has(candidate)
        && String(candidate.name || "") === name
        && displayOf(candidate) === label
      ));
      if (sourceTag) usedSource.add(sourceTag);
    }
    if (!sourceTag) { dropped += 1; continue; }
    out.push({ t: "tag", label: hitTokenLabel(token), name, token: sourceTag });
  }
  return { tokens: out, dropped };
}

function insertHtmlAtTarget(html) {
  let el = activeTargetText();
  if (!el) return false;
  const seg = segments[state.current];
  if (seg && seg.locked) return false;
  const savedEl = targetElementForRange(savedTargetRange);
  let range = null;
  if (savedEl && savedEl.isConnected) {
    el = savedEl;
    range = savedTargetRange.cloneRange();
  }
  const focusHost = el.closest ? el.closest(".b-target-editor") : null;
  const editor = focusHost || document.querySelector("#codePane #targetEditor");
  (editor || el).focus();
  const sel = window.getSelection();
  if (!range || !el.contains(range.commonAncestorContainer)) {
    if (sel && sel.rangeCount && el.contains(sel.anchorNode)) {
      range = sel.getRangeAt(0);
    } else {
      range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
    }
  }
  if (editor && range.commonAncestorContainer === editor) {
    const lines = editor.querySelectorAll(".b-target-line");
    const hostLine = lines[lines.length - 1];
    if (hostLine) {
      range = document.createRange();
      range.selectNodeContents(hostLine);
      range.collapse(false);
    }
  }
  const template = document.createElement("template");
  template.innerHTML = String(html || "");
  const fragment = template.content;
  const last = fragment.lastChild;
  range.deleteContents();
  range.insertNode(fragment);
  if (last) {
    const caret = document.createRange();
    caret.setStartAfter(last);
    caret.collapse(true);
    sel.removeAllRanges();
    sel.addRange(caret);
  }
  rememberTargetSelection();
  if (seg) {
    seg.tgtRuns = tokensToRuns(buildTargetTokensFromDom());
    seg.tgtLines = draftLinesFromDom();
    seg.tgt = seg.tgtLines.join(" ");
    seg._dirty = true;
    seg._userEdited = true;
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    saveDraftSoon(seg);
  }
  // Programmatic/clipboard insertion must not depend on a browser-generated
  // input event; otherwise pasted punctuation and spaces can enter the DOM
  // without any visual layer until the next render.
  $("#statusNote").textContent = "草稿 · 有未保存修改";
  $("#targetState").textContent = "草稿";
  if (autosaveNote()) autosaveNote().textContent = "草稿保存中…";
  schedulePunctuationView();
  return true;
}

function selectedTokensFromRoot(root, tokens) {
  if (!root || !Array.isArray(tokens) || !tokens.length) return null;
  const sel = window.getSelection && window.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  const indexes = [];
  root.querySelectorAll("[data-token-index]").forEach((el) => {
    if (!range.intersectsNode(el)) return;
    const index = Number(el.dataset.tokenIndex);
    if (Number.isInteger(index) && index >= 0 && index < tokens.length
        && !indexes.includes(index)) indexes.push(index);
  });
  if (!indexes.length) return null;
  indexes.sort((a, b) => a - b);
  return indexes.map((index) => tokens[index]).filter(Boolean);
}

function mapFragmentTokensToSource(seg, tokens) {
  const mapped = mapHitTokensToSource(seg, tokens || []);
  const sourceLines = runsFor(seg, "src") || [];
  const maxNewlines = Math.max(0, sourceLines.length - 1);
  let usedNewlines = 0;
  let dropped = mapped.dropped;
  const out = [];
  for (const token of mapped.tokens) {
    if (token.t === "newline") {
      if (usedNewlines >= maxNewlines) { dropped += 1; continue; }
      usedNewlines += 1;
    }
    out.push(token);
  }
  return { tokens: out, dropped };
}

function wholeInsertMode() {
  return uiConfig.hit_insert_mode === "replace" ? "replace" : "caret";
}

function insertWholeTextAtTarget(text) {
  if (!targetTextElements().length) return false;
  clearAllTargetText();
  return insertTextAtTarget(text);
}

function insertWholeTokensAtTarget(tokens) {
  if (!Array.isArray(tokens) || !tokens.length) return false;
  if (!targetTextElements().length) return false;
  // Multi-line token insert already replaces the whole target structure; for a
  // single line, clear first so the configured replace mode really replaces.
  if (tokensToRuns(tokens).length <= 1) clearAllTargetText();
  return insertTokensAtTarget(tokens);
}

function insertTokenFragmentAtTarget(tokens) {
  if (!Array.isArray(tokens) || !tokens.length) return false;
  if (!targetTextElements().length) return false;
  if (selectionCoversAllTargets()) {
    clearAllTargetText();
    rememberTargetSelection();
  }
  const lines = tokensToRuns(tokens);
  for (let i = 0; i < lines.length; i += 1) {
    if (i > 0) {
      insertTargetLineBreak(activeTargetText());
      rememberTargetSelection();
    }
    const html = (lines[i] || []).map((run) => run.t === "tag"
      ? renderTagPill(run)
      : esc(run.v || "")).join("");
    if (html && !insertHtmlAtTarget(html)) return false;
  }
  $("#statusNote").textContent = "草稿 · 已插入 TM 片段";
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
  if ((segments[state.current] || {}).locked) return false;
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
  schedulePunctuationView();
  return true;
}

function clipboardTokensFromHtml(html) {
  if (!html || !/data-tag-id=/i.test(String(html))) return [];
  let doc;
  try {
    doc = new DOMParser().parseFromString(String(html), "text/html");
  } catch (_) { return []; }
  const tokens = [];
  const pushText = (value) => {
    if (!value) return;
    const last = tokens[tokens.length - 1];
    if (last && last.t === "text") last.v += value;
    else tokens.push({ t: "text", v: value });
  };
  const pushBreak = () => {
    if (tokens.length && tokens[tokens.length - 1].t !== "newline") {
      tokens.push({ t: "newline" });
    }
  };
  const walk = (node) => {
    if (node.nodeType === 3) {
      pushText(String(node.nodeValue || "").replace(/\u200b/g, ""));
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = String(node.tagName || "").toUpperCase();
    if (tag === "SCRIPT" || tag === "STYLE") return;
    if (tag === "BR") { pushBreak(); return; }
    if (node.getAttribute && node.getAttribute("data-tag-id")) {
      const token = domTagToken(node.getAttribute("data-tag-id"));
      if (token) tokens.push(token);
      return;
    }
    for (const child of node.childNodes) walk(child);
    if ((tag === "DIV" || tag === "P") && tokens.length) pushBreak();
  };
  for (const child of doc.body.childNodes) walk(child);
  while (tokens.length && tokens[tokens.length - 1].t === "newline") tokens.pop();
  return tokens;
}

function sanitizeTargetClipboardHtml(html) {
  if (!html || !/data-tag-id=/i.test(String(html))) return "";
  let doc;
  try {
    doc = new DOMParser().parseFromString(String(html), "text/html");
  } catch (_) { return ""; }
  const out = [];
  const pushBreak = () => { if (out[out.length - 1] !== "<br>") out.push("<br>"); };
  const walk = (node) => {
    if (node.nodeType === 3) {
      out.push(esc(String(node.nodeValue || "")).replace(/\r?\n/g, "<br>"));
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = String(node.tagName || "").toUpperCase();
    if (tag === "SCRIPT" || tag === "STYLE") return;
    if (tag === "BR") { pushBreak(); return; }
    if (node.getAttribute && node.getAttribute("data-tag-id")) {
      const token = domTagToken(node.getAttribute("data-tag-id"));
      if (token) {
        const name = String(token.name || (token.attrs && token.attrs.name) || "");
        out.push(renderTagPill({ t: "tag", label: hitTokenLabel(token), name, token }));
      } else {
        out.push(esc(String(node.textContent || "")));
      }
      return;
    }
    for (const child of node.childNodes) walk(child);
    if ((tag === "DIV" || tag === "P") && out.length) pushBreak();
  };
  for (const child of doc.body.childNodes) walk(child);
  while (out[out.length - 1] === "<br>") out.pop();
  return out.join("");
}

function clipboardTokensFromRange(range) {
  const holder = document.createElement("div");
  holder.appendChild(range.cloneContents());
  const tokens = [];
  const pushText = (value) => {
    if (!value) return;
    const last = tokens[tokens.length - 1];
    if (last && last.t === "text") last.v += value;
    else tokens.push({ t: "text", v: value });
  };
  const pushBreak = () => {
    if (tokens.length && tokens[tokens.length - 1].t !== "newline") {
      tokens.push({ t: "newline" });
    }
  };
  const walk = (node) => {
    if (node.nodeType === 3) {
      pushText(String(node.nodeValue || "").replace(/\u200b/g, ""));
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = String(node.tagName || "").toUpperCase();
    if (tag === "BR") { pushBreak(); return; }
    if (node.getAttribute && node.getAttribute("data-tag-id")) {
      const token = domTagToken(node.getAttribute("data-tag-id"));
      if (token) tokens.push(token);
      return;
    }
    for (const child of node.childNodes) walk(child);
    if ((tag === "DIV" || tag === "P") && tokens.length) pushBreak();
  };
  for (const child of holder.childNodes) walk(child);
  while (tokens.length && tokens[tokens.length - 1].t === "newline") tokens.pop();
  return tokens;
}

function selectedTargetContainsTag(event) {
  const sel = window.getSelection && window.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return false;
  const editor = document.querySelector("#codePane");
  if (!editor || !editor.contains(sel.anchorNode) || !editor.contains(sel.focusNode)) return false;
  const range = sel.getRangeAt(0);
  const holder = document.createElement("div");
  holder.appendChild(range.cloneContents());
  let html = holder.innerHTML;
  let text = String(sel.toString() || "");
  let tokens = clipboardTokensFromRange(range);
  if (!holder.querySelector("[data-tag-id]")) {
    // Selecting the contents of a single contenteditable=false pill clones its
    // children, not the pill itself. Keep the Tag identity for that case too.
    let node = range.commonAncestorContainer;
    if (node.nodeType === 3) node = node.parentElement;
    const pill = node && node.closest ? node.closest(".tag-pill") : null;
    if (!pill || !editor.contains(pill)) return false;
    html = pill.outerHTML;
    text = String(pill.textContent || "").trim();
    const token = domTagToken(pill.getAttribute("data-tag-id"));
    tokens = token ? [token] : [];
  }
  if (!event.clipboardData) return false;
  event.preventDefault();
  event.clipboardData.setData("text/plain", text);
  event.clipboardData.setData("text/html", html);
  if (tokens.length) {
    internalTagClipboard = { at: Date.now(), text, tokens };
    event.clipboardData.setData("application/x-serapi-fragment",
      JSON.stringify({ v: 1, tokens }));
  }
  return true;
}

async function copyTagPill(pill) {
  if (!pill) return;
  const token = domTagToken(pill.getAttribute("data-tag-id"));
  if (!token) return;
  const html = renderTagPill({ t: "tag", label: hitTokenLabel(token), name: String(token.name || ""), token });
  const text = String(pill.textContent || "").trim();
  try {
    if (navigator.clipboard && window.ClipboardItem) {
      await navigator.clipboard.write([new window.ClipboardItem({
        "text/plain": new Blob([text], { type: "text/plain" }),
        "text/html": new Blob([html], { type: "text/html" }),
      })]);
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
    }
    toast("已复制 Tag");
    internalTagClipboard = { at: Date.now(), text, tokens: [token] };
  } catch (_) { toast("复制失败"); }
}

document.addEventListener("copy", (event) => {
  if (!selectedTargetContainsTag(event)) internalTagClipboard = null;
}, true);
window.addEventListener("blur", () => { internalTagClipboard = null; });

document.querySelector("#codePane")?.addEventListener("keydown", (event) => {
  if (!(event.ctrlKey || event.metaKey) || String(event.key).toLowerCase() !== "c") return;
  const pill = document.activeElement;
  if (!pill || !pill.classList || !pill.classList.contains("tag-pill")) return;
  event.preventDefault();
  copyTagPill(pill);
}, true);

document.querySelector("#codePane")?.addEventListener("paste", (event) => {
  const target = targetElementOf(event.target);
  if (!target) return;
  event.preventDefault();
  const data = event.clipboardData;
  const text = data && data.getData ? data.getData("text/plain") : "";
  const cached = internalTagClipboard;
  if (cached && Date.now() - cached.at < 30000
      && (!text || text === cached.text)
      && insertTokenFragmentAtTarget(cached.tokens)) return;
  const fragment = data && data.getData ? data.getData("application/x-serapi-fragment") : "";
  if (fragment) {
    try {
      const parsed = JSON.parse(fragment);
      if (parsed && parsed.v === 1 && Array.isArray(parsed.tokens) && parsed.tokens.length
          && insertTokenFragmentAtTarget(parsed.tokens)) return;
    } catch (_) {}
  }
  const html = data && data.getData ? data.getData("text/html") : "";
  if (html) {
    const tokens = clipboardTokensFromHtml(html);
    if (tokens.length && insertTokenFragmentAtTarget(tokens)) return;
  }
  const tagHtml = html ? sanitizeTargetClipboardHtml(html) : "";
  if (tagHtml && insertHtmlAtTarget(tagHtml)) return;
  if (text) insertPlainTextAtTarget(text);
}, true);

function stripHitTagMarkers(text) {
  return String(text || "").replace(/\[[^\[\]]{1,48}\]/g, "");
}

function insertHit(index) {
  // Hit rows store the global hits index. Keyboard shortcuts use the visible
  // order and resolve it back to the global index before calling this.
  const h = selectHits()[Number(index)];
  if (!h) { toast("没有可插入的命中"); return; }
  const seg = segments[state.current];
  if (h.type === "TM" && seg && Array.isArray(h.tgtTokens) && h.tgtTokens.length) {
    const selected = selectedTokensFromRoot(
      document.querySelector('#hitDetail [data-hit-side="tgt"]'),
      h.tgtTokens,
    );
    if (selected && selected.length) {
      const mappedFragment = mapFragmentTokensToSource(seg, selected);
      if (!insertTokenFragmentAtTarget(mappedFragment.tokens)) {
        toast("请先点进译文行");
        return;
      }
      toast(mappedFragment.dropped
        ? `已插入 TM 片段（跳过 ${mappedFragment.dropped} 个原文没有的 Tag）`
        : "已插入 TM 片段");
      return;
    }
    const stats = hitTagStats(h);
    if (stats.tags || stats.newlines) {
      const mapped = mapFragmentTokensToSource(seg, h.tgtTokens);
      if (!mapped.tokens.length) {
        toast("该 TM 的 Tag 与当前原文不对应，没有可插入内容");
        return;
      }
      const insertWhole = wholeInsertMode() === "replace";
      const inserted = insertWhole
        ? insertWholeTokensAtTarget(mapped.tokens)
        : insertTokensAtTarget(mapped.tokens);
      if (!inserted) { toast("请先点进译文行"); return; }
      toast(mapped.dropped
        ? `已插入 TM（跳过 ${mapped.dropped} 个原文没有的 Tag）`
        : `已插入 TM（${stats.tags} 个 Tag${stats.newlines ? `，含 ${stats.newlines} 个换行` : ""}）`);
      return;
    }
  }
  // Plain TM/TB: keep the old text insertion path (no tags to map).
  const text = h.type === "TM"
    ? String(h.tgtPlain || stripHitTagMarkers(h.tgt || "")).trim()
    : String(h.tgt || "");
  if (!text) { toast("该命中没有译文"); return; }
  // TM has a caret/replace preference. TB always inserts at the caret or over
  // the user's current selection; it must not inherit the TM whole-sentence
  // setting.
  const insertWhole = h.type === "TM" && wholeInsertMode() === "replace";
  const inserted = insertWhole
    ? insertWholeTextAtTarget(text)
    : insertTextAtTarget(text);
  if (!inserted) { toast("请先点进译文行"); return; }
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

// The selection bar was removed, but the two-pane selection memory/highlight
// stays: it keeps Ctrl+E/Ctrl+Q useful without moving the editor UI.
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

function clearPaneSelections() {
  paneSelectionMemory.source = "";
  paneSelectionMemory.target = "";
  paneSelectionRanges.source = null;
  paneSelectionRanges.target = null;
  try {
    if (window.CSS && CSS.highlights) {
      CSS.highlights.delete(paneHighlightNames.source);
      CSS.highlights.delete(paneHighlightNames.target);
    }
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

// A plain click outside a text pane, or a caret click inside one without
// dragging a selection, ends the remembered pair/highlight.
document.addEventListener("pointerdown", (event) => {
  const target = event.target;
  if (!target || !target.closest) return;
  // Toolbar actions must not erase the source/target pair the user just
  // selected. Only a click outside both panes and the action bar clears it.
  if (target.closest(".source-text, .target-text, #editorActions")) return;
  clearPaneSelections();
}, true);

function termAddErrorText(raw, fallback) {
  const text = String(raw || fallback || "unknown").trim();
  if (/术语已存在|already\s+exists?|already\s+present|duplicate|exists?\s+already|term.*exist|已存在|既に存在|már\s+létezik/i.test(text)) {
    return "术语已存在";
  }
  return "添加失败：" + text;
}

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
  const tbLabel = termBaseDisplayName(fallback) || (fallback && fallback.tbName) || "术语库";
  if (select) select.innerHTML = `<option value="${esc(String(tbGuid))}">${esc(tbLabel)}</option>`;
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
  const memory = readQuickTermMemory();
  const preferred = memory && list.some((item) => String(item.guid || "") === String(memory.guid))
    ? memory.guid : selected;
  if (preferred) select.value = String(preferred);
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
      setTermStatus(termAddErrorText(reply && (reply.error || reply.value && reply.value.err)), true);
      termPending = null;
    }
  } catch (err) {
    setTermStatus(termAddErrorText(err && err.message), true);
    termPending = null;
  }
}

async function quickAddTerm() {
  const source = selectedTextIn(".source-text") || paneSelectionMemory.source;
  const target = selectedTextIn(".target-text") || paneSelectionMemory.target;
  if (!source || !target) {
    if (source || target) {
      toast(source ? "已记住原文，请在译文选中对应术语" : "已记住译文，请在原文选中对应术语");
      openTermEditor();
      return;
    }
    toast("Ctrl+Q：请分别在原文和译文里选中术语");
    return;
  }
  const memory = readQuickTermMemory();
  if (!memory || !memory.guid) {
    // First Ctrl+Q must not guess memoQ's primary termbase. Open the normal
    // term editor so the user explicitly chooses; a successful add remembers it.
    toast("首次使用 Ctrl+Q：请选择要写入的术语库");
    openTermEditor();
    return;
  }
  const req = nextTermReq();
  termQuickContext = { req, source, target };
  try {
    const reply = await window.serapiHost.invokeEngineApi("termQuickAddReq", [req, { source, target, tbGuid: memory.guid }]);
    if (!reply || !reply.ok) toast("快速添加术语失败：" + String(reply && (reply.error || reply.value && reply.value.err) || "unknown"));
  } catch (err) {
    toast("快速添加术语失败：" + String(err && err.message || err));
  }
}

async function handleTermEvent(event) {
  const data = event.data || {};
  if (event.type === "term-context") {
    const items = Array.isArray(data.items) ? data.items : [];
    for (const item of items) {
      if (item && item.guid) termBaseNameByGuid[String(item.guid)] = String(item.name || "");
    }
    termBaseLookupPending = false;
    termBaseLookupDone = true;
    if (!termPending || termPending.kind !== "context" || String(termPending.req) !== String(data.req)) {
      if (hits.some((hit) => hit && hit.type === "TB")) renderHits();
      return;
    }
    renderTermBases(items, data.selected || "");
    setTermStatus("选择术语库后点击添加。");
    return;
  }
  if (event.type === "term-pick-tb") {
    const items = Array.isArray(data.items) ? data.items : [];
    if (!items.length) { toast("没有可用的术语库"); return; }
    // A remembered library can be stale or the editor may not expose a way to
    // target it through quick-add. Never silently fall back to the primary TB;
    // let the user choose explicitly in the normal editor.
    toast(data.stale ? "上次的术语库已不可用，请重新选择" : "请选择要写入的术语库");
    openTermEditor();
    return;
  }
  if (event.type === "term-detail" || event.type === "term-entry") {
    const detailHit = tbDetailPending.get(String(data.req));
    if (detailHit) {
      tbDetailPending.delete(String(data.req));
      detailHit._tbDetailLoading = false;
      if (data.ok === false || data.err) detailHit._tbDetailError = String(data.err || "读取失败");
      else detailHit._tbDetail = data;
      if (selectHits()[state.selectedHit] === detailHit) renderHitDetail();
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
      clearPaneSelections();
      afterTermMutation();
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
      clearPaneSelections();
      afterTermMutation();
      toast("术语已写入 memoQ 术语库");
      refreshWorkspaceFromEngine();
    } else {
      setTermStatus(termAddErrorText(data.err, "memoQ 拒绝添加"), true);
      termPending = null;
    }
    return;
  }
  if (event.type === "term-quick-result") {
    if (data.ok) {
      afterTermMutation();
      refreshWorkspaceFromEngine();
      toast("术语已添加到 memoQ" + (data.tbName ? "：" + data.tbName : ""));
    } else {
      toast(termAddErrorText(data.err));
    }
    return;
  }
  if (event.type === "term-quick-err") {
    toast(termAddErrorText(data.err));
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
        afterTermMutation();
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

function jumpSelectTarget(target) {
  const idx = segments.findIndex((item) => Number(item.no) === Number(target));
  if (idx < 0) return false;
  jumpLockTarget = Number(target);
  jumpLockUntil = Infinity;
  selectSegment(target);
  // selectSegment normally sets state.current, but keep an invariant for the
  // virtual-row path where detail loading can race the first render.
  if (!segments[state.current] || Number(segments[state.current].no) !== Number(target)) {
    state.current = idx;
    renderSegmentList();
    renderEditor(segments[idx]);
    loadSegmentDetail(idx);
  }
  revealSegmentInList(target, "center");
  return true;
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
    // After switching documents, the bridge can briefly report only the first
    // 100-row window as `total`. Do not reject a real target against that stale
    // window; let Engine jump/fetch the target block, then grow the scaffold.
    documentRowTotal = Math.max(Number(documentRowTotal) || 0, target);
    if (filterIsActive && filterHits.indexOf(target) < 0) {
      toast(`第 ${target} 段不在当前筛选结果中，先清除筛选再跳行`);
      return;
    }
    if (virtualRowsEnabled) {
      if (target > segments.length) {
        // The initial total may be only the first bridge window. Grow the
        // scaffold to the requested row before loading its block; the real
        // document total can expand later when the grid settles.
        enableVirtualRows(target, segments.filter((item) => item && !item._virtual));
        documentRowTotal = Math.max(Number(documentRowTotal) || 0, target);
      }
      const targetSeg = segments.find((item) => Number(item.no) === target);
      if (!targetSeg || targetSeg._virtual) {
        await loadVirtualBlock(target).catch(() => {});
      }
      if (jumpSelectTarget(target)) {
        toast(`已定位到第 ${target} 段`);
        return;
      }
      // The block request may still be settling. Keep the target stable and
      // let the next snapshot unblock it instead of leaving the old row active.
      jumpLockTarget = target;
      jumpLockUntil = Date.now() + 10000;
      toast(`正在定位第 ${target} 段…`);
      return;
    }
    // Primary path: Engine loads the target window and returns the rows in the
    // same call. Applying that snapshot atomically avoids the stale-window race
    // where an old row (often row 1) replaced the target row.
    const jumped = await withTimeout(host.invokeEngineApi("jumpToRows", [target]), 12000).catch(() => null);
    const payload = jumped && jumped.ok ? jumped.value : null;
    if (payload && payload.ok && Array.isArray(payload.rows) && payload.rows.length) {
      documentRowTotal = Math.max(Number(documentRowTotal) || 0,
        Number(payload.total) || 0, target);
      const normalized = await host.sidecar.call("workspace.normalize", {
        rows: payload.rows,
        project: { name: "memoQ", file: "", languages: "", progress: null },
      }).catch(() => null);
      if (normalized && normalized.ok && normalized.result) {
        applySnapshot(normalized.result);
        updateDataSource();
        if (jumpSelectTarget(target)) {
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
      if (jumpSelectTarget(target)) {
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
    if (window.CSS && CSS.highlights) {
      CSS.highlights.delete("qa-focus");
      CSS.highlights.delete("qa-source-focus");
    }
  } catch (_) {}
  document.body.classList.remove("qa-focus-mode");
  document.querySelectorAll("#codePane .code-row.qa-focus, #codePane .code-row.qa-row, #codePane .b-target-line.qa-focus, #codePane .b-target-line.qa-row").forEach((row) => {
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
  const target = $("#codePane").querySelector(`.b-target-line[data-line="${Number(qaFocus.line)}"]`);
  if (!row && !target) return;
  $$("#codePane .code-row.current, #codePane .b-target-line.current").forEach((other) => other.classList.remove("current"));
  if (row) row.classList.add("current", "qa-focus");
  if (target) target.classList.add("current", "qa-focus");
  const source = row && row.querySelector(".source-text");
  const side = qaFocus.side === "source" ? "source" : (qaFocus.side === "target" ? "target" : "");
  const primary = side === "source" ? source : target;
  const secondary = side === "source" ? target : source;
  let ranges = primary ? rangesForQaMatch(primary, qaFocus.match) : [];
  let highlightName = side === "source" ? "qa-source-focus" : "qa-focus";
  if (!ranges.length && secondary) {
    // Missing number/term naturally has a range only on the source side. If the
    // preferred side has no match, keep the row visible and try the other side.
    ranges = rangesForQaMatch(secondary, qaFocus.match);
    highlightName = side === "source" ? "qa-focus" : "qa-source-focus";
  }
  document.body.classList.add("qa-focus-mode");
  if (window.CSS && CSS.highlights && typeof Highlight !== "undefined") {
    try {
      if (ranges.length) CSS.highlights.set(highlightName, new Highlight(...ranges));
    } catch (_) {}
  }
}

function focusQA(index) {
  const qaIssues = selectQaIssues();
  const q = index < qaIssues.length
    ? qaIssues[index]
    : quoteQaIssues[index - qaIssues.length];
  if (!q) return;
  const current = segments[state.current];
  if (!current) return;
  qaFocus = {
    no: Number(current.no),
    index: Number(index),
    line: Math.max(0, Number(q.line) || 0),
    match: String(q.match || ""),
    side: String(q.side || (q.ruleKey === "terms" || q.ruleKey === "digits" ? "source" : "")),
  };
  state.currentLine = qaFocus.line;
  applyQaFocus();
  const row = $("#codePane").querySelector(`.code-row[data-line="${qaFocus.line}"]`);
  const target = $("#codePane").querySelector(`.b-target-line[data-line="${qaFocus.line}"]`);
  const scrollTo = target || row;
  if (scrollTo) scrollTo.scrollIntoView({ block: "center", behavior: "smooth" });
  $("#statusNote").textContent = `QA · ${q.rule} · 第 ${current.no} 段`;
}

async function findQuoteOtherSide(issue) {
  const host = window.serapiHost;
  const seg = segments[state.current];
  if (!issue || !host || !host.invokeEngineApi || !seg) return;
  const forward = issue.direction !== "backward";
  const limit = 30;
  const startNo = forward
    ? Math.max(1, Number(seg.no) + 1)
    : Math.max(1, Number(seg.no) - limit);
  const start0 = startNo - 1;
  if (typeof toast === "function") toast(forward ? "向后查找引号…" : "向前查找引号…");
  try {
    const reply = await host.invokeEngineApi("windowRows", [start0, limit]);
    if (!reply || !reply.ok || !reply.value || !reply.value.ok
        || !Array.isArray(reply.value.rows) || !reply.value.rows.length) {
      toast(`${forward ? "向后" : "向前"} ${limit} 段没有找到另一头`);
      return;
    }
    const normalized = await host.sidecar.call("workspace.normalize", {
      rows: reply.value.rows,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    }).catch(() => null);
    const rows = normalized && normalized.ok && normalized.result
      ? (normalized.result.segments || []) : [];
    if (!rows.length) {
      toast(`${forward ? "向后" : "向前"} ${limit} 段没有找到另一头`);
      return;
    }
    const ordered = rows.slice().sort((a, b) => Number(a.no) - Number(b.no));
    if (!forward) ordered.reverse();
    let found = null;
    for (const row of ordered) {
      if (!row || row._virtual) continue;
      const lines = Array.isArray(row.tgtLines) ? row.tgtLines : [];
      const lineOrder = forward ? lines.map((_, i) => i) : lines.map((_, i) => i).reverse();
      for (const lineIndex of lineOrder) {
        const text = String(lines[lineIndex] || "");
        const at = forward ? text.indexOf(issue.expected) : text.lastIndexOf(issue.expected);
        if (at >= 0) {
          found = { row, line: lineIndex, at };
          break;
        }
      }
      if (found) break;
    }
    if (!found) {
      toast(`${forward ? "向后" : "向前"} ${limit} 段没有找到另一头`);
      return;
    }
    const targetNo = Number(found.row.no);
    jumpLockTarget = targetNo;
    jumpLockUntil = Infinity;
    if (virtualRowsEnabled) await loadVirtualBlock(targetNo).catch(() => {});
    else if (!segments.some((item) => Number(item.no) === targetNo)) {
      await applySegmentWindow(targetNo - 1, targetNo).catch(() => {});
    }
    if (jumpSelectTarget(targetNo)) {
      requestAnimationFrame(() => {
        focusTargetLine(found.line, false);
        revealCodeRow(document.querySelector(`#codePane .code-row[data-line="${found.line}"]`));
      });
      toast(`找到候选：第 ${targetNo} 段 ${issue.expected}（仅定位，未自动配对）`);
    } else {
      toast(`候选在第 ${targetNo} 段，但段列表尚未加载`);
    }
  } catch (err) {
    toast("查找另一头失败：" + String((err && err.message) || err).slice(0, 100));
  }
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

function qaIssuesFromLint(result) {
  return (result && result.warnings || []).map((w) => ({
    severity: ["digits", "terms", "tags"].includes(w.rule) ? "error" : "warn",
    rule: w.label || w.rule || "",
    ruleKey: w.rule || "",
    msg: w.message || "",
    line: Math.max(0, Number(w.line) || 0),
    match: String(w.match || ""),
    side: String(w.side || ""),
    number: String(w.number || ""),
    sourceTerm: String(w.sourceTerm || ""),
    targetTerm: String(w.targetTerm || ""),
    lineText: String(w.lineText || ""),
    tagLabel: w.tagLabel || w.tagValue || "",
    tagNo: w.tagNo || "",
    tagMissing: !!w.tagMissing,
  }));
}

function qaTermsFromHits() {
  return (Array.isArray(hits) ? hits : [])
    .filter((hit) => hit && hit.type === "TB" && hit.src && hit.tgt)
    .map((hit) => ({ source: String(hit.src), target: String(hit.tgt) }));
}

function scheduleLiveQaLint(seg, delay) {
  if (!seg || !seg.key || workspaceSource !== "engine-listRows") return;
  clearTimeout(qaLintTimer);
  const key = String(seg.key);
  const generation = qaGate.begin("qa");
  qaLintTimer = setTimeout(async () => {
    if (!qaGate.isCurrent("qa", generation)) return;
    const live = segments[state.current];
    if (!live || String(live.key) !== key) return;
    const host = window.serapiHost;
    if (!host || !host.lintEngine) return;
    try {
      const config = await ensureQaConfig();
      const projectQa = tagProfileSettings || {};
      const lint = await host.lintEngine({
        rules: config.rules,
        options: config.options,
        source: canonicalizeTagTokens(sourceTokensFromRuns(live)),
        target: canonicalizeTagTokens(buildTargetTokensFromDom()),
        terms: qaTermsFromHits(),
        lineLimit: Number(projectQa.lineLimit) || 0,
        rowLimit: Number(projectQa.rowLimit) || 0,
        maxLines: Number(projectQa.maxLines) || 0,
        compareSourceLines: !!projectQa.compareSourceLines,
        compareSourceMaxLine: !!projectQa.compareSourceMaxLine,
        weighted: projectQa.weighted !== false,
      });
      if (!qaGate.isCurrent("qa", generation)) return;
      if (lint && lint.ok && lint.result && lint.result.ok) {
        qaIssues = qaIssuesFromLint(lint.result);
        live.qa = selectQaIssues().length;
        renderQA();
      }
    } catch (_) {}
  }, Math.max(0, Number(delay) || 320));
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

function hitsCacheKeyFor(seg) {
  return String(seg && (seg.key || seg.no) || "") + ":"
    + String(seg && seg.src || "").length + ":" + hitsEpoch;
}

function scheduleHitsRefresh(seg, reason, delay) {
  if (!seg) return;
  const index = segments.indexOf(seg);
  if (index < 0) return;
  const timerKey = String(seg.key || seg.no);
  clearTimeout(hitsRefreshTimers.get(timerKey));
  hitsRefreshTimers.set(timerKey, setTimeout(() => {
    hitsRefreshTimers.delete(timerKey);
    if (segments[index] !== seg || state.current !== index) return;
    // Keep the old hits visible while the fresh request is in flight, but drop
    // the Engine's raw-hit cache for this row: external TB edits and memoQ's
    // recomputed TM rates must be visible on the next selection.
    loadHitsForSegment(seg, index, { background: true, force: true, invalidate: true }).catch(() => {});
  }, Math.max(0, Number(delay) || 0)));
}

// Explicit local actions invalidate only the current row. Term mutations bump
// the epoch and invalidate every cached hit row, but still refresh only the
// focused row; other rows revalidate when the translator switches back.
function refreshHitsAfterAction(seg, reason, delay) {
  if (!seg) return;
  const key = hitsCacheKeyFor(seg);
  const entry = hitsCache.get(key);
  if (entry) entry.at = 0;
  const index = segments.indexOf(seg);
  if (index >= 0 && state.current === index) scheduleHitsRefresh(seg, reason, delay === undefined ? 120 : delay);
}

function afterTermMutation() {
  hitsEpoch += 1;
  hitsGate.cancel("hits");
  hitsLoadingKey = "";
  hitsCache.clear();
  hitsBridgeDirty = true;
  // Remove old rows immediately: while the fresh request is in flight the user
  // must not be able to insert a pre-mutation hit.
  hits = [];
  hitsLoading = true;
  state.selectedHit = 0;
  renderHits();
  for (const timer of hitsRefreshTimers.values()) clearTimeout(timer);
  hitsRefreshTimers.clear();
  // Do not capture the segment object here: term handlers call
  // refreshWorkspaceFromEngine() immediately afterwards, replacing segments
  // with fresh objects. Refresh whatever row is current when the timer fires.
  clearTimeout(afterTermMutation.timer);
  // The bridge also caches raw row hits for 60s. A term mutation must clear
  // that cache before the next request, otherwise the UI stays stale for up to
  // a minute even though the workspace cache was invalidated.
  try {
    const clear = window.serapiHost && window.serapiHost.invokeEngineApi
      ? window.serapiHost.invokeEngineApi("invalidateHits", [])
      : null;
    if (clear && clear.catch) clear.catch(() => {});
  } catch (_) {}
  afterTermMutation.timer = setTimeout(() => {
    const live = segments[state.current];
    if (!live) return;
    loadHitsForSegment(live, state.current, { background: false, force: true }).catch(() => {});
  }, 120);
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
  const force = !!(options && options.force);
  const invalidate = !!(options && options.invalidate);
  const cacheKey = hitsCacheKeyFor(seg);
  const cached = hitsCache.get(cacheKey);
  const preserveSelectedKey = state.selectedHitKey;
  if (cached && !force && Date.now() - cached.at < HITS_CACHE_TTL_MS && !background) {
    hits = cached.hits;
    hitsLoading = false;
    hitsError = "";
    if (hitsLoadingKey === cacheKey) hitsLoadingKey = "";
    restoreSelectedHit(preserveSelectedKey);
    renderHits();
    scheduleTermHighlights();
    if (segments[state.current] === seg) scheduleLiveQaLint(seg, 0);
    scheduleHitsAutoRefresh(seg, index, cacheKey);
    // Show cached TM/TB immediately, then always revalidate on selection.
    // Native memoQ re-queries the active row when the cursor moves; a 60s
    // cache with a 5s gate made writes/term edits look stale for too long.
    scheduleHitsRefresh(seg, "switch", 150);
    return;
  }
  if (hitsLoadingKey === cacheKey) return;
  const generation = hitsGate.begin("hits");
  hitsLoadingKey = cacheKey;
  if (!background) {
    hitsError = "";
    const hasRows = hits.length > 0;
    hitsLoading = !hasRows;
    // Stale-while-revalidate: keep the current rows visible while a foreground
    // refresh is in flight. Only a truly empty row shows the loading skeleton.
    if (!hasRows) renderHits();
  }
  try {
    // A term mutation invalidates the Engine-side raw hit cache too. Do this
    // before the next fetch so switching to an adjacent row cannot resurrect
    // the pre-mutation entries from its 60s cache.
    if (hitsBridgeDirty) {
      try {
        await host.invokeEngineApi("invalidateHits", []);
        hitsBridgeDirty = false;
      } catch (_) {}
    }
    if (invalidate || force || !background) {
      try { await host.invokeEngineApi("invalidateHits", [seg.no]); } catch (_) {}
    }
    // Hits are fetched by rowId; never activate the Engine row just to read
    // TM/TB. Activation can flash the host and rewrite row status in memoQ.
    const started = await host.invokeEngineApi("tmHitsReq", [seg.no]);
    if (!started || !started.ok) throw new Error("记忆与术语请求失败");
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
        if (status === "error" || status === "failed") throw new Error("记忆与术语读取失败");
      }
    }
    if (!raw) throw new Error("记忆与术语读取超时");
    const normalized = await host.sidecar.call("workspace.normalize_hits", { raw });
    if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) {
      throw new Error("记忆与术语格式无效");
    }
    if (!hitsGate.isCurrent("hits", generation)
        || segments[index] !== seg || state.current !== index) return;
    const nextHits = normalized.result.hits || [];
    const arHit = buildAutoreplaceHit(seg, nextHits);
    if (arHit) nextHits.unshift(arHit);
    while (hitsCache.size >= HITS_CACHE_LIMIT) hitsCache.delete(hitsCache.keys().next().value);
    hitsCache.set(cacheKey, { hits: nextHits, at: Date.now(), refreshing: false });
    hitsError = "";
    if (segments[index] === seg && state.current === index) scheduleHitsAutoRefresh(seg, index, cacheKey);
    if (!background) {
      hits = nextHits;
      hitsLoading = false;
      restoreSelectedHit(preserveSelectedKey);
      renderHits();
      scheduleTermHighlights();
      scheduleLiveQaLint(seg, 0);
    } else if (segments[index] === seg && state.current === index) {
      hits = nextHits;
      hitsLoading = false;
      restoreSelectedHit(preserveSelectedKey);
      renderHits();
      scheduleTermHighlights();
      scheduleLiveQaLint(seg, 0);
    }
  } catch (err) {
    const entry = hitsCache.get(cacheKey);
    if (entry) entry.refreshing = false;
    hitsError = String(err && err.message || err || "记忆与术语读取失败").slice(0, 160);
    hitsLoading = false;
    if (!background && segments[index] === seg && state.current === index) renderHits();
  } finally {
    if (hitsLoadingKey === cacheKey) hitsLoadingKey = "";
    if (hitsGate.isCurrent("hits", generation)) {
      hitsLoading = false;
      if (!background && segments[index] === seg && state.current === index) renderHits();
    }
  }
}

function applyPreviewContext(rows) {
  if (!Array.isArray(rows)) return;
  for (const row of rows) {
    if (!row || !Number.isFinite(Number(row.rowNo))) continue;
    if (Number(row.rowNo) > segments.length) continue;
    previewRows[Number(row.rowNo)] = row;
    const seg = segments.find((item) => Number(item.no) === Number(row.rowNo));
    if (!seg) continue;
    if (row.maxLen) seg.maxLen = Number(row.maxLen) || 0;
    if (row.speaker) seg.speaker = String(row.speaker);
    if (Array.isArray(row.previewTextLines)) seg.previewTextLines = row.previewTextLines;
  }
  renderSegmentInfoExtras();
  if (segments[state.current]) renderContext();
}

const contextGate = window.SerapiAsyncCore.createGate();

async function loadContextForSegment(seg, index) {
  if (workspaceSource !== "engine-listRows") return;
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) return;
  const generation = contextGate.begin("context");
  try {
    const docKey = String(currentDocumentUrl || "current-document");
    const force = !previewContextDoc || previewContextDoc !== docKey;
    if (force) {
      previewContextDoc = docKey;
      previewRows = {};
      for (const item of segments) {
        if (item && !item._virtual) item.previewTextLines = [];
      }
    }
    const started = await host.invokeEngineApi("previewContextReq", [force]);
    if (!contextGate.isCurrent("context", generation) || segments[index] !== seg) return;
    if (started && started.ok && started.value && Array.isArray(started.value.rows)) {
      applyPreviewContext(started.value.rows);
    }
    // The first preview request can be issued while the Engine page is still
    // settling; its push event may arrive before the workspace listener is
    // installed. Retry once from the bridge cache so the first segment's info
    // is visible without forcing the user to switch away and back.
    if (!previewRows[Number(seg.no)] && !seg._previewRetry) {
      seg._previewRetry = true;
      setTimeout(() => {
        if (segments[state.current] === seg) loadContextForSegment(seg, index).catch(() => {});
      }, 700);
    }
  } catch (_) {}
}

function applySegmentInfo(data) {
  if (!data || data.ok === false) return;
  const rowNo = Number(data.rowNo);
  const seg = segments.find((item) => Number(item.no) === rowNo);
  if (!seg) return;
  if (data.speaker) seg.speaker = String(data.speaker);
  if (segments[state.current] !== seg) return;
  renderContext();
  renderSegmentInfoExtras();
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
  section.hidden = !uiConfig.show_dict_card;
}

async function lookupSelectedWord(word) {
  if (!uiConfig.show_dict_card) return;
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
  segmentDetailCache.delete(String(seg.key));
  try {
    const rejected = await host.invokeEngineApi("rejectSegment", [seg.no]);
    if (!rejected || !rejected.ok || !rejected.value || !rejected.value.ok) {
      toast("拒绝失败：" + ((rejected && (rejected.value && rejected.value.err || rejected.error)) || "unknown"));
      return;
    }
    pendingRowStatus.set(String(seg.key), { status: "rejected", until: Date.now() + 8000 });
    seg.status = "rejected";
    noteFilterStatusChange(seg.no, "rejected", true);
    refreshHitsAfterAction(seg, "reject", 120);
    seg._dirty = false;
    seg._userEdited = false;
    renderSegmentList();
    const live = segments[state.current];
    if (live && String(live.key) === String(seg.key)) renderEditor(seg);
    $("#statusNote").textContent = `第 ${seg.no} 段 · 已拒绝`;
    toast("已拒绝当前段");
    refreshNativeProgress(true).catch(() => {});
    // memoQ WebTrans advances after a successful reject; mirror that behavior.
    const nextAfterReject = adjacentVisibleSegment(1);
    if (nextAfterReject) selectSegment(nextAfterReject.no, "auto-advance");
    // Nudge the native row so its badge/state is re-read after the server action.
    setTimeout(() => {
      try {
        host.invokeEngineApi("refreshRowCacheByRow", [seg.no]).catch(() => {});
        host.invokeEngineApi("activateRow", [seg.no]).catch(() => {});
      } catch (_) {}
    }, 260);
  } catch (err) {
    toast("拒绝失败：" + String(err && err.message || err));
  }
}

function initEditorActions() {
  const group = document.querySelector("#editorActions");
  if (!group || group.dataset.bound) return;
  group.dataset.bound = "1";
  const tip = document.createElement("div");
  tip.className = "action-tooltip";
  tip.id = "editorActionTooltip";
  tip.hidden = true;
  document.body.appendChild(tip);
  let tipTimer = 0;
  let tipButton = null;
  const hideTip = () => {
    clearTimeout(tipTimer);
    tip.hidden = true;
    tipButton = null;
  };
  const placeTip = (button) => {
    const rect = button.getBoundingClientRect();
    tip.hidden = false;
    const box = tip.getBoundingClientRect();
    let left = rect.right - box.width;
    left = Math.max(8, Math.min(window.innerWidth - box.width - 8, left));
    let top = rect.bottom + 8;
    if (top + box.height > window.innerHeight - 8) top = rect.top - box.height - 8;
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(Math.max(8, top))}px`;
  };
  const showTip = (button) => {
    if (!button || !button.dataset.label) return;
    const keys = String(button.dataset.keys || "").split("|").filter(Boolean);
    tip.innerHTML = `<b>${esc(button.dataset.label)}</b>`
      + (keys.length ? `<span class="tip-keys">按 ${keys.map((key) => `<kbd>${esc(key)}</kbd>`).join("")}</span>` : "");
    tipButton = button;
    placeTip(button);
  };
  const scheduleTip = (button) => {
    clearTimeout(tipTimer);
    if (tipButton === button && !tip.hidden) return;
    tipTimer = setTimeout(() => showTip(button), 350);
  };
  group.querySelectorAll(".editor-action").forEach((button) => {
    button.addEventListener("pointerenter", () => scheduleTip(button));
    button.addEventListener("pointerleave", hideTip);
    button.addEventListener("focus", () => scheduleTip(button));
    button.addEventListener("blur", hideTip);
  });
  group.addEventListener("mousedown", (event) => {
    // Keep the editor selection/caret in place while clicking a toolbar action.
    if (event.target.closest(".editor-action")) event.preventDefault();
  });
  group.addEventListener("click", (event) => {
    const button = event.target.closest(".editor-action");
    if (!button) return;
    hideTip();
    const action = button.dataset.act;
    if (action === "confirm") saveCurrentSegment(true);
    else if (action === "save") saveCurrentSegment(false);
    else if (action === "copy-source") copySourceToTarget();
    else if (action === "term") openTermEditor();
    else if (action === "quick-term") quickAddTerm();
    else if (action === "next-tag") insertNextTag();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") hideTip(); });
  window.addEventListener("scroll", hideTip, true);
  window.addEventListener("resize", hideTip);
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

function hydrateTargetTagTokens(tokens, seg) {
  const sourceTags = [];
  for (const line of runsFor(seg, "src")) {
    for (const run of line) {
      if (run && run.t === "tag" && run.token) sourceTags.push(run.token);
    }
  }
  const displayOf = (token) => tagDisplayValue(token);
  const used = new Set();
  for (const token of Array.isArray(tokens) ? tokens : []) {
    if (!token || token.t !== "tag") continue;
    const attrs = token.attrs;
    const attrsComplete = !!(attrs && attrs.name
      && Array.isArray(attrs.attributes) && attrs.attributes.length);
    if (attrsComplete) continue;
    const display = displayOf(token);
    let src = sourceTags.find((candidate) => (
      !used.has(candidate)
      && String(candidate.name || "") === String(token.name || "")
      && display && displayOf(candidate) === display
    ));
    // Older broken writes can leave a bare .rxt with no display at all.
    // Recover by pairing the remaining target tags with unused source tags in
    // order; the caller still sees exactly the source symbols memoQ needs.
    if (!src && !display) {
      src = sourceTags.find((candidate) => (
        !used.has(candidate) && String(candidate.name || "") === String(token.name || "")
      ));
    }
    if (!src) continue;
    used.add(src);
    // The DOM may only carry the flat source tag fields. Give the write path
    // the canonical attrs/raw symbol so memoQ does not receive a bare .rxt.
    token.raw = src;
    token.attrs = {
      name: src.name,
      type: src.type,
      displayText: displayOf(src),
      attributes: Array.isArray(src.attributes) ? src.attributes : [],
    };
  }
  return canonicalizeTagTokens(tokens);
}

function missingTagAttrs(tokens) {
  for (const token of Array.isArray(tokens) ? tokens : []) {
    if (token && token.t === "tag" && !token.attrs) return token;
  }
  return null;
}

function writeFailureText(failure) {
  const normalized = (typeof window !== "undefined" && window.SerapiErrorCore)
    ? window.SerapiErrorCore.normalize(failure, "write-failed")
    : { message: String(failure && (failure.err || failure.error || failure.detail || failure.message) || "") };
  const raw = String(normalized.message || "").trim();
  if (!raw) return "服务端未返回原因";
  if (/缺少\s*attrs|tag.*attrs|attrs.*tag/i.test(raw)) {
    return "Tag 缺少可写回的元数据，请等段详情加载后重试";
  }
  return raw.slice(0, 180);
}

async function saveCurrentSegment(confirm) {
  if (workspaceSource !== "engine-listRows") {
    toast("当前是合成快照，不能写回 memoQ");
    return;
  }
  const host = window.serapiHost;
  const seg = segments[state.current];
  if (!host || !seg || !seg.key) return;
  segmentDetailCache.delete(String(seg.key));
  const targetEls = Array.from(document.querySelectorAll("#codePane .target-text"));
  const tgtLines = targetEls.map((el) => String(el.textContent || ""));
  const tokens = hydrateTargetTagTokens(buildTargetTokensFromDom(), seg);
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
      // A row snapshot can still lose tag attrs when segment detail is absent.
      // Engine cannot reconstruct such a tag; stop before the write and keep
      // the draft instead of showing an opaque "unknown" failure.
      if (missingTagAttrs(tokens)) {
        toast("写回译文失败：Tag 缺少可写回的元数据，请等段详情加载后重试（草稿已保留）");
        $("#statusNote").textContent = "写回未发送 · Tag 元数据不完整 · 草稿已保留";
        return;
      }
      // P0-01: write by the selected rowId. If the Engine view is stale or
      // unmounted, bridge/segment_api fetches just that row and uses a direct
      // PUT; it never writes the active view or polls/scrolls Engine.
      const write = await host.invokeEngineApi("writeSegment", [tokens, seg.key]);
      if (!write || !write.ok || !write.value || !write.value.ok) {
        const failure = write && (write.value && write.value.err || write.error);
        const reason = writeFailureText(failure);
        toast(i18nText("workspace.toast.write_failed", { reason }, reason));
        $("#statusNote").textContent = `写回译文失败：${reason} · 草稿已保留`;
        return;
      }
      const returnedSymbols = write.value && write.value.targetSymbols;
      if (Array.isArray(returnedSymbols) && (returnedSymbols.length || write.value.direct === true)) {
        const expectedKeys = canonicalTagKeys(tokens);
        const actualKeys = symbolTagKeys(returnedSymbols);
        if (JSON.stringify(expectedKeys) !== JSON.stringify(actualKeys)) {
          toast("写回后的 Tag 与服务端返回不一致（草稿已保留，请重试）");
          $("#statusNote").textContent = "写回后 Tag 校验失败 · 草稿已保留";
          return;
        }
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
        const failure = confirmed && (confirmed.value && confirmed.value.err || confirmed.error);
        toast(`译文已保存，但确认句段失败：${writeFailureText(failure)}（草稿已保留）`);
        $("#statusNote").textContent = "译文已保存 · 确认句段失败 · 草稿已保留";
        return;
      }
      const confirmedRowId = String(confirmed.value.rowId || "");
      if (confirmedRowId && confirmedRowId !== String(seg.key)) {
        toast(`确认行不一致（写入 ${seg.key}，确认 ${confirmedRowId}），请重试`);
        return;
      }
      // The Engine row cache can still hold the pre-confirm meta status even
      // after the action result. Refresh this exact row (rowNo, not rowId) so
      // the next readback cannot show the old "edited" value.
      host.invokeEngineApi("refreshRowCacheByRow", [seg.no]).catch(() => {});
      traceStatusSources(seg);
      // confirmSegment returns "pending"; the real status arrives through a
      // bridge row-action-result event. Keep the optimistic state briefly and
      // suppress list refreshes that would race the native action.
      pendingRowStatus.set(String(seg.key), { status: "confirmed", until: Date.now() + 20000 });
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
    noteFilterStatusChange(seg.no, seg.status, true);
    refreshHitsAfterAction(seg, "write", 120);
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
    // The user may have changed the active row while write/confirm was in
    // flight. Never push the completed row's content back into a different
    // editor; only update the editor if it still belongs to this row.
    const live = segments[state.current];
    if (live && String(live.key) === String(seg.key)) renderEditor(seg);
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
      // The confirm request is accepted above; do not hold input for the
      // autosave/status window. Move to the next row on the next task and let
      // the watchdog/status refresh settle the confirmed row in the background.
      setTimeout(() => {
        const current = segments[state.current];
        if (!current || Number(current.no) !== Number(confirmedNo)) return;
        if (current._userEdited) return;
        const start = segments.findIndex((item) => Number(item.no) === Number(confirmedNo));
        const next = nextVisibleSegmentFrom(start);
        if (next) {
          selectSegment(next.no, "auto-advance");
          toast(`已提交第 ${confirmedNo} 段确认，跳到第 ${next.no} 段`);
        }
      }, 0);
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
    const reply = await host.invokeEngineApi("concordanceReq", [
      req, text, concordanceState.direction,
    ]);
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
  const pairInfo = f3PairInfo(tokens, "conc");
  let out = "";
  tokens.forEach((tk, index) => {
    if (!tk) return;
    let content = "";
    if (tk.t === "newline") content = "<br>";
    else if (tk.t === "text") content = concordanceHighlightHtml(tk.v || "", query);
    else if (tk.t === "tag") {
      const run = {
        t: "tag",
        name: String(tk.name || (tk.attrs && tk.attrs.name) || ""),
        label: String((tk.display && tk.display.text) || tk.display || tk.name || ""),
        token: Object.assign({ t: "tag" }, tk, { t: "tag" }),
      };
      content = renderTagPill(run, tagRuleFor(run.token), pairInfo.get(tk), true);
    }
    if (content) out += `<span class="f3-token" data-token-index="${index}">${content}</span>`;
  });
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
  const tmFile = String(item.doc || item.res || "").trim() || "—";
  detail.innerHTML = `<div class="cd-top"><span class="cd-kind">翻译记忆</span><span class="cd-file">${esc(tmFile)}</span></div>
    <div class="cd-block"><div class="cd-block-head"><b>原文</b><span>${esc(item.langSrc || "源语言")}</span></div><div class="cd-copy" data-conc-side="src" data-token-root="conc-src">${src || '<span class="rail-empty">（空）</span>'}</div></div>
    <div class="cd-block"><div class="cd-block-head"><b>译文</b><span>${esc(item.langTgt || "目标语言")}</span></div><div class="cd-copy" data-conc-side="tgt" data-token-root="conc-tgt">${tgt || '<span class="rail-empty">（空）</span>'}</div></div>
    <div class="cd-meta-grid">
      <div><span>编辑者</span><b>${esc(author)}</b></div>
      <div><span>编辑时间</span><b>${esc(when)}</b></div>
      <div><span>项目</span><b>${esc(project)}</b></div>
      <div><span>TM 来源</span><b>${esc(tmFile)}</b></div>
    </div>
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
  if (typeof data.text === "string" && data.text.trim()) concordanceState.query = data.text.trim();
  const total = Number(data && data.total || items.length);
  concordanceState.items = items;
  concordanceState.selected = 0;
  if (status) status.textContent = items.length ? `共 ${total} 条语词检索结果` : "没有匹配的翻译记忆片段";
  if (count) count.textContent = String(total);
  const queryLabel = document.querySelector("#concordanceQueryLabel");
  if (queryLabel && concordanceState.query) queryLabel.textContent = concordanceState.query;
  if (!list) return;
  if (!items.length) {
    list.innerHTML = `<div class="empty-state compact concordance-empty">
      <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <b>没有匹配的翻译记忆片段</b>
      <span>可以从缩短关键词、切换方向或清空检索开始。</span>
      <div class="empty-actions">
        <button class="ghost-btn" type="button" data-concordance-empty="shorten">缩短关键词</button>
        <button class="ghost-btn" type="button" data-concordance-empty="direction">切换方向</button>
        <button class="text-btn" type="button" data-concordance-empty="clear">清空检索</button>
      </div></div>`;
    list.querySelectorAll("[data-concordance-empty]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.concordanceEmpty;
        const input = document.querySelector("#concordanceQuery");
        if (action === "shorten") {
          const current = String((input && input.value) || concordanceState.query || "").trim();
          if (current.length > 1) {
            if (input) input.value = current.slice(0, -1);
            runConcordance();
          } else if (input) {
            input.focus();
          }
        } else if (action === "direction") {
          setConcordanceDirection(concordanceState.direction === "source" ? "target" : "source");
          runConcordance();
        } else if (action === "clear") {
          concordanceState.query = "";
          if (input) { input.value = ""; input.focus(); }
          const label = document.querySelector("#concordanceQueryLabel");
          if (label) label.textContent = "—";
          const status = document.querySelector("#concordanceStatus");
          if (status) status.textContent = "输入关键词后按 Enter 检索。";
          const count = document.querySelector("#concordanceCount");
          if (count) count.textContent = "0";
          list.innerHTML = '<div class="rail-empty">选择左侧结果查看完整上下文</div>';
          renderConcordanceDetail();
        }
      });
    });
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
  const selected = selectedTokensFromRoot(
    document.querySelector('#concordanceDetail [data-conc-side="tgt"]'),
    item.tgtTokens,
  );
  const tokens = fragmentOnly
    ? selected
    : (Array.isArray(item.tgtTokens) && item.tgtTokens.length ? item.tgtTokens : null);
  if (tokens && tokens.length) {
    const seg = segments[state.current];
    if (!seg) { toast("没有当前段"); return; }
    const mapped = mapFragmentTokensToSource(seg, tokens);
    closeConcordance();
    const inserted = (!fragmentOnly && wholeInsertMode() === "replace")
      ? insertWholeTokensAtTarget(mapped.tokens)
      : insertTokenFragmentAtTarget(mapped.tokens);
    if (!inserted) { toast("请先点进译文行"); return; }
    toast(mapped.dropped
      ? `已插入${fragmentOnly ? "选中片段" : "整条"}（跳过 ${mapped.dropped} 个原文没有的 Tag）`
      : `已插入${fragmentOnly ? "选中片段" : "整条"}`);
    return;
  }
  const fragment = concordanceFragment();
  if (fragmentOnly && !fragment) { toast("先在检索结果里选中一个片段"); return; }
  const text = fragment || String(item.tgt || "");
  if (!text) { toast("该结果没有可插入译文"); return; }
  closeConcordance();
  const inserted = (!fragmentOnly && wholeInsertMode() === "replace")
    ? insertWholeTextAtTarget(text)
    : insertTextAtTarget(text);
  if (!inserted) { toast("请先点进译文行"); return; }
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
    imported = normalizeImportedAssets(JSON.parse(text));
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
    toast("个人词库保存失败：本地存储空间不足");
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
  const allEntries = sanitizeAssetEntries();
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
  try { localStorage.setItem(TAG_RULES_KEY, window.SerapiPersistenceCore.serializeTagRules(next)); } catch (_) {}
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
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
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
  document.querySelector("#switchDocBtn")?.addEventListener("click", requestSwitchDocument);
  document.querySelector("#switchDocCancel")?.addEventListener("click", closeSwitchDocDialog);
  document.querySelector("#switchDocSave")?.addEventListener("click", () => {
    if (document.querySelector("#switchDocRemember")?.checked) rememberSwitchDocChoice("save");
    closeSwitchDocDialog();
    performSwitchDocument("save");
  });
  document.querySelector("#switchDocDiscard")?.addEventListener("click", () => {
    if (document.querySelector("#switchDocRemember")?.checked) rememberSwitchDocChoice("discard");
    closeSwitchDocDialog();
    performSwitchDocument("discard");
  });
  document.querySelector("#switchDocOverlay")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeSwitchDocDialog();
  });
  document.querySelector("#taskPickerClose")?.addEventListener("click", closeTaskPicker);
  document.querySelector("#taskPickerNative")?.addEventListener("click", openNativeTaskList);
  document.querySelector("#taskPickerOverlay")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeTaskPicker();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !document.querySelector("#taskPickerOverlay")?.hidden) {
      event.preventDefault();
      closeTaskPicker();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !document.querySelector("#switchDocOverlay")?.hidden) {
      event.preventDefault();
      closeSwitchDocDialog();
    }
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
function statusRank(status) { return STATUS_RANK[normalizeStatus(status)] ?? 0; }
function pendingStatusProtects(pending, incoming) {
  if (!pending || !pending.status || Date.now() >= pending.until) return false;
  const inRank = statusRank(incoming);
  const pendingRank = statusRank(pending.status);
  // Same-rank terminals are distinct (edited vs rejected). Keep the local
  // action until its pending window closes instead of letting a stale read
  // flip rejected -> edited or confirmed -> rejected.
  return inRank < pendingRank
    || (inRank === pendingRank && normalizeStatus(incoming) !== normalizeStatus(pending.status));
}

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
  // A confirm accepted by memoQ can sit in partiallyEdited for many seconds.
  // Do not issue a second confirm while the optimistic/pending window is
  // active: duplicate confirms are what made the status jump between
  // confirmed and edited (and produced the "确认未生效" toast).
  const pending = pendingRowStatus.get(key);
  if (pending && Date.now() < pending.until) {
    state.timer = setTimeout(() => runConfirmWatchdog(state),
      Math.min(2000, Math.max(250, pending.until - Date.now())));
    return;
  }
  try {
    let status = "";
    const meta = await host.invokeEngineApi("rowStatuses", [[seg.key]]).catch(() => null);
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
      // Native autosave can arrive after the confirm response. Observe a few
      // short windows; if a later read regresses, confirm again.
      if ((state.stableChecks || 0) < 4) {
        state.stableChecks = (state.stableChecks || 0) + 1;
        state.timer = setTimeout(() => runConfirmWatchdog(state), 1000);
        return;
      }
      clearConfirmWatchdog(key);
      return;
    }
    // An edited row after an accepted confirm is usually the Engine's late
    // autosave, not a content change (the target is often unavailable from a
    // readSegment in a virtual row). Re-confirm the same row a bounded number
    // of times; never touch the editor or local draft.
    if (state.attempt >= 2) {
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
    noteFilterStatusChange(seg.no, "confirmed", true);
    renderSegmentList();
    if (segments[state.current] === seg) renderEditor(seg);
    $("#statusNote").textContent = `第 ${seg.no} 段 · 已重新确认`;
    state.stableChecks = 0;
    state.timer = setTimeout(() => runConfirmWatchdog(state), 500);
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
  // Start checking as soon as the confirm response settles instead of waiting
  // through the whole autosave window; a transient edited must be re-confirmed
  // before the user checks the web editor. A second pass still covers the
  // late Engine autosave.
  // Let the bridge's own accepted-confirm poll settle first; the pending guard
  // above then prevents a duplicate confirm while the native job is running.
  state.timer = setTimeout(() => runConfirmWatchdog(state), 3000);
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

async function refreshWorkspaceFromEngineInner(force = false, preloaded = null) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar || engineRefreshInFlight || jumpBusy) return false;
  if (Date.now() < engineRefreshQuietUntil) return false;
  const activeEditing = segments[state.current];
  const epoch = workspaceEpoch;
  const activeKey = segments[state.current] ? segments[state.current].key : "";
  engineRefreshInFlight = true;
  try {
    let info = null;
    if (preloaded && preloaded.docUrl) info = { engineUrl: preloaded.docUrl };
    else {
      try { info = await host.info(); } catch (_) {}
    }
    const docUrl = String((info && info.engineUrl) || "");
    const docChanged = !!docUrl && docUrl !== currentDocumentUrl;
    // A dirty row belongs to the previous document. Once the Engine has
    // navigated, the periodic/auto refresh must be allowed to install the new
    // document; otherwise the workspace keeps the old rows until a manual click.
    if (!force && !docChanged && activeEditing
        && (activeEditing._userEdited || activeEditing._dirty)) return false;
    if (docChanged) {
      // Native/task-page navigation bypasses the switch dialog. Persist the
      // previous document's dirty row before its DOM is replaced, and cancel
      // the debounced timer so it cannot write new-document text into the old
      // draft slot.
      if (activeEditing && (activeEditing._dirty || activeEditing._userEdited)) {
        clearTimeout(draftTimers.get(activeEditing.key));
        draftTimers.delete(activeEditing.key);
        saveDraft(activeEditing, draftLinesFromDom(), buildTargetTokensFromDom());
      }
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
      virtualBlockLoadedAt.clear();
      virtualBlockStale.clear();
      segmentDetailCache.clear();
      segmentDetailInFlight.clear();
      previewRows = {};
      previewContextDoc = "";
      similarDetailOpen = false;
      scheduleSimilarRefresh(180);
      resetDocumentFilterForDocumentChange();
      for (const timer of statusVerifyTimers.values()) clearTimeout(timer);
      statusVerifyTimers.clear();
    }
    // 原生状态过滤只改 memoQ 的视图：过滤期间 listRows 的 total 是命中数而不是
    // 文档总段数。工作区列表由 filterHits 驱动，暂停整文档刷新，绝不拿命中数
    // 覆盖文档总段数/骨架。
    if (filterNativeStatusActive || filterNativeStatusBusy) return false;
    const listed = (preloaded && Array.isArray(preloaded.rows))
      ? { ok: true, value: { ok: true, rows: preloaded.rows, total: preloaded.total } }
      : await host.invokeEngineApi("listRows", []);
    if (listed && listed.ok && listed.value && listed.value.ok && listed.value.filtered) {
      // 残留的原生过滤（工作区重载/清除超时，可能 0 命中）：先清掉再刷新，不能
      // 把命中数当成文档总段数。清除失败时节流重试。
      if (!filterNativeStatusActive && !filterNativeStatusBusy
          && Date.now() >= filterNativeClearRetryAt) {
        filterNativeClearRetryAt = Date.now() + 5000;
        clearNativeStatusFilter().catch(() => {});
      }
      return false;
    }
    if (listed && listed.ok && listed.value && listed.value.ok
        && Array.isArray(listed.value.rows) && listed.value.rows.length) {
      const rows = listed.value.rows;
      documentRowTotal = Number(listed.value.total) || rows.length;
      rememberWorkspaceRows(docUrl, rows, documentRowTotal);
      if (documentRowTotal > segments.length) ensureVirtualScaffold();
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
      // A later listRows may report the document total before the first
      // snapshot did. The signature can match while only 100 bridge rows are
      // materialized, so install the full virtual scaffold before returning.
      if (!virtualRowsEnabled && documentRowTotal > segments.length) {
        enableVirtualRows(documentRowTotal, segments);
        renderSegmentList();
        const currentNo = segments[state.current] ? segments[state.current].no : 1;
        loadVirtualBlock(currentNo).catch(() => {});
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
        if (!force && !docChanged && liveActive
            && (liveActive._userEdited || liveActive._dirty)) return false;
        // A periodic/status refresh must not replace the currently selected row
        // with a different window from the same document. That was the race that
        // pulled a successfully jumped row back to the previous active row.
        if (!force && activeKey && !docChanged
            && !normalized.result.segments.some((row) => row.key === activeKey)) {
          return false;
        }
        applySnapshot(normalized.result);
        if (docUrl) currentDocumentUrl = docUrl;
        ensureVirtualScaffold();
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
          if (pendingStatusProtects(pending, seg.status)) {
            // A list snapshot older than the last native action must not pull the
            // row status backwards or flip rejected <-> edited.
            seg.status = pending.status;
          } else {
            pendingRowStatus.delete(String(seg.key));
          }
        }
        if (preservedKey && !docChanged) {
          const idx = segments.findIndex((seg) => seg.key === preservedKey);
          if (idx >= 0) state.current = idx;
        }
        // Two-phase swap: the segment list and editable body are the first
        // pixels the translator needs. Hits/context/QA/info can settle in the
        // next idle slice instead of delaying the new document's first frame.
        renderSegmentList();
        renderEditor(segments[state.current]);
        updateDataSource();
        lastRowsSignature = signature;
        scheduleAmbientWork(segments[state.current], state.current, 0);
        // Status is a read-only reconciliation, never part of the first paint.
        setTimeout(() => { refreshVisibleStatuses().catch(() => {}); }, 320);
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

async function refreshWorkspaceFromEngine(force = false, preloaded = null) {
  const __perfT0 = PERF_ON ? performance.now() : 0;
  try {
    return await refreshWorkspaceFromEngineInner(force, preloaded);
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

// Read-only source probe for the confirm/status cache mismatch. It never
// writes to memoQ; the optional forced row-cache refresh is a read that can
// reveal whether the window cache was merely stale.
async function readStatusSources(rowNo) {
  const host = window.serapiHost;
  const seg = segments.find((item) => Number(item.no) === Number(rowNo));
  const rowId = segmentRowId(seg);
  if (!host || !host.invokeEngineApi || rowId === null) return null;
  const [metaReply, windowReply, listReply] = await Promise.all([
    host.invokeEngineApi("rowStatuses", [[rowId]]).catch(() => null),
    host.invokeEngineApi("windowRows", [Math.max(0, Number(rowNo) - 1), 1]).catch(() => null),
    host.invokeEngineApi("listRows", []).catch(() => null),
  ]);
  const metaRows = metaReply && metaReply.ok && metaReply.value && metaReply.value.rows;
  const windowRows = windowReply && windowReply.ok && windowReply.value && windowReply.value.rows;
  const listRows = listReply && listReply.ok && listReply.value && listReply.value.rows;
  const meta = (metaRows || []).find((row) => String(row && (row.rowId ?? row.id)) === String(rowId));
  const windowRow = (windowRows || []).find((row) => Number(row && row.rowNo) === Number(rowNo));
  const listRow = (listRows || []).find((row) => Number(row && row.rowNo) === Number(rowNo));
  return {
    at: Date.now(),
    rowNo: Number(rowNo),
    rowId,
    meta: meta && meta.status || "",
    window: windowRow && windowRow.status || "",
    list: listRow && listRow.status || "",
  };
}

async function statusProbe(rowNo) {
  const before = await readStatusSources(rowNo);
  const host = window.serapiHost;
  try {
    await host.invokeEngineApi("refreshRowCacheByRow", [Number(rowNo)]);
  } catch (_) {}
  await new Promise((resolve) => setTimeout(resolve, 120));
  const after = await readStatusSources(rowNo);
  return { rowNo: Number(rowNo), before, after };
}

function traceStatusSources(seg) {
  if (!PERF_ON || !seg || !seg.no) return;
  window.__statusTrace = window.__statusTrace || [];
  const rowNo = Number(seg.no);
  [0, 100, 300, 1000, 3000, 6000].forEach((delay) => {
    setTimeout(async () => {
      const sample = await readStatusSources(rowNo).catch(() => null);
      if (sample) {
        window.__statusTrace.push(sample);
        if (window.__statusTrace.length > 60) window.__statusTrace.splice(0, window.__statusTrace.length - 60);
      }
    }, delay);
  });
}
window.__statusProbe = statusProbe;
window.__statusTrace = [];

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
      if (pendingStatusProtects(pending, status)) continue;
      seg.status = status;
      noteFilterStatusChange(seg.no, status);
      changed = true;
    }
    if (changed) {
      renderSegmentList();
      const current = segments[state.current];
      if (current) {
        $("#targetState").textContent = targetStateText(current);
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
    $("#targetState").textContent = targetStateText(current);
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
        host.invokeEngineApi("rowStatuses", [[id]]),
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
  if (pendingStatusProtects(pending, status)) return false;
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
        $("#targetState").textContent = targetStateText(current);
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
      if (pendingStatusProtects(pending, status)) continue;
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
        $("#targetState").textContent = targetStateText(current);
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
    if (event.type === "row-content-updated") {
      queueRemoteContentRows(event.data && event.data.rows);
      return;
    }
    if (event.type === "engine-route") {
      handleEngineRoute(event.data || {});
      return;
    }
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
      setConnectionState(false);
      if (document.body.classList.contains("home-mode")
          && document.querySelector("#welcome")?.hidden) {
        homeAutoLoading = false;
        clearTimeout(homeAutoRestoreTimer);
        setHomeStatus("memoQ 页面打不开。点“连接 memoQ”重试。", "error");
        updateHomeActions();
        return;
      }
      // The host already moved focus back to the workspace; show why instead of
      // leaving the user with a blank Engine pane.
      showConnectError(String((event.data && event.data.message) || "memoQ 页面打不开"));
      return;
    }
    if (event.type === "engine-document-opened") {
      engineAuthRequired = false;
      setConnectionState(true);
      rememberCurrentDocument();
      if (document.body.classList.contains("home-mode")) {
        setHomeStatus("文档已打开，正在载入工作区…", "loading");
      }
      // memoQ is opening (or switching to) a document. Refresh immediately;
      // the host auto-returns to the workspace once listRows is available.
      scheduleEngineRefresh(180);
      return;
    }
    if (event.type === "bridge-ready" || event.type === "rows-updated" || event.type === "row-changed") {
      if (event.type === "bridge-ready" || event.type === "rows-updated") settleEngineReadyWaiters();
      const evRows = event.data && Array.isArray(event.data.rowIds) ? event.data.rowIds : [];
            if (event.type === "bridge-ready") { if (!engineAuthRequired) setConnectionState(true); freshStatusAvailable = null; }
      if (event.type === "bridge-ready") {
        // 引擎页重载后 bridge 的过滤状态随页面重建；旧的原生过滤标志必须作废，
        // 否则刷新守卫会永远挡住整文档刷新。
        filterNativeFilterAvailable = null;
        filterNativeStatusActive = false;
        filterNativeStatusBusy = 0;
        filterNativeStatusHits = null;
        filterNativeFallbackNotified = false;
        filterNativeLastError = "";
      }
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
        noteFilterStatusChange(seg.no, mapped, true);
        // 只保护很短一段时间，让随后到达的只读状态刷新收敛；不再永久钉住，
        // 否则服务端真的回退时左栏会一直显示“已确认”。
        pendingRowStatus.set(String(seg.key), { status: mapped, until: Date.now() + 5000 });
        clearDraft(seg);
        renderSegmentList();
        if (segments[state.current] === seg) renderEditor(seg);
        $("#statusNote").textContent = `第 ${seg.no} 段 · ${statusLabel(mapped)}`;
        toast(`第 ${seg.no} 段 · ${statusLabel(mapped)}`);
        setTimeout(() => { refreshVisibleStatuses().catch(() => {}); }, 500);
      } else if (d.action === "confirm" && d.pending) {
        // The action was accepted but the native batch job is still reporting
        // partiallyEdited. Keep the optimistic row and suppress the failure
        // toast/status downgrade; the watchdog/status refresh will settle it.
        const key = String(seg.key);
        pendingRowStatus.set(key, { status: "confirmed", until: Date.now() + 30000 });
        $("#statusNote").textContent = `第 ${seg.no} 段 · 确认处理中`;
        toast("确认请求已受理，服务端仍在处理");
        setTimeout(() => { refreshVisibleStatuses().catch(() => {}); }, 3000);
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
    if (event.type === "preview-context") {
      const data = event.data || {};
      if (data.ok && Array.isArray(data.rows)) applyPreviewContext(data.rows);
      return;
    }
  });
}

const detailGate = window.SerapiAsyncCore.createGate();

async function loadSegmentDetail(index) {
  if (workspaceSource !== "engine-listRows") return;
  const __detailT0 = PERF_ON ? performance.now() : 0;
  const host = window.serapiHost;
  const seg = segments[index];
  if (!host || !host.invokeEngineApi || !host.sidecar || !seg) return;
  if (seg._virtual || !seg.key) {
    virtualPriorityUntil = Date.now() + 1200;
    loadVirtualBlock(seg.no).then(() => {
      const live = segments[index];
      if (segments[state.current] !== live || !live || live._virtual || live._detailLoaded) return;
      loadSegmentDetail(index);
    }).catch(() => {});
    return;
  }
  if (seg._detailLoaded) {
    // The detail endpoint only runs once per segment. TM/TB and the preview
    // table must still refresh when the translator comes back to this row; the
    // caches make both instant.
    if (segments[state.current] === seg) {
      loadHitsForSegment(seg, index);
      scheduleLiveQaLint(seg, 0);
    }
    loadContextForSegment(seg, index);
    return;
  }
  const detailGeneration = detailGate.begin("detail");
  seg._detailLoaded = true;
  seg._detailLoading = true;
  seg._detailUnavailable = false;
  // selectSegment/refresh already painted this row before requesting detail.
  // Replacing the editor DOM here only to paint the same provisional content
  // creates a second highlight range set (and a visible jitter) for no data
  // change. Only render when the editor is not showing this row's body yet.
  const alreadyPainted = segments[state.current] === seg
    && !!document.querySelector("#codePane .b-target-editor");
  if (segments[state.current] === seg && !alreadyPainted) renderEditor(seg);
  const editSeqAtRead = Number(seg._localEditSeq) || 0;
  if (workspaceSource === "engine-listRows") {
    qaIssues = [];
    hits = [];
    applyTermHighlights();
    scheduleAmbientWork(seg, index, 0);
  }
  try {
    let raw = null;
    let detail = null;
    const detailKey = String(seg.key);
    const cachedEntry = segmentDetailCache.get(detailKey);
    const readDetail = async () => {
      if (cachedEntry && Date.now() - cachedEntry.at < SEGMENT_DETAIL_CACHE_TTL_MS) {
        raw = cachedEntry.raw;
        return cachedEntry.detail;
      }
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
      segmentDetailCache.set(detailKey, { at: Date.now(), raw: reply, detail: candidate });
      return candidate;
    };
    // Plain selection/auto-advance must never focus the Engine row: activating
    // a row can flash the Engine surface and make memoQ rewrite its status.
    // If the virtual grid has not rendered this row, keep the loading
    // placeholder instead of activating or showing old detail.
    detail = await readDetail();
    if (!detailGate.isCurrent("detail", detailGeneration)
        || segments[state.current] !== seg) return;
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
        // Segment detail can be unavailable until memoQ materializes the row,
        // but the preview-context table is a separate document API. Load it
        // here so the first row's segment info does not require a round-trip
        // through another segment.
        loadContextForSegment(seg, index);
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
    // The row text is ready now. Make the editor editable before the optional
    // segment metadata and QA lint finish; those panes update independently.
    seg._detailLoading = false;
    // First priority is the editable body. The full 2k+ row skeleton can
    // take hundreds of ms to lay out; never put it in front of the editor.
    if (!localEditing) renderEditor(seg);
    else {
      $("#targetState").textContent = targetStateText(seg);
      applyLimitSnapshot(seg, computeLimitSnapshot(seg));
    }
    if (PERF_ON) perfAdd("detailFirstEditable", performance.now() - __detailT0);
    // Start the slow TM/TB request alongside QA; segment metadata is no longer
    // part of the visible info panel.
    loadHitsForSegment(seg, index).catch(() => {});
    loadContextForSegment(seg, index);
    scheduleLiveQaLint(seg, 0);
    // Metadata/QA are background work now. Defer the full list repaint so it
    // cannot sit in the same task as the first editable frame on long docs.
    setTimeout(() => {
      if (segments[state.current] !== seg) return;
      renderSegmentList();
      scheduleAmbientWork(seg, index, 0);
    }, 60);
    if (localEditing) {
      // Keep the caret/content exactly where the translator left it.
      $("#targetState").textContent = targetStateText(seg);
      applyLimitSnapshot(seg, computeLimitSnapshot(seg));
    }
    if (restoredDraft) toast("已恢复本地草稿");
    else if (seg._draftConflict) toast("本地草稿与服务器版本不一致，未自动覆盖");
    scheduleHitsPrefetch(seg, index);
    prefetchNextSegmentDetail(index);
    $("#statusNote").textContent = localEditing
      ? `第 ${seg.no} 段 · 本地编辑已保留`
      : `第 ${seg.no} 段 · 已载入译文`;
  } catch (_) {
    if (!detailGate.isCurrent("detail", detailGeneration)) return;
    seg._detailLoaded = false;
    seg._detailLoading = false;
    seg._detailUnavailable = true;
    if (segments[state.current] === seg) renderEditor(seg);
  }
}

async function prefetchSegmentDetail(seg) {
  if (!seg || !seg.key || seg._virtual || seg._detailLoaded) return;
  const key = String(seg.key);
  if (segmentDetailCache.has(key) || segmentDetailInFlight.has(key)) return;
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return;
  if (workspaceSource !== "engine-listRows") return;
  const task = (async () => {
    try {
      const reply = await host.invokeEngineApi("readSegment", [key]);
      if (!reply || !reply.ok || !reply.value) return;
      const normalized = await host.sidecar.call("workspace.normalize_segment", { segment: reply.value });
      if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) return;
      const detail = normalized.result.segment || {};
      if (Number(detail.no) !== Number(seg.no)) return;
      if (detail.key !== undefined && String(detail.key) !== key) return;
      segmentDetailCache.set(key, { at: Date.now(), raw: reply, detail });
    } catch (_) {}
  })().finally(() => segmentDetailInFlight.delete(key));
  segmentDetailInFlight.set(key, task);
}

function prefetchNextSegmentDetail(index) {
  const start = Number(index);
  if (!Number.isFinite(start) || start < 0) return;
  const next = nextVisibleSegmentFrom(start);
  if (next) prefetchSegmentDetail(next);
}

function selectSegment(no, source) {
  const idx = segments.findIndex((s) => Number(s.no) === Number(no)); if (idx < 0) return;
    if (jumpLockTarget && Number(no) !== jumpLockTarget) { jumpLockTarget = 0; jumpLockUntil = 0; }
  clearPaneSelections();
  const previous = segments[state.current];
  if (previous && previous._dirty) saveDraft(previous, draftLinesFromDom(), buildTargetTokensFromDom());
  state.current = idx;
  qaFocus = null;
  clearQaFocusHighlight();
  clearTimeout(hitsAutoRefreshTimer);
  hits = [];
  hitsLoading = true;
  state.selectedHit = 0;
  state.selectedHitKey = "";
  lastHitsRenderSignature = "";
  const chosen = segments[idx];
  if (chosen) {
    if (source === "auto-advance") chosen._focusOnRender = true;
    if (!chosen._detailLoaded) {
      chosen._detailLoading = true;
      chosen._detailUnavailable = false;
    }
  }
  // Paint the authoritative row text and move focus first. Hits/context/QA/
  // segment info and ambient highlights are idle work so they cannot delay the
  // first keystroke. renderEditor schedules highlights after the paint.
  renderEditor(chosen);
  qaIssues = [];
  renderQA();
  if (chosen) scheduleLiveQaLint(chosen, 320);
  scheduleAmbientWork(chosen, idx, 0);
  // A filtered list is small; updating it immediately avoids the old row
  // staying highlighted for 60ms and then visibly swapping/jittering.
  if (filterIsActive) renderSegmentList();
  else scheduleSegmentListRender(60);
  $("#statusNote").textContent = `第 ${segments[idx].no} 段 · ${statusLabel(segments[idx].status)}`;
  scrollSegmentListTo(no, "nearest");
  updateSegReturn();
  // Delayed window/height measurements can move the active row outside the
  // viewport after the initial scroll. Re-assert only for an explicit
  // selection, never while the user is freely scrolling.
  setTimeout(() => ensureSegmentVisible(no), 120);
  setTimeout(() => ensureSegmentVisible(no), 320);
  loadSegmentDetail(idx);
  // Detail may already be cached; the preview table still needs its own
  // document-scoped request on every explicit selection.
  loadContextForSegment(chosen, idx);
  similarDetailOpen = false;
  scheduleSimilarRefresh(100);
}

/* ---- 全文过滤：状态分类 + 原文/译文条件 ----
 *
 * 策略（与 docs/FULL_DOCUMENT_OPS.md 一致）：
 *   1) 分类（全部/确认/R1/R2/拒绝）走 memoQ 原生 filterSet.status（全文 API）：
 *      POST /filter {filterSet:{status:[...]}, sorting:'none'} → rangesByRowIds
 *      的 0 基 rowId → 1 基真实段号，直接驱动全文命中列表。字段/枚举证据来自
 *      当前 memoQ 前端 bundle 的 getFilterSetFromUiState（见 bridge/filter_api.js）；
 *      待真机验证：返回行是否覆盖全部命中行、枚举是否完全一致。
 *   2) 原生 filter 不可用/明确失败时才回退全文状态扫描（rowStatuses metaOnly），
 *      回退必须在过滤栏标注，不能把扫描结果伪装成原生结果。
 *   3) 原文/译文本搜索与叠加条件复用一次整份文档扫描（scanRows entireRow），
 *      与状态命中取交集；结果缓存复用，输入 debounce 后只过滤一次；
 *   4) 命中段号保持真实文档段号，写回/确认仍按 rowId；不再在已加载块上做局部
 *      过滤冒充全文；
 *   5) 原生状态过滤激活期间 memoQ 视图是过滤后的，listRows.total 是命中数而不是
 *      文档总段数：暂停基于 listRows 的整文档刷新，绝不拿命中数覆盖骨架总数。
 */
const filterBar = document.querySelector("#filterBar");
const filterText = document.querySelector("#filterText");
const filterClear = document.querySelector("#filterClear");
const FILTER_STATUS_TTL_MS = 5000;
const FILTER_CORPUS_TTL_MS = 120000;
const FILTER_STATUS_CHUNK = 800;
const FILTER_SCAN_CHUNK = 300;
const FILTER_TEXT_DEBOUNCE_MS = 350;
// 原生状态过滤：POST 只返回 pending + req，结果靠只读 filterState 轮询。
const FILTER_NATIVE_STATUS_POLL_MS = 80;
const FILTER_NATIVE_STATUS_TIMEOUT_MS = 6000;
const FILTER_NATIVE_CLEAR_TIMEOUT_MS = 2500;
const filterRunState = window.SerapiFullFilter ? window.SerapiFullFilter.createRunState() : { seq: 0 };
let filterStatusIndex = { doc: "", at: 0, total: 0, byNo: new Map(), inFlight: null, inFlightKey: "", gen: 0 };
let filterTextCorpus = { doc: "", at: 0, total: 0, rows: [], byNo: new Map(), inFlight: null, inFlightKey: "", gen: 0 };
let filterBusy = false;
let filterSavedScrollTop = null;
let filterDebounceTimer = 0;
let filterRecomputeTimer = 0;
// 原生状态过滤状态机：
//   filterNativeStatusActive = memoQ 视图当前处于我们设置的原生过滤下；
//   filterNativeStatusBusy   = 正在请求/清除的计数（期间 memoQ 视图状态未知）；
//   filterNativeStatusHits   = 原生 filter 命中的全文段号（本地确认/拒绝只补这里）；
//   filterNativeFilterAvailable = capabilities.features.filter 缓存。
let filterNativeStatusActive = false;
let filterNativeStatusBusy = 0;
let filterNativeStatusHits = null;
let filterNativeFilterAvailable = null;
let filterNativeFallbackNotified = false;
let filterNativeLastError = "";
let filterNativeClearRetryAt = 0;

function nativeFilterBusyBegin() { filterNativeStatusBusy += 1; }
function nativeFilterBusyEnd() { filterNativeStatusBusy = Math.max(0, filterNativeStatusBusy - 1); }

function filterSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)));
}

function filterEngineErrText(reply, value) {
  const source = value || (reply && reply.value) || null;
  const text = String((source && (source.err || source.error))
    || (reply && reply.error) || "");
  return text ? "：" + text.slice(0, 120) : "";
}

// 原生状态过滤能力：新版编辑器 + capabilities.features.filter（文档 API 就绪）。
async function canUseNativeStatusFilter(host) {
  if (filterNativeFilterAvailable !== null) return filterNativeFilterAvailable;
  if (!host || !host.invokeEngineApi) { filterNativeFilterAvailable = false; return false; }
  try {
    const caps = await host.invokeEngineApi("capabilities", []);
    filterNativeFilterAvailable = !!(caps && caps.ok && caps.value && caps.value.ok
      && caps.value.editor === "new"
      && caps.value.features && caps.value.features.filter);
  } catch (_) { filterNativeFilterAvailable = false; }
  return filterNativeFilterAvailable;
}

// 发一次原生状态过滤并轮询结果。POST 返回 {pending:true, req}；只接受 req 匹配的
// 最新状态。返回 {mode:'native', nos:[1 基段号], rowIds:[0 基 rowId]}。
async function requestNativeStatusFilter(statuses) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) throw new Error("Engine 未就绪");
  const started = await host.invokeEngineApi("filterReq", ["source", "", "", false, statuses || []]);
  const value = started && started.value;
  if (!started || !started.ok) {
    throw new Error("原生状态过滤调用失败" + filterEngineErrText(started, value));
  }
  if (!value || !value.ok) {
    throw new Error("原生状态过滤未启动" + filterEngineErrText(null, value));
  }
  const req = Number(value.req);
  if (!Number.isFinite(req) || req < 1) throw new Error("原生状态过滤缺少请求序号");
  // 本轮过滤运行的序号：分类再切换后，旧轮询必须尽快退出，不能把旧分类结果应用回来。
  const seq = Number(filterRunState.seq);
  const deadline = Date.now() + FILTER_NATIVE_STATUS_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (Number(filterRunState.seq) !== seq) throw new Error("原生状态过滤已被新分类取消");
    await filterSleep(FILTER_NATIVE_STATUS_POLL_MS);
    const reply = await host.invokeEngineApi("filterState", []);
    const st = reply && reply.value;
    if (!reply || !reply.ok || !st || !st.ok) {
      throw new Error("原生状态过滤状态读取失败" + filterEngineErrText(reply, st));
    }
    if (Number(st.req) !== req) continue; // 旧请求的状态：继续等本轮
    if (st.status === "error") {
      throw new Error(String(st.error || "memoQ 过滤失败").slice(0, 160));
    }
    if (st.status !== "done") continue; // pending
    const nos = Array.isArray(st.rowNos)
      ? st.rowNos.map(Number).filter((no) => Number.isFinite(no) && no >= 1)
      : [];
    return { mode: "native", nos, rowIds: Array.isArray(st.rowIds) ? st.rowIds.slice() : [] };
  }
  throw new Error("原生状态过滤超时（" + FILTER_NATIVE_STATUS_TIMEOUT_MS + "ms）");
}

// 清除引擎原生过滤。成功才解除刷新守卫；失败时保留守卫（memoQ 视图可能仍在过
// 滤，listRows 的 total 不能当文档总段数），由下一次清除/切文档重试。
async function clearNativeStatusFilter() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) { filterNativeStatusActive = false; return true; }
  nativeFilterBusyBegin();
  try {
    const started = await host.invokeEngineApi("clearFilterReq", []);
    const value = started && started.value;
    if (!started || !started.ok || !value || !value.ok) {
      throw new Error("清除原生过滤失败" + filterEngineErrText(started, value));
    }
    const req = Number(value.req);
    const deadline = Date.now() + FILTER_NATIVE_CLEAR_TIMEOUT_MS;
    while (Date.now() < deadline) {
      await filterSleep(60);
      const reply = await host.invokeEngineApi("filterState", []);
      const st = reply && reply.value;
      if (!reply || !reply.ok || !st || !st.ok) throw new Error("清除原生过滤状态读取失败");
      // 清除请求已被更新的过滤请求取代：让位给新请求，不算失败。
      if (Number.isFinite(req) && Number(st.req) !== req) {
        filterNativeStatusActive = false;
        filterNativeStatusHits = null;
        return true;
      }
      if (!st.active && st.status !== "pending") {
        filterNativeStatusActive = false;
        filterNativeStatusHits = null;
        return true;
      }
    }
    throw new Error("清除原生过滤超时");
  } catch (err) {
    filterNativeLastError = String(err && err.message || err).slice(0, 160);
    return false;
  } finally {
    nativeFilterBusyEnd();
  }
}

// 状态分类取数：正常路径就是原生 filter；只有明确失败才回退全文状态扫描，
// 回退由 statusFallback 标记，过滤栏与 toast 都会写明。
async function loadStatusFilterHits(categoryKey) {
  const mod = window.SerapiFullFilter;
  const statuses = mod ? mod.categoryNativeStatuses(categoryKey) : null;
  const seq = Number(filterRunState.seq);
  nativeFilterBusyBegin();
  try {
    const native = await requestNativeStatusFilter(statuses);
    filterNativeStatusActive = true;
    filterNativeLastError = "";
    return native;
  } catch (err) {
    // 分类已被新点击取代：本轮直接作废，不能清掉新一轮刚发出的原生过滤。
    if (Number(filterRunState.seq) !== seq) throw err;
    filterNativeLastError = String(err && err.message || err).slice(0, 160);
    // 引擎网格可能还停在上一次原生过滤上：先清除，避免把命中数当总段数。
    await clearNativeStatusFilter();
    const index = await loadFullStatusIndex(); // 再失败会走 onFailed
    return { mode: "fallback-scan", statuses: index, reason: filterNativeLastError };
  } finally {
    nativeFilterBusyEnd();
  }
}

// 统一判定入口：原生命中 / 回退扫描索引 / 文本语料 → 全文命中段号。
function evaluateDocumentFilter(options) {
  const mod = window.SerapiFullFilter;
  const opts = options || {};
  const native = opts.nativeStatus || null;
  const nativeNos = native && native.mode === "native" ? native.nos : null;
  const scan = native && native.mode === "fallback-scan" ? native.statuses : (opts.statuses || null);
  const result = mod.computeHits({
    total: opts.total,
    category: opts.category,
    query: opts.query,
    conditions: opts.conditions,
    statusNos: nativeNos,
    statusAt: (no) => String((scan && scan.byNo ? scan.byNo.get(no) : "") || ""),
    rowAt: (no) => (opts.corpus && opts.corpus.byNo ? opts.corpus.byNo.get(no) : null),
    matcher: window.SerapiFilter ? window.SerapiFilter.matches : null,
  });
  if (native && native.mode === "fallback-scan") {
    result.statusFallback = true;
    result.statusFallbackReason = String(native.reason || "").slice(0, 120);
    if (!filterNativeFallbackNotified) {
      filterNativeFallbackNotified = true;
      toast(i18nText("workspace.toast.filter_native_unavailable", {},
        "memoQ 原生状态过滤不可用，已回退全文状态扫描"));
    }
  }
  return result;
}

// 该分类对应的归一化状态（本地确认/拒绝后补原生命中用）。
function normalizedStatusForCategory(key) {
  const mod = window.SerapiFullFilter;
  const statuses = mod ? mod.categoryStatuses(key) : null;
  return statuses && statuses.length ? statuses[0] : "";
}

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
  const filterIsActive = selectFilterIsActive();
  const filterMeta = selectFilterMeta();
  const filterHits = selectFilterHits();
  if (filterBusy) return;
  if (!filterIsActive || !filterMeta) { setFilterInfo(""); return; }
  const mod = window.SerapiFullFilter;
  const total = Number(filterMeta.total) || Number(documentRowTotal) || segments.length;
  const parts = [];
  let label = mod && filterMeta.category !== "all" ? mod.categoryLabel(filterMeta.category) : "";
  // 回退必须显式：扫描结果不能冒充原生 filterSet.status 结果。
  if (label && filterMeta.statusSource === "scan") {
    label += filterMeta.statusFallback ? "（回退全文扫描）" : "（扫描兜底）";
  }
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

// 本地已确认的状态变化（写回/确认/拒绝/只读刷新）先补进原生命中集合与全文状态
// 索引/语料，再在缓存上重算命中，避免每次确认都重新请求原生过滤或扫全文。
function noteFilterStatusChange(no, status, authoritative) {
  const rowNo = Number(no);
  const value = String(status || "");
  if (!Number.isFinite(rowNo) || rowNo < 1 || !value) return;
  const mod = window.SerapiFullFilter;
  // 原生状态过滤激活时：只有本机明确的确认/拒绝动作才能改原生命中集合，避免
  // metaOnly/listRows 的批量状态刷新把完整原生结果逐行剪掉（E104 真机：
  // TR 2105 被状态刷新剪到 123）。普通刷新只更新状态索引/语料，不猜原生结果。
  // 分类正在切换时（state 已变、新的原生结果未到）先不补，等新一轮结果落定。
  if (authoritative === true && filterIsActive && filterMeta
      && filterMeta.statusSource === "native" && mod
      && String(state.statusFilter || "all") === String(filterMeta.category || "all")) {
    const accepted = mod.statusMatches(filterMeta.category, value);
    const current = Array.isArray(filterNativeStatusHits) ? filterNativeStatusHits : [];
    const index = current.indexOf(rowNo);
    if (accepted && index < 0) {
      filterNativeStatusHits = current.concat([rowNo]).sort((a, b) => a - b);
    } else if (!accepted && index >= 0) {
      filterNativeStatusHits = current.slice();
      filterNativeStatusHits.splice(index, 1);
    }
  }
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
  // 原生状态过滤命中行的状态就是该分类的归一化状态（未加载块也能显示徽标）。
  const nativeStatus = filterMeta && filterMeta.statusSource === "native"
    ? normalizedStatusForCategory(filterMeta.category) : "";
  for (const no of filterHits) {
    const seg = segments[no - 1];
    if (!seg || (!seg._virtual && !seg._loading)) continue;
    let status = statusMap && statusMap.get(no);
    if (!status && corpusMap && corpusMap.size) {
      const row = corpusMap.get(no);
      if (row && row.status) status = row.status;
    }
    if (!status && nativeStatus) status = nativeStatus;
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
  scrollSegmentListTo(currentNo, "nearest");
}

// 自动跳段/快捷键导航只走当前可见列表：过滤状态下不会跳到被过滤掉的段。
function adjacentVisibleSegment(delta) {
  const current = segments[state.current];
  if (!current) return null;
  if (filterIsActive) {
    const pos = filterHits.indexOf(Number(current.no));
    if (pos < 0) return null;
    const nextNo = filterHits[pos + delta];
    return nextNo ? (segments.find((item) => Number(item.no) === Number(nextNo)) || null) : null;
  }
  const next = segments[state.current + delta];
  return next && !next.locked ? next : null;
}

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
  const statusSource = String((result && result.statusSource) || "");
  filterIsActive = true;
  filterHits = hits;
  filterMeta = {
    total,
    category: String((meta && meta.category) || state.statusFilter || "all"),
    query: String((meta && meta.query) || ""),
    conditions: (meta && meta.conditions) || [],
    unknownStatus: Number(result && result.unknownStatus) || 0,
    missingRows: Number(result && result.missingRows) || 0,
    statusSource,
    statusFallback: !!(result && result.statusFallback),
    statusFallbackReason: String((result && result.statusFallbackReason) || ""),
  };
  // 原生命中集合单独保存：过滤中的本地确认/拒绝只补这里，不重发原生过滤。
  filterNativeStatusHits = statusSource === "native" && Array.isArray(result && result.statusNos)
    ? result.statusNos.slice() : null;
  if (statusSource === "native") filterNativeFallbackNotified = false;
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
  // 原生状态过滤只改 memoQ 视图：清除列表的同时把引擎过滤也清掉；清除失败时
  // clearNativeStatusFilter 会保留刷新守卫，下次清除/切文档重试。
  if (filterNativeStatusActive || filterNativeStatusBusy) {
    clearNativeStatusFilter().then((ok) => {
      if (!ok) {
        toast(i18nText("workspace.toast.filter_failed",
          { reason: "清除 memoQ 原生状态过滤失败" }, "清除 memoQ 原生状态过滤失败"));
      }
    }).catch(() => {});
  }
  filterNativeStatusHits = null;
  filterNativeFallbackNotified = false;
  clearTimeout(filterDebounceTimer);
  filterIsActive = false;
  filterHits = [];
  filterMeta = null;
  clearTimeout(filterRecomputeTimer);
  setFilterBusy(false);
  renderSegmentList();
  renderFilterSummary();
  const list = document.querySelector("#segList");
  const current = segments[state.current];
  // Clearing a filter must bring the list back to the row that is still
  // focused. Restoring the pre-filter pixel offset puts a deep row (e.g. 1200)
  // off-screen even though the editor stayed there.
  if (wasActive && current && !opts.keepScroll) {
    revealSegmentInList(current.no, "center");
  } else if (wasActive && list && filterSavedScrollTop !== null && !opts.keepScroll) {
    list.scrollTop = filterSavedScrollTop;
  }
  if (!opts.keepScroll) filterSavedScrollTop = null;
  if (current) renderEditor(current);
  if (!opts.silent) setFilterInfo("");
}

function scheduleFilterRecompute(delay) {
  clearTimeout(filterRecomputeTimer);
  filterRecomputeTimer = setTimeout(() => { recomputeDocumentFilter(); }, Math.max(0, Number(delay) || 0));
}

// 只用现有命中/全文缓存重算命中（状态被本地确认、语料被补丁等场景），
// 不重新请求原生过滤、也不重扫全文。
function recomputeDocumentFilter() {
  if (!filterIsActive) return false;
  const mod = window.SerapiFullFilter;
  if (!mod) return false;
  // 分类正在切换（state 已变、新结果未到）时不按旧分类的原生命中重算，
  // 否则会拿旧分类的段号套到新分类上短暂显示错误结果。
  if (filterMeta && String(state.statusFilter || "all") !== String(filterMeta.category || "all")) {
    return false;
  }
  const category = String(state.statusFilter || "all");
  const query = String(state.filterText || "").trim();
  const conditions = mod.normalizeConditions(state.filterConditions);
  const needsStatus = mod.categoryStatuses(category) !== null;
  const needsText = !!query || conditions.length > 0;
  if (!needsStatus && !needsText) { clearAppliedFilter(); return true; }
  const nativeHits = needsStatus && filterMeta && filterMeta.statusSource === "native"
    && Array.isArray(filterNativeStatusHits) ? filterNativeStatusHits : null;
  if (needsStatus && !nativeHits
      && (!filterStatusIndex.byNo || !filterStatusIndex.byNo.size)) return false;
  if (needsText && (!filterTextCorpus.byNo || !filterTextCorpus.byNo.size)) return false;
  const total = Number(documentRowTotal) || segments.length;
  const result = evaluateDocumentFilter({
    total, category, query, conditions,
    nativeStatus: nativeHits ? { mode: "native", nos: nativeHits } : null,
    statuses: nativeHits ? null : { byNo: filterStatusIndex.byNo },
    corpus: needsText ? { byNo: filterTextCorpus.byNo } : null,
  });
  applyDocumentFilterResult(result, { total, category, query, conditions },
    { keepScroll: true, recompute: true });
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
  // 分类切回“全部”（或只留文本条件）、或原生能力不可用时，先清掉引擎里的
  // 原生状态过滤（否则 memoQ 视图仍过滤，listRows 的 total 不是文档总段数）。
  const nativeStatus = needsStatus && await canUseNativeStatusFilter(window.serapiHost);
  if (!nativeStatus && (filterNativeStatusActive || filterNativeStatusBusy)) {
    await clearNativeStatusFilter();
  }
  const needsScan = (!nativeStatus && needsStatus && !filterStatusIndexFresh())
    || (needsText && !filterTextCorpusFresh());
  const showBusy = nativeStatus || needsScan;
  await mod.run(filterRunState, {
    requirements: () => ({
      nativeStatus,
      status: needsStatus && !nativeStatus,
      text: needsText,
    }),
    onStart: () => {
      if (!showBusy) return;
      // 明确区分“原生状态过滤请求中”和“全文读取中”，用户能看出数据来源。
      setFilterBusy(true, nativeStatus
        ? (needsText ? "正在请求 memoQ 状态过滤并读取全文…" : "正在请求 memoQ 状态过滤…")
        : (needsText ? "正在读取全文…" : "正在读取全文状态…"));
    },
    loadNativeStatus: () => loadStatusFilterHits(category),
    loadStatuses: () => loadFullStatusIndex(),
    loadCorpus: () => loadFullTextCorpus(),
    evaluate: ({ nativeStatus: loadedNative, statuses, corpus }) => evaluateDocumentFilter({
      total, category, query, conditions,
      nativeStatus: loadedNative, statuses, corpus,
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
  // 新文档的 bridge 过滤状态按 location 自动重置；工作区这边的原生过滤状态
  // 也全部作废，旧文档的迟到响应由请求序号丢弃。
  filterNativeStatusActive = false;
  filterNativeStatusBusy = 0;
  filterNativeStatusHits = null;
  filterNativeFallbackNotified = false;
  filterNativeLastError = "";
  filterNativeClearRetryAt = 0;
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
function toggleFilterBar() {
  if (!filterBar) return;
  // The full-text bar is part of the always-on filter surface; the shortcut
  // now focuses it instead of toggling a redundant header button.
  filterBar.hidden = false;
  if (filterText) { filterText.focus(); filterText.select(); }
}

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
    openConnectionSheet();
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
    toast(`${action} 暂不可用`);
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
  return window.SerapiErrorCore.text(input, "unknown");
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
  requestAnimationFrame(() => {
    updateSplitHandle();
    // During a drag, geometry-only updates keep up with the pointer; the full
    // number/height rebuild waits for pointerup or a keyboard/double-click.
    if (!document.querySelector("#colResizer")?.classList.contains("dragging")) {
      syncTargetEditorLayout();
    }
  });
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
  // The target editor is an absolute overlay measured from .target-gap. A
  // splitter drag changes that gap immediately, so geometry must be re-measured
  // in the same frame or it stays at the previous column.
  syncTargetEditorGeometry();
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
    // Rebuild row heights/numbers once at the end, not on every pointer frame.
    syncTargetEditorLayout();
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
    hit_insert_mode: config.hit_insert_mode === "replace" ? "replace" : "caret",
    line_count_mode: config.line_count_mode === "over" ? "over" : "all",
    text_tone: ["standard", "strong", "high"].includes(config.text_tone)
      ? config.text_tone : (uiConfig.text_tone || "standard"),
    ui_font_size: ["standard", "comfortable"].includes(config.ui_font_size)
      ? config.ui_font_size : (uiConfig.ui_font_size || "comfortable"),
    show_context_card: config.show_context_card === undefined
      ? (uiConfig.show_context_card !== false) : config.show_context_card !== false,
    show_dict_card: config.show_dict_card === undefined
      ? (uiConfig.show_dict_card === true) : config.show_dict_card === true,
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
  document.body.classList.toggle("ui-font-comfortable", uiConfig.ui_font_size === "comfortable");
  const nextRowEstimate = uiConfig.ui_font_size === "comfortable" ? 74 : 64;
  if (SEG_ROW_ESTIMATE !== nextRowEstimate) {
    SEG_ROW_ESTIMATE = nextRowEstimate;
    segRowHeights.clear();
    if (segments.length && document.querySelector("#segList")) renderSegmentList();
  }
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
  applyWorkspaceCardVisibility();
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

const SWITCH_DOC_CHOICE_KEY = "serapi:switchDocumentChoice";
let switchDocBusy = false;

function switchDocTargetUrl() {
  // "我的任务 → 在线任务" is the task list; the server root lands on project
  // administration instead.
  const onlineTasksPath = "/memoqweb/webpm/webtrans/online-tasks";
  const configured = String((homeConfig && homeConfig.memoq_url) || "").trim();
  if (configured) {
    try { return new URL(configured).origin + onlineTasksPath; } catch (_) {}
  }
  try {
    const current = new URL(String(currentDocumentUrl || ""));
    return current.origin + onlineTasksPath;
  } catch (_) { return ""; }
}

function dirtySegmentsForSwitch() {
  return segments.filter((seg) => seg && !seg._virtual && (seg._dirty || seg._userEdited));
}

function saveDraftsForSwitch() {
  const current = segments[state.current];
  for (const seg of dirtySegmentsForSwitch()) {
    // Cancel the autosave timer first: it could fire after the next document is
    // rendered and write that document's DOM into this segment's draft slot.
    clearTimeout(draftTimers.get(seg.key));
    draftTimers.delete(seg.key);
    if (seg === current) saveDraft(seg, draftLinesFromDom(), buildTargetTokensFromDom());
    else saveDraft(seg, Array.isArray(seg.tgtLines) ? seg.tgtLines : [String(seg.tgt || "")], null);
  }
}

function discardDraftForSwitch(seg) {
  if (!seg) return;
  clearDraft(seg);
  // Force exit means the local draft is gone, not merely its localStorage
  // entry. Leave the flags behind and the next document refresh would still be
  // blocked as if the old row were dirty.
  seg._dirty = false;
  seg._userEdited = false;
  seg._draftRestored = false;
  seg._draftConflict = false;
}

function rememberSwitchDocChoice(choice) {
  try { localStorage.setItem(SWITCH_DOC_CHOICE_KEY, String(choice || "")); } catch (_) {}
}

function rememberedSwitchDocChoice() {
  try {
    const value = localStorage.getItem(SWITCH_DOC_CHOICE_KEY);
    return value === "save" || value === "discard" ? value : "";
  } catch (_) { return ""; }
}

const taskPicker = { tasks: [], loading: false, expanded: new Set(), seq: 0 };
const taskPickerCache = { tasks: [], at: 0 };
const workspaceRowsCache = window.SerapiCacheCore.createTtlCache({ max: 4, ttl: 10 * 60 * 1000 });
let engineReadyWaiters = [];

function rememberWorkspaceRows(docUrl, rows, total) {
  const key = String(docUrl || "");
  if (!key || !Array.isArray(rows) || !rows.length) return;
  workspaceRowsCache.set(key, { rows, total: Number(total) || rows.length });
}

function cachedWorkspaceRows(docUrl) {
  return workspaceRowsCache.get(String(docUrl || ""));
}

function settleEngineReadyWaiters() {
  const waiters = engineReadyWaiters;
  engineReadyWaiters = [];
  for (const waiter of waiters) {
    clearTimeout(waiter.timer);
    waiter.resolve(true);
  }
}

function waitForEngineReady(seq, timeoutMs) {
  return new Promise((resolve) => {
    if (!window.serapiHost || !window.serapiHost.info) { resolve(false); return; }
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(!!value);
    };
    const timer = setTimeout(() => finish(false), Math.max(1000, Number(timeoutMs) || 15000));
    const waiter = { seq, resolve: () => finish(true), timer };
    engineReadyWaiters.push(waiter);
    window.serapiHost.info().then((info) => {
      if (info && info.engineBridgeReady) finish(true);
    }).catch(() => {});
  });
}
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
  try { localStorage.setItem("serapi:lastTaskProject", taskProjectMemoryKey(guid)); } catch (_) {}
}

function lastTaskProjectKey() {
  try { return String(localStorage.getItem("serapi:lastTaskProject") || ""); } catch (_) { return ""; }
}

function closeTaskPicker() {
  const overlay = document.querySelector("#taskPickerOverlay");
  if (overlay) overlay.hidden = true;
  taskPicker.tasks = [];
  taskPicker.loading = false;
  taskPicker.expanded.clear();
  taskPicker.seq += 1;
  const list = document.querySelector("#taskPickerList");
  if (list) list.innerHTML = "";
}

function renderTaskPicker() {
  const list = document.querySelector("#taskPickerList");
  const status = document.querySelector("#taskPickerStatus");
  if (!list) return;
  if (!taskPicker.tasks.length) {
    list.innerHTML = '<div class="task-picker-empty">没有可用的在线任务</div>';
    if (status) { status.textContent = "在线任务列表为空"; status.classList.remove("error"); }
    return;
  }
  const groups = [];
  const byProject = new Map();
  taskPicker.tasks.forEach((task, index) => {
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
    const open = taskPicker.expanded.has(group.key);
    const pct = projectProgress(group.tasks.map((entry) => entry.task));
    const rows = group.tasks.map(({ task, index }) => {
      const workflow = taskStatusLabel(task.workflowStatus);
      const roles = ["tr", "r1", "r2"].map((role) => taskRoleBar(task, role)).join("");
      return `<button class="task-picker-row" type="button" data-task-index="${index}">
        <div class="task-picker-main"><b>${esc(task.documentName || "未命名文档")}</b><span>${esc(task.sourceLangCode || "?")} → ${esc(task.targetLangCode || "?")} · ${esc(workflow)}</span></div>
        <div class="task-picker-progress">${roles}</div>
        <div class="task-picker-meta">${task.segmentsAll ? `${esc(String(task.segmentsAll))} 段` : ""}${task.deadline ? `<span class="task-deadline">${esc(String(task.deadline).slice(0, 10))}</span>` : ""}</div>
      </button>`;
    }).join("");
    return `<div class="task-project">
      <button class="task-project-head" type="button" data-project-key="${esc(group.key)}" aria-expanded="${open}">
        <span class="task-project-caret">${open ? "▾" : "▸"}</span><b>${esc(group.name)}</b><span class="task-project-count">${group.tasks.length} 个任务</span>
        <span class="task-project-progress" title="项目 TR 进度"><i style="width:${pct === null ? 0 : pct}%"></i></span><span class="task-project-pct">${pct === null ? "—" : "TR " + pct + "%"}</span>
      </button>
      <div class="task-project-body" ${open ? "" : "hidden"}>${rows}</div>
    </div>`;
  }).join("");
  if (status) { status.textContent = `共 ${taskPicker.tasks.length} 个在线任务，${groups.length} 个项目`; status.classList.remove("error"); }
  list.querySelectorAll("[data-task-index]").forEach((row) => {
    row.addEventListener("click", () => openTaskDocument(Number(row.dataset.taskIndex)));
  });
  list.querySelectorAll("[data-project-key]").forEach((head) => {
    head.addEventListener("click", () => {
      const key = String(head.dataset.projectKey || "");
      if (taskPicker.expanded.has(key)) {
        taskPicker.expanded.delete(key);
      } else {
        taskPicker.expanded.add(key);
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
  const cachedTasks = Array.isArray(taskPickerCache.tasks) ? taskPickerCache.tasks : [];
  if (cachedTasks.length) {
    taskPicker.tasks = cachedTasks.slice();
    taskPicker.loading = false;
    taskPicker.expanded.clear();
    const lastKey = lastTaskProjectKey();
    if (lastKey) {
      const remembered = taskPicker.tasks.find((task) =>
        taskProjectMemoryKey(task.projectGuid) === lastKey);
      if (remembered) taskPicker.expanded.add(String(remembered.projectGuid));
    }
    renderTaskPicker();
    if (status) status.textContent = "正在刷新在线任务…";
  } else {
    taskPicker.tasks = [];
    taskPicker.expanded.clear();
    taskPicker.loading = true;
    if (status) { status.textContent = "正在读取在线任务…"; status.classList.remove("error"); }
    if (list) list.innerHTML = "";
  }
  const refreshSeq = ++taskPicker.seq;
  try {
    const reply = await window.serapiHost.invokeEngineApi("onlineTasksReq", []);
    if (!reply || !reply.ok || !reply.value || !reply.value.ok) {
      throw new Error(reply && (reply.error || (reply.value && reply.value.error)) || "读取失败");
    }
    if (refreshSeq !== taskPicker.seq) return;
    const nextTasks = Array.isArray(reply.value.tasks) ? reply.value.tasks : [];
    taskPickerCache.tasks = nextTasks.slice();
    taskPickerCache.at = Date.now();
    taskPicker.tasks = nextTasks;
    taskPicker.expanded.clear();
    const lastKey = lastTaskProjectKey();
    if (lastKey) {
      const remembered = taskPicker.tasks.find((task) =>
        taskProjectMemoryKey(task.projectGuid) === lastKey);
      if (remembered) taskPicker.expanded.add(String(remembered.projectGuid));
    }
    renderTaskPicker();
  } catch (error) {
    if (refreshSeq !== taskPicker.seq) return;
    if (!taskPicker.tasks.length) {
      if (status) { status.textContent = "读取在线任务失败：" + String(error && error.message || error); status.classList.add("error"); }
      if (list) list.innerHTML = '<div class="task-picker-empty">可以打开原生任务页继续选择。</div>';
    } else if (status) {
      status.textContent = "在线任务刷新失败，显示上次列表";
      status.classList.add("error");
    }
  } finally {
    if (refreshSeq === taskPicker.seq) taskPicker.loading = false;
  }
}

function sameEnginePath(left, right) {
  try {
    const a = new URL(String(left || ""));
    const b = new URL(String(right || ""));
    return a.origin === b.origin && a.pathname.replace(/\/+$/, "") === b.pathname.replace(/\/+$/, "");
  } catch (_) { return false; }
}

function clearWorkspaceForUnavailableDocument(message) {
  clearTmCompare();
  setSegments([]);
  state.current = 0;
  state.currentLine = 0;
  documentRowTotal = 0;
  virtualRowsEnabled = false;
  virtualTotal = 0;
  virtualDocumentUrl = "";
  virtualLoadedBlocks.clear();
  virtualLoadingBlocks.clear();
  virtualBlockLoadedAt.clear();
  virtualBlockStale.clear();
  segmentDetailCache.clear();
  segmentDetailInFlight.clear();
  hits = [];
  hitsLoading = false;
  filterHits = [];
  filterMeta = null;
  filterIsActive = false;
  currentDocumentUrl = "";
  lastRowsSignature = "";
  workspaceSource = "empty";
  resetDocumentFilterForDocumentChange();
  const code = document.querySelector("#codePane");
  if (code) {
    code.innerHTML = `<div class="empty-state"><b>无法打开文档</b><span>${esc(message)}</span></div>`;
  }
  const list = document.querySelector("#segList");
  if (list) list.innerHTML = '<div class="seg-empty" role="status">文档不可用</div>';
  const count = document.querySelector("#segCount");
  if (count) count.textContent = "0";
  const editorRow = document.querySelector("#editorRow");
  if (editorRow) editorRow.textContent = "文档";
  const editorKey = document.querySelector("#editorKey");
  if (editorKey) editorKey.textContent = "";
  const statusNote = document.querySelector("#statusNote");
  if (statusNote) statusNote.textContent = message;
  const targetState = document.querySelector("#targetState");
  if (targetState) targetState.textContent = "—";
  const statusCurrent = document.querySelector("#statusCurrent");
  if (statusCurrent) statusCurrent.textContent = "—";
  const statusProgress = document.querySelector("#statusProgress");
  if (statusProgress) statusProgress.textContent = "—";
  for (const selector of ["#qaList", "#hitList", "#hitDetail"]) {
    const node = document.querySelector(selector);
    if (node) node.innerHTML = "";
  }
  const hitCount = document.querySelector("#hitCount");
  if (hitCount) hitCount.textContent = "0";
  resetHeaderPlaceholder();
  setConnectionState(true);
  const source = document.querySelector("#dataSource");
  if (source) { source.textContent = "数据：文档不可用"; source.classList.remove("live"); }
}

async function waitForTaskDocument(documentUrl, seq) {
  const host = window.serapiHost;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (seq !== taskPicker.seq) return false;
    let info = null;
    try { info = await host.info(); } catch (_) {}
    if (sameEnginePath(info && info.engineUrl, documentUrl)) {
      const listed = await host.invokeEngineApi("listRows", []).catch(() => null);
      if (listed && listed.ok && listed.value && listed.value.ok) return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  return false;
}

async function readEngineRowsForSwitch(documentUrl, seq) {
  const host = window.serapiHost;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (seq !== taskPicker.seq) return null;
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
  const task = taskPicker.tasks[Number(index)];
  if (!task || !task.projectGuid || !task.documentGuid || taskPicker.loading) return;
  rememberTaskProject(task.projectGuid);
  let origin = "";
  try { origin = new URL(switchDocTargetUrl()).origin; } catch (_) {}
  if (!origin) { toast("没有可用的 memoQ 地址"); return; }
  const documentUrl = origin + "/memoqweb/editor/projects/"
    + encodeURIComponent(task.projectGuid) + "/docs/" + encodeURIComponent(task.documentGuid);
  const seq = ++taskPicker.seq;
  taskPicker.loading = true;
  const status = document.querySelector("#taskPickerStatus");
  if (status) {
    status.textContent = `正在打开 ${task.documentName || "文档"}…`;
    status.classList.remove("error");
  }
  try {
    const loaded = await window.serapiHost.loadEngine(documentUrl, { show: false });
    if (seq !== taskPicker.seq) return;
    if (!loaded || !loaded.ok) throw new Error("load-engine-failed");
    const ready = await waitForEngineReady(seq, 15000);
    if (seq !== taskPicker.seq) return;
    if (!ready) {
      clearWorkspaceForUnavailableDocument("memoQ 返回无权查看该文档，或文档已被移除。请重新选择在线任务。");
      if (status) {
        status.textContent = "无法打开：memoQ 返回无权查看或文档已不可用。请选择其他任务。";
        status.classList.add("error");
      }
      return;
    }
    const cachedRows = cachedWorkspaceRows(documentUrl);
    const preloaded = cachedRows
      ? { rows: cachedRows.rows, total: cachedRows.total, docUrl: documentUrl }
      : await readEngineRowsForSwitch(documentUrl, seq);
    if (seq !== taskPicker.seq) return;
    if (!preloaded) {
      // Legacy fallback for a bridge that reports ready before listRows is
      // materialized. This path is slower but preserves the original safety.
      const fallback = await waitForTaskDocument(documentUrl, seq);
      if (seq !== taskPicker.seq) return;
      if (!fallback) {
        clearWorkspaceForUnavailableDocument("memoQ 返回无权查看该文档，或文档已被移除。请重新选择在线任务。");
        if (status) {
          status.textContent = "无法打开：memoQ 返回无权查看或文档已不可用。请选择其他任务。";
          status.classList.add("error");
        }
        return;
      }
    }
    if (status) status.textContent = "正在载入工作区…";
    closeTaskPicker();
    // Cached rows paint the same document immediately; a fresh listRows then
    // revalidates in the background. Without cache, readiness rows are passed
    // through so the workspace does not issue a second listRows round-trip.
    await refreshWorkspaceFromEngine(true, preloaded).catch(() => {});
    if (cachedRows) {
      setTimeout(() => {
        refreshWorkspaceFromEngine().catch(() => {});
      }, 350);
    }
  } catch (_) {
    if (seq !== taskPicker.seq) return;
    clearWorkspaceForUnavailableDocument("无法打开该文档。请重新选择在线任务。");
    if (status) {
      status.textContent = "无法打开文档，请选择其他任务。";
      status.classList.add("error");
    }
  } finally {
    if (seq === taskPicker.seq) taskPicker.loading = false;
  }
}

function openNativeTaskList() {
  closeTaskPicker();
  const url = switchDocTargetUrl();
  if (!url) { toast("没有可用的 memoQ 地址"); return; }
  window.serapiHost.loadEngine(url, { show: true }).catch(() => toast("打开任务列表失败"));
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
    await openTaskPicker();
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
    const hit = selectHits()[index];
    if (!hit) return;
    event.preventDefault();
    selectHit(index);
    openHitMenu(hit, event.clientX, event.clientY);
  });
  const detail = document.querySelector("#hitDetail");
  if (detail) {
    detail.addEventListener("contextmenu", (event) => {
      const hit = selectHits()[state.selectedHit];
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
    const hit = selectHits()[state.selectedHit];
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
  // Focus before installing the range. Focusing after addRange could reset the
  // selection in Chromium, which made the caret disappear when arrowing
  // between visual rows.
  el.focus({ preventScroll: true });
  const range = document.createRange();
  if (node) range.setStart(node, Math.max(0, Math.min(local, node.nodeValue.length)));
  else { range.selectNodeContents(el); range.collapse(false); }
  range.collapse(true);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  markTargetLine(el.closest(".b-target-line") || el);
  savedTargetRange = range.cloneRange();
  const row = el.closest(".code-row");
  requestAnimationFrame(() => revealCodeRow(row));
}

function caretVisualLineInfo(target) {
  const selection = window.getSelection && window.getSelection();
  if (!target || !selection || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0).cloneRange();
  range.collapse(true);
  let rect = range.getBoundingClientRect();
  if (!rect || (!rect.height && !rect.width)) {
    const rects = range.getClientRects();
    rect = rects && rects.length ? rects[0] : null;
  }
  if (!rect) {
    // A caret placed before the first text node can have an empty rect. Probe
    // the nearest character so the visual-line test still has geometry.
    try {
      const probe = range.cloneRange();
      const node = probe.startContainer;
      if (node && node.nodeType === 3) {
        const at = probe.startOffset;
        if (at < node.nodeValue.length) probe.setEnd(node, at + 1);
        else if (at > 0) probe.setStart(node, at - 1);
      } else if (node && node.nodeType === 1) {
        const child = node.childNodes[Math.min(probe.startOffset, node.childNodes.length - 1)];
        if (child) probe.selectNodeContents(child);
      }
      rect = probe.getBoundingClientRect();
      if (!rect || (!rect.height && !rect.width)) {
        const rects = probe.getClientRects();
        rect = rects && rects.length ? rects[0] : null;
      }
    } catch (_) {}
  }
  if (!rect) return null;
  const box = target.getBoundingClientRect();
  const style = getComputedStyle(target);
  const lineHeight = parseFloat(style.lineHeight) || (parseFloat(style.fontSize) || 16) * 1.3;
  const padTop = parseFloat(style.paddingTop) || 0;
  const padBottom = parseFloat(style.paddingBottom) || 0;
  let lineTops = [];
  try {
    // The target cell can be stretched to the source row's height by the grid.
    // clientHeight then reports many visual lines even when the target itself
    // has only one. Measure the actual text ranges instead.
    const content = document.createRange();
    content.selectNodeContents(target);
    const items = Array.from(content.getClientRects())
      .filter((item) => item && item.width > 0 && item.height > 0)
      .sort((a, b) => a.top - b.top);
    for (const item of items) {
      const top = item.top;
      // A tag pill and the surrounding text share one visual line but have
      // different rect tops (the pill is vertically offset). Group rects by
      // line-height, not by exact top, or a single line becomes 2–3 "visual
      // lines" and ArrowDown never reaches the next row.
      if (!lineTops.length || Math.abs(top - lineTops[lineTops.length - 1]) > lineHeight * 0.55) {
        lineTops.push(top);
      }
    }
  } catch (_) { lineTops = []; }
  let line = Math.max(0, Math.round((rect.top - box.top - padTop) / lineHeight));
  let total = Math.max(1, Math.round((target.clientHeight - padTop - padBottom) / lineHeight));
  if (lineTops.length) {
    total = lineTops.length;
    const nearest = lineTops.findIndex((top) => Math.abs(top - rect.top) <= lineHeight * 0.55);
    line = nearest >= 0 ? nearest : line;
  }
  return { line: Math.min(line, total - 1), total };
}

function caretViewportX() {
  const selection = window.getSelection && window.getSelection();
  if (!selection || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0).cloneRange();
  range.collapse(true);
  const rect = range.getBoundingClientRect();
  if (!rect || (!rect.height && !rect.width)) return null;
  return rect.left;
}

function targetVisualLineRect(target, lastLine) {
  if (!target) return null;
  try {
    const content = document.createRange();
    content.selectNodeContents(target);
    const rects = Array.from(content.getClientRects())
      .filter((rect) => rect && rect.width > 0 && rect.height > 0);
    if (!rects.length) return null;
    const tops = [];
    for (const rect of rects) {
      const top = Math.round(rect.top);
      if (!tops.includes(top)) tops.push(top);
    }
    tops.sort((a, b) => a - b);
    const top = lastLine ? tops[tops.length - 1] : tops[0];
    const rect = rects.find((item) => Math.abs(Math.round(item.top) - top) <= 1) || rects[0];
    return { top: rect.top, height: rect.height };
  } catch (_) { return null; }
}

function caretOffsetAtViewportPoint(target, x, y) {
  if (!target || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  try {
    let range = null;
    if (document.caretRangeFromPoint) {
      range = document.caretRangeFromPoint(x, y);
    } else if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(x, y);
      if (pos && pos.offsetNode) {
        range = document.createRange();
        range.setStart(pos.offsetNode, pos.offset);
        range.collapse(true);
      }
    }
    if (!range || !target.contains(range.startContainer)) return null;
    const probe = document.createRange();
    probe.selectNodeContents(target);
    probe.setEnd(range.startContainer, range.startOffset);
    return probe.toString().length;
  } catch (_) { return null; }
}

function focusTargetLineAtX(lineIndex, x, atLastLine) {
  const target = document.querySelector(`#codePane .b-target-line[data-line="${lineIndex}"]`);
  if (!target) return focusTargetLine(lineIndex, !atLastLine);
  const row = target.closest(".code-row");
  if (row) revealCodeRow(row);
  const lineRect = targetVisualLineRect(target, atLastLine);
  const offset = lineRect && Number.isFinite(x)
    ? caretOffsetAtViewportPoint(target, x, lineRect.top + Math.min(lineRect.height / 2, 9))
    : null;
  if (offset !== null) {
    placeCaretInTarget(target, offset);
    return true;
  }
  return focusTargetLine(lineIndex, !atLastLine);
}

function moveTargetCaret(delta, x) {
  const active = targetElementOf(document.activeElement) || targetElementOf((window.getSelection() && window.getSelection().anchorNode));
  if (!active) return false;
  const row = active.closest(".code-row");
  if (!row) return false;
  // Paired layout: one .target-text per .code-row. Arrow keys move between
  // adjacent visual lines/rows, not inside a single contenteditable cell.
  const rows = Array.from(document.querySelectorAll("#codePane .code-row"));
  const index = rows.indexOf(row);
  // Source-only scaffold rows can sit between two editable target rows. They
  // are not navigation stops; skip them instead of treating the key as a
  // segment boundary (which made ArrowDown/Up jump a whole segment).
  let next = null;
  let nextTarget = null;
  for (let i = index + delta; i >= 0 && i < rows.length; i += delta) {
    const candidate = rows[i];
    if (!candidate || candidate.classList.contains("source-only")) continue;
    const candidateTarget = candidate.querySelector(".target-text");
    if (!candidateTarget || candidateTarget.isContentEditable === false) continue;
    next = candidate;
    nextTarget = candidateTarget;
    break;
  }
  if (!next || !nextTarget) return false;
  const target = nextTarget;
  // Cross-row movement lands on the destination visual line but keeps the
  // caret's viewport x, so a caret in the middle of a line stays in the middle.
  // Up -> last visual line; down -> first visual line.
  if (Number.isFinite(x)) {
    const line = Number(next.dataset.line) || 0;
    if (focusTargetLineAtX(line, x, delta < 0)) return true;
  }
  const offset = delta < 0 ? String(target.textContent || "").length : 0;
  placeCaretInTarget(target, offset);
  return true;
}

function mergeTargetLineIntoPrevious(target) {
  const seg = segments[state.current];
  const row = target && (target.closest("#codePane .code-row") || target.closest(".b-target-line"));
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

function captureTargetUndo() {
  const seg = segments[state.current];
  if (!seg) return;
  targetUndoState = {
    key: String(seg.key || seg.no),
    lines: Array.isArray(seg.tgtLines) ? seg.tgtLines.slice() : [],
    runs: JSON.parse(JSON.stringify(Array.isArray(seg.tgtRuns) ? seg.tgtRuns : [])),
    tgt: String(seg.tgt || ""),
    at: Date.now(),
  };
}

function restoreTargetUndo() {
  const saved = targetUndoState;
  const seg = segments[state.current];
  if (!saved || !seg || seg.locked || String(seg.key || seg.no) !== saved.key) return false;
  targetUndoState = null;
  seg.tgtLines = saved.lines.slice();
  seg.tgtRuns = JSON.parse(JSON.stringify(saved.runs));
  seg.tgt = saved.tgt;
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  renderEditor(seg);
  saveDraftSoon(seg);
  $("#statusNote").textContent = `第 ${seg.no} 段 · 已撤销上一步删除`;
  return true;
}

function deleteTargetRangePreservingLines(range) {
  captureTargetUndo();
  const target = targetElementOf(range.startContainer);
  const editor = target && target.closest(".b-target-editor");
  if (!editor) return false;
  const lineFor = (node) => {
    const el = node && (node.nodeType === 3 ? node.parentElement : node);
    return el && el.closest ? el.closest(".b-target-line") : null;
  };
  const startLine = lineFor(range.startContainer);
  const endLine = lineFor(range.endContainer);
  if (!startLine || !endLine) return false;
  if (startLine === endLine) {
    range.deleteContents();
  } else {
    const first = document.createRange();
    first.setStart(range.startContainer, range.startOffset);
    first.setEnd(startLine, startLine.childNodes.length);
    first.deleteContents();
    const lines = targetEditorLines();
    const startIndex = lines.indexOf(startLine);
    const endIndex = lines.indexOf(endLine);
    for (let i = startIndex + 1; i < endIndex; i += 1) {
      while (lines[i].firstChild) lines[i].removeChild(lines[i].firstChild);
    }
    const last = document.createRange();
    last.setStart(endLine, 0);
    last.setEnd(range.endContainer, range.endOffset);
    last.deleteContents();
  }
  // Keep a collapsed caret at the original selection start. Collapsing to
  // (startLine, 0) made every same-line Backspace/Delete jump back to the line
  // head after deleting a few selected characters.
  const sel = window.getSelection();
  const caret = document.createRange();
  const startNode = range.startContainer;
  if (startNode && startLine.contains(startNode)) {
    if (startNode.nodeType === 3) {
      caret.setStart(startNode, Math.min(Number(range.startOffset) || 0,
        String(startNode.nodeValue || "").length));
    } else {
      const children = startNode.childNodes || [];
      caret.setStart(startNode, Math.min(Number(range.startOffset) || 0, children.length));
    }
  } else {
    caret.setStart(startLine, 0);
  }
  caret.collapse(true);
  sel.removeAllRanges();
  sel.addRange(caret);
  savedTargetRange = caret.cloneRange();
  markTargetLine(startLine);
  editor.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
  return true;
}

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing) return;
  if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
  if (String(event.key || "").toLowerCase() !== "z") return;
  const target = targetElementOf(event.target)
    || targetElementOf(window.getSelection && window.getSelection().anchorNode);
  if (!target || !target.closest(".b-target-editor")) return;
  if (!targetUndoState || Date.now() - targetUndoState.at > 15000) return;
  event.preventDefault();
  restoreTargetUndo();
}, true);

document.addEventListener("beforeinput", (event) => {
  if (event.defaultPrevented || event.isComposing) return;
  if (event.inputType !== "deleteContentBackward" && event.inputType !== "deleteContentForward") return;
  const sel = window.getSelection && window.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return;
  let anchorTarget = targetElementOf(sel.anchorNode) || targetElementOf(sel.focusNode);
  if (!anchorTarget) anchorTarget = targetEditorLines()[state.currentLine];
  if (!anchorTarget || !anchorTarget.closest(".b-target-editor")) return;
  event.preventDefault();
  deleteTargetRangePreservingLines(sel.getRangeAt(0));
}, true);

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing) return;
  if (event.key !== "Backspace" && event.key !== "Delete") return;
  const sel = window.getSelection && window.getSelection();
  const target = targetElementOf(event.target)
    || targetElementOf(sel && sel.anchorNode)
    || targetEditorLines()[state.currentLine];
  if (!target) return;
  if (!sel || !sel.rangeCount) return;
  if (!sel.isCollapsed && target.closest(".b-target-editor")) {
    event.preventDefault();
    deleteTargetRangePreservingLines(sel.getRangeAt(0));
    return;
  }
  if (event.key !== "Backspace" || !sel.isCollapsed) return;
  if (caretTextOffset(target) !== 0) return;
  const row = target.closest("#codePane .code-row") || target.closest(".b-target-line");
  // At the start of the first target row there is nothing to merge. Letting the
  // browser perform its default Backspace can delete/split the .b-target-line
  // block and leave the caret in a bare root <div>, which then inherits the
  // small UI font. Keep the editable line structure intact.
  if (!row || Number(row.dataset.line) <= 0) {
    event.preventDefault();
    return;
  }
  event.preventDefault();
  mergeTargetLineIntoPrevious(target);
}, true);

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing) return;
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const sel = window.getSelection && window.getSelection();
  const target = targetElementOf(event.target)
    || targetElementOf(sel && sel.anchorNode)
    || targetEditorLines()[state.currentLine];
  if (!target) return;
  const delta = event.key === "ArrowDown" ? 1 : -1;
  const editor = target.closest(".b-target-editor");
  if (editor) {
    const lineEl = target.closest(".b-target-line");
    const lines = targetEditorLines();
    const lineNo = lineEl ? Number(lineEl.dataset.line) || 0 : 0;
    const visual = caretVisualLineInfo(target);
    if (visual) {
      if (delta > 0 && visual.line < visual.total - 1) return;
      if (delta < 0 && visual.line > 0) return;
    }
    event.preventDefault();
    const caretX = caretViewportX();
    if (delta > 0 && lineNo < lines.length - 1) {
      focusTargetLineAtX(Number(lines[lineNo + 1].dataset.line) || lineNo + 1, caretX, false);
      return;
    }
    if (delta < 0 && lineNo > 0) {
      focusTargetLineAtX(Number(lines[lineNo - 1].dataset.line) || lineNo - 1, caretX, true);
      return;
    }
    const next = adjacentVisibleSegment(delta);
    if (next) {
      next._focusOnRender = true;
      next._focusAtLastLine = delta < 0;
      next._focusX = caretX;
      selectSegment(next.no, "auto-advance");
    }
    return;
  }
  const visual = caretVisualLineInfo(target);
  // A wrapped editor line has several visual lines. Let the browser move the
  // caret inside this line until it reaches the first/last visual line.
  if (visual) {
    if (delta > 0 && visual.line < visual.total - 1) return;
    if (delta < 0 && visual.line > 0) return;
  }
  event.preventDefault();
  const caretX = caretViewportX();
  if (moveTargetCaret(delta, caretX)) return;
  // One-visual-line targets at a segment boundary: let the arrow continue to
  // the adjacent segment instead of swallowing the keypress.
  const next = adjacentVisibleSegment(delta);
  if (next) {
    next._focusOnRender = true;
    next._focusAtLastLine = delta < 0;
    next._focusX = caretX;
    selectSegment(next.no, "auto-advance");
  }
}, true);

const ENGINE_AUTO_CLOSE_KEY = "serapi:engineAutoClose";
const QUICK_TERM_KEY = "serapi:quickTermMemory";
const QUICK_TERM_MAP_KEY = "serapi:quickTermMemoryByProject";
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

function quickTermProjectKey() {
  return String(tagProfileProjectKey || "").trim() || "default";
}

function readQuickTermMap() {
  try {
    const data = JSON.parse(localStorage.getItem(QUICK_TERM_MAP_KEY) || "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch (_) { return {}; }
}

function readQuickTermMemory() {
  const map = readQuickTermMap();
  const project = quickTermProjectKey();
  const scoped = map[project];
  if (scoped && scoped.guid) return scoped;
  // One-time migration from the old global selection. Only migrate after the
  // project key is known, and only when the per-project map is empty; never
  // let the legacy entry leak into every other project.
  if (project !== "default" && Object.keys(map).length === 0) {
    try {
      const data = JSON.parse(localStorage.getItem(QUICK_TERM_KEY) || "null");
      if (data && data.guid) {
        map[project] = data;
        localStorage.setItem(QUICK_TERM_MAP_KEY, JSON.stringify(map));
        localStorage.removeItem(QUICK_TERM_KEY);
        return data;
      }
    } catch (_) {}
  }
  return null;
}

function rememberQuickTerm(tbGuid, tbName) {
  if (!tbGuid) return;
  const entry = { guid: String(tbGuid), name: String(tbName || "") };
  const map = readQuickTermMap();
  map[quickTermProjectKey()] = entry;
  try {
    localStorage.setItem(QUICK_TERM_MAP_KEY, JSON.stringify(map));
    localStorage.removeItem(QUICK_TERM_KEY);
  } catch (_) {}
  renderSettingsState();
}

function clearQuickTermMemory() {
  const map = readQuickTermMap();
  delete map[quickTermProjectKey()];
  try {
    localStorage.setItem(QUICK_TERM_MAP_KEY, JSON.stringify(map));
    localStorage.removeItem(QUICK_TERM_KEY);
  } catch (_) {}
  renderSettingsState();
}

function setUpdateState(text) {
  const el = document.querySelector("#updateState");
  if (el) el.textContent = text;
  const home = document.querySelector("#homeUpdateState");
  if (home) home.textContent = text || "尚未检查更新";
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
    try { if (update.latest) localStorage.setItem(UPDATE_SKIP_KEY, update.latest); } catch (_) {}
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
  try { localStorage.setItem(UPDATE_LAST_KEY, String(Date.now())); } catch (_) {}
  if (!update.newer) {
    try { localStorage.removeItem(UPDATE_DEFER_KEY); } catch (_) {}
    setUpdateState(`已是最新版本 ${update.current}`);
    if (manual) showUpdateCheckResult(`已是最新版本 ${update.current}`);
    else toast(`已是最新版本 ${update.current}`);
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
  // Check once on every launch. The update overlay itself is the prompt; user
  // skip/defer choices are still honored by runUpdateCheck(false).
  setTimeout(() => { runUpdateCheck(false).catch(() => {}); }, 2500);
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
    panelOpacity: clamp(cfg.panelOpacity, 0, 100, DEFAULT_WINDOW_BG_CONFIG.panelOpacity),
    editorOpacity: clamp(cfg.editorOpacity, 0, 100, DEFAULT_WINDOW_BG_CONFIG.editorOpacity),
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

let backgroundLumaTone = "light";
let backgroundLumaSeq = 0;

function refreshGlassScrim() {
  const cfg = windowBackgroundConfig || DEFAULT_WINDOW_BG_CONFIG;
  const base = backgroundLumaTone === "dark" ? 0.58
    : (backgroundLumaTone === "mixed" ? 0.46 : 0.36);
  const scrimFor = (opacity, offset) => {
    const rawOpacity = Number(opacity);
    const alpha = Math.max(0.08, Math.min(1,
      (Number.isFinite(rawOpacity) ? rawOpacity : 86) / 100));
    const boost = Math.max(-0.08, Math.min(0.20, (0.55 - alpha) * 0.45));
    const top = Math.max(0.30, Math.min(0.72, base + boost + offset));
    const bottom = Math.max(0.22, Math.min(0.62, top - 0.10));
    return { top, bottom };
  };
  const panel = scrimFor(cfg.panelOpacity, 0.04);
  const editor = scrimFor(cfg.editorOpacity, 0.06);
  const style = document.documentElement.style;
  style.setProperty("--glass-scrim-top", panel.top.toFixed(3));
  style.setProperty("--glass-scrim-bottom", panel.bottom.toFixed(3));
  style.setProperty("--editor-scrim-top", editor.top.toFixed(3));
  style.setProperty("--editor-scrim-bottom", editor.bottom.toFixed(3));
  document.body.classList.toggle("glass-low-alpha",
    Number(cfg.panelOpacity) <= 25 || Number(cfg.editorOpacity) <= 25);
  document.body.dataset.bgLuma = backgroundLumaTone;
}

function setBackgroundLumaTone(tone) {
  backgroundLumaTone = ["light", "mixed", "dark"].includes(tone) ? tone : "light";
  refreshGlassScrim();
}

function scheduleBackgroundLumaSample() {
  const value = backgroundImageValue();
  const seq = ++backgroundLumaSeq;
  if (!value) {
    setBackgroundLumaTone("light");
    return;
  }
  const img = new Image();
  img.onload = () => {
    if (seq !== backgroundLumaSeq) return;
    try {
      const size = 64;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) { setBackgroundLumaTone("mixed"); return; }
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;
      const lums = [];
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 32) continue;
        const l = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
        lums.push(l);
        sum += l;
      }
      if (!lums.length) { setBackgroundLumaTone("light"); return; }
      lums.sort((a, b) => a - b);
      const mean = sum / lums.length;
      const p10 = lums[Math.floor((lums.length - 1) * 0.10)];
      const p90 = lums[Math.floor((lums.length - 1) * 0.90)];
      // Use percentiles, not only the mean: one bright highlight should not
      // make a mostly dark photo look like a light background.
      if (mean >= 0.62 && p10 >= 0.42) setBackgroundLumaTone("light");
      else if (mean <= 0.40 || p90 <= 0.30) setBackgroundLumaTone("dark");
      else setBackgroundLumaTone("mixed");
    } catch (_) {
      setBackgroundLumaTone("mixed");
    }
  };
  img.onerror = () => { if (seq === backgroundLumaSeq) setBackgroundLumaTone("mixed"); };
  img.src = value;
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
  refreshGlassScrim();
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
  scheduleBackgroundLumaSample();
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
  settingQaRules: "quality", settingWordLimits: "quality", settingLineCount: "quality",
  backgroundState: "background", settingBackground: "background",
  updateState: "about", settingUpdate: "about",
};

const SETTINGS_SECTION_KEY = "serapi:lastSettingsSection";
const SETTINGS_SECTIONS = ["appearance", "editor", "memory", "quality", "background", "about"];

function lastSettingsSection() {
  try {
    const value = String(localStorage.getItem(SETTINGS_SECTION_KEY) || "");
    return SETTINGS_SECTIONS.includes(value) ? value : "appearance";
  } catch (_) { return "appearance"; }
}

function showSettingsSection(name) {
  const section = SETTINGS_SECTIONS.includes(String(name || "")) ? String(name) : "appearance";
  const panel = document.querySelector(`[data-settings-panel="${section}"]`);
  if (!panel) return;
  document.querySelectorAll("[data-settings-panel]").forEach((el) => { el.hidden = el !== panel; });
  document.querySelectorAll("#settingsNav [data-settings-section]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.settingsSection === section);
  });
  try { localStorage.setItem(SETTINGS_SECTION_KEY, section); } catch (_) {}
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
  document.querySelectorAll("#uiFontSize button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.uifont === (uiConfig.ui_font_size || "standard"));
  });
  document.querySelectorAll("#tagDisplay button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tagdisplay === uiConfig.tag_display);
  });
  document.querySelectorAll("#lineCountMode button").forEach((btn) => {
    btn.classList.toggle("active", (btn.dataset.linecount || "all") === (uiConfig.line_count_mode || "all"));
  });
  document.querySelectorAll("#lineStyle button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.line === uiConfig.editor_line_style);
  });
  document.querySelectorAll("#hitOrder button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.hitOrder === uiConfig.hit_order);
  });
  document.querySelectorAll("#hitInsertMode button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.hitInsert === (uiConfig.hit_insert_mode || "caret"));
  });
  const currentSettings = (typeof currentProjectProfile === "function")
    ? (currentProjectProfile().settings || {}) : {};
  fillSettingsWordLimits(currentSettings);
  const autoClose = document.querySelector("#engineAutoClose");
  if (autoClose) autoClose.checked = engineAutoCloseEnabled();
  const showContextCard = document.querySelector("#showContextCard");
  if (showContextCard) showContextCard.checked = uiConfig.show_context_card !== false;
  const showDictCard = document.querySelector("#showDictCard");
  if (showDictCard) showDictCard.checked = uiConfig.show_dict_card === true;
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

const TOUR_KEY = "serapi:onboardingTourSeen";
const TOUR_MODE_KEY = "serapi:onboardingTourMode";
const SIMPLE_TOUR_STEPS = [
  { target: ".panel.segments", title: "段列表", body: "这里是文档的全部段落。点击任意段即可切换；顶部可以跳转、筛选和按状态查看进度。" },
  { target: ".editor", title: "编辑区", body: "左侧原文只读，右侧译文可直接编辑。Ctrl+Enter 写回并确认，Ctrl+S 只保存。" },
  { target: "#rail", title: "检查与记忆", body: "右栏集中显示 QA、TM/TB 命中和术语库来源；Ctrl+K 可以检索翻译记忆上下文。" },
  { target: "#moreBtn", title: "更多与设置", body: "字体、标点显形、新手引导和版本更新都在这里。设置会保存在本机。" },
];
const TOUR_ICONS = {
  doc: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 9h6M9 13h6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 5l4 4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  filter: '<path d="M4 6h16l-6 7v5l-4 2v-7z"/>',
  row: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M4 14h16"/>',
  limit: '<path d="M4 8h16M4 12h10M4 16h6"/>',
  check: '<path d="m5 13 4 4L19 7"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>',
  copy: '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"/>',
  term: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 1 4 16.5z"/><path d="M8 7h7M8 10h5"/><path d="M17 16v5M14.5 18.5h5"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  tag: '<path d="M20 13 11 22l-9-9V3h10z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
  quality: '<path d="m12 3 2.6 5.2 5.7.8-4.1 4 1 5.7-5.2-2.7-5.2 2.7 1-5.7-4.1-4 5.7-.8z"/>',
  memory: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  context: '<path d="M4 5h16v12H8l-4 4z"/><path d="M8 9h8M8 13h5"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 1.7-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V20h-2.4v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L8 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 6.8 14H6.7v-2.4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.9L8 8.5l1.7-1.7.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 12.8 6V6h2.4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.7 1.7-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.1V14h-.1a1.7 1.7 0 0 0-1.7 1Z"/>',
};
const DETAILED_TOUR_STEPS = [
  {
    chapter: "01 · 工作区", target: ".crumb", title: "项目与文档",
    body: "顶栏跟着当前 memoQ 文档。",
    features: [["doc", "项目 / 文件"], ["info", "语言方向"]],
  },
  {
    chapter: "01 · 工作区", target: ".command", title: "全局搜索",
    body: "一个入口找段、术语、记忆和命令。",
    features: [["search", "段", "Ctrl K"], ["term", "术语"], ["memory", "记忆"], ["keyboard", "命令"]],
  },
  {
    chapter: "02 · 段列表", target: ".panel.segments .panel-head", title: "段列表",
    body: "段数、跳转、筛选都在这里。",
    features: [["list", "段数"], ["search", "跳转", "Ctrl G"], ["filter", "状态筛选"], ["search", "全文搜索"]],
  },
  {
    chapter: "02 · 段列表", target: "#segList", title: "段行",
    body: "状态、预览和当前段一眼可见。",
    features: [["row", "段号"], ["tag", "状态"], ["list", "点击切换"]],
  },
  {
    chapter: "03 · 编辑器头部", target: "#limitChip", title: "编辑器头部",
    body: "段身份和本段限制。",
    features: [["info", "段号 / rowId"], ["limit", "限制"], ["limit", "原文对照"], ["info", "段信息"]],
  },
  {
    chapter: "03 · 编辑器头部", target: "#editorActions", title: "动作组",
    body: "悬停显示功能和快捷键。",
    features: [["check", "确认", "Ctrl+Enter"], ["save", "保存", "Ctrl+S"], ["copy", "复制原文", "Ctrl+Shift+S"], ["term", "术语", "Ctrl+E"], ["bolt", "快捷术语", "Ctrl+Q"], ["tag", "插入 Tag", "F9"]],
  },
  {
    chapter: "04 · 编辑区", target: ".cols-head", title: "原文与译文",
    body: "左侧只读，右侧可编辑。",
    features: [["doc", "原文只读"], ["edit", "译文编辑"], ["list", "拖分隔条"]],
  },
  {
    chapter: "04 · 编辑区", target: "#codePane", title: "行与 Tag",
    body: "行号、Tag、换行都对齐原文。",
    features: [["row", "行号"], ["tag", "Tag 规则"], ["tag", "F9 插入"], ["list", "换行"]],
  },
  {
    chapter: "04 · 编辑区", target: "#codePane", title: "当前行与标点",
    body: "当前行有底色，标点可显形。",
    features: [["row", "当前行"], ["info", "标点弱 / 强 / 关"], ["info", "点击提示"]],
  },
  {
    chapter: "04 · 编辑区", target: ".editor-foot", title: "键盘与草稿",
    body: "两个核心快捷键，草稿自动保存。",
    features: [["check", "确认", "Ctrl+Enter"], ["save", "保存", "Ctrl+S"], ["save", "本地草稿"]],
  },
  {
    chapter: "05 · 右栏", target: ".qa-section", title: "QA",
    body: "只提醒，不改译文。",
    features: [["quality", "数字"], ["tag", "Tag"], ["term", "术语"], ["row", "行长"]],
  },
  {
    chapter: "05 · 右栏", target: ".hits-section", title: "记忆与术语",
    body: "命中、详情和插入。",
    features: [["memory", "TM"], ["term", "TB"], ["bolt", "AR"], ["keyboard", "双击 / Ctrl+数字"]],
  },
  {
    chapter: "05 · 右栏", target: "#contextPanel", fallback: ["#infoSection", "#rail"], title: "资料区",
    body: "段信息、语境、词典和相似句。",
    features: [["info", "段信息"], ["context", "语境"], ["doc", "词典"], ["search", "相似句"]],
  },
  {
    chapter: "06 · 更多与设置", target: "#moreBtn", title: "更多与设置",
    body: "外观、工具和重看引导。",
    features: [["more", "更多菜单"], ["settings", "设置分类"], ["search", "查找替换"], ["info", "重看引导"]],
  },
];
let tourIndex = 0;
let tourMode = readTourMode();

function readTourMode() {
  try { return localStorage.getItem(TOUR_MODE_KEY) === "simple" ? "simple" : "detailed"; }
  catch (_) { return "detailed"; }
}

function saveTourMode(mode) {
  try { localStorage.setItem(TOUR_MODE_KEY, mode); } catch (_) {}
}

function tourSeen() {
  try { return localStorage.getItem(TOUR_KEY) === "1"; } catch (_) { return true; }
}

function markTourSeen() {
  try { localStorage.setItem(TOUR_KEY, "1"); } catch (_) {}
}

function tourSteps() {
  return tourMode === "simple" ? SIMPLE_TOUR_STEPS : DETAILED_TOUR_STEPS;
}

function currentTourStep() {
  return tourSteps()[tourIndex] || null;
}

function tourChapterNumber(step) {
  const match = /^(\d{2})/.exec(String((step && step.chapter) || ""));
  return Math.max(1, Math.min(6, Number(match && match[1]) || 1));
}

function simpleIndexForChapter(step) {
  const chapter = tourChapterNumber(step);
  if (chapter <= 2) return 0;
  if (chapter <= 4) return 1;
  if (chapter === 5) return 2;
  return 3;
}

function detailedIndexForSimple(simpleIndex) {
  return [2, 6, 10, 13][Math.max(0, Math.min(3, Number(simpleIndex) || 0))] || 0;
}

function tourTarget(step) {
  if (!step) return null;
  const selectors = [step.target].concat(Array.isArray(step.fallback) ? step.fallback : []);
  for (const selector of selectors) {
    if (!selector) continue;
    const target = document.querySelector(selector);
    if (!target) continue;
    const rect = target.getBoundingClientRect();
    if (rect.width >= 4 && rect.height >= 4) return target;
  }
  return null;
}

function positionTour() {
  const layer = document.querySelector("#tourLayer");
  const hole = document.querySelector("#tourHole");
  const card = document.querySelector("#tourCard");
  if (!layer || layer.hidden || !hole || !card) return;
  const step = currentTourStep();
  const target = tourTarget(step);
  let rect = target ? target.getBoundingClientRect() : null;
  if (!rect || rect.width < 4 || rect.height < 4) {
    rect = { left: 24, top: 92, width: Math.max(320, window.innerWidth - 48), height: 220 };
  }
  const pad = 8;
  const left = Math.max(4, rect.left - pad);
  const top = Math.max(4, rect.top - pad);
  const width = Math.min(window.innerWidth - 8, Math.max(40, rect.width + pad * 2));
  const height = Math.min(window.innerHeight - 8, Math.max(40, rect.height + pad * 2));
  hole.style.left = `${left}px`;
  hole.style.top = `${top}px`;
  hole.style.width = `${width}px`;
  hole.style.height = `${height}px`;
  const cardWidth = card.offsetWidth || 398;
  const cardHeight = Math.min(card.offsetHeight || 190, window.innerHeight - 32);
  const below = top + height + 14;
  const cardTop = below + cardHeight < window.innerHeight - 16
    ? below : Math.max(16, top - cardHeight - 14);
  const cardLeft = Math.max(16, Math.min(rect.left, window.innerWidth - cardWidth - 16));
  card.style.left = `${cardLeft}px`;
  card.style.top = `${cardTop}px`;
}

function renderTourStep() {
  const layer = document.querySelector("#tourLayer");
  if (!layer) return;
  const steps = tourSteps();
  const step = steps[tourIndex];
  if (!step) { finishTour(); return; }
  const detailed = tourMode === "detailed";
  const mode = document.querySelector("#tourMode");
  const stepLabel = document.querySelector("#tourStep");
  const chapter = document.querySelector("#tourChapter");
  const title = document.querySelector("#tourTitle");
  const body = document.querySelector("#tourBody");
  const features = document.querySelector("#tourFeatures");
  const progress = document.querySelector("#tourProgress");
  const next = document.querySelector("#tourNext");
  const switcher = document.querySelector("#tourSwitch");
  const card = document.querySelector("#tourCard");
  if (card) {
    card.classList.toggle("is-simple", !detailed);
    card.classList.toggle("is-detailed", detailed);
  }
  if (mode) mode.textContent = detailed ? "新手引导 · 详细版" : "新手引导 · 简洁版";
  if (stepLabel) stepLabel.textContent = `${tourIndex + 1} / ${steps.length}`;
  if (chapter) {
    chapter.hidden = !detailed;
    if (detailed) {
      chapter.innerHTML = `<b>${step.chapter}</b><span>第 ${tourChapterNumber(step)} / 6 分区</span>`;
    }
  }
  if (title) title.textContent = step.title;
  if (body) body.textContent = step.body;
  if (features) {
    const items = detailed && Array.isArray(step.features) ? step.features : [];
    features.hidden = !items.length;
    features.innerHTML = items.map((item) => {
      const icon = TOUR_ICONS[item[0]] || TOUR_ICONS.more;
      const shortcut = item[2] ? `<kbd>${item[2]}</kbd>` : "";
      return `<li><span class="tour-fi"><svg viewBox="0 0 24 24">${icon}</svg></span><b>${item[1]}</b>${shortcut}</li>`;
    }).join("");
  }
  if (progress) {
    progress.hidden = !detailed;
    const current = tourChapterNumber(step);
    progress.innerHTML = [1, 2, 3, 4, 5, 6].map((n) =>
      `<i class="${n < current ? "done" : n === current ? "on" : ""}"></i>`).join("");
  }
  if (next) next.textContent = tourIndex === steps.length - 1 ? "完成" : "下一步";
  if (switcher) switcher.textContent = detailed ? "切换简洁版" : "切换详细版";
  positionTour();
}

function switchTourMode() {
  const step = currentTourStep();
  if (tourMode === "detailed") {
    const simpleIndex = simpleIndexForChapter(step);
    tourMode = "simple";
    saveTourMode(tourMode);
    tourIndex = simpleIndex;
  } else {
    const detailedIndex = detailedIndexForSimple(tourIndex);
    tourMode = "detailed";
    saveTourMode(tourMode);
    tourIndex = detailedIndex;
  }
  renderTourStep();
}

function finishTour() {
  const layer = document.querySelector("#tourLayer");
  if (layer) layer.hidden = true;
  markTourSeen();
}

function startTour(force) {
  if (!segments.length) {
    if (force) toast("先打开一个文档，再查看新手引导");
    return;
  }
  const layer = document.querySelector("#tourLayer");
  if (!layer) return;
  tourIndex = 0;
  layer.hidden = false;
  renderTourStep();
}

function maybeShowTour() {
  if (tourSeen() || !segments.length) return;
  const layer = document.querySelector("#tourLayer");
  if (layer && !layer.hidden) return;
  const welcome = document.querySelector("#welcome");
  if (welcome && !welcome.hidden) return;
  startTour(false);
}

function advanceTour(delta) {
  const steps = tourSteps();
  tourIndex += delta;
  if (tourIndex >= steps.length) finishTour();
  else if (tourIndex < 0) tourIndex = 0;
  else renderTourStep();
}

function initTour() {
  const layer = document.querySelector("#tourLayer");
  if (!layer || initTour.bound) return;
  initTour.bound = true;
  layer.addEventListener("click", (event) => {
    if (event.target.closest("#tourCard")) return;
    advanceTour(1);
  });
  document.querySelector("#tourSkip")?.addEventListener("click", (event) => {
    event.stopPropagation();
    finishTour();
  });
  document.querySelector("#tourNext")?.addEventListener("click", (event) => {
    event.stopPropagation();
    advanceTour(1);
  });
  document.querySelector("#tourSwitch")?.addEventListener("click", (event) => {
    event.stopPropagation();
    switchTourMode();
  });
  document.addEventListener("keydown", (event) => {
    if (layer.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      finishTour();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      advanceTour(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      advanceTour(-1);
    }
  });
  window.addEventListener("resize", () => { if (!layer.hidden) positionTour(); });
  document.querySelector("#replayTour")?.addEventListener("click", () => {
    const settings = document.querySelector("#settings");
    if (settings) settings.hidden = true;
    startTour(true);
  });
}

function initSettings() {
  const overlay = document.querySelector("#settings");
  if (!overlay) return;
  initUpdateProgress();
  initFontSettings();
  initTour();
  applyInfoCollapsed(infoSectionCollapsed());
  document.querySelector("#infoToggleRail")?.addEventListener("click", toggleInfoSection);
  document.querySelector("#infoToggleIcon")?.addEventListener("click", toggleInfoSection);
  document.querySelector("#termBase")?.addEventListener("change", (event) => {
    const select = event.currentTarget;
    const option = select && select.selectedOptions && select.selectedOptions[0];
    if (select && select.value) rememberQuickTerm(select.value, option ? option.textContent : "");
  });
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
  document.querySelectorAll("#hitInsertMode button").forEach((btn) => {
    btn.addEventListener("click", () => saveUiConfig({ hit_insert_mode: btn.dataset.hitInsert }));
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
  document.querySelectorAll("#lineCountMode button").forEach((btn) => {
    btn.addEventListener("click", () => saveUiConfig({ line_count_mode: btn.dataset.linecount === "over" ? "over" : "all" }));
  });
  document.querySelectorAll("#textTone button").forEach((btn) => {
    btn.addEventListener("click", () => saveUiConfig({ text_tone: btn.dataset.texttone }));
  });
  document.querySelectorAll("#uiFontSize button").forEach((btn) => {
    btn.addEventListener("click", () => saveUiConfig({ ui_font_size: btn.dataset.uifont }));
  });
  document.querySelector("#showContextCard")?.addEventListener("change", (event) => {
    saveUiConfig({ show_context_card: !!(event.target && event.target.checked) });
  });
  document.querySelector("#showDictCard")?.addEventListener("change", (event) => {
    saveUiConfig({ show_dict_card: !!(event.target && event.target.checked) });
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
  document.querySelector("#qaOpenMemoq")?.addEventListener("click", () => {
    if (!window.serapiHost || !window.serapiHost.showEngine) {
      toast("当前没有连接到 memoQ");
      return;
    }
    window.serapiHost.showEngine();
    toast("已打开 memoQ；批量 QA 与一致性检查请在 memoQ 中运行");
  });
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
  showSettingsSection(SETTINGS_SECTION_FOR_ID[highlightId] || lastSettingsSection());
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

// Account/server page is an overlay, not a one-way logout. If a workspace is
// already loaded, expose a back action without going through login again.
function syncWelcomeBack() {
  const button = document.querySelector("#welcomeBack");
  if (!button) return;
  const hasWorkspace = (typeof segments !== "undefined" && segments.length > 0)
    || Boolean(String(currentDocumentUrl || virtualDocumentUrl || ""));
  const hasHome = document.body.classList.contains("home-mode");
  button.hidden = !(hasWorkspace || hasHome);
  button.textContent = hasWorkspace ? "返回工作区" : "返回首页";
}

document.querySelector("#welcomeBack")?.addEventListener("click", () => {
  const welcome = document.querySelector("#welcome");
  if (welcome) welcome.hidden = true;
});

const REMEMBER_DOC_KEY = "serapi:rememberLastDocument";
const LAST_DOC_KEY = "serapi:lastDocumentUrl";
let homeConfig = null;
let homeAutoRestoreTimer = 0;
let homeAutoLoading = false;
let engineAuthRequired = false;

function readRememberLastDocument() {
  try {
    const raw = localStorage.getItem(REMEMBER_DOC_KEY);
    return raw === null ? true : raw === "1";
  } catch (_) { return true; }
}

function writeRememberLastDocument(enabled) {
  try { localStorage.setItem(REMEMBER_DOC_KEY, enabled ? "1" : "0"); } catch (_) {}
  if (!enabled) clearLastDocument();
  syncRememberDocumentControl();
}

function readLastDocument() {
  try {
    return String(localStorage.getItem(LAST_DOC_KEY) || "").trim();
  } catch (_) { return ""; }
}

function writeLastDocument(url) {
  const text = String(url || "").trim();
  if (!text || !/^https?:\/\//i.test(text)) return;
  try { localStorage.setItem(LAST_DOC_KEY, text); } catch (_) {}
  updateHomeActions();
}

function clearLastDocument() {
  try { localStorage.removeItem(LAST_DOC_KEY); } catch (_) {}
  updateHomeActions();
}

function sameOrigin(a, b) {
  try { return new URL(a).origin === new URL(b).origin; } catch (_) { return false; }
}

function isDocumentUrl(url) {
  try {
    const path = new URL(String(url || "")).pathname || "";
    return /\/memoqweb\/editor\/projects\/[^/]+\/docs\//i.test(path);
  } catch (_) { return false; }
}

function syncRememberDocumentControl() {
  const box = document.querySelector("#rememberDocument");
  if (box) box.checked = readRememberLastDocument();
}

function updateHomeActions() {
  const config = homeConfig || {};
  const server = String(config.memoq_url || "").trim();
  const remember = readRememberLastDocument();
  const last = remember ? readLastDocument() : "";
  const hasLast = !!(last && (!server || sameOrigin(last, server)));
  const connect = document.querySelector("#homeConnect");
  const openLast = document.querySelector("#homeOpenLast");
  const openEngine = document.querySelector("#homeOpenEngine");
  if (connect) connect.textContent = server ? "更换连接" : "连接 memoQ";
  if (openLast) openLast.hidden = !hasLast;
  if (openEngine) openEngine.hidden = !server;
}

function setHomeStatus(text, tone) {
  const el = document.querySelector("#homeStatus");
  if (!el) return;
  el.textContent = String(text || "");
  el.classList.toggle("loading", tone === "loading");
  el.classList.toggle("error", tone === "error");
  el.classList.toggle("connected", tone === "connected");
}

function showHomeView() {
  const home = document.querySelector("#homeScreen");
  if (!home) return;
  document.body.classList.add("workspace-empty", "home-mode");
  home.hidden = false;
  const welcome = document.querySelector("#welcome");
  if (welcome) welcome.hidden = true;
  updateDataSource();
}

function enterWorkspaceView() {
  const home = document.querySelector("#homeScreen");
  if (home) home.hidden = true;
  document.body.classList.remove("workspace-empty", "home-mode");
  const welcome = document.querySelector("#welcome");
  if (welcome) welcome.hidden = true;
  homeAutoLoading = false;
  clearTimeout(homeAutoRestoreTimer);
}

function openConnectionSheet() {
  const welcome = document.querySelector("#welcome");
  if (!welcome) return;
  welcome.hidden = false;
  if (typeof syncWelcomeBack === "function") syncWelcomeBack();
  if (typeof welcomeRefreshHistory === "function") welcomeRefreshHistory().catch(() => {});
  const input = document.querySelector("#serverInput");
  if (input) setTimeout(() => { try { input.focus(); input.select(); } catch (_) {} }, 30);
}

async function rememberCurrentDocument() {
  if (!readRememberLastDocument()) return;
  const host = window.serapiHost;
  if (!host || !host.info) return;
  try {
    const info = await host.info();
    const url = String((info && info.engineUrl) || "");
    if (isDocumentUrl(url)) writeLastDocument(url);
  } catch (_) {}
}

function handleEngineRoute(data) {
  const kind = String((data && data.kind) || "");
  if (!kind) return;
  if (kind === "document") {
    engineAuthRequired = false;
    if (document.body.classList.contains("home-mode")) {
      setHomeStatus("文档已打开，正在载入工作区…", "loading");
    }
    return;
  }
  if (!document.body.classList.contains("home-mode")) return;
  homeAutoLoading = false;
  clearTimeout(homeAutoRestoreTimer);
  if (kind === "login") {
    engineAuthRequired = true;
    setConnectionState(false);
    setHomeStatus("登录已过期。点“连接 memoQ”重新登录。", "error");
  } else if (kind === "server") {
    engineAuthRequired = false;
    setConnectionState(true);
    setHomeStatus("已连接 memoQ。打开任务列表选择文档。", "connected");
    updateHomeActions();
  }
}

async function maybeRestoreSession(config) {
  const host = window.serapiHost;
  if (!host || !host.loadEngine || !config || !config.memoq_url) {
    setHomeStatus("还没有连接 memoQ。连接后就可以开始翻译。", "");
    return;
  }
  const server = String(config.memoq_url || "").trim();
  const last = readRememberLastDocument() ? readLastDocument() : "";
  const hasLast = !!(last && sameOrigin(last, server));
  homeAutoLoading = true;
  clearTimeout(homeAutoRestoreTimer);
  setHomeStatus(hasLast ? "正在恢复上次文档…" : "正在连接 memoQ…", "loading");
  updateHomeActions();
  try {
    const loaded = await host.loadEngine(hasLast ? last : server, { show: false });
    if (!loaded || !loaded.ok) {
      homeAutoLoading = false;
      setHomeStatus("连接失败。点“连接 memoQ”重试。", "error");
      return;
    }
    homeAutoRestoreTimer = setTimeout(() => {
      if (!document.body.classList.contains("home-mode") || !homeAutoLoading) return;
      homeAutoLoading = false;
      setHomeStatus("连接超时。点“连接 memoQ”或“打开 memoQ”继续。", "error");
      updateHomeActions();
    }, 15000);
  } catch (_) {
    homeAutoLoading = false;
    setHomeStatus("连接失败。点“连接 memoQ”重试。", "error");
  }
}

function initHome(config) {
  homeConfig = config || {};
  showHomeView();
  updateHomeActions();
  const recent = document.querySelector("#homeRecent");
  if (recent) {
    const names = homeConfig.server_names || {};
    const items = (homeConfig.server_history || []).filter(Boolean).slice(0, 4);
    recent.innerHTML = items.map((url) => {
      let host = url;
      try { host = new URL(url).host || url; } catch (_) {}
      const label = names[url] ? names[url] + " · " + host : host;
      return `<button type="button" data-home-server="${esc(url)}">${esc(label)}</button>`;
    }).join("");
    recent.hidden = !items.length;
    recent.querySelectorAll("[data-home-server]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.querySelector("#serverInput");
        if (input) input.value = btn.dataset.homeServer || "";
        openConnectionSheet();
      });
    });
  }
  setHomeStatus(homeConfig.memoq_url ? "正在准备上次的会话…" : "还没有连接 memoQ。连接后就可以开始翻译。", homeConfig.memoq_url ? "loading" : "");
}

function initHomeBindings() {
  if (initHomeBindings.bound) return;
  initHomeBindings.bound = true;
  document.querySelector("#homeConnect")?.addEventListener("click", () => openConnectionSheet());
  document.querySelector("#homeOpenLast")?.addEventListener("click", async () => {
    const last = readLastDocument();
    if (!last) { openConnectionSheet(); return; }
    setHomeStatus("正在打开上次文档…", "loading");
    const host = window.serapiHost;
    if (host && host.loadEngine) {
      const loaded = await host.loadEngine(last, { show: false }).catch(() => null);
      if (!loaded || !loaded.ok) setHomeStatus("上次文档打不开，点“连接 memoQ”重试。", "error");
    }
  });
  document.querySelector("#homeOpenEngine")?.addEventListener("click", async () => {
    const host = window.serapiHost;
    if (!host) return;
    if (homeConfig && homeConfig.memoq_url && host.loadEngine) {
      const loaded = await host.loadEngine(homeConfig.memoq_url, { show: true }).catch(() => null);
      if (!loaded || !loaded.ok) { openConnectionSheet(); return; }
    } else if (host.showEngine) {
      host.showEngine();
    }
  });
  document.querySelector("#homeSettings")?.addEventListener("click", () => openSettings());
  document.querySelector("#homeCheckUpdate")?.addEventListener("click", () => runUpdateCheck(true));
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
  // The connection form is an explicit surface. Boot shows home instead;
  // ?welcome remains available for diagnostics and smoke tests.
  const shouldShow = !!forceShow || force;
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
  syncRememberDocumentControl();
  const rememberDocument = document.querySelector("#rememberDocument");
  rememberDocument?.addEventListener("change", () => {
    writeRememberLastDocument(!!rememberDocument.checked);
  });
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
    const rememberDoc = document.querySelector("#rememberDocument");
    writeRememberLastDocument(!rememberDoc || !!rememberDoc.checked);
    const previousLast = readLastDocument();
    if (previousLast && !sameOrigin(previousLast, raw)) clearLastDocument();
    homeConfig = Object.assign({}, homeConfig || {}, { memoq_url: raw });
    updateHomeActions();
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
  return config;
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
  if (e.key.toLowerCase() === "k" && !e.shiftKey) {
    e.preventDefault();
    openConcordance("");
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
    const visible = visibleHits()[Number(e.key) - 1];
    insertHit(visible ? selectHits().indexOf(visible) : -1);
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

const SIMILAR_FLOAT_KEY = "serapi:similarFloat";

function readSimilarFloatState() {
  try {
    const raw = JSON.parse(localStorage.getItem(SIMILAR_FLOAT_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch (_) { return {}; }
}

function saveSimilarFloatState(patch) {
  try {
    localStorage.setItem(SIMILAR_FLOAT_KEY, JSON.stringify({
      ...readSimilarFloatState(), ...patch,
    }));
  } catch (_) {}
}

function clampSimilarFloat(rect) {
  const margin = 8;
  const maxW = Math.max(340, window.innerWidth - margin * 2);
  const maxH = Math.max(240, window.innerHeight - margin * 2);
  const w = Math.min(Math.max(340, Number(rect.width) || 408), maxW);
  const h = Math.min(Math.max(240, Number(rect.height) || 330), maxH);
  const x = Math.min(Math.max(margin, Number(rect.left) || 0), Math.max(margin, window.innerWidth - w - margin));
  const y = Math.min(Math.max(margin, Number(rect.top) || 0), Math.max(margin, window.innerHeight - h - margin));
  return { left: x, top: y, width: w, height: h };
}

function initSimilarOverlay() {
  const button = document.querySelector("#similarToggle");
  const drawer = document.querySelector("#similarOverlay");
  if (!button || !drawer) return;
  const close = document.querySelector("#similarClose");
  const collapse = document.querySelector("#similarCollapse");
  const reset = document.querySelector("#similarReset");
  const drag = document.querySelector("#similarDrag");
  const resize = document.querySelector("#similarResize");
  let dragState = null;
  let resizeState = null;

  const applyGeometry = () => {
    const saved = readSimilarFloatState();
    if (saved.left !== undefined && saved.top !== undefined) {
      const rect = clampSimilarFloat({
        left: saved.left, top: saved.top, width: saved.width, height: saved.height,
      });
      drawer.style.left = rect.left + "px";
      drawer.style.top = rect.top + "px";
      drawer.style.right = "auto";
      drawer.style.bottom = "auto";
      drawer.style.width = rect.width + "px";
      drawer.style.height = saved.collapsed ? "" : rect.height + "px";
    } else {
      drawer.style.left = "";
      drawer.style.top = "";
      drawer.style.right = "";
      drawer.style.bottom = "";
      drawer.style.width = "";
      drawer.style.height = "";
    }
    drawer.classList.toggle("collapsed", !!saved.collapsed);
    drawer.classList.toggle("wide", drawer.getBoundingClientRect().width >= 540);
    if (collapse) collapse.textContent = saved.collapsed ? "□" : "—";
  };

  const open = () => {
    drawer.hidden = false;
    applyGeometry();
    renderSimilar();
    button.classList.add("active");
    button.setAttribute("aria-expanded", "true");
    // Deliberately no focus(): the editor caret must stay where it was.
  };
  const shut = () => {
    drawer.hidden = true;
    button.classList.remove("active");
    button.setAttribute("aria-expanded", "false");
  };
  button.setAttribute("aria-expanded", "false");
  button.addEventListener("click", () => {
    if (drawer.hidden) open(); else shut();
  });
  close?.addEventListener("click", shut);
  collapse?.addEventListener("click", () => {
    const collapsed = !drawer.classList.contains("collapsed");
    drawer.classList.toggle("collapsed", collapsed);
    saveSimilarFloatState({ collapsed });
    if (collapse) collapse.textContent = collapsed ? "□" : "—";
    if (!collapsed) applyGeometry();
  });
  reset?.addEventListener("click", () => {
    try { localStorage.removeItem(SIMILAR_FLOAT_KEY); } catch (_) {}
    drawer.style.cssText = "";
    drawer.classList.remove("collapsed", "wide");
    drawer.hidden = false;
    renderSimilar();
  });

  drag?.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || (event.target.closest && event.target.closest("button"))) return;
    const rect = drawer.getBoundingClientRect();
    dragState = { dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    drag.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  });
  drag?.addEventListener("pointermove", (event) => {
    if (!dragState) return;
    const rect = drawer.getBoundingClientRect();
    const next = clampSimilarFloat({
      left: event.clientX - dragState.dx, top: event.clientY - dragState.dy,
      width: rect.width, height: rect.height,
    });
    drawer.style.left = next.left + "px";
    drawer.style.top = next.top + "px";
    drawer.style.right = "auto";
    drawer.style.bottom = "auto";
  });
  const endDrag = () => {
    if (!dragState) return;
    dragState = null;
    const rect = drawer.getBoundingClientRect();
    saveSimilarFloatState({ left: Math.round(rect.left), top: Math.round(rect.top),
      width: Math.round(rect.width), height: Math.round(rect.height) });
  };
  drag?.addEventListener("pointerup", endDrag);
  drag?.addEventListener("pointercancel", endDrag);

  resize?.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const rect = drawer.getBoundingClientRect();
    resizeState = { x: event.clientX, y: event.clientY, width: rect.width, height: rect.height };
    resize.setPointerCapture?.(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });
  resize?.addEventListener("pointermove", (event) => {
    if (!resizeState) return;
    const next = clampSimilarFloat({
      left: drawer.getBoundingClientRect().left, top: drawer.getBoundingClientRect().top,
      width: resizeState.width + (event.clientX - resizeState.x),
      height: resizeState.height + (event.clientY - resizeState.y),
    });
    drawer.style.width = next.width + "px";
    drawer.style.height = next.height + "px";
    drawer.classList.toggle("wide", next.width >= 540);
  });
  const endResize = () => {
    if (!resizeState) return;
    resizeState = null;
    const rect = drawer.getBoundingClientRect();
    saveSimilarFloatState({ left: Math.round(rect.left), top: Math.round(rect.top),
      width: Math.round(rect.width), height: Math.round(rect.height) });
  };
  resize?.addEventListener("pointerup", endResize);
  resize?.addEventListener("pointercancel", endResize);

  window.addEventListener("resize", () => {
    if (!drawer.hidden) applyGeometry();
  });
  document.addEventListener("keydown", (event) => {
    // Escape only when the floating panel itself has focus; editing the
    // workspace must not close it accidentally.
    if (event.key === "Escape" && !drawer.hidden && drawer.contains(document.activeElement)) shut();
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
      requestAnimationFrame(syncTargetEditorLayout);
      requestAnimationFrame(schedulePunctuationView);
    });
  }
  initSimilarOverlay();
  initSimilarScan();
  initSplitter();
  initSegmentScrollLoader();
  initEditorActions();
  initDictionarySelection();
  document.body.classList.add("workspace-empty");
  await loadWorkspaceSnapshot();
  await refreshTagProfile(true);
  const config = await initWelcome(false);
  // initWelcome already read the persisted config. Keep it available in the
  // workspace branch too, so "切换文档" uses the configured memoQ root instead
  // of guessing a /memoqweb/editor/ route.
  homeConfig = config || homeConfig || {};
  initSettings();
  initOverlays();
  initEngineEvents();
  loadBuildInfo();
  maybeAutoUpdateCheck();
  if (!segments.length) {
    initHomeBindings();
    initHome(config);
    scheduleEngineRefresh(1200);
    pollEngineForRealRows();
    maybeRestoreSession(config);
    return;
  }
  enterWorkspaceView();
  renderSegmentList();
  renderContext();
  renderEditor(segments[state.current]);
  renderQA();
  renderHits();
  initSplitter();
  initSegmentScrollLoader();
  resetHeaderPlaceholder();
  scheduleStatusSync(900);
  setInterval(() => { if (workspaceSource === "engine-listRows") refreshPageMeta(); }, 5000);
  scheduleEngineRefresh(2500);
  pollEngineForRealRows();
  loadSegmentDetail(state.current);
}
document.querySelector("#tmCompareRestore")?.addEventListener("click", restoreTmCompare);
initHitMenu();
bootWorkspace();
