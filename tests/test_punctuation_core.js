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
assert.deepStrictEqual([0xff30, 0xff0e, 0xff33, 0xff0e].map((cp) => api.punctKind(String.fromCodePoint(cp))),
  ['', 'full', '', 'full'], 'E308: fullwidth Latin letters in Ｐ．Ｓ． are not punctuation; the periods are');
// E308: fullwidth Latin letters/digits are text, not fullwidth punctuation.
for (const cp of [0xff10, 0xff19, 0xff21, 0xff30, 0xff33, 0xff41, 0xff5a]) {
  const ch = String.fromCodePoint(cp);
  assert.strictEqual(api.punctKind(ch), '', `U+${cp.toString(16).toUpperCase()} must not classify as punctuation`);
  assert.strictEqual(api.punctReplacement(ch, 'full'), '',
    `U+${cp.toString(16).toUpperCase()} must not convert to halfwidth`);
}
// CJK letters/numbers/marks and non-punctuation symbols in the 3000 block.
for (const cp of [0x3005, 0x3006, 0x3007, 0x3021, 0x3029, 0x3038, 0x303a, 0x303b, 0x303c, 0x302a, 0x3031]) {
  assert.strictEqual(api.punctKind(String.fromCodePoint(cp)), '',
    `CJK text mark U+${cp.toString(16).toUpperCase()} must not classify as punctuation`);
}
for (const cp of [0x3004, 0x3012, 0x3013, 0x3020, 0x3036, 0x3037, 0x303e, 0x303f]) {
  assert.strictEqual(api.punctKind(String.fromCodePoint(cp)), '',
    `CJK symbol U+${cp.toString(16).toUpperCase()} must not classify as punctuation`);
}
// Actual punctuation in the same blocks still classifies and converts.
assert.strictEqual(api.punctKind(String.fromCodePoint(0x3003)), 'full');
assert.strictEqual(api.punctKind(String.fromCodePoint(0x301c)), 'full');
assert.strictEqual(api.punctKind(String.fromCodePoint(0x303d)), 'full');
assert.strictEqual(api.punctKind('＋'), 'full');
assert.strictEqual(api.punctKind('～'), 'full');
assert.strictEqual(api.punctKind('＃'), 'full');
assert.strictEqual(api.punctReplacement('，', 'full'), ',');
assert.strictEqual(api.punctReplacement('＋', 'full'), '+');
assert.strictEqual(api.punctReplacement(' ', 'space'), '　');
assert.strictEqual(JSON.stringify(api.quoteIssuesFromLines(['他说：“你好。”'])), '[]');
const unclosed = api.quoteIssuesFromLines(['他说：“你好。']);
assert.strictEqual(unclosed.length, 1);
assert.strictEqual(unclosed[0].direction, 'forward');
const jp = api.quoteIssuesFromLines(['「東京へ行く」と彼は言った。']);
assert.strictEqual(JSON.stringify(jp), '[]');
console.log('PUNCTUATION_CORE_TEST: PASS');
