/* 新版命中 API：按 rowId 拉取并映射为 Serapi 命中模型。 */
function newHitsMapper() { return window.__serapiBridge.require('hits.js'); }
export function create(deps) {
    function hitsForRow(rowNo, rowId) {
      var base = deps.docBase();
      if (!base) return { err: '新版文档 API 路径未找到' };
      var explicit = rowId === null || rowId === undefined ? '' : String(rowId);
      return { rowId: explicit || deps.rowId(rowNo), base: base };
    }
    function mapEntries(entries) {
      return newHitsMapper().map(entries || [], deps.currentSourceTokens());
    }
    // 新版命中走文档 API（与面板同源）：不依赖面板是否可见/是否已刷新，
    // 行 id 直接用 data-row-id（0 起），请求错行也不会污染。
    var rawCache = window.__md._hitsRaw || (window.__md._hitsRaw = {});
    var rawOrder = window.__md._hitsRawOrder || (window.__md._hitsRawOrder = []);
    var rawDoc = '';
    function ensureDoc() {
      var doc = location.pathname;
      if (rawDoc !== doc) {
        rawDoc = doc;
        rawCache = window.__md._hitsRaw = {};
        rawOrder = window.__md._hitsRawOrder = [];
      }
    }

    function cacheRaw(key, entries) {
      ensureDoc();
      if (!rawCache[key]) rawOrder.push(key);
      rawCache[key] = { at: Date.now(), entries: entries };
      while (rawOrder.length > 60) delete rawCache[rawOrder.shift()];
    }

    // Fetch raw hits by rowId only. This does not depend on the active editor
    // row and therefore can warm adjacent rows before the user selects them.
    function fetchRawHits(rowNo, onDone, onFail, rowId) {
      var packed = hitsForRow(rowNo, rowId);
      if (packed.err) return onFail(packed.err);
      var rowId = packed.rowId;
      deps.fetch(packed.base + '/rows/' + encodeURIComponent(rowId) + '/hits',
            { credentials: 'same-origin' })
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function (entries) {
          if (!Array.isArray(entries)) throw new Error('命中返回不是数组');
          cacheRaw(String(rowId), entries);
          onDone(entries, rowId);
        })
        .catch(function (e) { onFail(String(e.message || e)); });
    }

    function finishHits(rowNo, rowId, entries) {
      // The request is already rowId-scoped; do not reject a valid row just
      // because the Engine view has not caught up with the workspace window.
      // Tag alignment is revalidated at insertion time, while text hits remain
      // readable immediately.
      var mapped = mapEntries(entries);
      window.__md._tm = { status: 'done', ok: true,
                          tm: mapped.tm, tb: mapped.tb, at: mapped.at };
      try {
        deps.push('tm-hits', { row: rowNo, tm: mapped.tm, tb: mapped.tb, at: mapped.at });
      } catch (e) {}
      return true;
    }

    function fetchHits(rowNo, onFail, rowId) {
      ensureDoc();
      var packed = hitsForRow(rowNo, rowId);
      if (packed.err) return onFail(packed.err);
      rowId = packed.rowId;
      var cached = rowId !== null && rowId !== undefined ? rawCache[String(rowId)] : null;
      if (cached && Date.now() - cached.at < 60000) {
        if (finishHits(rowNo, rowId, cached.entries)) return;
      }
      fetchRawHits(rowNo, function (entries, id) {
        if (!finishHits(rowNo, id, entries)) {
          onFail('行已切走');
        }
      }, onFail, rowId);
    }

    function prefetchHits(rowNo, rowId) {
      ensureDoc();
      fetchRawHits(rowNo, function () {}, function () {}, rowId);
      return { ok: true, rowNo: rowNo };
    }

    function invalidateHits(rowNo, rowId) {
      ensureDoc();
      var packed = rowNo === undefined || rowNo === null ? null : hitsForRow(rowNo, rowId);
      if (packed && packed.err) return { ok: false, err: packed.err };
      if (packed) {
        var key = String(packed.rowId);
        delete rawCache[key];
        rawOrder = rawOrder.filter(function (item) { return item !== key; });
      } else {
        rawCache = window.__md._hitsRaw = {};
        rawOrder = window.__md._hitsRawOrder = [];
      }
      return { ok: true };
    }

    return { fetchHits, prefetchHits, invalidateHits };
  }
window.__mdHitsApi = { create: create };
