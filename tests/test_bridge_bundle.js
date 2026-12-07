// Bridge buildBundle must stay classic-script parseable and wrap every module.
const assert = require('assert');
const path = require('path');
const vm = require('vm');
const { buildBundle } = require(path.join(__dirname, '..', 'electron', 'bridge-inject.js'));
const bundle = buildBundle(path.join(__dirname, '..', 'bridge'), { probe: 'ok' });
assert.ok(bundle.includes("window.__serapiBridge.start('bridge.js')"));
assert.ok(bundle.includes('define("symbols.js"'));
assert.ok(bundle.includes('define("bridge.js"'));
assert.ok(bundle.includes('"bridge.js",'));
assert.strictEqual((bundle.match(/__serapiBridge\.define\(/g) || []).length, 38);
assert.ok(bundle.includes('window.__SERAPI_I18N'));
new vm.Script(bundle, { filename: 'bridge-bundle.js' });
const context = { window: {}, console: { error() {}, log() {} }, setTimeout, clearTimeout, setInterval, clearInterval };
vm.createContext(context);
vm.runInContext(bundle, context, { filename: 'bridge-bundle.js' });
assert.strictEqual(context.window.__serapiBridgeInjected, true);
console.log('BRIDGE_BUNDLE_TEST: PASS');
