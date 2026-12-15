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
  const host = {
    async invokeEngineApi(method) {
      if (reads) return reads.promise;
      if (method === 'rowStatuses') return { ok: true, value: { rows: [{ rowId: 'row-a', status: 'edited' }] } };
      if (method === 'listRows') return { ok: true, value: { rows: [{ rowNo: 1, status: 'edited' }] } };
      throw new Error(`unexpected method: ${method}`);
    },
  };
  const notes = [];
  const api = context.window.SerapiStatusSync.create({
    window: { serapiHost: host, document: context.document },
    ctx: {
      segments: [seg], state: { current: 0 }, filterIsActive: false,
      statusVerifyInFlight: new Set(), statusVerifyTimers: new Map(),
      statusDowngradeAllowed: new Set(),
    },
    statusAuthority: authority,
    segmentRowId: () => 'row-a',
    statusRank: (status) => ({ edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 }[status] || 0),
    noteFilterStatusChange: (no, status) => notes.push([no, status]),
    renderSegmentList() {},
    targetStateText: (current) => current.status,
    statusLabel: (status) => status,
    $: () => ({ textContent: '' }),
  });
  return {
    authority, api, seg, notes,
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

  console.log('STATUS_AUTHORITY_TEST: PASS (G4 pending projection gate)');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
