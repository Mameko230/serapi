/* 新版命中 API：按 rowId 拉取并映射为 Serapi 命中模型。 */
function newHitsMapper() { return window.__serapiBridge.require('hits.js'); }
export function create(deps) {
    function hitsForRow(rowNo, rowId) {
      var explicit = rowId === null || rowId === undefined ? '' : String(rowId);
      if (!explicit) return { err: 'TM/TB 请求缺少显式 rowId' };
      var base = deps.docBase();
      if (!base) return { err: '新版文档 API 路径未找到' };
      return { rowId: explicit, base: base };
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
    function fetchRawHits(rowNo, onDone, onFail, rowId, isCurrent) {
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
          if (typeof isCurrent === 'function' && !isCurrent()) return;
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
      var id = String(rowId);
      var result = { status: 'done', ok: true, rowId: id,
                     tm: mapped.tm, tb: mapped.tb, at: mapped.at };
      var slots = window.__md._tmByRow || (window.__md._tmByRow = {});
      slots[id] = result;
      window.__md._tm = result;
      try {
        deps.push('tm-hits', { row: rowNo, rowId: id, tm: mapped.tm, tb: mapped.tb, at: mapped.at });
      } catch (e) {}
      return true;
    }

    function fetchHits(rowNo, onFail, rowId, isCurrent) {
      ensureDoc();
      var current = typeof isCurrent === 'function' ? isCurrent : function () { return true; };
      var packed = hitsForRow(rowNo, rowId);
      if (packed.err) return onFail(packed.err);
      rowId = packed.rowId;
      var cached = rowId !== null && rowId !== undefined ? rawCache[String(rowId)] : null;
      if (cached && Date.now() - cached.at < 60000) {
        if (!current()) return;
        if (finishHits(rowNo, rowId, cached.entries)) return;
      }
      fetchRawHits(rowNo, function (entries, id) {
        if (!current()) return;
        if (!finishHits(rowNo, id, entries)) {
          onFail('行已切走');
        }
      }, onFail, rowId, current);
    }

    function prefetchHits(rowNo, rowId) {
      ensureDoc();
      var packed = hitsForRow(rowNo, rowId);
      if (packed.err) return { ok: false, err: packed.err };
      fetchRawHits(rowNo, function () {}, function () {}, packed.rowId);
      return { ok: true, rowNo: rowNo, rowId: packed.rowId };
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
