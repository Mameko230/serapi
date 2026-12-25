// Build-time bridge bundle: generated artifact is classic-parseable and complete.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { buildBundleArtifact } = require(path.join(__dirname, '..', 'electron', 'scripts', 'build-bridge-bundle.cjs'));

const tmp = fs.mkdtempSync(path.join(__dirname, '.tmp-bridge-'));
const out = path.join(tmp, 'bundle.js');
const { source } = buildBundleArtifact(path.join(__dirname, '..', 'bridge'), out);
assert.strictEqual(fs.readFileSync(out, 'utf8'), source);
assert.ok(source.includes("__serapiBridge.start('bridge.js')"));
assert.ok(!source.includes('window.__SERAPI_I18N ='), 'locale payload is prefixed by main.js, not baked in');
new vm.Script(source, { filename: 'generated-bridge-bundle.js' });
const context = { window: {}, console: { error() {}, warn() {} }, setTimeout, clearTimeout, setInterval, clearInterval };
vm.createContext(context);
vm.runInContext(source, context, { filename: 'generated-bridge-bundle.js' });
assert.strictEqual(context.window.__serapiBridgeInjected, true);
assert.strictEqual(typeof context.window.__serapiBridge.require('editor_detect.js').detectEditor, 'function');
assert.ok(source.includes('__serapiBridgeReady'), 'fresh dev bundle exposes the handshake readiness object expected by main');
fs.rmSync(tmp, { recursive: true, force: true });
console.log('BRIDGE_BUILD_TEST: PASS');
const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'electron', 'package.json'), 'utf8'));
assert.strictEqual(packageJson.scripts.prestart, 'npm run build:bridge',
  'npm start must rebuild the bridge bundle so a stale ignored artifact cannot leave terms read-only');
const mainSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'main.js'), 'utf8');
assert.ok(!mainSource.includes('buildBundle('), 'main must not splice the bridge at runtime');
assert.ok(mainSource.includes('run npm run build:bridge'), 'main points dev startup at the build step');
const bridgeEntry = fs.readFileSync(path.join(__dirname, '..', 'bridge', 'bridge.js'), 'utf8');
assert.ok(!bridgeEntry.includes('|| window.__md'), 'entry must not look up window.__md* globals');
assert.ok(!bridgeEntry.includes('window.__serapiBridge ?'), 'entry must use the registry directly');
for (const name of ['hits.js', 'hits_api.js', 'page_helpers.js', 'rows_runtime.js']) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'bridge', name), 'utf8');
  assert.ok(!source.includes('|| window.__md'), name + ' must not fall back to window.__md* module globals');
}
