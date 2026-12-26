/* 实时 QA 纯规则引擎：输入 token 流，输出段内警告；不依赖 DOM、不写页面。 */
  export const RULE_LABELS = {
    digits: '数字', tags: 'Tag', width: '全半角', terms: '术语', lineLength: '行长',
  };
  export const RULE_CONFIDENCE = {
    digits: 'high', tags: 'high', terms: 'medium', width: 'low', lineLength: 'medium',
  };

  function plain(tokens, keepNewline) {
    var out = '';
    for (var i = 0; i < (tokens || []).length; i++) {
      var t = tokens[i] || {};
      if (t.t === 'text') out += String(t.v == null ? '' : t.v);
      else if (t.t === 'newline') out += keepNewline ? '\n' : ' ';
      else if (t.t === 'tag') out += '\uFFFC';
    }
    return out;
  }

  function lineTexts(tokens) {
    var lines = [''];
    for (var i = 0; i < (tokens || []).length; i++) {
      var t = tokens[i] || {};
      if (t.t === 'newline') { lines.push(''); continue; }
      if (t.t === 'text') {
        var parts = String(t.v == null ? '' : t.v).split('\n');
        for (var j = 0; j < parts.length; j++) {
          if (j) lines.push('');
          lines[lines.length - 1] += parts[j];
        }
      }
    }
    return lines;
  }

  function normalizeDigits(s) {
    return String(s || '').replace(/[０-９]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
    });
  }

  function digitRuns(s) {
    var m = normalizeDigits(s).match(/\d+/g) || [];
    return m;
  }

  function digitOptionText(tokens, opt) {
    var text = plain(tokens, true);
    if (opt && opt.ignoreUrls) {
      text = text.replace(/https?:\/\/[^\s<>"']+|www\.[^\s<>"']+/gi, ' ');
    }
    if (opt && opt.ignoreListNumbers) {
      text = text.replace(/^([ \t]*)(\d+)([.)、])/gm, function (m, lead, digits, end) {
        return lead + ' '.repeat(digits.length) + end;
      });
    }
    return text;
  }

  function isYearNumber(value) {
    var n = Number(value);
    return /^\d{4}$/.test(String(value)) && n >= 1900 && n <= 2099;
  }

  function scalarValue(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') {
      // memoQ/PM payloads can nest the usable value under `value` or `text`.
      // Never fall through to String(object) → "[object Object]" in QA text.
      if (value.value !== undefined) return scalarValue(value.value);
      if (value.text !== undefined) return scalarValue(value.text);
      return '';
    }
    return String(value);
  }

  function attrSignature(value) {
    if (value === null || value === undefined) return '';
    if (Array.isArray(value)) {
      return value.map(function (a) {
        a = a || {};
        return String(a.name || '') + '=' + scalarValue(a.value);
      }).sort().join('&');
    }
    if (typeof value === 'object') {
      return Object.keys(value).sort().map(function (k) {
        return k + '=' + scalarValue(value[k]);
      }).join('&');
    }
    return String(value);
  }

  function tagDisplayInfo(t) {
    if (!t) return { no: '', value: '', name: '' };
    if (t.t === 'newline') return { no: '', value: '', name: 'mq:ch' };
    var attrs = t.attrs || {};
    var raw = t.raw || {};
    function firstValue(container) {
      if (!container) return '';
      if (Array.isArray(container)) {
        for (var i = 0; i < container.length; i++) {
          var item = container[i] || {};
          var n = String(item.name || '').toLowerCase();
          if (n === 'val') return scalarValue(item.value);
        }
        for (var j = 0; j < container.length; j++) {
          var it = container[j] || {};
          if (String(it.name || '').toLowerCase() === 'displaytext') {
            return scalarValue(it.value);
          }
        }
        return '';
      }
      if (typeof container === 'object') {
        var keys = Object.keys(container);
        for (var k = 0; k < keys.length; k++) {
          if (keys[k].toLowerCase() === 'val') return scalarValue(container[keys[k]]);
        }
      }
      return '';
    }
    var no = attrs.output !== undefined ? attrs.output
           : (t.output !== undefined ? t.output
             : (raw.output !== undefined ? raw.output : (t.id !== undefined ? t.id : '')));
    var value = firstValue(attrs.attributes !== undefined ? attrs.attributes : raw.attributes);
    if (!value) {
      var display = attrs.display !== undefined ? attrs.display : raw.display;
      value = scalarValue(display);
      if (!value && attrs.displayText !== undefined) value = scalarValue(attrs.displayText);
      if (!value && t.display !== undefined) value = scalarValue(t.display);
    }
    return {
      no: scalarValue(no),
      value: String(value || ''),
      name: scalarValue(t.name || attrs.name || raw.name),
    };
  }

  function tagHuman(info, token) {
    var value = String((info && info.value) || '').trim();
    if (value) return value;
    var no = String((info && info.no) || '').trim();
    if (no) return '#' + no;
    var name = String((token && token.name) || '').trim();
    if (name && name.indexOf('mq:') !== 0 && name !== 'br') return name;
    return 'Tag';
  }

  function tagKey(t) {
    // The workspace canonicalizes both sides and supplies canonicalKey. Use it
    // as the single semantic identity so numeric/string tagType shapes cannot
    // produce both "missing tag" and "extra tag" for the same visible Tag.
    if (t.canonicalKey) return 'canonical:' + t.canonicalKey;
    // memoQ 新版 tag 的 NumID 是按段分配的，源/译可能不同；QA 只比较
    // 标签名 + 类型 + 属性值，避免把“编号不同”误报成缺 tag。
    if (t.t === 'newline') return 'name:mq:ch:newline';
    var attrs = t.attrs || {};
    var raw = t.raw || {};
    var name = scalarValue(t.name || attrs.name || raw.name || t.display);
    var typeValue = scalarValue(attrs.type !== undefined ? attrs.type
                  : attrs.tagType !== undefined ? attrs.tagType
                  : raw.type !== undefined ? raw.type
                  : raw.tagType !== undefined ? raw.tagType : t.tagType);
    var inline = Number(attrs.inlineTagType !== undefined ? attrs.inlineTagType
                 : (raw.inlineTagType !== undefined ? raw.inlineTagType : 0));
    var selfClosed = /self|empty|standalone/i.test(String(typeValue)) || inline === 2
      || Number(typeValue) === 2;
    var tagType = selfClosed ? 'inline-self-closed' : 'inline-closed';
    var attributes = attrs.attributes !== undefined ? attrs.attributes
                   : (raw.attributes !== undefined ? raw.attributes : '');
    var display = attrs.display !== undefined ? attrs.display : raw.display;
    var dispText = scalarValue(display);
    if (!dispText && attrs.displayText !== undefined) dispText = scalarValue(attrs.displayText);
    var kind = scalarValue(t.tagKind || t.kind || attrs.tagKind || raw.tagKind);
    return 'name:' + name + ':' + tagType + ':' + kind
      + ':' + attrSignature(attributes) + ':' + dispText;
  }

  function tagCounts(tokens) {
    var map = {}, order = [];
    for (var i = 0; i < (tokens || []).length; i++) {
      var t = tokens[i];
      if (!t || (t.t !== 'tag' && t.t !== 'newline')) continue;
      var k = tagKey(t);
      if (!map[k]) { map[k] = { key: k, count: 0, token: t }; order.push(k); }
      map[k].count++;
    }
    return { map: map, order: order };
  }

  // Tags per visual line. Text tokens are irrelevant here; a newline token
  // advances the line, while a mq:ch tag stays on the line where it occurs.
  function tagLineMaps(tokens) {
    var lines = [{}];
    var line = 0;
    for (var i = 0; i < (tokens || []).length; i++) {
      var t = tokens[i];
      if (!t) continue;
      if (t.t === 'newline') { line += 1; lines[line] = {}; continue; }
      if (t.t !== 'tag') continue;
      var k = tagKey(t);
      lines[line][k] = (lines[line][k] || 0) + 1;
    }
    return lines;
  }

  function firstTagMismatch(srcMaps, tgtMaps, key, sourceHasMore) {
    var count = Math.max(srcMaps.length, tgtMaps.length);
    for (var i = 0; i < count; i++) {
      var a = (srcMaps[i] && srcMaps[i][key]) || 0;
      var b = (tgtMaps[i] && tgtMaps[i][key]) || 0;
      if (sourceHasMore ? (a > b) : (b > a)) return i;
    }
    return 0;
  }

  function weightedLength(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      n += (c >= 0x20 && c <= 0x7E) ? 0.5 : 1;
    }
    return n;
  }

  function termText(hit, side) {
    if (!hit || typeof hit !== 'object') return '';
    if (side === 'source') return String(hit.source || hit.s || hit.SourceDisplayText || '').trim();
    return String(hit.target || hit.t || hit.TargetDisplayText || '').trim();
  }

