// ADR-0028 C / E383: the bridge ack already requires two consecutive confirmed
// server readbacks. Settlement adds one immediate read-only check after the
// ack (no legacy 6.5 s wait) and on regression reports explicitly without ever
// issuing another confirm or write.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise };
context.window = context;
vm.createContext(context);
for (const name of ['status-authority.js', 'confirm-coordinator.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8'), context);
}

let nextTimer = 1;
const timers = new Map();
function setTimeoutFake(fn, ms) {
  const id = nextTimer++;
  timers.set(id, { fn, ms });
  return id;
}
function clearTimeoutFake(id) { timers.delete(id); }
async function runNextTimer() {
  const entry = Array.from(timers.entries())[0];
  assert.ok(entry, 'expected a scheduled settlement timer');
  timers.delete(entry[0]);
  await entry[1].fn();
  return entry[1].ms;
}
const RANK = { untranslated: 0, draft: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 };

function setup(options = {}) {
  timers.clear();
  const seg = { no: 1, key: 'row-a', tgt: 'A final', _dirty: true, _userEdited: true, _localEditSeq: 1 };
  let generation = 0;
  const state = { current: 0 };
  const statusAuthority = context.window.SerapiStatusAuthority.create({ now: () => Date.now() });
  const settled = [];
  const regressed = [];
  const failures = [];
  const calls = [];
  const statuses = (options.statuses || []).slice();
  const host = {
    async invokeEngineApi(method) {
      calls.push(method);
      if (method === 'rowStatuses') {
        if (options.readError) throw new Error('synthetic read failure');
        const status = statuses.length > 1 ? statuses.shift() : (statuses[0] || '');
        return { ok: true, value: { rows: status ? [{ rowId: seg.key, status }] : [] } };
      }
      if (method === 'listRows') return { ok: true, value: { rows: [] } };
      throw new Error(`unexpected method: ${method}`);
    },
  };
  const api = context.window.SerapiConfirmCoordinator.create({
    window: { serapiHost: host },
    getSegments: () => [seg],
    getState: () => state,
    getWorkspaceSource: () => 'engine-listRows',
    getDocumentGeneration: () => generation,
    statusAuthority,
    statusRank: (value) => RANK[String(value)] ?? 0,
    readLines: () => ['A final'],
    setTimeout: setTimeoutFake,
    clearTimeout: clearTimeoutFake,
    onSettled: (info) => settled.push(info),
    onRegressed: (info) => regressed.push(info),
    onFailure: (failure) => failures.push(failure),
  });
  return {
    api, seg, statusAuthority, settled, regressed, failures, calls,
    setGeneration: (value) => { generation = Number(value) || 0; },
  };
}

