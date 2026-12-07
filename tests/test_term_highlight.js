// Term highlight terms are pure; overlap uses injected Range constants.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Number, Map, Set };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'term-highlight.js'), 'utf8'), context);
class FakeRange {
  constructor(log) { this.log = log; }
  compareBoundaryPoints() { return this.log; }
}
FakeRange.START_TO_END = 1;
FakeRange.END_TO_START = 2;
const V = context.window.SerapiTermHighlight.create({
  document: { querySelectorAll() { return []; }, createTreeWalker() { return { nextNode() { return false; } }; } },
  selectHits: () => [
    { type: 'TB', src: 'alpha', tgt: 'beta' },
    { type: 'TB', src: 'alpha', tgt: 'alphabet' },
    { type: 'TM', src: 'ignored', tgt: 'ignored' },
  ],
  scheduleHighlightView() {},
  Range: FakeRange,
  Highlight: function Highlight() {},
});
assert.deepStrictEqual(JSON.parse(JSON.stringify(V.termsForSide('src'))), ['alpha']);
assert.deepStrictEqual(JSON.parse(JSON.stringify(V.termsForSide('tgt'))), ['alphabet', 'beta']);
assert.ok(V.terms().includes('alpha'));
V.apply({ force: true });
console.log('TERM_HIGHLIGHT_TEST: PASS');
