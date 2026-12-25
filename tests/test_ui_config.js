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
const storedTone = new Map();
const splash = { dataset: { tone: 'light' } };
context.localStorage = {
  getItem: (key) => (storedTone.has(key) ? storedTone.get(key) : null),
  setItem: (key, value) => storedTone.set(key, String(value)),
};
const document = {
  body,
  documentElement: { style: { setProperty: (k, v) => rootStyle.set(k, v) } },
  querySelector: (sel) => (sel === '.editor' ? editor : sel === '#startupSplash' ? splash : null),
};
const initialConfig = { outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16, editor_line_style: 'zebra', tag_display: 'long', hit_order: 'tm', hit_insert_mode: 'caret', line_count_mode: 'all', text_tone: 'standard', ui_font_size: 'comfortable', show_context_card: true, show_dict_card: false };
let current = initialConfig;
// E343: app mutates the shared object in place; owner closures keep this ref.
const captured = initialConfig;
const appSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const setterMatch = /setUiConfigState: \(v\) => \{([^\n]+?)\},/.exec(appSource);
if (!setterMatch) throw new Error('app.js setUiConfigState setter not found');
const setterContext = { uiConfig: current };
vm.createContext(setterContext);
vm.runInContext('function setUiConfigState(v) {' + setterMatch[1] + '}', setterContext);
const setUiConfig = setterContext.setUiConfigState;
const api = context.window.SerapiUiConfig.create({
  document,
  getUiConfig: () => current,
  setUiConfig,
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
assert.strictEqual(captured.hit_insert_mode, 'caret');
assert.strictEqual(captured.outer_theme, 'graphite');
assert.strictEqual(current, captured, 'uiConfig identity stays stable for target-selection/tag-render/segment-list snapshots');
assert.strictEqual(storedTone.get('serapi:startup-tone'), 'dark', 'graphite persists the dark startup tone for first paint');
assert.strictEqual(splash.dataset.tone, 'dark', 'a still-mounted startup veil follows the applied theme');
api.apply({ outer_theme: 'mist' });
assert.strictEqual(storedTone.get('serapi:startup-tone'), 'light', 'mist (like paper) uses the paper veil');
assert.strictEqual(splash.dataset.tone, 'light');
console.log('UI_CONFIG_TEST: PASS');
