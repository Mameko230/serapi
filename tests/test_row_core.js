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

const ROW = context.window.SerapiRowCore;
assert.strictEqual(ROW.rowId({ key: '7', no: 8 }), '7', 'opaque real rowId wins as string');
assert.strictEqual(ROW.rowId({ key: 'row-a:β', no: 8 }), 'row-a:β', 'non-numeric opaque rowId preserved');
assert.strictEqual(ROW.rowId({ key: null, no: 8 }), null, 'rowNo never derives a rowId');
assert.strictEqual(ROW.rowId({ _virtual: true, key: null, no: 2000 }), null, 'virtual row has no Engine rowId');
assert.strictEqual(ROW.rowId({ _loading: true, key: null, no: 3 }), null, 'loading row has no Engine rowId');
console.log('ROW_CORE_TEST: PASS');
