/* 过滤：新版 filter API + 旧版原生过滤面板。
 *
 * 新版 filterReq(direction, source, target, regex, statuses)：
 *   - statuses 是 memoQ 原生状态枚举数组（五分类映射见 electron/workspace/full-filter.js）；
 *   - 请求体固定 {filterSet:{status:[...], content:...}, sorting:'none'}；
 *   - POST 只代表“请求已受理”，返回 {ok:true, pending:true, req}，结果
 *     （rangesByRowIds → 0 基 rowIds → 1 基 rowNos）通过只读 filterState API 轮询。
 *     rows-updated 事件不带 rowIds，不能当成状态过滤结果；
 *   - 每次请求递增 req；迟到的旧响应只丢弃，不能覆盖新请求的 rowIds/状态。
 *
 * 旧版编辑器仍走原生过滤面板（同步调用），行为不变。
 *
 * 待真机验证：状态过滤的 rangesByRowIds 是否覆盖每个命中行；状态枚举是否完全一致。
 */
export function create(deps) {
    // 新版：发起一次过滤请求，返回 pending + req；响应只认可 req 最新的那一次。
    function startNew(filterSet, clear) {
      var f = deps.filterState();
      var req = Number(f.req || 0) + 1;
      f.req = req;
      f.status = 'pending';
      f.error = '';
      deps.filterPost(filterSet, function (err, rowIds) {
        if (Number(f.req) !== req) return; // 旧请求的迟到响应：丢弃
        if (err) {
          f.status = 'error';
          f.error = String(err).slice(0, 160);
          try { deps.push('filter-error', { err: f.error }); } catch (e) {}
          return;
        }
        var rawIds = Array.isArray(rowIds) ? rowIds : [];
        var ids = [], nos = [];
        var cachedRows = null;
        try { cachedRows = deps.rowsState ? deps.rowsState().rows : null; } catch (eCached) {}
        // Build one rowId -> rowNo index per response instead of scanning the
        // whole row cache for every filtered row (O(hits * cachedRows)).
        var rowNoById = null;
        if (cachedRows) {
          rowNoById = Object.create(null);
          for (var rk in cachedRows) {
            if (!Object.prototype.hasOwnProperty.call(cachedRows, rk)) continue;
            var cached = cachedRows[rk];
            if (!cached || cached.rowId === undefined || cached.rowId === null) continue;
            var cachedId = String(cached.rowId);
            if (!Object.prototype.hasOwnProperty.call(rowNoById, cachedId)) {
              rowNoById[cachedId] = cached.rowNo;
            }
          }
        }
        if (!clear) {
          for (var i = 0; i < rawIds.length; i++) {
            var raw = rawIds[i]; var id = typeof raw === 'string' ? raw : (typeof raw === 'number' && Number.isFinite(raw) ? String(raw) : '');
            if (!id) continue;
            ids.push(id);
            var no = rowNoById && Object.prototype.hasOwnProperty.call(rowNoById, id)
              ? rowNoById[id] : null;
            // Legacy dense adapter only: non-loaded rows have no supplied rowNo yet.
            if (no === null && /^(0|[1-9][0-9]*)$/.test(id)) no = Number(id) + 1;
            if (Number.isFinite(Number(no)) && Number(no) > 0) nos.push(Number(no));
          }
        }
        f.active = !clear;
        f.rowIds = clear ? [] : ids;
        f.rowNos = clear ? [] : nos;
        f.status = 'done';
        f.error = '';
        deps.rowsReset();
        try { deps.push('rows-updated', { source: clear ? 'filter-clear' : 'filter' }); } catch (e) {}
      });
      return { ok: true, pending: true, req: req };
    }

    function filterReq(direction, sourceText, targetText, regex, statuses) {
      try {
        return startNew(deps.filterSet(sourceText, targetText, regex, statuses), false);
      } catch (e) { return { ok: false, err: '过滤器 ERR ' + e.message }; }
    }
    function clearFilterReq() {
      try {
        return startNew({}, true);
      } catch (e) { return { ok: false, err: '清除过滤器 ERR ' + e.message }; }
    }

    // 只读快照：状态过滤结果（rowIds 0 基 / rowNos 1 基）、pending/done/error、请求序号。
    function filterState() {
      try {
        var f = deps.filterState();
        return {
          // P2-06: filterState's helper doc pathname is never consumed by the
          // workspace; do not expose a real project/document path over IPC.
          ok: true, editor: 'new', doc: '',
          active: !!f.active,
          rowIds: Array.isArray(f.rowIds) ? f.rowIds.slice() : [],
          rowNos: Array.isArray(f.rowNos) ? f.rowNos.slice() : [],
          status: String(f.status || 'idle'),
          error: String(f.error || ''),
          req: Number(f.req || 0),
        };
      } catch (e) {
        return { ok: false, error: String(e && e.message || e).slice(0, 160) };
      }
    }

    return { filterReq, clearFilterReq, filterState };
  }
window.__mdFilterWorkflow = { create: create };
