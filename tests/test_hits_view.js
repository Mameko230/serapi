// Hits view row markup is pure enough to test without a browser DOM.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Math };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-view.js'), 'utf8'), context);
const H = context.window.SerapiHitsView.create({
  document: { createElement() { return { innerHTML: '' }; } },
  $() { return null; },
  state: { selectedHit: 0 },
  selectHits() { return []; },
  visibleHits() { return []; },
  visibleHitRows() { return []; },
  hitsRenderSignature() { return ''; },
  hitTagStats: () => ({ tags: 1, newlines: 0 }),
  hitDomKey: () => 'key-1',
  termBaseDisplayName: () => 'TB',
  tmHitSameDocument: () => true,
  esc: (v) => String(v),
  selectHit() {}, insertHit() {}, jumpToTmHit() {},
  renderHitDetail() {}, bindHitsEmptyActions() {},
  scheduleTermHighlights() {}, requestTermBaseNames() {},
  isLoading: () => false, getError: () => '',
});
const html = H.rowHtml({ type: 'TB', rate: '术语', src: 's', tgt: 't' }, 2, 0);
assert.ok(html.includes('data-index="2"'));
assert.ok(html.includes('Tag ×1'));
assert.ok(html.includes('data-hit-jump="2"'));
assert.ok(html.includes('Ctrl+1 插入'));
assert.ok(!html.includes('undefined'));
console.log('HITS_VIEW_TEST: PASS');
