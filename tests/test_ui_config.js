// UI config: theme/palette/font tokens update body classes and editor tokens.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'ui-config.js'), 'utf8'), context);

const classes = new Set();
const body = { classList: { remove: (...n) => n.forEach((x) => classes.delete(x)), add: (n) => classes.add(n), toggle: (n, on) => { if (on) classes.add(n); else classes.delete(n); } } };
const editor = { classList: { remove() {}, add(n) { classes.add(n); } } };
const rootStyle = new Map();
const document = {
  body,
  documentElement: { style: { setProperty: (k, v) => rootStyle.set(k, v) } },
  querySelector: (sel) => (sel === '.editor' ? editor : null),
};
let current = { outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16, editor_line_style: 'zebra', tag_display: 'long', hit_order: 'tm', hit_insert_mode: 'caret', line_count_mode: 'all', text_tone: 'standard', ui_font_size: 'comfortable', show_context_card: true, show_dict_card: false };
const api = context.window.SerapiUiConfig.create({
  document,
  getUiConfig: () => current,
  setUiConfig: (value) => { current = value; },
  renderSettingsState: () => {}, applyWorkspaceCardVisibility: () => {},
  renderSegmentList: () => {}, renderEditor: () => {},
  getSegments: () => [], getState: () => ({ current: 0 }),
  getRowEstimate: () => 74, setRowEstimate: () => {}, clearRowHeights: () => {},
});
api.apply({ outer_theme: 'graphite', editor_theme: 'follow', tag_palette: 'jade', editor_font_size: 18, text_tone: 'strong' });
assert.strictEqual(current.outer_theme, 'graphite');
assert.strictEqual(current.tag_palette, 'jade');
assert.ok(classes.has('theme-graphite'));
assert.ok(classes.has('tag-palette-jade'));
assert.ok(classes.has('text-tone-strong'));
assert.strictEqual(rootStyle.get('--editor-fs'), '18px');
assert.strictEqual(rootStyle.get('--detail-content-size'), '16px');
console.log('UI_CONFIG_TEST: PASS');
