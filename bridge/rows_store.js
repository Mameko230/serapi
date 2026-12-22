/* 新版 rows 缓存状态：分页窗口的纯数据部分（状态、单行映射、列表投影）。
 * 网络请求仍由 bridge 发起，模块只负责可测试的行缓存模型。 */
export function state() {
    var docKey = location.pathname;
    var st = window.__md._rowsApi;
    if (!st || st.doc !== docKey) {
      st = window.__md._rowsApi = {
        doc: docKey, status: 'idle', fetching: false, done: false, error: '',
        errorAt: 0, rows: {}, next: 0, total: 0, chunk: 100,
      };
    }
    return st;
  }

export function reset() {
    window.__md._rowsApi = null;
  }

export function segmentSymbols(seg) {
    if (!seg) return [];
    if (seg.symbols) return seg.symbols;
    if (seg.segment && seg.segment.symbols) return seg.segment.symbols;
    return [];
  }

export function tagSymbols(seg) {
    var out = [];
    var symbols = segmentSymbols(seg);
    for (var i = 0; i < symbols.length; i++) {
      var s = symbols[i] || {};
      if (String(s.type) === '2' || String(s.type) === 'tag' || String(s.type) === 'Tag') {
        out.push(s);
      }
    }
    return out;
  }

export function symbolText(value) {
    if (typeof value === 'number') {
      try { return String.fromCodePoint(value); } catch (e) {}
    }
    return String(value == null ? '' : value);
  }

// ADR-0022: server row identity is an opaque string. Only a value the server
// actually supplied may become a rowId; positions/rowNo are never converted
// into identity here.
export function normalizeRowId(value) {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function denseRowNo(rowId, suppliedRowNo) {
  var supplied = Number(suppliedRowNo);
  if (Number.isFinite(supplied) && supplied > 0) return supplied;
  var id = normalizeRowId(rowId);
  // Legacy dense adapter only: canonical decimal strings without leading zero.
  if (/^(0|[1-9][0-9]*)$/.test(id)) return Number(id) + 1;
  return null;
}
export function sourceRuns(seg) {
    var symbols = segmentSymbols(seg);
    var out = [];
    var buf = '';
    function flush() {
      if (buf) { out.push({ t: 'text', v: buf }); buf = ''; }
    }
    for (var i = 0; i < symbols.length; i++) {
      var sym = symbols[i] || {};
      var type = String(sym.type);
      if (type === '2' || type === 'tag' || type === 'Tag') {
        flush();
        var name = String(sym.name || '');
        var display = sym.display || {};
        var label = typeof display === 'object'
          ? String(display.text == null ? '' : display.text)
          : String(display == null ? '' : display);
        var tagType = String(sym.inlineTagType) === '2' ? 'inline-self-closed' : 'inline-closed';
        var token = {
          t: 'tag', name: name, display: label, tagType: tagType, raw: sym,
          attrs: { name: name, type: tagType, output: sym.output, NumID: sym.NumID,
                   displayText: label, isSpecial: !!display.isSpecial, attributes: sym.attributes },
        };
        if (name === 'mq:ch') {
          // Only the built-in empty-key newline is normalized here. A custom
          // display=br remains a Tag until the current project classifies it.
          out.push({ t: 'newline', token: token });
          continue;
        }
        out.push({ t: 'tag', name: name, label: label || name, token: token });
      } else {
        buf += symbolText(sym.value);
      }
    }
    flush();
    return out;
  }

export function entry(raw, plainText, rowStatus) {
    var id = normalizeRowId(raw && raw.id);
    if (!id || (typeof (raw && raw.id) === "number" && (!isFinite(Number(raw.id)) || Number(raw.id) < 0))) return null;
    var rowNo = denseRowNo(id, raw && raw.rowNo);
    var meta = (raw && raw.meta) || {};
    var src = plainText(raw && raw.source);
    var tgt = plainText(raw && raw.target);
    return {
      rowNo: rowNo, rowId: id, src: src, tgt: tgt,
      locked: !!meta.isLocked, maxLen: 0,
      status: rowStatus(meta, !!tgt),
      tmRate: Number(meta.matchRate || 0) || 0,
      // 原始 source tag symbols：写回换行 tag 时直接复用原文值/类型，
      // 不从 ProseMirror attrs 重建（PM 会丢失 tagType 等字段）。
      srcTags: tagSymbols(raw && raw.source),
      srcRuns: sourceRuns(raw && raw.source),
      tgtTags: tagSymbols(raw && raw.target),
      tgtRuns: sourceRuns(raw && raw.target),
    };
  }

export function list(st, filteredTotal, rowTotal) {
    var out = [];
    for (var k in st.rows) {
      if (Object.prototype.hasOwnProperty.call(st.rows, k)) out.push(st.rows[k]);
    }
    out.sort(function (a, b) { return a.rowNo - b.rowNo; });
    var total = filteredTotal || st.total || rowTotal;
    var done = !!st.done || (total > 0 && st.next >= total);
    return {
      rows: out, total: total, cached: out.length,
      done: done, error: st.error || '', filtered: !!filteredTotal,
      mode: st.mode || 'prefix',
      windowStart: st.windowStart || 0, windowEnd: st.windowEnd || 0,
    };
  }

window.__mdRowsStore = { state: state, reset: reset, entry: entry, list: list, normalizeRowId: normalizeRowId, denseRowNo: denseRowNo };
