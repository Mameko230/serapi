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
assert.strictEqual(JSON.parse(storage.getItem('serapi:windowBackgroundConfig')).clearMode, false,
  'the persisted default config keeps soft glass (clear mode off)');
for (const [sel, value] of [['#bgIntensity', '50'], ['#bgBlur', '8'], ['#bgDim', '20'], ['#bgPanelOpacity', '70'], ['#bgEditorOpacity', '90']]) controlled.set(sel, { value, checked: false });
controlled.set('#bgFit', { value: 'contain' });
controlled.set('#bgEdgeOnly', { checked: true });
controlled.set('#bgClearMode', { checked: true });
const read = api.readConfigFromControls();
assert.strictEqual(read.intensity, 50);
assert.strictEqual(read.fit, 'contain');
assert.strictEqual(read.clearMode, true, 'the clear mode checkbox is read into the config');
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

// --- Glass readability: luma sampling, adaptive scrim and low-alpha policy --
const lumaImages = [];
context.window.Image = function RecordingImage() {
  this.src = '';
  this.onload = null;
  this.onerror = null;
  lumaImages.push(this);
};
let lumaPixels = [];
let noCanvasContext = false;
document.createElement = () => ({
  width: 0,
  height: 0,
  getContext() {
    if (noCanvasContext) return null;
    return {
      drawImage() {},
      getImageData() { return { data: lumaPixels }; },
    };
  },
});
function pixelsOf(rgb, alpha) {
  const a = alpha === undefined ? 255 : alpha;
  const data = [];
  for (let i = 0; i < 64 * 64; i += 1) data.push(rgb[0], rgb[1], rgb[2], a);
  return data;
}
function mixedPixels() {
  // 30% near-black + 70% white: the mean is bright but the p10 is dark, so a
  // mean-only heuristic would wrongly call this a light background.
  const data = [];
  for (let i = 0; i < 64 * 64; i += 1) {
    if (i % 10 < 3) data.push(10, 10, 10, 255);
    else data.push(255, 255, 255, 255);
  }
  return data;
}
const lastImage = () => lumaImages[lumaImages.length - 1];
const loadPixels = (pixels) => {
  lumaPixels = pixels;
  lastImage().onload();
};
const styleNumber = (name) => Number(styles.get(name));
const bodyDataset = document.body.dataset;
const lowAlphaClass = () => classes.has('glass-low-alpha');

// Light background + mid opacity: the base scrim state and its valid range.
api.apply('', false);
api.applyConfig({ panelOpacity: 60, editorOpacity: 60 }, false);
assert.strictEqual(bodyDataset.bgLuma, 'light', 'no background image samples as the light tone');
const lightPanelTop = styleNumber('--glass-scrim-top');
const lightPanelBottom = styleNumber('--glass-scrim-bottom');
const lightEditorTop = styleNumber('--editor-scrim-top');
const lightEditorBottom = styleNumber('--editor-scrim-bottom');
for (const [label, value, min, max] of [
  ['panel top', lightPanelTop, 0.30, 0.72],
  ['panel bottom', lightPanelBottom, 0.22, 0.62],
  ['editor top', lightEditorTop, 0.30, 0.72],
  ['editor bottom', lightEditorBottom, 0.22, 0.62],
]) {
  assert.ok(Number.isFinite(value) && value >= min && value <= max,
    label + ' scrim stays within its readable range (' + min + '..' + max + '): ' + value);
}
assert.ok(lightPanelBottom < lightPanelTop, 'the panel scrim feathers lighter toward the bottom');
assert.ok(lightEditorBottom < lightEditorTop, 'the editor scrim feathers lighter toward the bottom');
assert.notStrictEqual(lightEditorTop, lightPanelTop, 'the editor gets its own scrim offset');

// Dark image: the tone and scrim must darken (higher overlay alpha) so text stays readable.
api.apply(pngDataUrl, false);
loadPixels(pixelsOf([10, 10, 10]));
assert.strictEqual(bodyDataset.bgLuma, 'dark', 'a dark image samples as the dark tone');
const darkPanelTop = styleNumber('--glass-scrim-top');
const darkEditorTop = styleNumber('--editor-scrim-top');
assert.ok(darkPanelTop > lightPanelTop, 'a dark background raises the panel scrim alpha');
assert.ok(darkEditorTop > lightEditorTop, 'a dark background raises the editor scrim alpha');
assert.ok(darkPanelTop <= 0.72 && darkPanelTop >= 0.30, 'dark panel scrim stays clamped');

