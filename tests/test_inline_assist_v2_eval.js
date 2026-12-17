// Synthetic inline assist v2 evaluation fixture + v1 baseline contract.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const fixture = JSON.parse(fs.readFileSync(path.join(root, 'tests', 'fixtures', 'inline-assist-v2', 'eval-cases.json'), 'utf8'));
assert.strictEqual(fixture.synthetic, true);
assert.strictEqual(fixture.cases.length, 60);
assert.strictEqual(fixture.cases.filter((c) => c.expect === 'suggest').length, 30);
assert.strictEqual(fixture.cases.filter((c) => c.expect === 'none').length, 30);
assert.strictEqual(fixture.cases.filter((c) => c.direction === 'ja-zh').length, 30);
assert.strictEqual(fixture.cases.filter((c) => c.direction === 'zh-ja').length, 30);
assert.strictEqual(new Set(fixture.cases.map((c) => c.id)).size, 60);
for (const c of fixture.cases) {
  assert.ok(c.id && c.direction && c.category && c.trigger, 'case metadata missing');
  assert.ok(['typing', 'entry'].includes(c.trigger), 'bad trigger: ' + c.id);
  assert.ok(typeof c.source === 'string' && c.source.length > 0, 'missing source: ' + c.id);
  assert.ok(typeof c.targetBefore === 'string', 'missing targetBefore: ' + c.id);
  if (c.expect === 'suggest') {
    assert.ok(c.expected && c.expected.kind && typeof c.expected.suffix === 'string', 'bad expected: ' + c.id);
  } else {
    assert.strictEqual(c.expected, null, 'negative case expected must be null: ' + c.id);
  }
}

const output = execFileSync(process.execPath, [path.join(root, 'scripts', 'eval_inline_assist_v2.mjs'), '--mode', 'v1'], { encoding: 'utf8' });
const report = JSON.parse(output);
assert.strictEqual(report.summary.correct, 40);
assert.strictEqual(report.summary.positiveHits, 16);
assert.strictEqual(report.summary.positiveMisses, 14);
assert.strictEqual(report.summary.falsePositives, 6);
assert.strictEqual(report.summary.coverage, 0.5333);
assert.strictEqual(report.summary.precision, 0.7273);
const v2Output = execFileSync(process.execPath, [path.join(root, 'scripts', 'eval_inline_assist_v2.mjs'), '--mode', 'v2'], { encoding: 'utf8' });
const v2Report = JSON.parse(v2Output);
assert.strictEqual(v2Report.summary.correct, 60, 'v2 first slice must satisfy the full synthetic evaluation set');
assert.strictEqual(v2Report.summary.positiveHits, 30);
assert.strictEqual(v2Report.summary.falsePositives, 0);
console.log('INLINE_ASSIST_V2_EVAL_TEST: PASS (v1 baseline pinned, v2 60/60)');
