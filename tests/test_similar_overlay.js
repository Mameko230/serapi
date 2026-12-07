// Similar overlay: toggle state, geometry restore and render hook.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math };
context.window = context;
context.window.innerWidth = 1200;
context.window.innerHeight = 800;
context.window.addEventListener = () => {};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'similar-overlay.js'), 'utf8'), context);

function classList() { return { values: new Set(), add(n) { this.values.add(n); }, remove(n) { this.values.delete(n); }, toggle(n, on) { if (on) this.values.add(n); else this.values.delete(n); }, contains(n) { return this.values.has(n); } }; }
const listeners = new Map();
const drawer = { hidden: true, style: {}, classList: classList(), getBoundingClientRect: () => ({ left: 100, top: 100, width: 408, height: 330 }), contains: () => false };
const button = { classList: classList(), setAttribute() {}, addEventListener: (name, cb) => listeners.set('#similarToggle:' + name, cb) };
const els = { '#similarToggle': button, '#similarOverlay': drawer };
const document = {
  activeElement: null,
  querySelector: (sel) => els[sel] || null,
  addEventListener: () => {},
};
const storage = { data: {}, getItem(k) { return this.data[k] || null; }, setItem(k, v) { this.data[k] = String(v); }, removeItem(k) { delete this.data[k]; } };
let renders = 0;
const api = context.window.SerapiSimilarOverlay.create({
  document,
  window: context.window,
  storage,
  renderSimilar: () => { renders += 1; },
});
api.init();
assert.strictEqual(button.classList.contains('active'), false);
listeners.get('#similarToggle:click')();
assert.strictEqual(drawer.hidden, false);
assert.strictEqual(renders, 1);
assert.ok(button.classList.contains('active'));
listeners.get('#similarToggle:click')();
assert.strictEqual(drawer.hidden, true);
console.log('SIMILAR_OVERLAY_TEST: PASS');
