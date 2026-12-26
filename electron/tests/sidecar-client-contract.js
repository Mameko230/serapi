// SidecarClient transport guard. The host must survive a sidecar that cannot
// be spawned, a stream error, a dead child or a half-written response line:
// pending calls reject promptly, no 'error' event goes uncaught, and the next
// call can restart a fresh sidecar instead of writing into the dead one.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { SidecarClient } = require('../sidecar-client');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'serapi-sidecar-client-'));
const fakePath = path.join(dir, 'fake-sidecar.js');
fs.writeFileSync(fakePath, [
  "let buf = '';",
  "process.stdin.setEncoding('utf8');",
  "process.stdin.on('data', (chunk) => {",
  "  buf += chunk;",
  "  let i;",
  "  while ((i = buf.indexOf('\\n')) >= 0) {",
  "    const line = buf.slice(0, i).trim();",
  "    buf = buf.slice(i + 1);",
  "    if (!line) continue;",
  "    let msg;",
  "    try { msg = JSON.parse(line); } catch (_) { continue; }",
  "    if (msg.method === '_shutdown') process.exit(0);",
  "    process.stdout.write(JSON.stringify({ id: msg.id, ok: true, result: { echo: msg.method, params: msg.params } }) + '\\n');",
  "  }",
  "});",
  "process.stdin.on('end', () => process.exit(0));",
].join('\n'), 'utf8');
const exitScript = path.join(dir, 'exit-immediately.js');
fs.writeFileSync(exitScript, 'process.exit(0);\n', 'utf8');
const partialScript = path.join(dir, 'partial-line.js');
fs.writeFileSync(partialScript, 'process.stdout.write(\'{"id":1,"ok":\');\nprocess.exit(0);\n', 'utf8');

const logs = [];
const uncaught = [];
const onUncaught = (err) => { uncaught.push(String(err && err.message || err)); };
process.on('uncaughtException', onUncaught);

function newClient(python, args) {
  return new SidecarClient({ python, args, cwd: dir, onLog: (line) => logs.push(String(line)) });
}
function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
async function rejection(promise) {
  try { await promise; } catch (err) { return err; }
  return null;
}

async function run() {
  // 1) Missing interpreter: a single spawn 'error' used to be an uncaught
  // exception, and the call hung until its RPC timeout. It must reject now.
  {
    const client = newClient(path.join(dir, 'missing-python.exe'), []);
    const started = Date.now();
    const err = await rejection(client.call('ping', {}, 2000));
    const elapsed = Date.now() - started;
    assert.ok(err, 'a spawn failure rejects the pending call');
    assert.equal(err.message, 'sidecar-spawn-failed',
      'the rejection names the spawn failure instead of waiting for a timeout');
    assert.ok(elapsed < 1500, `spawn failure rejects promptly (took ${elapsed} ms)`);
    assert.deepEqual(uncaught, [], 'no uncaught exception escapes from the child error event');
  }

  // 2) The dead child is dropped, so a later call can start a working sidecar.
  {
    const client = newClient(path.join(dir, 'missing-python.exe'), []);
    await rejection(client.call('ping', {}, 300));
    client.python = process.execPath;
    client.args = [fakePath];
    const result = await client.call('ping', { probe: 7 }, 2000);
    assert.deepEqual(result, { echo: 'ping', params: { probe: 7 } },
      'the next call spawns a fresh sidecar and succeeds');
    client.close();
  }

  // 3) A stream 'error' (e.g. stdin EPIPE during shutdown) must be handled too.
  {
    const client = newClient(process.execPath, [fakePath]);
    assert.deepEqual(await client.call('ping', {}, 2000), { echo: 'ping', params: {} });
    const before = uncaught.length;
    client.child.stdin.emit('error', Object.assign(new Error('synthetic EPIPE'), { code: 'EPIPE' }));
    await wait(20);
    assert.equal(uncaught.length, before, 'a stdin stream error is logged/handled, not thrown as uncaught');
    assert.deepEqual(await client.call('ping', {}, 2000), { echo: 'ping', params: {} },
      'the client keeps working after a handled stream error');
    client.close();
  }

  // 4) An exiting child rejects pending calls immediately and the next call
  // can restart the sidecar.
  {
    const client = newClient(process.execPath, [exitScript]);
    const started = Date.now();
    const err = await rejection(client.call('ping', {}, 2000));
    assert.equal(err && err.message, 'sidecar-exited', 'the pending call rejects when the child exits');
    assert.ok(Date.now() - started < 1500, 'exit rejects promptly instead of timing out');
    client.args = [fakePath];
    assert.deepEqual(await client.call('ping', {}, 2000), { echo: 'ping', params: {} },
      'the restarted sidecar serves the next call');
    client.close();
  }

  // 5) A half-written line left by a dead child must not corrupt the first
  // response from its replacement (buffer is reset on exit).
  {
    const client = newClient(process.execPath, [partialScript]);
    const err = await rejection(client.call('ping', {}, 2000));
    assert.equal(err && err.message, 'sidecar-exited', 'the dead child rejects its pending call');
    client.args = [fakePath];
    assert.deepEqual(await client.call('ping', {}, 2000), { echo: 'ping', params: {} },
      'a partial stdout line from the old child does not poison the replacement');
    client.close();
  }

  // 6) A silent sidecar still times out, and the client remains usable after.
  {
    const client = newClient(process.execPath, ['-e', 'setInterval(() => {}, 1000)']);
    const err = await rejection(client.call('ping', {}, 120));
    assert.equal(err && err.message, 'sidecar-timeout', 'a silent sidecar rejects with sidecar-timeout');
    client.close();
  }

  assert.deepEqual(uncaught, [], 'no uncaught exception escaped any scenario');
  assert.ok(logs.some((line) => /spawn failed/.test(line)), 'the spawn failure is visible in the client log');
  assert.ok(logs.some((line) => /stream error/.test(line)), 'the stream error is visible in the client log');
}

async function cleanup() {
  // close() kills the children asynchronously; on Windows the script/dir
  // handles can linger for a moment.
  await wait(250);
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }); } catch (_) {}
}

run().then(async () => {
  process.removeListener('uncaughtException', onUncaught);
  await cleanup();
  console.log('SIDECAR_CLIENT_CONTRACT: PASS');
}, async (err) => {
  process.removeListener('uncaughtException', onUncaught);
  await cleanup();
  console.error(err);
  process.exitCode = 1;
});
