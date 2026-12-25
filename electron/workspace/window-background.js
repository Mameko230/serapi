/* Window background image/luma/glass scrim state. */
(function () {
  if (window.SerapiWindowBackground) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const storage = deps.storage;
const WINDOW_BG_KEY = "serapi:windowBackground";
const WINDOW_BG_CONFIG_KEY = "serapi:windowBackgroundConfig";
const DEFAULT_WINDOW_BG_CONFIG = { intensity: 24, blur: 12, dim: 18, panelOpacity: 86, editorOpacity: 96, fit: "cover", edgeOnly: false, clearMode: false };
// E395: clear mode keeps a weak reading scrim so body text keeps contrast, but
// lowers it enough for the sharp wallpaper to show through the panels again.
const CLEAR_MODE_SCRIM_FACTOR = 0.45;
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
    clearMode: !!cfg.clearMode,
  };
}

function loadWindowBackgroundConfig() {
  try {
    windowBackgroundConfig = normalizeWindowBgConfig(JSON.parse(storage.getItem(WINDOW_BG_CONFIG_KEY) || "null"));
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
  const clearMode = !!cfg.clearMode;
  const base = backgroundLumaTone === "dark" ? 0.58
    : (backgroundLumaTone === "mixed" ? 0.46 : 0.36);
  const scrimFor = (opacity, offset) => {
    const rawOpacity = Number(opacity);
    const alpha = Math.max(0.08, Math.min(1,
      (Number.isFinite(rawOpacity) ? rawOpacity : 86) / 100));
    const boost = Math.max(-0.08, Math.min(0.20, (0.55 - alpha) * 0.45));
    const top = Math.max(0.30, Math.min(0.72, base + boost + offset));
    const bottom = Math.max(0.22, Math.min(0.62, top - 0.10));
    if (!clearMode) return { top, bottom };
    return { top: top * CLEAR_MODE_SCRIM_FACTOR, bottom: bottom * CLEAR_MODE_SCRIM_FACTOR };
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
  const img = new window.Image();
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
    ? `已设置自定义背景 · ${cfg.intensity}% / ${cfg.blur}px / ${cfg.dim}% · 面板 ${cfg.panelOpacity}% / 编辑器 ${cfg.editorOpacity}%${cfg.clearMode ? " · 清晰模式" : ""}`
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
  const clearMode = document.querySelector("#bgClearMode");
  if (intensity && Number(intensity.value) !== cfg.intensity) intensity.value = String(cfg.intensity);
  if (blur && Number(blur.value) !== cfg.blur) blur.value = String(cfg.blur);
  if (dim && Number(dim.value) !== cfg.dim) dim.value = String(cfg.dim);
  if (panelOpacity && Number(panelOpacity.value) !== cfg.panelOpacity) panelOpacity.value = String(cfg.panelOpacity);
  if (editorOpacity && Number(editorOpacity.value) !== cfg.editorOpacity) editorOpacity.value = String(cfg.editorOpacity);
  if (fit && fit.value !== cfg.fit) fit.value = cfg.fit;
  if (edge) edge.checked = !!cfg.edgeOnly;
  if (clearMode) clearMode.checked = !!cfg.clearMode;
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
  document.body.classList.toggle("bg-clear", !!cfg.clearMode && !!backgroundImageValue());
  refreshGlassScrim();
  if (persist) {
    try { storage.setItem(WINDOW_BG_CONFIG_KEY, JSON.stringify(cfg)); } catch (_) {}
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
    clearMode: value("#bgClearMode") ? value("#bgClearMode").checked : windowBackgroundConfig.clearMode,
  });
}

function dataUrlToBlob(dataUrl) {
  const match = /^data:([^;]+);base64,([\s\S]+)$/.exec(String(dataUrl || ""));
  if (!match) return null;
  const binary = window.atob(match[2]);
  const bytes = new window.Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new window.Blob([bytes], { type: match[1] || "image/png" });
}

function backgroundDisplayCss(value) {
  if (!value) return "none";
  try {
    const blob = dataUrlToBlob(value);
    if (blob) {
      if (windowBackgroundObjectUrl) window.URL.revokeObjectURL(windowBackgroundObjectUrl);
      windowBackgroundObjectUrl = window.URL.createObjectURL(blob);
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
      if (value) storage.setItem(WINDOW_BG_KEY, value);
      else storage.removeItem(WINDOW_BG_KEY);
    } catch (_) {}
    persistBackgroundToHost();
  }
  applyWindowBackgroundConfig(windowBackgroundConfig, false);
}

async function restoreWindowBackground() {
  loadWindowBackgroundConfig();
  let localImage = "";
  try { localImage = storage.getItem(WINDOW_BG_KEY) || ""; } catch (_) {}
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
  // The first run after an upgrade may only have storage (or neither);
  // copy it into the stable user-data file so the next upgrade keeps it.
  if (image && !hostImage) persistBackgroundToHost();
}

    return {
      apply: applyWindowBackground,
      applyConfig: applyWindowBackgroundConfig,
      readConfigFromControls: readWindowBackgroundConfigFromControls,
      restore: restoreWindowBackground,
      imageValue: backgroundImageValue,
    };
  }

  window.SerapiWindowBackground = { create };
})();
