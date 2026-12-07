// Settings shell: section persistence and open wiring.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Promise };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'settings-actions.js'), 'utf8'), context);

const storage = { data: {}, getItem(k) { return this.data[k] === undefined ? null : this.data[k]; }, setItem(k, v) { this.data[k] = String(v); } };
const overlay = { hidden: true };
const panels = ['appearance', 'editor', 'memory', 'quality', 'background', 'about'].map((name) => ({ dataset: { settingsPanel: name }, hidden: true }));
const nav = panels.map((panel) => ({ dataset: { settingsSection: panel.dataset.settingsPanel }, classList: { set: new Set(), toggle(name, on) { if (on) this.set.add(name); else this.set.delete(name); } } }));
const calls = [];
const document = {
  querySelector(sel) {
    if (sel === '#settings') return overlay;
    const panel = /data-settings-panel="([^"]+)"/.exec(sel);
    if (panel) return panels.find((p) => p.dataset.settingsPanel === panel[1]) || null;
    if (sel === '#settingsNav [data-settings-section]') return nav;
    return null;
  },
  querySelectorAll(sel) {
    if (sel === '[data-settings-panel]') return panels;
    if (sel === '#settingsNav [data-settings-section]') return nav;
    return [];
  },
  getElementById: () => null,
  body: { classList: { toggle() {} }, dataset: {} },
};
const noop = () => {};
const api = context.window.SerapiSettingsActions.create({
  document, window: context.window, storage,
  initUpdateProgress: noop, initFontSettings: noop, initTour: noop,
  applyInfoCollapsed: noop, infoSectionCollapsed: () => false, toggleInfoSection: noop,
  rememberQuickTerm: noop, bindSettingsWordLimits: noop, bindLimitPopover: noop,
  initPunctuationUI: noop, saveUiConfig: noop, getUiConfig: () => ({ editor_font_size: 16 }),
  engineAutoCloseEnabled: () => true, applyEngineAutoClose: noop,
  getTbDetailPrefs: () => ({}), setTbDetailPrefs: noop, renderHitDetail: noop,
  openQaSettings: () => calls.push('qa'), closeQaSettings: noop, toast: noop,
  clearQuickTermMemory: noop, runUpdateCheck: noop, applyWindowBackground: noop,
  readWindowBackgroundConfigFromControls: () => ({}), applyWindowBackgroundConfig: noop,
  restoreWindowBackground: noop, skipCurrentUpdate: noop,
  renderSettingsState: () => calls.push('render'), initQaSettings: () => calls.push('qaInit'),
});
api.showSection('quality');
assert.strictEqual(panels.find((p) => p.dataset.settingsPanel === 'quality').hidden, false);
assert.strictEqual(storage.getItem('serapi:lastSettingsSection'), 'quality');
api.open('settingFontSize');
assert.strictEqual(overlay.hidden, false);
assert.deepStrictEqual(calls, ['render', 'qaInit']);
assert.strictEqual(panels.find((p) => p.dataset.settingsPanel === 'editor').hidden, false);
api.showSection('background');
api.open();
assert.strictEqual(panels.find((p) => p.dataset.settingsPanel === 'background').hidden, false,
  'reopening settings restores the last visited section');
assert.strictEqual(storage.getItem('serapi:lastSettingsSection'), 'background');
console.log('SETTINGS_ACTIONS_TEST: PASS');
