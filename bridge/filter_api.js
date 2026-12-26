/* 新版过滤：状态、filterSet 构造、POST /filter。
 *
 * filterSet 形状（当前 memoQ 前端 bundle 的 getFilterSetFromUiState 证据；字段名照抄，
 * 不凭命名猜语义）：
 *   { status: [...], locking, matchRateBoundary, other, tag,
 *     content: { source, target, shouldIncludeSegments } }
 * 本次只接入 `status` 数组和原有 content 文本条件；locking / matchRateBoundary /
 * other / tag 还没有行为需求，不猜它们的取值形状。
 *
 * 原生状态枚举（memoQ camelCase）：
 *   notStarted / edited / trConfirmed / r1Confirmed / r2Confirmed / rejected /
 *   assembled / preTranslatedBelow100 / preTranslatedSingleMatch100To101 /
 *   preTranslatedMultipleMatch100To101 / machineTranslated / xTranslated
 * 工作区五分类 → 原生状态的映射在 electron/workspace/full-filter.js；bridge 只负责
 * 原样发请求，不把归一化状态（confirmed/reviewer1…）冒充 memoQ 枚举。
 *
 * rangesByRowIds 的 key 是 0 基 rowId：与 rows_store.entry 的 rowNo = id + 1、
 * rows_api.statuses 的 rowNo = id + 1 是同一套约定。段号（1 基）由 filter_workflow
 * 显式换算成 rowNos 暴露，调用方不要自己猜。
 *
 * 待真机验证：状态过滤返回的 rangesByRowIds 是否对每个命中行都给出 key
 * （而不是只给有文本 range 的行）；状态枚举是否与当前前端完全一致。
 */

export function state() {
    var docKey = location.pathname;
    var st = window.__md._filter;
    if (!st || st.doc !== docKey) {
      st = window.__md._filter = {
        doc: docKey, active: false, rowIds: [], rowNos: [],
        status: 'idle', error: '', req: 0,
      };
    }
    return st;
  }

  // 去空、去重、保留顺序；只接受字符串枚举数组（memoQ 原生枚举）。
export function normalizeStatuses(statuses) {
    var out = [];
    if (!Array.isArray(statuses)) return out;
    for (var i = 0; i < statuses.length; i++) {
      var s = String(statuses[i] == null ? '' : statuses[i]).trim();
      if (s && out.indexOf(s) < 0) out.push(s);
    }
    return out;
  }

  /* 构造 filterSet：
   *   - 文本条件写 content.source/target（原行为不变）；
   *   - 状态条件写 filterSet.status（原生枚举数组）；
   *   - 两者都为空时返回 {}（= 清除过滤）。 */
export function set(sourceText, targetText, regex, statuses) {
    var src = String(sourceText == null ? '' : sourceText).trim();
    var tgt = String(targetText == null ? '' : targetText).trim();
    var list = normalizeStatuses(statuses);
    var filterSet = {};
    if (list.length) filterSet.status = list;
    if (!src && !tgt) return filterSet;
    var useRegex = !!regex;
    var content = { shouldIncludeSegments: true };
    if (src) {
      content.source = { text: src, isCaseSensitive: false, matchType: 'any',
                         shouldMatchExactWordOrder: false };
      if (useRegex) content.source.isRegex = true;
    }
    if (tgt) {
      content.target = { text: tgt, isCaseSensitive: false, matchType: 'any',
                         shouldMatchExactWordOrder: false };
      if (useRegex) content.target.isRegex = true;
    }
    filterSet.content = content;
    return filterSet;
  }

export function post(deps, filterSet, onDone) {
    var base = deps.docBase();
    if (!base) return onDone('文档 API 路径未找到');
    var headers = deps.headers();
    headers['Content-Type'] = 'application/json';
    deps.fetch(base + '/filter', {
      method: 'POST', credentials: 'same-origin', headers: headers,
      body: JSON.stringify({ filterSet: filterSet, sorting: 'none' }),
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      if (j && (j.SessionExpired || j.Success === false)) {
        throw new Error((j && (j.ErrorDetails || j.ErrorMessage)) || '过滤请求未成功');
      }
      if (j && (j.isComplete === false || j.complete === false || j.truncated === true)) {
        throw new Error('过滤结果明确不完整，回退全文状态扫描');
      }
      var rows = j && j.rangesByRowIds;
      if (!Array.isArray(rows)) throw new Error('过滤返回缺少 rangesByRowIds');
      var ids = [];
      for (var i = 0; i < rows.length; i++) {
        var rawKey = rows[i] && rows[i].key;
        // ADR-0022: rangesByRowIds keys are opaque rowIds; keep them as strings
        // and never Number() them. Dense numeric keys become their decimal string.
        var id = typeof rawKey === 'string' ? rawKey
          : (typeof rawKey === 'number' && isFinite(rawKey) ? String(rawKey) : '');
        if (!id || (typeof rawKey === 'number' && rawKey < 0)) {
          throw new Error('过滤返回无效 rowId，结果不可信');
        }
        if (ids.indexOf(id) < 0) ids.push(id);
      }
      onDone(null, ids);
    }).catch(function (e) { onDone(String(e.message || e)); });
  }

window.__mdFilter = { state: state, set: set, post: post };
