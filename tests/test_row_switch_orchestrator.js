// Row switching: stale selections/requests cannot reload or poison detail state.
// synthetic: true — all row identities and content below are synthetic.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, Date, JSON, Array, String, Object, Number, Math,
  setTimeout, clearTimeout, Promise, performance: { now: () => 0 },
};
context.window = context;
vm.createContext(context);
for (const name of ['async-core.js', 'row-switch-orchestrator.js', 'segment-detail.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8'), context);
}

function tokenLifecycle() {
  const orchestrator = context.SerapiRowSwitchOrchestrator.create();
  const row = { no: 1, key: 'A' };
  const first = orchestrator.begin(row);
  const firstRequest = orchestrator.beginRequest(first);
  assert.ok(orchestrator.isCurrent(first, firstRequest));
  const explicitAgain = orchestrator.begin(row);
  assert.ok(!orchestrator.isCurrent(first, firstRequest), 'explicit same-row selection starts a new session');
  assert.strictEqual(orchestrator.capture({ no: 1, key: 'A' }), explicitAgain);
  assert.strictEqual(orchestrator.beginRequest(first), null);
  const secondRequest = orchestrator.beginRequest(explicitAgain);
  assert.ok(!orchestrator.isCurrent(explicitAgain, firstRequest));
  assert.ok(orchestrator.isCurrent(explicitAgain, secondRequest));
  const virtual = orchestrator.begin({ no: 9, _virtual: true });
  assert.strictEqual(orchestrator.capture({ no: 9, _virtual: true }), virtual);
  orchestrator.invalidate();
  assert.ok(!orchestrator.isCurrent(virtual));
  assert.strictEqual(orchestrator.beginRequest(virtual), null);
}

async function staleDetailRace() {
  const orchestrator = context.SerapiRowSwitchOrchestrator.create();
  const segA = { no: 1, key: 'A', _virtual: false, _detailLoaded: false, _detailLoading: false };
  const segB = { no: 2, key: 'B', _virtual: false, _detailLoaded: false, _detailLoading: false };
  const segments = [segA, segB];
  const state = { current: 0 };
  const pending = [];
  const cache = new Map();
  const noop = () => {};
  context.serapiHost = {
    invokeEngineApi: (method, args) => {
      assert.strictEqual(method, 'readSegment');
      return new Promise((resolve) => pending.push({ key: args[0], resolve }));
    },
    sidecar: {
      call: async (method, payload) => {
        assert.strictEqual(method, 'workspace.normalize_segment');
        return { ok: true, result: { ok: true, segment: payload.segment } };
      },
    },
  };
  const api = context.SerapiSegmentDetail.create({
    document: { querySelector: () => null }, window: context,
    ctx: {
      workspaceSource: 'engine-listRows', segments, state,
      virtualPriorityUntil: 0, qaIssues: [], hits: [],
    },
    detailGate: context.SerapiAsyncCore.createGate(),
    rowSwitch: orchestrator,
    segmentDetailCache: cache, segmentDetailInFlight: new Map(),
    SEGMENT_DETAIL_CACHE_TTL_MS: 15000, PERF_ON: false, perfAdd: noop,
    loadVirtualBlock: async () => {}, renderEditor: noop,
    applyTermHighlights: noop, scheduleTermHighlights: noop, scheduleAmbientWork: noop, markDraftPending: () => false,
    renderSegmentList: noop, loadHitsForSegment: async () => {},
    loadContextForSegment: noop, scheduleLiveQaLint: noop, scheduleHitsPrefetch: noop,
    nextVisibleSegmentFrom: () => null, targetStateText: () => '', applyLimitSnapshot: noop,
    computeLimitSnapshot: () => ({}), toast: noop, $: () => ({ textContent: '' }),
  });

  orchestrator.begin(segA);
  const oldA = api.load(0);
  orchestrator.begin(segB);
  state.current = 1;
  const oldB = api.load(1);
  orchestrator.begin(segA);
  state.current = 0;
  const newA = api.load(0);
  assert.strictEqual(pending.length, 3, 'returning to A must issue a fresh detail read');

  function resolveCall(call, marker) {
    call.resolve({
      ok: true,
      value: { no: call.key === 'A' ? 1 : 2, key: call.key, tgt: marker, tokens: [] },
    });
  }
  resolveCall(pending[2], 'new-A');
  await newA;
  resolveCall(pending[0], 'old-A');
  await oldA;
  resolveCall(pending[1], 'old-B');
  await oldB;

  assert.strictEqual(segA.tgt, 'new-A');
  assert.strictEqual(segA._detailLoaded, true);
  assert.strictEqual(segA._detailLoading, false);
  assert.strictEqual(cache.get('A').detail.tgt, 'new-A', 'late old-A response must not replace cache');
  assert.strictEqual(segB._detailLoaded, false, 'inactive B response must not complete B detail');
}

