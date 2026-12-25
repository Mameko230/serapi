// G8: confirm watchdog is read-only and stale edits invalidate verification.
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
  assert.ok(entry, 'expected a scheduled watchdog');
  timers.delete(entry[0]);
  await entry[1].fn();
}
const RANK = { untranslated: 0, draft: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 };

function setup(options = {}) {
  timers.clear();
  const seg = { no: 1, key: 'row-a', tgt: 'A final', _userEdited: false, _localEditSeq: 1 };
  let generation = 0;
  const state = { current: 0 };
  const statusAuthority = context.window.SerapiStatusAuthority.create({ now: () => Date.now() });
  const failures = [];
  const calls = [];
  const statusArgs = [];
  let confirmCalls = 0;
  const host = {
    async invokeEngineApi(method, args) {
      calls.push(method);
      if (method === 'confirmSegment') {
        confirmCalls += 1;
        return { ok: true, value: { ok: true, rowId: seg.key } };
      }
      if (method === 'rowStatuses') {
        statusArgs.push(args);
        if (options.readError) throw new Error('synthetic read failure');
        if (options.deferred) return options.deferred.promise;
        return { ok: true, value: { rows: [{ rowId: seg.key, status: options.status || 'edited' }] } };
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
    onFailure: (failure) => failures.push(failure),
  });
  return { api, seg, statusAuthority, failures, calls, statusArgs, confirmCalls: () => confirmCalls,
    setGeneration: (value) => { generation = Number(value) || 0; } };
}

(async () => {
  // An edited readback requests explicit user action; it never re-confirms.
  let env = setup({ status: 'edited' });
  env.api.arm(env.seg, 'A final', 1);
  await runNextTimer();
  assert.strictEqual(env.confirmCalls(), 0);
  assert.strictEqual(env.failures.length, 1);
  assert.strictEqual(env.failures[0].reason, 'not-confirmed');
  assert.strictEqual(timers.size, 0);

  // Confirmed readbacks only observe until stable; no write is ever issued.
  env = setup({ status: 'confirmed' });
  env.api.arm(env.seg, 'A final', 1);
  for (let i = 0; i < 5; i += 1) await runNextTimer();
  assert.strictEqual(env.confirmCalls(), 0);
  assert.strictEqual(env.failures.length, 0);
  assert.strictEqual(timers.size, 0);
  assert.ok(env.statusArgs.length > 0
    && Array.isArray(env.statusArgs[0])
    && Array.isArray(env.statusArgs[0][0])
    && env.statusArgs[0][0][0] === 'row-a',
  'confirm watchdog passes the rowId as a one-element array to rowStatuses');

  // A new target edit clears the transaction while its read is in flight.
  let resolveRead;
  const deferred = { promise: new Promise((resolve) => { resolveRead = resolve; }) };
  env = setup({ deferred });
  env.api.arm(env.seg, 'A final', 1);
  const running = runNextTimer();
  env.api.clear(env.seg.key);

  env.seg._userEdited = true;
  resolveRead({ ok: true, value: { rows: [{ rowId: 'row-a', status: 'edited' }] } });
  await running;
  assert.strictEqual(env.confirmCalls(), 0);
  assert.strictEqual(env.failures.length, 0);
  assert.strictEqual(timers.size, 0);

  // A document switch or newer local edit invalidates an armed watchdog even
  // when a same-rowId row exists in the new document.
  env = setup({ status: 'edited' });
  env.api.arm(env.seg, 'A final', 1);
  env.setGeneration(1);
  await runNextTimer();
  assert.deepStrictEqual(env.calls, [], 'old-generation watchdog must not read the new document');
  assert.strictEqual(env.failures.length, 0);
  env = setup({ status: 'edited' });
  env.api.arm(env.seg, 'A final', 1);
  env.seg._localEditSeq = 2;
  await runNextTimer();
  assert.deepStrictEqual(env.calls, [], 'newer local edit invalidates the old watchdog');
  assert.strictEqual(env.failures.length, 0);

  // Pending confirmation delays verification without issuing engine reads.
  env = setup({ status: 'edited' });
  env.statusAuthority.begin(env.seg.key, 'confirmed', 10000, 'confirm');
  env.api.arm(env.seg, 'A final', 1);
  await runNextTimer();
  assert.deepStrictEqual(env.calls, []);
  assert.strictEqual(env.confirmCalls(), 0);
  assert.strictEqual(timers.size, 1);
  env.api.clear(env.seg.key);

  // Verification errors are visible and preserve the conflict for user action.
  env = setup({ readError: true });
  env.api.arm(env.seg, 'A final', 1);
  await runNextTimer();
  assert.strictEqual(env.confirmCalls(), 0);
  assert.strictEqual(env.failures[0].reason, 'verification-failed');
  assert.strictEqual(timers.size, 0);

  // E280: a not-confirmed failure with a surviving local draft must point the
  // user at that draft instead of a generic retry message. Execute the real
  // app.js onFailure callback in a minimal host context.
  {
    const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
    const marker = 'onFailure: ({ seg, reason, localSeq }) => {';
    const start = app.indexOf(marker);
    assert.ok(start >= 0, 'app.js confirmCoordinator onFailure callback exists');
    const braceStart = start + marker.length - 1;
    let depth = 0;
    let end = -1;
    for (let i = braceStart; i < app.length; i += 1) {
      if (app[i] === '{') depth += 1;
      else if (app[i] === '}') {
        depth -= 1;
        if (depth === 0) { end = i + 1; break; }
      }
    }
    assert.ok(end > braceStart, 'onFailure callback body is balanced');
    const fnSource = '(' + app.slice(start + 'onFailure: '.length, end) + ')';
    const draftStore = new Map();
    const failureWrites = [];
    const hintToasts = [];
    const status = { textContent: '' };
    const hintContext = {
      console, JSON, String,
      localStorage: { getItem: (key) => (draftStore.has(key) ? draftStore.get(key) : null) },
      draftKey: (seg) => 'draft:' + seg.key,
      writeBack: { handleConfirmFailure: (info) => failureWrites.push(info) },
      $: (selector) => (selector === '#statusNote' ? status : {}),
      toast: (message) => hintToasts.push(String(message)),
    };
    vm.createContext(hintContext);
    const onFailure = vm.runInContext(fnSource, hintContext);
    const seg = { no: 7, key: 'k7' };
    onFailure({ seg, reason: 'not-confirmed', localSeq: 3 });
    assert.strictEqual(failureWrites.length, 1, 'the real failure projection still runs');
    assert.strictEqual(failureWrites[0].seg, seg);
    assert.ok(status.textContent.includes('当前内容已保留') && !status.textContent.includes('本地草稿'),
      'no surviving draft uses the generic retained-content hint');
    draftStore.set('draft:k7', '{"synthetic":true}');
    onFailure({ seg, reason: 'not-confirmed', localSeq: 3 });
    assert.ok(status.textContent.includes('该段存在本地草稿'),
      'a not-confirmed failure with a surviving draft points at the local draft');
    assert.ok(hintToasts[hintToasts.length - 1].includes('该段存在本地草稿'),
      'the toast also mentions the surviving local draft');
    status.textContent = '';
    onFailure({ seg, reason: 'verification-failed', localSeq: 3 });
    assert.ok(status.textContent.includes('当前内容已保留') && !status.textContent.includes('本地草稿'),
      'other failure reasons keep the generic hint even if a draft exists');
  }

  console.log('CONFIRM_COORDINATOR_TEST: PASS (G8 read-only watchdog)');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
