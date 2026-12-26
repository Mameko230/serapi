// lint 纯规则：逐规则命中与零误报。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

const c = { window: null };
c.window = c;
vm.createContext(c);
vm.runInContext(readBridgeSource('lint.js'),
  c, { filename: 'lint.js' });
const L = c.__mdLint;

const txt = (v) => ({ t: 'text', v });
const tag = (id, kind, name) => ({ t: 'tag', id, tagKind: kind, name: name || 'tag' });

// 1) 完全一致的段：零误报
let ret = L.analyze({
  source: [txt('你好 123'), tag('1', 'open', 'b'), txt('世界')],
  target: [txt('こんにちは 123'), tag('1', 'open', 'b'), txt('世界')],
  rules: { digits: true, tags: true, width: true, terms: true, lineLength: true },
});
assert.strictEqual(ret.ok, true);
assert.deepStrictEqual(JSON.parse(JSON.stringify(ret.warnings)), []);

// 2) 数字缺失 / 多余
ret = L.analyze({ source: [txt('HP 100 / MP 50')], target: [txt('HP 100 / MP 51')],
  rules: { digits: true } });
assert.strictEqual(ret.warnings.length, 2, ret.warnings);
assert.ok(ret.warnings.some((w) => w.rule === 'digits' && /缺少/.test(w.message)));
assert.ok(ret.warnings.some((w) => w.rule === 'digits' && /多出/.test(w.message)));

// 2b) 年份差异必须进入数字一致性规则，并带可高亮的 match。
ret = L.analyze({ source: [txt('1950年6月3日、誕生')], target: [txt('1953年6月3日，出生')],
  rules: { digits: true } });
assert.ok(ret.warnings.some((w) => w.rule === 'digits' && w.number === '1950' && w.match === '1950'));
assert.ok(ret.warnings.some((w) => w.rule === 'digits' && w.number === '1953' && w.match === '1953'));
assert.ok(ret.warnings.some((w) => w.rule === 'digits' && w.side === 'source' && w.match === '1950'),
  'missing source numbers carry the source side for focus/highlight');
assert.ok(ret.warnings.some((w) => w.rule === 'digits' && w.side === 'target' && w.match === '1953'),
  'extra target numbers carry the target side for focus/highlight');

// 3) Tag 差额
ret = L.analyze({ source: [tag('2', 'open', 'i'), txt('x'), tag('2', 'close', 'i')],
  target: [txt('x')], rules: { tags: true } });
assert.strictEqual(ret.warnings.length, 2, ret.warnings);
assert.ok(ret.warnings.every((w) => w.rule === 'tags'));

// 3a) canonicalKey supplied by the workspace is the single QA identity even
// when numeric/string tagType shapes differ between source and target.
ret = L.analyze({
  source: [{ t: 'tag', name: 'mq:rxt', canonicalKey: 'tag:same',
             display: '${x}', attrs: { tagType: 1 } }],
  target: [{ t: 'tag', name: 'mq:rxt', canonicalKey: 'tag:same',
             display: '${x}', attrs: { tagType: 'inline-self-closed' } }],
  rules: { tags: true },
});
assert.deepStrictEqual(JSON.parse(JSON.stringify(ret.warnings)), [],
  'canonical Tag identity must suppress shape-only missing/extra warnings');

// 3b) tag 数字编号不同但 name/kind/attrs 一致：不应误报
ret = L.analyze({
  source: [{ t: 'tag', id: '1', tagKind: 'open', name: 'mq:rxt' }, txt('x')],
  target: [{ t: 'tag', id: '2', tagKind: 'open', name: 'mq:rxt' }, txt('x')],
  rules: { tags: true },
});
assert.deepStrictEqual(JSON.parse(JSON.stringify(ret.warnings)), [], ret.warnings);

// 3c) 换行 token 也参与 Tag 数量比较（源/译各 1 个 → 不报）
ret = L.analyze({
  source: [txt('a'), { t: 'newline' }, txt('b')],
  target: [txt('c'), { t: 'newline' }, txt('d')],
  rules: { tags: true },
});
assert.deepStrictEqual(JSON.parse(JSON.stringify(ret.warnings)), [], ret.warnings);

