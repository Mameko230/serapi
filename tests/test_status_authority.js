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

// A1-3: Engine dom-status rowIds path, driven through the real status-sync
// module with a fake timer queue and a read-only fake host. The debounce is
// 120ms; only the wanted rowIds are queried; only changed rows are applied;
// a conflict/missing row forces refreshRowCacheByRow(seg.no) and a re-read;
// events arriving while a refresh is in flight are queued (never dropped or
// sent concurrently); a generation switch drops late results and old ids.
async function runDomStatusRowIdsBehavior() {
  const realSetTimeout = context.setTimeout;
  const realClearTimeout = context.clearTimeout;
  const timers = new Map();
  let nextTimer = 1;
  context.setTimeout = (fn, ms) => { const id = nextTimer++; timers.set(id, { fn, ms }); return id; };
  context.clearTimeout = (id) => { timers.delete(id); };
  const realTick = () => new Promise((resolve) => realSetTimeout(resolve, 0));
  const pending = () => Array.from(timers.values()).map((timer) => timer.ms);
  async function fireTimer(ms) {
    const found = Array.from(timers.entries()).filter(([, timer]) => timer.ms === ms);
    assert.ok(found.length, `expected a queued ${ms}ms timer, got ${JSON.stringify(pending())}`);
    const [id, timer] = found[0];
    timers.delete(id);
    timer.fn();
    await realTick();
    await realTick();
  }

  function makeEnv(options) {
    const opts = options || {};
    const segs = opts.segments || [
      { no: 1, key: 'row-a', status: 'edited' },
      { no: 2, key: 'row-b', status: 'edited' },
      { no: 3, key: 'row-c', status: 'edited' },
    ];
    const calls = [];
    const notes = [];
    const patched = [];
    const authority = context.window.SerapiStatusAuthority.create({ now: () => 1000 });
    const ctx = {
      segments: segs, state: { current: 0 }, filterIsActive: false,
      workspaceSource: 'engine-listRows',
      statusVerifyInFlight: new Set(), statusVerifyTimers: new Map(),
      statusDowngradeAllowed: new Set(), documentGeneration: 0,
      statusSyncInFlight: false, statusRefreshSeq: 0,
    };
    const targetState = { textContent: '' };
    const statusNote = { textContent: '' };
    const hostWindow = {
      document: { querySelector: (selector) => { patched.push(selector); return null; } },
      serapiHost: {
        sidecar: {},
        invokeEngineApi: async (name, args) => {
          calls.push([name, args]);
          return opts.host(name, args);
        },
      },
    };
    const api = context.window.SerapiStatusSync.create({
      window: hostWindow,
      ctx,
      statusAuthority: authority,
      segmentRowId: (seg) => String(seg.key),
      statusRank: (status) => ({ edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 }[status] || 0),
      noteFilterStatusChange: (no, status) => notes.push([no, status]),
      renderSegmentList() {},
      targetStateText: (current) => current.status,
      statusLabel: (status) => status,
      $: (selector) => {
        if (selector === '#targetState') return targetState;
        if (selector === '#statusNote') return statusNote;
        return { textContent: '' };
      },
      canUseFreshStatuses: async () => true,
    });
    return { api, segs, ctx, calls, notes, patched, targetState, statusNote };
  }

  try {
    // 1) 120ms debounce, wanted rowIds only, only changed rows applied.
    {
      const statusByNo = { 1: 'reviewer2', 2: 'edited', 3: 'confirmed' };
      const h = makeEnv({
        host: async (name, args) => {
          if (name === 'rowStatuses') {
            return { ok: true, value: { ok: true, rows: args.map((id) => ({
              rowId: id, status: id === 'row-a' ? statusByNo[1] : id === 'row-b' ? statusByNo[2] : statusByNo[3],
            })) } };
          }
          if (name === 'listRows') {
            return { ok: true, value: { ok: true, rows: Object.keys(statusByNo).map((no) => ({
              rowNo: Number(no), status: statusByNo[no],
            })) } };
          }
          return { ok: true, value: { ok: true } };
        },
      });
      h.api.scheduleStatusForRowIds(['row-a']);
      assert.deepStrictEqual(pending(), [120], 'row status events debounce for 120ms');
      assert.strictEqual(h.calls.length, 0, 'no host read happens before the debounce window closes');
      h.api.scheduleStatusForRowIds(['row-b']);
      assert.deepStrictEqual(pending(), [120],
        'a second event inside the window resets the same 120ms debounce timer');
      await fireTimer(120);
      assert.deepStrictEqual(h.calls.map((call) => call[0]), ['rowStatuses', 'listRows'],
        'one targeted refresh reads metaOnly then listRows');
      assert.deepStrictEqual(Array.from(h.calls[0][1]), ['row-a', 'row-b'],
        'only the wanted rowIds are queried (accumulated across the debounce window)');
      assert.strictEqual(h.segs[0].status, 'reviewer2', 'the changed wanted row is applied');
      assert.strictEqual(h.segs[1].status, 'edited', 'a wanted row whose status did not change is untouched');
      assert.strictEqual(h.segs[2].status, 'edited',
        'an unwanted row is not applied even though listRows reports a different status for it');
      assert.deepStrictEqual(h.notes, [[1, 'reviewer2']], 'only the changed row notifies the filter status cache');
      assert.strictEqual(h.patched.length, 1, 'only the changed row is patched in the segment list');
      assert.ok(h.patched[0].includes('data-no="1"'), 'the patched DOM row is the changed one: ' + h.patched[0]);
      assert.strictEqual(h.targetState.textContent, 'reviewer2', 'the current row header follows the applied status');
      assert.strictEqual(h.statusNote.textContent, '第 1 段 · reviewer2');
      assert.deepStrictEqual(pending(), [], 'a settled refresh leaves no retry timer behind');
    }

    // 2) conflict/missing -> refreshRowCacheByRow(seg.no) then re-read.
    {
      let fresh = false;
      const refreshArgs = [];
      const h = makeEnv({
        segments: [
          { no: 1, key: 'row-a', status: 'edited' },
          { no: 2, key: 'row-b', status: 'edited' },
          { no: 3, key: 'row-c', status: 'edited' },
        ],
        host: async (name, args) => {
          if (name === 'rowStatuses') {
            // row-a conflicts with listRows below; row-b is omitted (metaOnly miss).
            return { ok: true, value: { ok: true, rows: [{ rowId: 'row-a', status: 'reviewer2' }] } };
          }
          if (name === 'listRows') {
            if (!fresh) {
              return { ok: true, value: { ok: true, rows: [
                { rowNo: 1, status: 'edited' }, // contradicts metaOnly reviewer2
                // rowNo 2 missing from the window snapshot too
              ] } };
            }
            return { ok: true, value: { ok: true, rows: [
              { rowNo: 1, status: 'reviewer2' }, { rowNo: 2, status: 'confirmed' },
            ] } };
          }
          if (name === 'refreshRowCacheByRow') {
            refreshArgs.push(args);
            fresh = true;
            return { ok: true, value: { ok: true } };
          }
          return { ok: true, value: { ok: true } };
        },
      });
      h.api.scheduleStatusForRowIds(['row-a', 'row-b']);
      await fireTimer(120);
      assert.deepStrictEqual(refreshArgs.map((args) => args[0]), [1, 2],
        'a conflicting and a missing row each force refreshRowCacheByRow(seg.no)');
      assert.deepStrictEqual(h.calls.map((call) => call[0]),
        ['rowStatuses', 'listRows', 'refreshRowCacheByRow', 'refreshRowCacheByRow'],
        'the forced row refreshes happen before any re-read');
      assert.deepStrictEqual(pending(), [280],
        'after forcing the row cache it waits 280ms before the re-read');
      assert.strictEqual(h.segs[0].status, 'edited', 'a conflict is not decided before the forced re-read');
      assert.strictEqual(h.segs[1].status, 'edited', 'a missing row is not decided before the forced re-read');
      assert.deepStrictEqual(h.notes, [], 'no status is projected before the re-read resolves the rows');
      await fireTimer(280);
      assert.strictEqual(h.segs[0].status, 'reviewer2',
        'the re-read resolves the conflicting row from the refreshed row cache');
      assert.strictEqual(h.segs[1].status, 'confirmed',
        'the re-read resolves the missing row from the refreshed row cache');
      assert.strictEqual(h.segs[2].status, 'edited', 'untouched rows stay untouched');
      const after = h.calls.map((call) => call[0]);
      assert.deepStrictEqual(after,
        ['rowStatuses', 'listRows', 'refreshRowCacheByRow', 'refreshRowCacheByRow', 'listRows'],
        'the forced path re-reads listRows exactly once after refreshing both rows');
      assert.ok(after.lastIndexOf('listRows') > after.indexOf('refreshRowCacheByRow'),
        'the re-read happens after the forced single-row refresh');
      assert.deepStrictEqual(h.notes, [[1, 'reviewer2'], [2, 'confirmed']]);
      assert.deepStrictEqual(pending(), []);
    }

    // 3) A second event while a refresh is in flight is queued, not dropped or
    //    sent concurrently; its own refresh starts after the first settles.
    {
      let release;
      const gate = new Promise((resolve) => { release = resolve; });
      const h = makeEnv({
        segments: [
          { no: 1, key: 'row-a', status: 'edited' },
          { no: 2, key: 'row-b', status: 'edited' },
        ],
        host: async (name, args) => {
          if (name === 'rowStatuses') {
            await gate;
            return { ok: true, value: { ok: true, rows: args.includes('row-a')
              ? [{ rowId: 'row-a', status: 'reviewer2' }]
              : [{ rowId: 'row-b', status: 'confirmed' }] } };
          }
          if (name === 'listRows') {
            await gate;
            return { ok: true, value: { ok: true, rows: [
              { rowNo: 1, status: 'reviewer2' }, { rowNo: 2, status: 'confirmed' },
            ] } };
          }
          return { ok: true, value: { ok: true } };
        },
      });
      h.api.scheduleStatusForRowIds(['row-a']);
      await fireTimer(120);
      assert.deepStrictEqual(h.calls.map((call) => call[0]), ['rowStatuses', 'listRows']);
      h.api.scheduleStatusForRowIds(['row-b']);
      assert.deepStrictEqual(pending(), [120], 'the queued event keeps a 120ms retry scheduled');
      await fireTimer(120);
      assert.deepStrictEqual(h.calls.map((call) => call[0]), ['rowStatuses', 'listRows'],
        'while in flight the new rowIds are not sent concurrently');
      assert.deepStrictEqual(pending(), [120], 'the queued event re-arms the drain instead of being dropped');
      assert.strictEqual(h.segs[1].status, 'edited', 'the queued row is not applied by the first flight');
      release();
      await realTick();
      await realTick();
      assert.strictEqual(h.segs[0].status, 'reviewer2', 'the first in-flight refresh still applies its row');
      assert.strictEqual(h.segs[1].status, 'edited', 'the queued row waits for its own refresh');
      await fireTimer(120);
      assert.deepStrictEqual(h.calls.map((call) => call[0]),
        ['rowStatuses', 'listRows', 'rowStatuses', 'listRows'],
        'the queued event starts its own refresh once the first flight has settled');
      assert.deepStrictEqual(Array.from(h.calls[2][1]), ['row-b'],
        'the queued refresh asks only for the newly arrived rowId');
      assert.strictEqual(h.segs[1].status, 'confirmed', 'the queued row applies once its own refresh resolves');
      assert.deepStrictEqual(h.notes, [[1, 'reviewer2'], [2, 'confirmed']]);
      assert.deepStrictEqual(pending(), []);
    }

    // 4) Generation switch drops a late in-flight result.
    {
      let release;
      const gate = new Promise((resolve) => { release = resolve; });
      const h = makeEnv({
        segments: [{ no: 1, key: 'row-a', status: 'edited' }],
        host: async (name) => {
          if (name === 'rowStatuses') {
            await gate;
            return { ok: true, value: { ok: true, rows: [{ rowId: 'row-a', status: 'reviewer2' }] } };
          }
          if (name === 'listRows') {
            await gate;
            return { ok: true, value: { ok: true, rows: [{ rowNo: 1, status: 'reviewer2' }] } };
          }
          return { ok: true, value: { ok: true } };
        },
      });
      h.api.scheduleStatusForRowIds(['row-a']);
      await fireTimer(120);
      assert.strictEqual(h.calls.length, 2, 'the old-document targeted read is in flight');
      h.ctx.documentGeneration = 1;
      const newSeg = { no: 1, key: 'row-a', status: 'edited' };
      h.ctx.segments = [newSeg];
      release();
      await realTick();
      await realTick();
      await realTick();
      assert.strictEqual(newSeg.status, 'edited',
        'a late old-document status result must be dropped after a generation switch');
      assert.deepStrictEqual(h.notes, [], 'the dropped late result does not notify the filter status cache');
    }

    // 5) A pending debounced event from the old generation is discarded.
    {
      const h = makeEnv({
        segments: [{ no: 1, key: 'row-a', status: 'edited' }],
        host: async (name, args) => {
          if (name === 'rowStatuses') {
            return { ok: true, value: { ok: true, rows: args.map((id) => ({
              rowId: id, status: id === 'row-a' ? 'reviewer2' : 'confirmed',
            })) } };
          }
          if (name === 'listRows') {
            return { ok: true, value: { ok: true, rows: [
              { rowNo: 1, status: 'reviewer2' }, { rowNo: 2, status: 'confirmed' },
            ] } };
          }
          return { ok: true, value: { ok: true } };
        },
      });
      h.api.scheduleStatusForRowIds(['row-a']);
      h.ctx.documentGeneration = 1;
      h.ctx.segments = [
        { no: 1, key: 'row-a', status: 'edited' },
        { no: 2, key: 'row-b', status: 'edited' },
      ];
      h.api.scheduleStatusForRowIds(['row-b']);
      await fireTimer(120);
      assert.deepStrictEqual(Array.from(h.calls[0][1]), ['row-b'],
        'a generation switch clears queued rowIds from the previous document');
      assert.strictEqual(h.ctx.segments[0].status, 'edited',
        'an old-generation rowId is not applied to the new document row with the same key');
      assert.strictEqual(h.ctx.segments[1].status, 'confirmed');
      assert.deepStrictEqual(h.notes, [[2, 'confirmed']]);
    }

    // 6) Direct export contract of refreshStatusesForRowIds(rowIds, generation):
    //    it resolves the wanted row, reports whether it changed, and ignores a
    //    caller whose expected generation is no longer current.
    {
      const h = makeEnv({
        segments: [{ no: 1, key: 'row-a', status: 'edited' }],
        host: async (name) => {
          if (name === 'rowStatuses') {
            return { ok: true, value: { ok: true, rows: [{ rowId: 'row-a', status: 'reviewer2' }] } };
          }
          if (name === 'listRows') {
            return { ok: true, value: { ok: true, rows: [{ rowNo: 1, status: 'reviewer2' }] } };
          }
          return { ok: true, value: { ok: true } };
        },
      });
      assert.strictEqual(await h.api.refreshStatusesForRowIds(['row-a'], 0), true,
        'refreshStatusesForRowIds reports an applied change');
      assert.strictEqual(h.segs[0].status, 'reviewer2');
      assert.strictEqual(await h.api.refreshStatusesForRowIds(['row-a'], 0), false,
        'a second identical read reports no change');
      const before = h.calls.length;
      assert.strictEqual(await h.api.refreshStatusesForRowIds(['row-a'], 7), false,
        'a stale expectedGeneration is ignored');
      assert.strictEqual(h.calls.length, before,
        'a stale expectedGeneration does not read or apply anything');
    }
  } finally {
    context.setTimeout = realSetTimeout;
    context.clearTimeout = realClearTimeout;
  }
}

