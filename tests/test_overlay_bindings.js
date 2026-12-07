// Overlay bindings: command/jump buttons dispatch the existing actions.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'overlay-bindings.js'), 'utf8'), context);

const calls = [];
function el(name) {
  const listeners = {};
  return { listeners, addEventListener(type, cb) { listeners[type] = cb; } };
}
const elements = { '#commandBtn': el('command'), '#jumpBtn': el('jump') };
const document = {
  querySelector: (sel) => elements[sel] || null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  activeElement: null,
};
const noop = () => {};
const api = context.window.SerapiOverlayBindings.create({
  document,
  concordanceState: { selected: 0, req: 0, timer: 0 },
  confirmDialog: { hasPending: () => false },
  openConcordance: () => calls.push('concordance'),
  openJumpDialog: () => calls.push('jump'),
  closeJumpDialog: noop,
  performJumpToSegment: noop,
  closeConcordance: noop,
  setConcordanceDirection: noop,
  runConcordance: noop,
  insertConcordance: noop,
  selectConcordance: noop,
  closeAssetsPanel: noop,
  openAssetCapture: noop,
  renderAssetsPanel: noop,
  exportAssets: noop,
  importAssetsFromFile: noop,
  closeTagRules: noop,
  saveTagRulesEditor: noop,
  resetTagRulesEditor: noop,
  closeTermEditor: noop,
  submitTermAdd: noop,
  addTagRuleFromBuilder: noop,
  deleteTagRule: noop,
  saveAssetCapture: noop,
  finishConfirm: noop,
  requestSwitchDocument: noop,
  closeSwitchDocDialog: noop,
  rememberSwitchDocChoice: noop,
  performSwitchDocument: noop,
  closeTaskPicker: noop,
  openNativeTaskList: noop,
});
api.init();
elements['#commandBtn'].listeners.click();
elements['#jumpBtn'].listeners.click();
assert.deepStrictEqual(calls, ['concordance', 'jump']);
console.log('OVERLAY_BINDINGS_TEST: PASS');
