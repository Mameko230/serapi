// Bridge registry: order, caching, duplicates, missing modules, cycles.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const logs = [];
const context = { window: {}, console: { error: (msg) => logs.push(String(msg)) } };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'bridge', 'registry.js'), 'utf8'), context);
const R = context.window.__serapiBridge;

const calls = [];
R.define('a', [], () => { calls.push('a'); return { value: 1 }; });
R.define('b', ['a'], (a) => { calls.push('b'); return { sum: a.value + 1 }; });
assert.deepStrictEqual(R.start('b'), { sum: 2 });
assert.deepStrictEqual(calls, ['a', 'b']);
assert.strictEqual(R.require('a').value, 1);
assert.ok(R.has('a') && !R.has('missing'));

assert.throws(() => R.define('a', [], () => ({})), /duplicate module a/);
assert.strictEqual(R.start('missing'), null);
assert.ok(logs.some((line) => line.includes('missing module missing')));

R.define('x', ['y'], () => 1);
R.define('y', ['x'], () => 2);
assert.strictEqual(R.start('x'), null);
assert.ok(logs.some((line) => line.includes('cycle x -> y -> x')));
console.log('BRIDGE_REGISTRY_TEST: PASS');