// Uniform bright image: mean and p10 are both high -> light tone and scrim.
api.apply(pngDataUrl, false);
loadPixels(pixelsOf([245, 245, 245]));
assert.strictEqual(bodyDataset.bgLuma, 'light', 'a uniformly bright image samples as the light tone');
assert.strictEqual(styleNumber('--glass-scrim-top'), lightPanelTop,
  'the same tone + opacity reproduces the same panel scrim');

// Bright mean but dark decile: must be mixed, not light (percentile, not mean-only).
api.apply(pngDataUrl, false);
loadPixels(mixedPixels());
assert.strictEqual(bodyDataset.bgLuma, 'mixed',
  'a bright mean with a dark p10 is a mixed background, not light');
const mixedPanelTop = styleNumber('--glass-scrim-top');
assert.ok(mixedPanelTop > lightPanelTop && mixedPanelTop < darkPanelTop,
  'the mixed-tone scrim sits between the light and dark scrims');

// Fully transparent pixels are ignored; with no visible pixels the tone is light.
api.apply(pngDataUrl, false);
loadPixels(pixelsOf([255, 255, 255], 0));
assert.strictEqual(bodyDataset.bgLuma, 'light', 'transparent pixels are ignored and fall back to light');

// Stale sample: a slow earlier image must not overwrite the current background.
const imageA = (() => { api.apply(pngDataUrl, false); return lastImage(); })();
api.apply(pngDataUrl, false);
const imageB = lastImage();
lumaPixels = pixelsOf([10, 10, 10]);
imageA.onload();
assert.strictEqual(bodyDataset.bgLuma, 'light', 'a superseded luma sample is ignored');
lumaPixels = pixelsOf([10, 10, 10]);
imageB.onload();
assert.strictEqual(bodyDataset.bgLuma, 'dark', 'the latest image sample still applies');

// No 2D context -> mixed fallback, not a crash or stale light claim.
noCanvasContext = true;
api.apply(pngDataUrl, false);
loadPixels(pixelsOf([10, 10, 10]));
assert.strictEqual(bodyDataset.bgLuma, 'mixed', 'a missing canvas context falls back to the mixed tone');
noCanvasContext = false;

// Image load failure -> mixed fallback.
api.apply(pngDataUrl, false);
loadPixels(pixelsOf([10, 10, 10]));
assert.strictEqual(bodyDataset.bgLuma, 'dark');
api.apply(pngDataUrl, false);
lastImage().onerror();
assert.strictEqual(bodyDataset.bgLuma, 'mixed', 'an image load error falls back to the mixed tone');

// Low-alpha policy: persistent glass surfaces drop live backdrop filters when
// either the panel OR editor opacity is at/below 25% (exactly 25 included).
api.applyConfig({ panelOpacity: 25, editorOpacity: 80 }, false);
assert.strictEqual(lowAlphaClass(), true, 'panel opacity 25% enters the low-alpha glass policy');
api.applyConfig({ panelOpacity: 26, editorOpacity: 80 }, false);
assert.strictEqual(lowAlphaClass(), false, 'panel opacity 26% keeps full glass effects');
api.applyConfig({ panelOpacity: 80, editorOpacity: 25 }, false);
assert.strictEqual(lowAlphaClass(), true, 'editor opacity 25% enters the low-alpha glass policy');
api.applyConfig({ panelOpacity: 80, editorOpacity: 26 }, false);
assert.strictEqual(lowAlphaClass(), false, '26%/26% keeps full glass effects');

// Low opacity boosts the scrim (more overlay) compared with high opacity on the same tone.
api.apply('', false); // reset to the light tone
api.applyConfig({ panelOpacity: 20, editorOpacity: 80 }, false);
const lowOpacityTop = styleNumber('--glass-scrim-top');
api.applyConfig({ panelOpacity: 80, editorOpacity: 80 }, false);
const highOpacityTop = styleNumber('--glass-scrim-top');
assert.ok(lowOpacityTop > highOpacityTop,
  'a more translucent panel gets a stronger reading scrim: ' + lowOpacityTop + ' vs ' + highOpacityTop);

