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

// Background images are persisted as their raw data URL but rendered through a
// short blob URL: large data URLs can be silently dropped from a CSS custom
// property (the host keeps the raw data URL for restore).
const createdBlobs = [];
class RecordingBlob {
  constructor(parts, options) {
    this.parts = parts;
    this.type = options && options.type;
    this.size = (parts && parts[0] && parts[0].length) || 0;
    createdBlobs.push(this);
  }
}
const objectUrls = [];
const revokedUrls = [];
context.window.Blob = RecordingBlob;
context.window.URL = {
  createObjectURL(blob) {
    const url = `blob:synthetic/${objectUrls.length + 1}`;
    objectUrls.push({ url, blob });
    return url;
  },
  revokeObjectURL(url) { revokedUrls.push(url); },
};
context.window.atob = atob;
context.window.Uint8Array = Uint8Array;
const pngDataUrl = 'data:image/png;base64,' + Buffer.from([1, 2, 3]).toString('base64');
api.apply(pngDataUrl, true);
assert.strictEqual(objectUrls.length, 1, 'a data URL background is converted to a Blob URL for CSS');
assert.strictEqual(createdBlobs[0].type, 'image/png', 'the Blob keeps the data URL media type');
assert.strictEqual(styles.get('--window-bg-image'), `url("${objectUrls[0].url}")`,
  '--window-bg-image renders through the blob URL');
assert.ok(!String(styles.get('--window-bg-image')).includes('base64'),
  'the raw data URL is not placed directly in the CSS custom property');
assert.ok(classes.has('has-window-bg'), 'applying a background data URL marks the page as having one');
assert.strictEqual(storage.getItem('serapi:windowBackground'), pngDataUrl,
  'the raw data URL is still persisted so restore/host keep the real image');

const jpegDataUrl = 'data:image/jpeg;base64,' + Buffer.from([9, 8]).toString('base64');
api.apply(jpegDataUrl, false);
assert.strictEqual(objectUrls.length, 2, 'replacing the background creates a new blob URL');
assert.ok(revokedUrls.includes(objectUrls[0].url),
  'the previous blob URL is revoked when the background is replaced');
assert.strictEqual(styles.get('--window-bg-image'), `url("${objectUrls[1].url}")`,
  'the CSS variable follows the new blob URL');
assert.strictEqual(createdBlobs[1].type, 'image/jpeg');

api.apply('', false);
assert.strictEqual(styles.get('--window-bg-image'), 'none');
assert.ok(!classes.has('has-window-bg'));

// A non-data value still falls back to a direct CSS URL instead of throwing.
api.apply('synthetic://legacy-background', false);
assert.strictEqual(styles.get('--window-bg-image'), 'url("synthetic://legacy-background")');
api.apply('', false);
console.log('WINDOW_BACKGROUND_TEST: PASS');
