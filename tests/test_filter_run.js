// Filter run: pure evaluation and adjacent segment selection.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Promise };
context.window = context;
context.window.SerapiFullFilter = {
  computeHits: (opts) => ({ rows: [], hits: [2], total: opts.total, category: opts.category }),
  categoryStatuses: () => ['trInProgress'],
  normalizeConditions: (raw) => Array.isArray(raw) ? raw : [],
};
context.window.SerapiFilter = { matches: () => true };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'filter-run.js'), 'utf8'), context);

const segments = [{ no: 1, locked: false }, { no: 2, locked: false }, { no: 3, locked: true }, { no: 4, locked: false }];
const state = { current: 0, statusFilter: 'all', filterText: '', filterConditions: [] };
const ctx = {
  filterStatusIndex: null, filterTextCorpus: null, filterBusy: false, filterSavedScrollTop: null,
  filterHits: [], filterMeta: null, filterIsActive: false,
  filterNativeStatusActive: false, filterNativeStatusHits: null, filterNativeFilterAvailable: null,
  filterNativeLastError: '', filterNativeFallbackNotified: false, filterNativeClearRetryAt: 0,
  filterDebounceTimer: 0, filterRecomputeTimer: 0, documentRowTotal: 4, virtualRowsEnabled: false,
  virtualTotal: 0, currentDocumentUrl: '', workspaceSource: 'engine-listRows', segments, state,
};
const noop = () => {};
const api = context.window.SerapiFilterRun.create({
  document: { querySelector: () => null, createRange: () => ({}) }, window: context.window, ctx,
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
const result = api.evaluateDocumentFilter({ total: 4, category: 'all', query: '', conditions: [] });
assert.strictEqual(result.total, 4);
assert.strictEqual(JSON.stringify(result.hits), '[2]');
assert.strictEqual(api.nextVisibleSegmentFrom(0).no, 2);
console.log('FILTER_RUN_TEST: PASS');
