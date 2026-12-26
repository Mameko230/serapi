/* 当前段读取/写回：新版 view + 旧版 editor 适配入口。 */
function safeWriteError(error) {
  var raw = String(error && error.message || error || "unknown");
  if (/Failed to load|Failed to fetch|NetworkError|Load failed|net::ERR|ERR_NETWORK/i.test(raw)) return "network-error";
  return raw.replace(/https?:\/\/[^\s'"]+/gi, "[redacted-url]")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[redacted-id]")
    .slice(0, 160);
}
export function create(deps) {
    function readSegment(rowId) {
      try {
        deps.tryFocus();
        var wantsRow = rowId !== undefined && rowId !== null && rowId !== '';
        var view = wantsRow ? deps.findViewByRow(rowId) : null;
        if (wantsRow) {
          // The virtual grid only mounts rows near the viewport. Do not accept
          // an arbitrary active view as the requested row: only use it when
          // its identity matches, otherwise return an explicit pending error.
          if (!view) {
            var active = deps.activeView();
            var attrs = active && active.state && active.state.doc ? active.state.doc.attrs : null;
            if (attrs && String(attrs.rowId) === String(rowId)) view = active;
          }
          if (!view) return { ok: false, err: 'row-not-mounted', pending: true, rowId: String(rowId) };
        } else {
          view = deps.activeView() || deps.anyView();
        }
        if (!view) return { ok: false, err: '新版编辑器 view 未找到（先点进一个段）' };
        var r = deps.readView(view);
        r.ok = true;
        return r;
      } catch (e) { return { ok: false, err: 'read ERR ' + e.message }; }
    }

    function writeSegment(tokens, rowId) {
      var kind = deps.detect();
      try {
        var capsApi = window.__md && window.__md.api;
        if (capsApi && typeof capsApi.capabilities === 'function') {
          var caps = capsApi.capabilities();
          if (!caps || !caps.adapter || caps.adapter.schemaVersion !== 1
              || !caps.features || !caps.features.writePolicy) {
            return { ok: false, err: 'memoQ adapter schema unsupported' };
          }
        }
      } catch (_) { return { ok: false, err: 'memoQ adapter schema unsupported' }; }
      try {
        if (kind !== 'new') return { ok: false, err: '不在新版编辑器页面' };
        // The one authoritative save path: rowId PUT only (see ADR-0028 A).
        function directWrite() {
        var requestedRid = (rowId !== undefined && rowId !== null && String(rowId) !== '') ? String(rowId) : null;
        if (!requestedRid) return { ok: false, err: '新版行 ID 未找到' };
        var cached = null;
        try {
          var stCache = deps.rowsState();
          for (var ck in stCache.rows) {
            if (Object.prototype.hasOwnProperty.call(stCache.rows, ck)
                && String(stCache.rows[ck].rowId) === requestedRid) {
              cached = stCache.rows[ck];
              break;
            }
          }
        } catch (eCache) {}
        if (!cached) {
          // The Engine virtual grid may not have mounted this row, so it is
          // absent from the window cache. Fetch just this row by rowId.
          try {
            cached = deps.fetchRowForWrite && deps.fetchRowForWrite(requestedRid);
          } catch (eFetch) { cached = null; }
        }
        if (!cached) return { ok: false, err: '新版编辑器 view 未找到' };

        // A: one write path only. A save NEVER dispatches into memoQ's live
        // ProseMirror editor: that arms memoQ's own autosave, which can land
        // after confirm and flip the row back to edited. The mounted view is
        // read-only here (permission flags + source-tag numbering only).
        var view = null;
        try { view = deps.findViewByRow ? deps.findViewByRow(requestedRid) : null; } catch (eFind) {}
        if (!view) {
          try {
            var activeForRead = deps.activeView && deps.activeView();
            var activeAttrs = activeForRead && activeForRead.state && activeForRead.state.doc
              ? activeForRead.state.doc.attrs : null;
            if (activeAttrs && String(activeAttrs.rowId) === requestedRid
                && String(activeAttrs.segmentType || '') === 'target') view = activeForRead;
          } catch (eActive) {}
        }
        var viewLocked = !!(view && view.state && view.state.doc && view.state.doc.attrs
          && view.state.doc.attrs.locked);
        if (cached.locked || viewLocked) return { ok: false, err: '该段已锁定' };
        var flagsView = view;
        if (!flagsView) {
          try { flagsView = deps.activeView() || deps.anyView(); } catch (eFlagsView) { flagsView = null; }
        }
        var flags = flagsView ? deps.editFlags(flagsView) : {};
        if (flags.tracking) {
          return { ok: false, err: '文档已开启跟踪修改，禁止整段写回（会制造假修订）' };
        }
        if (flags.readOnly) {
          return { ok: false, err: '当前文档为只读，禁止写回' };
        }

        // Target newline tags reuse the source mq:ch identity. The row API
        // cache is canonical; a mounted source view (read-only) fills any
        // missing native output/number, preserving the old compatibility rule.
        var sourceTags = [];
        try { sourceTags = JSON.parse(JSON.stringify(cached.srcTags || [])); } catch (eTags) { sourceTags = []; }
        var sourceNewlineAttrs = [];
        var srcViewTokens = [];
        if (view && deps.readView) {
          try { srcViewTokens = deps.readView(view).srcTokens || []; } catch (eSrc) { srcViewTokens = []; }
          for (var sni = 0; sni < srcViewTokens.length; sni++) {
            var sn = srcViewTokens[sni] || {};
            var snName = String(sn.name || (sn.attrs && sn.attrs.name) || '');
            if (sn.t === 'tag' && snName === 'mq:ch') {
              sourceNewlineAttrs.push(JSON.parse(JSON.stringify(sn.attrs || {})));
            }
          }
        }
        var newlineSymbol = null;
        for (var ni = 0; ni < sourceTags.length; ni++) {
          if (String((sourceTags[ni] || {}).name || '') === 'mq:ch') {
            newlineSymbol = sourceTags[ni];
            break;
          }
        }
        if (!newlineSymbol && srcViewTokens.length && deps.tokenSymbols) {
          for (var si = 0; si < srcViewTokens.length; si++) {
            var st = srcViewTokens[si] || {};
            if (st.t === 'tag' &&
                (String(st.name || '') === 'mq:ch' ||
                 String((st.attrs && st.attrs.name) || '') === 'mq:ch')) {
              var syms = deps.tokenSymbols([st]);
              if (syms && syms.length) { newlineSymbol = syms[0]; break; }
            }
          }
        }
        if (sourceNewlineAttrs.length) {
          var srcOutput = sourceNewlineAttrs[0].output;
          if (srcOutput !== undefined && srcOutput !== null && String(srcOutput) !== '') {
            if (newlineSymbol) newlineSymbol.output = srcOutput;
            for (var sti = 0; sti < sourceTags.length; sti++) {
              var stTag = sourceTags[sti] || {};
              if (String(stTag.name || '') === 'mq:ch'
                  && (stTag.output === undefined || stTag.output === null || String(stTag.output) === '')) {
                stTag.output = srcOutput;
              }
            }
          }
        }
        var writtenRow = deps.putRow(requestedRid, {
          side: 'target',
          symbols: deps.tokenSymbols(tokens || [], newlineSymbol, sourceTags),
        });
        var st = (writtenRow && writtenRow.meta && writtenRow.meta.status)
          ? String(writtenRow.meta.status) : '';
        var rowNo = cached.rowNo;
        if (rowNo === undefined || rowNo === null) {
          rowNo = (typeof writtenRow.id === 'number') ? writtenRow.id + 1 : null;
        }
        var mapped = '';
        try { mapped = deps.rowStatus({ status: st }, true); } catch (eMap) {}
        var fullTgt = deps.symbolsText(writtenRow.target || {});
        try {
          var rows = deps.rowsState().rows;
          var cur = rows && rowNo != null ? rows[rowNo] : null;
          if (cur) {
            cur.tgt = fullTgt;
            if (writtenRow.source) cur.src = deps.symbolsPlain(writtenRow.source);
            if (writtenRow.meta && writtenRow.meta.matchRate != null) {
              cur.tmRate = Number(writtenRow.meta.matchRate) || 0;
            }
            if (mapped) cur.status = mapped;
          }
        } catch (ePatch) {}
        try {
          deps.push('row-write-result', {
            ok: true, rowNo: rowNo, rowId: requestedRid, status: st,
            mappedStatus: mapped, tgt: fullTgt.slice(0, 60), tgtFull: fullTgt,
            direct: true,
          });
        } catch (ePush) {}
        // E456: a direct write can happen while the Engine view is hidden and
        // no target row is mounted (for example after a background reload).
        // The page can still retain stale rows/caches, and an unmounted write
        // used to emit no stale request, so a later readSegment/display could
        // show old text. Always mark the Engine view stale; the host refreshes
        // it read-only on the next workspace load/show (never dispatch a fake
        // edit into memoQ's live ProseMirror view).
        try { deps.push('row-view-stale', { rowNo: rowNo, rowId: requestedRid }); } catch (eStale) {}
        return { ok: true, status: st, rowNo: rowNo, rowId: requestedRid, direct: true,
                 targetSymbols: (writtenRow.target && writtenRow.target.symbols) || [] };
        }
        return directWrite();
      } catch (e) { return { ok: false, err: 'write ERR ' + safeWriteError(e) }; }
    }

    return { readSegment: readSegment, writeSegment: writeSegment };
  }
window.__mdSegmentApi = { create: create };
