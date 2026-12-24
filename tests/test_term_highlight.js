// Term highlight terms are pure; E379 single-Han eligibility and apply ranges.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'term-highlight.js'), 'utf8');

class FakeRange {
  constructor(log) { this.log = log; }
  compareBoundaryPoints() { return this.log; }
}
FakeRange.START_TO_END = 1;
FakeRange.END_TO_START = 2;

function load(extra) {
  const context = Object.assign({ window: {}, console, JSON, Array, String, Object, Number, Map, Set, WeakMap }, extra || {});
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context);
  return context;
}

function termsView(hits) {
  const context = load();
  return context.window.SerapiTermHighlight.create({
    document: { querySelectorAll() { return []; }, createTreeWalker() { return { nextNode() { return false; } }; } },
    selectHits: () => hits,
    scheduleHighlightView() {},
    Range: FakeRange,
    Highlight: function Highlight() {},
  });
}

const plain = (list) => JSON.parse(JSON.stringify(list));

// Existing rule: trimmed TB terms of two or more characters, deduped, longest first.
const V = termsView([
  { type: 'TB', src: 'alpha', tgt: 'beta' },
  { type: 'TB', src: 'alpha', tgt: 'alphabet' },
  { type: 'TM', src: 'ignored', tgt: 'ignored' },
]);
assert.deepStrictEqual(plain(V.termsForSide('src')), ['alpha']);
assert.deepStrictEqual(plain(V.termsForSide('tgt')), ['alphabet', 'beta']);
assert.ok(V.terms().includes('alpha'));
V.apply({ force: true });

// E379: a trimmed single Han character is highlightable. Common, Ext A,
// compatibility and astral (surrogate-pair) Han each count as one character.
// Single Latin letters/digits/punctuation/space and non-Han singletons stay out.
const single = termsView([
  { type: 'TB', src: ' 猫 ', tgt: '狗' },
  { type: 'TB', src: '㐀', tgt: '𠮷' },
  { type: 'TB', src: '\uF900', tgt: 'a' },
  { type: 'TB', src: '7', tgt: '.' },
  { type: 'TB', src: ' ', tgt: '😀' },
  { type: 'TB', src: 'あ', tgt: '한' },
  { type: 'TB', src: '猫', tgt: '狗' },
  { type: 'TM', src: '猫', tgt: '狗' },
]);
assert.deepStrictEqual(plain(single.termsForSide('src')), ['猫', '㐀', '\uF900']);
assert.deepStrictEqual(plain(single.termsForSide('tgt')), ['𠮷', '狗']);
assert.deepStrictEqual(plain(single.terms()), ['𠮷', '猫', '㐀', '\uF900', '狗']);

// The per-side cap and longest-first sort are unchanged.
const many = termsView(Array.from({ length: 90 }, (_, i) => (
  { type: 'TB', src: String.fromCodePoint(0x4e00 + i), tgt: 'zz' }
)));
assert.equal(many.termsForSide('src').length, 80);
assert.equal(many.termsForSide('src')[0], String.fromCodePoint(0x4e00));

// E379 apply path: a single-Han term becomes a CSS Custom Highlight range;
// a single Latin letter in the same text is not highlighted.
const tgtNode = { nodeValue: '猫とA。', parentElement: { closest: () => null } };
const root = { isConnected: true };
const highlights = new Map();
function Highlight() { this.items = []; }
Highlight.prototype.add = function add(range) { this.items.push(range); };
Highlight.prototype.clear = function clear() { this.items = []; };
Highlight.prototype.delete = function del(range) {
  this.items = this.items.filter((item) => item !== range);
};
const document = {
  querySelectorAll: (selector) => (selector.includes('target-text') ? [root] : []),
  createTreeWalker: () => {
    const nodes = [tgtNode];
    let index = -1;
    return { get currentNode() { return nodes[index]; }, nextNode() { index += 1; return index < nodes.length; } };
  },
  createRange: () => ({
    startContainer: null, startOffset: 0, endContainer: null, endOffset: 0,
    setStart(node, offset) { this.startContainer = node; this.startOffset = offset; },
    setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; },
  }),
};
const applyContext = load({
  CSS: { highlights }, Highlight, NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 }, document,
});
const A = applyContext.window.SerapiTermHighlight.create({
  document,
  selectHits: () => [
    { type: 'TB', src: '猫', tgt: '猫' },
    { type: 'TB', src: 'A', tgt: 'A' },
  ],
  scheduleHighlightView() {},
  Range: function Range() {},
  Highlight,
});
A.apply({ force: true });
const highlight = highlights.get('serapi-term-tgt');
assert.ok(highlight, 'target highlight exists');
assert.equal(highlight.items.length, 1, 'only the single Han character is highlighted');
const range = highlight.items[0];
assert.equal(range.startContainer, tgtNode);
assert.equal(range.endContainer, tgtNode);
assert.equal(range.startOffset, 0);
assert.equal(range.endOffset, 1);
console.log('TERM_HIGHLIGHT_TEST: PASS');
