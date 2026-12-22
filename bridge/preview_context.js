/* memoQ 预览附加信息：只读解析 preview/meta + preview/html。
 * 输出每行 extras（标签/值/kind）与 speaker/maxLen；不修改页面，不把正文塞进 Qt。 */
  function classify(label) {
    var s = String(label || '');
    if (/話者|送信者|speaker|character|role|キャラ/i.test(s)) return 'speaker';
    if (/注釈|コメント|comment|备注|備考/i.test(s)) return 'comment';
    if (/コンテキスト|context|文脈|シーン|上下文|场景/i.test(s)) return 'context';
    if (/字数|文字数|長さ|长度|制限|limit/i.test(s)) return 'maxLen';
    return 'other';
  }

  function firstNumber(value) {
    var m = /-?\d+(?:\.\d+)?/.exec(String(value == null ? '' : value));
    if (!m) return 0;
    var n = Number(m[0]);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function textOf(el) {
    return String((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
  }

  function parseExtras(table) {
    var extras = [];
    var previewLines = [];
    var speaker = [];
    var maxLen = 0;
    var seenEntries = {};
    // Every row is independent. Do not inherit a label or speaker from the
    // previous row: an empty speaker cell may mean "no speaker", and guessing
    // would be worse than showing “—”. Only explicit label/value rows are
    // exposed as raw preview lines.
    var trs = window.__serapiBridge.require('adapter_dom.js').queryAll(table, 'tr');
    for (var i = 0; i < trs.length; i++) {
      var tr = trs[i];
      var leftEl = window.__serapiBridge.require('adapter_dom.js').query(tr, 'td.left');
      var rightEl = window.__serapiBridge.require('adapter_dom.js').query(tr, 'td.right');
      var label = textOf(leftEl);
      var value = textOf(rightEl);
      // Mulidelimited previews put the sheet/cell location in a single
      // cellheader row. It is metadata, not source text, and is the only
      // segment info available in some client documents.
      var headerEl = !leftEl && !rightEl ? window.__serapiBridge.require('adapter_dom.js').query(tr, 'td.cellheader') : null;
      if (headerEl) {
        var header = textOf(headerEl);
        if (header && !seenEntries['表格位置|' + header]) {
          seenEntries['表格位置|' + header] = true;
          var headerEntry = { label: '表格位置', value: header, kind: 'other', maxLen: 0 };
          extras.push(headerEntry);
          previewLines.push(headerEntry);
        }
        continue;
      }
      if ((!leftEl || !rightEl)) {
        // Some client tables (notably the ID row) do not carry the old
        // left/right cell classes. Use the first/last cells as a fallback.
        var cells = window.__serapiBridge.require('adapter_dom.js').queryAll(tr, 'th,td');
        if (cells && cells.length >= 2) {
          if (!label) label = textOf(cells[0]);
          if (!value) value = textOf(cells[cells.length - 1]);
        }
      }
      if (!label && !value) continue;
      // Prefer a language-neutral field hint when the template provides one;
      // localized labels remain the fallback for existing memoQ templates.
      var declaredKind = "";
      try {
        declaredKind = String(tr.getAttribute("data-kind") || tr.getAttribute("data-field-kind") || "").toLowerCase();
      } catch (_) {}
      var kind = ["speaker", "comment", "context", "maxLen", "other"].indexOf(declaredKind) >= 0
        ? declaredKind : classify(label);
      // Source/translation table cells are intentionally not parsed into the
      // workspace. Other columns such as ID remain available as compact info.
      if (declaredKind === "source" || declaredKind === "target" || /原文|翻译|source|target/i.test(label)) continue;
      var entry = { label: label, value: value, kind: kind,
                    maxLen: kind === 'maxLen' ? firstNumber(value) : 0 };
      extras.push(entry);
      if (label) previewLines.push(entry);
      if (kind === 'speaker' && value) speaker.push(value);
      if (kind === 'maxLen' && entry.maxLen > maxLen) maxLen = entry.maxLen;
    }
    // Fallback for a grid-like preview: a header cell names the speaker column,
    // and later rows leave the header cell blank but carry values in that column.
    if (!speaker.length) {
      var rows = window.__serapiBridge.require('adapter_dom.js').queryAll(table, 'tr');
      var speakerCol = -1;
      for (var r = 0; r < rows.length; r++) {
        var cells = window.__serapiBridge.require('adapter_dom.js').queryAll(rows[r], 'th,td');
        if (speakerCol < 0) {
          for (var c = 0; c < cells.length; c++) {
            if (classify(textOf(cells[c])) === 'speaker') { speakerCol = c; break; }
          }
        } else if (speakerCol < cells.length && textOf(cells[speakerCol])) {
          speaker.push(textOf(cells[speakerCol]));
        }
      }
    }
    return { extras: extras, previewLines: previewLines,
             speaker: speaker.join(' / '), maxLen: maxLen };
  }

export function create(deps) {
  var PREVIEW_REQUEST_TIMEOUT_MS = 12000;
  function timedFetch(url, options) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error('preview request timeout'));
      }, PREVIEW_REQUEST_TIMEOUT_MS);
      Promise.resolve().then(function () { return deps.fetch(url, options); }).then(function (value) {
        if (settled) return;
        settled = true;
        if (typeof clearTimeout === "function") clearTimeout(timer);
        resolve(value);
      }, function (error) {
        if (settled) return;
        settled = true;
        if (typeof clearTimeout === "function") clearTimeout(timer);
        reject(error);
      });
    });
  }
  function timedBody(promise, label) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error(label + ' timeout'));
      }, PREVIEW_REQUEST_TIMEOUT_MS);
      Promise.resolve(promise).then(function (value) {
        if (settled) return;
        settled = true;
        if (typeof clearTimeout === "function") clearTimeout(timer);
        resolve(value);
      }, function (error) {
        if (settled) return;
        settled = true;
        if (typeof clearTimeout === "function") clearTimeout(timer);
        reject(error);
      });
    });
  }
  var CACHE_TTL_MS = 5 * 60 * 1000;
