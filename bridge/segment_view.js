/* 新版 ProseMirror 视图/读写：view 查找、token、PUT、写回。 */
export function create(deps) {
    /* ================= 新版编辑器（React + ProseMirror） ================= */
    function newFindView(pmEl) {
      var host = pmEl.parentElement;
      if (!host) return null;
      var fk = window.__serapiBridge.require('adapter_dom.js').reactFiberKey(host);
      if (!fk) return null;
      function looks(v) {
        return v && typeof v === 'object' && typeof v.dispatch === 'function'
          && v.state && v.state.doc && typeof v.state.doc.textBetween === 'function';
      }
      var f = host[fk], depth = 0;
      while (f && depth < 50) {
        var h = f.memoizedState, hi = 0;
        while (h && hi < 40) {
          try { if (looks(h.memoizedState) && h.memoizedState.dom === pmEl) return h.memoizedState; } catch (e) {}
          h = h.next; hi++;
        }
        var sn = f.stateNode;
        if (sn && typeof sn === 'object') {
          for (var k in sn) { try { if (looks(sn[k]) && sn[k].dom === pmEl) return sn[k]; } catch (e) {} }
        }
        var props = f.memoizedProps || {};
        for (var k2 in props) { try { if (looks(props[k2]) && props[k2].dom === pmEl) return props[k2]; } catch (e) {} }
        f = f.return; depth++;
      }
      return null;
    }
    // 无焦点兜底：按 DOM 扫描所有段，优先取未锁定的译文段（自动化测试用）
    function newAnyView() {
      var pms = deps.pagePmList();
      var fallback = null;
      for (var i = 0; i < pms.length; i++) {
        var v = newFindView(pms[i]);
        if (v && v.state.doc.attrs.segmentType === 'target') {
          if (!v.state.doc.attrs.locked) return v;
          if (!fallback) fallback = v;
        }
      }
      return fallback;
    }
    function newActiveView() {
      var sel = window.getSelection();
      var p = deps.page();
      var pmSel = window.__serapiBridge.require('adapter_dom.js').proseMirrorSelector(p);
      var pm = null;
      if (sel && sel.anchorNode && sel.anchorNode.parentElement) {
        pm = sel.anchorNode.parentElement.closest ? sel.anchorNode.parentElement.closest(pmSel) : null;
      }
      if (!pm && document.activeElement && document.activeElement.closest) {
        pm = document.activeElement.closest(pmSel);
      }
      return pm ? newFindView(pm) : null;
    }
    function newSegmentTokens(view) {
      var doc = view.state.doc;
      var tokens = [];
      doc.forEach(function (node) {
        if (node.isText) {
          var marks = node.marks.map(function (m) { return m.type.name; });
          tokens.push({ t: 'text', v: node.text, marks: marks });
        } else if (node.type.name === 'tag') {
          tokens.push({
            t: 'tag',
            name: node.attrs.name || '',
            display: node.attrs.displayText || '',
            tagType: node.attrs.type || '',
            attrs: node.attrs,
          });
        }
      });
      return tokens;
    }
    function newViewRow(view) {
      var dom = view && view.dom;
      if (!dom || !dom.closest) return null;
      try { return dom.closest('.translation-row'); } catch (e) { return null; }
    }
    function newReadSegment(view) {
      var doc = view.state.doc;
      var row = newViewRow(view);
      var rowId = row ? deps.rowIdOf(row) : null;
      var res = {
        rowId: (rowId !== null && rowId !== undefined) ? rowId : doc.attrs.rowId,
        rowNo: row ? deps.rowIndexOf(row) : null,
        locked: !!doc.attrs.locked,
        tokens: newSegmentTokens(view),
      };
      // 同行原文 tokens（桌面端左原文栏对照用）
      try {
        var srcSeg = deps.segmentEl(row, 'source');
        var srcPm = window.__serapiBridge.require('adapter_dom.js').queryProseMirror(srcSeg);
        var srcView = srcPm ? newFindView(srcPm) : null;
        if (srcView) res.srcTokens = newSegmentTokens(srcView);
      } catch (e) {}
      return res;
    }
    // token → row API symbols（PUT /rows/<id> 的 body）：文本逐码点，tag 用原始符号。
    function newTokenSymbols(tokens, newlineSymbol, sourceTags) {
      var out = [];
      var sourceUsed = {};
      var newlineSymbols = [];
      for (var ni = 0; ni < (sourceTags || []).length; ni++) {
        var ns = sourceTags[ni] || {};
        if (String(ns.name || '') === 'mq:ch') {
          newlineSymbols.push(JSON.parse(JSON.stringify(ns)));
        }
      }
      var newlineCursor = 0;
      var tagIdentity = deps.tagIdentity;
      var sourceTagFor = function (token) {
        return tagIdentity ? tagIdentity.sourceTagFor(token, sourceTags, sourceUsed) : null;
      };
      for (var i = 0; i < (tokens || []).length; i++) {
        var tk = tokens[i] || {};
        if (tk.t === 'text') {
          // 线格式是 UTF-16 code unit（服务端 symbols[].value 为 System.UInt16）。
          // 按码元切分：非 BMP 字符（emoji 等码点 > 0xFFFF）自然成为代理对两个
          // symbol；整码点直传会让 memoQ 整个 PUT 400（E279）。
          var text = String(tk.v == null ? '' : tk.v);
          for (var c = 0; c < text.length; c++) {
            out.push({ type: 1, value: text.charCodeAt(c) });
          }
        } else if (tk.t === 'newline') {
          // 按顺序复用原文的换行 symbol，而不是把第一个 symbol 重复用于
          // 所有换行；否则 memoQ 会把重复编号的 tag 当成异常并在末尾补 tag。
          var orderedNewline = newlineSymbols[newlineCursor] || newlineSymbol;
          newlineCursor += 1;
          if (orderedNewline && typeof orderedNewline === 'object') {
            out.push(JSON.parse(JSON.stringify(orderedNewline)));
          } else {
            out.push({ type: 2, tagType: 2, inlineTagType: 2, name: 'mq:ch',
                       display: { isSpecial: true, text: 'br' },
                       attributes: [{ type: 1, name: 'val', value: '\r\n' }] });
          }
        } else if (tk.t === 'tag') {
          // 写回普通 tag 时优先复用原文原始 symbol：NumID/output 和属性值都
          // 由原文决定，避免导出时编号/内容与原文不一致。2026-12-14 consensus:
          // 外来 Tag（原文没有的种类）按自身身份写回，不阻塞、不消耗原文；
          // 只有 nativeError（身份无法解析）才拒绝。
          if (tk.nativeError) throw new Error(tk.nativeError);
          var srcTag = tk.nativeRef ? sourceTagFor(tk)
            : (tagIdentity ? tagIdentity.foreignSymbolFor(tk) : null);
          if (!srcTag) {
            throw new Error(tk.nativeRef
              ? 'Tag 无法唯一对应原文 occurrence，已拒绝写回'
              : 'Tag 缺少可写回的元数据，已拒绝写回');
          }
          out.push(JSON.parse(JSON.stringify(srcTag)));
        }
      }
      return out;
    }

    // 新版保存行：PUT /rows/<rowId> {side:'target', symbols:[...]}。
    // 必须等服务端返回后再让 SaveCoordinator 回调，否则紧接着的 HTTP 确认会作用在旧内容上
    // （用户可见：memoQ 显示译文但状态未变，再按一次 Ctrl+Enter 才有时成功）。
    function newPutRowSync(rowId, body) {
      var base = deps.docBase();
      if (!base) throw new Error('文档 API 路径未找到');
      var xhr = new XMLHttpRequest();
      xhr.open('PUT', base + '/rows/' + encodeURIComponent(String(rowId)), false);
      xhr.setRequestHeader('Content-Type', 'application/json');
      var headers = deps.headers();
      for (var k in headers) {
        if (Object.prototype.hasOwnProperty.call(headers, k)) {
          try { xhr.setRequestHeader(k, headers[k]); } catch (e) {}
        }
      }
      xhr.send(JSON.stringify(body || {}));
      if (xhr.status < 200 || xhr.status >= 300) {
        throw new Error('HTTP ' + xhr.status + ' ' + String(xhr.responseText || '').slice(0, 160));
      }
      var parsed = null;
      try { parsed = JSON.parse(xhr.responseText || '{}'); } catch (e) {}
      if (!parsed) throw new Error('行保存返回不是 JSON');
      return parsed;
    }

    function newViewAttrs(attrs) {
      var out = JSON.parse(JSON.stringify(attrs || {}));
      // Row/canonical symbols use an attribute array; ProseMirror uses a map
      // keyed by attribute name. Convert only at this transport boundary so
      // numeric array indexes can never become memoQ attribute names.
      if (Array.isArray(out.attributes)) {
        var keyed = {};
        for (var ai = 0; ai < out.attributes.length; ai++) {
          var attr = out.attributes[ai] || {};
          var name = String(attr.name || '');
          if (name) keyed[name] = attr;
        }
        out.attributes = keyed;
      }
      return out;
    }
    function newWriteSegment(view, tokens, sourceNewlineAttrs) {
      var schema = view.state.schema;
      // 目标段已有 mq:ch 时克隆它的 attrs 作为兜底；优先用同段原文的
      // mq:ch 节点 attrs，否则 memoQ 会把它当成一颗全新的 tag，编号从 2 开始。
      var brAttrs = null;
      view.state.doc.forEach(function (node) {
        if (!brAttrs && node.type.name === 'tag' && node.attrs.name === 'mq:ch') {
          brAttrs = JSON.parse(JSON.stringify(node.attrs));
        }
      });
      var sourceAttrs = Array.isArray(sourceNewlineAttrs) ? sourceNewlineAttrs : [];
      var newlineCursor = 0;
      var nodes = [];
      for (var i = 0; i < tokens.length; i++) {
        var tk = tokens[i];
        if (tk.t === 'text') {
          var mk = (tk.marks || []).map(function (n) { return schema.marks[n]; }).filter(Boolean);
          nodes.push(schema.text(tk.v, mk.length ? mk : undefined));
        } else if (tk.t === 'tag') {
          if (!tk.attrs) return { ok: false, err: 'tag 缺少 attrs，无法重建' };
          nodes.push(schema.nodes.tag.create(newViewAttrs(tk.attrs)));
        } else if (tk.t === 'newline') {
          // 第一个换行对应原文第一个 mq:ch；多出的换行复用最后一颗原文 attrs
          // （memoQ 对同型特殊 tag 会共用编号，不会凭空多出 tag）。
          var attrs = null;
          if (sourceAttrs.length) {
            attrs = sourceAttrs[Math.min(newlineCursor, sourceAttrs.length - 1)];
          } else if (brAttrs) {
            attrs = brAttrs;
          }
          newlineCursor += 1;
          if (attrs) {
            nodes.push(schema.nodes.tag.create(newViewAttrs(attrs)));
            continue;
          }
          nodes.push(schema.nodes.tag.create({
            type: 'inline-self-closed', name: 'mq:ch', output: '',
            isSpecial: true, displayText: 'br',
            attributes: { val: { type: 1, value: '\r\n', name: 'val' } },
          }));
        }
      }
      view.dispatch(view.state.tr.replaceWith(0, view.state.doc.content.size, nodes));
      return { ok: true };
    }

    function newReadbackSymbols(view, symbols) {
      var out = JSON.parse(JSON.stringify(Array.isArray(symbols) ? symbols : []));
      // memoQ's row API omits the display output/NumID even when the editor
      // retains them. After the server response, combine its authoritative
      // symbols with the post-write PM native numbering in tag order.
      var tags = newSegmentTokens(view).filter(function (token) { return token.t === 'tag'; });
      var cursor = 0;
      for (var i = 0; i < out.length; i++) {
        if (Number(out[i] && out[i].type) !== 2) continue;
        var token = tags[cursor++];
        var attrs = token && token.attrs || {};
        if (out[i].output === undefined || out[i].output === null || String(out[i].output) === '') {
          if (attrs.output !== undefined) out[i].output = attrs.output;
        }
        if ((out[i].NumID === undefined || out[i].NumID === null) && attrs.NumID !== undefined) {
          out[i].NumID = attrs.NumID;
        }
      }
      return out;
    }

    return { newFindView, newAnyView, newActiveView, newSegmentTokens,
             newViewRow, newReadSegment, newTokenSymbols, newPutRowSync, newWriteSegment,
             newReadbackSymbols };
  }

window.__mdSegmentView = { create: create };
