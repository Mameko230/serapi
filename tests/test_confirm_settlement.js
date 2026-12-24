// ADR-0028 C: a confirm ack is only a candidate. Settlement waits past the
// memoQ autosave window, requires two confirmed readbacks, and on regression
// reports explicitly without ever issuing another confirm or write.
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
  // Successful confirm: wait the quiet window, then require TWO confirmed reads.
  let env = setup({ statuses: ['reviewer2', 'reviewer2'] });
  env.api.arm(env.seg, 'A final', 1);
  assert.strictEqual(env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread'), true);
  assert.strictEqual(timers.size, 1, 'old pending watchdog timer is replaced by settlement');
  assert.strictEqual(Array.from(timers.values())[0].ms, 6500, 'first read waits past the native autosave window');
  const pin = env.statusAuthority.get('row-a');
  assert.ok(pin && pin.status === 'reviewer2', 'settlement keeps a status protection pin while in flight');
  await runNextTimer();
  assert.strictEqual(env.settled.length, 0, 'first confirmed readback is not final yet');
  assert.strictEqual(env.regressed.length, 0);
  assert.strictEqual(timers.size, 1);
  assert.strictEqual(Array.from(timers.values())[0].ms, 1000, 'second readback is one second later');
  await runNextTimer();
  assert.strictEqual(env.settled.length, 1, 'two confirmed readbacks settle success');
  assert.strictEqual(env.settled[0].status, 'reviewer2');
  assert.strictEqual(env.settled[0].mappedStatus, 'reviewer2');
  assert.strictEqual(env.settled[0].localSeq, 1);
  assert.strictEqual(env.regressed.length, 0);
  assert.strictEqual(env.failures.length, 0);
  assert.strictEqual(env.calls.filter((m) => m === 'rowStatuses').length, 2, 'exactly two readonly status reads');
  assert.strictEqual(env.calls.some((m) => m === 'confirmSegment'), false, 'settlement never re-confirms');
  assert.strictEqual(env.statusAuthority.get('row-a'), null, 'pin is cleared after settlement');
  assert.strictEqual(timers.size, 0);

  // Regression on the first read after the quiet window: visible callback,
  // no success callback, no retry/confirm, pin cleared.
  env = setup({ statuses: ['edited'] });
  env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread');
  await runNextTimer();
  assert.strictEqual(env.regressed.length, 1, 'edited readback is a visible regression');
  assert.strictEqual(env.regressed[0].status, 'edited');
  assert.strictEqual(env.settled.length, 0);
  assert.strictEqual(env.failures.length, 0);
  assert.strictEqual(env.calls.some((m) => m === 'confirmSegment'), false, 'regression never auto-reconfirms');
  assert.strictEqual(env.statusAuthority.get('row-a'), null);
  assert.strictEqual(timers.size, 0);

  // A late autosave can land between the two reads: first read confirms,
  // second read returns edited → regression, nothing is finalized.
  env = setup({ statuses: ['reviewer2', 'edited'] });
  env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread');
  await runNextTimer();
  assert.strictEqual(env.settled.length, 0);
  await runNextTimer();
  assert.strictEqual(env.regressed.length, 1);
  assert.strictEqual(env.regressed[0].status, 'edited');
  assert.strictEqual(env.settled.length, 0);
  assert.strictEqual(env.statusAuthority.get('row-a'), null);

  // A newer local edit invalidates settlement before any readback.
  env = setup({ statuses: ['reviewer2', 'reviewer2'] });
  env.api.armSettlement(env.seg, 'A final', 1, 'reviewer2', 'proofread');
  env.seg._localEditSeq = 2;
  await runNextTimer();
  assert.deepStrictEqual(env.calls, [], 'newer local edit must cancel settlement reads');
  assert.strictEqual(env.settled.length, 0);
  assert.strictEqual(env.regressed.length, 0);
  assert.strictEqual(timers.size, 0);

  // A document generation switch invalidates settlement the same way.
  env = setup({ statuses: ['reviewer2', 'reviewer2'] });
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

  console.log('CONFIRM_SETTLEMENT_TEST: PASS (ADR-0028 quiet-window settlement)');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
