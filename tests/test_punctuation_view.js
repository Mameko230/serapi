// Punctuation view: stored preferences drive mode classes and controls.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, requestAnimationFrame: (cb) => { cb(); return 1; }, ResizeObserver: function () {}, NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 } };
context.window = context;
context.window.innerWidth = 1200;
context.window.innerHeight = 800;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'punctuation-view.js'), 'utf8'), context);

const classes = new Set();
const buttons = [
  { dataset: { punctMode: 'weak' }, classList: { values: new Set(), toggle(n, on) { if (on) this.values.add(n); else this.values.delete(n); } } },
  { dataset: { punctMode: 'strong' }, classList: { values: new Set(), toggle(n, on) { if (on) this.values.add(n); else this.values.delete(n); } } },
];
const showSpaces = { checked: false };
const punctTip = { checked: false };
const perfLite = { checked: false };
const document = {
  body: { classList: { add: (...n) => n.forEach((x) => classes.add(x)), remove: (...n) => n.forEach((x) => classes.delete(x)), toggle: (n, on) => { if (on) classes.add(n); else classes.delete(n); }, contains: (n) => classes.has(n) } },
  querySelector(sel) {
    if (sel === '#showSpacesToggle') return showSpaces;
    if (sel === '#punctTipToggle') return punctTip;
    if (sel === '#perfLiteToggle') return perfLite;
    return null;
  },
  querySelectorAll(sel) { return sel === '#punctMode button' ? buttons : []; },
  addEventListener() {},
};
const storage = {
  data: { 'serapi:punctMode': 'strong', 'serapi:showSpaces': '0', 'serapi:punctTip': '0' },
  getItem(k) { return this.data[k] === undefined ? null : this.data[k]; },
  setItem(k, v) { this.data[k] = String(v); },
};
const noop = () => {};
const api = context.window.SerapiPunctuationView.create({
  document, window: context.window, storage,
  getSegments: () => [], getState: () => ({ current: 0 }),
  isSpaceChar: () => false, punctKind: () => '', punctReplacement: () => '', punctName: () => '',
  quoteTextEvents: () => [], rangeOverlapsTerm: () => false,
  scheduleTermHighlights: noop, syncTargetEditorLayout: noop,
});
api.loadPrefs();
api.applyMode();
assert.ok(classes.has('punct-strong'));
assert.ok(!classes.has('punct-weak'));
assert.strictEqual(buttons[1].classList.values.has('active'), true);
assert.strictEqual(showSpaces.checked, false);
assert.strictEqual(punctTip.checked, false);
console.log('PUNCTUATION_VIEW_TEST: PASS');
