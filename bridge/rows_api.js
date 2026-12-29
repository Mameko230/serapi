/* rows 网络分页/跳窗/单行刷新。依赖由 bridge 注入，状态模型在 rows_store.js。 */
export function entryOf(deps, raw) {
    return deps.entry(raw);
  }

export function rowIdentityMode(deps) {
    try {
      var api = deps.api || (window.__md && window.__md.api);
      var caps = api && typeof api.capabilities === 'function' ? api.capabilities() : null;
      var ri = caps && caps.adapter && caps.adapter.rowIdentity;
      return ri && ri.schema === 'opaque-rowid-v1' ? String(ri.mode || '') : '';
    } catch (_) { return ''; }
  }

export function idsForPositions(deps, st, startAt, end) {
    if (Array.isArray(st.rowIdCatalog)) {
      return st.rowIdCatalog.slice(startAt, end).map(function (id) {
        return typeof id === 'string' ? id : (typeof id === 'number' && Number.isFinite(id) ? String(id) : '');
      }).filter(function (id) { return !!id; });
    }
    if (rowIdentityMode(deps) !== 'dense-positional') return null;
    var ids = [];
    for (var i = startAt; i < end; i++) ids.push(i);
    return ids;
  }

export function start(deps, count) {
    var st = deps.state();
    if (st.fetching || st.done) return false;
    var f = deps.filterState();
    var filtered = !!(f.active && f.rowIds);
    var total = filtered ? f.rowIds.length : (deps.rowTotal() || 0);
    var startAt = st.next;
    if (total && startAt >= total) { st.done = true; return false; }
    var ids = [];
    if (filtered) {
      ids = f.rowIds.slice(startAt, startAt + (count || st.chunk));
    } else {
      var end = startAt + (count || st.chunk);
      if (total) end = Math.min(total, end);
      ids = idsForPositions(deps, st, startAt, end);
      if (ids === null) { st.error = 'opaque rowId requires adapter rowId catalog/cursor'; return false; }
    }
    if (!ids.length) { st.done = true; return false; }
    var base = deps.docBase();
    if (!base) { st.error = '文档 API 路径未找到'; return false; }
    var headers = deps.headers();
    headers['Content-Type'] = 'application/json';
    var docKey = deps.path();
    st.fetching = true;
    try {
      deps.fetch(base + '/rows', {
        method: 'POST', credentials: 'same-origin', headers: headers,
        body: JSON.stringify({ rowIds: ids, scope: 'entireRow' }),
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (rows) {
        if (st.doc !== docKey) return;
        if (!Array.isArray(rows)) throw new Error('行数据返回不是数组');
        for (var i = 0; i < rows.length; i++) {
          var entry = entryOf(deps, rows[i]);
          if (!entry) continue;
          st.rows[entry.rowNo] = entry;
        }
        // Advance by the requested position window. rowId is opaque
        // (ADR-0022): parseInt/Number(rowId) must never be a pagination cursor.
        st.next = startAt + ids.length;
        st.fetching = false;
        st.status = 'done';
        st.total = filtered ? total : (deps.rowTotal() || Math.max(st.total, st.next));
        if (rows.length < ids.length) st.done = true;
        deps.push('rows-updated', {
          source: 'rows-api', cached: Object.keys(st.rows).length,
        });
      }).catch(function (e) {
        if (st.doc !== docKey) return;
        st.fetching = false;
        st.error = String(e.message || e).slice(0, 160);
        st.errorAt = Date.now();
      });
    } catch (e) {
      st.fetching = false;
      st.error = String(e.message || e).slice(0, 160);
      st.errorAt = Date.now();
    }
    return true;
  }

export function jump(deps, rowNo) {
    var base = deps.docBase();
    if (!base) return { ok: false, err: '文档 API 未就绪' };
    var f = deps.filterState();
    if (f.active) return { ok: false, err: '过滤状态下暂不支持跳行' };
    var target = parseInt(rowNo, 10);
    if (!isFinite(target) || target < 1) return { ok: false, err: '行号无效' };
    var st = deps.state();
    // A new jump owns its result: clear an earlier failed jump error so the
    // waiter does not mistake it for this request's outcome.
    st.error = '';
    st.errorAt = 0;
    var total = deps.rowTotal() || st.total || 0;
    // After a document switch, aria-rowcount can still report the initial
    // 100-row window. An explicit jump target is a stronger total probe than
    // that stale number; fetch its real block instead of clamping back to 1–100.
    if (total && target > total) total = target;
    var chunk = st.chunk || 100;
    var rid = target - 1;
    var startAt = Math.max(0, rid - Math.floor(chunk / 3));
    var end = startAt + chunk;
    if (total && end > total) {
      end = total;
      startAt = Math.max(0, end - chunk);
    }
    if (!total) total = end;
    var ids = idsForPositions(deps, st, startAt, end);
    if (ids === null || !ids.length) return { ok: false, err: '行号超出范围' };
    var headers = deps.headers();
    headers['Content-Type'] = 'application/json';
    var docKey = deps.path();
    st.fetching = true;
    try {
      deps.fetch(base + '/rows', {
        method: 'POST', credentials: 'same-origin', headers: headers,
        body: JSON.stringify({ rowIds: ids, scope: 'entireRow' }),
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (rows) {
        if (st.doc !== docKey) return;
        if (!Array.isArray(rows)) throw new Error('行数据返回不是数组');
        st.rows = {};
        st.mode = 'window';
        st.windowStart = startAt;
        st.windowEnd = end - 1;
        st.next = end;
        st.total = total;
        st.fetching = false;
        st.status = 'done';
        st.error = '';
        st.done = !!(total && end >= total);
        for (var j = 0; j < rows.length; j++) {
          var entry = entryOf(deps, rows[j]);
          if (entry) st.rows[entry.rowNo] = entry;
        }
        deps.push('rows-updated', { source: 'jump' });
        deps.push('jump-ready', {
          rowNo: target, windowStart: startAt + 1, windowEnd: end,
        });
      }).catch(function (e) {
        if (st.doc !== docKey) return;
        st.fetching = false;
        st.error = String(e.message || e).slice(0, 160);
        st.errorAt = Date.now();
        deps.push('jump-error', { rowNo: target, err: st.error });
      });
    } catch (e) {
      st.fetching = false;
      st.error = String(e.message || e).slice(0, 160);
      st.errorAt = Date.now();
      return { ok: false, err: st.error };
    }
    return { ok: true, pending: true, windowStart: startAt + 1, windowEnd: end };
  }

export function prev(deps, count) {
    var st = deps.state();
    if (st.fetching) return false;
    if (st.mode !== 'window' || st.windowStart === undefined) return false;
    var startAt = parseInt(st.windowStart, 10) || 0;
    if (startAt <= 0) return false;
    var end = startAt;
    startAt = Math.max(0, startAt - (count || st.chunk || 100));
    var ids = idsForPositions(deps, st, startAt, end);
    if (ids === null || !ids.length) return false;
    var base = deps.docBase();
    if (!base) return false;
    var headers = deps.headers();
    headers['Content-Type'] = 'application/json';
    var docKey = deps.path();
    st.fetching = true;
    try {
      deps.fetch(base + '/rows', {
        method: 'POST', credentials: 'same-origin', headers: headers,
        body: JSON.stringify({ rowIds: ids, scope: 'entireRow' }),
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (rows) {
        if (st.doc !== docKey) return;
        if (!Array.isArray(rows)) throw new Error('行数据返回不是数组');
        for (var i = 0; i < rows.length; i++) {
          var entry = entryOf(deps, rows[i]);
          if (entry) st.rows[entry.rowNo] = entry;
        }
        st.windowStart = startAt;
        st.fetching = false;
        st.status = 'done';
        st.error = '';
        deps.push('rows-updated', { source: 'rows-api-prev',
                                    cached: Object.keys(st.rows).length });
      }).catch(function (e) {
        if (st.doc !== docKey) return;
        st.fetching = false;
        st.error = String(e.message || e).slice(0, 160);
        st.errorAt = Date.now();
      });
    } catch (e) {
      st.fetching = false;
      st.error = String(e.message || e).slice(0, 160);
      st.errorAt = Date.now();
      return false;
    }
    return true;
  }

  // 状态权威读取：listRows 返回的是缓存快照，不能拿来纠正左栏状态。
  // 只取 metaOnly，不拉正文/tag；返回每行当前服务端状态，并回写缓存。
export function statuses(deps, rowIds) {
    var ids = [];
    for (var i = 0; i < (rowIds || []).length; i++) {
      var raw = rowIds[i];
      var id = typeof raw === 'string' ? raw : (typeof raw === 'number' && Number.isFinite(raw) ? String(raw) : '');
      if (id && ids.indexOf(id) < 0) ids.push(id);
    }
    if (!ids.length) return Promise.resolve({ ok: true, rows: [] });
    var base = deps.docBase();
    if (!base) return Promise.resolve({ ok: false, err: '文档 API 路径未找到' });
    var headers = deps.headers();
    headers['Content-Type'] = 'application/json';
    var st = deps.state();
    var docKey = deps.path();
    return deps.fetch(base + '/rows', {
      method: 'POST', credentials: 'same-origin', headers: headers,
      body: JSON.stringify({ rowIds: ids, scope: 'metaOnly' }),
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (rows) {
      if (st.doc !== docKey || !Array.isArray(rows)) throw new Error('行状态返回异常');
      var out = [];
      // An id-less response row can only be attributed positionally when the
      // whole answer mirrors the request one-to-one. Mixed/partial answers are
      // ambiguous: skip the id-less rows instead of guessing a requested id.
      var explicitIds = 0;
      for (var c = 0; c < rows.length; c++) {
        var probe = rows[c] || {};
        var probeId = typeof probe.id === 'string'
          ? probe.id
          : (typeof probe.id === 'number' && Number.isFinite(probe.id) ? String(probe.id)
            : (typeof probe.rowId === 'string' ? probe.rowId : ''));
        if (probeId) explicitIds += 1;
      }
      var allowPositional = explicitIds === 0 && rows.length === ids.length;
      for (var j = 0; j < rows.length; j++) {
        var row = rows[j] || {};
        var id = typeof row.id === 'string' ? row.id : (typeof row.id === 'number' && Number.isFinite(row.id) ? String(row.id) : '');
        if (!id && typeof row.rowId === 'string') id = row.rowId;
        if (!id && allowPositional) id = String(ids[j] == null ? '' : ids[j]);
        if (!id) continue;
        // metaOnly 缺 status 时绝不能猜成 edited；跳过并保留当前状态。
        if (!String((row.meta && row.meta.status) || '')) continue;
        var status = deps.rowStatus(row.meta || {}, true);
        var entry = null;
        for (var rk in (st.rows || {})) {
          if (Object.prototype.hasOwnProperty.call(st.rows, rk) && st.rows[rk] && String(st.rows[rk].rowId) === id) { entry = st.rows[rk]; break; }
        }
        if (entry) entry.status = status;
        var rowNo = entry && entry.rowNo != null ? entry.rowNo : (/^(0|[1-9][0-9]*)$/.test(id) ? Number(id) + 1 : null);
        out.push({ rowId: id, rowNo: rowNo, status: status });
      }
      return { ok: true, rows: out };
    }).catch(function (e) {
      return { ok: false, err: String(e && e.message || e).slice(0, 160) };
    });
  }

  // 原生进度/状态计数：GET /rows/meta。progress.unit 由 memoQ 统计设置决定
  // （words / characters / segments），不能把 words 冒充成字；不传任何查询参数。
export function rowMeta(deps) {
    var base = deps.docBase();
    if (!base) return Promise.resolve({ ok: false, err: '文档 API 路径未找到' });
    var headers = deps.headers();
    return deps.fetch(base + '/rows/meta', {
      method: 'GET', credentials: 'same-origin', headers: headers,
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      var p = data && data.progress;
      if (!p || typeof p !== 'object') throw new Error('进度返回异常');
      var progress = {
        all: Number(p.all) || 0,
        completed: Number(p.completed) || 0,
        percentage: Number(p.percentage) || 0,
        unit: String(p.unit || ''),
        role: String(p.role || ''),
      };
      var counts = {};
      var rawCounts = data && data.counts;
      if (rawCounts && typeof rawCounts === 'object') {
        for (var key in rawCounts) {
          if (!Object.prototype.hasOwnProperty.call(rawCounts, key)) continue;
          var n = Number(rawCounts[key]);
          if (Number.isFinite(n) && n >= 0) counts[key] = n;
        }
      }
      return { ok: true, progress: progress, counts: counts };
    }).catch(function (e) {
      return { ok: false, err: String(e && e.message || e).slice(0, 160) };
    });
  }

export function refresh(deps, rowId) {
    var rid = typeof rowId === 'string' ? rowId : (typeof rowId === 'number' && Number.isFinite(rowId) ? String(rowId) : '');
    if (!rid) return false;
    var base = deps.docBase();
    if (!base) return false;
    var st = deps.state();
    var docKey = deps.path();
    var headers = deps.headers();
    headers['Content-Type'] = 'application/json';
    try {
      deps.fetch(base + '/rows', {
        method: 'POST', credentials: 'same-origin', headers: headers,
        body: JSON.stringify({ rowIds: [rid], scope: 'entireRow' }),
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (rows) {
        if (st.doc !== docKey || !Array.isArray(rows)) return;
        var contentRows = [];
        var refreshedIds = [];
        for (var i = 0; i < rows.length; i++) {
          var entry = entryOf(deps, rows[i]);
          if (!entry) continue;
          var previous = null, previousKey = null;
          for (var pk in (st.rows || {})) {
            if (Object.prototype.hasOwnProperty.call(st.rows, pk) && st.rows[pk] && String(st.rows[pk].rowId) === String(entry.rowId)) { previous = st.rows[pk]; previousKey = pk; break; }
          }
          var previousRate = previous && previous.tmRate != null ? previous.tmRate : (previous && previous.rate);
          var entryRate = entry.tmRate != null ? entry.tmRate : entry.rate;
          var payload = {
            rowId: entry.rowId, rowNo: entry.rowNo,
            src: entry.src, tgt: entry.tgt, status: entry.status,
            tmRate: entryRate, rate: entryRate, locked: entry.locked,
            srcRuns: entry.srcRuns, tgtRuns: entry.tgtRuns,
            srcTags: entry.srcTags, tgtTags: entry.tgtTags,
          };
          // Never invent a cache hole for a row outside the current block;
          // the workspace can still patch an already-loaded row from the event.
          if (!previous) { contentRows.push(payload); continue; }
          st.rows[previousKey !== null ? previousKey : entry.rowNo] = entry;
          refreshedIds.push(entry.rowId);
          if (previous.src === entry.src && previous.tgt === entry.tgt
              && previous.status === entry.status
              && Number(previousRate) === Number(entryRate)) continue;
          contentRows.push(payload);
        }
        if (refreshedIds.length) {
          // Status listeners still need the ordinary notification even when
          // the text is unchanged; only real content/status diffs patch rows.
          deps.push('rows-updated', { source: 'row-refresh', rowIds: refreshedIds });
        }
        if (contentRows.length) {
          deps.push('row-content-updated', { source: 'row-refresh', rows: contentRows });
        }
      }).catch(function () {});
    } catch (e) { return false; }
    return true;
  }

  // Explicit full-document scan for pattern search. It fetches pages into a
  // private array and never replaces the visible workspace window.
  export function scan(deps, count) {
    return new Promise(function (resolve) {
      var base = deps.docBase();
      if (!base) { resolve({ ok: false, err: '文档 API 路径未找到' }); return; }
      var total = Number(deps.rowTotal && deps.rowTotal()) || 0;
      if (!total) {
        try { total = Number(deps.state().total) || 0; } catch (e) { total = 0; }
      }
      var chunk = Math.max(50, Math.min(500, Number(count) || 250));
      var startAt = 0;
      var out = [];
      function next() {
        if (total && startAt >= total) { resolve({ ok: true, rows: out, total: total }); return; }
        var end = total ? Math.min(total, startAt + chunk) : startAt + chunk;
        var ids = [];
        for (var i = startAt; i < end; i += 1) ids.push(i);
        if (!ids.length) { resolve({ ok: true, rows: out, total: total || out.length }); return; }
        var headers = deps.headers();
        headers['Content-Type'] = 'application/json';
        deps.fetch(base + '/rows', {
          method: 'POST', credentials: 'same-origin', headers: headers,
          body: JSON.stringify({ rowIds: ids, scope: 'entireRow' }),
        }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        }).then(function (rows) {
          if (!Array.isArray(rows)) throw new Error('行数据返回不是数组');
          if (!rows.length) {
            resolve({ ok: true, rows: out, total: total || out.length });
            return;
          }
          for (var j = 0; j < rows.length; j += 1) {
            var entry = entryOf(deps, rows[j]);
            if (entry) out.push(entry);
          }
          startAt = end;
          if (!total && rows.length < ids.length) {
            resolve({ ok: true, rows: out, total: out.length });
            return;
          }
          next();
        }).catch(function (e) {
          resolve({ ok: false, err: String(e && e.message || e).slice(0, 160), rows: out });
        });
      }
      next();
    });
  }

  // Bounded-memory variant of scan(): one page per request, no accumulated
  // array and no changes to the visible workspace window/cache. The caller
  // owns pacing/cancellation and stops on a short page.
export function scanPage(deps, count, start, totalOverride) {
    return new Promise(function (resolve) {
      var base = deps.docBase();
      if (!base) { resolve({ ok: false, err: '文档 API 路径未找到' }); return; }
      var pageStart = Math.max(0, Math.floor(Number(start) || 0));
      var pageSize = Math.max(50, Math.min(500, Number(count) || 250));
      // The workspace may know the authoritative document total from
      // /rows/meta before aria-rowcount settles. Prefer that explicit total so
      // an early filter click cannot truncate the scan to the initial 100-row
      // window; fall back to the legacy rowTotal/state path only when absent.
      var explicitTotal = Number(totalOverride);
      var total = Number.isFinite(explicitTotal) && explicitTotal > 0
        ? explicitTotal
        : (Number(deps.rowTotal && deps.rowTotal()) || 0);
      if (!total) {
        try { total = Number(deps.state().total) || 0; } catch (_) { total = 0; }
      }
      if (total && pageStart >= total) {
        resolve({ ok: true, rows: [], start: pageStart, next: pageStart, total: total, done: true });
        return;
      }
      var end = total ? Math.min(total, pageStart + pageSize) : pageStart + pageSize;
      var ids = [];
      for (var i = pageStart; i < end; i += 1) ids.push(i);
      var headers = deps.headers();
      headers['Content-Type'] = 'application/json';
      deps.fetch(base + '/rows', {
        method: 'POST', credentials: 'same-origin', headers: headers,
        body: JSON.stringify({ rowIds: ids, scope: 'entireRow' }),
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (rows) {
        if (!Array.isArray(rows)) throw new Error('行数据返回不是数组');
        var out = [];
        for (var j = 0; j < rows.length; j += 1) {
          var entry = entryOf(deps, rows[j]);
          if (entry) out.push(entry);
        }
        resolve({
          ok: true, rows: out, start: pageStart, next: end,
          total: total || rows.length,
          done: total ? end >= total : (rows.length < ids.length),
        });
      }).catch(function (e) {
        resolve({ ok: false, err: String(e && e.message || e).slice(0, 160), rows: [], start: pageStart });
      });
    });
  }

  // Fetch one explicit row range without replacing the bridge's visible row
  // window. Used to slide the workspace data window under the virtual list.
export function windowRows(deps, startNo, count) {
    return new Promise(function (resolve) {
      var base = deps.docBase();
      if (!base) { resolve({ ok: false, err: '文档 API 路径未找到' }); return; }
      var total = Math.max(Number(deps.rowTotal && deps.rowTotal()) || 0,
                          Number((deps.state() || {}).total) || 0);
      var startAt = Math.max(0, Number(startNo) || 0);
      var chunk = Math.max(20, Math.min(500, Number(count) || 240));
      // An explicit block request beyond the last reported total is a probe,
      // not an invalid range. Fetch it so jump-to-row works before the grid's
      // aria-rowcount has settled after a document switch.
      if (total && startAt >= total) total = startAt + chunk;
      var end = total ? Math.min(total, startAt + chunk) : startAt + chunk;
      var ids = [];
      for (var i = startAt; i < end; i += 1) ids.push(i);
      if (!ids.length) { resolve({ ok: true, rows: [], total: total, start: startAt }); return; }
      var headers = deps.headers();
      headers['Content-Type'] = 'application/json';
      deps.fetch(base + '/rows', {
        method: 'POST', credentials: 'same-origin', headers: headers,
        body: JSON.stringify({ rowIds: ids, scope: 'entireRow' }),
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (rows) {
        if (!Array.isArray(rows)) throw new Error('行数据返回不是数组');
        var out = [];
        var st = deps.state();
        // Keep rows from previously loaded blocks as well: the write path
        // resolves an explicit rowId through this cache. Clearing it on every
        // windowRows call made save/confirm fail after adjacent prefetch
        // replaced the selected row's block.
        if (st) { st.mode = 'window'; st.windowStart = startAt; st.windowEnd = end - 1; st.next = end; }
        for (var j = 0; j < rows.length; j += 1) {
          var entry = entryOf(deps, rows[j]);
          if (entry) { out.push(entry); if (st) st.rows[entry.rowNo] = entry; }
        }
        // Bound the bridge cache as the user scrolls through a very long doc.
        if (st) {
          var keys = Object.keys(st.rows);
          if (keys.length > 2000) {
            var keepMin = Math.max(1, startAt - 400);
            var keepMax = end + 400;
            for (var ki = 0; ki < keys.length; ki += 1) {
              var rowNo = Number(keys[ki]);
              if (rowNo < keepMin || rowNo > keepMax) delete st.rows[keys[ki]];
            }
          }
        }
        if (st) {
          st.total = total || (startAt + out.length);
          st.done = !!(total && end >= total);
          st.fetching = false;
          st.status = 'done';
        }
        resolve({ ok: true, rows: out, total: total || (startAt + out.length), start: startAt });
      }).catch(function (e) {
        resolve({ ok: false, err: String(e && e.message || e).slice(0, 160), rows: [], start: startAt });
      });
    });
  }

window.__mdRowsApi = { start: start, jump: jump, prev: prev, refresh: refresh, statuses: statuses, meta: rowMeta, scan: scan, scanPage: scanPage, windowRows: windowRows };