// 3d) Tag 差额带编号/值，供 QA 面板长短显格式化
ret = L.analyze({
  source: [{ t: 'tag', id: '1', name: 'mq:rxt',
             attrs: { output: '1', attributes: [{ name: 'val', value: 'item01' }] } }],
  target: [], rules: { tags: true },
});
assert.strictEqual(ret.warnings.length, 1, ret.warnings);
assert.strictEqual(ret.warnings[0].tagNo, '1');
assert.strictEqual(ret.warnings[0].tagValue, 'item01');
assert.strictEqual(ret.warnings[0].tagMissing, true);
assert.strictEqual(ret.warnings[0].tagCount, 1);
assert.ok(ret.warnings[0].message.indexOf('item01') >= 0, ret.warnings[0].message);
assert.strictEqual(ret.warnings[0].tagLabel, 'item01');
assert.ok(ret.warnings[0].message.indexOf('mq:') < 0, ret.warnings[0].message);
assert.strictEqual(ret.warnings[0].line, 0);
assert.strictEqual(ret.warnings[0].side, 'source');

// 3d-2) missing/extra tag warnings locate the visual line, not always line 0.
const missingLineTag = { t: 'tag', id: 'line-tag', name: 'mq:rxt',
  attrs: { output: '9', attributes: [{ name: 'val', value: '{line}' }] } };
ret = L.analyze({
  source: [txt('first'), { t: 'newline' }, missingLineTag, txt('tail')],
  target: [txt('first'), { t: 'newline' }, txt('tail')],
  rules: { tags: true },
});
assert.strictEqual(ret.warnings.length, 1, ret.warnings);
assert.strictEqual(ret.warnings[0].line, 1, ret.warnings[0]);
assert.strictEqual(ret.warnings[0].side, 'source', ret.warnings[0]);
ret = L.analyze({
  source: [txt('first'), { t: 'newline' }, txt('tail')],
  target: [txt('first'), { t: 'newline' }, missingLineTag, txt('tail')],
  rules: { tags: true },
});
assert.strictEqual(ret.warnings.length, 1, ret.warnings);
assert.strictEqual(ret.warnings[0].line, 1, ret.warnings[0]);
assert.strictEqual(ret.warnings[0].side, 'target', ret.warnings[0]);

// 3e) 缺少的是换行 tag 时，提示用户“行数不相等”，而不是缺一个神秘 tag。
ret = L.analyze({
  source: [txt('a'), { t: 'newline' }, txt('b')],
  target: [txt('ab')], rules: { tags: true },
});
assert.strictEqual(ret.warnings.length, 1, ret.warnings);
assert.strictEqual(ret.warnings[0].message, '行数不相等');
assert.strictEqual(ret.warnings[0].tagNewline, true);

// 3f) 视觉行数相同：换行 token 的表示差异不能报假警。
ret = L.analyze({
  source: [txt('a'), { t: 'newline' }, txt('b')],
  target: [txt('a\nb')],
  rules: { tags: true },
});
assert.strictEqual(ret.warnings.length, 0, ret.warnings);

// 3g) QA 的 Tag 对象值必须归一化成可读值；同一正则 Tag 不得误报多出
const objectValuedTag = {
  t: 'tag', name: 'mq:rxt', tagType: 'inline-self-closed',
  attrs: {
    name: 'mq:rxt', type: 'inline-self-closed', output: '1',
    displayText: '{hours}',
    attributes: [{ name: 'val', value: { value: '{hours}' } }],
  },
};
ret = L.analyze({
  source: [objectValuedTag, txt('x')],
  target: [objectValuedTag, txt('x')],
  rules: { tags: true },
});
assert.deepStrictEqual(JSON.parse(JSON.stringify(ret.warnings)), [],
  'same row-snapshot tag must not be reported as missing/extra');
ret = L.analyze({
  source: [objectValuedTag],
  target: [],
  rules: { tags: true },
});
assert.strictEqual(ret.warnings.length, 1, ret.warnings);
assert.strictEqual(ret.warnings[0].tagValue, '{hours}', ret.warnings[0]);
assert.ok(!ret.warnings[0].message.includes('[object Object]'), ret.warnings[0].message);
assert.ok(ret.warnings[0].message.includes('{hours}'), ret.warnings[0].message);

// 4) 全半角数字混用
ret = L.analyze({ source: [txt('12')], target: [txt('1２')], rules: { width: true } });
assert.strictEqual(ret.warnings.length, 1, ret.warnings);
assert.strictEqual(ret.warnings[0].rule, 'width');

// 5) TB 术语违例
ret = L.analyze({ source: [txt('攻撃力')], target: [txt('武力')],
  terms: [{ source: '攻撃力', target: '攻击力' }], rules: { terms: true } });
assert.strictEqual(ret.warnings.length, 1, ret.warnings);
assert.strictEqual(ret.warnings[0].rule, 'terms');
assert.strictEqual(ret.warnings[0].side, 'source');
assert.strictEqual(ret.warnings[0].match, '攻撃力');
assert.strictEqual(ret.warnings[0].sourceTerm, '攻撃力');
assert.strictEqual(ret.warnings[0].targetTerm, '攻击力');

