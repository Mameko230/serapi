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
  // --- Stale document total: a real target beyond the known total is accepted.
  // The probe must ask for target-1 (not [0,1]) so the bridge can advance past
  // the stale 100-row/initial total and prove the row exists.
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  function makeJumpHarness(options) {
    const opts = options || {};
    let total = opts.total === undefined ? 3 : opts.total;
    let busyFlag = false;
    let lockTargetValue = 0;
    let lockUntilValue = 0;
    const recordedCalls = [];
    const hostCalls = [];
    const stateRef = { current: 0 };
    const segs = (opts.segments || [{ no: 1 }, { no: 2 }, { no: 3 }]).map((seg) => Object.assign({}, seg));
    context.serapiHost = {
      invokeEngineApi: async (name, args) => {
        hostCalls.push([name, Array.isArray(args) ? args.slice() : args]);
        if (opts.invoke) return opts.invoke(name, args);
        return { ok: true, value: { ok: true } };
      },
      sidecar: {
        call: async (name, payload) => {
          hostCalls.push(['sidecar', name]);
          if (opts.sidecar) return opts.sidecar(name, payload);
          return { ok: true, result: { ok: true } };
        },
      },
    };
    const jumpApi = context.window.SerapiJumpDialog.create({
      document: { querySelector: (sel) => els.get(sel) || null },
      window: context,
      getSegments: () => segs,
      getState: () => stateRef,
      getDocumentRowTotal: () => total,
      setDocumentRowTotal: (value) => {
        total = Number(value) || 0;
        recordedCalls.push(['total', total]);
      },
      getJumpBusy: () => busyFlag,
      setJumpBusy: (value) => {
        busyFlag = !!value;
        recordedCalls.push(['busy', !!value]);
      },
      getJumpLockTarget: () => lockTargetValue,
      setJumpLockTarget: (value) => { lockTargetValue = Number(value) || 0; },
      getJumpLockUntil: () => lockUntilValue,
      setJumpLockUntil: (value) => { lockUntilValue = value; },
      bumpWorkspaceEpoch: () => recordedCalls.push(['epoch']),
      setEngineRefreshQuietUntil: () => {},
      getFilterIsActive: () => false,
      getFilterHits: () => [],
      getVirtualRowsEnabled: () => false,
      enableVirtualRows: () => recordedCalls.push(['virtual']),
      selectSegment: (target) => {
        recordedCalls.push(['select', Number(target)]);
        const index = segs.findIndex((seg) => Number(seg.no) === Number(target));
        if (index >= 0) stateRef.current = index;
      },
      renderSegmentList: () => {},
      renderEditor: () => {},
      loadSegmentDetail: () => {},
      revealSegmentInList: () => {},
      loadVirtualBlock: async () => {},
      applySegmentWindow: async () => {},
      applySnapshot: (snapshot) => recordedCalls.push(['snapshot', snapshot && snapshot.segments && snapshot.segments.length]),
      updateDataSource: () => recordedCalls.push(['data']),
      refreshWorkspaceFromEngine: async () => {},
      toast: (msg) => recordedCalls.push(['toast', String(msg)]),
    });
    return {
      api: jumpApi, state: stateRef, segs, calls: recordedCalls, hostCalls,
      isBusy: () => busyFlag, total: () => total,
    };
  }

  const staleHarness = makeJumpHarness({
    total: 3,
    segments: [
      { no: 1, key: 'k1' }, { no: 2, key: 'k2' }, { no: 3, key: 'k3' },
      { no: 4, key: 'k4' }, { no: 5, key: 'k5' },
    ],
    invoke: async (name) => {
      if (name === 'windowRows') return { ok: true, value: { ok: true, total: 10, rows: [{ rowNo: 5 }] } };
      if (name === 'jumpToRows') return { ok: true, value: { ok: true, total: 10, rows: [{ rowNo: 5, key: 'k5' }] } };
      return { ok: true, value: { ok: true } };
    },
    sidecar: async (name) => {
      assert.strictEqual(name, 'workspace.normalize');
      return { ok: true, result: { ok: true, segments: [{ no: 5, key: 'k5' }] } };
    },
  });
  els.get('#jumpInput').value = '5';
  await staleHarness.api.perform();
  assert.ok(staleHarness.hostCalls.some(([name, args]) => name === 'windowRows'
    && Array.isArray(args) && Number(args[0]) === 4 && Number(args[1]) === 1),
  'a target beyond the stale total probes the requested position (target-1) instead of [0,1]');
  assert.ok(staleHarness.calls.some(([kind, value]) => kind === 'total' && value === 5),
    'a proven target raises the document total to at least that target');
  assert.ok(!staleHarness.calls.some(([kind, value]) => kind === 'toast'
    && String(value).includes('文档中没有第 5 段')),
  'a real target must not be rejected against the stale document total');
  assert.ok(staleHarness.calls.some(([kind, value]) => kind === 'select' && value === 5),
    'the real target beyond the stale total is selected');
  assert.strictEqual(staleHarness.state.current, 4);
  assert.ok(staleHarness.hostCalls.some(([name, args]) => name === 'jumpToRows' && Number(args[0]) === 5));
  assert.strictEqual(staleHarness.isBusy(), false, 'busy is released after a successful jump');
  assert.strictEqual(staleHarness.total(), 10, 'the atomic jump response can expand the total further');

  // --- Timeout: never-resolving Engine calls must not hang the jump or busy flag.
  const realSetTimeout = context.setTimeout;
  const realClearTimeout = context.clearTimeout;
  const pendingTimers = [];
  let fakeTimerSeq = 0;
  context.setTimeout = (fn, ms) => {
    const id = ++fakeTimerSeq;
    pendingTimers.push({ id, ms: Number(ms), fn });
    return id;
  };
  context.clearTimeout = (id) => {
    const index = pendingTimers.findIndex((timer) => timer.id === id);
    if (index >= 0) pendingTimers.splice(index, 1);
  };
  try {
    const timeoutHarness = makeJumpHarness({
      total: 3,
      segments: [{ no: 1, key: 'k1' }, { no: 2, key: 'k2' }, { no: 3, key: 'k3' }],
      invoke: () => new Promise(() => {}),
    });
    els.get('#jumpInput').value = '2';
    const running = timeoutHarness.api.perform();
    await tick();
    assert.strictEqual(timeoutHarness.isBusy(), true,
      'an in-flight jump marks the jump busy so workspace refresh cannot re-enter it');
    assert.ok(pendingTimers.some((timer) => timer.ms === 12000),
      'the atomic jumpToRows request carries a 12s timeout');
    const atomicTimer = pendingTimers.find((timer) => timer.ms === 12000);
    pendingTimers.splice(pendingTimers.indexOf(atomicTimer), 1);
    atomicTimer.fn();
    await tick();
    assert.ok(timeoutHarness.hostCalls.some(([name]) => name === 'jumpToRows'));
    assert.ok(pendingTimers.some((timer) => timer.ms === 8000),
      'after the atomic timeout the legacy jumpToRow fallback also has an 8s timeout');
    assert.strictEqual(timeoutHarness.isBusy(), true, 'busy stays set while the fallback is pending');
    assert.ok(!timeoutHarness.hostCalls.some(([name]) => name === 'activateRow'),
      'a timed-out atomic jump never falls through to row activation');
    const legacyTimer = pendingTimers.find((timer) => timer.ms === 8000);
    pendingTimers.splice(pendingTimers.indexOf(legacyTimer), 1);
    legacyTimer.fn();
    await running;
    await tick();
    assert.strictEqual(timeoutHarness.isBusy(), false,
      'both timeouts end the jump and release the busy flag in finally');
    assert.ok(timeoutHarness.calls.some(([kind, value]) => kind === 'toast'
      && String(value).includes('跳转失败')),
    'a jump that times out reports failure instead of hanging silently');
    assert.strictEqual(timeoutHarness.calls.filter(([kind]) => kind === 'select').length, 0,
      'a timed-out jump selects nothing');
  } finally {
    context.setTimeout = realSetTimeout;
    context.clearTimeout = realClearTimeout;
  }

  // --- While a jump is busy, the workspace refresh path must not re-enter.
  {
    const syncSrc = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'engine-sync.js'), 'utf8');
    const scheduled = [];
    let syncTimer = 1;
    let hostInfoCalls = 0;
    const hostContext = {
      window: {}, console, JSON, URL, Array, String, Object, Number, Math, Promise, Map, Set, Date,
      document: { body: { classList: { contains: () => false } }, querySelector: () => null },
      setTimeout(fn, ms) { scheduled.push({ ms: Number(ms), fn }); return syncTimer++; },
      clearTimeout() {},
    };
    hostContext.window = hostContext;
    hostContext.serapiHost = {
      info: async () => { hostInfoCalls += 1; return { engineUrl: '' }; },
      invokeEngineApi: async () => ({ ok: true, value: { ok: true, rows: [], total: 0 } }),
      sidecar: {},
    };
    const base = {
      document: hostContext.document, window: hostContext, $: () => ({ textContent: '' }),
      state: { current: 0 }, PERF_ON: false, perfAdd: () => {},
      getEngineRefreshInFlight: () => false, setEngineRefreshInFlight: () => {},
      getJumpBusy: () => true,
      getEngineRefreshTimer: () => 0, setEngineRefreshTimer: () => {},
      getEngineRefreshQuietUntil: () => 0, setEngineRefreshQuietUntil: () => {},
      getEngineRefreshTries: () => 0, setEngineRefreshTries: () => {},
      getEngineDataPollTimer: () => 0, setEngineDataPollTimer: () => {},
      getCurrentDocumentUrl: () => '', setCurrentDocumentUrl: () => {},
      getDocumentRowTotal: () => 0, setDocumentRowTotal: () => {},
      getLastRowsSignature: () => '', setLastRowsSignature: () => {},
    };
    const deps = new Proxy(base, {
      get(target, property) {
        if (Object.prototype.hasOwnProperty.call(target, property)) return target[property];
        return () => {};
      },
    });
    vm.createContext(hostContext);
    vm.runInContext(syncSrc, hostContext);
    const syncApi = hostContext.window.SerapiEngineSync.create(deps);
    const result = await syncApi.refreshWorkspaceFromEngine();
    assert.strictEqual(result, false,
      'a workspace refresh is refused while the jump busy flag is set (cannot re-enter the jump)');
    assert.strictEqual(hostInfoCalls, 0, 'the refused refresh does not read the Engine host state');
    assert.ok(scheduled.some((timer) => timer.ms === 120),
      'the refused refresh is retried shortly after the jump instead of being lost');
  }

  console.log('JUMP_DIALOG_TEST: PASS');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
