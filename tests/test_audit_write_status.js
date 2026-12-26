// Audit guards for the status observation gate (2026-12-26 hardening).
// Real status-authority + status-sync modules; fake only at the host boundary.
// Synthetic row ids/status values only.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, JSON, Array, Object, String, Number, Math, Promise,
  setTimeout, clearTimeout, Date, Map, Set,
  document: { querySelector: () => null },
};
context.window = context;
vm.createContext(context);
for (const file of ['status-authority.js', 'status-sync.js']) {
  vm.runInContext(fs.readFileSync(
    path.join(__dirname, '..', 'electron', 'workspace', file), 'utf8'), context, { filename: file });
}

const RANK = { untranslated: 0, draft: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 };

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(description, check) {
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    if (check()) return;
    await sleep(2);
  }
  throw new Error('timeout: ' + description);
}

function makeHarness(options) {
  const opts = options || {};
  let now = 1000;
  const authority = context.window.SerapiStatusAuthority.create({ now: () => now });
  const seg = { no: 1, key: 'k1', status: opts.initialStatus || 'edited' };
  const ctx = {
    segments: [seg],
    state: { current: 0 },
    filterIsActive: false,
    workspaceSource: 'engine-listRows',
    statusVerifyInFlight: new Set(),
    statusVerifyTimers: new Map(),
    statusDowngradeAllowed: new Set(),
    documentGeneration: 0,
    statusSyncInFlight: false,
    statusRefreshSeq: 0,
  };
  const state = {
    meta: Object.assign({ k1: 'edited' }, opts.metaRows || {}),
    list: Object.assign({ 1: 'edited' }, opts.listRows || {}),
  };
  const calls = [];
  const refreshArgs = [];
  const scheduled = [];
  const host = {
    sidecar: {},
    async invokeEngineApi(method, args) {
      calls.push(method);
      if (method === 'rowStatuses') {
        const ids = (Array.isArray(args) && Array.isArray(args[0])) ? args[0] : (args || []);
        return { ok: true, value: { ok: true, rows: ids.map((id) => ({ rowId: String(id), status: state.meta[String(id)] || '' })) } };
      }
      if (method === 'listRows') {
        return { ok: true, value: { ok: true, rows: Object.keys(state.list).map((no) => ({ rowNo: Number(no), status: state.list[no] || '' })) } };
      }
      if (method === 'refreshRowCacheByRow') {
        refreshArgs.push(args);
        if (typeof opts.onRefreshRowCache === 'function') await opts.onRefreshRowCache(args);
        return { ok: true, value: { ok: true } };
      }
      if (method === 'capabilities') return { ok: true, value: { ok: true, adapter: { rowIdentity: { schema: 'opaque-rowid-v1', mode: 'opaque' } } } };
      throw new Error('unexpected engine API ' + method);
    },
  };
  const notes = [];
  const api = context.window.SerapiStatusSync.create({
    window: { serapiHost: host, document: context.document },
    ctx,
    statusAuthority: authority,
    normalizeStatus: (value) => String(value == null ? '' : value),
    segmentRowId: (row) => (row && row.key !== undefined && row.key !== null ? String(row.key) : null),
    statusRank: (value) => RANK[String(value || '')] ?? 0,
    noteFilterStatusChange: (no, status) => notes.push([no, status]),
    renderSegmentList() {},
    targetStateText: (current) => String(current && current.status || ''),
    statusLabel: (value) => String(value || ''),
    $: () => ({ textContent: '' }),
    canUseFreshStatuses: async () => true,
    scheduleStatusSync: (delay) => scheduled.push(delay),
  });
  return { api, seg, ctx, authority, calls, notes, state, refreshArgs, scheduled };
}

function clearVerificationTimers(ctx) {
  for (const timer of ctx.statusVerifyTimers.values()) clearTimeout(timer);
  ctx.statusVerifyTimers.clear();
}

// F3: a local-write downgrade allowance must be one-shot. It used to survive
// because (a) the PUT already projected the lower status, so the bulk loop's
// "changed" branch never ran, and (b) the targeted/virtual/status-only paths
// never consumed it at all. After a normal Ctrl+S on a confirmed row the row
// therefore stayed flagged for the rest of the document session, and any later
// stale "edited" observation skipped the E377/E344 monotonic verification.
async function bulkStatusObservationConsumesLocalWriteDowngradeAllowance() {
  const h = makeHarness({ initialStatus: 'edited' });
  h.ctx.statusDowngradeAllowed.add('k1');
  // The PUT response already projected 'edited'; the follow-up forced poll
  // reads the same status the row already shows.
  h.state.meta.k1 = 'edited';
  await h.api.refreshVisibleStatuses(true);
  assert.strictEqual(h.ctx.statusDowngradeAllowed.has('k1'), false,
    'an authoritative bulk observation consumes the local-write downgrade allowance even when the status did not change');

  // Now the row is confirmed again (remote confirm / verified readback). A
  // stale bulk observation must NOT be applied directly any more: it has to go
  // through the two-source read-only verification.
  h.seg.status = 'confirmed';
  h.state.meta.k1 = 'edited';
  await h.api.refreshVisibleStatuses(true);
  assert.strictEqual(h.seg.status, 'confirmed',
    'after the allowance is consumed a stale lower rowStatuses must not downgrade the confirmed row');
  assert.strictEqual(h.ctx.statusVerifyTimers.size, 1,
    'the blocked downgrade schedules the existing two-source verification');
  assert.ok(h.notes.length === 0, 'no status cache notification for the blocked downgrade');
  clearVerificationTimers(h.ctx);
}

