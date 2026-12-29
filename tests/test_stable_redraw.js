// Status-only refreshes patch the row DOM instead of replacing the active row.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, setTimeout, clearTimeout };
context.window = context;
const row = {
  dataset: {},
  querySelector(sel) {
    if (sel === '.seg-meta .badge') return badge;
    return null;
  },
};
const badge = { textContent: '', className: '' };
context.document = { querySelector: (sel) => sel.includes('data-no="3"') ? row : null };
context.$ = () => null;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'status-sync.js'), 'utf8'), context);
let fullRenders = 0;
const api = context.window.SerapiStatusSync.create({
  window: context,
  ctx: {
    segments: [{ no: 3, key: 'k', status: 'edited' }],
    state: { current: 0 },
    filterIsActive: false,
    statusVerifyInFlight: new Set(),
  },
  statusAuthority: { canProject: () => true },
  statusRank: (s) => ({ edited: 1, confirmed: 2 }[s] || 0),
  noteFilterStatusChange() {},
  renderSegmentList() { fullRenders += 1; },
  targetStateText: () => '',
  statusLabel: (s) => s === 'confirmed' ? '已确认' : s,
  $: () => ({ textContent: '' }),
  segmentRowId: () => '0',
});
const seg = { no: 3, key: 'k', status: 'edited' };
assert.strictEqual(api.applyVerifiedStatus(seg, 'confirmed'), true);
assert.strictEqual(fullRenders, 0, 'status-only refresh must not repaint the whole list');
assert.strictEqual(row.dataset.status, 'confirmed');
assert.strictEqual(badge.textContent, '已确认');
assert.ok(badge.className.includes('confirmed'));

const hitsViewSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-view.js'), 'utf8');
const appSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');

