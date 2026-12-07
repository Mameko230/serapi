/* TM/TB hit request: new-editor document API only. */
(function () {
  if (window.__mdTmHits) return;

  function create(deps) {
    function tmHitsReq(rowNo) {
      var fail = function (err) {
        window.__md._tm = { status: 'done', ok: false, err: String(err) };
        try { deps.push('tm-err', { row: rowNo, err: String(err).slice(0, 200) }); } catch (e) {}
      };
      try {
        if (window.__md_fakeRes) {
          window.__md._tm = { status: 'done', ok: true, tm: [], tb: [], at: [] };
          try { deps.push('tm-hits', { row: rowNo, tm: [], tb: [], at: [] }); } catch (e) {}
          return { ok: true };
        }
      } catch (e) {}
      window.__md._tm = { status: 'pending', t: Date.now() };
      try {
        deps.fetchHits(rowNo, fail);
        return { ok: true };
      } catch (e) {
        fail(e.message);
        return { ok: false, err: String(e.message || e) };
      }
    }

    function tmHitsPoll() {
      var t = window.__md._tm;
      return JSON.stringify(t || { status: 'none' });
    }

    return { tmHitsReq: tmHitsReq, tmHitsPoll: tmHitsPoll };
  }
  window.__mdTmHits = { create: create };
})();
