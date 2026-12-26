// Feature audit: sentenceTail must cover a sentence-ending punctuation run even
// when the run is split across adjacent DOM text nodes. Otherwise replace-tail
// only selects the first node's share and accepting the ghost duplicates the
// remaining punctuation. synthetic: true — synthetic text and fake DOM only.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = { window: {}, console, JSON, Array, Object, String, Number, Math, Set, Map, Float64Array };
context.window = context;
vm.createContext(context);
for (const name of ['inline-assist-core.js', 'inline-assist-v3-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8'), context);
}
const v3 = context.SerapiInlineAssistV3Core;

function textNode(value) {
  return { nodeType: 3, nodeValue: value, childNodes: [] };
}
function tagPill() {
  const el = {
    nodeType: 1, tagName: 'SPAN', childNodes: [], _pill: true,
    classList: { contains(name) { return name === 'tag-pill'; } },
  };
  return el;
}
function rootOf(children) {
  return { nodeType: 1, tagName: 'DIV', childNodes: children, classList: { contains() { return false; } } };
}
function fakeDoc() {
  return {
    createRange() {
      return {
        startContainer: null, startOffset: 0, endContainer: null, endOffset: 0,
        setStart(node, offset) { this.startContainer = node; this.startOffset = offset; },
        setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; },
      };
    },
  };
}

// 1) Terminal run split across two adjacent text nodes ("。" + "！"): the tail
// text and the returned range must include both nodes.
{
  const a = textNode('译文');
  const b = textNode('。');
  const c = textNode('！');
  const root = rootOf([a, b, c]);
  const tail = v3.sentenceTail({ startContainer: b, startOffset: 0 }, root, fakeDoc());
  assert.ok(tail, 'a tail starting at the split terminal run is returned');
  assert.strictEqual(tail.text, '。！',
    'the tail text covers terminal punctuation split across adjacent text nodes');
  assert.strictEqual(tail.pure, true, 'plain split text stays pure');
  assert.ok(tail.range, 'a replacement range is returned');
  assert.strictEqual(tail.range.startContainer, b);
  assert.strictEqual(tail.range.startOffset, 0);
  assert.strictEqual(tail.range.endContainer, c,
    'the replacement range ends in the node holding the rest of the terminal run');
  assert.strictEqual(tail.range.endOffset, 1,
    'the replacement range covers the final terminal character');
}

// 2) The run continues across three text nodes and stops before non-terminal
// text in the last node.
{
  const a = textNode('译文');
  const b = textNode('。');
  const c = textNode('！');
  const d = textNode('？tail');
  const root = rootOf([a, b, c, d]);
  const tail = v3.sentenceTail({ startContainer: b, startOffset: 0 }, root, fakeDoc());
  assert.ok(tail);
  assert.strictEqual(tail.text, '。！？', 'the terminal run spans three adjacent text nodes');
  assert.strictEqual(tail.range.endContainer, d);
  assert.strictEqual(tail.range.endOffset, 1, 'the range stops right after the last terminal char');
}

// 3) Starting inside a text node whose terminal run continues in the next
// node still covers the whole run.
{
  const a = textNode('译文。');
  const b = textNode('！');
  const root = rootOf([a, b]);
  const tail = v3.sentenceTail({ startContainer: a, startOffset: 2 }, root, fakeDoc());
  assert.ok(tail);
  assert.strictEqual(tail.text, '。！', 'a run beginning at the end of one node continues into the next');
  assert.strictEqual(tail.range.endContainer, b);
  assert.strictEqual(tail.range.endOffset, 1);
}

// 4) A Tag after the terminal run ends the tail before the Tag and stays pure
// (the range never touches the Tag pill).
{
  const a = textNode('译文');
  const b = textNode('。');
  const pill = tagPill();
  const d = textNode('next');
  const root = rootOf([a, b, pill, d]);
  const tail = v3.sentenceTail({ startContainer: b, startOffset: 0 }, root, fakeDoc());
  assert.ok(tail);
  assert.strictEqual(tail.text, '。', 'a Tag after the run is not pulled into the tail text');
  assert.strictEqual(tail.pure, true, 'a Tag after the sentence end does not make the tail impure');
  assert.strictEqual(tail.range.endContainer, b);
  assert.strictEqual(tail.range.endOffset, 1);
}

// 5) A Tag before the sentence end still marks the tail impure.
{
  const a = textNode('译文');
  const pill = tagPill();
  const c = textNode('。');
  const root = rootOf([a, pill, c]);
  const tail = v3.sentenceTail({ startContainer: a, startOffset: 0 }, root, fakeDoc());
  assert.ok(tail);
  assert.strictEqual(tail.text, '译文。');
  assert.strictEqual(tail.pure, false, 'a Tag inside the sentence keeps the tail impure');
  assert.strictEqual(tail.range.endContainer, c);
  assert.strictEqual(tail.range.endOffset, 1);
}

// 6) Regression: the ordinary single-text-node tail is unchanged.
{
  const a = textNode('打开旧的尾句。');
  const root = rootOf([a]);
  const tail = v3.sentenceTail({ startContainer: a, startOffset: 2 }, root, fakeDoc());
  assert.ok(tail);
  assert.strictEqual(tail.text, '旧的尾句。');
  assert.strictEqual(tail.pure, true);
  assert.strictEqual(tail.range.startContainer, a);
  assert.strictEqual(tail.range.startOffset, 2);
  assert.strictEqual(tail.range.endContainer, a);
  assert.strictEqual(tail.range.endOffset, a.nodeValue.length);
}

// 7) Regression: a tail with no terminal punctuation runs to the end of the
// visible text and stays pure.
{
  const a = textNode('没有句号');
  const b = textNode('的尾句');
  const root = rootOf([a, b]);
  const tail = v3.sentenceTail({ startContainer: b, startOffset: 1 }, root, fakeDoc());
  assert.ok(tail);
  assert.strictEqual(tail.text, '尾句');
  assert.strictEqual(tail.pure, true);
  assert.strictEqual(tail.range.endContainer, b);
  assert.strictEqual(tail.range.endOffset, 3);
}

console.log('AUDIT_FEATURE_INLINE_ASSIST_TEST: PASS');
