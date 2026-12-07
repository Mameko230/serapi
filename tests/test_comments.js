// comments 纯函数：HTTP 注释文本 + 锚点范围映射。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { transformEsmModule } = require(path.join(__dirname, '..', 'electron', 'bridge-esm'));

const c = { window: null };
c.window = c;
vm.createContext(c);
vm.runInContext(transformEsmModule(fs.readFileSync(path.join(__dirname, '..', 'bridge', 'comments.js'), 'utf8'), 'comments.js'),
  c, { filename: 'comments.js' });
const C = c.__mdComments;

assert.deepStrictEqual(JSON.parse(JSON.stringify(C.texts([
  '  plain  ',
  { text: 'a' },
  { commentText: 'b' },
  { content: 'c' },
  { message: 'd' },
  { comment: { text: 'e' } },
  { text: '   ' },
]))), ['plain', 'a', 'b', 'c', 'd', 'e']);

assert.deepStrictEqual(JSON.parse(JSON.stringify(C.ranges([
  { commentId: 3, range: { start: 2, length: 4 }, byMe: true },
  { commentId: 4, range: { start: 0, length: 0 } },
  { commentId: 5 },
]))), [{ from: 2, to: 6, commentId: '3', own: true }]);

console.log('COMMENTS_TEST: PASS');
