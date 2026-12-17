// Inline assist T1 pure core: term prefix candidates and DOM caret fragments.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, JSON, Array, String, Object, Number, Math };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'inline-assist-core.js'), 'utf8'), context);
const core = context.window.SerapiInlineAssistCore;
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'inline-assist-v2-core.js'), 'utf8'), context);
const v2 = context.window.SerapiInlineAssistV2;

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
assert.strictEqual(v2.textBeforeCaret({ startContainer: afterTag, startOffset: 2 }, line), '质量\uFFFC检测');
assert.strictEqual(v2.textBeforeCaret({ startContainer: line, startOffset: 1 }, line), '质量');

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

// T2: near correction is literal and bounded; prefix completion always wins
// before it because controller calls near only after prefix returns null.
assert.strictEqual(core.editDistance('质量检测', '质量检查'), 1);
let near = core.nearTermCandidate({ hits: baseHits, source: '请确认质量检测结果', fragment: '质量检查' });
assert.strictEqual(JSON.stringify(near), JSON.stringify({
  kind: 'term-correct', label: '近形纠错', targetText: '质量检测', fragment: '质量检查',
  suffix: '质量检测', displayText: '质量检测',
}));
assert.strictEqual(core.nearTermCandidate({ hits: baseHits, source: '请确认质量检测结果', fragment: '质量确' }), null, '4 chars allow distance <=1 only');
assert.strictEqual(core.nearTermCandidate({ hits: baseHits, source: '请确认质量检测结果', fragment: '质量检测' }), null, 'exact/prefix text is not a correction');
assert.strictEqual(core.nearTermCandidate({ hits: baseHits, source: '没有源术语', fragment: '质量检查' }), null, 'source term must occur');
assert.strictEqual(core.nearTermCandidate({ hits: [{ type: 'TM', src: '质量检测', tgt: '质量检测' }], source: '质量检测', fragment: '质量检查' }), null, 'TM is not a TB term');
const longHits = [{ type: 'TB', src: '质量检测报告书', tgt: '质量检测报告书' }];
assert.strictEqual(core.nearTermCandidate({ hits: longHits, source: '质量检测报告书', fragment: '质量确保报告书' }).kind, 'term-correct', '7+ chars allow distance <=2');
const shortHits = [{ type: 'TB', src: '质量检', tgt: '质量检' }];
assert.strictEqual(core.nearTermCandidate({ hits: shortHits, source: '质量检', fragment: '质量确' }), null, '3-char target has no near correction');
const twoNear = [
  { type: 'TB', src: '质量检测', tgt: '质量检查' },
  { type: 'TB', src: '质量检测', tgt: '质量检测' },
];
assert.strictEqual(core.nearTermCandidate({ hits: twoNear, source: '质量检测', fragment: '质量检察' }).targetText, '质量检查', 'TB hit order is the ranking');

// The correction needs the exact DOM start of the trailing fragment so Tab
// replaces only what the ghost proposed. It must not cross text-node, span or
// tag boundaries.
const flat = text('前质量检查');
const flatLine = element('div', [flat]);
assert.strictEqual(core.fragmentSelectionStart({ startContainer: flat, startOffset: 5 }, flatLine, '质量检查').startOffset, 1);
const before = text('前');
const insideSpan = text('质量');
const span = element('span', [insideSpan]);
const after = text('检查');
const selectionLine = element('div', [before, span, after]);
let start = core.fragmentSelectionStart({ startContainer: after, startOffset: 2 }, selectionLine, '质量检查');
assert.strictEqual(start.startContainer, insideSpan);
assert.strictEqual(start.startOffset, 0);
const tagLine = element('div', [text('前'), element('span', [text('TAG')], ['tag-pill']), text('质量检查')]);
assert.strictEqual(core.fragmentSelectionStart({ startContainer: tagLine.childNodes[2], startOffset: 4 }, tagLine, '质量检查').startOffset, 0);
const zwLine = element('div', [text('质\u200b量检查')]);
assert.strictEqual(core.fragmentSelectionStart({ startContainer: zwLine.childNodes[0], startOffset: 5 }, zwLine, '质量检查').startOffset, 0);
assert.strictEqual(core.fragmentSelectionStart({ startContainer: flat, startOffset: 5 }, flatLine, '不匹配'), null);

