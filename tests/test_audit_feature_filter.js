// Feature audit: filtered navigation must keep the same locked-row rules as
// the unfiltered paths, and removing a condition must remove the row the user
// actually clicked even when an earlier row has an unapplied blank value.
// synthetic: true — every row/condition below is synthetic and offline.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const WORKSPACE = path.join(__dirname, '..', 'electron', 'workspace');

// ---------------------------------------------------------------------------
// A. Real filter-run.js: filtered next/adjacent navigation must mirror the
// unfiltered locked-row rules (adjacent stops at a locked neighbour;
// nextVisibleSegmentFrom skips locked rows).
// ---------------------------------------------------------------------------
function makeFilterRunHarness() {
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Map, Set,
    setTimeout, clearTimeout,
  };
  context.window = context;
  context.virtualDocumentUrl = '';
  context.filterNativeStatusBusy = false;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(WORKSPACE, 'full-filter.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(WORKSPACE, 'filter-run.js'), 'utf8'), context);
  const state = { current: 1, statusFilter: 'all', filterText: '', filterConditions: [] };
  // Rows: 1 editable, 2 editable (current), 3 locked, 4 editable, 5 locked, 6 editable.
  const segments = [
    { no: 1, key: 'k1', locked: false, _virtual: false },
    { no: 2, key: 'k2', locked: false, _virtual: false },
    { no: 3, key: 'k3', locked: true, _virtual: false },
    { no: 4, key: 'k4', locked: false, _virtual: false },
    { no: 5, key: 'k5', locked: true, _virtual: false },
    { no: 6, key: 'k6', locked: false, _virtual: false },
  ];
  const ctx = {
    filterStatusIndex: { gen: 0, doc: '', at: 0, total: 0, byNo: new Map(), inFlight: null, inFlightKey: '' },
    filterTextCorpus: { gen: 0, doc: '', at: 0, total: 0, patchedAt: 0, rows: [], byNo: new Map(), inFlight: null, inFlightKey: '' },
    filterBusy: false, filterSavedScrollTop: null, filterHits: [2, 3, 4, 5, 6], filterMeta: null,
    filterIsActive: true, filterNativeStatusActive: false, filterNativeStatusHits: null,
    filterNativeFilterAvailable: null, filterNativeLastError: '', filterNativeFallbackNotified: false,
    filterNativeClearRetryAt: 0, filterDebounceTimer: 0, filterRecomputeTimer: 0, documentRowTotal: 6,
    virtualRowsEnabled: false, virtualTotal: 0, currentDocumentUrl: 'https://example.test/audit-filter',
    workspaceSource: 'engine-listRows', segments, state,
  };
  const noop = () => {};
  const api = context.window.SerapiFilterRun.create({
    document: { querySelector: () => null, createRange: () => ({}) }, window: context, ctx,
    filterRunState: { seq: 0 }, statusAuthority: { canProject: () => true },
    renderFilterSummary: noop, renderFilterChips: noop, renderFilterConditionEditor: noop,
    renderFilterButtons: noop, renderSegmentList: noop, renderEditor: noop, selectSegment: noop,
    revealSegmentInList: noop, toast: noop, i18nText: (key, params, fallback) => fallback,
    clearNativeStatusFilter: async () => true, canUseNativeStatusFilter: async () => false,
    loadStatusFilterHits: async () => ({ mode: 'fallback-scan', statuses: [] }),
    enableVirtualRows: noop, scheduleDocumentFilterRun: noop,
    FILTER_STATUS_TTL_MS: 5000, FILTER_CORPUS_TTL_MS: 120000, FILTER_STATUS_CHUNK: 800,
    FILTER_SCAN_CHUNK: 300, VIRTUAL_BLOCK_SIZE: 100,
  });
  return { api, ctx, state, segments };
}

const nav = makeFilterRunHarness();
// Baseline: the unfiltered rule stops adjacent movement at a locked neighbour.
nav.ctx.filterIsActive = false;
assert.strictEqual(nav.api.adjacentVisibleSegment(1), null,
  'unfiltered adjacent navigation stops at a locked next row');