(async () => {
  // Successful confirm: the ack (already backed by two bridge reads) is checked
  // once more immediately; no fixed delay and no second timer.
  let env = setup({ statuses: ['reviewer2'] });
  const savedSnapshot = { tgt: 'A final', tgtLines: ['A final'], _localWrittenTgt: 'A final' };
  env.api.arm(env.seg, 'A final', 1, savedSnapshot);
  assert.strictEqual(env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread', savedSnapshot), true);
  assert.strictEqual(timers.size, 1, 'old pending watchdog timer is replaced by settlement');
  assert.strictEqual(Array.from(timers.values())[0].ms, 0, 'settlement readback starts immediately after the ack');
  const pin = env.statusAuthority.get('row-a');
  assert.ok(pin && pin.status === 'reviewer2', 'settlement keeps a status protection pin while in flight');
  await runNextTimer();
  assert.strictEqual(env.settled.length, 1, 'one confirming readback after the ack settles success');
  assert.strictEqual(env.settled[0].status, 'reviewer2');
  assert.strictEqual(env.settled[0].mappedStatus, 'reviewer2');
  assert.strictEqual(env.settled[0].localSeq, 1);
  assert.strictEqual(env.settled[0].snapshot, savedSnapshot,
    'the saved snapshot reaches the settlement callback together with the verify result');
  assert.strictEqual(env.regressed.length, 0);
  assert.strictEqual(env.failures.length, 0);
  assert.strictEqual(env.calls.filter((m) => m === 'rowStatuses').length, 1, 'exactly one readonly status read after the ack');
  assert.strictEqual(env.calls.some((m) => m === 'confirmSegment'), false, 'settlement never re-confirms');
  assert.strictEqual(env.statusAuthority.get('row-a'), null, 'pin is cleared after settlement');
  assert.strictEqual(timers.size, 0);

  // Regression needs two low readbacks (250 ms apart): a single transient
  // metaOnly low read is not enough to declare the confirm unlanded.
  env = setup({ statuses: ['edited', 'edited'] });
  env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread');
  await runNextTimer();
  assert.strictEqual(env.regressed.length, 0, 'single low readback is retried, not final yet');
  assert.strictEqual(env.settled.length, 0);
  assert.strictEqual(Array.from(timers.values())[0].ms, 250, 'regression confirmation waits briefly');
  await runNextTimer();
  assert.strictEqual(env.regressed.length, 1, 'edited readback is a visible regression');
  assert.strictEqual(env.regressed[0].status, 'edited');
  assert.strictEqual(env.settled.length, 0);
  assert.strictEqual(env.failures.length, 0);
  assert.strictEqual(env.calls.some((m) => m === 'confirmSegment'), false, 'regression never auto-reconfirms');
  assert.strictEqual(env.statusAuthority.get('row-a'), null);
  assert.strictEqual(timers.size, 0);

  // A transiently-low metaOnly readback that recovers on the bounded retry
  // settles successfully without a false "确认未落地".
  env = setup({ statuses: ['edited', 'reviewer2'] });
  env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread');
  await runNextTimer();
  assert.strictEqual(env.settled.length, 0);
  assert.strictEqual(env.regressed.length, 0);
  await runNextTimer();
  assert.strictEqual(env.settled.length, 1, 'recovered readback settles success');
  assert.strictEqual(env.regressed.length, 0);
  assert.strictEqual(env.statusAuthority.get('row-a'), null);

  // A newer local edit invalidates settlement before any readback.
  env = setup({ statuses: ['reviewer2'] });
  env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread');
  env.seg._localEditSeq = 2;
  await runNextTimer();
  assert.deepStrictEqual(env.calls, [], 'newer local edit must cancel settlement reads');
  assert.strictEqual(env.settled.length, 0);
  assert.strictEqual(env.regressed.length, 0);
  assert.strictEqual(timers.size, 0);

  // A document generation switch invalidates settlement the same way.
  env = setup({ statuses: ['reviewer2'] });
  env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread');
  env.setGeneration(1);
  await runNextTimer();
  assert.deepStrictEqual(env.calls, [], 'old-generation settlement must not read the new document');
  assert.strictEqual(env.settled.length, 0);
  assert.strictEqual(env.regressed.length, 0);

  // Confirmed ack + no server status = verification-failed (not silent success).
  env = setup({ statuses: [''] });
  env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread');
  await runNextTimer();
  assert.strictEqual(env.failures.length, 1);
  assert.strictEqual(env.failures[0].reason, 'verification-failed');
  assert.strictEqual(env.settled.length, 0);
  assert.strictEqual(env.statusAuthority.get('row-a'), null);

  // A read exception is verification-failed and must clear the protection pin.
  env = setup({ readError: true });
  env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread');
  await runNextTimer();
  assert.strictEqual(env.failures.length, 1);
  assert.strictEqual(env.failures[0].reason, 'verification-failed');
  assert.strictEqual(env.failures[0].localSeq, 1);
  assert.strictEqual(env.settled.length, 0);
  assert.strictEqual(env.statusAuthority.get('row-a'), null, 'exception path clears the pin');

  // clear() is the single cancellation projection: it also removes a pending
  // badge marker so silent cancels (generation switch/ack loss) cannot stick.
  env = setup({ statuses: ['reviewer2'] });
  env.seg._confirmSettling = true;
  env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread');
  await runNextTimer();
  assert.strictEqual(env.seg._confirmSettling, undefined, 'settlement clears pending marker through clear()');

  // The quick settlement is one-shot: after a confirmed readback no trailing
  // timer remains that could later re-finalize or re-read the row.
  env = setup({ statuses: ['reviewer2'] });
  env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread');
  await runNextTimer();
  assert.strictEqual(timers.size, 0);
  assert.strictEqual(env.calls.filter((m) => m === 'rowStatuses').length, 1);

  console.log('CONFIRM_SETTLEMENT_TEST: PASS (E383 immediate single readback after ack)');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