// Behavior: unchanged hit-filter counts and an unchanged hit-list signature
// must not rewrite the chip DOM, the list DOM, or the hit detail pane. Only a
// chip whose count actually changed may be rewritten.
(function hitsViewPatchingBehavior() {
  const hitsContext = { window: {}, console, JSON, Array, String, Object, Math, Set };
  hitsContext.window = hitsContext;
  vm.createContext(hitsContext);
  vm.runInContext(hitsViewSource, hitsContext);

  const writes = { total: 0, detail: 0, listHtml: 0, highlights: 0, termBase: 0 };
  const buttons = ['all', 'TM', 'TB', 'AR'].map((type) => {
    const btn = { dataset: { type, count: '' }, _html: '', writes: 0 };
    Object.defineProperty(btn, 'innerHTML', {
      get() { return this._html; },
      set(value) { this._html = String(value); this.writes += 1; writes.total += 1; },
    });
    return btn;
  });
  const hitCount = { textContent: '' };
  const hint = { hidden: true, textContent: '' };
  const sectionClasses = new Set();
  const section = {
    classList: {
      toggle(name, force) { if (force) sectionClasses.add(name); else sectionClasses.delete(name); },
      contains: (name) => sectionClasses.has(name),
    },
  };
  const hitList = {
    _html: 'old-hit-markup', attrs: {},
    classList: { toggle() {} },
    closest: () => section,
    firstElementChild: null,
    querySelector: (sel) => (sel === '.hit' ? { className: 'hit' } : null),
    querySelectorAll: () => [],
    prepend() { writes.listHtml += 1; },
    setAttribute(name, value) { this.attrs[name] = value; },
  };
  Object.defineProperty(hitList, 'innerHTML', {
    get() { return this._html; },
    set(value) { this._html = String(value); writes.listHtml += 1; },
  });
  const hitsDocument = {
    querySelectorAll: (sel) => (sel === '#hitFilters .mini-filter' ? buttons : []),
    createElement: (tag) => {
      const rowNode = {
        tagName: tag, dataset: {}, className: '', title: '', innerHTML: '',
        nextElementSibling: null, style: {},
        addEventListener() {},
        querySelector: () => null,
        querySelectorAll: () => [],
      };
      const wrap = { innerHTML: '', firstElementChild: null };
      Object.defineProperty(wrap, 'innerHTML', {
        get() { return this._html || ''; },
        set(value) { this._html = String(value); this.firstElementChild = rowNode; },
      });
      return wrap;
    },
  };
  let hits = [{ type: 'TM', rate: 81, src: 's', tgt: 't' }];
  let visible = hits.slice();
  let rows = [{ hit: hits[0], index: 0 }];
  let signature = '';
  let loading = false;
  let error = '';
  const view = hitsContext.window.SerapiHitsView.create({
    document: hitsDocument,
    $: (sel) => ({ '#hitList': hitList, '#hitCount': hitCount, '#hitsLoadingHint': hint }[sel] || null),
    state: { selectedHit: 0, current: 0, hitFilter: 'all' },
    selectHits: () => hits,
    visibleHits: () => visible,
    visibleHitRows: () => rows,
    hitsRenderSignature: () => signature,
    hitTagStats: () => ({ tags: 0, newlines: 0 }),
    hitDomKey: () => 'hit-key',
    termBaseDisplayName: () => 'TB',
    tmHitSameDocument: () => true,
    esc: (value) => String(value),
    selectHit() {}, insertHit() {}, jumpToTmHit() {},
    renderHitDetail: () => { writes.detail += 1; },
    bindHitsEmptyActions() {},
    scheduleTermHighlights: () => { writes.highlights += 1; },
    requestTermBaseNames: () => { writes.termBase += 1; },
    isLoading: () => loading,
    getError: () => error,
  });

  view.renderHits();
  assert.strictEqual(buttons.find((b) => b.dataset.type === 'all').dataset.count, '1');
  assert.strictEqual(buttons.find((b) => b.dataset.type === 'TM').dataset.count, '1');
  assert.strictEqual(buttons.find((b) => b.dataset.type === 'TB').dataset.count, '0');
  assert.strictEqual(writes.total, 4, 'the first render writes each hit-filter chip once');
  assert.strictEqual(writes.listHtml, 0, 'the unchanged-signature render does not rebuild the hit list HTML');
  assert.strictEqual(hitList._html, 'old-hit-markup', 'the hit list DOM keeps its existing nodes');
  assert.strictEqual(writes.detail, 0, 'the unchanged-signature render does not repaint the hit detail pane');
  assert.strictEqual(hitCount.textContent, '1');

  // Second render, same counts and same signature: nothing is repainted.
  view.renderHits();
  assert.strictEqual(writes.total, 4,
    'unchanged chip counts are not rewritten on a second render');
  assert.strictEqual(writes.detail, 0, 'unchanged hit detail is not repainted');
  assert.strictEqual(writes.listHtml, 0, 'unchanged hit list is not repainted');
  assert.strictEqual(writes.highlights, 0, 'unchanged hit render does not reschedule term highlights');
  assert.strictEqual(writes.termBase, 0, 'unchanged hit render does not re-request termbase names');

  // Same list signature but changed counts: only the affected chips rewrite;
  // the hit list/detail still stay untouched because the signature matches.
  hits = [
    { type: 'TM', rate: 81, src: 's', tgt: 't' },
    { type: 'TB', rate: '术语', src: 's2', tgt: 't2' },
  ];
  visible = hits.slice();
  rows = hits.map((hit, index) => ({ hit, index }));
  view.renderHits();
  assert.strictEqual(buttons.find((b) => b.dataset.type === 'all').dataset.count, '2');
  assert.strictEqual(buttons.find((b) => b.dataset.type === 'TM').dataset.count, '1');
  assert.strictEqual(buttons.find((b) => b.dataset.type === 'TB').dataset.count, '1');
  assert.strictEqual(buttons.find((b) => b.dataset.type === 'all').writes, 2,
    'the changed total-count chip is rewritten once');
  assert.strictEqual(buttons.find((b) => b.dataset.type === 'TB').writes, 2,
    'the changed TB-count chip is rewritten once');
  assert.strictEqual(buttons.find((b) => b.dataset.type === 'TM').writes, 1,
    'the unchanged TM-count chip is not rewritten');
  assert.strictEqual(buttons.find((b) => b.dataset.type === 'AR').writes, 1,
    'the unchanged AR-count chip is not rewritten');
  assert.strictEqual(writes.listHtml, 0,
    'a matching list signature still skips the list rebuild even when counts changed');
  assert.strictEqual(writes.detail, 0,
    'a matching list signature still skips the hit detail repaint');

  // Positive control: a changed signature with no rows repaints the list/detail.
  signature = 'changed';
  rows = [];
  view.renderHits();
  assert.strictEqual(writes.listHtml, 1, 'a changed hit signature rebuilds the list');
  assert.strictEqual(writes.detail, 1, 'a changed hit signature repaints the hit detail');
})();

