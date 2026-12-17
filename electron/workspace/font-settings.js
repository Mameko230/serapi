/* Font settings and script-run splitting. UI/editor font tokens only. */
(function () {
  if (window.SerapiFontSettings) return;

  function create(deps) {
    const document = deps.document;
    const storage = deps.storage;
    const getProjectInfo = deps.getProjectInfo;
    const esc = deps.esc;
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
    const raw = JSON.parse(storage.getItem(FONT_SETTINGS_KEY) || "null");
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
  try { storage.setItem(FONT_SETTINGS_KEY, JSON.stringify(fontSettings)); } catch (_) {}
}

function cssFontFamily(value, fallback) {
  const raw = String(value || "").trim();
  if (!raw) return fallback;
  return raw.includes(",") ? raw : `"${raw.replace(/"/g, "")}", ${fallback}`;
}

const CJK_SCRIPT_CHAR = /[\u2e80-\u2fff\u3000-\u303f\u3040-\u30ff\u31f0-\u31ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef\uac00-\ud7af]/;
const LATIN_SCRIPT_CHAR = /[A-Za-z0-9\u00c0-\u024f\uff10-\uff19\uff21-\uff3a\uff41-\uff5a]/;
const CONTEXT_QUOTE_CHARS = new Set("“”‘’");
const CJK_QUOTE_CHARS = new Set("「」『』");

function fontScriptFallback(side) {
  const lang = currentFontLang(side === "source" ? "source" : "target");
  return /^(ja|jp|zh|chi|ko|kor)/i.test(lang) ? "cjk" : "latin";
}

function splitScriptRuns(text, fallback) {
  const chars = Array.from(String(text || ""));
  const classes = chars.map((ch) => {
    // Fullwidth ASCII letters/digits are Latin even though the broad CJK block
    // also contains fullwidth punctuation and halfwidth katakana.
    if (LATIN_SCRIPT_CHAR.test(ch)) return "latin";
    if (CJK_SCRIPT_CHAR.test(ch)) return "cjk";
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
  return normalizeFontLang(role === "source" ? getProjectInfo().sourceLang : getProjectInfo().targetLang);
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
  if (sourceNote) sourceNote.textContent = getProjectInfo().sourceLang
    ? `当前原文语言：${getProjectInfo().sourceLang}；按语言共享字体` : "留空跟随项目原文语言";
  if (targetNote) targetNote.textContent = getProjectInfo().targetLang
    ? `当前译文语言：${getProjectInfo().targetLang}；按语言共享字体` : "留空跟随项目译文语言";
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

    return {
      init: initFontSettings,
      apply: applyFontSettings,
      read: readFontSettings,
      save: saveFontSettings,
      splitScriptRuns,
      fontScriptFallback,
    };
  }

  window.SerapiFontSettings = { create };
})();
