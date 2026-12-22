// P0: project newline identity, explicit copies and partial repeated F9 groups.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, JSON, Object, Array, String, Number, Map, Set };
context.window = context;
vm.createContext(context);
for (const file of ['tag-core.js', 'tag-write-plan.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', file), 'utf8'), context,
    { filename: file });
}
const T = context.SerapiTagCore;
const symbol = (name, output, display, value) => ({
  type: 2, name, output, inlineTagType: 2, tagType: 2,
  display: { isSpecial: true, text: display },
  attributes: [{ type: 1, name: 'val', value: value === undefined ? display : value }],
});
const token = (raw) => T.canonicalToken({ t: 'tag', name: raw.name, display: raw.display.text, raw });
const br = symbol('mq:rxt', '1', '<br>', '<br>');
const ch = symbol('mq:ch', '2', 'br', '\r\n');
const rxt = symbol('mq:rxt', '7', '${x}', '${x}');
const isProjectNewline = (item) => item && item.name === 'mq:rxt' && item.display === '<br>';
const isProjectCustomNewline = (item) => isProjectNewline(item);
const planner = context.SerapiTagWritePlan.create({
  TagCore: T, isProjectNewline, isProjectCustomNewline,
});

// The source sequence is authoritative. Only the excess visual break is a copy.
const planned = planner.write(
  [{ t: 'text', v: 'A' }, { t: 'newline' }, { t: 'text', v: 'B' },
    { t: 'newline' }, { t: 'text', v: 'C' }, { t: 'newline' }],
  [{ t: 'text', v: '源' }, token(br), token(ch)],
);
const plannedTags = planned.filter((item) => item.t === 'tag');
assert.deepStrictEqual(plannedTags.map((item) => item.name), ['mq:rxt', 'mq:ch', 'mq:ch']);
assert.deepStrictEqual(plannedTags.map((item) => String(item.nativeRef.sourceIndex)), ['0', '1', '1']);
assert.strictEqual(plannedTags[0].nativeRef.copyOfSource, undefined);
assert.strictEqual(plannedTags[1].nativeRef.copyOfSource, undefined);
assert.strictEqual(plannedTags[2].nativeRef.copyOfSource, true);
assert.strictEqual(T.verifySymbols(planned, [br, ch, ch]).ok, true,
  'ordered mixed newlines and the last effective source template for excess copy survive strict readback');

// E286（写回被拒事故）回归：引擎 listRows 把原文 mq:ch 折叠成裸
// {t:'newline'} run，源 token 里不存在任何换行模板——这与“原文真的没有
// 换行 Tag”在写计划里不可区分。换行不得因此被拒绝：裸换行保持传输级
// 形态，由桥接按原文 symbol 有序恢复；校验对新行符号放行（expected 无
// 换行 Tag 时 actual 的 mq:ch 被滤除）。
const noTemplate = planner.write([{ t: 'newline' }], [{ t: 'text', v: '源' }]);
assert.strictEqual(noTemplate[0].t, 'newline');
assert(!noTemplate[0].nativeError && !noTemplate[0].nativeRef);

// 真实事故形状：折叠源（text + 裸 newline + text）+ 多写了一个换行的
// 目标。每个换行都透传，桥接可逐序恢复/兜底合成，readback 通过。
const collapsedSource = [{ t: 'text', v: '第一行' }, { t: 'newline' }, { t: 'text', v: '第二行' }];
const collapsedPlan = planner.write(
  [{ t: 'text', v: '1行目' }, { t: 'newline' }, { t: 'text', v: '2行目' },
    { t: 'newline' }, { t: 'text', v: '3行目' }],
  collapsedSource,
);
assert(collapsedPlan.every((item) => !item.nativeError));
assert.strictEqual(collapsedPlan.filter((item) => item.t === 'newline').length, 2);
assert.strictEqual(T.verifySymbols(collapsedPlan, [ch, ch]).ok, true,
  'transport-level newlines verify against the bridge-recovered mq:ch symbols');