// The two-source verification path (workspace-contract pin
// `refreshRowCacheByRow", [current.no]`) must force one row refresh and re-read
// before deciding a conflict or a missing metaOnly row.
async function runTwoSourceForcedRefreshBehavior() {
  for (const [label, initialMeta, initialList] of [
    ['conflict', 'edited', 'confirmed'],
    ['missing metaOnly row', '', 'confirmed'],
  ]) {
    let refreshed = false;
    const calls = [];
    const host = {
      sidecar: {},
      async invokeEngineApi(method, args) {
        calls.push([method, args]);
        if (method === 'rowStatuses') {
          return { ok: true, value: { ok: true, rows: refreshed
            ? [{ rowId: 'row-a', status: 'edited' }]
            : (initialMeta ? [{ rowId: 'row-a', status: initialMeta }] : []) } };
        }
        if (method === 'listRows') {
          return { ok: true, value: { ok: true, rows: [
            { rowNo: 1, status: refreshed ? 'edited' : initialList },
          ] } };
        }
        if (method === 'refreshRowCacheByRow') {
          refreshed = true;
          return { ok: true, value: { ok: true } };
        }
        throw new Error('unexpected engine api ' + method);
      },
    };
    const env = setup({ host });
    await env.api.verifyStatusWithTwoSources('row-a', 'confirmed');
    const methods = calls.map((call) => call[0]);
    assert.strictEqual(env.seg.status, 'edited',
      label + ': the forced re-read resolves the lower real server status');
    assert.strictEqual(methods.filter((name) => name === 'refreshRowCacheByRow').length, 1,
      label + ': exactly one forced single-row refresh');
    const refreshCall = calls.find((call) => call[0] === 'refreshRowCacheByRow');
    assert.deepStrictEqual(Array.from(refreshCall[1]), [1],
      label + ': the forced refresh addresses the row number, not a rowId');
    assert.ok(methods.lastIndexOf('listRows') > methods.indexOf('refreshRowCacheByRow'),
      label + ': the re-read happens after the forced refresh');
    assert.strictEqual(methods.filter((name) => name === 'rowStatuses').length, 2,
      label + ': the conflicting/missing read is repeated after the refresh');
    assert.strictEqual(methods.filter((name) => name === 'listRows').length, 2,
      label + ': both listRows reads are made');
    assert.deepStrictEqual(env.notes, [[1, 'edited']],
      label + ': the resolved lower status is applied exactly once');
  }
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

  await runTwoSourceForcedRefreshBehavior();
  await runDomStatusRowIdsBehavior();

  console.log('STATUS_AUTHORITY_TEST: PASS (G4 pending projection gate)');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