// S1: minimal source sentence split, normalization, variable protection and
// conservative previous-row pairing. No target alignment and no fuzzy match.
assert.strictEqual(JSON.stringify(core.splitSentences('第一句！！ 第二句？ 最后一句')), JSON.stringify(['第一句！！', '第二句？', '最后一句']));
assert.strictEqual(JSON.stringify(core.splitSentences('第一句。\n第二句。\n\n第三句')), JSON.stringify(['第一句。', '第二句。', '第三句']));
assert.strictEqual(JSON.stringify(core.splitSentences('What?! OK. Next')), JSON.stringify(['What?!', 'OK.', 'Next']));
assert.strictEqual(JSON.stringify(core.splitSentences('没有句末标点')), JSON.stringify(['没有句末标点']));
assert.strictEqual(JSON.stringify(core.splitSentences('  \n ')), '[]');
assert.strictEqual(core.normalizeSentence('　你好，世界！ '), '你好,世界!');
assert.strictEqual(core.normalizeSentence('ＡＢＣ１２３。'), 'ABC123.');
assert.strictEqual(core.normalizeSentence('Hello {name}!'), 'Hello{name}!');
assert.notStrictEqual(core.normalizeSentence('Hello {name}!'), core.normalizeSentence('Hello {user}!'));
assert.strictEqual(core.normalizeSentence('Hello {name}!'), core.normalizeSentence('Hello{name}！'));
assert.strictEqual(core.normalizeSentence('Value %1$s and %(who)s'), 'Value%1$sand%(who)s');
assert.notStrictEqual(core.normalizeSentence('ABC'), core.normalizeSentence('abc'), 'case is not folded');
assert.strictEqual(JSON.stringify(core.pairSentenceUnits('甲。乙。', 'A. B.')), JSON.stringify({ source: ['甲。', '乙。'], target: ['A.', 'B.'] }));
assert.strictEqual(core.pairSentenceUnits('甲。乙。', 'A.'), null);
assert.strictEqual(core.pairSentenceUnits('甲。', '   '), null);
assert.strictEqual(JSON.stringify(core.pairSentenceUnits('无标点', '没有标点')), JSON.stringify({ source: ['无标点'], target: ['没有标点'] }));

const reuseRows = [
  { no: 1, src: 'A. Repeat. C.', tgt: '甲。旧一。丙。' },
  { no: 2, src: 'A. Repeat. C.', tgt: '甲。旧二。丙。' },
  { no: 4, src: 'Opening. Repeat. Closing.', tgt: '开场。最新。结束。' },
  { no: 5, src: 'Repeat.', tgt: '不能取当前行。' },
  { no: 3, src: 'Repeat. Extra.', tgt: '数量不等。' },
];
let reuse = core.sentenceReuseCandidate({ currentNo: 5, currentSource: 'Before. Repeat. After.', rows: reuseRows });
assert.ok(reuse);
assert.strictEqual(reuse.kind, 'sentence-reuse');
assert.strictEqual(reuse.label, '句级复用');
assert.strictEqual(reuse.targetText, '最新。');
assert.strictEqual(reuse.rowNo, 4);
assert.strictEqual(reuse.sourceIndex, 1);
assert.strictEqual(reuse.targetIndex, 1);
assert.strictEqual(core.sentenceReuseCandidate({ currentNo: 5, currentSource: 'Before. Repeat. After.', rows: [
  { no: 2, src: 'Repeat. Extra.', tgt: '数量不等。' },
] }), null, 'conservative pairing refuses unequal sentence counts');
assert.strictEqual(core.sentenceReuseCandidate({ currentNo: 5, currentSource: 'Before. Similar sentence. After.', rows: reuseRows }), null, 'S1 does not fuzzy-match sentences');
assert.strictEqual(core.sentenceReuseCandidate({ currentNo: 5, currentSource: 'Hello {user}!', rows: [
  { no: 3, src: 'Hello {name}!', tgt: '你好。' },
] }), null, 'variables must match literally');
assert.strictEqual(core.sentenceReuseCandidate({ currentNo: 5, currentSource: 'Hello {user}!', rows: [
  { no: 3, src: 'Hello {user}!', tgt: '你好。' },
] }).targetText, '你好。');
assert.strictEqual(core.sentenceReuseCandidate({ currentNo: 5, currentSource: 'Hello, world!', rows: [
  { no: 3, src: 'Hello，world！', tgt: '你好，世界！' },
] }).targetText, '你好，世界！', 'width/space/punctuation normalization only affects the match key');
assert.strictEqual(core.sentenceReuseCandidate({ currentNo: 5, currentSource: 'Repeat.', rows: [
  { no: 3, src: 'Repeat.', tgt: '' },
] }), null, 'empty target is not a candidate');

