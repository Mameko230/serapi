// Engine events: host events dispatch to the existing workspace handlers.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Map, Set };
context.window = context;
context.window.serapiHost = { onEngineEvent: (cb) => { context.handler = cb; } };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'engine-events.js'), 'utf8'), context);

const calls = [];
const noop = () => {};
const deps = {
  document: { body: { classList: { contains: () => false } }, querySelector: () => null },
  window: context.window,
  queueRemoteContentRows: noop, handleEngineRoute: (data) => calls.push(['route', data.kind]),
  setConnectionState: (v) => calls.push(['connection', v]), isEngineAuthRequired: () => false,
  settleEngineReadyWaiters: noop, getSegments: () => [], getState: () => ({ current: 0 }),
  statusAuthority: { begin: noop, clear: noop }, clearDraft: noop, renderSegmentList: noop, renderEditor: noop,
  refreshVisibleStatuses: async () => {}, statusLabel: (s) => s, $: () => ({ textContent: '' }),
  toast: noop, refreshPageMeta: noop, refreshTagProfile: noop, scheduleStatusForRowIds: noop,
  scheduleStatusSync: noop, scheduleLoadedStatusRefresh: noop, noteRowsUpdatedForFilter: noop,
  scheduleDetailSync: noop, scheduleEngineRefresh: noop, renderConcordanceResults: noop,
  concordanceState: { req: 1, timer: 0 }, handleTermEvent: noop,
  applySegmentInfo: (data) => calls.push(['info', data.rowNo]), applyPreviewContext: noop,
  setFreshStatusAvailable: noop, setEngineRefreshTries: noop,
  setFilterNativeFilterAvailable: noop, setFilterNativeStatusActive: noop,
  setFilterNativeStatusBusy: noop, setFilterNativeStatusHits: noop,
  setFilterNativeFallbackNotified: noop, setFilterNativeLastError: noop,
};
const api = context.window.SerapiEngineEvents.create(deps);
api.init();
context.handler({ type: 'engine-route', data: { kind: 'document' } });
context.handler({ type: 'segment-info', data: { rowNo: 7 } });
assert.ok(calls.some((c) => c[0] === 'route' && c[1] === 'document'));
assert.ok(calls.some((c) => c[0] === 'info' && c[1] === 7));
// E285：row-action-result 的 ack 只能收敛不能倒退——匹配未决 pin 或不低于
// 当前等级才应用；迟到的低等级 ack 不改状态、不动保护窗。
context.noteFilterStatusChange = noop;
const RANK = { untranslated: 0, draft: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 };
function ackHarness(initialStatus, pinStatus) {
  const seg = { no: 7, key: 'row-7', status: initialStatus };
  const begun = [];
  const authority = {
    begin: (key, status, delay, source) => { begun.push([status, delay, source]); return {}; },
    clear: noop,
    get: () => (pinStatus ? { key: 'row-7', status: pinStatus, until: Date.now() + 5000 } : null),
  };
  const api2 = context.window.SerapiEngineEvents.create(Object.assign({}, deps, {
    getSegments: () => [seg],
    statusAuthority: authority,
    statusRank: (s) => RANK[s] || 0,
  }));
  api2.init();
  return { seg, begun, fire: (mappedStatus) => context.handler({ type: 'row-action-result', data: { ok: true, rowNo: 7, mappedStatus } }) };
}
// pin=confirmed 时，低等级迟到 ack（edited）必须被拒。
let h = ackHarness('confirmed', 'confirmed');
h.fire('edited');
assert.strictEqual(h.seg.status, 'confirmed', 'stale low-rank ack must not downgrade a confirmed row');
assert.deepStrictEqual(h.begun, [], 'rejected ack must not touch the protection window');
// 晋级 ack（reviewer2）正常应用并开窗。
h.fire('reviewer2');
assert.strictEqual(h.seg.status, 'reviewer2', 'rank-advancing ack must apply');
assert.deepStrictEqual(h.begun, [['reviewer2', 5000, 'row-action-ack']]);
// pin=reviewer2 时，低等级 ack 同样被拒。
h = ackHarness('reviewer2', 'reviewer2');
h.fire('edited');
assert.strictEqual(h.seg.status, 'reviewer2', 'low-rank ack must not downgrade a reviewer2 row');
// 无 pin 时维持原语义（ack 直接应用）。
h = ackHarness('edited', null);
h.fire('edited');
assert.strictEqual(h.seg.status, 'edited', 'ack without a pending pin keeps legacy apply semantics');
// 拒绝操作：pin 状态与 ack 一致（rejected）时必须放行降级。
h = ackHarness('confirmed', 'rejected');
h.fire('rejected');
assert.strictEqual(h.seg.status, 'rejected', 'ack matching the pending pin status must apply (reject path)');

console.log('ENGINE_EVENTS_TEST: PASS');
