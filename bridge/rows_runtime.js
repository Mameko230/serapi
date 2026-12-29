/* 行数据 API / 过滤 / 文档 API 基础运行时。 */
function bridgeModuleApi(id, globalName) { return (window.__serapiBridge && window.__serapiBridge.require(id)) || window[globalName]; }
  var newRowStatusApi = window.__serapiBridge.require('row_status.js');
export function create(deps) {
    function newRowsApiState() { return bridgeModuleApi('rows_store.js', '__mdRowsStore').state(); }
    function newRowStatusFromMeta(meta, hasTarget) {
      try {
        if (newRowStatusApi && newRowStatusApi.fromMeta) {
          return newRowStatusApi.fromMeta(meta, hasTarget);
        }
      } catch (e) {}
      // 新版 row.meta.status 是 memoQ 枚举 camelCase：
      // notStarted/edited/trConfirmed/manuallyConfirmed/reviewer1Confirmed/
      // reviewer2Confirmed/rejected/assembled/pretranslated.../machineTranslated 等。
      var st = String((meta && meta.status) || '');
      var low = st.toLowerCase();
      if (/r2[-_\s]*confirmed|reviewer[-_\s]*2|proofreader[-_\s]*2/.test(low)) return 'reviewer2';
      if (/r1[-_\s]*confirmed|reviewer[-_\s]*1|proofreader[-_\s]*1/.test(low)) return 'reviewer1';
      if (/rejected/.test(low)) return 'rejected';
      if (/manuallyconfirmed|tr[-_\s]*confirmed|(^|[^a-z])translated(confirmed)?([^a-z]|$)|(^|[^a-z])confirmed([^a-z]|$)/.test(low)) return 'confirmed';
      if (/pre[-_\s]*translated|assembled|machine[-_\s]*translated|xtranslated/.test(low)) {
        return hasTarget ? 'edited' : 'untranslated';
      }
      if (/not[-_\s]*started|untrans|empty/.test(low)) return 'untranslated';
      if (/edited/.test(low)) return hasTarget ? 'edited' : 'untranslated';
      return hasTarget ? 'edited' : 'untranslated';
    }
    function newRowApiEntry(raw) { return bridgeModuleApi('rows_store.js', '__mdRowsStore').entry(raw, deps.symbolsPlainText, newRowStatusFromMeta); }
    function newRowsDeps() {
      return {
        state: newRowsApiState, filterState: newFilterState, rowTotal: deps.rowTotal,
        path: function () { return location.pathname; },
        docBase: newDocApiBase, headers: newApiHeaders, fetch: newApiFetch,
        entry: newRowApiEntry, rowStatus: newRowStatusFromMeta,
        push: function (type, payload) {
          try { deps.push(type, payload); } catch (e) {}
        },
      };
    }
    function newRowsApiStart(count) {
      return bridgeModuleApi('rows_api.js', '__mdRowsApi').start(newRowsDeps(), count);
    }
    // 长文档跳行：不要从第 1 行慢慢滚，直接把缓存窗换成目标附近的一段连续行。
    // 列表仍显示原始行号；向下滚到底再按 st.next 继续扩批（向上不回补，再跳一次即可）。
    function newRowsApiJump(rowNo) {
      return bridgeModuleApi('rows_api.js', '__mdRowsApi').jump(newRowsDeps(), rowNo);
    }
    // Same jump, but resolve only after the target window has been fetched and
    // return that window in one call. The workspace can then replace the list
    // atomically instead of polling listRows and racing the old 100-row state.
    function newRowsApiJumpAndWait(rowNo) {
      return new Promise(function (resolve) {
        var started = bridgeModuleApi('rows_api.js', '__mdRowsApi').jump(newRowsDeps(), rowNo);
        if (!started || !started.ok) { resolve(started || { ok: false, err: '跳行未启动' }); return; }
        var tries = 0;
        var timer = setInterval(function () {
          var st = newRowsApiState();
          tries += 1;
          var hasWindowStart = st.windowStart !== undefined && st.windowStart !== null
            && Number.isFinite(Number(st.windowStart));
          var hasWindowEnd = st.windowEnd !== undefined && st.windowEnd !== null
            && Number.isFinite(Number(st.windowEnd));
          if (st.error) {
            clearInterval(timer);
            resolve({ ok: false, err: st.error });
            return;
          }
          // E469: windowStart=0 is a valid first-window start. The previous
          // truthy check made every jump to rows 1..33 wait for the 8s timeout.
          if (!st.fetching && hasWindowStart && hasWindowEnd) {
            clearInterval(timer);
            var list = newRowsApiList();
            resolve({ ok: true, rows: list.rows, total: list.total,
                      windowStart: st.windowStart, windowEnd: st.windowEnd, target: rowNo });
            return;
          }
          if (tries >= 80) {
            clearInterval(timer);
            resolve({ ok: false, err: '跳行请求超时' });
          }
        }, 100);
      });
    }
    function newRowsApiPrepend() {
      return bridgeModuleApi('rows_api.js', '__mdRowsApi').prev(newRowsDeps(), 100);
    }
    function newRowsApiList() { var f = newFilterState();
      var filteredTotal = (f.active && f.rowIds) ? f.rowIds.length : 0;
      var st = newRowsApiState();
      // aria-rowcount can initially report only the first rendered batch (100)
      // and become the full document count after the grid settles. Treat the
      // DOM total as authoritative whenever it is larger, otherwise jump/limit
      // validation stays stuck at 100 rows on long documents.
      var domTotal = deps.rowTotal();
      if (!filteredTotal && domTotal && domTotal > st.total) st.total = domTotal;
      return bridgeModuleApi('rows_store.js', '__mdRowsStore').list(st, filteredTotal, domTotal); }
    // 写回/确认后刷新单行缓存：段列表走 API 缓存，不刷新会一直显示保存前的旧译文。
    function newRefreshRowCache(rowId) {
      return bridgeModuleApi('rows_api.js', '__mdRowsApi').refresh(newRowsDeps(), rowId);
    }
    // 只读状态刷新：不返回正文，不改变行内容/缓存窗，只把服务端 meta.status 读回来。
    function newRowsApiStatuses(rowIds) {
      return bridgeModuleApi('rows_api.js', '__mdRowsApi').statuses(newRowsDeps(), rowIds);
    }
    function newRowsApiMeta() {
      return bridgeModuleApi('rows_api.js', '__mdRowsApi').meta(newRowsDeps());
    }
    function newRowsApiScan(count, start, total) {
      var api = bridgeModuleApi('rows_api.js', '__mdRowsApi');
      if (start !== undefined && start !== null) return api.scanPage(newRowsDeps(), count, start, total);
      return api.scan(newRowsDeps(), count);
    }
    function newRowsApiWindow(startNo, count) {
      return bridgeModuleApi('rows_api.js', '__mdRowsApi').windowRows(newRowsDeps(), startNo, count);
    }
    /* ---- 新版过滤（原生 filter API，只读视图操作）----
       POST /api/editor/.../filter {filterSet, sorting}
       filterSet 可带 status（memoQ 原生状态枚举数组）和 content.source/target 文本条件；
       → {rangesByRowIds:[{key: rowId, value:[ranges]}]}；key 就是命中的 0 基 rowId，
       空 filterSet 表示清除过滤。只改视图，不改文档内容。
       状态过滤结果通过只读 filterState API 轮询（POST 只返回 pending + req）。 */
    function newRowsApiReset() { bridgeModuleApi('rows_store.js', '__mdRowsStore').reset(); }
    function newFilterState() { return bridgeModuleApi('filter_api.js', '__mdFilter').state(); }
    function newFilterSet(sourceText, targetText, regex, statuses) {
      return bridgeModuleApi('filter_api.js', '__mdFilter').set(sourceText, targetText, regex, statuses);
    }
    function newFilterPost(filterSet, onDone) { return bridgeModuleApi('filter_api.js', '__mdFilter').post({ docBase: newDocApiBase, headers: newApiHeaders, fetch: newApiFetch }, filterSet, onDone); }
    function newDocApiBase() {
      return newApiNamespace('editor');
    }
    function newApiNamespace(ns) {
      try {
        var apiClient = bridgeModuleApi('api_client.js', '__mdApiClient'); if (apiClient && apiClient.namespaceBase) {
          return apiClient.namespaceBase(ns);
        }
      } catch (e) {}
      // /memoqweb/editor/projects/<prj>/docs/<doc> → /memoqweb/editor/api/<ns>/projects/...
      var m = /^(\/memoqweb\/editor)(\/projects\/[^/]+\/docs\/[^/]+)/.exec(location.pathname);
      return m ? (m[1] + '/api/' + ns + m[2]) : null;
    }
    function newRowIdFor(rowNo) {
      // 渲染中的行用 data-row-id；未渲染时按 0 基行号兜底。
      var row = deps.rowByIndex(parseInt(rowNo, 10));
      var rowId = row ? deps.rowIdOf(row) : null;
      if (rowId === null || rowId === undefined) {
        rowId = String(Math.max(0, parseInt(rowNo, 10) - 1));
      }
      return String(rowId);
    }
    function newRowIdForWrite(rowNo) {
      var row = deps.rowByIndex(parseInt(rowNo, 10));
      var rowId = row ? deps.rowIdOf(row) : null;
      return (rowId === null || rowId === undefined || rowId === '') ? null : String(rowId);
    }
    function newApiFetch(url, init) {
      try {
        apiClient = bridgeModuleApi('api_client.js', '__mdApiClient'); if (apiClient && apiClient.fetch) {
          return apiClient.fetch(url, init || {});
        }
      } catch (e) {}
      return fetch(url, init);
    }
    function newApiHeaders() {
      try {
        apiClient = bridgeModuleApi('api_client.js', '__mdApiClient'); if (apiClient && apiClient.headers) {
          return apiClient.headers();
        }
      } catch (e) {}
      // 新版 POST 需要 CSRF + XHR 标记（与页面 axios 封装一致），否则 400。
      var h = { 'X-Requested-With': 'XMLHttpRequest' };
      try {
        var m = /(?:^|;\s*)X-CSRF-TOKEN=([^;]+)/.exec(document.cookie || '');
        if (m) h['X-CSRF-TOKEN'] = decodeURIComponent(m[1]);
      } catch (e) {}
      try {
        var bearer = localStorage.getItem('X-Auth-Bearer');
        if (bearer) h['Authorization'] = 'Bearer ' + bearer;
      } catch (e) {}
      return h;
    }

    return { newRowsApiState, newRowStatusFromMeta, newRowApiEntry, newRowsDeps, newRowsApiStart, newRowsApiJump, newRowsApiJumpAndWait, newRowsApiPrepend, newRowsApiList, newRefreshRowCache, newRowsApiStatuses, newRowsApiMeta, newRowsApiScan, newRowsApiWindow, newRowsApiReset, newFilterState, newFilterSet, newFilterPost, newDocApiBase, newApiNamespace, newRowIdFor, newRowIdForWrite, newApiFetch, newApiHeaders };
  }
window.__mdRowsRuntime = { create: create };
