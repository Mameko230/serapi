// Similar diff markup is pure; selection state stays in the caller.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = {
  window: {
    SerapiSimilar: {
      diffOps: () => [
        { t: 'equal', v: 'Hello ' },
        { t: 'remove', v: '<旧>' },
        { t: 'add', v: 'new' },
      ],
    },
  },
  console, JSON, Array, String, Object, Number,
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'similar-view.js'), 'utf8'), context);
const V = context.window.SerapiSimilarView.create({
  document: { querySelector() { return null; } },
  esc: (v) => String(v).replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  runsFor: () => [[]],
  getSegments: () => [], getCurrent: () => null, getSeen: () => new Map(),
  getFullCorpus: () => [], getCandidates: () => [], setCandidates() {},
  getSelected: () => 0, setSelected() {}, getDetailOpen: () => false, setDetailOpen() {},
});
const html = V.diffHtml('Hello old', 'Hello new');
assert.ok(html.includes('similar-diff-remove'));
assert.ok(html.includes('similar-diff-add'));
assert.ok(html.includes('&lt;旧&gt;'));
console.log('SIMILAR_VIEW_TEST: PASS');
