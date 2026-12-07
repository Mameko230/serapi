// Settings view applies config to DOM toggles without writing config.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Boolean };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'settings-view.js'), 'utf8'), context);
const toggles = [];
function button(dataset, active) {
  const classes = new Set(active ? [] : []);
  return {
    dataset,
    classList: { toggle(name, value) { if (value) classes.add(name); else classes.delete(name); toggles.push([dataset, name, value]); } },
  };
}
const outer = [button({ outer: 'dark' }, false), button({ outer: 'light' }, false)];
const editor = [button({ editor: 'serif' }, false)];
const doc = {
  querySelector(sel) {
    if (sel === '#fontValue') return { textContent: '' };
    if (sel === '#quickTermMemory') return { textContent: '' };
    return null;
  },
  querySelectorAll(sel) {
    if (sel === '#outerTheme button') return outer;
    if (sel === '#editorTheme button') return editor;
    return [];
  },
};
let state = '';
const V = context.window.SerapiSettingsView.create({
  document: doc,
  uiConfig: { editor_font_size: 16, outer_theme: 'dark', editor_theme: 'serif', tag_palette: 'warm', text_tone: 'standard', ui_font_size: 'standard', tag_display: 'label', line_count_mode: 'all', editor_line_style: 'line', hit_order: 'tm', hit_insert_mode: 'caret' },
  currentProjectProfile: () => ({ settings: {} }),
  fillSettingsWordLimits() {},
  engineAutoCloseEnabled: () => false,
  tbDetailPrefs: {},
  readQuickTermMemory: () => null,
  getLastUpdateInfo: () => null,
  setUpdateState: (v) => { state = v; },
});
V.render();
assert.strictEqual(state, '尚未检查');
assert.ok(toggles.some(([d, c, v]) => d.outer === 'dark' && c === 'active' && v === true));
console.log('SETTINGS_VIEW_TEST: PASS');
