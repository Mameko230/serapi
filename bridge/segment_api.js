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
        if (kind === 'new') {
          var requestedRid = (rowId !== undefined && rowId !== null) ? String(rowId) : null;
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
          function directWrite() {
            if (!cached && requestedRid) {
              // The Engine virtual grid may not have mounted this row, so it
              // is absent from the window cache. Fetch just this row by rowId;
              // do not activate/scroll the Engine view and do not write the
              // stale active view.
              try {
                cached = deps.fetchRowForWrite && deps.fetchRowForWrite(requestedRid);
              } catch (eFetch) { cached = null; }
            }
            if (!cached) return null;
            if (cached.locked) return { ok: false, err: '该段已锁定' };
            var flagsView = deps.activeView() || deps.anyView();
            var flags = flagsView ? deps.editFlags(flagsView) : {};
            if (flags.tracking) {
              return { ok: false, err: '文档已开启跟踪修改，禁止整段写回（会制造假修订）' };
            }
            if (flags.readOnly) {
              return { ok: false, err: '当前文档为只读，禁止写回' };
            }
            var srcTags = cached.srcTags || [];
            var nl = null;
            for (var ni = 0; ni < srcTags.length; ni++) {
              var ns = srcTags[ni] || {};
              if (String(ns.name || '') === 'mq:ch') {
                nl = JSON.parse(JSON.stringify(ns));
                break;
              }
            }
            var writtenRow = deps.putRow(requestedRid, {
              side: 'target',
              symbols: deps.tokenSymbols(tokens || [], nl, srcTags),
            });
            var st = (writtenRow && writtenRow.meta && writtenRow.meta.status)
              ? String(writtenRow.meta.status) : '';
            var rowNo = cached.rowNo;
            var mapped = '';
            try { mapped = deps.rowStatus({ status: st }, true); } catch (eMap) {}
            var fullTgt = deps.symbolsText(writtenRow.target || {});
            try {
              var rows = deps.rowsState().rows;
              var cur = rows && rows[rowNo];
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
                        return { ok: true, status: st, rowNo: rowNo, rowId: requestedRid, direct: true,
                                 targetSymbols: (writtenRow.target && writtenRow.target.symbols) || [] };
          }
          var view = requestedRid ? deps.findViewByRow(requestedRid) : null;
          if (!view && requestedRid) {
            // Never fall back to an arbitrary active view here: it may be the
            // locked source pane or another row. Use it only when its identity
            // and target side match the requested row; otherwise use the
            // rowId-scoped direct write path below.
            var activeForWrite = deps.activeView();
            var activeAttrs = activeForWrite && activeForWrite.state && activeForWrite.state.doc
              ? activeForWrite.state.doc.attrs : null;
            if (activeAttrs && String(activeAttrs.rowId) === String(requestedRid)
                && String(activeAttrs.segmentType || '') === 'target') view = activeForWrite;
          } else if (!view) {
            view = deps.activeView() || deps.anyView();
          }
          if (!view) {
            var direct = directWrite();
            return direct || { ok: false, err: '新版编辑器 view 未找到' };
          }
          if (view.state.doc.attrs.locked) return { ok: false, err: '该段已锁定' };
          var editFlags = deps.editFlags(view);
          if (editFlags.tracking) {
            return { ok: false, err: '文档已开启跟踪修改，禁止整段写回（会制造假修订）' };
          }
          if (editFlags.readOnly) {
            return { ok: false, err: '当前文档为只读，禁止写回' };
          }
          var rid = view.state.doc.attrs.rowId;
          if (rid === undefined || rid === null) {
            var directNoView = directWrite();
            return directNoView || { ok: false, err: '新版行 ID 未找到' };
          }
          if (requestedRid && String(requestedRid) !== String(rid)) {
            var directMismatch = directWrite();
            return directMismatch || { ok: false, err: '写入行与当前活动行不一致，已拒绝' };
          }
          // 目标换行 tag 必须复用同段原文 mq:ch 的 PM attrs（type/output/
          // attributes 全套），否则 memoQ 会把它当新 tag，编号直接变成 2。
          var sourceNewlineAttrs = [];
          try {
            var srcViewTokens = deps.readView(view).srcTokens || [];
            for (var sni = 0; sni < srcViewTokens.length; sni++) {
              var sn = srcViewTokens[sni] || {};
              var snName = String(sn.name || (sn.attrs && sn.attrs.name) || '');
              if (sn.t === 'tag' && snName === 'mq:ch') {
                sourceNewlineAttrs.push(JSON.parse(JSON.stringify(sn.attrs || {})));
              }
            }
          } catch (eSrcNl) {}
          var written = deps.writeView(view, tokens || [], sourceNewlineAttrs);
          if (!written || !written.ok) return written;
          if (typeof XMLHttpRequest !== 'function') {
            // 离线契约测试没有 XHR：保留旧行为，只刷新缓存，不伪装成已服务端保存。
            deps.refreshRow(rid);
            return { ok: true, pending: true };
          }
          // 找同段原文的 mq:ch tag，把它作为译文换行的定义来源：
          // 保证写回 memoQ 的 tag name/attributes/tagType 与原文一致。
          // 优先用行 API 原始 symbol（PM attrs 不含 tagType 等字段）。
          var newlineSymbol = null;
          var sourceTags = [];
          try {
            var stRows = deps.rowsState();
            var cached = stRows && stRows.rows ? stRows.rows[Number(rid) + 1] : null;
            var rawTags = (cached && cached.srcTags) || [];
            sourceTags = rawTags;
            for (var ri = 0; ri < rawTags.length; ri++) {
              var rs = rawTags[ri] || {};
              if (String(rs.name || '') === 'mq:ch') {
                newlineSymbol = JSON.parse(JSON.stringify(rs));
                break;
              }
            }
          } catch (eRaw) {}
          if (!newlineSymbol) {
            try {
              var srcTokens = deps.readView(view).srcTokens || [];
              for (var si = 0; si < srcTokens.length; si++) {
                var st = srcTokens[si] || {};
                if (st.t === 'tag' &&
                    (String(st.name || '') === 'mq:ch' ||
                     String((st.attrs && st.attrs.name) || '') === 'mq:ch')) {
                  var syms = deps.tokenSymbols([st]);
                  if (syms && syms.length) { newlineSymbol = syms[0]; break; }
                }
              }
            } catch (eNl) {}
          }
          // row API 的原始 symbol 不一定带 output（编号）；从同段原文 PM 节点
          // 补回编号，保证 PUT 与 view 写入是同一颗 tag。
          if (sourceNewlineAttrs.length) {
            var srcOutput = sourceNewlineAttrs[0].output;
            if (srcOutput !== undefined && srcOutput !== null && String(srcOutput) !== '') {
              if (newlineSymbol) newlineSymbol.output = srcOutput;
              // newTokenSymbols 优先消费 sourceTags 里的 newline symbol，raw
              // symbol 可能没有 output，必须一起补，否则 PUT 仍是一颗新 tag。
              for (var sti = 0; sti < sourceTags.length; sti++) {
                var stTag = sourceTags[sti] || {};
                if (String(stTag.name || '') === 'mq:ch'
                    && (stTag.output === undefined || stTag.output === null || String(stTag.output) === '')) {
                  stTag.output = srcOutput;
                }
              }
            }
          }
          var row = deps.putRow(rid, { side: 'target',
                                         symbols: deps.tokenSymbols(tokens || [],
                                                                    newlineSymbol,
                                                                    sourceTags) });
          var status = (row.meta && row.meta.status) ? String(row.meta.status) : '';
          var rowNo = (typeof row.id === 'number') ? row.id + 1 : null;
          var mapped = '';
          try { mapped = deps.rowStatus({ status: status }, true); } catch (e) {}
          var fullTgt = deps.symbolsText(row.target || {});
          // PUT 已经返回该行：直接补进段列表缓存，不再额外发一次 POST /rows。
          // 只补已在缓存窗里的行，避免空缓存被写成“只有一行”的假列表。
          try {
            var st = deps.rowsState();
            var cur = st.rows && rowNo ? st.rows[rowNo] : null;
            if (cur) {
              cur.tgt = fullTgt;
              if (row.source) cur.src = deps.symbolsPlain(row.source);
              if (row.meta && row.meta.matchRate != null) {
                cur.tmRate = Number(row.meta.matchRate) || 0;
              }
              if (mapped) cur.status = mapped;
            }
          } catch (eCache) {}
          try {
            deps.push('row-write-result', {
              ok: true, rowNo: rowNo, rowId: String(rid), status: status,
              mappedStatus: mapped, tgt: fullTgt.slice(0, 60), tgtFull: fullTgt,
            });
          } catch (e) {}
                    var responseSymbols = (row.target && row.target.symbols) || [];
                    return { ok: true, status: status, rowNo: rowNo, rowId: String(rid),
                             targetSymbols: deps.readbackSymbols
                               ? deps.readbackSymbols(view, responseSymbols) : responseSymbols };
        }
        return { ok: false, err: '不在新版编辑器页面' };
      } catch (e) { return { ok: false, err: 'write ERR ' + safeWriteError(e) }; }
    }

    return { readSegment: readSegment, writeSegment: writeSegment };
  }
window.__mdSegmentApi = { create: create };