// 规则换行 Tag（如项目规则把 <br> 归为换行）在原文无对应 occurrence 时
// 保留自身身份写回（外来 Tag 共识），不阻塞整段写回。
const foreignBr = planner.write(
  [{ t: 'text', v: 'A' }, token(br)],
  [{ t: 'text', v: '源' }],
);
assert(!foreignBr[1].nativeError);
assert.strictEqual(foreignBr[1].name, 'mq:rxt');
assert(foreignBr[1].nativeRef && foreignBr[1].nativeRef.symbol.name === 'mq:rxt',
  'identity preserved: own symbol survives without a source occurrence');

// Explicit copies never consume the original occurrence, regardless of order.
const source = [token(rxt)];
const copied = T.copyToken(source[0]);
const copyFirst = T.bindSourceTags([copied, token(rxt)], source);
assert(copyFirst.every((item) => !item.nativeError));
assert.strictEqual(copyFirst[0].nativeRef.copyOfSource, true);
assert.strictEqual(copyFirst[1].nativeRef.copyOfSource, undefined);
assert.strictEqual(T.verifySymbols(copyFirst, [rxt, rxt]).ok, true);

// 2026-12-14 consensus: the same repeated native evidence without copy
// provenance is legal (numbers only mark "same content"); both positions bind.
const unknownDuplicate = T.bindSourceTags([source[0], source[0]], source);
assert(unknownDuplicate.every((item) => !item.nativeError && item.nativeRef));
assert.strictEqual(T.verifySymbols(unknownDuplicate, [rxt, rxt]).ok, true);

// Source indexes share one raw Tag coordinate across ordinary Tags and newlines.
const mixedSource = [token(br), token(rxt), token(ch), token({ ...rxt, output: '8' })];
const mixedBound = T.bindSourceTags([token(rxt), token({ ...rxt, output: '8' })], mixedSource,
  isProjectNewline);
assert.deepStrictEqual(mixedBound.map((item) => item.nativeRef.sourceIndex), [1, 3]);

// Four of seven identical F9 insertions keep the first four explicit occurrences.
const seven = Array.from({ length: 7 }, (_, index) => token({ ...rxt, output: String(index + 1) }));
const occurrences = T.sourceOccurrences(seven);
const four = occurrences.slice(0, 4);
const boundFour = T.bindSourceTags(four, seven);
assert.deepStrictEqual(boundFour.map((item) => item.nativeRef.occurrence), [0, 1, 2, 3]);
assert(boundFour.every((item) => !item.nativeError));

// Source pills carry their occurrence before clipboard copy, even when every
// native field is identical and name/display matching cannot distinguish them.
const sameA = token(rxt);
const sameB = token(rxt);
const sourceLines = [[
  { t: 'tag', token: sameA }, { t: 'tag', token: sameB },
]];
planner.locateSourceRuns(sourceLines, [sameA, sameB]);
assert.deepStrictEqual(sourceLines[0].map((run) => run.token.nativeRef.sourceIndex), [0, 1]);
const twoCopies = T.bindSourceTags(sourceLines[0].map((run) => T.copyToken(run.token)), [sameA, sameB]);
assert(twoCopies.every((item) => !item.nativeError && item.nativeRef.copyOfSource));
assert.deepStrictEqual(twoCopies.map((item) => item.nativeRef.sourceIndex), [0, 1]);

// 2026-12-14 consensus (E276 遗留边界): weak-snapshot newline Tags share one
// name-based number (同名同号). Eight visual positions binding two identities
// is legal; every position writes back without occurrence-level rejection.
const weakBr = symbol('mq:rxt', '1', '<br>', '<br>');
const weakBrSource = [token(weakBr), token(weakBr), token(weakBr)];
const eightPositions = [];
for (let i = 0; i < 8; i += 1) eightPositions.push({ t: 'newline' });
const weakPlanned = planner.write(eightPositions, [
  { t: 'text', v: '源' }, ...weakBrSource,
]);
const weakTags = weakPlanned.filter((item) => item.t === 'tag');
assert.strictEqual(weakTags.length, 8);
assert.ok(weakTags.every((item) => !item.nativeError),
  'repeated weak-number newline positions never block the write plan');
assert.strictEqual(T.verifySymbols(weakPlanned, [
  weakBr, weakBr, weakBr, weakBr, weakBr, weakBr, weakBr, weakBr,
]).ok, true, 'repeated weak identities survive strict readback');

console.log('TAG_WRITE_PLAN_TEST: PASS');
