// Workspace splitter: clamped ratio and CSS variables.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, requestAnimationFrame: (cb) => { cb(); return 1; } };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'workspace-splitter.js'), 'utf8'), context);

const styleVars = new Map();
const body = { style: { setProperty: (k, v) => styleVars.set(k, v) }, getBoundingClientRect: () => ({ left: 0, right: 1000 }) };
const handleListeners = {};
const handle = { hidden: false, style: {}, dataset: {}, classList: { add() {}, remove() {}, contains: () => false }, addEventListener(name, fn) { handleListeners[name] = fn; }, setPointerCapture() {} };
const source = { getBoundingClientRect: () => ({ right: 400 }) };
const first = { querySelector: (sel) => (sel === '.source-text' ? source : null) };
const pane = { querySelector: (sel) => (sel === '.code-row' ? first : null) };
const document = {
  querySelector(sel) {
    if (sel === '.editor-body') return body;
    if (sel === '#colResizer') return handle;
    if (sel === '#codePane') return pane;
    return null;
  },
};
const windowListeners = {};
context.window.addEventListener = (name, fn) => { windowListeners[name] = fn; };
context.window.removeEventListener = (name) => { delete windowListeners[name]; };
let resizeObserver = null;
const FakeResizeObserver = class { constructor(cb) { this.cb = cb; resizeObserver = this; } observe(el) { this.el = el; } disconnect() {} };
context.window.ResizeObserver = FakeResizeObserver;
context.ResizeObserver = FakeResizeObserver;
const syncCalls = [];
const api = context.window.SerapiWorkspaceSplitter.create({
  document, window: context.window, storage: { getItem: () => null, setItem() {} },
  syncTargetEditorLayout: () => syncCalls.push('layout'), syncTargetEditorGeometry: () => syncCalls.push('geometry'), schedulePunctuationView: () => syncCalls.push('punct'),
});
api.apply(80);
assert.strictEqual(styleVars.get('--src-fr'), '65fr');
assert.strictEqual(styleVars.get('--tgt-fr'), '35fr');
api.update();
assert.strictEqual(handle.hidden, false);
assert.ok(handle.style.left);
api.init();
assert.ok(resizeObserver, 'splitter observes layout changes');
assert.strictEqual(resizeObserver.el, body);
handleListeners.pointerdown({ pointerId: 1 });
windowListeners.pointermove({ clientX: 600 });
windowListeners.pointerup();
assert.ok(syncCalls.includes('layout'), 'pointerup re-measures the target overlay');
assert.ok(syncCalls.includes('geometry'), 'handle update re-measures target geometry');
assert.ok(styleVars.get('--src-fr'), 'split persisted through CSS variable');
console.log('WORKSPACE_SPLITTER_TEST: PASS');