// Filtered: current row 2, next visible hit is locked row 3.
nav.ctx.filterIsActive = true;
assert.strictEqual(nav.api.adjacentVisibleSegment(1), null,
  'filtered adjacent navigation must not move onto a locked hit row');
// Current row 4: next hit 5 is locked, previous hit 3 is locked.
nav.state.current = 3;
assert.strictEqual(nav.api.adjacentVisibleSegment(1), null,
  'filtered adjacent navigation downward must stop at locked hit row 5');
assert.strictEqual(nav.api.adjacentVisibleSegment(-1), null,
  'filtered adjacent navigation upward must stop at locked hit row 3');

// nextVisibleSegmentFrom: like the unfiltered path, advance past locked rows
// to the next selectable hit.
nav.state.current = 1;
const afterTwo = nav.api.nextVisibleSegmentFrom(1);
assert.ok(afterTwo, 'filtered confirm-advance finds a next visible row');
assert.strictEqual(afterTwo.no, 4,
  'filtered confirm-advance must skip locked hit row 3 and land on row 4');
nav.state.current = 3;
const afterFour = nav.api.nextVisibleSegmentFrom(3);
assert.ok(afterFour, 'filtered confirm-advance skips a later locked hit');
assert.strictEqual(afterFour.no, 6,
  'filtered confirm-advance must skip locked hit row 5 and land on row 6');
nav.state.current = 5;
assert.strictEqual(nav.api.nextVisibleSegmentFrom(5), null,
  'filtered confirm-advance returns null when only the end remains');
// Sanity: unlocked adjacent hits still navigate in filtered mode.
nav.state.current = 3;
nav.ctx.filterHits = [2, 4, 6];
const adjacentUnlocked = nav.api.adjacentVisibleSegment(1);
assert.ok(adjacentUnlocked && adjacentUnlocked.no === 6,
  'filtered adjacent navigation still reaches an unlocked following hit');
nav.ctx.filterHits = [2, 3, 4, 5, 6];

