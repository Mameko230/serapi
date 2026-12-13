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
console.log('ENGINE_EVENTS_TEST: PASS');
