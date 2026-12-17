/* TM/TB hit request: new-editor document API only. */
export function create(deps) {
    function rowKey(rowId) {
      return rowId === null || rowId === undefined ? '' : String(rowId);
    }
    function slots() {
      return window.__md._tmByRow || (window.__md._tmByRow = {});
    }
    function write(rowId, value) {
      value.rowId = rowId;
      slots()[rowId] = value;
      // Compatibility view for older callers; row-scoped polls never use it.
      window.__md._tm = value;
      return value;
    }
    function generations() {
      return window.__md._tmReqGen || (window.__md._tmReqGen = {});
    }
    function tmHitsReq(rowNo, rowId) {
      var id = rowKey(rowId);
      if (!id) {
        var err = 'TM/TB 请求缺少显式 rowId';
        try { deps.push('tm-err', { row: rowNo, err: err }); } catch (e) {}
        return { ok: false, err: err };
      }
      var sequence = generations();
      var generation = (Number(sequence[id]) || 0) + 1;
      sequence[id] = generation;
      var isCurrent = function () { return sequence[id] === generation; };
      var fail = function (err) {
        if (!isCurrent()) return;
        write(id, { status: 'done', ok: false, err: String(err) });
        try { deps.push('tm-err', { row: rowNo, rowId: id, err: String(err).slice(0, 200) }); } catch (e) {}
      };
      try {
        if (window.__md_fakeRes) {
          write(id, { status: 'done', ok: true, tm: [], tb: [], at: [] });
          try { deps.push('tm-hits', { row: rowNo, rowId: id, tm: [], tb: [], at: [] }); } catch (e) {}
          return { ok: true };
        }
      } catch (e) {}
      write(id, { status: 'pending', t: Date.now() });
      try {
        deps.fetchHits(rowNo, fail, id, isCurrent);
        return { ok: true, rowId: id };
      } catch (e) {
        fail(e.message);
        return { ok: false, err: String(e.message || e) };
      }
    }

    function tmHitsPoll(rowNo, rowId) {
      var id = rowKey(rowId);
      var t = id ? slots()[id] : window.__md._tm;
      return JSON.stringify(t || (id ? { status: 'none', rowId: id } : { status: 'none' }));
    }

    return { tmHitsReq: tmHitsReq, tmHitsPoll: tmHitsPoll };
  }
window.__mdTmHits = { create: create };
