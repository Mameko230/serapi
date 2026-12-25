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
// Regression: real row19 (three newline tags) needed >400 inspected nodes.
// A low global budget made findView return null and write-back fall back to a
// locked source view. The bounded budget must accommodate deep real fibers.
const pmEl = { tagName: "DIV" };
const host = { __reactFiber$test: null };
pmEl.parentElement = host;
let nextFiber = null;
for (let d = 0; d < 22; d += 1) {
  let head = null;
  for (let h = 0; h < 24; h += 1) head = { memoizedState: { value: h }, next: head };
  nextFiber = { memoizedState: head, stateNode: null, memoizedProps: {}, return: nextFiber };
}
const fakeView = { dispatch() {}, dom: pmEl, state: { doc: { attrs: { rowId: "18", segmentType: "target" }, textBetween() {} } } };
nextFiber.memoizedState = { memoizedState: fakeView, next: null };
host.__reactFiber$test = nextFiber;
assert.strictEqual(c.__mdAdapterDom.findView(pmEl), fakeView, "deep bounded Fiber lookup must find real view");
const consumers = fs.readdirSync(path.join(ROOT, 'bridge')).filter((f) => f.endsWith('.js') && f !== 'bundle.js' && f !== 'adapter_dom.js');
for (const f of consumers) {
  const s = fs.readFileSync(path.join(ROOT, 'bridge', f), 'utf8');
  const uses = s.includes('__adapterDom.' ) || s.includes('window.__serapiBridge.require(\'adapter_dom.js\')');
  if (uses) {
    assert.strictEqual((s.match(/window\.__serapiBridge\.require\('adapter_dom\.js'\)/g) || []).length, 1,
      f + ' must bind adapter_dom once');
  }
}
// Behavior: the real writeView must build Tag schema nodes with the normalized
// attributes memoQ expects. A null/undefined output made DOMSerializer crash
// during dispatch; the adapter must default output to "" (and keep a real
// output untouched) without mutating the caller's token attrs.
(function tagOutputNormalizerBehavior() {
  const dispatched = [];
  const created = [];
  const schema = {
    marks: {},
    nodes: {
      tag: {
        create(attrs) { created.push(attrs); return { type: { name: 'tag' }, attrs }; },
      },
      text: { create() { return {}; } },
    },
  };
  const view = {
    state: {
      schema,
      doc: { content: { size: 0 }, forEach() {} },
      tr: { replaceWith(from, to, nodes) { return { from, to, nodes }; } },
    },
    dispatch(tr) { dispatched.push(tr); },
  };

  const inputNull = { type: 1, name: 'mq:rxt', output: null, attributes: [{ name: 'displaytext', type: 3, value: 'x' }] };
  const inputMissing = { type: 1, name: 'mq:rxt', attributes: [] };
  const result = api.writeView(view, [
    { t: 'tag', attrs: inputNull },
    { t: 'tag', attrs: inputMissing },
    { t: 'tag', attrs: { type: 1, name: 'mq:rxt', output: '42', attributes: [] } },
  ]);
  assert.strictEqual(result.ok, true, 'a valid normalized write is accepted');
  assert.strictEqual(dispatched.length, 1, 'the normalized nodes are dispatched once');
  assert.strictEqual(dispatched[0].nodes.length, 3, 'every Tag token becomes one schema node');
  assert.strictEqual(created[0].output, '', 'null output is normalized to an empty string');
  assert.strictEqual(created[1].output, '', 'missing output is normalized to an empty string');
  assert.strictEqual(created[2].output, '42', 'a real output survives the normalization');
  assert.strictEqual(created[0].attributes.displaytext.value, 'x',
    'normalized attrs still expose the keyed displaytext attribute');
  assert.strictEqual(inputNull.output, null, 'the caller token attrs are not mutated');
  assert.ok(!Object.prototype.hasOwnProperty.call(inputMissing, 'output'),
    'a token without output is not mutated by the normalizer');

  // Negative path: a Tag without attrs is still rejected before dispatch.
  let rejected;
  try { rejected = api.writeView(view, [{ t: 'tag' }]); } catch (err) { rejected = { threw: err }; }
  assert.deepStrictEqual(JSON.parse(JSON.stringify(rejected)), { ok: false, err: 'tag attrs missing' },
    'a Tag without attrs is rejected instead of dispatching a broken node');
  assert.strictEqual(dispatched.length, 1, 'a rejected write dispatches nothing');
})();

console.log('ADAPTER_CONTRACT_TEST: PASS');
