/* Inline assist V3-lite pure core: soft-newline units, alignment groups,
 * deterministic literal similarity and ranked candidate selection.
 * No DOM write, no persistence, no network, no semantic model. */
(function () {
  if (window.SerapiInlineAssistV3Core) return;
  const core = window.SerapiInlineAssistCore;
  const TERMINAL = new Set(["。", "！", "？", ".", "!", "?"]);
  const VARIABLE_PATTERN = /\$\{[^{}\r\n]+\}|\{\{[^{}\r\n]+\}\}|\{[^{}\r\n]+\}|%\([^)\r\n]{1,64}\)[sdif]|%\d+\$[sdif]|%[sdif]|\$\d+/g;
  const GROUP_MAX = 3;

  function clean(value) { return String(value == null ? "" : value).replace(/\u200b/g, ""); }
  function normalize(value) { return core.normalizeSentence(value); }

  function trimTokens(tokens) {
    const out = tokens.slice();
    let i = 0;
    while (i < out.length) {
      if (out[i].t !== "text") { i += 1; continue; }
      const value = String(out[i].v || "").replace(/^\s+/, "");
      if (!value) { out.splice(i, 1); continue; }
      out[i] = { t: "text", v: value };
      break;
    }
    i = out.length - 1;
    while (i >= 0) {
      if (out[i].t !== "text") { i -= 1; continue; }
      const value = String(out[i].v || "").replace(/\s+$/, "");
      if (!value) { out.splice(i, 1); i -= 1; continue; }
      out[i] = { t: "text", v: value };
      break;
    }
    return out;
  }

  // Sentence atoms ignore hard line breaks: a newline stays inside its unit as
  // whitespace/token. Only terminal punctuation ends a sentence.
  function sentenceUnitsSoft(tokens) {
    const units = [];
    let unitTokens = [];
    let text = "";
    function addText(ch) {
      text += ch;
      const last = unitTokens[unitTokens.length - 1];
      if (last && last.t === "text") last.v += ch;
      else unitTokens.push({ t: "text", v: ch });
    }
    function flush() {
      if (!text.trim()) { unitTokens = []; text = ""; return; }
      const trimmed = trimTokens(unitTokens);
      const cleanText = trimmed.map((token) => token.t === "newline" ? "\n" : (token.t === "text" ? token.v : "")).join("");
      if (cleanText.trim()) units.push({ text: cleanText.trim(), tokens: trimmed });
      unitTokens = [];
      text = "";
    }
    const list = Array.isArray(tokens) ? tokens : [];
    // Split text at terminal runs while preserving tags/newlines and order.
    function pushAtom(atom) {
      if (atom.k === "newline") { unitTokens.push({ t: "newline" }); text += "\n"; return false; }
      if (atom.k === "tag") { unitTokens.push(atom.token); return false; }
      addText(atom.ch);
      return TERMINAL.has(atom.ch);
    }
    const atoms = [];
    for (const token of list) {
      if (!token) continue;
      if (token.t === "newline") atoms.push({ k: "newline" });
      else if (token.t === "tag") atoms.push({ k: "tag", token });
      else if (token.t === "text") for (const ch of Array.from(String(token.v || ""))) atoms.push({ k: "char", ch });
    }
    for (let i = 0; i < atoms.length;) {
      const terminal = pushAtom(atoms[i]);
      i += 1;
      if (!terminal) continue;
      while (i < atoms.length) {
        const next = atoms[i];
        if (next.k === "tag") { pushAtom(next); i += 1; continue; }
        if (next.k === "char" && TERMINAL.has(next.ch)) { pushAtom(next); i += 1; continue; }
        break;
      }
      flush();
    }
    flush();
    return units;
  }

  function unitsFromRuns(runs) {
    return sentenceUnitsSoft(core.lineRunsToTokens(Array.isArray(runs) ? runs : []));
  }
  function rowUnits(row, side) {
    const pre = row && row[side === "src" ? "srcUnits" : "tgtUnits"];
    if (Array.isArray(pre)) return pre.map((unit) => (typeof unit === "string" ? { text: unit, tokens: [{ t: "text", v: unit }] } : unit));
    return unitsFromRuns(row && row[side === "src" ? "srcRuns" : "tgtRuns"]);
  }

  function prefixState(value) {
    const chars = Array.from(String(value == null ? "" : value));
    let boundary = 0;
    let completed = 0;
    for (let i = 0; i < chars.length; i += 1) {
      if (!TERMINAL.has(chars[i])) continue;
      let end = i;
      while (end + 1 < chars.length && TERMINAL.has(chars[end + 1])) end += 1;
      completed += 1;
      boundary = end + 1;
      i = end;
    }
    return { prefix: chars.slice(boundary).join(""), completed, boundary };
  }

  function alignRow(srcUnits, tgtUnits) {
    const m = srcUnits.length;
    const n = tgtUnits.length;
    if (!m || !n) return [];
    if (m === n) {
      return srcUnits.map((unit, index) => ({
        sourceStart: index, sourceCount: 1, targetStart: index, targetCount: 1, inferred: false,
      }));
    }
    if (m === 1 || n === 1) {
      return [{ sourceStart: 0, sourceCount: m, targetStart: 0, targetCount: n, inferred: true }];
    }
    const sl = srcUnits.map((unit) => Array.from(normalize(unit.text)).length || 1);
    const tl = tgtUnits.map((unit) => Array.from(normalize(unit.text)).length || 1);
    const sum = (arr, start, count) => arr.slice(start, start + count).reduce((a, b) => a + b, 0);
    const totalS = sl.reduce((a, b) => a + b, 0);
    const totalT = tl.reduce((a, b) => a + b, 0);
    const alpha = totalT / Math.max(1, totalS);
    const width = n + 1;
    const best = new Float64Array((m + 1) * width).fill(Infinity);
    const back = new Array((m + 1) * width).fill(null);
    best[0] = 0;
    for (let i = 0; i <= m; i += 1) {
      for (let j = 0; j <= n; j += 1) {
        const here = best[i * width + j];
        if (!Number.isFinite(here)) continue;
        for (let ds = 1; ds <= GROUP_MAX && i + ds <= m; ds += 1) {
          for (let dt = 1; dt <= GROUP_MAX && j + dt <= n; dt += 1) {
            // 1:1 candidates are already handled by the equal-count path; in
            // unequal rows keep 1:1 transitions too so only the surplus merges.
            const S = sum(sl, i, ds);
            const T = sum(tl, j, dt);
            // Compare average sentence lengths, not total lengths: a whole-row
            // 3:2 group always has zero total deviation and would hide a
            // cleaner partial merge/split. A group-size penalty prefers the
            // most local explanation.
            const avgS = S / ds;
            const avgT = T / dt;
            const dev = Math.abs(Math.log((avgT + 1) / (avgS * alpha + 1)));
            const cost = dev * Math.max(ds, dt) + 0.3 * (ds + dt - 2);
            const at = (i + ds) * width + (j + dt);
            if (here + cost < best[at]) {
              best[at] = here + cost;
              back[at] = { i, j, ds, dt, dev };
            }
          }
        }
      }
    }
    if (!Number.isFinite(best[m * width + n])) return [];
    const groups = [];
    let i = m;
    let j = n;
    let maxDev = 0;
    while (i > 0 || j > 0) {
      const step = back[i * width + j];
      if (!step) return [];
      groups.push({
        sourceStart: step.i, sourceCount: step.ds, targetStart: step.j, targetCount: step.dt,
        inferred: true,
      });
      maxDev = Math.max(maxDev, step.dev);
      i = step.i; j = step.j;
    }
    groups.reverse();
    const totalCost = best[m * width + n];
    // Without a semantic model, refuse low-confidence mixed alignments.
    if (maxDev > 1.05 || totalCost / Math.max(1, m + n) > 0.72) return [];
    return groups;
  }

  function targetTokensOf(units) {
    const out = [];
    for (const unit of units) for (const token of unit.tokens || []) out.push(token);
    return out;
  }
  function hasToken(tokens, type) {
    return (tokens || []).some((token) => token && (type === "tag" ? (token.t === "tag" || token.t === "newline") : token.t === type));
  }
  function sourceKeyOf(units) { return units.map((unit) => normalize(unit.text)).join("\u0001"); }
  function tokenSignatureOf(units) {
    return JSON.stringify((Array.isArray(units) ? units : []).map((unit) => (unit && unit.tokens) || []));
  }
  function targetTextOf(units) { return units.map((unit) => unit.text).join(""); }

  function buildIndex(rows) {
    const entries = [];
    for (const row of Array.isArray(rows) ? rows : []) {
      if (!row) continue;
      const rowNo = Number(row.no || row.rowNo);
      if (!Number.isFinite(rowNo) || rowNo < 1) continue;
      const rowKey = String(row.key !== undefined && row.key !== null ? row.key : (row.rowId !== undefined ? row.rowId : rowNo));
      const srcUnits = rowUnits(row, "src");
      const tgtUnits = rowUnits(row, "tgt");
      if (!srcUnits.length || !tgtUnits.length) continue;
      const groups = alignRow(srcUnits, tgtUnits);
      for (const group of groups) {
        const su = srcUnits.slice(group.sourceStart, group.sourceStart + group.sourceCount);
        const tu = tgtUnits.slice(group.targetStart, group.targetStart + group.targetCount);
        const targetText = targetTextOf(tu);
        if (!targetText.trim()) continue;
        const tokens = targetTokensOf(tu);
        const targetSignature = tokenSignatureOf(tu);
        entries.push({
          entryKey: rowKey + ":" + group.sourceStart + ":" + group.targetStart,
          rowNo, rowKey, rowStatus: String(row.status || ""),
          sourceStart: group.sourceStart,
          targetStart: group.targetStart,
          sourceKey: sourceKeyOf(su),
          sourceSignature: tokenSignatureOf(su),
          sourceCount: su.length,
          targetText,
          targetCount: tu.length,
          targetTokens: tokens,
          targetSignature,
          hasTags: hasToken(tokens, "tag"),
          hasNewlines: hasToken(tokens, "newline"),
          inferred: !!group.inferred,
        });
      }
    }
    return entries;
  }

  function protectedLiterals(text) {
    const value = clean(text);
    const vars = (value.match(VARIABLE_PATTERN) || []);
    const nums = (value.match(/\d+(?:[.,:/-]\d+)*/g) || []);
    return { vars, nums };
  }
  function literalsEqual(a, b) {
    const pa = protectedLiterals(a);
    const pb = protectedLiterals(b);
    return pa.vars.length === pb.vars.length && pa.nums.length === pb.nums.length
      && pa.vars.every((value, index) => value === pb.vars[index])
      && pa.nums.every((value, index) => value === pb.nums[index]);
  }
  function similarities(a, b) {
    const left = normalize(a);
    const right = normalize(b);
    if (!left || !right) return 0;
    const la = Array.from(left);
    const lb = Array.from(right);
    const max = Math.max(la.length, lb.length);
    return 1 - core.editDistance(left, right) / Math.max(1, max);
  }
  function fuzzyScore(sourceText, sourceKey) {
    const left = normalize(sourceText);
    const right = String(sourceKey || "");
    if (!left || !right || left === right) return null;
    if (Array.from(left).length < 12 || Array.from(right).length < 12) return null;
    const ratio = Math.min(left.length, right.length) / Math.max(left.length, right.length);
    if (ratio < 0.72) return null;
    if (!literalsEqual(left, right)) return null;
    const score = similarities(left, right);
    return score >= 0.86 ? score : null;
  }

  function pickCandidate(input) {
    const data = input || {};
    const entries = Array.isArray(data.entries) ? data.entries : [];
    const currentNo = Number(data.currentNo);
    const currentKey = String(data.currentKey || "");
    if (!Number.isFinite(currentNo) || !entries.length) return null;
    const sourceUnits = (data.sourceUnits || []).map((unit) => (typeof unit === "string" ? unit : String(unit && unit.text || "")));
    if (!sourceUnits.length) return null;
    const targetBefore = String(data.targetBefore || "");
    const state = prefixState(targetBefore);
    const index = state.completed;
    if (index < 0 || index >= sourceUnits.length) return null;
    const prefix = state.prefix;
    const allowFull = data.allowFull !== false;
    const exact = [];
    const inferred = [];
    const fuzzy = [];
    const fuzzyInferred = [];
    for (const entry of entries) {
      if (!entry) continue;
      if (Number(entry.rowNo) === currentNo) continue;
      if (String(entry.rowKey) === currentKey) continue;
      if (index + entry.sourceCount > sourceUnits.length) continue;
      const windowUnits = sourceUnits.slice(index, index + entry.sourceCount);
      const windowKey = windowUnits.map((unit) => normalize(unit)).join("\u0001");
      const exactMatch = windowKey === entry.sourceKey;
      const later = Number(entry.rowNo) > currentNo;
      if (later && !prefix) continue;
      let tier = null;
      let scoreValue = null;
      if (exactMatch) tier = entry.inferred ? "inferred" : "exact";
      else if (prefix) {
        const score = fuzzyScore(windowUnits.join(" "), entry.sourceKey);
        if (score !== null && entry.sourceCount === windowUnits.length) {
          tier = entry.inferred ? "fuzzy-inferred" : "fuzzy";
          scoreValue = score;
        }
      }
      if (!tier) continue;
      const targetText = String(entry.targetText || "");
      if (!targetText) continue;
      if (prefix) {
        if (!targetText.startsWith(prefix)) continue;
      } else if (!allowFull) continue;
      const suffix = prefix ? targetText.slice(prefix.length) : targetText;
      if (!suffix) continue;
      if (!prefix && index === 0 && sourceUnits.length > entry.sourceCount) continue;
      const candidate = {
        kind: prefix ? "sentence-v3-continuation" : "sentence-v3-reuse",
        entry, targetText, suffix, displayText: suffix,
        label: prefix ? "句级续写" : "句级复用",
        sourceLabel: (later ? "后续段 #" : "同文档 #") + entry.rowNo
          + (later ? " · " + (entry.rowStatus || "状态未知") : ""),
        reasonLabel: tier === "exact" || tier === "inferred"
          ? (entry.inferred ? "对齐推断 · 完全一致" : "完全一致")
          : (entry.inferred ? "对齐推断 · 相似 " + Math.round((scoreValue || 0) * 100) + "%" : "相似 " + Math.round((scoreValue || 0) * 100) + "%"),
        score: scoreValue || 1,
        rowNo: entry.rowNo, rowKey: entry.rowKey, rowStatus: entry.rowStatus,
        sourceIndex: index, targetIndex: entry.targetStart || 0,
        entryKey: entry.entryKey, sourceCount: entry.sourceCount, targetCount: entry.targetCount,
        inferred: entry.inferred, fuzzy: tier === "fuzzy" || tier === "fuzzy-inferred",
        later, rawTokens: entry.targetTokens, hasTags: entry.hasTags, hasNewlines: entry.hasNewlines,
        requiresVerify: true,
      };
      if (tier === "exact") exact.push(candidate);
      else if (tier === "inferred") inferred.push(candidate);
      else if (tier === "fuzzy") fuzzy.push(candidate);
      else fuzzyInferred.push(candidate);
    }
    // score for fuzzy candidates sorted by similarity.
    const byScore = (a, b) => (b.score - a.score) || a.rowNo - b.rowNo;
    // Earlier rows before later; nearer earlier (larger no), nearer later (smaller no).
    const byDistance = (current) => (a, b) => {
      if (a.later !== b.later) return a.later ? 1 : -1;
      if (a.rowNo !== b.rowNo) {
        if (a.later) return a.rowNo - b.rowNo;
        return b.rowNo - a.rowNo;
      }
      return String(a.entryKey).localeCompare(String(b.entryKey));
    };
    exact.sort(byDistance(currentNo));
    inferred.sort(byDistance(currentNo));
    fuzzy.sort((a, b) => byScore(a, b) || byDistance(currentNo)(a, b));
    fuzzyInferred.sort((a, b) => byScore(a, b) || byDistance(currentNo)(a, b));
    const tm = tmCandidate(data, sourceUnits[index], index, prefix, currentNo);
    // exact direct > TM exact > inferred exact > fuzzy direct > fuzzy inferred.
    const chosen = exact[0] || tm || inferred[0] || fuzzy[0] || fuzzyInferred[0] || null;
    if (!chosen) return null;
    if (chosen.fuzzy && chosen.hasTags) chosen.requireZeroTagSkips = true;
    if (chosen.kind && chosen.kind.indexOf("sentence-v3") === 0) chosen.targetTokens = chosen.rawTokens;
    return chosen;
  }

  function tmCandidate(data, sourceUnit, index, prefix, currentNo) {
    const hits = Array.isArray(data.hits) ? data.hits : [];
    const wanted = normalize(sourceUnit);
    for (let i = 0; i < hits.length; i += 1) {
      const hit = hits[i];
      if (!hit || hit.type !== "TM") continue;
      const target = String(hit.tgt || "");
      if (!target.trim() || normalize(hit.src) !== wanted) continue;
      if (prefix && !target.startsWith(prefix)) continue;
      const suffix = prefix ? target.slice(prefix.length) : target;
      if (!suffix) continue;
      return {
        kind: prefix ? "tm-continuation" : "tm-reuse",
        label: prefix ? "TM 续写" : "TM 精确命中",
        targetText: target, suffix, displayText: suffix,
        sourceLabel: String(hit.res || hit.tmName || "TM"),
        reasonLabel: "完全一致" + (hit.rate ? " · 命中率 " + String(hit.rate) : ""),
        sourceIndex: index, hitIndex: i, hit, score: 1, rowNo: -1, rowKey: "", hitIndex: i,
        hasTags: false, inferred: false, fuzzy: false, later: false, requiresVerify: false,
      };
    }
    return null;
  }

  // Read-only pure-text tail from the caret through the end of the current
  // logical target line. Any Tag pill/<br> before the sentence end makes the
  // tail unsafe (callers must not auto-delete it). Returns an actual DOM Range
  // for the replace-tail acceptance only when the whole span is plain text.
  function sentenceTail(range, root, doc) {
    if (!range || !root || !range.startContainer || range.startContainer.nodeType !== 3) return null;
    const items = [];
    (function collect(node) {
      if (!node) return;
      if (node.nodeType === 3) { items.push({ text: node, value: String(node.nodeValue || "") }); return; }
      if (node.nodeType !== 1) return;
      const cls = node.classList && typeof node.classList.contains === "function" && node.classList.contains("tag-pill");
      if (cls) { items.push({ unsafe: "tag" }); return; }
      if (node.tagName === "BR") { items.push({ unsafe: "br" }); return; }
      for (const child of Array.from(node.childNodes || [])) collect(child);
    })(root);
    let started = false;
    let done = false;
    let pure = true;
    let text = "";
    let endNode = null;
    let endOffset = 0;
    let inTerminalRun = false;
    for (const item of items) {
      if (done) break;
      if (!item.text) {
        if (!started) continue;
        if (inTerminalRun) { done = true; break; }
        pure = false;
        continue;
      }
      const value = item.value;
      let from = 0;
      if (!started) {
        if (item.text !== range.startContainer) continue;
        from = Math.max(0, Math.min(Number(range.startOffset) || 0, value.length));
        started = true;
      } else if (inTerminalRun) {
        // A terminal-punctuation run can be split across adjacent text nodes
        // (DOM normalisation, IME commits or programmatic edits). Keep
        // consuming terminal characters from the following node so the tail
        // text and replace range cover the whole sentence-ending run instead
        // of only the first node's share.
        let i = 0;
        while (i < value.length && TERMINAL.has(value[i])) {
          text += value[i];
          i += 1;
        }
        if (!i) { done = true; break; }
        endNode = item.text;
        endOffset = i;
        if (i < value.length) done = true;
        continue;
      }
      let found = false;
      for (let i = from; i < value.length; i += 1) {
        const ch = value[i];
        text += ch;
        if (!TERMINAL.has(ch)) continue;
        let end = i;
        while (end + 1 < value.length && TERMINAL.has(value[end + 1])) {
          end += 1;
          text += value[end];
        }
        endNode = item.text;
        endOffset = end + 1;
        if (end + 1 === value.length) inTerminalRun = true; else done = true;
        found = true;
        break;
      }
      if (!found) {
        endNode = item.text;
        endOffset = value.length;
      }
    }
    if (!started || !endNode) return null;
    let tailRange = null;
    if (doc && typeof doc.createRange === "function") {
      try {
        tailRange = doc.createRange();
        tailRange.setStart(range.startContainer, range.startOffset);
        tailRange.setEnd(endNode, endOffset);
      } catch (_) { tailRange = null; pure = false; }
    }
    return { text, pure, range: tailRange };
  }

  function placeGhost(rect, width, height, viewW, viewH) {
    let left = Number(rect.right) + 6;
    if (viewW && left + width > viewW - 8) left = Number(rect.left) - width - 6;
    left = viewW ? Math.min(Math.max(8, left), Math.max(8, viewW - width - 8)) : Math.max(8, left);
    let top = Number(rect.top) - 2;
    if (viewH && top + height > viewH - 8) top = Number(rect.bottom) - height;
    top = viewH ? Math.min(Math.max(8, top), Math.max(8, viewH - height - 8)) : Math.max(8, top);
    return { left, top };
  }

  function overlapsEditorText(doc, left, top, width, height) {
    if (!doc || typeof doc.elementFromPoint !== "function") return false;
    const xs = [left + 3, left + width / 2, Math.max(left + 3, left + width - 3)];
    const ys = [top + 3, top + height / 2, Math.max(top + 3, top + height - 3)];
    for (const y of ys) for (const x of xs) {
      const el = doc.elementFromPoint(x, y);
      if (el && el.closest && el.closest(".b-target-editor")) return true;
    }
    return false;
  }

  window.SerapiInlineAssistV3Core = {
    sentenceUnitsSoft, unitsFromRuns, rowUnits, prefixState, alignRow,
    buildIndex, pickCandidate, fuzzyScore, similarities, literalsEqual, protectedLiterals,
    sourceKeyOf, tokenSignatureOf, targetTokensOf, sentenceTail, placeGhost, overlapsEditorText,
  };
})();
