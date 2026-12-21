// ADR-0018 V3-lite pure guards: soft newlines, alignment groups, literal
// similarity, later-row downgrade and priority. Synthetic text only.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, JSON, Array, Object, String, Number, Math, Set, Map, Float64Array };
context.window = context;
vm.createContext(context);
for (const name of ['inline-assist-core.js', 'inline-assist-v3-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8'), context);
}
const v3 = context.SerapiInlineAssistV3Core;
const core = context.SerapiInlineAssistCore;
const units = (text) => v3.sentenceUnitsSoft([{ t: 'text', v: text }]);
const row = (no, srcUnits, tgtUnits, status) => ({
  no, key: String(no - 1), status: status || 'edited', srcUnits, tgtUnits,
});
const pick = (entries, currentNo, sourceUnits, targetBefore, allowFull = true, hits = []) => (
  v3.pickCandidate({ entries, currentNo, sourceUnits, targetBefore, allowFull, hits })
);

// Newlines are soft inside a sentence; only terminal punctuation ends a unit.
{
  const list = v3.sentenceUnitsSoft([
    { t: 'text', v: '第一行' }, { t: 'newline' }, { t: 'text', v: '第二行。第三句！还有' },
  ]);
  assert.strictEqual(list.length, 3, JSON.stringify(list.map((u) => u.text)));
  assert.ok(list[0].text.includes('\n'), 'a soft newline stays inside the sentence unit');
  assert.ok(list[0].tokens.some((token) => token.t === 'newline'),
    'the newline token is preserved for later insertion');
  assert.strictEqual(v3.prefixState('第一句。第二\n句').prefix, '第二\n句');
  assert.strictEqual(v3.prefixState('第一句。第二\n句').completed, 1,
    'newline does not increment completed sentence count');
}

// Equal counts are trusted 1:1; one-side-one cases are whole-row groups;
// mixed counts use monotone inference and still cover every unit.
{
  const one = v3.alignRow(units('A one. B two.'), units('甲一。乙二。'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(one.map((g) => [g.sourceStart, g.sourceCount, g.targetStart, g.targetCount, g.inferred]))),
    [[0, 1, 0, 1, false], [1, 1, 1, 1, false]]);
  const split = v3.alignRow(units('A one.'), units('甲一。甲二。'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(split.map((g) => [g.sourceCount, g.targetCount, g.inferred]))), [[1, 2, true]]);
  const merge = v3.alignRow(units('A one. B two.'), units('甲乙合在一起。'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(merge.map((g) => [g.sourceCount, g.targetCount, g.inferred]))), [[2, 1, true]]);
  const mixed = v3.alignRow(units('A one. B two. C three.'), units('甲一。乙二三。'));
  let src = 0;
  let tgt = 0;
  for (const g of mixed) {
    assert.strictEqual(g.sourceStart, src);
    assert.strictEqual(g.targetStart, tgt);
    assert.strictEqual(g.inferred, true);
    src += g.sourceCount; tgt += g.targetCount;
  }
  assert.strictEqual(src, 3);
  assert.strictEqual(tgt, 2);
  assert.ok(mixed.length >= 2, 'the mixed row is not collapsed into one whole-row group');
}

// Direct exact reuse/continuation from an unloaded full-document entry.
{
  const entries = v3.buildIndex([row(3, ['Open the settings window.'], ['打开设置界面。'])]);
  assert.strictEqual(entries.length, 1);
  assert.strictEqual(entries[0].inferred, false);
  const reuse = pick(entries, 200, ['Open the settings window.'], '');
  assert.ok(reuse);
  assert.strictEqual(reuse.kind, 'sentence-v3-reuse');
  assert.strictEqual(reuse.targetText, '打开设置界面。');
  assert.strictEqual(reuse.sourceLabel, '同文档 #3');
  assert.strictEqual(reuse.reasonLabel, '完全一致');
  assert.strictEqual(reuse.requiresVerify, true, 'snapshot candidates require verification before Tab');

  const cont = pick(entries, 200, ['Open the settings window.'], '打开');
  assert.ok(cont);
  assert.strictEqual(cont.kind, 'sentence-v3-continuation');
  assert.strictEqual(cont.suffix, '设置界面。');
  assert.strictEqual(cont.displayText, '设置界面。');
  assert.strictEqual(pick(entries, 200, ['Open the settings window.'], '错误'), null,
    'a non-matching non-empty prefix never falls back to whole-sentence insertion');
  assert.strictEqual(pick(entries, 200, ['Open the settings window.'], '打开设置界面。'), null,
    'a completed candidate has no missing suffix');
}

// Whole source group binding for merged translations and multi-target groups.
{
  const entries = v3.buildIndex([row(2, ['A part one.', 'B part two.'], ['合在一起。'])]);
  assert.strictEqual(entries.length, 1);
  assert.strictEqual(entries[0].sourceCount, 2);
  assert.strictEqual(entries[0].targetCount, 1);
  assert.strictEqual(entries[0].inferred, true);
  assert.strictEqual(pick(entries, 200, ['B part two.'], '合'), null,
    'a single member of a merged source group must not expose the whole group translation');
  const whole = pick(entries, 200, ['A part one.', 'B part two.'], '');
  assert.ok(whole);
  assert.strictEqual(whole.targetText, '合在一起。');
  assert.ok(whole.reasonLabel.includes('对齐推断'));
  assert.strictEqual(whole.inferred, true);
  const splitIndex = v3.buildIndex([row(4, ['A split source.'], ['第一译文。', '第二译文。'])]);
  const split = pick(splitIndex, 200, ['A split source.'], '');
  assert.ok(split);
  assert.strictEqual(split.targetCount, 2);
  assert.strictEqual(split.targetText, '第一译文。第二译文。');
  assert.strictEqual(split.reasonLabel, '对齐推断 · 完全一致');
}

