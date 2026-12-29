/* Workspace theme tokens and persisted UI config application. */
(function () {
  if (window.SerapiUiConfig) return;

  function create(deps) {
    const document = deps.document;
const LEGACY_OUTER_THEMES = { teal: "paper", blue: "mist", violet: "mist", warm: "paper", dark: "graphite" };
const LEGACY_EDITOR_THEMES = { light: "follow", sepia: "follow", green: "follow", dark: "graphite" };
const OUTER_THEMES = ["paper", "mist", "graphite"];
const EDITOR_THEMES = ["follow", "paper", "mist", "graphite"];
const TAG_PALETTES = ["follow", "neutral", "jade", "mist", "plum", "sand", "rose"];

function applyUiConfig(config) {
  if (!config) return;
  const current = deps.getUiConfig();
  const previousFilterKeep = current.filter_keep_on_status_change !== false;
  const outer = LEGACY_OUTER_THEMES[config.outer_theme] || config.outer_theme || current.outer_theme;
  const editorTheme = LEGACY_EDITOR_THEMES[config.editor_theme] || config.editor_theme || current.editor_theme;
  const palette = config.tag_palette || current.tag_palette || "follow";
  const next = {
    outer_theme: OUTER_THEMES.includes(outer) ? outer : "paper",
    editor_theme: EDITOR_THEMES.includes(editorTheme) ? editorTheme : "follow",
    tag_palette: TAG_PALETTES.includes(palette) ? palette : "follow",
    editor_font_size: Number(config.editor_font_size) || current.editor_font_size,
    detail_font_size: Math.min(20, Math.max(13, Number(config.detail_font_size)
      || Number(current.detail_font_size) || 16)),
    editor_line_style: config.editor_line_style || current.editor_line_style,
    tag_display: config.tag_display || current.tag_display,
    hit_order: config.hit_order === "tb" ? "tb" : "tm",
    hit_insert_mode: config.hit_insert_mode === "replace" ? "replace" : "caret",
    line_count_mode: config.line_count_mode === "over" ? "over" : "all",
    text_tone: ["standard", "strong", "high"].includes(config.text_tone)
      ? config.text_tone : (current.text_tone || "standard"),
    ui_font_size: ["standard", "comfortable"].includes(config.ui_font_size)
      ? config.ui_font_size : (current.ui_font_size || "comfortable"),
    show_dict_card: config.show_dict_card === undefined
      ? (current.show_dict_card === true) : config.show_dict_card === true,
    dict_personal_first: config.dict_personal_first === undefined
      ? (current.dict_personal_first !== false) : config.dict_personal_first !== false,
    filter_keep_on_status_change: config.filter_keep_on_status_change === undefined
      ? previousFilterKeep : config.filter_keep_on_status_change !== false,
  };
  deps.setUiConfig(next);
  if (previousFilterKeep && !next.filter_keep_on_status_change
      && typeof deps.onFilterRetentionDisabled === "function") {
    deps.onFilterRetentionDisabled();
  }
  document.body.classList.remove(
    "dark", "theme-blue", "theme-violet", "theme-warm",
    "theme-paper", "theme-mist", "theme-graphite",
    "tag-palette-neutral", "tag-palette-jade", "tag-palette-mist",
    "tag-palette-plum", "tag-palette-sand", "tag-palette-rose",
    "text-tone-standard", "text-tone-strong", "text-tone-high",
  );
  document.body.classList.add("theme-" + next.outer_theme);
  document.body.classList.add("text-tone-" + next.text_tone);
  document.body.classList.toggle("ui-font-comfortable", next.ui_font_size === "comfortable");
  const nextRowEstimate = next.ui_font_size === "comfortable" ? 74 : 64;
  if (deps.getRowEstimate() !== nextRowEstimate) {
    deps.setRowEstimate(nextRowEstimate);
    deps.clearRowHeights();
    if (deps.getSegments().length && document.querySelector("#segList")) deps.renderSegmentList();
  }
  document.body.classList.toggle("dark", next.outer_theme === "graphite");
  const startupTone = next.outer_theme === "graphite" ? "dark" : "light";
  try { if (typeof localStorage !== "undefined") localStorage.setItem("serapi:startup-tone", startupTone); } catch (_) {}
  const startupSplash = document.querySelector("#startupSplash");
  if (startupSplash) startupSplash.dataset.tone = startupTone;
  if (next.tag_palette !== "follow") document.body.classList.add("tag-palette-" + next.tag_palette);
  document.documentElement.style.setProperty("--editor-fs", next.editor_font_size + "px");
  document.documentElement.style.setProperty("--detail-content-size", next.detail_font_size + "px");
  const body = document.querySelector(".editor-body");
  if (body) body.classList.toggle("focus-lines", next.editor_line_style === "focus");
  const editor = document.querySelector(".editor");
  if (editor) {
    editor.classList.remove(
      "editor-theme-light", "editor-theme-sepia", "editor-theme-dark", "editor-theme-green",
      "editor-theme-paper", "editor-theme-mist", "editor-theme-graphite",
    );
    const resolvedEditor = next.editor_theme === "follow" ? next.outer_theme : next.editor_theme;
    editor.classList.add("editor-theme-" + resolvedEditor);
  }
  deps.renderSettingsState();
  deps.applyWorkspaceCardVisibility();
  if (deps.getSegments().length) deps.renderEditor(deps.getSegments()[deps.getState().current]);
}

    return { apply: applyUiConfig };
  }

  window.SerapiUiConfig = { create };
})();