// Behavior: patchSegmentListRow patches the existing row element in place and
// keeps its outer node; only when a filter is active does it fall back to a
// full list repaint.
(function singleRowPatchKeepsOuterNode() {
  const start = appSource.indexOf('function patchSegmentListRow(seg) {');
  const end = appSource.indexOf('\nfunction scheduleRemoteHitsInvalidation() {', start);
  assert.ok(start >= 0 && end > start, 'patchSegmentListRow source slice is available');
  const source = appSource.slice(start, end);

  const calls = [];
  let filterIsActive = false;
  let listSelector = '';
  const row = {
    className: 'seg old-class', innerHTML: 'old-inner', attrs: {},
    parentNode: { replaceWith: () => calls.push('replaceWith'), removeChild: () => calls.push('removeChild') },
    replaceWith: () => calls.push('row.replaceWith'),
    remove: () => calls.push('row.remove'),
    setAttribute(name, value) { this.attrs[name] = String(value); },
    removeAttribute(name) { delete this.attrs[name]; calls.push(['removeAttr', name]); },
  };
  const next = {
    className: 'seg new-class', innerHTML: 'new-inner',
    attrs: { 'data-no': '2', 'data-status': 'confirmed', 'data-locked': '0' },
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); },
    getAttribute(name) { return this.attrs[name]; },
  };
  const listEl = {
    children: [row],
    querySelector(selector) {
      listSelector = selector;
      return selector === '.seg[data-no="2"]' ? row : null;
    },
  };
  const seg = { no: 2, key: 'k2', status: 'confirmed' };
  const segments = [{ no: 1, key: 'k1' }, seg];
  const state = { current: 1 };
  const context = {
    console, Map, Set, String, Number, Array, Object, Math, JSON,
    filterIsActive, segments, state,
    document: {
      querySelector: (selector) => selector === '#segList' ? listEl : null,
      createElement: () => {
        const wrap = { innerHTML: '', firstElementChild: null };
        Object.defineProperty(wrap, 'innerHTML', {
          get() { return this._inner; },
          set(value) {
            this._inner = String(value);
            this.firstElementChild = next;
            calls.push(['wrapHtml', this._inner]);
          },
        });
        return wrap;
      },
    },
    segmentRowHtml: (target, active) => {
      calls.push(['rowHtml', target && target.no, !!active]);
      return '<div class="seg new-class" data-no="2" data-status="confirmed" data-locked="0">new-inner</div>';
    },
    requestAnimationFrame: (callback) => { calls.push('raf'); callback(); return 0; },
    measureSegmentWindow: () => calls.push('measureSegmentWindow'),
    updateSegReturn: () => calls.push('updateSegReturn'),
    renderSegmentList: () => calls.push('renderSegmentList'),
  };
  vm.createContext(context);
  vm.runInContext(source + '\ncontextPatchSegmentListRow = patchSegmentListRow;', context);
  context.contextPatchSegmentListRow(seg);

  assert.strictEqual(listSelector, '.seg[data-no="2"]', 'the patch finds the existing row node');
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'rowHtml' && call[1] === 2 && call[2] === true),
    'row markup is rendered with the active row flag used by the existing row');
  assert.strictEqual(row.className, 'seg new-class', 'the existing row node receives the new class');
  assert.strictEqual(row.innerHTML, 'new-inner', 'the existing row node receives the new inner markup');
  assert.strictEqual(row.attrs['data-no'], '2');
  assert.strictEqual(row.attrs['data-status'], 'confirmed');
  assert.strictEqual(row.attrs['data-locked'], '0');
  assert.deepStrictEqual(listEl.children, [row], 'the list keeps the same row object in place');
  assert.ok(!calls.some((call) => call === 'replaceWith' || call === 'row.replaceWith'
    || call === 'row.remove' || call === 'removeChild' || call === 'renderSegmentList'),
    'an unfiltered single-row patch must not replace/remove the outer node or repaint the list');
  assert.ok(calls.includes('measureSegmentWindow') && calls.includes('updateSegReturn'),
    'the patched row still remeasures the virtual window and segment return target');

  // Positive control: with a filter active the complete hit list is static, so
  // a status/content patch updates the existing row in place too.
  context.filterIsActive = true;
  calls.length = 0;
  context.contextPatchSegmentListRow(seg);
  assert.ok(!calls.includes('renderSegmentList'), 'an active filter must not rebuild the full hit list for one row');
  assert.strictEqual(row.innerHTML, 'new-inner', 'the filtered row is patched in place');
})();

// Wiring/policy (not behavior-testable cheaply): hover on the segment list must
// never launch background block loads or repaint. The background-load vs
// foreground-patch behavior itself is asserted by
// tests/test_virtual_block_generation.js; the periodic changed-only patch by
// tests/test_engine_generation_guards.js:virtualPeriodicRefreshPatchesOnlyChangedRows.
assert.ok(!appSource.includes('virtualHoverTimer')
  && !appSource.includes('list.addEventListener("pointerover"'),
  'segment-list hover must not launch background block loads or repaint');
console.log('STABLE_REDRAW_TEST: PASS');
