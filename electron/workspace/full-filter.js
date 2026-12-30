/* 全文过滤模型：状态分类 + 原文/译文条件 + 请求序号守卫。
 *
 * 纯模型模块：不碰 DOM、不发网络请求，供工作区与离线测试共用。
 *
 * 状态分类的数据来源：
 *   memoQ 原生 filterSet.status（全文 API）。点击五分类后工作区向 `POST /filter`
 *   发送 { filterSet: { status: [<memoQ camelCase 枚举>] }, sorting: 'none' }，
 *   拿回 rangesByRowIds 的 0 基 rowId → 1 基段号，直接驱动全文命中列表。
 *   证据（当前 memoQ 前端 bundle）：getFilterSetFromUiState 的结构含 status 数组，
 *   枚举为 notStarted/edited/trConfirmed/r1Confirmed/r2Confirmed/rejected/assembled/
 *   preTranslatedBelow100/preTranslatedSingleMatch100To101/
 *   preTranslatedMultipleMatch100To101/machineTranslated/xTranslated。
 *   字段名照抄，不凭命名猜语义。
 *   待真机验证：状态过滤返回的 rangesByRowIds 是否对每个命中行都给出 key；
 *   枚举是否与当前前端完全一致（尤其 manuallyConfirmed 与五分类的对应关系）。
 *   原生 filter 不可用/明确失败时，工作区才回退到全文状态扫描（rowStatuses），
 *   且必须在过滤栏明确标注“回退”，不能把扫描结果伪装成原生结果。
 *
 * 原文/译文过滤使用全文行语料（bridge `scanRows`，只读取，不替换可见窗口）；
 * 与状态过滤命中取交集，段号保持真实文档段号。
 */
