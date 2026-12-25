// G4: non-authoritative status reads cannot overwrite an active row operation.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Map, Set,
  setTimeout, clearTimeout,
};
context.window = context;
context.document = { querySelector: () => null };
vm.createContext(context);
for (const name of ['status-authority.js', 'status-sync.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8'), context);
}

function deferred() {
  let resolve;
  const promise = new Promise((resolvePromise) => { resolve = resolvePromise; });
  return { promise, resolve };
}

function setup(options = {}) {
  let now = 1000;
  const authority = context.window.SerapiStatusAuthority.create({ now: () => now });
  const seg = { no: 1, key: 'row-a', status: 'confirmed' };
  const reads = options.reads || null;
  const host = options.host || {
    async invokeEngineApi(method) {
      if (reads) return reads.promise;
      if (method === 'rowStatuses') return { ok: true, value: { ok: true, rows: [{ rowId: 'row-a', status: 'edited' }] } };
      if (method === 'listRows') return { ok: true, value: { ok: true, rows: [{ rowNo: 1, status: 'edited' }] } };
      throw new Error(`unexpected method: ${method}`);
    },
  };
  const notes = [];
  const ctx = {
    segments: options.segments || [seg], state: { current: 0 }, filterIsActive: false,
    workspaceSource: 'engine-listRows',
    statusVerifyInFlight: new Set(), statusVerifyTimers: new Map(),
    statusDowngradeAllowed: new Set(), documentGeneration: 0,
    statusSyncInFlight: false, statusRefreshSeq: 0,
  };
  const api = context.window.SerapiStatusSync.create({
    window: { serapiHost: host, document: context.document },
    ctx,
    statusAuthority: authority,
    segmentRowId: () => 'row-a',
    statusRank: (status) => ({ edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 }[status] || 0),
    noteFilterStatusChange: (no, status) => notes.push([no, status]),
    renderSegmentList() {},
    targetStateText: (current) => current.status,
    statusLabel: (status) => status,
    $: () => ({ textContent: '' }),
    canUseFreshStatuses: async () => true,
  });
  return {
    authority, api, seg, notes, ctx, host,
    advance(ms) { now += ms; },
  };
}

