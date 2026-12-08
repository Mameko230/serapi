// Term-add HTTP failures must retain a diagnostic trail and distinguish empty bodies.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const add = fs.readFileSync(path.join(root, 'bridge', 'terms_add.js'), 'utf8');
const api = fs.readFileSync(path.join(root, 'bridge', 'terms_api.js'), 'utf8');
for (const src of [add, api]) {
  assert.ok(src.includes('serapi:term-add'), 'term failure logs endpoint/status/body');
  assert.ok(src.includes('空响应体'), 'empty 500 body is distinguished from a server message');
}
assert.ok(add.includes('entries/create'), 'Ctrl+E endpoint remains visible');
assert.ok(api.includes('terms/quick-add'), 'Ctrl+Q fallback endpoint remains visible');
console.log('TERM_ADD_DIAGNOSTICS_TEST: PASS');
