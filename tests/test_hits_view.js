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
assert.ok(html.includes('hit-jump-spinner') && html.includes('hit-jump-label') && html.includes('定位中…'));
assert.ok(html.includes('Ctrl+1 插入'));
assert.ok(!html.includes('undefined'));
assert.strictEqual(typeof H.cancelPendingJump, 'function');

// Loading a next row with no cache must keep the previous list/detail context
// dimmed in place, show a row-specific hint, and never clear the whole pane.
let loading = true;
let detailCalls = 0;
const classes = () => {
  const set = new Set();
  return { add: (name) => set.add(name), remove: (name) => set.delete(name),
    contains: (name) => set.has(name),
    toggle(name, force) { if (force) set.add(name); else set.delete(name); return !!force; } };
};
const section = { classList: classes() };
const hitList = {
  innerHTML: '<div class="hit">previous-row</div>', classList: classes(), attrs: {},
  closest: (selector) => selector === '.hits-section' ? section : null,
  querySelector: () => ({}), querySelectorAll: () => [],
  setAttribute(name, value) { this.attrs[name] = value; },
};
const hint = { hidden: true, textContent: '' };
const loadingView = context.window.SerapiHitsView.create({
  document: { createElement() { return { innerHTML: '' }; }, querySelectorAll() { return []; } },
  $: (selector) => ({ '#hitList': hitList, '#hitsLoadingHint': hint }[selector] || null),
  state: { selectedHit: 0 },
  selectHits: () => [], visibleHits: () => [], visibleHitRows: () => [],
  hitsRenderSignature: () => '', getError: () => '', isLoading: () => loading,
  getCurrentNo: () => 7,
  hitTagStats: () => ({ tags: 0, newlines: 0 }), hitDomKey: () => '',
  ...Object.fromEntries(['termBaseDisplayName', 'tmHitSameDocument', 'esc', 'selectHit', 'insertHit',
    'jumpToTmHit', 'bindHitsEmptyActions', 'scheduleTermHighlights', 'requestTermBaseNames'].map((name) => [name, () => ''])),
  renderHitDetail: () => { detailCalls += 1; },
});
loadingView.renderHits();
assert.strictEqual(hitList.innerHTML, '<div class="hit">previous-row</div>',
  'loading a cache miss must not replace the previous TMTB list');
assert.strictEqual(detailCalls, 0, 'loading must not clear/re-render the detail pane');
assert.strictEqual(hint.hidden, false);
assert.ok(hint.textContent.includes('第 7 段'));
assert.ok(section.classList.contains('is-loading'));
assert.strictEqual(hitList.attrs['aria-busy'], 'true');
loading = false;
loadingView.renderHits();
assert.strictEqual(section.classList.contains('is-loading'), false, 'loading class clears after the result arrives');
assert.strictEqual(hint.hidden, true);
console.log('HITS_VIEW_TEST: PASS');