(async () => {
  // The source, not a higher/lower status rank, decides whether projection is allowed.
  let env = setup();
  let operation = env.authority.begin('row-a', 'confirmed', 20000, 'confirm');
  assert.strictEqual(env.authority.classify('ack'), 'authoritative');
  assert.strictEqual(env.authority.classify('readback'), 'authoritative');
  assert.strictEqual(env.authority.classify('user-action'), 'authoritative');
  for (const source of ['rowStatuses', 'listRows', 'refreshRowCacheByRow', 'status-event', 'bulk-reconciliation', 'filter-status']) {
    assert.strictEqual(env.authority.canProject({ key: 'row-a', status: 'reviewer2', source }), false);
    assert.strictEqual(env.authority.canProject({ key: 'row-a', status: 'edited', source }), false);
  }
  assert.strictEqual(env.authority.canProject({ key: 'row-a', status: 'confirmed', source: 'ack' }), true);
  assert.strictEqual(env.authority.canProject({ key: '', status: 'confirmed', source: 'filter-status' }), true,
    'keyless virtual rows cannot have a keyed pending operation');

  // Save operations receive the same protection as confirm operations.
  env = setup();
  operation = env.authority.begin('row-a', 'confirmed', 12000, 'save');
  assert.strictEqual(env.api.applyEventStatus(env.seg, 'edited', 'rowStatuses'), false);
  assert.strictEqual(env.seg.status, 'confirmed');
  assert.strictEqual(env.api.applyVerifiedStatus(env.seg, 'edited', 'ack'), true);
  assert.strictEqual(env.seg.status, 'edited');

  // A pending created after verification started still invalidates the old reads.
  const reads = deferred();
  env = setup({ reads });
  const verifying = env.api.verifyStatusWithTwoSources('row-a', 'confirmed');
  await Promise.resolve();
  env.authority.begin('row-a', 'confirmed', 20000, 'confirm');
  reads.resolve({ ok: true, value: { rows: [{ rowId: 'row-a', rowNo: 1, status: 'edited' }] } });
  await verifying;
  assert.strictEqual(env.seg.status, 'confirmed');
  assert.deepStrictEqual(env.notes, []);

  // Expiry re-enables observations; an old operation cannot clear a newer one.
  env = setup();
  const oldOperation = env.authority.begin('row-a', 'confirmed', 1000, 'save');
  env.advance(1001);
  assert.strictEqual(env.authority.canProject({ key: 'row-a', status: 'edited', source: 'listRows' }), true);
  const newOperation = env.authority.begin('row-a', 'confirmed', 1000, 'confirm');
  env.authority.clear('row-a', oldOperation);
  assert.strictEqual(env.authority.get('row-a'), newOperation);
  env.authority.clear('row-a', newOperation);
  assert.strictEqual(env.authority.get('row-a'), null);

  // E285：begin 不缩短既有保护窗（ack 的 5s 曾截断确认的 20s，窗满瞬间
  // memoQ listRows 里的旧 edited 投影打回已确认行）。
  env = setup();
  const longPin = env.authority.begin('row-a', 'confirmed', 20000, 'confirm');
  const shortPin = env.authority.begin('row-a', 'reviewer2', 5000, 'row-action-ack');
  assert.strictEqual(env.authority.get('row-a'), longPin,
    'a shorter ack pin must not replace a longer pending window');
  env.advance(6000);
  assert.strictEqual(env.authority.get('row-a'), longPin,
    'the original confirm window must survive past the ack window');
  env.advance(15000);
  assert.strictEqual(env.authority.get('row-a'), null);
  // 更长的窗正常替换。
  const longerPin = env.authority.begin('row-a', 'reviewer2', 30000, 'row-action-ack');
  assert.strictEqual(env.authority.get('row-a'), longerPin);

  // Status read/async state belongs to one document generation. A slow old
  // document's rowStatuses response must not be matched by rowId onto the new
  // document's rows after a switch (R2 leaking onto TR/edited rows).
  let calls = 0;
  let resolveOld;
  const oldRead = new Promise((resolve) => { resolveOld = resolve; });
  const scopedHost = {
    sidecar: {},
    async invokeEngineApi(method) {
      if (method === 'rowStatuses') {
        calls += 1;
        if (calls === 1) return oldRead;
        return { ok: true, value: { ok: true, rows: [{ rowId: 'row-a', status: 'edited' }] } };
      }
      throw new Error(`unexpected method: ${method}`);
    },
  };
  const oldSeg = { no: 1, key: 'row-a', status: 'reviewer2' };
  env = setup({ host: scopedHost, segments: [oldSeg] });
  const oldRefresh = env.api.refreshVisibleStatuses();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.strictEqual(calls, 1, 'old-document status read is in flight');
  const newSeg = { no: 1, key: 'row-a', status: 'edited' };
  env.ctx.documentGeneration = 2;
  env.ctx.segments = [newSeg];
  resolveOld({ ok: true, value: { ok: true, rows: [{ rowId: 'row-a', status: 'reviewer2' }] } });
  await oldRefresh;
  assert.strictEqual(newSeg.status, 'edited', 'old-document R2 response must not leak into the new document');

  // A new-document refresh must be allowed to start while the old ticket is
  // still pending; the old finally must not clear the new in-flight flag.
  calls = 0;
  let resolveOld2;
  const oldRead2 = new Promise((resolve) => { resolveOld2 = resolve; });
  const scopedHost2 = {
    sidecar: {},
    async invokeEngineApi(method) {
      if (method === 'rowStatuses') {
        calls += 1;
        if (calls === 1) return oldRead2;
        return { ok: true, value: { ok: true, rows: [{ rowId: 'row-a', status: 'edited' }] } };
      }
      throw new Error(`unexpected method: ${method}`);
    },
  };
  env = setup({ host: scopedHost2, segments: [{ no: 1, key: 'row-a', status: 'reviewer2' }] });
  const oldRefresh2 = env.api.refreshVisibleStatuses();
  await new Promise((resolve) => setTimeout(resolve, 0));
  env.ctx.documentGeneration = 3;
  const newSeg2 = { no: 1, key: 'row-a', status: 'reviewer2' };
  env.ctx.segments = [newSeg2];
  env.ctx.statusDowngradeAllowed.add('row-a');
  const newRefresh2 = env.api.refreshVisibleStatuses();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.strictEqual(calls, 2, 'new-document status read starts without waiting for the old request');
  resolveOld2({ ok: true, value: { ok: true, rows: [{ rowId: 'row-a', status: 'reviewer2' }] } });
  await Promise.all([oldRefresh2, newRefresh2]);
  assert.strictEqual(newSeg2.status, 'edited');
  assert.strictEqual(env.ctx.statusSyncInFlight, false, 'old completion must not clear the new ticket');

  // E313: after Ctrl+S on a confirmed row, the local save path forces a new
  // read even while a stale pre-save poll is in flight; that poll cannot win.
  calls = 0;
  let resolveOld3;
  const oldRead3 = new Promise((resolve) => { resolveOld3 = resolve; });
  const scopedHost3 = {
    sidecar: {},
    async invokeEngineApi(method) {
      if (method === 'rowStatuses') {
        calls += 1;
        if (calls === 1) return oldRead3;
        return { ok: true, value: { ok: true, rows: [{ rowId: 'row-a', status: 'edited' }] } };
      }
      throw new Error(`unexpected method: ${method}`);
    },
  };
  env = setup({ host: scopedHost3 });
  env.ctx.statusDowngradeAllowed.add('row-a');
  const firstPoll = env.api.refreshVisibleStatuses();
  await new Promise((resolve) => setTimeout(resolve, 0));
  const forcedRefresh = env.api.refreshVisibleStatuses(true);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.strictEqual(calls, 2, 'forced post-save status refresh bypasses an in-flight stale poll');
  resolveOld3({ ok: true, value: { ok: true, rows: [{ rowId: 'row-a', status: 'confirmed' }] } });
  await Promise.all([firstPoll, forcedRefresh]);
  assert.strictEqual(env.seg.status, 'edited', 'fresh read after save wins over the pre-save response');
  assert.strictEqual(env.ctx.statusSyncInFlight, false);

  // A blocked downgrade schedules one delayed two-source verification per row;
  // firing the timer runs the real readback path and cleans up the timer map.
  {
    env = setup();
    const realSetTimeout = context.setTimeout;
    const pendingTimers = [];
    context.setTimeout = (fn, ms) => {
      pendingTimers.push({ fn, ms });
      return { fakeTimer: pendingTimers.length };
    };
    try {
      env.api.scheduleStatusVerification(env.seg);
      assert.strictEqual(pendingTimers.length, 1,
        'a confirmed row schedules one verification timer');
      assert.strictEqual(pendingTimers[0].ms, 2400,
        'verification waits for the delayed readback window before checking two sources');
      const firstTimer = env.ctx.statusVerifyTimers.get('row-a');
      assert.ok(firstTimer, 'the scheduled timer is tracked in statusVerifyTimers');
      env.api.scheduleStatusVerification(env.seg);
      assert.strictEqual(pendingTimers.length, 1,
        'a duplicate schedule for the same row does not stack timers');
      assert.strictEqual(env.ctx.statusVerifyTimers.get('row-a'), firstTimer);
      pendingTimers[0].fn();
      await new Promise((resolve) => realSetTimeout(resolve, 25));
      assert.strictEqual(env.seg.status, 'edited',
        'the timer callback runs verifyStatusWithTwoSources and applies two-source agreement');
      assert.strictEqual(env.ctx.statusVerifyTimers.has('row-a'), false,
        'the fired timer is removed from the timer map');
      assert.ok(env.notes.some(([no, status]) => no === 1 && status === 'edited'),
        'the verified downgrade notifies the filter status cache');
    } finally {
      context.setTimeout = realSetTimeout;
    }
  }

  console.log('STATUS_AUTHORITY_TEST: PASS (G4 pending projection gate)');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
