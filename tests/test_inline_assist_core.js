// Inline assist T1 pure core: term prefix candidates and DOM caret fragments.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, JSON, Array, String, Object, Number, Math };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'inline-assist-core.js'), 'utf8'), context);
const core = context.window.SerapiInlineAssistCore;

function text(value) {
  return { nodeType: 3, nodeValue: value };
}
function element(tag, children, classes) {
  const el = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    childNodes: [],
    classList: { contains: (name) => (classes || []).includes(name) },
  };
  for (const child of children || []) el.childNodes.push(child);
  return el;
}

assert.strictEqual(core.currentFragment('质量检测'), '质量检测');
assert.strictEqual(core.currentFragment('前面 质量检'), '质量检');
assert.strictEqual(core.currentFragment('前面，质量检'), '质量检');
assert.strictEqual(core.currentFragment('质量检，'), '');
assert.strictEqual(core.currentFragment('质量\u200b检'), '质量检');
assert.strictEqual(core.currentFragment('abc_'), '');

const first = text('质量');
const pill = element('span', [text('TagLabel')], ['tag-pill']);
const afterTag = text('检测');
const line = element('div', [first, pill, afterTag]);
assert.strictEqual(core.fragmentBeforeCaret({ startContainer: afterTag, startOffset: 1 }, line), '检');
assert.strictEqual(core.fragmentBeforeCaret({ startContainer: afterTag, startOffset: 2 }, line), '检测');
assert.strictEqual(core.fragmentBeforeCaret({ startContainer: line, startOffset: 3 }, line), '检测');
assert.strictEqual(core.fragmentBeforeCaret({ startContainer: line, startOffset: 1 }, line), '质量');
assert.strictEqual(core.fragmentBeforeCaret({ startContainer: text('elsewhere'), startOffset: 0 }, line), '');

const br = element('br', []);
const brLine = element('div', [text('前'), br, text('后')]);
assert.strictEqual(core.fragmentBeforeCaret({ startContainer: brLine.childNodes[2], startOffset: 1 }, brLine), '后');

const nested = element('span', [text('质量')]);
const nestedLine = element('div', [text('前 '), nested]);
assert.strictEqual(core.fragmentBeforeCaret({ startContainer: nested.childNodes[0], startOffset: 2 }, nestedLine), '质量');

const baseHits = [
  { type: 'TM', src: '质量检测', tgt: '质量检测 TM' },
  { type: 'TB', src: '质量检测', tgt: '质量检测', tbGuid: 'synthetic-tb' },
  { type: 'TB', src: '质量保证', tgt: '质量保证', tbGuid: 'synthetic-tb' },
  { type: 'TB', src: '原文没有', tgt: '质量检测扩展', tbGuid: 'synthetic-tb' },
];
let cand = core.termPrefixCandidate({ hits: baseHits, source: '请确认质量检测结果', fragment: '质量' });
assert.strictEqual(JSON.stringify(cand), JSON.stringify({
  kind: 'term-prefix',
  label: '术语补全',
  targetText: '质量检测',
  fragment: '质量',
  suffix: '检测',
  displayText: '检测',
}));
assert.strictEqual(core.termPrefixCandidate({ hits: baseHits, source: '请确认质量检测结果', fragment: '我们，质量' }).fragment, '质量');
assert.strictEqual(core.termPrefixCandidate({ hits: baseHits, source: '请确认质量检测结果', fragment: '质量检测' }), null);
assert.strictEqual(core.termPrefixCandidate({ hits: baseHits, source: '请确认质量检测结果', fragment: '质量确' }), null);
assert.strictEqual(core.termPrefixCandidate({ hits: baseHits, source: '没有源术语', fragment: '质量' }), null);
assert.strictEqual(core.termPrefixCandidate({ hits: [{ type: 'TM', src: '质量检测', tgt: '质量检测' }], source: '质量检测', fragment: '质量' }), null);
assert.strictEqual(core.termPrefixCandidate({ hits: baseHits, source: '请确认质量检测结果', fragment: '' }), null);
assert.strictEqual(core.sourceHasTerm('Quality Test', 'quality'), true);
assert.strictEqual(core.sourceHasTerm('Quality Test', 'missing'), false);

const ordered = [
  { type: 'TB', src: '质量', tgt: '质量检查' },
  { type: 'TB', src: '质量', tgt: '质量检测' },
];
assert.strictEqual(core.termPrefixCandidate({ hits: ordered, source: '质量', fragment: '质量' }).targetText, '质量检查');
console.log('INLINE_ASSIST_CORE_TEST: PASS');
