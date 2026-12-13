/* Tag rules editor: builder, suggestions, persistence and overlay open/close. */
(function () {
  if (window.SerapiTagRulesEditor) return;

  function create(deps) {
    const document = deps.document;
    const storage = deps.storage;
    const esc = deps.esc;
    const getTagRules = deps.getTagRules;
    const setTagRules = deps.setTagRules;
    const defaultTagRules = deps.defaultTagRules;
    const tagRulesKey = deps.tagRulesKey;
    const getSegments = deps.getSegments;
    const getState = deps.getState;
    function ruleEntries(key) { const raw = getTagRules()[key]; return Array.isArray(raw) ? raw : []; }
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
  const raw = getTagRules()[key];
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
  const seg = getSegments()[getState().current];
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
  const seg = getSegments()[getState().current];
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
  const color = document.querySelector("#ruleColorValue");
  const kind = document.querySelector("#ruleKind");
  if (color && kind) color.style.display = kind.value === "colorTags" ? "" : "none";
}

function addTagRuleFromBuilder() {
  const kind = document.querySelector("#ruleKind");
  const patternInput = document.querySelector("#rulePattern");
  const closeInput = document.querySelector("#ruleClose");
  const colorInput = document.querySelector("#ruleColorValue");
  const wildcard = document.querySelector("#ruleWildcard");
  const key = kind ? kind.value : "newlineTags";
  let pattern = String(patternInput && patternInput.value || "").trim();
  if (!pattern) { deps.toast("先输入 Tag 模式"); return; }
  if (wildcard && wildcard.checked && pattern.indexOf("*") < 0) pattern += "*";
  const entry = { pattern };
  const close = String(closeInput && closeInput.value || "").trim();
  if (close) entry.close = close;
  if (key === "colorTags") entry.color = String(colorInput && colorInput.value || "#e11d48");
  if (!Array.isArray(getTagRules()[key])) getTagRules()[key] = [];
  getTagRules()[key].push(entry);
  if (patternInput) patternInput.value = "";
  if (closeInput) closeInput.value = "";
  renderTagRulesEditor();
  if (patternInput) patternInput.focus();
}

function deleteTagRule(key, index) {
  if (!Array.isArray(getTagRules()[key])) return;
  getTagRules()[key].splice(index, 1);
  renderTagRulesEditor();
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

function applyRuleProjection(before) {
  if (!getSegments().length) return;
  const seg = getSegments()[getState().current];
  const after = deps.tagRuleStructureSignature ? deps.tagRuleStructureSignature(seg) : "";
  // Newline rules change visual line structure and need the existing row
  // projection. Pure pill styles never rebuild the editor or canonical Tokens.
  if (before !== after) deps.renderEditor(seg);
  else if (deps.refreshTagRuleProjection) deps.refreshTagRuleProjection(seg);
  else deps.renderEditor(seg);
}

function saveTagRulesEditor() {
  const seg = getSegments()[getState().current];
  const before = deps.tagRuleStructureSignature ? deps.tagRuleStructureSignature(seg) : "";
  const next = {};
  for (const key of Object.keys(TAG_RULE_FIELDS)) {
    const el = document.querySelector(TAG_RULE_FIELDS[key]);
    next[key] = parseRuleLines(key, el ? el.value : "");
  }
  setTagRules(next);
  try { storage.setItem(tagRulesKey, deps.persistenceCore.serializeTagRules(next)); } catch (_) {}
  closeTagRules();
  applyRuleProjection(before);
  deps.toast("Tag 规则已保存");
}

function resetTagRulesEditor() {
  const seg = getSegments()[getState().current];
  const before = deps.tagRuleStructureSignature ? deps.tagRuleStructureSignature(seg) : "";
  setTagRules(defaultTagRules());
  try { storage.removeItem(tagRulesKey); } catch (_) {}
  renderTagRulesEditor();
  applyRuleProjection(before);
  deps.toast("已恢复默认 Tag 规则");
}

    return {
      open: openTagRules,
      close: closeTagRules,
      save: saveTagRulesEditor,
      reset: resetTagRulesEditor,
      add: addTagRuleFromBuilder,
      remove: deleteTagRule,
      render: renderTagRulesEditor,
      renderList: renderTagRuleList,
    };
  }

  window.SerapiTagRulesEditor = { create };
})();