// 6) 行长 / 行数
ret = L.analyze({ source: [txt('x')], target: [txt('123456')],
  lineLimit: 2, maxLines: 0,
  rules: { digits: false, tags: false, width: false, terms: false, lineLength: true } });
assert.strictEqual(ret.warnings.length, 1, ret.warnings);
assert.strictEqual(ret.warnings[0].rule, 'lineLength');

// 6b) 预览整段字数上限：rowLimit 超限应报
ret = L.analyze({ source: [txt('x')], target: [txt('123456')],
  rowLimit: 2,
  rules: { digits: false, tags: false, width: false, terms: false, lineLength: true } });
assert.ok(ret.warnings.some((w) => /整段字数超限/.test(w.message)), ret.warnings);

// 7) 规则关闭后不报
ret = L.analyze({ source: [txt('HP 100')], target: [txt('HP')],
  rules: { digits: false } });
assert.deepStrictEqual(JSON.parse(JSON.stringify(ret.warnings)), []);

// 6c) 逐行对比原文：译文行比对应原文行长应报 lineLength
ret = L.analyze({ source: [txt('1234')], target: [txt('123456')],
  compareSourceLines: true,
  rules: { digits: false, tags: false, width: false, terms: false, lineLength: true } });
assert.ok(ret.warnings.some((w) => w.rule === 'lineLength' && w.compare === 'source-line'), ret.warnings);

// 6d) 原文最长行对比：译文行超过原文最长行应报
ret = L.analyze({ source: [txt('12'), { t: 'newline' }, txt('1234')], target: [txt('123456')],
  compareSourceMaxLine: true,
  rules: { digits: false, tags: false, width: false, terms: false, lineLength: true } });
assert.ok(ret.warnings.some((w) => w.rule === 'lineLength' && w.compare === 'source-max'), ret.warnings);


// 8) 术语最长匹配：长术语已采用时，被覆盖的短术语不再误报。
ret = L.analyze({
  source: [txt('攻撃力が高い')],
  target: [txt('攻击力很高')],
  terms: [
    { source: '攻撃', target: '打击' },
    { source: '攻撃力', target: '攻击力' },
  ],
  rules: { digits: false, tags: false, width: false, terms: true, lineLength: false },
});
assert.strictEqual(ret.warnings.length, 0, ret.warnings);

// 8b) 长术语覆盖区间外的短术语仍按目标子串判断。
ret = L.analyze({
  source: [txt('攻撃力と攻撃')],
  target: [txt('攻击力与打击')],
  terms: [
    { source: '攻撃', target: '打击' },
    { source: '攻撃力', target: '攻击力' },
  ],
  rules: { digits: false, tags: false, width: false, terms: true, lineLength: false },
});
assert.strictEqual(ret.warnings.length, 0, ret.warnings);

// 8c) 英文术语按词边界，不能把 capitals 里的 api 当成已采用。
ret = L.analyze({
  source: [txt('Use API here')],
  target: [txt('Use capitals here')],
  terms: [{ source: 'API', target: 'API' }],
  rules: { digits: false, tags: false, width: false, terms: true, lineLength: false },
});
assert.strictEqual(ret.warnings.length, 1, ret.warnings);
assert.strictEqual(ret.warnings[0].rule, 'terms');

// 8d) 英文术语大小写和全角/半角归一化后不应误报。
ret = L.analyze({
  source: [txt('api')],
  target: [txt('ＡＰＩ')],
  terms: [{ source: 'API', target: 'API' }],
  rules: { digits: false, tags: false, width: false, terms: true, lineLength: false },
});
assert.strictEqual(ret.warnings.length, 0, ret.warnings);

// 9) Smart QA: confidence/group metadata and explicit, opt-in numeric exceptions.
ret = L.analyze({ source: [txt('HP 100 / MP 50')], target: [txt('HP 100 / MP 51')],
  rules: { digits: true } });
assert.ok(ret.warnings.length >= 2, ret.warnings);
assert.ok(ret.warnings.every((w) => w.confidence === 'high' && w.group && w.reason),
  'digits carry high confidence, reason and a same-cause group key');
assert.ok(ret.warnings.some((w) => w.group === 'digits-missing')
  && ret.warnings.some((w) => w.group === 'digits-extra'), ret.warnings);
