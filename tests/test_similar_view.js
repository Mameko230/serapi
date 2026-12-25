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
    SerapiPatterns: { buildCandidates() { throw new Error('hidden drawer must not build candidates'); } },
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
const css = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'styles.css'), 'utf8');
assert.ok(css.includes('width: min(600px'), 'similar drawer defaults wider');
assert.ok(css.includes('-webkit-line-clamp: 2'), 'candidate previews wrap to two lines');
assert.ok(css.includes('grid-template-columns: 24px minmax(0, 1fr)'), 'similar detail stacks source/target instead of a 26px target column');

// A closed drawer must return before reading the corpus or building pattern
// candidates (render is scheduled after jumps/refreshes even when hidden).
{
  const listEl = { innerHTML: 'untouched-list' };
  const detailEl = { innerHTML: 'untouched-detail', hidden: true };
  const countEl = { textContent: '7' };
  const scopeEl = { textContent: 'old-scope' };
  let candidateBuilds = 0;
  let corpusReads = 0;
  let candidatesSet = 0;
  let detailOpens = 0;
  const hiddenView = context.window.SerapiSimilarView.create({
    document: {
      querySelector(sel) {
        if (sel === '#similarList') return listEl;
        if (sel === '#similarDetail') return detailEl;
        if (sel === '#similarOverlay') return { hidden: true };
        if (sel === '#similarCount') return countEl;
        if (sel === '#similarScope') return scopeEl;
        return null;
      },
    },
    esc: (v) => String(v),
    runsFor: () => [[]],
    getSegments: () => [{ no: 1 }],
    getCurrent: () => ({ no: 1, src: 'synthetic current' }),
    getSeen: () => new Map(), getFullCorpus: () => { corpusReads += 1; return []; },
    getCandidates: () => [], setCandidates() { candidatesSet += 1; },
    getSelected: () => 0, setSelected() {},
    getDetailOpen: () => false, setDetailOpen() { detailOpens += 1; },
  });
  context.window.SerapiPatterns.buildCandidates = () => { candidateBuilds += 1; return []; };
  hiddenView.render();
  assert.strictEqual(corpusReads, 0, 'a hidden drawer returns before reading the corpus');
  assert.strictEqual(candidateBuilds, 0, 'a hidden drawer does not build similar-pattern candidates');
  assert.strictEqual(candidatesSet, 0, 'a hidden drawer does not replace candidate state');
  assert.strictEqual(detailOpens, 0, 'a hidden drawer does not mutate detail-open state');
  assert.strictEqual(listEl.innerHTML, 'untouched-list');
  assert.strictEqual(detailEl.innerHTML, 'untouched-detail');
  assert.strictEqual(countEl.textContent, '7');
  assert.strictEqual(scopeEl.textContent, 'old-scope');
}
console.log('SIMILAR_VIEW_TEST: PASS');