(function () {
  if (window.SerapiFullFilter) return;

  // 八个分类：statuses 是 row_status.js 归一化后的本地状态（扫描兜底用）；
  // nativeStatuses 是 memoQ 原生 filterSet.status 枚举（正常路径用）。
  const CATEGORIES = [
    { key: 'all', label: '全部', statuses: null, nativeStatuses: null },
    { key: 'unstarted', label: '未开始', statuses: ['untranslated'], nativeStatuses: ['notStarted'] },
    { key: 'edited', label: '编辑', statuses: ['edited'], nativeStatuses: ['edited'] },
    { key: 'confirmed', label: '确认', statuses: ['confirmed'], nativeStatuses: ['trConfirmed'] },
    { key: 'r1', label: 'R1', statuses: ['reviewer1'], nativeStatuses: ['r1Confirmed'] },
    { key: 'r2', label: 'R2', statuses: ['reviewer2'], nativeStatuses: ['r2Confirmed'] },
    { key: 'rejected', label: '拒绝', statuses: ['rejected'], nativeStatuses: ['rejected'] },
    { key: 'drafts', label: '草稿', statuses: null, nativeStatuses: null, draftsOnly: true },
  ];

  function category(key) {
    const wanted = String(key == null ? '' : key);
    for (let i = 0; i < CATEGORIES.length; i += 1) {
      if (CATEGORIES[i].key === wanted) return CATEGORIES[i];
    }
    return null;
  }

  // 返回该分类接受的状态集合；「全部」返回 null（不附加状态条件）。
  function categoryStatuses(key) {
    const found = category(key);
    return found ? found.statuses : null;
  }

  // 返回该分类对应的 memoQ 原生状态枚举；「全部」返回 null（不附加 status）。
  function categoryNativeStatuses(key) {
    const found = category(key);
    return found ? found.nativeStatuses : null;
  }

  function categoryLabel(key) {
    const found = category(key);
    return found ? found.label : '';
  }

  function statusMatches(key, status) {
    const statuses = categoryStatuses(key);
    if (!statuses) return true;
    return statuses.indexOf(String(status || '')) >= 0;
  }

  // 原生 filter 命中的段号（1 基）去重、排序；非法值不猜。
  function normalizeNativeNos(list) {
    if (list == null) return null;
    const out = [];
    const add = (value) => {
      const no = Number(value);
      if (Number.isFinite(no) && no >= 1 && out.indexOf(no) < 0) out.push(no);
    };
    if (typeof list.forEach === 'function' && typeof list.has === 'function') {
      list.forEach(add);
    } else if (Array.isArray(list)) {
      for (let i = 0; i < list.length; i += 1) add(list[i]);
    }
    out.sort((a, b) => a - b);
    return out;
  }

  // 与 workspace/filter-query.js 的条件形状保持一致；这里只做去空和字符串化，
  // 真正的匹配交给 SerapiFilter.matches，避免两套匹配语义。
  function normalizeConditions(raw) {
    const out = [];
    const list = Array.isArray(raw) ? raw : [];
    for (let i = 0; i < list.length; i += 1) {
      const item = list[i] || {};
      const value = String(item.value == null ? '' : item.value).trim();
      if (!value) continue;
      out.push({ field: String(item.field || 'source'), op: String(item.op || 'contains'), value });
    }
    return out;
  }

  /* 计算全文命中段号（真实文档段号）与缺口计数：
   * - statusNos：原生 filter 命中的段号数组（1 基）。给了它就只按它判定状态，
   *   不再读 statusAt，也不统计“状态未知”（原生结果是权威全文结果）；
   * - unknownStatus：扫描兜底时状态索引缺行，不猜、不纳入；
   * - missingRows：文本语料缺行，不能把局部结果冒充全文。
   *
   * options:
   *   total        文档总段数
   *   category     分类 key（all/unstarted/edited/confirmed/r1/r2/rejected）
   *   query        快速搜索文本
   *   conditions   叠加条件数组
   *   statusNos    原生 filter 命中段号（1 基，可选）
   *   statusAt(no) -> 归一化状态字符串（扫描兜底/本地重算用，缺省空）
   *   rowAt(no)    -> 归一化段对象（缺省 null）
   *   draftAt(no) -> bool（草稿分类的本地草稿判定，缺省 false）
   *   matcher(seg, conditions, query) -> bool（通常是 SerapiFilter.matches）
   */
  function computeHits(options) {
    const opts = options || {};
    const total = Math.max(0, Math.floor(Number(opts.total) || 0));
    const categoryKey = String(opts.category || 'all');
    const statuses = categoryStatuses(categoryKey);
    const draftsOnly = categoryKey === 'drafts';
    const nativeNos = normalizeNativeNos(opts.statusNos);
    const nativeSet = nativeNos ? new Set(nativeNos) : null;
    const conditions = normalizeConditions(opts.conditions);
    const query = String(opts.query == null ? '' : opts.query).trim();
    const needsStatus = statuses !== null || nativeSet !== null;
    const needsText = !!query || conditions.length > 0;
    const hits = [];
    let unknownStatus = 0;
    let missingRows = 0;
    const base = {
      active: false, hits, unknownStatus: 0, missingRows: 0, total,
      category: categoryKey, query, conditions,
      statusSource: nativeSet ? 'native' : (needsStatus ? 'scan' : ''),
      statusNos: nativeNos,
    };
    base.draftOnly = draftsOnly;
    if (!needsStatus && !needsText && !draftsOnly) return base;
    const matcher = opts.matcher;
    for (let no = 1; no <= total; no += 1) {
      if (needsStatus) {
        if (nativeSet) {
          if (!nativeSet.has(no)) continue;
        } else {
          const status = String((opts.statusAt ? opts.statusAt(no) : '') || '');
          if (!status) { unknownStatus += 1; continue; }
          if (statuses.indexOf(status) < 0) continue;
        }
      }
      if (draftsOnly && !(typeof opts.draftAt === 'function' && opts.draftAt(no))) continue;
      if (needsText) {
        const row = opts.rowAt ? opts.rowAt(no) : null;
        if (!row) { missingRows += 1; continue; }
        if (typeof matcher !== 'function' || !matcher(row, conditions, query)) continue;
      }
      hits.push(no);
    }
    base.active = true;
    base.unknownStatus = unknownStatus;
    base.missingRows = missingRows;
    return base;
  }

  function createRunState() {
    return { seq: 0 };
  }

  function cancel(runState) {
    if (runState) runState.seq = Number(runState.seq || 0) + 1;
  }

  /* 一次“全文过滤”运行：先按需取原生状态过滤命中/全文状态索引/语料，再统一判定并应用。
   * 序号守卫保证旧的异步结果不能覆盖新分类：每个 await 之后都检查当前序号。
   *
   * deps:
   *   requirements() -> {nativeStatus: bool, status: bool, text: bool}
   *   loadNativeStatus() -> Promise<{mode:'native', nos:[...]}|{mode:'fallback-scan', statuses, reason}>
   *   loadStatuses() / loadCorpus() -> Promise（可共享 in-flight）
   *   evaluate({nativeStatus, statuses, corpus, requirements}) -> computeHits() 结果
   *   onStart(requirements) / onApplied(result) / onFailed(err)
   */
  async function run(runState, deps) {
    const state = runState || createRunState();
    const dep = deps || {};
    const seq = (state.seq = Number(state.seq || 0) + 1);
    const isCurrent = () => Number(state.seq) === seq;
    let requirements = {};
    try {
      requirements = (typeof dep.requirements === 'function' ? dep.requirements() : {}) || {};
    } catch (_) { requirements = {}; }
    if (typeof dep.onStart === 'function') {
      try { dep.onStart(requirements); } catch (_) {}
    }
    try {
      let nativeStatus = null;
      if (requirements.nativeStatus) {
        if (typeof dep.loadNativeStatus !== 'function') throw new Error('missing-native-status-loader');
        nativeStatus = await dep.loadNativeStatus();
        if (!isCurrent()) return { seq, superseded: true };
      }
      let statuses = null;
      if (requirements.status) {
        if (typeof dep.loadStatuses !== 'function') throw new Error('missing-status-loader');
        statuses = await dep.loadStatuses();
        if (!isCurrent()) return { seq, superseded: true };
      }
      let corpus = null;
      if (requirements.text) {
        if (typeof dep.loadCorpus !== 'function') throw new Error('missing-corpus-loader');
        corpus = await dep.loadCorpus();
        if (!isCurrent()) return { seq, superseded: true };
      }
      if (!isCurrent()) return { seq, superseded: true };
      if (typeof dep.evaluate !== 'function') throw new Error('missing-evaluate');
      const result = dep.evaluate({ nativeStatus, statuses, corpus, requirements });
      if (!isCurrent()) return { seq, superseded: true };
      if (typeof dep.onApplied === 'function') dep.onApplied(result);
      return { seq, applied: true, result };
    } catch (err) {
      if (!isCurrent()) return { seq, superseded: true, error: err };
      if (typeof dep.onFailed === 'function') {
        try { dep.onFailed(err); } catch (_) {}
      }
      return { seq, failed: true, error: err };
    }
  }

  window.SerapiFullFilter = {
    CATEGORIES, category, categoryStatuses, categoryNativeStatuses, categoryLabel,
    statusMatches, normalizeNativeNos, normalizeConditions, computeHits,
    createRunState, cancel, run,
  };
})();