// Opacity/intensity/blur/dim are clamped; 0% opacity must be reachable.
api.applyConfig({ intensity: 250, blur: 99, dim: 99, panelOpacity: -10, editorOpacity: 130, fit: 'weird' }, false);
assert.strictEqual(styles.get('--window-bg-opacity'), '1', 'intensity clamps to the 100% maximum');
assert.strictEqual(styles.get('--window-bg-blur'), '40px', 'blur clamps to the 40px maximum');
assert.strictEqual(styles.get('--window-bg-dim'), '0.6', 'dim clamps to the 60% maximum');
assert.strictEqual(styles.get('--panel-alpha'), '0', 'panel opacity can reach 0%');
assert.strictEqual(styles.get('--editor-alpha'), '1', 'editor opacity clamps to 100%');
assert.strictEqual(styles.get('--window-bg-size'), 'cover', 'unknown fit values fall back to cover');
assert.strictEqual(lowAlphaClass(), true, 'the clamped 0% panel opacity also enters the low-alpha policy');

// E395: clear wallpaper mode. It keeps the user-facing opacity values (text
// contrast) but damps the reading scrim and marks the page so the backdrop
// drops its blur-driven upscale and saturation loss in CSS.
api.apply(pngDataUrl, false);
loadPixels(pixelsOf([240, 240, 240]));
const clearBase = { intensity: 72, blur: 0, dim: 6, panelOpacity: 70, editorOpacity: 90 };
api.applyConfig(clearBase, false);
assert.strictEqual(classes.has('bg-clear'), false, 'soft glass does not mark the page as clear mode');
const softPanelScrim = styleNumber('--glass-scrim-top');
const softEditorScrim = styleNumber('--editor-scrim-top');
assert.ok(softPanelScrim > 0 && softEditorScrim > 0, 'soft glass has a reading scrim');
api.applyConfig(Object.assign({}, clearBase, { clearMode: true }), true);
assert.ok(classes.has('bg-clear'), 'clear mode marks the page while a background image is present');
assert.strictEqual(controlled.get('#bgClearMode').checked, true,
  'the clear mode control reflects the active config');
const clearPanelScrim = styleNumber('--glass-scrim-top');
const clearEditorScrim = styleNumber('--editor-scrim-top');
assert.ok(clearPanelScrim > 0 && clearPanelScrim < softPanelScrim,
  'clear mode keeps a non-zero panel reading scrim but lowers it');
assert.ok(clearEditorScrim > 0 && clearEditorScrim < softEditorScrim,
  'clear mode keeps a non-zero editor reading scrim but lowers it');
assert.strictEqual(styles.get('--panel-alpha'), '0.7',
  'clear mode still applies the panel opacity token for text contrast');
assert.strictEqual(styles.get('--editor-alpha'), '0.9',
  'clear mode still applies the editor opacity token for text contrast');
assert.strictEqual(JSON.parse(storage.getItem('serapi:windowBackgroundConfig')).clearMode, true,
  'clear mode is persisted with the background config');
api.apply('', false);
assert.strictEqual(classes.has('bg-clear'), false,
  'removing the image leaves no clear-mode class on the page');
api.applyConfig(Object.assign({}, clearBase, { clearMode: false }), false);
assert.strictEqual(styleNumber('--glass-scrim-top'), softPanelScrim,
  'turning clear mode off restores the normal panel reading scrim');

// Stable visual-token/wiring contract for the clear mode CSS and controls.
const css = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'styles.css'), 'utf8');
assert.ok(/filter:\s*blur\(var\(--window-bg-blur,\s*12px\)\)\s*saturate\(var\(--window-bg-saturate/.test(css),
  'the backdrop blur and saturation are driven by separate CSS tokens');
assert.ok(/body\.bg-clear\s*\{[^}]*--window-bg-saturate:\s*1/.test(css),
  'clear mode renders the wallpaper at full saturation');
assert.ok(/body\.bg-clear\s+\.workspace-backdrop\s*\{[^}]*transform:\s*none/.test(css),
  'clear mode removes the backdrop upscale so the original pixels stay crisp');
const html = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'index.html'), 'utf8');
for (const id of ['bgPresetClear', 'bgPresetSoft', 'bgClearMode']) {
  assert.ok(html.includes(`id="${id}"`), 'background clarity control exists: ' + id);
}
console.log('WINDOW_BACKGROUND_TEST: PASS');
