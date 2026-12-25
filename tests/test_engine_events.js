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
// The real bridge-health state owner (setBridgeStatus/getBridgeStatus/
// bridgeWriteBlocked) is driven below so the bridge-status route is asserted
// against production state instead of a recording hand-stub.
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'engine-sync.js'), 'utf8'), context);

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
const dispatchedRowIds = [];
const quietSyncDeps = Object.assign({}, deps, {
  scheduleDetailSync: () => { detailSyncCalls += 1; },
  scheduleEngineRefresh: () => { engineRefreshCalls += 1; },
  scheduleStatusSync: () => { statusSyncCalls += 1; },
  scheduleStatusForRowIds: (ids) => { dispatchedRowIds.push(Array.from(ids || [])); },
});
context.window.SerapiEngineEvents.create(quietSyncDeps).init();
context.handler({ type: 'rows-updated', data: { source: 'dom-status', rowIds: ['7'] } });
assert.deepStrictEqual(dispatchedRowIds, [['7']],
  'dom-status rows-updated forwards the changed rowIds to the targeted status refresh');
assert.strictEqual(detailSyncCalls, 0, 'dom-status rows-updated must not schedule a detail reload');
assert.strictEqual(engineRefreshCalls, 0, 'dom-status rows-updated must not schedule a full workspace refresh');
assert.ok(statusSyncCalls > 0, 'status-only notification still refreshes status');
context.handler({ type: 'rows-updated', data: { source: 'row-refresh', rowIds: ['7', '9'] } });
assert.deepStrictEqual(dispatchedRowIds, [['7'], ['7', '9']],
  'row-refresh rows-updated forwards every changed rowId in order');
assert.strictEqual(detailSyncCalls, 0, 'row-refresh status-only notification must not schedule detail');
assert.strictEqual(engineRefreshCalls, 0, 'row-refresh status-only notification must not schedule a full refresh');
context.handler({ type: 'rows-updated', data: { source: 'rows-api' } });
assert.deepStrictEqual(dispatchedRowIds, [['7'], ['7', '9']],
  'a rows-updated event without rowIds does not schedule a targeted row refresh');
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

// Bridge status: the real engine-events handler must feed the workspace
// bridge-health owner, warn and offer a reload button for failed/timeout/
// degraded, normalize an unsupported adapter schema to degraded, and clear
// that UI once a ready handshake arrives. write-back consumes the same health
// state in tests/test_write_flow_guards.js.
function bridgeStatusHarness() {
  const statuses = [];
  const toasts = [];
  const appended = [];
  const buttons = new Map();
  const reloadCalls = [];
  const callsBefore = calls.length;
  context.window.serapiHost.reloadEngine = () => reloadCalls.push(true);
  const document = {
    body: {
      classList: { contains: () => false },
      appendChild: (el) => { appended.push(el); buttons.set(el.id, el); return el; },
    },
    querySelector: () => null,
    getElementById: (id) => buttons.get(id) || null,
    createElement: (tag) => {
      const el = {
        tagName: String(tag).toUpperCase(), id: '', type: '', textContent: '', style: {},
        _listeners: {},
        addEventListener(type, handler) { (this._listeners[type] = this._listeners[type] || []).push(handler); },
        click() { for (const handler of this._listeners.click || []) handler(); },
        remove() { buttons.delete(this.id); this.removed = true; },
      };
      return el;
    },
  };
  const health = context.window.SerapiEngineSync.create({});
  const api = context.window.SerapiEngineEvents.create(Object.assign({}, deps, {
    document,
    setBridgeStatus: (value) => { statuses.push(health.setBridgeStatus(value)); },
    toast: (message) => toasts.push(String(message)),
  }));
  api.init();
  const lastStatus = () => statuses[statuses.length - 1];
  return {
    health, document, statuses, toasts, appended, buttons, reloadCalls, lastStatus,
    fire: (data) => context.handler({ type: 'bridge-status', data }),
    otherCalls: () => calls.length - callsBefore,
  };
}

