// Target caret: text node collection and selection offset measurement.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 } };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'target-caret.js'), 'utf8'), context);

const nodes = [
  { nodeValue: 'abc', parentElement: { closest: () => null } },
  { nodeValue: 'def', parentElement: { closest: () => null } },
];
let index = -1;
const walker = { currentNode: null, nextNode() { index += 1; if (index >= nodes.length) return false; this.currentNode = nodes[index]; return true; } };
const selection = {
  rangeCount: 1,
  getRangeAt: () => ({ startContainer: nodes[0], startOffset: 2 }),
};
const document = {
  createTreeWalker: () => walker,
  createRange: () => { let end = 0; return { selectNodeContents() {}, setEnd(node, offset) { end = offset; }, toString: () => 'abcdef'.slice(0, 2 + end - 2), getBoundingClientRect: () => ({}) }; },
};
context.window.getSelection = () => selection;
const api = context.window.SerapiTargetCaret.create({
  document,
  window: context.window,
  targetElementOf: (node) => (node ? { closest: () => null } : null),
  revealCodeRow: () => {},
  focusTargetLine: () => {},
});
const collected = api.nodes({ contains: () => true });
assert.strictEqual(collected.length, 2);
assert.strictEqual(api.offset({ contains: () => true }), 2);
console.log('TARGET_CARET_TEST: PASS');
