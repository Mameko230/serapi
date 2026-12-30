// 状态分类 + 全文过滤模型契约（离线，纯模型，不联网）：
// - 五个分类（全部/确认/R1/R2/拒绝）与既有归一化状态的映射；
// - 五个分类 → memoQ 原生 filterSet.status 枚举（camelCase，照抄前端 bundle 证据）；
// - 原生命中段号（0 基 rowId + 1）直接驱动全文命中，不再依赖状态扫描；
// - 扫描兜底只在原生不可用时使用；旧请求/旧结果由请求序号守卫丢弃；
// - 清除条件恢复无过滤状态。
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { readBridgeSource } = require('./_bridge_source');

const ROOT = path.join(__dirname, '..');
const c = { window: null, console, Promise, JSON, Object, Array, String, Number, Map, Set, Math, isFinite };
c.window = c;
vm.createContext(c);
c.__serapiBridge = { require: (id) => id === 'adapter_dom.js' ? { query: () => null, queryAll: () => [] } : null };
// 先加载既有归一化映射（bridge/row_status.js），证明分类用的是当前映射而不是另起一套。
vm.runInContext(readBridgeSource('row_status.js'), c,
  { filename: 'row_status.js' });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'electron', 'workspace', 'filter-query.js'), 'utf8'), c,
  { filename: 'filter-query.js' });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'electron', 'workspace', 'full-filter.js'), 'utf8'), c,
  { filename: 'full-filter.js' });

const F = c.SerapiFullFilter;
const S = c.SerapiFilter;
const fromMeta = c.__mdRowStatus.fromMeta;
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

