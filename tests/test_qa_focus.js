// QA focus keeps its state in the module and clears both highlight names.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const classes = new Set(['qa-focus-mode']);
const removed = [];
const document = {
  body: { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) } },
  querySelectorAll() { return []; },
  querySelector(sel) { return sel === '#statusNote' ? { textContent: '' } : null; },
};
const context = { window: {}, console, JSON, Array, String, Object, Number, document };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'qa-focus.js'), 'utf8'), context);
let focus = null;
const state = { current: 0, currentLine: -1 };
const V = context.window.SerapiQaFocus.create({
  document,
  $: () => ({ querySelector: () => null }),
  $$: () => [],
  state,
  getSegments: () => [{ no: 4, tgtLines: ['a'] }],
  selectQaIssues: () => [{ line: 2, rule: 'tags', match: 'a', side: 'target' }],
  getQuoteIssues: () => [],
  getFocus: () => focus,
  setFocus: (v) => { focus = v; },
});
V.clearHighlight();
assert.ok(!classes.has('qa-focus-mode'));
V.focus(0);
assert.deepStrictEqual({ ...focus }, { no: 4, index: 0, line: 2, match: 'a', side: 'target' });
assert.strictEqual(state.currentLine, 2);
V.apply();
V.clearHighlight();
console.log('QA_FOCUS_TEST: PASS');