// Literal fuzzy: only with a non-empty matching prefix, literal numbers and
// variables must match, short sentences never fuzzy.
{
  const entries = v3.buildIndex([row(3, ['Open the setings window now.'], ['打开设置界面。'])]);
  assert.strictEqual(pick(entries, 200, ['Open the settings window now.'], ''), null,
    'fuzzy must never be proactively offered on an empty target');
  const fuzzy = pick(entries, 200, ['Open the settings window now.'], '打开');
  assert.ok(fuzzy, 'one-character edit in a long source is literal-similar');
  assert.strictEqual(fuzzy.kind, 'sentence-v3-continuation');
  assert.ok(fuzzy.fuzzy);
  assert.ok(/相似 \d+%/.test(fuzzy.reasonLabel), fuzzy.reasonLabel);
  assert.strictEqual(fuzzy.requiresVerify, true);

  const numberIndex = v3.buildIndex([row(3, ['Order 2 widgets now please.'], ['订购两个部件。'])]);
  assert.strictEqual(pick(numberIndex, 200, ['Order 3 widgets now please.'], '订购'), null,
    'a changed digit is not literal-similar');
  const variableIndex = v3.buildIndex([row(3, ['Hello {name}, welcome back now.'], ['你好 {name}，欢迎回来。'])]);
  assert.strictEqual(pick(variableIndex, 200, ['Hello {other}, welcome back now.'], '你好'), null,
    'a changed variable is not literal-similar');
  const shortIndex = v3.buildIndex([row(3, ['Do it now!'], ['现在就做！'])]);
  assert.strictEqual(pick(shortIndex, 200, ['Do it now?'], '现在'), null,
    'short sentences below the minimum length never fuzzy');
}

// Later rows are prefix-only, labelled with status and always lose to an
// earlier row at the same tier. TM exact sits between exact direct and
// inferred alignment.
{
  const laterOnly = v3.buildIndex([row(250, ['Open the settings window.'], ['后续译文。'], 'edited')]);
  assert.strictEqual(pick(laterOnly, 200, ['Open the settings window.'], ''), null,
    'later rows never give proactive whole-sentence suggestions');
  const later = pick(laterOnly, 200, ['Open the settings window.'], '后续');
  assert.ok(later);
  assert.strictEqual(later.later, true);
  assert.strictEqual(later.sourceLabel, '后续段 #250 · edited');
  assert.ok(later.targetText.startsWith('后续'));

  const both = v3.buildIndex([
    row(3, ['Open the settings window.'], ['前段译文。']),
    row(250, ['Open the settings window.'], ['后段译文。']),
  ]);
  const earlier = pick(both, 200, ['Open the settings window.'], '');
  assert.ok(earlier);
  assert.strictEqual(earlier.rowNo, 3);
  assert.strictEqual(earlier.later, false);
  const earlierCont = pick(both, 200, ['Open the settings window.'], '前');
  assert.strictEqual(earlierCont.rowNo, 3);

  const tmHits = [{
    type: 'TM', src: 'Open the settings window.', tgt: 'TM 译文。', res: '合成记忆', rate: '100%',
  }];
  const direct = pick(both, 200, ['Open the settings window.'], '', true, tmHits);
  assert.strictEqual(direct.kind, 'sentence-v3-reuse',
    'exact direct old-row match outranks TM exact');

  const inferred = v3.buildIndex([row(2, ['A part one.', 'B part two.'], ['合在一起。'])]);
  const tm = pick(inferred, 200, ['A part one.', 'B part two.'], '', true, [{
    type: 'TM', src: 'A part one.', tgt: 'TM 单独译文。', res: '合成记忆',
  }]);
  assert.ok(tm);
  assert.strictEqual(tm.kind, 'tm-reuse', 'TM exact outranks an inferred alignment group');
  assert.strictEqual(tm.targetText, 'TM 单独译文。');
  assert.strictEqual(tm.sourceLabel, '合成记忆');
}

// Core newline units still tokenize tags without putting their label in text.
{
  const list = v3.sentenceUnitsSoft([
    { t: 'text', v: '前句。' },
    { t: 'tag', name: 'mq:rxt', display: 'X', attrs: {} },
    { t: 'text', v: ' 后句。' },
  ]);
  assert.strictEqual(list.length, 2);
  assert.strictEqual(list[1].text, '后句。');
  assert.ok(list[0].tokens.some((token) => token.t === 'tag'),
    'a tag after the terminal run stays with the preceding sentence');
  assert.ok(core.normalizeSentence(list[0].text) === '前句.');
}

console.log('INLINE_ASSIST_V3_CORE_TEST: PASS');
