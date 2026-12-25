// Jump dialog: popover state and target selection.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, setTimeout, clearTimeout };
context.window = context;
// withTimeout() leaves its race timer pending after a fast reply; long guard
// timers must not hold the test process open for 8-12s.
const nodeSetTimeout = setTimeout;
context.setTimeout = (fn, ms) => {
  const timer = nodeSetTimeout(fn, ms);
  if (Number(ms) >= 5000 && timer.unref) timer.unref();
  return timer;
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'jump-dialog.js'), 'utf8'), context);

const els = new Map();
const popover = { hidden: true };
const presets = { innerHTML: '', querySelectorAll: () => [] };
els.set('#jumpPopover', popover);
els.set('#jumpInput', { value: '', focus() {}, select() {} });
els.set('#jumpCurrent', { textContent: '' });
els.set('#jumpTotal', { textContent: '' });
els.set('#jumpTotalInline', { textContent: '' });
els.set('#jumpPresets', presets);
const calls = [];
let lockTarget = 0;
let lockUntil = 0;
let busy = false;
let blocked = false;
const segments = [{ no: 1 }, { no: 2 }, { no: 3 }];
const state = { current: 0 };
const api = context.window.SerapiJumpDialog.create({
  document: { querySelector: (sel) => els.get(sel) || null },
  window: {},
  getSegments: () => segments,
  getState: () => state,
  getDocumentRowTotal: () => 0,
  setDocumentRowTotal: (value) => calls.push(['rows', value]),
  getJumpBusy: () => busy,
  setJumpBusy: (value) => { busy = value; },
  getJumpLockTarget: () => lockTarget,
  setJumpLockTarget: (value) => { lockTarget = value; },
  getJumpLockUntil: () => lockUntil,
  setJumpLockUntil: (value) => { lockUntil = value; },
  bumpWorkspaceEpoch: () => calls.push(['epoch']),
  setEngineRefreshQuietUntil: () => {},
  getFilterIsActive: () => false,
  getFilterHits: () => [],
  getVirtualRowsEnabled: () => false,
  enableVirtualRows: () => calls.push(['virtual']),
  selectSegment: (target) => { calls.push(['select', target]); return blocked ? false : undefined; },
  renderSegmentList: () => calls.push(['list']),
  renderEditor: () => calls.push(['editor']),
  loadSegmentDetail: () => calls.push(['detail']),
  revealSegmentInList: () => calls.push(['reveal']),
  loadVirtualBlock: async () => {},
  applySnapshot: () => {},
  updateDataSource: () => {},
  refreshWorkspaceFromEngine: async () => {},
  toast: (msg) => calls.push(['toast', msg]),
});
api.open();
assert.strictEqual(popover.hidden, false);
assert.strictEqual(els.get('#jumpCurrent').textContent, '1');
assert.strictEqual(els.get('#jumpTotal').textContent, '3');
assert.ok(api.selectTarget(2));
assert.strictEqual(state.current, 1);
assert.strictEqual(lockTarget, 2);
assert.ok(calls.some((c) => c[0] === 'select' && c[1] === 2));
assert.ok(calls.some((c) => c[0] === 'reveal'));
state.current = 0;
lockTarget = 0;
lockUntil = 0;
blocked = true;
const beforeBlocked = calls.length;
assert.strictEqual(api.selectTarget(2), false, 'a selection rejected by the switch gate must not jump');
assert.strictEqual(state.current, 0, 'jump fallback must not bypass the segment-select gate');
assert.strictEqual(lockTarget, 0, 'a rejected jump must release its lock target');
assert.strictEqual(lockUntil, 0, 'a rejected jump must release its lock window');
assert.ok(!calls.slice(beforeBlocked).some((c) => c[0] === 'list' || c[0] === 'editor'
  || c[0] === 'detail' || c[0] === 'reveal'), JSON.stringify(calls.slice(beforeBlocked)));
