// Pure token -> visual lines projection.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Object, Array, String };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'row-core.js'), 'utf8'), context);
const R = context.window.SerapiRowCore;
const isNewline = (name, label) => name === 'mq:ch' || label === 'br' || label === '\\n';
const lines = R.tokensToRuns([
  { t: 'text', v: 'A' },
  { t: 'text', v: 'B' },
  { t: 'tag', name: 'mq:rxt', display: '${x}', label: '${x}' },
  { t: 'newline' },
  { t: 'text', v: 'C' },
  { t: 'tag', name: 'mq:ch', display: 'br', label: 'br' },
  { t: 'text', v: 'D' },
], isNewline);
assert.strictEqual(lines.length, 3, JSON.stringify(lines));
assert.deepStrictEqual(JSON.parse(JSON.stringify(lines[0].map((x) => x.t))), ['text', 'tag']);
assert.strictEqual(lines[0][0].v, 'AB', 'adjacent text runs coalesce');
assert.strictEqual(lines[0][1].label, '${x}');
assert.deepStrictEqual(JSON.parse(JSON.stringify(R.lineTexts(lines))), ['AB${x}', 'C', 'D']);
console.log('ROW_CORE_TEST: PASS');
