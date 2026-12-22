/* 页面基础 API：ping / detect / documentStats。 */
export function create(deps) {
    function ping() { return 'pong'; }
    function detect() { return deps.detect(); }

    // 文档统计严格沿用 memoQ 原生展示：旧版 Doc 百分比；新版完成字数/总字数（百分比）。
    // 不用缓存行估算全文件，也不根据百分比反推完成字数。
    function documentStats() {
      try {
        var best = null;
        var np = deps.page();
        var els = window.__serapiBridge.require('adapter_dom.js').queryAll(document, (np && np.bodyAll) || 'body *');
        for (var i = 0; i < els.length; i++) {
          var tag = String(els[i].tagName || '').toLowerCase();
          if (tag === 'script' || tag === 'style') continue;
          var text = String(els[i].textContent || '').replace(/\s+/g, ' ').trim();
          var m = /(\d[\d,]*)\s*\/\s*(\d[\d,]*)\s*\(\s*(\d+(?:\.\d+)?)\s*%\s*\)/.exec(text);
          if (m && (!best || text.length < best.len)) {
            best = { len: text.length, done: m[1], total: m[2], percent: m[3] };
          }
        }
        if (!best) return { ok: false, err: '未找到 memoQ 全文件字数统计' };
        return { ok: true, mode: 'words', done: best.done, total: best.total,
                 percent: best.percent,
                 text: best.done + '/' + best.total + ' (' + best.percent + '%)' };
      } catch (e) { return { ok: false, err: 'documentStats ERR ' + e.message }; }
    }

    function pageMeta() {
      try {
        var t = String(document.title || '').trim();
        var p = t.split(/\s+[|·–—-]\s+/).map(function (x) { return String(x || '').trim(); })
          .filter(function (x) { return x && !/memoq|webtrans|loading\s+your\s+document/i.test(x); });
        var langs = [];
        window.__serapiBridge.require('adapter_dom.js').queryAll(document, '[class*="language-pair"],[data-testid*="language-pair"]').forEach(function (n) {
          var v = String(n.textContent || '').replace(/\s+/g, ' ').trim();
          if (v && v.length <= 32 && langs.indexOf(v) < 0 && langs.length < 3) langs.push(v);
        });
        // memoQ preview tables expose the real language codes in labels such as
        // "JA - Sheet1!A (原文)" and "CHS - Sheet1!B (翻译 - zho-CN)".
        try {
          var srcCode = '';
          var tgtCode = '';
          window.__serapiBridge.require('adapter_dom.js').queryAll(document, 'td.left').forEach(function (cell) {
            var text = String(cell.textContent || '').replace(/\s+/g, ' ').trim();
            var m = /^([A-Za-z]{2,8})\s*-.*\((?:原文|翻译)/.exec(text);
            if (!m) return;
            if (text.indexOf('原文') >= 0 && !srcCode) srcCode = m[1];
            if (text.indexOf('翻译') >= 0 && !tgtCode) tgtCode = m[1];
          });
          if (srcCode && tgtCode) langs.unshift(srcCode + ' → ' + tgtCode);
        } catch (e) {}
        var project = p[1] ? p[0] : '';
        var file = p[1] || p[0] || '';
        return { ok: true, title: t.slice(0, 200), project: project.slice(0, 120),
                 file: file.slice(0, 120), languages: langs };
      } catch (e) { return { ok: false, err: String(e && e.message || e) }; }
    }

    return { ping, detect, documentStats, pageMeta };
  }
window.__mdPageInfo = { create: create };
