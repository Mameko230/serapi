// ADR-0023 static/registry guards (the Electron host handshake itself is
// exercised by dev smoke and host contracts).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const c = {};
c.window = c;
vm.createContext(c);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'bridge', 'registry.js'), 'utf8'), c);
assert.deepStrictEqual(JSON.parse(JSON.stringify(c.__serapiBridge.status())),
  { defined: 0, loaded: 0, failed: [] });
c.__serapiBridge.define('ok.js', [], () => ({ ok: true }));
assert.strictEqual(c.__serapiBridge.start('ok.js').ok, true);
c.__serapiBridge.fail('bad.js', new Error('private-url-must-not-leak'));
const st = c.__serapiBridge.status();
assert.deepStrictEqual(JSON.parse(JSON.stringify(st.failed)), [{ id: 'bad.js', code: 'module-init-failed' }]);
assert.ok(!JSON.stringify(st).includes('private-url'));

const main = fs.readFileSync(path.join(__dirname, '..', 'electron', 'main.js'), 'utf8');
for (const token of ['__serapiBridgeReady', 'handshake-mismatch', 'INJECT_RETRY_DELAYS', '__serapiNavigationEpoch', 'bridge-status']) {
  assert.ok(main.includes(token), 'host handshake missing ' + token);
}
assert.ok(main.includes('bridgeBootstrapped') && main.includes('!!window.__md'),
  'post-bootstrap failures must not automatically re-execute the bundle');
const bridge = fs.readFileSync(path.join(__dirname, '..', 'bridge', 'bridge.js'), 'utf8');
assert.ok(bridge.includes('window.__serapiBridgeReady ='));
assert.ok(bridge.includes("type: 'bridge-status'") || bridge.includes("'bridge-status'"));
assert.ok(bridge.includes('url: null'));
assert.ok(!bridge.includes("'bridge-ready', { url: location.href"));
// Fail-closed write gating and bridge-status consumption are behavior-tested:
// tests/test_write_flow_guards.js drives the real write-back gate with
// failed/timeout/degraded/unsupported-schema health (zero PUT/confirm/policy,
// draft+dirty retained; ready health writes), and tests/test_engine_events.js
// drives the real engine-events handler into the real engine-sync health owner
// (warn + reload action on failure, ready clears it, schema mismatch becomes
// degraded). Only the composition-root wiring those injected harnesses cannot
// prove stays pinned here: write-back and engine-events must share engineSync's
// health.
const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const writeBackStart = app.indexOf('window.SerapiWriteBack.create({');
const writeBackEnd = app.indexOf('});', writeBackStart);
assert.ok(writeBackStart > 0 && writeBackEnd > writeBackStart
  && app.slice(writeBackStart, writeBackEnd).includes('getBridgeStatus: () => engineSync.getBridgeStatus()'),
  'app.js must feed engine-sync bridge health into the write-back save/confirm/reject gate');
const eventsStart = app.indexOf('function getEngineEventsController()');
const eventsDepsStart = app.indexOf('factory.create({', eventsStart);
const eventsDepsEnd = app.indexOf('});', eventsDepsStart);
assert.ok(eventsStart > 0 && eventsDepsStart > eventsStart && eventsDepsEnd > eventsDepsStart
  && app.slice(eventsDepsStart, eventsDepsEnd).includes('setBridgeStatus: (value) => engineSync.setBridgeStatus(value)'),
  'app.js must feed bridge-status events into the engine-sync health owner');
console.log('BRIDGE_READY_HANDSHAKE_TEST: PASS (offline only)');

// P0-08 redaction and nested editorState flags are behavior-tested:
// tests/test_direct_write.js drives writeSegment failures for [redacted-url],
// [redacted-id] and network-error; tests/test_write_flow_guards.js drives a
// nested value.flags editorState reply into the write policy decision.