function load(force, clientToken) {
      var docKey = location.pathname;
      var old = window.__md._previewCtx;
      var requestToken = clientToken !== undefined && clientToken !== null
        ? String(clientToken)
        : String(window.__md._previewCtxSeq = (window.__md._previewCtxSeq || 0) + 1);
      function requestStillCurrent() {
        return location.pathname === docKey && window.__md._previewCtxToken === requestToken;
      }
      if (!force && old && old.doc === docKey && old.status === 'done' && Date.now() - Number(old.at || 0) < CACHE_TTL_MS) {
        deps.push('preview-context', { ok: true, doc: docKey, token: requestToken, cached: true, rows: old.rows });
        return { ok: true, cached: true, rows: old.rows };
      }
      if (!force && old && old.doc === docKey && old.status === 'pending') {
        return { ok: true, pending: true };
      }
      // Only a request that actually starts may own the pending slot. A cached
      // pending reply with a new workspace retry token must not overwrite the
      // original request token, otherwise its timeout/retry becomes invisible.
      window.__md._previewCtxToken = requestToken;
      window.__md._previewCtx = { doc: docKey, status: 'pending', rows: [], at: Date.now() };
      var editorBase = deps.docBase && deps.docBase();
      if (!editorBase) {
        window.__md._previewCtx.status = 'error';
        deps.push('preview-context', { ok: false, rows: [], err: '文档 API 路径未找到' });
        return { ok: false, err: '文档 API 路径未找到' };
      }
      var transBase = (deps.translationBase && deps.translationBase()) || editorBase.replace('/api/editor/', '/api/translation/');
      var headers = deps.headers ? deps.headers() : {};
      headers['Content-Type'] = 'application/json';
      var metaUrl = transBase + '/preview/meta';
      timedFetch(metaUrl, { headers: headers }).then(function (r) {
        if (!r.ok) throw new Error('preview/meta HTTP ' + r.status);
        return timedBody(r.json(), 'preview/meta body');
      }).then(function (meta) {
        var metaRow = Array.isArray(meta) ? meta[0] : (meta || {});
        var files = (metaRow && metaRow.files) || [];
        if (!files.length) throw new Error('预览文件列表为空');
        return Promise.all(files.map(function (file) {
          var name = String((file && file.name) || '');
          if (!name) return Promise.resolve({ file: file, html: '' });
          return timedFetch(transBase + '/preview/html/' + encodeURIComponent(name), { headers: headers })
            .then(function (resp) {
              if (!resp.ok) throw new Error('preview/html HTTP ' + resp.status);
              return timedBody(resp.text(), 'preview/html body');
            }).then(function (html) {
              return { file: file, html: html };
            }).catch(function () {
              return { file: file, html: '' };
            });
        }));
      }).then(function (docs) {
        if (!requestStillCurrent()) return;
        var byNo = {};
        var htmlTables = 0;
        var mapCount = 0;
        var firstFile = null;
        for (var fi = 0; fi < docs.length; fi += 1) {
          var pack = docs[fi] || {};
          var file = pack.file || {};
          var map = file.rowIdsByStructuralIds || {};
          mapCount += Object.keys(map).length;
          if (!firstFile) firstFile = file;
          if (!pack.html) continue;
          var doc = new DOMParser().parseFromString(pack.html, 'text/html');
          var tables = window.__serapiBridge.require('adapter_dom.js').queryAll(doc, 'table');
          htmlTables += tables.length;
          for (var i = 0; i < tables.length; i++) {
            var t = tables[i];
            var span = window.__serapiBridge.require('adapter_dom.js').query(t, 'span[data-labIdx]');
            var labIdx = span ? parseInt(span.getAttribute('data-labIdx'), 10) : i;
            if (!isFinite(labIdx)) labIdx = i;
            var rowIds = map[String(labIdx)];
            if (!Array.isArray(rowIds) || !rowIds.length) {
              if (!map[String(labIdx)]) {
                // 映射缺失时按预览顺序兜底（只影响显示，不影响写回）。
                rowIds = [labIdx];
              }
            }
            var parsed = parseExtras(t);
            for (var k = 0; k < rowIds.length; k++) {
              var rawRid = rowIds[k];
              var rowId = typeof rawRid === 'string' ? rawRid : (typeof rawRid === 'number' && Number.isFinite(rawRid) ? String(rawRid) : '');
              if (!rowId) continue;
              var rowNo = null;
              var rs = null;
              try { rs = deps.rowsState ? deps.rowsState().rows : null; } catch (eRs) {}
              for (var ridk in (rs || {})) {
                if (Object.prototype.hasOwnProperty.call(rs, ridk) && rs[ridk] && String(rs[ridk].rowId) === rowId) { rowNo = rs[ridk].rowNo; break; }
              }
              // Legacy dense adapter only; opaque rows require adapter supplied rowNo.
              if (rowNo === null && /^(0|[1-9][0-9]*)$/.test(rowId)) rowNo = Number(rowId) + 1;
              if (!Number.isFinite(Number(rowNo)) || Number(rowNo) <= 0) continue;
              rowNo = Number(rowNo);
              var row = byNo[rowNo];
              if (!row) {
                row = byNo[rowNo] = {
                  rowNo: rowNo,
                  rowId: rowId,
                  labIdx: labIdx,
                  sourcecell: span ? String(span.getAttribute('sourcecell') || '') : '',
                  extras: [],
                  previewTextLines: [],
                  speaker: '',
                  maxLen: 0,
                };
              }
              // A row can occur in more than one preview document. Merge all
              // metadata tables instead of letting the first source/target-only
              // table suppress a later ID/extra table.
              for (var ei = 0; ei < parsed.extras.length; ei += 1) {
                var entry = parsed.extras[ei];
                var entryKey = String(entry.label || '') + '\u0000' + String(entry.value || '');
                var duplicate = false;
                for (var ri = 0; ri < row.extras.length; ri += 1) {
                  if (String(row.extras[ri].label || '') + '\u0000' + String(row.extras[ri].value || '') === entryKey) {
                    duplicate = true;
                    break;
                  }
                }
                if (!duplicate) {
                  row.extras.push(entry);
                  if (entry.label) row.previewTextLines.push(entry);
                }
              }
              if (parsed.speaker) row.speaker = row.speaker ? row.speaker + ' / ' + parsed.speaker : parsed.speaker;
              if (parsed.maxLen > row.maxLen) row.maxLen = parsed.maxLen;
            }
          }
        }
        var rows = Object.keys(byNo).map(function (key) { return byNo[key]; });
        rows.sort(function (a, b) { return a.rowNo - b.rowNo; });
        // Do not carry a speaker across rows. A blank speaker cell is a real
        // “no speaker” value in many client files; forwarding the previous name
        // would silently misattribute dialogue.
        window.__md._previewCtx = { doc: docKey, status: 'done', rows: rows, at: Date.now() };
        var firstRow = rows[0];
                deps.push('preview-context', { ok: true, doc: docKey, token: requestToken, rows: rows });
      }).catch(function (e) {
        if (!requestStillCurrent()) return;
        window.__md._previewCtx = { doc: docKey, status: 'error', rows: [], at: Date.now() };
                deps.push('preview-context', {
          ok: false, doc: docKey, token: requestToken, rows: [], err: String(e && e.message ? e.message : e).slice(0, 180),
        });
        if (window.__md._previewRetryToken !== requestToken) {
          window.__md._previewRetryToken = requestToken;
          setTimeout(function () {
            if (requestStillCurrent()) load(true, requestToken);
          }, 600);
        }
      });
      return { ok: true, pending: true };
    }

    return { previewContextReq: function (force, token) { return load(!!force, token); } };
  }

window.__mdPreviewContext = { create: create };
