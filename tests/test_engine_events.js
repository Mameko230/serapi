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
  const cleared = [];
  const authority = {
    begin: (key, status, delay, source) => { begun.push([status, delay, source]); return {}; },
    clear: noop,
    get: () => (pinStatus ? { key: 'row-7', status: pinStatus, until: Date.now() + 5000 } : null),
  };
  const api2 = context.window.SerapiEngineEvents.create(Object.assign({}, deps, {
    getSegments: () => [seg],
    statusAuthority: authority,
    statusRank: (s) => RANK[s] || 0,
    clearDraft: (target) => cleared.push(target.key),
  }));
  api2.init();
  return { seg, begun, cleared, fire: (mappedStatus, extra) => context.handler({ type: 'row-action-result', data: Object.assign({ ok: true, rowNo: 7, mappedStatus }, extra || {}) }) };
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

// E314: status-only convergence must not rebuild the editor or re-read detail
// for the auto-advanced row.
let detailSyncCalls = 0;
let engineRefreshCalls = 0;
let statusSyncCalls = 0;
const quietSyncDeps = Object.assign({}, deps, {
  scheduleDetailSync: () => { detailSyncCalls += 1; },
  scheduleEngineRefresh: () => { engineRefreshCalls += 1; },
  scheduleStatusSync: () => { statusSyncCalls += 1; },
});
context.window.SerapiEngineEvents.create(quietSyncDeps).init();
context.handler({ type: 'rows-updated', data: { source: 'dom-status', rowIds: ['7'] } });
assert.strictEqual(detailSyncCalls, 0, 'dom-status rows-updated must not schedule a detail reload');
assert.strictEqual(engineRefreshCalls, 0, 'dom-status rows-updated must not schedule a full workspace refresh');
assert.ok(statusSyncCalls > 0, 'status-only notification still refreshes status');
context.handler({ type: 'rows-updated', data: { source: 'row-refresh', rowIds: ['7'] } });
assert.strictEqual(detailSyncCalls, 0, 'row-refresh status-only notification must not schedule detail');
assert.strictEqual(engineRefreshCalls, 0, 'row-refresh status-only notification must not schedule a full refresh');
context.handler({ type: 'rows-updated', data: { source: 'rows-api' } });
assert.strictEqual(detailSyncCalls, 1, 'non-status rows-updated keeps the existing detail sync path');
assert.strictEqual(engineRefreshCalls, 1, 'non-status rows-updated keeps the existing workspace refresh path');
// E386: Engine active-row changes during verification are not content changes
// for the workspace editor; detail/full refresh would rebuild the auto-advanced
// row and reset the caret while the user is typing.
const statusBeforeRowChanged = statusSyncCalls;
context.handler({ type: 'row-changed', data: { editor: 'new', key: 'new|row-7' } });
assert.strictEqual(detailSyncCalls, 1, 'row-changed must not schedule a detail reload');
assert.strictEqual(engineRefreshCalls, 1, 'row-changed must not schedule a full workspace refresh');
assert.ok(statusSyncCalls > statusBeforeRowChanged, 'row-changed still keeps status sync alive');

let editedRenders = 0;
let targetState = { textContent: '' };
const ackSeg = { no: 7, key: 'row-7', status: 'edited' };
const quietAckApi = context.window.SerapiEngineEvents.create(Object.assign({}, deps, {
  getSegments: () => [ackSeg], getState: () => ({ current: 0 }),
  renderEditor: () => { editedRenders += 1; },
  renderSegmentList: noop,
  targetStateText: (seg) => seg.status === 'confirmed' ? '已确认' : seg.status,
  $: (selector) => selector === '#targetState' ? targetState : { textContent: '' },
  statusAuthority: { get: () => null, begin: () => ({}), clear: noop },
}));
quietAckApi.init();
context.handler({ type: 'row-action-result', data: { ok: true, rowNo: 7, mappedStatus: 'confirmed' } });
assert.strictEqual(ackSeg.status, 'confirmed');
assert.strictEqual(editedRenders, 0, 'a status ack must not rebuild the target editor');
assert.strictEqual(targetState.textContent, '已确认', 'the status header is updated without a full editor render');

// E334: late action acks are correlated by rowId/request token and never
// clear a draft that belongs to newer user input.
let c = ackHarness('edited', null);
c.cleared.length = 0;
c.fire('confirmed', { rowId: 'different-row', action: 'confirm', requestId: 'confirm:0:row-7:1' });
assert.strictEqual(c.seg.status, 'edited', 'rowId mismatch must be ignored even at same rowNo');
c = ackHarness('edited', null);
c.seg._confirmRequestId = 'confirm:0:row-7:1';
c.fire('confirmed', { rowId: 'row-7', action: 'confirm', requestId: 'confirm:1:row-7:2' });
assert.strictEqual(c.seg.status, 'edited', 'a request token from another document/attempt must be ignored');
c = ackHarness('edited', null);
c.seg._dirty = true; c.seg._userEdited = true; c.seg._confirmRequestId = 'confirm:0:row-7:1';
c.fire('confirmed', { rowId: 'row-7', action: 'confirm', requestId: 'confirm:0:row-7:1' });
assert.strictEqual(c.seg.status, 'edited', 'a late ack cannot overwrite a row that has newer unsaved input');
assert.strictEqual(c.seg._dirty, true);
assert.deepStrictEqual(c.cleared, [], 'late ack cannot clear the newer draft');
c = ackHarness('edited', null);
c.seg._confirmRequestId = 'confirm:0:row-7:1';
c.fire('confirmed', { rowId: 'row-7', action: 'confirm', requestId: 'confirm:0:row-7:1' });
assert.strictEqual(c.seg.status, 'confirmed', 'matching token ack still applies');
assert.deepStrictEqual(c.cleared, ['row-7'], 'clean matching ack clears the draft as before');
assert.strictEqual(c.seg._confirmRequestId, undefined);

console.log('ENGINE_EVENTS_TEST: PASS');
