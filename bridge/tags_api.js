/* 旧版 listTags 与编辑器字符串解析。 */
(function () {
  if (window.__mdTagsApi) return;
  function create(deps) {
    function listTags(rowNo) {
      try {
        var seg = deps.readCurrent ? deps.readCurrent() : null;
        if (!seg || (!seg.tokens && !seg.srcTokens)) {
          return { ok: false, err: '当前段尚未读取' };
        }
        function tagToken(tk) {
          if (!tk || tk.t !== 'tag') return null;
          var name = String(tk.name || (tk.attrs && tk.attrs.name) || '');
          var display = String(tk.display || (tk.attrs && tk.attrs.displayText) || '');
          if (name === 'mq:ch' || display === 'br') {
            return { t: 'newline', name: 'mq:ch' };
          }
          return {
            t: 'tag', id: tk.id == null ? '' : String(tk.id),
            kind: tk.tagKind || tk.kind || (tk.attrs && tk.attrs.tagKind) || 'empty',
            name: name, display: display,
            tagType: String(tk.tagType || (tk.attrs && tk.attrs.type) || ''),
            attrs: tk.attrs || null,
          };
        }
        function tagsOf(tokens) {
          var out = [];
          for (var i = 0; i < (tokens || []).length; i++) {
            var one = tagToken(tokens[i]);
            if (one) out.push(one);
          }
          return out;
        }
        return { ok: true, tags: tagsOf(seg.tokens), sourceTags: tagsOf(seg.srcTokens) };
      } catch (e) { return { ok: false, err: 'listTags ERR ' + e.message }; }
    }

    function parseEditorString(s) {
      var tokens = [], re = /(\{\d+>|\<\d+\}|\<\d+\>)/g, last = 0, m;
      s = String(s == null ? '' : s);
      while ((m = re.exec(s))) {
        if (m.index > last) tokens.push({ t: 'text', v: s.slice(last, m.index) });
        var code = m[0], id = /\d+/.exec(code)[0];
        tokens.push({ t: 'tag', id: id,
          tagKind: code.charAt(0) === '{' ? 'open' : (code.charAt(code.length - 1) === '}' ? 'close' : 'empty') });
        last = m.index + code.length;
      }
      if (last < s.length) tokens.push({ t: 'text', v: s.slice(last) });
      return tokens;
    }
    

    return { listTags, parseEditorString };
  }
  window.__mdTagsApi = { create: create };
})();
