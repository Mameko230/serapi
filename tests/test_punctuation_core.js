// Punctuation core: quote pairing, punctuation kind and conversion.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'punctuation-core.js'), 'utf8'), context);
const api = context.window.SerapiPunctuationCore.create({ document: { createTreeWalker: () => ({ nextNode: () => null }), querySelectorAll: () => [] } });
assert.strictEqual(api.punctKind('，'), 'full');
assert.strictEqual(api.punctKind(','), 'half');
assert.strictEqual(api.punctKind('「'), '');
assert.strictEqual(api.punctReplacement('，', 'full'), ',');
assert.strictEqual(api.punctReplacement(' ', 'space'), '　');
assert.strictEqual(JSON.stringify(api.quoteIssuesFromLines(['他说：“你好。”'])), '[]');
const unclosed = api.quoteIssuesFromLines(['他说：“你好。']);
assert.strictEqual(unclosed.length, 1);
assert.strictEqual(unclosed[0].direction, 'forward');
const jp = api.quoteIssuesFromLines(['「東京へ行く」と彼は言った。']);
assert.strictEqual(JSON.stringify(jp), '[]');
console.log('PUNCTUATION_CORE_TEST: PASS');
