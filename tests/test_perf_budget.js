// CPU budget guard for the pure paths that run on every document filter / TM jump / hits refresh.
// Synthetic input only; thresholds are deliberately wide and catch large regressions, not
// absolute user-observed latency (memoQ/network timings stay in SMOKE_RESULTS).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { performance } = require('perf_hooks');

const ROOT = path.join(__dirname, '..');
const budgets = JSON.parse(fs.readFileSync(path.join(__dirname, 'perf_budgets.json'), 'utf8'));

function loadModule(rel, exportName) {
  const context = { window: null };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), context, { filename: rel });
  assert.ok(context[exportName], `${rel} must export ${exportName}`);
  return context[exportName];
}

const Filter = loadModule('electron/workspace/filter-query.js', 'SerapiFilter');
const Hits = loadModule('electron/workspace/hits-core.js', 'SerapiHitsCore');

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function measure(fn) {
  fn(); // warm up the JIT before any sample is counted
  const values = [];
  let result;
  for (let i = 0; i < 5; i += 1) {
    const started = performance.now();
    result = fn();
    values.push(performance.now() - started);
  }
  return { ms: median(values), result };
}

const segments = Array.from({ length: 10000 }, (_, i) => ({
  src: `source synthetic row ${i} alpha beta gamma delta epsilon zeta eta theta iota kappa`,
  tgt: `target synthetic row ${i} alpha beta gamma delta epsilon zeta`,
  srcLines: [`source synthetic row ${i}`],
  tgtLines: [`target synthetic row ${i}`],
  srcTags: [{ name: 'x', label: `Tag${i % 7}` }],
  tgtTags: [],
  speaker: `spk${i % 5}`,
}));
const conditions = [
  { field: 'source', op: 'contains', value: 'synthetic' },
  { field: 'target', op: 'regex', value: 'target.*row' },
  { field: 'tag', op: 'notContains', value: 'nope' },
];
const filterRun = measure(() => segments.reduce(
  (count, segment) => count + (Filter.matches(segment, conditions, 'row 999') ? 1 : 0), 0
));
assert.ok(filterRun.result > 0, 'filter benchmark must match synthetic segments');

const rows = Array.from({ length: 5000 }, (_, i) => ({
  no: i + 1,
  src: `source synthetic row ${i} alpha`,
  tgt: `target ${i}`,
}));
const jumpRun = measure(() => Hits.tmJumpPick(rows, 'source synthetic row 4321 alpha', 'target 4321'));
assert.strictEqual(jumpRun.result && jumpRun.result.no, 4322, 'TM jump benchmark must find its synthetic row');

const hits = Array.from({ length: 5000 }, (_, i) => ({
  type: i % 2 ? 'TB' : 'TM',
  res: 'synthetic',
  doc: 'doc',
  rowNo: i + 1,
  src: `source ${i}`,
  tgt: `target ${i}`,
  tgtTokens: [{ t: 'tag', name: 'x' }],
}));
const hitRun = measure(() => hits.reduce((total, hit) => total + Hits.hitDomKey(hit).length, 0));
assert.ok(hitRun.result > 0, 'hits identity benchmark must hash synthetic hits');

const checks = [
  ['filter_query_10k', filterRun.ms, budgets.filter_query_10k_ms],
  ['tm_jump_pick_5k', jumpRun.ms, budgets.tm_jump_pick_5k_ms],
  ['hit_identity_5k', hitRun.ms, budgets.hit_identity_5k_ms],
];
for (const [name, actual, budget] of checks) {
  assert.ok(Number.isFinite(actual) && actual <= budget,
    `${name}: median ${actual.toFixed(2)}ms exceeds ${budget}ms budget`);
}
console.log(`PERF_BUDGET_TEST: PASS ${checks.map(([name, ms, budget]) => `${name}=${ms.toFixed(1)}<=${budget}ms`).join(' ')}`);
