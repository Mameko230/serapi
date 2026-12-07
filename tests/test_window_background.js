// Window background: config CSS tokens, persistence and read-from-controls.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Blob, URL, atob, Uint8Array };
context.window = context;
context.window.Image = function Image() {};
context.window.Blob = Blob;
context.window.URL = URL;
context.window.atob = atob;
context.window.Uint8Array = Uint8Array;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'window-background.js'), 'utf8'), context);

const styles = new Map();
const classes = new Set();
const controlled = new Map();
const document = {
  documentElement: { style: { setProperty: (k, v) => styles.set(k, v) } },
  body: { classList: { toggle: (name, on) => { if (on) classes.add(name); else classes.delete(name); } }, dataset: {} },
  querySelector: (sel) => controlled.get(sel) || null,
  createElement: () => ({ getContext: () => null }),
};
const storage = { data: {}, getItem(k) { return this.data[k] || null; }, setItem(k, v) { this.data[k] = String(v); }, removeItem(k) { delete this.data[k]; } };
const api = context.window.SerapiWindowBackground.create({ document, window: context.window, storage });
api.applyConfig({ intensity: 50, blur: 8, dim: 20, panelOpacity: 70, editorOpacity: 90, fit: 'contain', edgeOnly: true }, true);
assert.strictEqual(styles.get('--window-bg-opacity'), '0.5');
assert.strictEqual(styles.get('--window-bg-blur'), '8px');
assert.ok(classes.has('bg-edge-only'));
assert.ok(JSON.parse(storage.getItem('serapi:windowBackgroundConfig')).edgeOnly);
for (const [sel, value] of [['#bgIntensity', '50'], ['#bgBlur', '8'], ['#bgDim', '20'], ['#bgPanelOpacity', '70'], ['#bgEditorOpacity', '90']]) controlled.set(sel, { value, checked: false });
controlled.set('#bgFit', { value: 'contain' });
controlled.set('#bgEdgeOnly', { checked: true });
const read = api.readConfigFromControls();
assert.strictEqual(read.intensity, 50);
assert.strictEqual(read.fit, 'contain');
api.apply('', false);
assert.ok(!classes.has('has-window-bg'));
api.restore();
console.log('WINDOW_BACKGROUND_TEST: PASS');
