/* Segment info / comments: new-editor document API only. */
export function create(deps) {
    function fetchNew(rowNo) {
      var base = deps.space('translation');
      var rowId = deps.rowId(rowNo);
      var rid = rowId === null || rowId === undefined ? '' : String(rowId);
      if (!base) {
        deps.push('segment-info', { ok: true, rowNo: Number(rowNo), contextId: '',
                                    originalId: '', comments: [], commentsLoading: false,
                                    err: '新版注释 API 路径未找到' });
        return;
      }
      if (!rid) {
        var missing = { ok: false, rowNo: Number(rowNo), contextId: '', originalId: '',
                        comments: [], commentsLoading: false, newEditor: true,
                        err: 'rowId 未找到，无法读取注释' };
        window.__md._info = missing;
        deps.push('segment-info', missing);
        return;
      }
      var headers = deps.headers();
      headers['Content-Type'] = 'application/json';
      deps.fetch(base + '/comments', {
        method: 'POST', credentials: 'same-origin', headers: headers,
        // ADR-0022: rowId is opaque. Only the legacy dense decimal form keeps
        // the numeric wire shape this endpoint has always accepted; leading
        // zeros/opaque ids are sent verbatim, never parseInt-ed.
        body: JSON.stringify({ rowIds: [/^(0|[1-9][0-9]*)$/.test(rid) ? Number(rid) : rid] }),
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (items) {
        if (!Array.isArray(items)) throw new Error('注释返回不是数组');
        if (String(window.__md._infoRow) !== String(rowNo)) return;
        var info = { ok: true, rowNo: Number(rowNo), contextId: '', originalId: '',
                     comments: deps.commentTexts(items), commentsLoading: false,
                     newEditor: true };
        window.__md._info = info;
        deps.push('segment-info', info);
      }).catch(function (e) {
        if (String(window.__md._infoRow) !== String(rowNo)) return;
        var info = { ok: true, rowNo: Number(rowNo), contextId: '', originalId: '',
                     comments: [], commentsLoading: false, newEditor: true,
                     err: String(e.message || e).slice(0, 160) };
        window.__md._info = info;
        deps.push('segment-info', info);
      });
    }

    function segmentInfo(rowNo) {
      window.__md._infoRow = rowNo;
      window.__md._info = { status: 'pending', rowNo: Number(rowNo) };
      fetchNew(rowNo);
      return { ok: true, rowNo: Number(rowNo), contextId: '', originalId: '',
               comments: [], commentsLoading: true, newEditor: true };
    }

    return { fetchNew: fetchNew, segmentInfo: segmentInfo };
  }
window.__mdSegmentInfo = { create: create };