async function targetedStatusObservationConsumesLocalWriteDowngradeAllowance() {
  const h = makeHarness({ initialStatus: 'edited' });
  h.ctx.statusDowngradeAllowed.add('k1');
  h.state.meta.k1 = 'edited';
  h.state.list[1] = 'edited';
  await h.api.refreshStatusesForRowIds(['k1']);
  assert.strictEqual(h.ctx.statusDowngradeAllowed.has('k1'), false,
    'a targeted row-status observation (same status) consumes the local-write downgrade allowance');

  h.seg.status = 'confirmed';
  const changed = h.api.applyEventStatus(h.seg, 'edited');
  assert.strictEqual(changed, false, 'a stale lower targeted status must not be applied directly');
  assert.strictEqual(h.seg.status, 'confirmed', 'the confirmed row is preserved');
  assert.strictEqual(h.ctx.statusVerifyTimers.size, 1, 'the blocked targeted downgrade routes to verification');
  clearVerificationTimers(h.ctx);

  // Direct same-status application also consumes an allowance (this is the
  // single entry every targeted observation goes through).
  const d = makeHarness({ initialStatus: 'confirmed' });
  d.ctx.statusDowngradeAllowed.add('k1');
  const same = d.api.applyEventStatus(d.seg, 'confirmed');
  assert.strictEqual(same, false, 'a same-status event reports "no change"');
  assert.strictEqual(d.ctx.statusDowngradeAllowed.has('k1'), false,
    'even a same-status authoritative observation consumes the one-shot allowance');
}

async function localWriteDowngradeIsStillAllowedBeforeTheServerObservation() {
  // Negative control: the allowance must still let the write's own downgrade
  // through when the server observation itself is lower (PUT without status),
  // and must still be consumed by that application.
  const h = makeHarness({ initialStatus: 'confirmed' });
  h.ctx.statusDowngradeAllowed.add('k1');
  h.state.meta.k1 = 'edited';
  await h.api.refreshVisibleStatuses(true);
  assert.strictEqual(h.seg.status, 'edited', 'a local-write downgrade observation is still projected');
  assert.strictEqual(h.ctx.statusDowngradeAllowed.has('k1'), false,
    'the allowance is consumed once the downgrade has been observed');
}

// F4: the loaded-row status refresh used an undeclared host() (ReferenceError on
// every rows-updated for small documents), so refreshRowCacheByRow never ran;
// and its loop had no generation gate, so a document switch mid-loop kept
// refreshing old row numbers in the new document.
async function loadedStatusRefreshUsesTheRealHostAndGenerationGate() {
  const unhandled = [];
  const onUnhandled = (reason) => { unhandled.push(reason); };
  process.on('unhandledRejection', onUnhandled);
  try {
    const h = makeHarness();
    h.ctx.segments = [
      { no: 1, key: 'k1', status: 'edited' },
      { no: 2, key: 'k2', status: 'edited' },
    ];
    h.api.scheduleLoadedStatusRefresh(1);
    await sleep(40);
    assert.strictEqual(unhandled.length, 0,
      'the loaded-status refresh callback must not throw: ' + String(unhandled[0] && (unhandled[0].stack || unhandled[0].message || unhandled[0])).slice(0, 300));
    assert.deepStrictEqual(h.refreshArgs.map((args) => args[0]), [1, 2],
      'refreshRowCacheByRow is issued for every loaded row through the real host');
    assert.deepStrictEqual(h.scheduled, [120], 'scheduleStatusSync(120) is queued once after the loop');

    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    let first = true;
    const g = makeHarness({
      onRefreshRowCache: async () => { if (first) { first = false; await gate; } },
    });
    g.ctx.segments = [
      { no: 1, key: 'k1', status: 'edited' },
      { no: 2, key: 'k2', status: 'edited' },
    ];
    g.api.scheduleLoadedStatusRefresh(1);
    await waitFor('first row refresh in flight', () => g.refreshArgs.length === 1);
    // The document switches while row 1's refresh is still pending.
    g.ctx.documentGeneration = 1;
    g.ctx.segments = [{ no: 1, key: 'new-doc-row', status: 'edited' }];
    release();
    await sleep(30);
    assert.deepStrictEqual(g.refreshArgs.map((args) => args[0]), [1],
      'the old-generation loop stops at the document switch instead of refreshing old row numbers in the new document');
    assert.deepStrictEqual(g.scheduled, [],
      'no status sync is scheduled from the cancelled old-generation loop');
  } finally {
    process.removeListener('unhandledRejection', onUnhandled);
  }
}

// Optional AUDIT_STATUS_ONLY=<case> while bisecting; default runs every case.
const CASES = [
  ['bulk-allowance', bulkStatusObservationConsumesLocalWriteDowngradeAllowance],
  ['targeted-allowance', targetedStatusObservationConsumesLocalWriteDowngradeAllowance],
  ['allowance-negative-control', localWriteDowngradeIsStillAllowedBeforeTheServerObservation],
  ['loaded-status-refresh', loadedStatusRefreshUsesTheRealHostAndGenerationGate],
];
(async () => {
  const only = String(process.env.AUDIT_STATUS_ONLY || '');
  for (const [name, fn] of CASES) {
    if (only && only !== name) continue;
    await fn();
  }
  console.log('AUDIT_WRITE_STATUS_TEST: PASS (one-shot status downgrade allowance + loaded-status refresh host/generation)');
})().catch((error) => {
  console.error(error && (error.stack || error));
  process.exitCode = 1;
});
