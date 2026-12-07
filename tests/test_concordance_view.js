// Concordance view: direction, open/close and safe highlight markup.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Promise };
context.window = context;
context.window.getSelection = () => null;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'concordance-view.js'), 'utf8'), context);

const overlay = { hidden: true };
const query = { value: '', focus() {}, select() {} };
const buttons = [
  { dataset: { direction: 'source' }, classList: { values: new Set(), toggle(n, on) { if (on) this.values.add(n); else this.values.delete(n); } } },
  { dataset: { direction: 'target' }, classList: { values: new Set(), toggle(n, on) { if (on) this.values.add(n); else this.values.delete(n); } } },
];
const document = {
  querySelector(sel) {
    if (sel === '#concordanceOverlay') return overlay;
    if (sel === '#concordanceQuery') return query;
    return null;
  },
  querySelectorAll(sel) { return sel === '#concordanceDirection button' ? buttons : []; },
};
const api = context.window.SerapiConcordanceView.create({
  document, window: context.window,
  state: { req: 0, items: [], selected: 0, text: '', query: '', direction: 'source', timer: null },
  esc: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'),
  toast: () => {}, currentLookupWord: () => '',
  f3PairInfo: () => new Map(), renderTagPill: () => '', tagRuleFor: () => null,
  selectedTokensFromRoot: () => [], getSegments: () => [], getState: () => ({ current: 0 }),
  mapFragmentTokensToSource: () => ({ tokens: [] }), wholeInsertMode: () => 'caret',
  insertWholeTokensAtTarget: () => true, insertTokenFragmentAtTarget: () => true,
  insertWholeTextAtTarget: () => true, insertTextAtTarget: () => true,
});
api.setDirection('target');
assert.strictEqual(buttons[1].classList.values.has('active'), true);
api.open();
assert.strictEqual(overlay.hidden, false);
assert.strictEqual(query.value, '');
api.close();
assert.strictEqual(overlay.hidden, true);
const html = api.highlightHtml('abcABC', 'a');
assert.ok(html.includes('<mark class="ci-hit">a</mark>'));
assert.ok(api.highlightHtml('<x>', '') === '&lt;x>');
console.log('CONCORDANCE_VIEW_TEST: PASS');