async function detailMergeRespectsWriteAuthority() {
  const orchestrator = context.SerapiRowSwitchOrchestrator.create();
  const seg = {
    no: 1, key: 'A', tgt: 'local-written', tgtLines: ['local-written'],
    tgtRuns: [[{ t: 'text', v: 'local-written' }]], status: 'edited',
    _localWrittenTgt: 'local-written', _virtual: false, _detailLoaded: false, _detailLoading: false,
  };
  const segments = [seg];
  const state = { current: 0 };
  const cache = new Map();
  const toasts = [];
  const noop = () => {};
  let detailPayload = null;
  context.serapiHost = {
    invokeEngineApi: async (method) => {
      assert.strictEqual(method, 'readSegment');
      return { ok: true, value: detailPayload };
    },
    sidecar: { call: async (method, payload) => ({ ok: true, result: { ok: true, segment: payload.segment } }) },
  };
  const api = context.SerapiSegmentDetail.create({
    document: { querySelector: () => null }, window: context,
    ctx: { workspaceSource: 'engine-listRows', segments, state, virtualPriorityUntil: 0, qaIssues: [], hits: [] },
    detailGate: context.SerapiAsyncCore.createGate(), rowSwitch: orchestrator,
    segmentDetailCache: cache, segmentDetailInFlight: new Map(),
    SEGMENT_DETAIL_CACHE_TTL_MS: 15000, PERF_ON: false, perfAdd: noop,
    loadVirtualBlock: async () => {}, renderEditor: noop,
    applyTermHighlights: noop, scheduleTermHighlights: noop, scheduleAmbientWork: noop, markDraftPending: () => false,
    renderSegmentList: noop, loadHitsForSegment: async () => {},
    loadContextForSegment: noop, scheduleLiveQaLint: noop, scheduleHitsPrefetch: noop,
    nextVisibleSegmentFrom: () => null, targetStateText: () => '', applyLimitSnapshot: noop,
    computeLimitSnapshot: () => ({}), toast: (message) => toasts.push(String(message)), $: () => ({ textContent: '' }),
    textProjection: { cleanText: () => ({ lines: ['local-written'], joined: 'local-written' }) },
  });

  // Look-back detail carries a stale server copy while local write authority is active.
  detailPayload = { ok: true, no: 1, key: 'A', rowId: 'A', rowNo: 1, tgt: 'server-stale', tgtLines: ['server-stale'], tokens: [] };
  orchestrator.begin(seg);
  await api.load(0);
  assert.strictEqual(seg.tgt, 'local-written', 'a stale detail readback cannot overwrite the locally written target');
  assert.strictEqual(seg._localWrittenTgt, 'local-written', 'detail divergence keeps write authority active');
  assert.strictEqual(seg._writeDiverged, true, 'detail divergence is recorded for the row');
  assert.ok(toasts.some((message) => message.includes('服务端副本与本地写回不一致')),
    'detail divergence warns while preserving local text');

  // Once the detail readback matches, authority converges and clears.
  cache.clear();
  seg._detailLoaded = false;
  detailPayload = { ok: true, no: 1, key: 'A', rowId: 'A', rowNo: 1, tgt: 'local-written', tgtLines: ['local-written'], tokens: [] };
  orchestrator.begin(seg);
  await api.load(0);
  assert.strictEqual(seg._localWrittenTgt, undefined, 'a matching detail readback clears write authority');
  assert.strictEqual(seg.tgt, 'local-written');
}

(async () => {
  tokenLifecycle();
  await staleDetailRace();
  await detailMergeRespectsWriteAuthority();
  console.log('ROW_SWITCH_ORCHESTRATOR_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