// S2: canonical run lines -> token stream -> sentence-sized token groups.
// Tags stay inside their sentence and sentence text still follows the S1 rules.
const sentenceTag = { t: 'tag', name: 'b', display: 'B', attrs: { name: 'b' } };
let units = core.sentenceUnitsFromTokens([{ t: 'text', v: 'First. Second!' }]);
assert.strictEqual(units.length, 2);
assert.strictEqual(units[0].text, 'First.');
assert.strictEqual(JSON.stringify(units[0].tokens), JSON.stringify([{ t: 'text', v: 'First.' }]));
assert.strictEqual(units[1].text, 'Second!');
units = core.sentenceUnitsFromTokens([
  { t: 'text', v: 'Before' }, sentenceTag, { t: 'text', v: '。 After。' },
]);
assert.strictEqual(JSON.stringify(units.map((unit) => unit.text)), JSON.stringify(['Before。', 'After。']));
assert.strictEqual(units[0].tokens[1], sentenceTag, 'a tag stays in the sentence where it occurs');
units = core.sentenceUnitsFromTokens([
  { t: 'text', v: 'Hello.' }, sentenceTag, { t: 'text', v: ' Next?' },
]);
assert.strictEqual(units[0].text, 'Hello.');
assert.strictEqual(units[0].tokens[1], sentenceTag, 'a tag immediately after terminal punctuation stays with that sentence');
assert.strictEqual(units[1].text, 'Next?');
units = core.sentenceUnitsFromTokens([
  { t: 'text', v: 'A.' }, { t: 'newline' }, { t: 'text', v: ' B.' },
]);
assert.strictEqual(JSON.stringify(units.map((unit) => unit.text)), JSON.stringify(['A.', 'B.']));
units = core.sentenceUnitsFromTokens([
  { t: 'text', v: ' What' }, sentenceTag, { t: 'text', v: '!? ' },
]);
assert.strictEqual(units[0].text, 'What!?', 'terminal punctuation runs may span tags');
assert.strictEqual(units[0].tokens[0].v, 'What');
assert.strictEqual(units[0].tokens[1], sentenceTag);
assert.strictEqual(units[0].tokens[2].v, '!?');
assert.strictEqual(core.sentenceUnitsFromTokens([{ t: 'text', v: ' \n ' }]).length, 0);
const runLines = [
  [{ t: 'text', v: 'One. ' }, { t: 'tag', token: sentenceTag }],
  [{ t: 'text', v: 'Two.' }],
];
assert.strictEqual(JSON.stringify(core.lineRunsToTokens(runLines).map((token) => token.t)), JSON.stringify(['text', 'tag', 'newline', 'text']));
assert.strictEqual(JSON.stringify(core.sentenceUnitsFromTokens(core.lineRunsToTokens(runLines)).map((unit) => unit.text)), JSON.stringify(['One.', 'Two.']));

// v2 pure context: a completed prior sentence identifies the next source
// sentence; an empty multi-sentence target stays ambiguous.
assert.strictEqual(JSON.stringify(v2.sentencePrefixState('第一句译文。').completed), '1');
assert.strictEqual(v2.sentencePrefixState('第一句译文。').prefix, '');
assert.strictEqual(v2.sentencePrefixState('第一句译文。打开').prefix, '打开');
assert.strictEqual(v2.sentencePrefixState('第一句译文。打开\n').prefix, '');
assert.strictEqual(v2.sentencePrefixState('Wait?! Next').completed, 1);
assert.strictEqual(v2.sentencePrefixState('Wait?! Next').prefix, ' Next');
const v2Rows = [
  { no: 8, src: '設定画面を開きます。', tgt: '打开设置界面。' },
  { no: 5, src: '変更を保存します。', tgt: '保存更改。' },
];
const ctxInput = { currentNo: 10, sourceUnits: ['設定画面を開きます。', '変更を保存します。'], rows: v2Rows, hits: [], targetBefore: '打开设置界面。' };
assert.strictEqual(v2.pickSentenceCandidate(ctxInput).rowNo, 5);
assert.strictEqual(v2.pickSentenceCandidate(ctxInput).targetText, '保存更改。');
assert.strictEqual(v2.pickSentenceCandidate({ ...ctxInput, targetBefore: '' }), null,
  'empty target with multiple source sentences must not guess a sentence');
const prefixInput = { currentNo: 6, sourceUnits: ['設定画面を開きます。'], rows: [
  { no: 3, src: '設定画面を開きます。', tgt: '打开设置界面。' },
], hits: [], targetBefore: '打开' };
const continuation = v2.pickSentenceCandidate(prefixInput);
assert.strictEqual(continuation.kind, 'sentence-continuation');
assert.strictEqual(continuation.suffix, '设置界面。');
const tmInput = { currentNo: 6, sourceUnits: ['設定画面を開きます。'], rows: [], targetBefore: '',
  hits: [{ type: 'TM', src: '設定画面を開きます。', tgt: '打开设置界面。', res: '合成TM' }] };
assert.strictEqual(v2.pickSentenceCandidate(tmInput).kind, 'tm-reuse');
assert.strictEqual(v2.pickSentenceCandidate(tmInput).targetText, '打开设置界面。');
assert.strictEqual(v2.pickSentenceCandidate({ ...tmInput, hits: [{ type: 'TM', src: '設定画面を開く。', tgt: '错误候选。' }] }), null);
console.log('INLINE_ASSIST_CORE_TEST: PASS');
