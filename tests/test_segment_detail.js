// Segment detail: unavailable row stays selectable and marks loading state.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Promise, performance: { now: () => 0 } };
context.window = context;
context.window.serapiHost = {
  invokeEngineApi: async () => null,
  sidecar: { call: async () => null },
};
vm.createContext(context);
for (const name of ['row-switch-orchestrator.js', 'segment-detail.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8'), context);
}

const seg = { no: 1, key: 'k1', _virtual: false, _detailLoaded: false, _detailLoading: false };
const segments = [seg];
const state = { current: 0 };
const calls = [];
const noop = () => {};
const rowSwitch = context.window.SerapiRowSwitchOrchestrator.create();
rowSwitch.begin(seg);
const api = context.window.SerapiSegmentDetail.create({
  document: { querySelector: () => null }, window: context.window,
  ctx: {
    get workspaceSource() { return 'engine-listRows'; },
    get segments() { return segments; }, get state() { return state; },
    get virtualPriorityUntil() { return 0; }, set virtualPriorityUntil(v) {},
    get qaIssues() { return []; }, set qaIssues(v) {},
    get hits() { return []; }, set hits(v) {},
  },
  rowSwitch,
  segmentDetailCache: new Map(), segmentDetailInFlight: new Map(),
  SEGMENT_DETAIL_CACHE_TTL_MS: 15000, PERF_ON: false, perfAdd: noop,
  loadVirtualBlock: async () => {}, renderEditor: () => calls.push('render'),
  applyTermHighlights: noop, scheduleAmbientWork: noop, restoreDraft: () => false,
  renderSegmentList: noop, loadHitsForSegment: async () => {},
  loadContextForSegment: noop, scheduleLiveQaLint: noop, scheduleHitsPrefetch: noop,
  nextVisibleSegmentFrom: () => null, targetStateText: () => '', applyLimitSnapshot: noop,
  computeLimitSnapshot: () => ({}), toast: () => {}, $: () => ({ textContent: '' }),
});
const done = api.load(0).then(() => {
  assert.strictEqual(seg._detailUnavailable, true);
  assert.strictEqual(seg._detailLoading, false);
  assert.ok(calls.includes('render'));
  console.log('SEGMENT_DETAIL_TEST: PASS');
});
done.catch((err) => { console.error(err); process.exitCode = 1; });
