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
const writeBack = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'write-back.js'), 'utf8');
const events = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'engine-events.js'), 'utf8');
assert.ok(writeBack.includes('bridge-not-ready:') && writeBack.includes('["failed", "timeout", "degraded"]'),
  'save/confirm/reject must fail closed when bridge status is not ready');
assert.ok(events.includes('event.type === "bridge-status"') && events.includes('setBridgeStatus'),
  'workspace must consume sanitized bridge-status');
console.log('BRIDGE_READY_HANDSHAKE_TEST: PASS (offline only)');

// P0-08: bridge write errors must not surface real URLs/GUIDs or raw XHR details.
const segApi = fs.readFileSync(path.join(__dirname, '..', 'bridge', 'segment_api.js'), 'utf8');
assert.ok(segApi.includes('Failed to load') && segApi.includes('network-error'), 'network failure maps to stable error code');
assert.ok(segApi.includes('[redacted-url]') && segApi.includes('[redacted-id]'), 'URL/GUID redaction exists before returning write error');
console.log('WRITE_ERROR_REDACTION_STATIC: PASS');

const wbFlags = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'write-back.js'), 'utf8');
assert.ok(wbFlags.includes('value.flags') && wbFlags.includes('editorStateFlags'), 'nested page_api.editorState flags must be parsed for P0-07 policy');
