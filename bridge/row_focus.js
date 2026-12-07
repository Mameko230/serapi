/* 行激活/聚焦/加载更多。 */
(function () {
  if (window.__mdRowFocus) return;
  function create(deps) {
    function newFindViewByRow(rowId) {
      var pms = deps.pagePmList();
      for (var i = 0; i < pms.length; i++) {
        var v = deps.findView(pms[i]);
        if (v && v.state.doc.attrs.segmentType === 'target'
            && String(v.state.doc.attrs.rowId) === String(rowId)) return v;
      }
      return null;
    }
    // 从参考元素向上找可纵向滚动的容器，滚一屏（虚拟滚动网格用）
    function scrollGridDown(anchor) {
      var el = anchor, n = 0;
      while (el && n < 10) {
        if (el.scrollHeight > el.clientHeight + 10) {
          try { el.scrollTop += 160; return true; } catch (e) { return false; }
        }
        el = el.parentElement; n++;
      }
      return false;
    }
    // 新版“加载更多”：优先用行数据 API 取下一批（连续行号，无虚拟网格缺口）；
    // 行数据 API 不可用（旧页面/接口报错）时退回滚动虚拟列表。
    function expandRows() {
      var api = deps.rowsState();
      if (Object.keys(api.rows).length || api.fetching || api.status === 'done') {
        if (api.done || (api.total && api.next >= api.total)) {
          api.done = true;
          return false;
        }
        return deps.rowsStart(100);
      }
      var table = deps.rowsTable();
      if (!table) return false;
      var before = table.scrollTop;
      var total = deps.rowTotal() || 1;
      var rowH = Math.max(20, Math.round(table.scrollHeight / total));
      var step = Math.max(60, table.clientHeight - rowH);
      var maxTop = Math.max(0, table.scrollHeight - table.clientHeight);
      try { table.scrollTop = Math.min(maxTop, before + step); } catch (e) { return false; }
      try { table.dispatchEvent(new Event('scroll', { bubbles: false })); } catch (e) {}
      return table.scrollTop !== before;
    }
    function activateRow(rowNo) {
      try {
        var want = parseInt(rowNo, 10);
        if (!want) return { ok: false, err: '行号无效' };
        var newRow = deps.rowByIndex(want);
        if (!newRow) {
          deps.scrollToward(want);
          newRow = deps.rowByIndex(want);
          if (!newRow) {
            window.__md._pendingRow = want;
            return { ok: true, pending: true, rowNo: want };
          }
        }
        return deps.focusRow(newRow, want);
      } catch (e) { return { ok: false, err: 'activateRow ERR ' + e.message }; }
    }

    function focusSegment(rowIdx) {
      rowIdx = Math.max(1, rowIdx || 1) - 1;
      window.__md._targetTd = null;
      var pms = deps.pagePmList();
      var fallback = null, idx = rowIdx, found = null;
      for (var i = 0; i < pms.length; i++) {
        var v = deps.findView(pms[i]);
        if (v && v.state.doc.attrs.segmentType === 'target') {
          if (!fallback) fallback = v;
          if (idx-- === 0) { found = v; break; }
        }
      }
      if (found) { try { found.focus(); } catch (e) {} return true; }
      scrollGridDown(pms[0] && pms[0].parentElement);
      if (fallback) { try { fallback.focus(); } catch (e2) {} }
      return false;
    }

    return { newFindViewByRow, scrollGridDown, expandRows, activateRow, focusSegment };
  }
  window.__mdRowFocus = { create: create };
})();
