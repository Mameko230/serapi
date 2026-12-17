// Term overlap queries must use flat offsets, not O(ranges) boundary comparisons.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const prefixNode = { nodeValue: 'xx', parentElement: { closest: () => null } };
const textNode = { nodeValue: 'abXcd', parentElement: { closest: () => null } };
const root = { isConnected: true };
const highlights = new Map();
function Highlight() { this.items = []; }
Highlight.prototype.add = function add(range) { this.items.push(range); };
Highlight.prototype.clear = function clear() { this.items = []; };
Highlight.prototype.delete = function del(range) { this.items = this.items.filter((item) => item !== range); };
const document = {
  querySelectorAll: (selector) => (selector.includes('target-text') ? [root] : []),
  createTreeWalker: () => {
    const nodes = [prefixNode, textNode];
    let index = -1;
    return { get currentNode() { return nodes[index]; }, nextNode() { index += 1; return index < nodes.length; } };
  },
  createRange: () => ({
    startContainer: null, startOffset: 0, endContainer: null, endOffset: 0,
    setStart(node, offset) { this.startContainer = node; this.startOffset = offset; },
    setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; },
  }),
};
const context = {
  window: { CSS: { highlights }, Highlight, Range: function Range() {} },
  document, NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
  CSS: { highlights }, console, JSON, Array, String, Object, Number, Map, Set, WeakMap,
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'term-highlight.js'), 'utf8'), context);
const V = context.window.SerapiTermHighlight.create({
  document,
  selectHits: () => [{ type: 'TB', src: 'ab', tgt: 'cd' }, { type: 'TB', src: 'zz', tgt: 'ab' }],
  scheduleHighlightView() {},
  Range: function Range() {},
  Highlight,
});
const candidate = (start, end) => ({
  startContainer: textNode, startOffset: start, endContainer: textNode, endOffset: end,
  compareBoundaryPoints() { throw new Error('indexed overlap must not use compareBoundaryPoints'); },
});
assert.strictEqual(V.overlapsTerm(candidate(0, 1)), false, 'no index means no overlaps');
V.apply({ force: true });
assert.strictEqual(V.overlapsTerm(candidate(0, 1)), true);
assert.strictEqual(V.overlapsTerm(candidate(1, 2)), true);
assert.strictEqual(V.overlapsTerm(candidate(2, 3)), false, 'the gap between merged intervals is not a term');
assert.strictEqual(V.overlapsTerm(candidate(3, 5)), true);
assert.strictEqual(V.overlapsTerm(candidate(0, 5)), true);
assert.strictEqual(V.overlapsTerm(candidate(0, 0)), false);
// A prefix sibling grows while the term's own node/offset ranges stay equal.
// Ranges need no replacement, but flat overlap offsets still shift by one.
prefixNode.nodeValue = 'xxx';
V.apply({ targetOnly: true });
assert.strictEqual(V.overlapsTerm(candidate(1, 2)), true, 'shifted flat index must stay in sync with unchanged ranges');
assert.strictEqual(V.overlapsTerm(candidate(2, 3)), false);
// Re-indexing one root after text changes must move the offsets.
textNode.nodeValue = 'xxabyycdzz';
V.apply({ targetOnly: true });
assert.strictEqual(V.overlapsTerm(candidate(0, 2)), false);
assert.strictEqual(V.overlapsTerm(candidate(2, 4)), true);
console.log('TERM_OVERLAP_INDEX_TEST: PASS');