blocked = false;
api.close();
assert.strictEqual(popover.hidden, true);
(async () => {
  // Jump beyond the known document total must probe the real total and reject,
  // not fabricate a virtual row (real-machine: 2150 rows accepted 2233).
  const rowsSet = [];
  const events = [];
  let selected = 0;
  context.serapiHost = {
    invokeEngineApi: async (name) => {
      if (name === 'windowRows') {
        return { ok: true, value: { ok: true, total: 3, rows: [{ rowNo: 1 }] } };
      }
      return { ok: true, value: { ok: true } };
    },
  };
  const api2 = context.window.SerapiJumpDialog.create({
    document: { querySelector: (sel) => els.get(sel) || null },
    window: context,
    getSegments: () => segments,
    getState: () => state,
    getDocumentRowTotal: () => 3,
    setDocumentRowTotal: (value) => rowsSet.push(value),
    getJumpBusy: () => busy,
    setJumpBusy: (value) => { busy = value; },
    getJumpLockTarget: () => lockTarget,
    setJumpLockTarget: (value) => { lockTarget = value; },
    getJumpLockUntil: () => lockUntil,
    setJumpLockUntil: (value) => { lockUntil = value; },
    bumpWorkspaceEpoch: () => {},
    setEngineRefreshQuietUntil: () => {},
    getFilterIsActive: () => false,
    getFilterHits: () => [],
    getVirtualRowsEnabled: () => false,
    enableVirtualRows: () => events.push('virtual'),
    selectSegment: () => { selected += 1; },
    renderSegmentList: () => {},
    renderEditor: () => {},
    loadSegmentDetail: () => {},
    revealSegmentInList: () => {},
    loadVirtualBlock: async () => {},
    applySnapshot: () => {},
    updateDataSource: () => {},
    refreshWorkspaceFromEngine: async () => {},
    toast: (msg) => events.push(String(msg)),
  });
  els.get('#jumpInput').value = '4';
  await api2.perform();
  assert.ok(events.some((msg) => msg.includes('文档中没有第 4 段')), JSON.stringify(events));
  assert.strictEqual(selected, 0, 'out-of-range target is not selected');
  assert.ok(!rowsSet.includes(4), 'a missing target must not inflate the document total');

  // Explicit jump contrast: the atomic jumpToRows path selects without
  // activating the Engine row, while the legacy jumpToRow fallback keeps Engine
  // activation available for an explicit jump.
  const jumpState = { current: 0 };
  const recorded = [];
  const jumpCalls = [];
  let jumpMode = 'fallback';
  let jumpBusy = false;
  let jumpLockTarget = 0;
  let jumpLockUntil = 0;
  context.serapiHost = {
    invokeEngineApi: async (name, args) => {
      jumpCalls.push([name, Array.isArray(args) ? args.slice() : args]);
      if (name === 'jumpToRows') {
        return jumpMode === 'atomic'
          ? { ok: true, value: { ok: true, total: 3, rows: [{ rowNo: 2, key: 'row-2' }] } }
          : { ok: false, value: { ok: false } };
      }
      if (name === 'jumpToRow') return { ok: true, value: { ok: true } };
      if (name === 'activateRow') return { ok: true, value: { ok: true } };
      return { ok: true, value: { ok: true } };
    },
    sidecar: { call: async () => ({ ok: true, result: { ok: true, segments: [{ no: 2, key: 'row-2' }] } }) },
  };
  const api3 = context.window.SerapiJumpDialog.create({
    document: { querySelector: (sel) => els.get(sel) || null },
    window: context,
    getSegments: () => segments,
    getState: () => jumpState,
    getDocumentRowTotal: () => 3,
    setDocumentRowTotal: () => {},
    getJumpBusy: () => jumpBusy,
    setJumpBusy: (value) => { jumpBusy = value; },
    getJumpLockTarget: () => jumpLockTarget,
    setJumpLockTarget: (value) => { jumpLockTarget = value; },
    getJumpLockUntil: () => jumpLockUntil,
    setJumpLockUntil: (value) => { jumpLockUntil = value; },
    bumpWorkspaceEpoch: () => {},
    setEngineRefreshQuietUntil: () => {},
    getFilterIsActive: () => false,
    getFilterHits: () => [],
    getVirtualRowsEnabled: () => false,
    enableVirtualRows: () => {},
    selectSegment: (target) => {
      recorded.push(['select', target]);
      jumpState.current = segments.findIndex((item) => Number(item.no) === Number(target));
    },
    renderSegmentList: () => recorded.push(['list']),
    renderEditor: () => recorded.push(['editor']),
    loadSegmentDetail: () => recorded.push(['detail']),
    revealSegmentInList: () => recorded.push(['reveal']),
    loadVirtualBlock: async () => {},
    applySnapshot: () => recorded.push(['snapshot']),
    updateDataSource: () => recorded.push(['data']),
    refreshWorkspaceFromEngine: async () => { recorded.push(['refresh']); },
    toast: (msg) => recorded.push(['toast', String(msg)]),
  });
  els.get('#jumpInput').value = '2';
  await api3.perform();
  const fallbackActivate = jumpCalls.filter(([name, args]) => (
    name === 'activateRow' && Array.isArray(args) && Number(args[0]) === 2
  ));
  assert.strictEqual(fallbackActivate.length, 1,
    'an explicit jump through the legacy jumpToRow fallback activates the target Engine row');
  assert.ok(jumpCalls.some(([name]) => name === 'jumpToRow'), 'the legacy jump API was used');
  assert.ok(recorded.some(([kind, value]) => kind === 'select' && value === 2),
    'the explicit jump selected the target segment');
  assert.ok(recorded.some(([kind, value]) => kind === 'toast' && String(value).includes('已定位到第 2 段')),
    JSON.stringify(recorded));

  // Atomic jumpToRows success: select the row without ever calling activateRow.
  jumpCalls.length = 0;
  recorded.length = 0;
  jumpState.current = 0;
  jumpLockTarget = 0;
  jumpLockUntil = 0;
  jumpMode = 'atomic';
  els.get('#jumpInput').value = '2';
  await api3.perform();
  assert.ok(jumpCalls.some(([name, args]) => name === 'jumpToRows' && Number(args[0]) === 2),
    'the explicit jump used the atomic jumpToRows API');
  assert.strictEqual(jumpCalls.filter(([name]) => name === 'activateRow').length, 0,
    'an explicit jump on the normal jumpToRows path does not activate the Engine row');
  assert.strictEqual(jumpCalls.filter(([name]) => name === 'jumpToRow').length, 0,
    'the legacy single-row jump is not used when jumpToRows succeeds');
  assert.ok(recorded.some(([kind, value]) => kind === 'select' && value === 2),
    'the atomic jump selected the target segment');
  console.log('JUMP_DIALOG_TEST: PASS');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
