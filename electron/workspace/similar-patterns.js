/* High-precision sentence-pattern finder.
 * Unlike similar.js (lexical bigram/LCS), this compares grammatical skeletons:
 * content words become "◇", particles/auxiliaries/punctuation stay. It is pure
 * and only reads the in-memory corpus; it never talks to memoQ.
 */
(function () {
  if (window.SerapiPatterns) return;

  var FUNCTION_WORDS = new Set([
    "の", "が", "は", "を", "に", "で", "と", "や", "か", "ね", "よ", "な",
    "だ", "です", "ます", "た", "て", "で", "ない", "ある", "いる", "する",
    "なる", "れる", "られる", "せる", "させる", "そう", "よう", "みたい",
    "らしい", "だけ", "しか", "ほど", "など", "ので", "のに", "けど",
    "けれど", "ながら", "たり", "れば", "なら", "って", "という", "から",
    "まで", "より", "へ", "も", "こそ", "さえ", "でも", "って", "さ", "れ",
    "ら", "せ", "っ", "ん", "だっ", "だろ", "だろう", "でしょう", "でしょう",
    "られる", "させる", "いただ", "くださ", "もら", "くれ", "あげ",
  ]);
  var PUNCT_RE = /^[\s\u3000、。，．！？：；「」『』（）［］｛｝〜～…—・!?.,;:()[\]{}"'…\-]+$/;
  var segmenter = null;
  try {
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      segmenter = new Intl.Segmenter("ja", { granularity: "word" });
    }
  } catch (_) {}

  function words(text) {
    var value = String(text == null ? "" : text).normalize("NFKC");
    if (!value) return [];
    if (segmenter) {
      var out = [];
      for (var part of segmenter.segment(value)) {
        var w = String(part.segment || "");
        if (w) out.push(w);
      }
      return out;
    }
    return Array.from(value);
  }

  function signature(text) {
    var out = [];
    var pendingPlaceholder = false;
    var ws = words(text);
    for (var i = 0; i < ws.length; i++) {
      var w = String(ws[i] || "").trim();
      if (!w) continue;
      if (PUNCT_RE.test(w)) {
        if (w === "、" || w === "，" || w === "。" || w === "！" || w === "？" || w === "!" || w === "?") {
          out.push(w);
        }
        pendingPlaceholder = false;
        continue;
      }
      if (FUNCTION_WORDS.has(w) || /^(の|が|は|を|に|で|と|から|まで|より|へ|って|そう|ない|た|て)$/.test(w)) {
        out.push(w);
        pendingPlaceholder = false;
      } else {
        if (!pendingPlaceholder) out.push("◇");
        pendingPlaceholder = true;
      }
    }
    return out;
  }

  function signatureSimilarity(a, b) {
    var left = Array.isArray(a) ? a : signature(a);
    var right = Array.isArray(b) ? b : signature(b);
    if (!left.length || !right.length) return 0;
    var n = left.length;
    var m = right.length;
    var dp = [];
    for (var i = 0; i <= n; i += 1) dp.push(new Uint16Array(m + 1));
    for (var x = 1; x <= n; x += 1) {
      for (var y = 1; y <= m; y += 1) {
        dp[x][y] = left[x - 1] === right[y - 1]
          ? dp[x - 1][y - 1] + 1
          : Math.max(dp[x - 1][y], dp[x][y - 1]);
      }
    }
    return dp[n][m] / Math.max(n, m);
  }

  function windowSource(list, start, length) {
    var out = [];
    for (var i = 0; i < length; i += 1) {
      var seg = list[start + i];
      if (!seg || !String(seg.src || "").trim()) return null;
      out.push(seg);
    }
    return out;
  }

  function buildCandidates(segments, currentNo, options) {
    var opts = options || {};
    var limit = Math.max(1, Number(opts.limit) || 8);
    var maxLength = Math.min(6, Math.max(1, Number(opts.maxLength) || 4));
    var threshold = Number(opts.threshold) || 0.72;
    var list = Array.from(segments || []).filter(function (seg) {
      return seg && String(seg.src || "").trim();
    }).sort(function (a, b) { return Number(a.no) - Number(b.no); });
    var currentIndex = list.findIndex(function (seg) { return Number(seg.no) === Number(currentNo); });
    if (currentIndex < 0) return [];
    var cache = opts.cache && typeof opts.cache === "object" ? opts.cache : null;
    var sigs;
    if (cache) {
      var sameRows = Array.isArray(cache.rows) && cache.rows.length === list.length
        && Array.isArray(cache.sources) && Array.isArray(cache.signatures)
        && cache.rows.every(function (seg, i) { return seg === list[i]; })
        && cache.sources.every(function (src, i) { return src === String(list[i].src); });
      if (sameRows) {
        sigs = cache.signatures;
      } else {
        sigs = list.map(function (seg) { return signature(seg.src); });
        cache.rows = list.slice();
        cache.sources = list.map(function (seg) { return String(seg.src || ""); });
        cache.signatures = sigs;
        cache.tables = new Map();
      }
    } else {
      sigs = list.map(function (seg) { return signature(seg.src); });
    }
    // Signature segmentation is expensive. The caller may pass a persistent
    // cache; the table below depends only on signatures, so neighbouring row
    // switches reuse the previous comparisons instead of recomputing all rows.
    var tables = cache && cache.tables instanceof Map ? cache.tables : new Map();
    function simsFor(index) {
      var key = sigs[index].join("\u0001");
      var row = tables.get(key);
      if (!row) {
        row = new Float64Array(list.length);
        for (var j = 0; j < list.length; j += 1) {
          row[j] = signatureSimilarity(sigs[index], sigs[j]);
        }
        tables.set(key, row);
      }
      return row;
    }
    var byKey = new Map();
    for (var length = 1; length <= maxLength; length += 1) {
      for (var offset = 0; offset < length; offset += 1) {
        var currentStart = currentIndex - offset;
        if (currentStart < 0 || currentStart + length > list.length) continue;
        var currentWindow = list.slice(currentStart, currentStart + length);
        var currentSims = currentWindow.map(function (_seg, i) { return simsFor(currentStart + i); });
        var currentPattern = currentSims.map(function (_row, i) { return sigs[currentStart + i]; }).join("|");
        for (var start = 0; start + length <= list.length; start += 1) {
          // Do not compare against itself or overlapping context.
          if (start < currentStart + length && start + length > currentStart) continue;
          var candidateWindow = list.slice(start, start + length);
          var candidateSeg = candidateWindow[offset];
          if (!candidateSeg || !String(candidateSeg.tgt || "").trim()) continue;
          if (Number(candidateSeg.no) === Number(currentNo)) continue;
          var sum = 0;
          var min = 1;
          var qualified = true;
          for (var i = 0; i < length; i += 1) {
            var score = currentSims[i][start + i];
            if (score < threshold) { qualified = false; break; }
            sum += score;
            if (score < min) min = score;
          }
          if (!qualified) continue;
          var avg = sum / length;
          var total = avg * 0.65 + min * 0.35 + (length > 1 ? 0.01 * (length - 1) : 0);
          var key = String(candidateSeg.no) + ":" + length;
          var previous = byKey.get(key);
          if (previous && previous.score >= total) continue;
          byKey.set(key, {
            id: key,
            currentNo: Number(currentNo),
            candidateNo: Number(candidateSeg.no),
            score: Math.min(1, total),
            length: length,
            offset: offset,
            startNo: Number(candidateWindow[0].no),
            endNo: Number(candidateWindow[length - 1].no),
            pattern: currentPattern,
            group: candidateWindow.map(function (seg, pos) {
              return { no: Number(seg.no), src: String(seg.src || ""), tgt: String(seg.tgt || ""), position: pos };
            }),
            candidateSeg: candidateSeg,
            currentSeg: currentWindow[offset],
          });
        }
      }
    }
    return Array.from(byKey.values())
      .sort(function (a, b) { return (b.score - a.score) || (a.candidateNo - b.candidateNo); })
      .slice(0, limit);
  }

  window.SerapiPatterns = { signature: signature, signatureSimilarity: signatureSimilarity, buildCandidates: buildCandidates };
})();
