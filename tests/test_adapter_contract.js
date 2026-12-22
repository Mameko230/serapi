// ADR-0025 adapter contract: one owner implements the declared normalized API;
// every consumer binds it once via the declared registry dependency.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { transformEsmModule } = require(path.join(__dirname, '..', 'electron', 'bridge-esm'));

const ROOT = path.join(__dirname, '..');
const contract = JSON.parse(fs.readFileSync(path.join(ROOT, 'bridge', 'adapter-contract.json'), 'utf8'));
const src = fs.readFileSync(path.join(ROOT, 'bridge', 'adapter_dom.js'), 'utf8');
const c = {};
c.window = c;
vm.createContext(c);
vm.runInContext(transformEsmModule(src, 'adapter_dom.js'), c);
const api = c.__mdAdapterDom;
assert(api, 'adapter owner export missing');
assert.deepStrictEqual(Object.keys(api).sort(), contract.methods.slice().sort());
assert.strictEqual(contract.contractVersion, 1);
assert.strictEqual(contract.protocolVersion, 1);
const consumers = fs.readdirSync(path.join(ROOT, 'bridge')).filter((f) => f.endsWith('.js') && f !== 'bundle.js' && f !== 'adapter_dom.js');
for (const f of consumers) {
  const s = fs.readFileSync(path.join(ROOT, 'bridge', f), 'utf8');
  const uses = s.includes('__adapterDom.' ) || s.includes('window.__serapiBridge.require(\'adapter_dom.js\')');
  if (uses) {
    assert.strictEqual((s.match(/window\.__serapiBridge\.require\('adapter_dom\.js'\)/g) || []).length, 1,
      f + ' must bind adapter_dom once');
  }
}
console.log('ADAPTER_CONTRACT_TEST: PASS');