const bridgeH = bridgeStatusHarness();
const failedBridge = {
  state: 'failed', errorCode: 'module-init-failed', injectId: 'inject-1', buildId: 'build-1', url: null,
};
bridgeH.fire(failedBridge);
assert.strictEqual(bridgeH.statuses.length, 1, 'failed bridge-status reaches setBridgeStatus once');
assert.strictEqual(bridgeH.lastStatus().state, 'failed', 'the workspace health owner records failed');
assert.strictEqual(bridgeH.health.getBridgeStatus().state, 'failed');
assert.strictEqual(bridgeH.health.bridgeWriteBlocked(), true, 'a failed bridge blocks writes in the health owner');
assert.strictEqual(bridgeH.toasts.length, 1, 'a failed bridge warns once');
assert.ok(bridgeH.toasts[0].includes('module-init-failed') && bridgeH.toasts[0].includes('已禁用写操作'),
  'the warning names the bridge error and the disabled writes: ' + bridgeH.toasts[0]);
assert.strictEqual(bridgeH.buttons.get('bridgeReloadBtn').textContent,
  'Reload Engine (bridge not ready: module-init-failed)', 'the reload button names the bounded error code');
assert.strictEqual(bridgeH.appended.length, 1, 'the reload button is created once');
assert.strictEqual(bridgeH.otherCalls(), 0, 'bridge-status must not fall through to route/refresh handlers');
assert.notStrictEqual(bridgeH.statuses[0], failedBridge, 'the handler passes a copy of the event data');
assert.strictEqual(failedBridge.state, 'failed', 'handling bridge-status must not mutate the incoming payload');

bridgeH.buttons.get('bridgeReloadBtn').click();
assert.deepStrictEqual(bridgeH.reloadCalls, [true], 'the reload button asks the host to reload the Engine tab');

const longBridgeCode = 'synthetic-' + 'x'.repeat(80);
bridgeH.fire({ state: 'timeout', errorCode: longBridgeCode });
assert.strictEqual(bridgeH.lastStatus().state, 'timeout', 'timeout is recorded as not ready');
assert.strictEqual(bridgeH.health.bridgeWriteBlocked(), true, 'timeout still blocks writes');
assert.strictEqual(bridgeH.toasts.length, 2, 'timeout warns');
assert.ok(bridgeH.toasts[1].includes(longBridgeCode.slice(0, 48)), 'the warning keeps the bounded error code');
assert.ok(!bridgeH.toasts[1].includes(longBridgeCode), 'the warning does not echo the unbounded error text');
assert.strictEqual(bridgeH.appended.length, 1, 'a second failure reuses the existing reload button');
assert.ok(bridgeH.buttons.get('bridgeReloadBtn').textContent.includes(longBridgeCode.slice(0, 48)),
  'the reload button shows the bounded code');

bridgeH.fire({ state: 'degraded', errorCode: 'engine-reload-required' });
assert.strictEqual(bridgeH.lastStatus().state, 'degraded', 'degraded is recorded as not ready');
assert.strictEqual(bridgeH.health.bridgeWriteBlocked(), true, 'degraded blocks writes');
assert.strictEqual(bridgeH.buttons.has('bridgeReloadBtn'), true, 'degraded keeps the reload action');

const toastsBeforeReady = bridgeH.toasts.length;
bridgeH.fire({ state: 'ready', adapterSchema: 1, injectId: 'inject-2', buildId: 'build-2' });
assert.strictEqual(bridgeH.lastStatus().state, 'ready', 'a ready handshake is recorded');
assert.strictEqual(bridgeH.health.getBridgeStatus().state, 'ready');
assert.strictEqual(bridgeH.health.bridgeWriteBlocked(), false, 'a ready bridge re-enables writes');
assert.strictEqual(bridgeH.toasts.length, toastsBeforeReady, 'a ready bridge must not toast a failure');
assert.strictEqual(bridgeH.buttons.has('bridgeReloadBtn'), false, 'ready removes the reload button');
assert.ok(bridgeH.appended[0].removed, 'the existing button is removed rather than replaced');

