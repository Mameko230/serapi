// Flat/list-row runs must become per-line arrays before the editor renders them.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: null };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'run-lines.js'), 'utf8'),
  context, { filename: 'run-lines.js' });
const R = context.SerapiRuns;
assert(R && typeof R.toLines === 'function');

// 1) Already-normalized lines are untouched.
const nested = [[{ t: 'tag', name: 'mq:rxt', label: '${PlayerName}' }], [{ t: 'text', v: 'x' }]];
assert.deepStrictEqual(R.toLines(nested), nested);

// 2) A flat single-line array (the Engine list-row shape) is one line, not a run.
const flat = [
  { t: 'tag', name: 'mq:rxt', label: '${PlayerName}' },
  { t: 'text', v: '、貴様……' },
  { t: 'tag', name: 'mq:rxt', label: '(item#1)' },
];
const lines = R.toLines(flat);
assert.strictEqual(lines.length, 1);
assert.strictEqual(lines[0].length, 3);
assert.strictEqual(lines[0][0].label, '${PlayerName}');

// 3) Embedded newline runs split lines.
assert.strictEqual(R.toLines([{ t: 'text', v: 'a' }, { t: 'newline' }, { t: 'text', v: 'b' }]).length, 2);
assert.strictEqual(JSON.stringify(R.toLines([])), '[[]]');


// Ctrl+Shift+S source-to-target copy keeps Tag identity and labels.
const sourceRuns = [[
  { t: 'text', v: 'A' },
  { t: 'tag', name: 'mq:rxt', label: '${item}', token: { t: 'tag', name: 'mq:rxt', display: '${item}', attrs: { attributes: [{ name: 'val', value: 'v' }] } } },
  { t: 'text', v: 'B' },
]];
const copied = R.copySource(sourceRuns);
assert.strictEqual(copied.text, 'AB');
assert.strictEqual(copied.lines[0], 'AB');
assert.strictEqual(copied.runs[0][1].t, 'tag');
assert.strictEqual(copied.runs[0][1].label, '${item}');
assert.strictEqual(copied.runs[0][1].token.name, 'mq:rxt');
assert.notStrictEqual(copied.runs[0][1].token, sourceRuns[0][1].token, 'token is cloned');
assert.strictEqual(R.copySource([{ t: 'tag', name: 'mq:rxt', display: '${a}' }]).runs[0][0].label, '${a}',
  'canonical display-only tag keeps its label');
console.log('RUN_LINES_TEST: PASS');
