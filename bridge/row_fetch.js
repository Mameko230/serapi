/* Fetch exactly one row for the direct-write fallback. Used only when the
   Engine view is stale/unmounted and the target row is absent from the window
   cache; it never changes the active Engine row. */
export function fetchRow(rowId, deps) {
    try {
      if (!deps || typeof XMLHttpRequest !== 'function') return null;
      var base = deps.docBase && deps.docBase();
      if (!base) return null;
      var rid = parseInt(rowId, 10);
      if (!isFinite(rid) || rid < 0) return null;
      var xhr = new XMLHttpRequest();
      xhr.open('POST', base + '/rows', false);
      xhr.setRequestHeader('Content-Type', 'application/json');
      var headers = deps.headers ? deps.headers() : {};
      for (var k in headers) {
        if (Object.prototype.hasOwnProperty.call(headers, k)) {
          try { xhr.setRequestHeader(k, headers[k]); } catch (eH) {}
        }
      }
      xhr.send(JSON.stringify({ rowIds: [rid], scope: 'entireRow' }));
      if (xhr.status < 200 || xhr.status >= 300) return null;
      var payload = null;
      try { payload = JSON.parse(xhr.responseText || '[]'); } catch (eJson) { return null; }
      var rows = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.rows) ? payload.rows : []);
      for (var i = 0; i < rows.length; i += 1) {
        var row = rows[i] || {};
        if (Number(row.id) === rid && deps.rowEntry) return deps.rowEntry(row);
      }
    } catch (e) {}
    return null;
  }
window.__mdRowFetch = { fetchRow: fetchRow };