export function analyze(input) {
    input = input || {};
    var rules = input.rules || {};
    var opts = input.options || {};
    var src = input.source || [];
    var tgt = input.target || [];
    var warnings = [];
    var srcLines = lineTexts(src);
    var tgtLines = lineTexts(tgt);
    var srcPlain = plain(src, false);
    var tgtPlain = plain(tgt, false);

    function enabled(name) { return rules[name] !== false; }
    function add(rule, line, message, extra) {
      var w = { rule: rule, label: RULE_LABELS[rule] || rule, line: Math.max(0, line || 0),
                message: message, reason: message,
                confidence: RULE_CONFIDENCE[rule] || 'medium' };
      if (extra) for (var k in extra) if (extra[k] !== undefined) w[k] = extra[k];
      warnings.push(w);
    }
    function firstLine(lines, needle) {
      var text = String(needle || '');
      if (!text) return 0;
      for (var i = 0; i < (lines || []).length; i++) {
        if (String(lines[i] || '').indexOf(text) >= 0) return i;
      }
      return 0;
    }

    /* 1. 数字一致性：按多重集合比较，保留原文/译文各自缺失与多余。 */
    if (enabled('digits')) {
      var dOpt = opts.digits || {};
      var minLen = Math.max(1, parseInt(dOpt.minLength || 1, 10) || 1);
      var srcNums = digitRuns(digitOptionText(src, dOpt)).filter(function (x) {
        return x.length >= minLen && !(dOpt.ignoreYears && isYearNumber(x));
      });
      var tgtNums = digitRuns(digitOptionText(tgt, dOpt)).filter(function (x) {
        return x.length >= minLen && !(dOpt.ignoreYears && isYearNumber(x));
      });
      var srcCount = {}, tgtCount = {};
      srcNums.forEach(function (x) { srcCount[x] = (srcCount[x] || 0) + 1; });
      tgtNums.forEach(function (x) { tgtCount[x] = (tgtCount[x] || 0) + 1; });
      Object.keys(srcCount).forEach(function (num) {
        var need = srcCount[num] - (tgtCount[num] || 0);
        if (need > 0) {
          var srcLine = firstLine(srcLines, num);
          add('digits', srcLine, '原文数字 “' + num + '” 在译文中缺少 ' + need + ' 处',
              { number: num, match: num, side: 'source', lineText: srcLines[srcLine], group: 'digits-missing' });
        }
      });
      Object.keys(tgtCount).forEach(function (num) {
        var extra = tgtCount[num] - (srcCount[num] || 0);
        if (extra > 0) {
          var tgtLine = firstLine(tgtLines, num);
          add('digits', tgtLine, '译文多出数字 “' + num + '” ' + extra + ' 处',
              { number: num, match: num, side: 'target', lineText: tgtLines[tgtLine], group: 'digits-extra' });
        }
      });
    }

    /* 2. Tag 差额：按 (id, kind) 计数；原文有、译文无 = 缺，反之 = 多。 */
    if (enabled('tags')) {
      var sc = tagCounts(src), tc = tagCounts(tgt);
      var srcTagMaps = tagLineMaps(src);
      var tgtTagMaps = tagLineMaps(tgt);
      sc.order.forEach(function (k) {
        var a = sc.map[k].count, b = (tc.map[k] || { count: 0 }).count;
        if (a > b) {
          var t = sc.map[k].token || {};
          var info = tagDisplayInfo(t);
          var isNewline = t.t === 'newline' || String(info.name || t.name || '') === 'mq:ch';
          // 换行 tag 的视觉/原生行数一致时，不再因 token 表示差异报假警。
          if (isNewline && srcLines.length === tgtLines.length) return;
          var missingLine = isNewline
            ? Math.max(0, Math.min(srcLines.length - 1, tgtLines.length))
            : firstTagMismatch(srcTagMaps, tgtTagMaps, k, true);
          add('tags', missingLine, isNewline ? '行数不相等'
                : '缺少 tag ' + tagHuman(info, t) + '（' + (a - b) + ' 个）',
              { tag: t.name || '', tagId: t.id, tagNo: info.no, tagValue: info.value,
                tagLabel: tagHuman(info, t), tagMissing: true, tagCount: a - b,
                tagNewline: isNewline, side: 'source', group: isNewline ? 'tags-newline' : 'tags-missing' });
        }
      });
      tc.order.forEach(function (k) {
        var a = (sc.map[k] || { count: 0 }).count, b = tc.map[k].count;
        if (b > a) {
          var t2 = tc.map[k].token || {};
          var info2 = tagDisplayInfo(t2);
          var isNewline2 = t2.t === 'newline' || String(info2.name || t2.name || '') === 'mq:ch';
          if (isNewline2 && srcLines.length === tgtLines.length) return;
          // 2026-12-14 consensus: a kind the source does not contain at all is
          // foreign — memoQ writes it and warns, so name it explicitly.
          var foreignOnly = a === 0;
          var extraLine = isNewline2
            ? Math.max(0, Math.min(srcLines.length, tgtLines.length - 1))
            : firstTagMismatch(srcTagMaps, tgtTagMaps, k, false);
          add('tags', extraLine, isNewline2 ? '行数不相等'
                : (foreignOnly ? '译文包含原文不存在的 tag ' : '多出 tag ')
                  + tagHuman(info2, t2) + '（' + (b - a) + ' 个）',
              { tag: t2.name || '', tagId: t2.id, tagNo: info2.no, tagValue: info2.value,
                tagLabel: tagHuman(info2, t2), tagMissing: false, tagCount: b - a,
                tagNewline: isNewline2, side: 'target', group: isNewline2 ? 'tags-newline' : 'tags-extra',
                tagCanonical: t2.canonicalKey || '', tagForeign: foreignOnly });
        }
      });
    }

    /* 3. 全半角混用：同一译文行内数字同时出现半角与全角。 */
    if (enabled('width')) {
      var wOpt = opts.width || {};
      if (wOpt.checkDigits !== false) {
        for (var li = 0; li < tgtLines.length; li++) {
          var line = tgtLines[li];
          if (/[0-9]/.test(line) && /[０-９]/.test(line)) {
            add('width', li, '译文同一行混用全角/半角数字', { lineText: line.slice(0, 60), group: 'width-digits' });
          }
        }
      }
      if (wOpt.checkPunctuation) {
        for (var pi = 0; pi < tgtLines.length; pi++) {
          if (/[\u3040-\u30ff\u4e00-\u9fff][,!.?]/.test(tgtLines[pi])) {
            add('width', pi, '日中文本后使用了半角标点', { lineText: tgtLines[pi].slice(0, 60), group: 'width-punctuation' });
          }
        }
      }
    }

    /* 4. TB 术语违例：只检查带目标术语的 TB 命中；原文包含、译文不包含才报。 */
    if (enabled('terms')) {
      var termInputs = input.terms || [];
      var caseSensitiveTerms = !!((opts.terms || {}).caseSensitive);
      function normalizeTerm(value) {
        var text = String(value == null ? '' : value);
        try { text = text.normalize('NFKC'); } catch (e) {}
        if (!caseSensitiveTerms) text = text.toLocaleLowerCase();
        return text.replace(/\s+/g, ' ').trim();
      }
      function hasCjk(value) { return /[\u3040-\u30ff\u3400-\u9fff]/.test(value); }
      function latinTerm(value) { return /[a-z]/i.test(value) && !hasCjk(value); }
      function latinBoundary(haystack, at, length) {
        var before = at === 0 || !/[a-z0-9]/.test(haystack.charAt(at - 1));
        var after = at + length >= haystack.length || !/[a-z0-9]/.test(haystack.charAt(at + length));
        return before && after;
      }
      function sourceOccurrences(haystack, needle) {
        var out = [];
        if (!haystack || !needle) return out;
        if (latinTerm(needle)) {
          var fromLatin = 0;
          while (fromLatin <= haystack.length - needle.length) {
            var atLatin = haystack.indexOf(needle, fromLatin);
            if (atLatin < 0) break;
            if (latinBoundary(haystack, atLatin, needle.length)) {
              out.push({ start: atLatin, end: atLatin + needle.length });
            }
            fromLatin = atLatin + Math.max(1, needle.length);
          }
        } else {
          var from = 0;
          while (from <= haystack.length - needle.length) {
            var at = haystack.indexOf(needle, from);
            if (at < 0) break;
            out.push({ start: at, end: at + needle.length });
            from = at + Math.max(1, needle.length);
          }
        }
        return out;
      }
      function targetHas(group, normalizedTarget) {
        for (var gi = 0; gi < group.targets.length; gi++) {
          var target = group.targets[gi].normalized;
          if (latinTerm(target)) {
            var targetFrom = 0;
            while (targetFrom <= normalizedTarget.length - target.length) {
              var targetAt = normalizedTarget.indexOf(target, targetFrom);
              if (targetAt < 0) break;
              if (latinBoundary(normalizedTarget, targetAt, target.length)) return true;
              targetFrom = targetAt + Math.max(1, target.length);
            }
          } else if (normalizedTarget.indexOf(target) >= 0) {
            return true;
          }
        }
        return false;
      }
      var normalizedSource = normalizeTerm(srcPlain);
      var normalizedTarget = normalizeTerm(tgtPlain);
      var bySource = {};
      var groups = [];
      for (var ti = 0; ti < termInputs.length; ti++) {
        var hit = termInputs[ti] || {};
        var sTerm = termText(hit, 'source');
        var tTerm = termText(hit, 'target');
        if (!sTerm || !tTerm) continue;
        var normalizedSourceTerm = normalizeTerm(sTerm);
        var normalizedTargetTerm = normalizeTerm(tTerm);
        if (!normalizedSourceTerm || !normalizedTargetTerm) continue;
        var group = bySource[normalizedSourceTerm];
        if (!group) {
          group = { source: sTerm, normalized: normalizedSourceTerm, targets: [] };
          bySource[normalizedSourceTerm] = group;
          groups.push(group);
        }
        var duplicateTarget = false;
        for (var gt = 0; gt < group.targets.length; gt++) {
          if (group.targets[gt].normalized === normalizedTargetTerm) { duplicateTarget = true; break; }
        }
        if (!duplicateTarget) group.targets.push({ display: tTerm, normalized: normalizedTargetTerm });
      }
      var candidates = [];
      for (var gi2 = 0; gi2 < groups.length; gi2++) {
        var group2 = groups[gi2];
        var occurrences = sourceOccurrences(normalizedSource, group2.normalized);
        for (var oi = 0; oi < occurrences.length; oi++) {
          candidates.push({ start: occurrences[oi].start, end: occurrences[oi].end,
                            length: occurrences[oi].end - occurrences[oi].start, group: group2 });
        }
      }
      // Longest source term wins; shorter terms inside a selected span are
      // ignored instead of being reported as a second missing term.
      candidates.sort(function (a, b) { return b.length - a.length || a.start - b.start; });
      var selected = [];
      for (var ci = 0; ci < candidates.length; ci++) {
        var candidate = candidates[ci];
        var overlaps = false;
        for (var si2 = 0; si2 < selected.length; si2++) {
          if (candidate.start < selected[si2].end && candidate.end > selected[si2].start) {
            overlaps = true;
            break;
          }
        }
        if (!overlaps) selected.push(candidate);
      }
      var warned = {};
      for (var wi = 0; wi < selected.length; wi++) {
        var picked = selected[wi];
        if (warned[picked.group.normalized]) continue;
        if (targetHas(picked.group, normalizedTarget)) continue;
        warned[picked.group.normalized] = 1;
        var targetLabels = picked.group.targets.map(function (t) { return t.display; }).join(' / ');
        var termLine = firstLine(srcLines, picked.group.source);
        add('terms', termLine, '术语未采用：' + picked.group.source + ' → ' + targetLabels,
            { sourceTerm: picked.group.source, targetTerm: targetLabels,
              match: picked.group.source, side: 'source', lineText: srcLines[termLine], group: 'terms-unused' });
      }
    }

    /* 5. 行长超限：与现有字数限制联动，不重复造状态。 */
    if (enabled('lineLength')) {
      var lOpt = opts.lineLength || {};
      var lineLimit = Number(input.lineLimit || 0);
      var rowLimit = Number(input.rowLimit || 0);
      var maxLines = parseInt(input.maxLines || 0, 10) || 0;
      var weighted = input.weighted !== false && lOpt.weighted !== false;
      var compareSourceLines = !!input.compareSourceLines;
      var compareSourceMaxLine = !!input.compareSourceMaxLine;
      var srcWeights = [];
      for (var si = 0; si < srcLines.length; si++) {
        srcWeights.push(weighted ? weightedLength(srcLines[si]) : srcLines[si].length);
      }
      var srcMax = srcWeights.length ? Math.max.apply(null, srcWeights) : 0;
      for (var lj = 0; lj < tgtLines.length; lj++) {
        var wLen = weighted ? weightedLength(tgtLines[lj]) : tgtLines[lj].length;
        if (lineLimit > 0 && wLen > lineLimit) {
          add('lineLength', lj, '第 ' + (lj + 1) + ' 行超长：' + fmt(wLen) + ' / ' + fmt(lineLimit), { length: wLen, sourceLength: null, group: 'line-length' });
        }
        // 逐行对比：多出来的译文行没有对应原文，也单独标记。
        if (compareSourceLines && (lj >= srcWeights.length || wLen > srcWeights[lj])) {
          add('lineLength', lj, '第 ' + (lj + 1) + ' 行比原文长：' + fmt(wLen) + ' / ' + fmt(lj < srcWeights.length ? srcWeights[lj] : 0),
              { length: wLen, sourceLength: lj < srcWeights.length ? srcWeights[lj] : 0, compare: 'source-line', group: 'line-source-line' });
        }
        if (compareSourceMaxLine && srcMax > 0 && wLen > srcMax) {
          add('lineLength', lj, '第 ' + (lj + 1) + ' 行超过原文最长行：' + fmt(wLen) + ' / ' + fmt(srcMax),
              { length: wLen, sourceLength: srcMax, compare: 'source-max', group: 'line-source-max' });
        }
      }
      if (rowLimit > 0) {
        var totalLen = 0;
        for (var rj = 0; rj < tgtLines.length; rj++) {
          totalLen += weighted ? weightedLength(tgtLines[rj]) : tgtLines[rj].length;
        }
        if (totalLen > rowLimit) {
          add('lineLength', 0, '整段字数超限：' + fmt(totalLen) + ' / ' + fmt(rowLimit),
              { length: totalLen, group: 'row-length' });
        }
      }
      if (maxLines > 0 && tgtLines.length > maxLines) {
          add('lineLength', 0, '行数超限：' + tgtLines.length + ' / ' + maxLines, { lines: tgtLines.length, group: 'row-lines' });
      }
    }

    warnings.sort(function (a, b) { return a.line - b.line || a.rule.localeCompare(b.rule); });
    var counts = {};
    warnings.forEach(function (w) { counts[w.rule] = (counts[w.rule] || 0) + 1; });
    return { ok: true, version: 1, warnings: warnings, counts: counts,
             total: warnings.length, sourceLines: srcLines.length, targetLines: tgtLines.length };
  }

  function fmt(n) { return Number(n).toFixed(1).replace(/\.0$/, ''); }

window.__mdLint = { analyze: analyze, ruleLabels: RULE_LABELS };