const schemaMismatch = { state: 'ready', adapterSchema: 2, errorCode: '' };
bridgeH.fire(schemaMismatch);
assert.strictEqual(bridgeH.lastStatus().state, 'degraded',
  'ready with an unsupported adapter schema is normalized to degraded');
assert.strictEqual(bridgeH.lastStatus().errorCode, 'adapter-schema-unsupported');
assert.strictEqual(bridgeH.health.bridgeWriteBlocked(), true, 'an unsupported schema blocks writes');
assert.strictEqual(bridgeH.buttons.has('bridgeReloadBtn'), true, 'schema mismatch brings the reload action back');
assert.ok(bridgeH.toasts[bridgeH.toasts.length - 1].includes('adapter-schema-unsupported'));
assert.strictEqual(schemaMismatch.state, 'ready', 'normalization must not mutate the incoming event payload');

// Slow partiallyEdited confirm jobs: the bridge accepts the action but the
// native batch row is still reporting 'partiallyEdited'. The workspace must
// keep the optimistic row pending (no failure toast/downgrade/repaint), keep
// the confirm request token for later settlement, and schedule a status retry.
function pendingConfirmHarness() {
  const seg = { no: 7, key: 'row-7', status: 'edited', _confirmRequestId: 'confirm:0:row-7:1' };
  const begun = [];
  const cleared = [];
  const events = [];
  const toasts = [];
  const refreshes = [];
  const statusNote = { textContent: '' };
  const targetState = { textContent: '' };
  const api = context.window.SerapiEngineEvents.create(Object.assign({}, deps, {
    getSegments: () => [seg],
    getState: () => ({ current: 0 }),
    statusAuthority: {
      begin: (key, status, delay, source) => { begun.push([key, status, delay, source]); return {}; },
      clear: (key) => { cleared.push(key); },
      get: () => ({ key: 'row-7', status: 'confirmed', until: Date.now() + 30000 }),
    },
    statusRank: (value) => RANK[value] || 0,
    statusLabel: (value) => value,
    clearDraft: () => {},
    renderSegmentList: () => events.push('renderList'),
    targetStateText: (row) => (row.status === 'confirmed' ? '已确认' : String(row.status)),
    $: (selector) => {
      if (selector === '#statusNote') return statusNote;
      if (selector === '#targetState') return targetState;
      return { textContent: '' };
    },
    toast: (message) => toasts.push(String(message)),
    refreshVisibleStatuses: () => { refreshes.push(true); return Promise.resolve(); },
  }));
  api.init();
  return { seg, begun, cleared, events, toasts, refreshes, statusNote, targetState };
}

const realSetTimeout = context.setTimeout;
const pendingTimers = [];
context.setTimeout = (fn, ms) => { pendingTimers.push({ fn, ms }); return pendingTimers.length; };
let pending;
try {
  pending = pendingConfirmHarness();
  context.handler({
    type: 'row-action-result',
    data: {
      ok: false, pending: true, action: 'confirm', rowNo: 7, rowId: 'row-7',
      requestId: 'confirm:0:row-7:1', status: 'partiallyEdited',
      err: '确认处理中（服务器状态: partiallyEdited）',
    },
  });
  assert.strictEqual(pending.seg.status, 'edited',
    'a still-processing confirm keeps the optimistic row instead of downgrading to failure');
  assert.strictEqual(pending.seg._confirmRequestId, 'confirm:0:row-7:1',
    'the confirm request token is kept for the later settlement');
  assert.deepStrictEqual(pending.begun, [['row-7', 'confirmed', 30000, 'confirm']],
    'a slow confirm re-arms the 30s confirmed protection window');
  assert.deepStrictEqual(pending.cleared, [], 'pending confirm never clears the row draft/protection');
  assert.strictEqual(pending.events.includes('renderList'), false,
    'pending confirm does not repaint/flap the segment list');
  assert.strictEqual(pending.toasts.length, 1, 'pending confirm emits exactly one toast');
  assert.ok(pending.toasts[0].includes('已受理') && pending.toasts[0].includes('仍在处理'),
    'the toast says the request was accepted and is still processing: ' + pending.toasts[0]);
  assert.ok(!pending.toasts.some((message) => message.includes('未生效') || message.includes('失败')),
    'a slow confirm never shows a failure toast: ' + JSON.stringify(pending.toasts));
  assert.ok(pending.statusNote.textContent.includes('确认处理中'),
    'the status note shows the pending-confirm state: ' + pending.statusNote.textContent);
  assert.strictEqual(pending.targetState.textContent, '',
    'pending confirm does not replace the status header with a failure');
  assert.strictEqual(pending.refreshes.length, 0, 'the status refresh is deferred, not fired immediately');
  assert.strictEqual(pendingTimers.length, 1, 'one status retry is scheduled');
  assert.strictEqual(pendingTimers[0].ms, 3000, 'the retry waits for the native job to progress');
  pendingTimers[0].fn();
  assert.strictEqual(pending.refreshes.length, 1, 'the scheduled retry refreshes visible statuses once');
} finally {
  context.setTimeout = realSetTimeout;
}

