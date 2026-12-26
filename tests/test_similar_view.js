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
// Visual layout contract (GUARD_STANDARD §4.1.6): only stable structural
// tokens stay here. The exact drawer width (~600px), two-line clamp and gutter
// size are visual checks in SMOKE E256/E257; the diff markup and hidden-drawer
// behavior above are the behavior guard.
const css = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'styles.css'), 'utf8');
function cssBlock(selector) {
  const match = new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}').exec(css);
  assert.ok(match, 'missing similar-view CSS block: ' + selector);
  return match[1];
}
assert.ok(/width:\s*min\(/.test(cssBlock('.similar-drawer')),
  'similar drawer defaults wider with a narrow-screen min() fallback');
assert.ok(/-webkit-line-clamp:/.test(cssBlock('.similar-preview')),
  'candidate previews clamp to a fixed line count');
const detailTracks = /grid-template-columns:\s*([^;]+);/.exec(cssBlock('.similar-line'));
assert.ok(detailTracks && /^\S+\s+minmax\(0,\s*1fr\)$/.test(detailTracks[1].trim()),
  'similar detail stacks one content column (plus gutter) instead of a separate target column');

// A closed drawer still updates the compact count/tooltip from the available
// corpus, but keeps the drawer DOM and detail state untouched.
{
  const listEl = { innerHTML: 'untouched-list' };
  const detailEl = { innerHTML: 'untouched-detail', hidden: true };
  const countEl = { textContent: '7' };
  const scopeEl = { textContent: 'old-scope' };
  let candidateBuilds = 0;
  let candidateCache = null;
  let corpusReads = 0;
  let candidatesSet = 0;
  let detailOpens = 0;
  let selectedSet = 0;
  const seen = new Map();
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
    getSegments: () => [{ no: 1, src: 'synthetic current' }],
    getCurrent: () => ({ no: 1, src: 'synthetic current' }),
    getSeen: () => seen, getFullCorpus: () => { corpusReads += 1; return []; },
    getCandidates: () => [], setCandidates() { candidatesSet += 1; },
    getSelected: () => 0, setSelected() { selectedSet += 1; },
    getDetailOpen: () => false, setDetailOpen() { detailOpens += 1; },
  });
  context.window.SerapiPatterns.buildCandidates = (segments, currentNo, options) => {
    candidateBuilds += 1;
    candidateCache = options && options.cache;
    return [{ id: 'synthetic-one' }, { id: 'synthetic-two' }];
  };
  hiddenView.render();
  assert.strictEqual(seen.size, 1, 'hidden refreshes remember loaded rows for the next count');
  assert.strictEqual(corpusReads, 1, 'a hidden drawer reads the available corpus to count matches');
  assert.strictEqual(candidateBuilds, 1, 'a hidden drawer computes candidates for the compact badge');
  assert.strictEqual(candidatesSet, 1, 'hidden count uses the same candidate state as the open drawer');
  assert.strictEqual(selectedSet, 1, 'candidate selection stays in range without opening details');
  assert.strictEqual(detailOpens, 0, 'a hidden drawer does not mutate detail-open state');
  assert.strictEqual(listEl.innerHTML, 'untouched-list');
  assert.strictEqual(detailEl.innerHTML, 'untouched-detail');
  assert.strictEqual(countEl.textContent, '2', 'the compact count updates without a click');
  assert.strictEqual(scopeEl.textContent, '已看 1 段');
  assert.ok(candidateCache && typeof candidateCache === 'object',
    'closed drawer passes a reusable pattern cache to the pure builder');
  const firstCache = candidateCache;
  hiddenView.render();
  assert.strictEqual(candidateCache, firstCache,
    'the same pattern cache is reused across closed-drawer selection refreshes');
}
console.log('SIMILAR_VIEW_TEST: PASS');