// ---------------------------------------------------------------------------
// B. Real filter-query.js + filter-view.js + filter-glue.js: removing a
// condition row after editing an earlier row's value in the DOM must remove
// the clicked row (not splice a stale state index).
// ---------------------------------------------------------------------------
function parseConditionRows(html) {
  const rows = [];
  const chunks = String(html || '').split('<div class="filter-condition"').slice(1);
  for (const chunk of chunks) {
    const index = Number((chunk.match(/data-index="(\d+)"/) || [])[1] || 0);
    const value = (chunk.match(/data-filter-value value="([^"]*)"/) || [])[1] || '';
    const field = (chunk.match(/<option value="([^"]*)" selected>/) || [])[1] || 'source';
    const opMatch = chunk.match(/<select data-filter-op>([\s\S]*?)<\/select>/);
    const op = opMatch ? ((opMatch[1].match(/<option value="([^"]*)" selected>/) || [])[1] || 'contains') : 'contains';
    const row = {
      dataset: { index: String(index) },
      _field: field,
      _op: op,
      _value: value,
      querySelector(sel) {
        if (sel === '[data-filter-field]') return { value: row._field };
        if (sel === '[data-filter-op]') return { value: row._op };
        if (sel === '[data-filter-value]') return { value: row._value };
        return null;
      },
    };
    rows.push(row);
  }
  return rows;
}

function makeFilterGlueHarness(conditions) {
  const context = {
    window: {}, console, JSON, Array, String, Object, Number, Math, Boolean, RegExp, Promise,
    Date, Map, Set, setTimeout: (fn, ms) => ({ fn, ms }), clearTimeout: () => {},
  };
  context.window = context;
  const state = { current: 0, statusFilter: 'all', filterText: '', filterConditions: conditions };
  const list = {
    _rows: [],
    _html: '',
    _handlers: {},
    _listeners: {},
    addEventListener(type, fn) { this._listeners[type] = fn; this._handlers[type] = fn; },
    get innerHTML() { return this._html; },
    set innerHTML(html) {
      this._html = String(html);
      this._rows = parseConditionRows(this._html);
    },
    querySelectorAll(sel) {
      if (sel === '.filter-condition') return this._rows.slice();
      return [];
    },
    querySelector() { return null; },
  };
  const document = {
    querySelector(sel) {
      if (sel === '#filterConditionList') return list;
      return null;
    },
    addEventListener() {},
    querySelectorAll() { return []; },
  };
  context.document = document;
  context.SerapiFilterScheduled = [];
  vm.createContext(context);
  for (const name of ['filter-query.js', 'filter-view.js', 'filter-glue.js']) {
    vm.runInContext(fs.readFileSync(path.join(WORKSPACE, name), 'utf8'), context, { filename: name });
  }
  let debounceTimer = 0;
  let scheduled = 0;
  const genericEl = {
    addEventListener() {},
    setAttribute() {},
    classList: { toggle() { return false; }, remove() {}, add() {}, contains() { return false; } },
  };
  const glue = context.window.SerapiFilterGlue.create({
    document,
    $: () => genericEl,
    $$: () => [],
    state,
    esc: (v) => String(v).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])),
    i18nText: (key, params, fallback) => fallback || key,
    toast: () => {},
    statusAuthority: { canProject: () => true },
    filterRunState: { seq: 0 },
    filterRunContext: {},
    filterText: null,
    filterClear: null,
    filterDebounceTimer: 0,
    getFilterDebounceTimer: () => debounceTimer,
    setFilterDebounceTimer: (v) => { debounceTimer = v; },
    getFilterRecomputeTimer: () => 0,
    getFilterBusyState: () => false,
    setFilterBusyState: () => {},
    getDocumentRowTotal: () => 6,
    getSegments: () => [],
    filterBar: null,
  });
  const clickRemove = (rowIndex) => {
    const row = list._rows[rowIndex];
    assert.ok(row, 'row ' + rowIndex + ' exists');
    const btn = {
      closest(sel) {
        if (sel === '.filter-condition') return row;
        if (sel === '[data-filter-remove]') return btn;
        return null;
      },
      dataset: { remove: String(rowIndex) },
    };
    const target = { closest(sel) { return sel === '[data-filter-remove]' ? btn : null; } };
    list._listeners.click({ target });
  };
  return { context, state, list, glue, clickRemove, get scheduled() { return scheduled; } };
}

(function conditionRemove() {
  const h = makeFilterGlueHarness([
    { field: 'source', op: 'contains', value: 'alpha' },
    { field: 'source', op: 'contains', value: 'beta' },
    { field: 'source', op: 'contains', value: 'gamma' },
  ]);
  h.glue.renderFilterConditionEditor();
  assert.strictEqual(h.list._rows.length, 3, 'three condition rows are rendered');
  // User blanks the middle input (not yet applied) and then removes the last
  // row with its × button. The clicked row is gamma; the blank beta row must
  // not shift the splice index.
  h.list._rows[1]._value = '';
  h.clickRemove(2);
  assert.deepStrictEqual(Array.from(h.state.filterConditions, (c) => c.value), ['alpha'],
    'clicking × on gamma removes gamma and drops the blank beta row');
  assert.strictEqual(h.list._rows.length, 1, 'the editor is re-rendered with the remaining condition');
})();

(function conditionRemoveNormal() {
  const h = makeFilterGlueHarness([
    { field: 'source', op: 'contains', value: 'alpha' },
    { field: 'source', op: 'contains', value: 'beta' },
    { field: 'source', op: 'contains', value: 'gamma' },
  ]);
  h.glue.renderFilterConditionEditor();
  h.clickRemove(1);
  assert.deepStrictEqual(Array.from(h.state.filterConditions, (c) => c.value), ['alpha', 'gamma'],
    'removing a middle condition without blank rows still removes exactly that row');
})();

console.log('AUDIT_FEATURE_FILTER_TEST: PASS');
