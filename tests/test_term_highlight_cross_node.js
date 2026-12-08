// Terms may cross text-node boundaries: "@" + Latin token must highlight.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const atNode = { nodeValue: '@', parentElement: { closest: () => null } };
const latinNode = { nodeValue: 'inuwarai_123zxc', parentElement: { closest: () => null } };
const root = { isConnected: true };
const ranges = [];
const Highlight = function Highlight() { this.items = []; };
Highlight.prototype.add = function add(range) { this.items.push(range); };
Highlight.prototype.clear = function clear() { this.items = []; };
Highlight.prototype.delete = function del(range) {
  this.items = this.items.filter((item) => item !== range);
};
const highlights = new Map();
const document = {
  querySelectorAll: (selector) => (selector.includes('target-text') ? [root] : []),
  createTreeWalker: () => {
    const nodes = [atNode, latinNode];
    let index = -1;
    return { get currentNode() { return nodes[index]; }, nextNode() { index += 1; return index < nodes.length; } };
  },
  createRange: () => ({
    start: null, end: null,
    setStart(node, offset) { this.start = { node, offset }; },
    setEnd(node, offset) { this.end = { node, offset }; },
  }),
};
const context = {
  window: { CSS: { highlights }, Highlight, Range: function Range() {} },
  document, NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
  CSS: { highlights }, console, JSON, Array, String, Object, Number, Map, Set,
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'term-highlight.js'), 'utf8'), context);
const V = context.window.SerapiTermHighlight.create({
  document,
  selectHits: () => [{ type: 'TB', src: '@inuwarai_123zxc', tgt: '@inuwarai_123zxc' }],
  scheduleHighlightView() {},
  Range: function Range() {},
  Highlight,
});
V.apply({ force: true });
const highlight = highlights.get('serapi-term-tgt');
assert.ok(highlight, 'target highlight exists');
assert.equal(highlight.items.length, 1, 'one range across the split text nodes');
const range = highlight.items[0];
assert.equal(range.start.node, atNode);
assert.equal(range.end.node, latinNode);
assert.equal(range.start.offset, 0);
assert.equal(range.end.offset, 'inuwarai_123zxc'.length);
console.log('TERM_HIGHLIGHT_CROSS_NODE_TEST: PASS');