// Contrast: a real (non-pending) failure still clears the pin and reports.
const failedConfirm = pendingConfirmHarness();
context.handler({
  type: 'row-action-result',
  data: {
    ok: false, action: 'confirm', rowNo: 7, rowId: 'row-7',
    requestId: 'confirm:0:row-7:1', err: 'synthetic confirm failure',
  },
});
assert.strictEqual(failedConfirm.seg._confirmRequestId, undefined,
  'a real confirm failure clears the request token');
assert.deepStrictEqual(failedConfirm.cleared, ['row-7'], 'a real confirm failure clears the protection pin');
assert.ok(failedConfirm.events.includes('renderList'), 'a real confirm failure repaints the list');
assert.ok(failedConfirm.toasts.some((message) => message.includes('确认未生效')
  && message.includes('synthetic confirm failure')), JSON.stringify(failedConfirm.toasts));
assert.strictEqual(failedConfirm.refreshes.length, 1, 'a real confirm failure refreshes statuses immediately');

// engine-document-opened: when the Engine navigates into a document the main
// process emits this route-level event. The workspace must call the global
// handleEngineDocumentOpened auto-load path and NOT run the rows-updated
// status/detail/refresh side effects.
{
  const docOpened = [];
  const sideEffects = {
    status: 0, statusRows: 0, statusLoaded: 0, detail: 0, refresh: 0, meta: 0, tag: 0,
  };
  context.handleEngineDocumentOpened = () => docOpened.push(true);
  const docApi = context.window.SerapiEngineEvents.create(Object.assign({}, deps, {
    scheduleStatusSync: () => { sideEffects.status += 1; },
    scheduleStatusForRowIds: () => { sideEffects.statusRows += 1; },
    scheduleLoadedStatusRefresh: () => { sideEffects.statusLoaded += 1; },
    scheduleDetailSync: () => { sideEffects.detail += 1; },
    scheduleEngineRefresh: () => { sideEffects.refresh += 1; },
    refreshPageMeta: () => { sideEffects.meta += 1; },
    refreshTagProfile: () => { sideEffects.tag += 1; },
  }));
  docApi.init();
  context.handler({ type: 'engine-document-opened' });
  assert.strictEqual(docOpened.length, 1,
    'engine-document-opened invokes the workspace auto-load handler');
  assert.deepStrictEqual(sideEffects, {
    status: 0, statusRows: 0, statusLoaded: 0, detail: 0, refresh: 0, meta: 0, tag: 0,
  }, 'document-opened is a route event, not a rows-updated status/detail/refresh notification');
  context.handler({ type: 'engine-document-opened', data: { extra: 'synthetic' } });
  assert.strictEqual(docOpened.length, 2,
    'every navigation into a document triggers the auto-load path again');
  context.handler(null);
  assert.strictEqual(docOpened.length, 2, 'a null event is ignored');
  delete context.handleEngineDocumentOpened;
}

console.log('ENGINE_EVENTS_TEST: PASS');