(async () => {
  // 1) 恰好五个分类，标签与用户需求一致；关注/审校/完成为历史分类，不得复活。
  assert.deepStrictEqual(Array.from(F.CATEGORIES, (item) => item.key),
    ['all', 'unstarted', 'edited', 'confirmed', 'r1', 'r2', 'rejected', 'drafts']);
  assert.deepStrictEqual(Array.from(F.CATEGORIES, (item) => item.label),
    ['全部', '未开始', '编辑', '确认', 'R1', 'R2', '拒绝', '草稿']);
  for (const gone of ['attention', 'review', 'done']) {
    assert.strictEqual(F.category(gone), null, `${gone} 不应是有效分类`);
  }
  assert.strictEqual(F.categoryLabel('confirmed'), '确认');
  assert.strictEqual(F.categoryLabel('r1'), 'R1');
  assert.strictEqual(F.categoryLabel('r2'), 'R2');
  assert.strictEqual(F.categoryLabel('rejected'), '拒绝');
  assert.strictEqual(F.categoryLabel('drafts'), '草稿');

  // 2) 分类 → 现有归一化状态（statusLabels / row_status.fromMeta 的输出）。
  assert.deepStrictEqual(Array.from(F.categoryStatuses('unstarted')), ['untranslated']);
  assert.deepStrictEqual(Array.from(F.categoryStatuses('edited')), ['edited']);
  assert.deepStrictEqual(Array.from(F.categoryStatuses('confirmed')), ['confirmed']);
  assert.deepStrictEqual(Array.from(F.categoryStatuses('r1')), ['reviewer1']);
  assert.deepStrictEqual(Array.from(F.categoryStatuses('r2')), ['reviewer2']);
  assert.deepStrictEqual(Array.from(F.categoryStatuses('rejected')), ['rejected']);
  assert.strictEqual(F.categoryStatuses('all'), null, '全部 = 不附加状态条件');
  assert.strictEqual(F.categoryStatuses('drafts'), null, '草稿 = 本地草稿条件，不附加服务端状态');
  assert.strictEqual(F.categoryNativeStatuses('drafts'), null,
    '草稿筛选不能走 memoQ 原生状态过滤');
  // memoQ 原始枚举经既有映射折叠后必须命中分类（manuallyConfirmed 等变体）。
  assert.strictEqual(fromMeta({ status: 'manuallyConfirmed' }, true), 'confirmed');
  assert.strictEqual(fromMeta({ status: 'reviewer1Confirmed' }, true), 'reviewer1');
  assert.strictEqual(fromMeta({ status: 'reviewer2Confirmed' }, true), 'reviewer2');
  assert.strictEqual(fromMeta({ status: 'rejected' }, true), 'rejected');
  assert.strictEqual(F.statusMatches('confirmed', fromMeta({ status: 'manuallyConfirmed' }, true)), true);
  assert.strictEqual(F.statusMatches('r1', fromMeta({ status: 'reviewer1Confirmed' }, true)), true);
  assert.strictEqual(F.statusMatches('r2', fromMeta({ status: 'reviewer2Confirmed' }, true)), true);
  assert.strictEqual(F.statusMatches('rejected', fromMeta({ status: 'rejected' }, true)), true);
  assert.strictEqual(F.statusMatches('confirmed', 'edited'), false);
  assert.strictEqual(F.statusMatches('all', 'anything'), true);

  // 2b) 五分类 → memoQ 原生 filterSet.status 枚举（camelCase，照抄前端 bundle 证据）。
  //     真机若发现枚举不同，这里和 full-filter.js 一起改，不允许运行时猜。
  assert.deepStrictEqual(Array.from(F.categoryNativeStatuses('unstarted')), ['notStarted']);
  assert.deepStrictEqual(Array.from(F.categoryNativeStatuses('edited')), ['edited']);
  assert.deepStrictEqual(Array.from(F.categoryNativeStatuses('confirmed')), ['trConfirmed']);
  assert.deepStrictEqual(Array.from(F.categoryNativeStatuses('r1')), ['r1Confirmed']);
  assert.deepStrictEqual(Array.from(F.categoryNativeStatuses('r2')), ['r2Confirmed']);
  assert.deepStrictEqual(Array.from(F.categoryNativeStatuses('rejected')), ['rejected']);
  assert.strictEqual(F.categoryNativeStatuses('all'), null, '全部 = 不附加 filterSet.status');
  // 原生枚举必须是 camelCase 原值，不能拿归一化状态冒充。
  for (const key of ['confirmed', 'r1', 'r2', 'rejected']) {
    for (const value of Array.from(F.categoryNativeStatuses(key))) {
      assert.ok(/^[a-z][A-Za-z0-9]+$/.test(value), `${key} 原生枚举不是 camelCase：${value}`);
      assert.ok(!['confirmed', 'reviewer1', 'reviewer2'].includes(value), value);
    }
  }

  // 3) 原生 filter 命中：0 基 rowId 换算后的 1 基段号即全文命中；
  //    给出 statusNos 时不得再读状态扫描，也不能统计“状态未知”。
  const nativeOnly = F.computeHits({
    total: 250,
    category: 'confirmed',
    statusNos: [3, 150, 240],
    statusAt: () => { throw new Error('原生命中时不应读取状态扫描索引'); },
    rowAt: () => { throw new Error('状态分类不应读取正文语料'); },
  });
  assert.strictEqual(nativeOnly.active, true);
  assert.strictEqual(nativeOnly.statusSource, 'native');
  assert.deepStrictEqual(Array.from(nativeOnly.hits), [3, 150, 240], '原生命中段号跨未加载块');
  assert.deepStrictEqual(Array.from(nativeOnly.statusNos), [3, 150, 240]);
  assert.strictEqual(nativeOnly.unknownStatus, 0);
  // 非法/越界段号不猜：0 基 rowId 0 → 段号 1 合法；999 超出 total 不纳入。
  const sanitized = F.computeHits({
    total: 200, category: 'confirmed', statusNos: [0, 1, 'x', 999],
  });
  assert.deepStrictEqual(Array.from(sanitized.hits), [1]);
  // 原生状态 + 文本条件取交集，仍是全文段号。
  const corpus0 = new Map();
  const row0 = (no, src, tgt) => ({ no, src, tgt, srcLines: [src], tgtLines: [tgt],
    speaker: '', srcTags: [], tgtTags: [] });
  corpus0.set(3, row0(3, 'こんにちは', '你好'));
  corpus0.set(150, row0(150, 'こんにちは、世界', '你好，世界'));
  const nativeMixed = F.computeHits({
    total: 200, category: 'confirmed', statusNos: [3, 7, 150], query: 'こんにちは',
    rowAt: (no) => corpus0.get(no) || null,
    matcher: S.matches,
  });
  assert.deepStrictEqual(Array.from(nativeMixed.hits), [3, 150]);
  assert.strictEqual(nativeMixed.statusSource, 'native');

  // 4) 扫描兜底（仅原生不可用时）：结果是整份文档所有命中段号，不是“已加载块”。
  //    下面 total=200，状态索引覆盖全文；rowAt 故意抛错，证明状态过滤不读正文。
  const statuses = new Map();
  for (let no = 1; no <= 200; no += 1) statuses.set(no, no % 2 ? 'edited' : 'untranslated');
  statuses.set(3, 'confirmed');
  statuses.set(150, 'confirmed');
  statuses.set(7, 'reviewer1');
  statuses.set(190, 'reviewer2');
  statuses.set(42, 'rejected');
  const statusOnly = F.computeHits({
    total: 200,
    category: 'confirmed',
    statusAt: (no) => statuses.get(no) || '',
    rowAt: () => { throw new Error('状态过滤不应读取正文语料'); },
  });
  assert.strictEqual(statusOnly.active, true);
  assert.deepStrictEqual(Array.from(statusOnly.hits), [3, 150], '全文命中段号，跨未加载块');
  assert.strictEqual(statusOnly.unknownStatus, 0);
  assert.deepStrictEqual(
    Array.from(F.computeHits({ total: 200, category: 'r1', statusAt: (no) => statuses.get(no) || '' }).hits),
    [7]);
  assert.deepStrictEqual(
    Array.from(F.computeHits({ total: 200, category: 'r2', statusAt: (no) => statuses.get(no) || '' }).hits),
    [190]);
  assert.deepStrictEqual(
    Array.from(F.computeHits({ total: 200, category: 'rejected', statusAt: (no) => statuses.get(no) || '' }).hits),
    [42]);
  // 全部 = 不附加状态条件；没有文本条件时不产生命中（由工作区恢复全文骨架）。
  const allOnly = F.computeHits({ total: 200, category: 'all' });
  assert.strictEqual(allOnly.active, false);
  assert.deepStrictEqual(Array.from(allOnly.hits), []);

  // 4) 文本条件 + 状态分类取交集，仍是全文段号；缺失正文的段必须计数，
  //    不能静默从局部结果里“补”出全文结论。
  const corpus = new Map();
  const row = (no, src, tgt) => ({ no, src, tgt, srcLines: [src], tgtLines: [tgt], speaker: '', srcTags: [], tgtTags: [] });
  corpus.set(3, row(3, 'こんにちは', '你好'));
  corpus.set(7, row(7, 'こんばんは', '晚上好'));
  corpus.set(150, row(150, 'こんにちは、世界', '你好，世界'));
  const mixed = F.computeHits({
    total: 200,
    category: 'confirmed',
    query: 'こんにちは',
    statusAt: (no) => statuses.get(no) || '',
    rowAt: (no) => corpus.get(no) || null,
    matcher: S.matches,
  });
  assert.deepStrictEqual(Array.from(mixed.hits), [3, 150], '状态与文本都命中才算');
  // 状态索引缺行：只计入 unknownStatus，不猜状态、也不当成命中。
  const sparse = new Map(statuses);
  sparse.delete(150);
  const unknown = F.computeHits({
    total: 200,
    category: 'confirmed',
    statusAt: (no) => sparse.get(no) || '',
    rowAt: () => null,
  });
  assert.deepStrictEqual(Array.from(unknown.hits), [3]);
  assert.strictEqual(unknown.unknownStatus, 1);
  // 文本语料缺行：单独计数，结果不能冒充“全文命中”。
  const partialCorpus = F.computeHits({
    total: 200,
    category: 'all',
    query: 'こんにちは',
    rowAt: (no) => corpus.get(no) || null,
    matcher: S.matches,
  });
  assert.deepStrictEqual(Array.from(partialCorpus.hits), [3, 150]);
  assert.strictEqual(partialCorpus.missingRows, 197, '缺失正文的行必须被计数');
  // 叠加条件 AND + 原文/译文方向。
  const conditions = [
    { field: 'source', op: 'contains', value: 'こんにちは' },
    { field: 'target', op: 'contains', value: '世界' },
  ];
  const stacked = F.computeHits({
    total: 200,
    category: 'all',
    conditions,
    rowAt: (no) => corpus.get(no) || null,
    matcher: S.matches,
  });
  assert.deepStrictEqual(Array.from(stacked.hits), [150]);

  // 5) 序号守卫：旧分类的慢请求结果不能覆盖新分类。
  const runState = F.createRunState();
  const applied = [];
  const started = [];
  const slowLoad = () => new Promise((resolve) => setTimeout(() => resolve({ byNo: statuses }), 25));
  const fastLoad = () => Promise.resolve({ byNo: statuses });
  const evaluate = () => F.computeHits({ total: 200, category: 'r1',
    statusAt: (no) => statuses.get(no) || '' });
  const first = F.run(runState, {
    requirements: () => ({ status: true, text: false }),
    onStart: () => started.push('A'),
    loadStatuses: slowLoad,
    evaluate,
    onApplied: (result) => applied.push({ who: 'A', hits: result.hits }),
  });
  await tick();
  const second = F.run(runState, {
    requirements: () => ({ status: true, text: false }),
    onStart: () => started.push('B'),
    loadStatuses: fastLoad,
    evaluate,
    onApplied: (result) => applied.push({ who: 'B', hits: result.hits }),
  });
  const firstResult = await first;
  const secondResult = await second;
  assert.strictEqual(firstResult.superseded, true, '旧请求应标记 superseded');
  assert.strictEqual(secondResult.applied, true);
  assert.strictEqual(applied.length, 1, '只有最新分类结果能被应用');
  assert.strictEqual(applied[0].who, 'B');
  assert.deepStrictEqual(Array.from(applied[0].hits), [7]);
  assert.deepStrictEqual(started, ['A', 'B']);

  // 5b) 原生状态过滤 loader：旧分类的原生命中请求迟到时同样被序号守卫丢弃，
  //     只有最新分类的 loadNativeStatus 结果能应用。
  const nativeRunState = F.createRunState();
  const nativeApplied = [];
  const slowNative = (nos, wait) => () => new Promise((resolve) => {
    setTimeout(() => resolve({ mode: 'native', nos }), wait);
  });
  const nativeEvaluate = (result) => F.computeHits({
    total: 200, category: 'confirmed',
    statusNos: result && result.nativeStatus ? result.nativeStatus.nos : [],
  });
  const nativeFirst = F.run(nativeRunState, {
    requirements: () => ({ nativeStatus: true, status: false, text: false }),
    loadNativeStatus: slowNative([7], 30),
    evaluate: nativeEvaluate,
    onApplied: (result) => nativeApplied.push(result.hits.slice()),
  });
  await tick();
  const nativeSecond = F.run(nativeRunState, {
    requirements: () => ({ nativeStatus: true, status: false, text: false }),
    loadNativeStatus: slowNative([3, 150], 0),
    evaluate: nativeEvaluate,
    onApplied: (result) => nativeApplied.push(result.hits.slice()),
  });
  const nativeFirstResult = await nativeFirst;
  const nativeSecondResult = await nativeSecond;
  assert.strictEqual(nativeFirstResult.superseded, true, '旧原生过滤请求应 superseded');
  assert.strictEqual(nativeSecondResult.applied, true);
  assert.strictEqual(nativeApplied.length, 1, '只有最新分类的原生命中能被应用');
  assert.deepStrictEqual(Array.from(nativeApplied[0]), [3, 150]);
  assert.strictEqual(nativeSecondResult.result.statusSource, 'native');

  // 5c) 原生失败 → 回退扫描（由工作区实现回退并标注；模型层只验证两种来源都能
  //     给出整份文档命中，且 statusSource 不混淆）。
  const fallbackRun = await F.run(F.createRunState(), {
    requirements: () => ({ nativeStatus: true, status: false, text: false }),
    loadNativeStatus: () => Promise.resolve({
      mode: 'fallback-scan',
      reason: '原生状态过滤超时',
      statuses: { byNo: statuses },
    }),
    evaluate: ({ nativeStatus }) => F.computeHits({
      total: 200, category: 'r1',
      statusAt: (no) => (nativeStatus.statuses.byNo.get(no) || ''),
    }),
  });
  assert.strictEqual(fallbackRun.applied, true);
  assert.strictEqual(fallbackRun.result.statusSource, 'scan', '回退扫描必须标成 scan，不能冒充 native');
  assert.deepStrictEqual(Array.from(fallbackRun.result.hits), [7]);

  // 6) 清除（cancel）后，迟到的结果也不能再应用。
  const cancelState = F.createRunState();
  let cancelledApplied = 0;
  const pending = F.run(cancelState, {
    requirements: () => ({ status: true, text: false }),
    loadStatuses: () => new Promise((resolve) => setTimeout(() => resolve({ byNo: statuses }), 20)),
    evaluate: () => F.computeHits({ total: 200, category: 'confirmed',
      statusAt: (no) => statuses.get(no) || '' }),
    onApplied: () => { cancelledApplied += 1; },
  });
  F.cancel(cancelState); // 清除筛选
  const cleared = await pending;
  assert.strictEqual(cleared.superseded, true);
  assert.strictEqual(cancelledApplied, 0, '清除后迟到的全文结果不得恢复筛选');

  // 7) 失败会回报（而不是留下“筛选中”或把局部结果当全文）。
  let failed = '';
  const failRun = await F.run(F.createRunState(), {
    requirements: () => ({ status: false, text: true }),
    loadCorpus: () => Promise.reject(new Error('全文读取不完整（3/200）')),
    onFailed: (err) => { failed = String(err && err.message || err); },
  });
  assert.strictEqual(failRun.failed, true);
  assert.strictEqual(failed, '全文读取不完整（3/200）');

  // 8) 草稿分类是本地条件：不走状态扫描，可与文本条件取交集。
  const draftOnly = F.computeHits({
    total: 6,
    category: 'drafts',
    draftAt: (no) => [2, 4, 6].includes(no),
    statusAt: () => { throw new Error('草稿筛选不应读取服务端状态'); },
  });
  assert.strictEqual(draftOnly.active, true);
  assert.strictEqual(draftOnly.draftOnly, true);
  assert.strictEqual(draftOnly.statusSource, '');
  assert.deepStrictEqual(Array.from(draftOnly.hits), [2, 4, 6]);
  const draftAndText = F.computeHits({
    total: 6,
    category: 'drafts',
    query: 'needle',
    draftAt: (no) => [2, 4, 6].includes(no),
    rowAt: (no) => ({ tgt: no === 4 ? 'needle' : 'other' }),
    matcher: (row, _conditions, query) => String(row.tgt).includes(query),
  });
  assert.deepStrictEqual(Array.from(draftAndText.hits), [4]);

  console.log('STATUS_FILTER_TEST: PASS (offline only)');
})().catch((err) => {
  console.error(err.stack || err);
  process.exit(1);
});
