// Synthetic V3-lite evaluation gate (ADR-0018): fixed cases include positive
// coverage and "must never suggest" negatives. No real text is shipped.
const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');

const result = spawnSync(process.execPath,
  [path.join(__dirname, '..', 'scripts', 'eval_inline_assist_v3.mjs')],
  { encoding: 'utf8' });
assert.strictEqual(result.status, 0, result.stdout + result.stderr);
assert.match(result.stdout, /"falsePositives":0/, result.stdout);
assert.match(result.stdout, /"correct":\d+/, result.stdout);
console.log('INLINE_ASSIST_V3_EVAL_TEST: PASS');