ret = L.analyze({ source: [txt('1950年')], target: [txt('1953年')], rules: { digits: true } });
assert.equal(ret.warnings.filter((w) => w.rule === 'digits').length, 2);
ret = L.analyze({ source: [txt('1950年')], target: [txt('1953年')], rules: { digits: true },
  options: { digits: { ignoreYears: true } } });
assert.equal(ret.warnings.length, 0, 'ignoreYears is explicit and suppresses year runs');
ret = L.analyze({ source: [txt('https://example.test/2025 item 12')], target: [txt('item 12')],
  rules: { digits: true } });
assert.ok(ret.warnings.some((w) => w.number === '2025'), 'URL digits participate by default');
ret = L.analyze({ source: [txt('https://example.test/2025 item 12')], target: [txt('item 12')],
  rules: { digits: true }, options: { digits: { ignoreUrls: true } } });
assert.equal(ret.warnings.length, 0, 'ignoreUrls suppresses only URL-contained numbers');
ret = L.analyze({ source: [txt('1. item 12')], target: [txt('item 12')], rules: { digits: true } });
assert.ok(ret.warnings.some((w) => w.number === '1'), 'list numbers participate by default');
ret = L.analyze({ source: [txt('1. item 12')], target: [txt('item 12')], rules: { digits: true },
  options: { digits: { ignoreListNumbers: true } } });
assert.equal(ret.warnings.length, 0, 'ignoreListNumbers suppresses leading list numbers only');
ret = L.analyze({ source: [txt('API 品')], target: [txt('api 品')],
  terms: [{ source: 'API', target: 'API' }], rules: { terms: true } });
assert.equal(ret.warnings.length, 0, 'terms ignore case by default');
ret = L.analyze({ source: [txt('API 品')], target: [txt('api 品')],
  terms: [{ source: 'API', target: 'API' }], rules: { terms: true },
  options: { terms: { caseSensitive: true } } });
assert.equal(ret.warnings.length, 1, 'caseSensitive is honored when explicitly enabled');
assert.equal(ret.warnings[0].confidence, 'medium');
ret = L.analyze({ source: [txt('x')], target: [txt('123456')], lineLimit: 2,
  rules: { digits: false, tags: false, width: false, terms: false, lineLength: true } });
assert.equal(ret.warnings[0].confidence, 'medium');

console.log('LINT_TEST: PASS');

// 2026-12-14 consensus: a Tag kind the source does not contain is warn-only,
// never a writeback block. The lint message names it explicitly.
ret = L.analyze({
  source: [txt('abc')],
  target: [tag('1', 'open', 'b'), txt('abc'), tag('2', 'open', 'i')],
  rules: { tags: true },
});
const foreignWarn = ret.warnings.filter((w) => /原文不存在/.test(w.message || ''));
assert.strictEqual(foreignWarn.length, 2, JSON.stringify(ret.warnings));
assert.ok(ret.warnings.every((w) => w.rule === 'tags'), 'foreign Tag kinds stay in the tags rule');

// E405: the QA warning carries the canonical Tag identity and an explicit
// foreign flag so the editor can mark only a kind absent from the source.
// Merely having an extra copy of a source Tag kind is not a foreign hint.
{
  const sourceTag = {
    t: 'tag', name: 'mq:rxt', tagKind: 'inline-self-closed',
    canonicalKey: 'tag:["mq:rxt","inline-self-closed","source item",[["val","source item"]]]',
  };
  const foreignTag = {
    t: 'tag', name: 'mq:rxt', tagKind: 'inline-self-closed',
    canonicalKey: 'tag:["mq:rxt","inline-self-closed","tag 警告",[["val","警告"]]]',
  };
  ret = L.analyze({
    source: [sourceTag, txt('abc')],
    target: [foreignTag, txt('abc'), sourceTag],
    rules: { tags: true },
  });
  const warning = ret.warnings.find((w) => w.tagForeign === true);
  assert.ok(warning, JSON.stringify(ret.warnings));
  assert.strictEqual(warning.tagCanonical, foreignTag.canonicalKey,
    'foreign warning must carry the target canonical identity');
  assert.match(warning.message, /原文不存在的 tag/);

  ret = L.analyze({
    source: [sourceTag, txt('abc')],
    target: [sourceTag, sourceTag, txt('abc')],
    rules: { tags: true },
  });
  const extraCopy = ret.warnings.find((w) => /多出 tag/.test(w.message));
  assert.ok(extraCopy, JSON.stringify(ret.warnings));
  assert.strictEqual(extraCopy.tagForeign, false,
    'an extra copy of a Tag kind present in the source is not flagged foreign');
  assert.strictEqual(extraCopy.tagCanonical, sourceTag.canonicalKey);
}
