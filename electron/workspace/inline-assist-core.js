/* Inline assist pure core: term prefix/near candidate and DOM caret fragment.
 * No app state, no writeback, no persistence. */
(function () {
  if (window.SerapiInlineAssistCore) return;

  const FRAGMENT_BOUNDARY = /[\s\p{P}]/u;

  function clean(value) {
    return String(value == null ? "" : value).replace(/\u200b/g, "");
  }

  function currentFragment(value) {
    const chars = Array.from(clean(value));
    let start = chars.length;
    while (start > 0 && !FRAGMENT_BOUNDARY.test(chars[start - 1])) start -= 1;
    return chars.slice(start).join("");
  }

  function sourceHasTerm(source, term) {
    const src = clean(source).toLocaleLowerCase();
    const wanted = clean(term).trim().toLocaleLowerCase();
    return !!wanted && src.includes(wanted);
  }

  // Read the clean text before the caret from the line element. A tag pill or
  // <br> resets the fragment; tags never contribute their label text.
  function fragmentBeforeCaret(range, line) {
    if (!range || !line || !line.childNodes) return "";
    let out = "";
    let stopped = false;

    function walk(node) {
      if (stopped || !node) return;
      if (node === range.startContainer) {
        if (node.nodeType === 3) {
          const value = String(node.nodeValue || "");
          const offset = Math.max(0, Math.min(Number(range.startOffset) || 0, value.length));
          out += clean(value.slice(0, offset));
          stopped = true;
          return;
        }
        if (node.nodeType === 1) {
          const children = Array.from(node.childNodes || []);
          const count = Math.max(0, Math.min(Number(range.startOffset) || 0, children.length));
          for (let i = 0; i < count && !stopped; i += 1) walk(children[i]);
          stopped = true;
          return;
        }
        stopped = true;
        return;
      }
      if (node.nodeType === 3) {
        out += clean(node.nodeValue);
        return;
      }
      if (node.nodeType !== 1) return;
      const isTag = node.classList && typeof node.classList.contains === "function"
        && node.classList.contains("tag-pill");
      if (node.tagName === "BR" || isTag) {
        out = "";
        return;
      }
      for (const child of Array.from(node.childNodes || [])) {
        walk(child);
        if (stopped) break;
      }
    }

    walk(line);
    if (!stopped) return "";
    return currentFragment(out);
  }

  // Locate the start of the trailing fragment so the correction can select
  // exactly what the ghost proposes to replace. This is only called on Tab.
  function fragmentSelectionStart(range, line, fragment) {
    if (!range || !line || !line.childNodes || !fragment) return null;
    const wanted = String(fragment);
    let chunks = [];
    let stopped = false;

    function addText(node, from, to) {
      if (to <= from) return;
      const raw = String(node.nodeValue || "");
      let text = "";
      const map = [];
      for (let i = from; i < to && i < raw.length; i += 1) {
        if (raw[i] === "\u200b") continue;
        text += raw[i];
        map.push(i);
      }
      if (text) chunks.push({ node, text, map });
    }

    function walk(node) {
      if (stopped || !node) return;
      if (node === range.startContainer) {
        if (node.nodeType === 3) {
          const value = String(node.nodeValue || "");
          addText(node, 0, Math.max(0, Math.min(Number(range.startOffset) || 0, value.length)));
          stopped = true;
          return;
        }
        if (node.nodeType === 1) {
          const children = Array.from(node.childNodes || []);
          const count = Math.max(0, Math.min(Number(range.startOffset) || 0, children.length));
          for (let i = 0; i < count && !stopped; i += 1) walk(children[i]);
          stopped = true;
          return;
        }
        stopped = true;
        return;
      }
      if (node.nodeType === 3) {
        addText(node, 0, String(node.nodeValue || "").length);
        return;
      }
      if (node.nodeType !== 1) return;
      const isTag = node.classList && typeof node.classList.contains === "function"
        && node.classList.contains("tag-pill");
      if (node.tagName === "BR" || isTag) {
        chunks = [];
        return;
      }
      for (const child of Array.from(node.childNodes || [])) {
        walk(child);
        if (stopped) break;
      }
    }

    walk(line);
    if (!stopped || !chunks.length) return null;
    if (!chunks.map((chunk) => chunk.text).join("").endsWith(wanted)) return null;
    let need = wanted.length;
    for (let i = chunks.length - 1; i >= 0; i -= 1) {
      const chunk = chunks[i];
      if (need <= chunk.text.length) {
        return {
          startContainer: chunk.node,
          startOffset: chunk.map[chunk.text.length - need],
        };
      }
      need -= chunk.text.length;
    }
    return null;
  }

  function termPrefixCandidate(input) {
    const source = input && input.source;
    const fragment = currentFragment(input && input.fragment);
    if (!fragment) return null;
    const hits = Array.isArray(input && input.hits) ? input.hits : [];
    for (const hit of hits) {
      if (!hit || hit.type !== "TB") continue;
      const sourceTerm = clean(hit.src).trim();
      const target = clean(hit.tgt);
      if (!sourceTerm || !target || !sourceHasTerm(source, sourceTerm)) continue;
      if (target.length <= fragment.length || !target.startsWith(fragment)) continue;
      return {
        kind: "term-prefix",
        label: "术语补全",
        targetText: target,
        fragment,
        suffix: target.slice(fragment.length),
        displayText: target.slice(fragment.length),
      };
    }
    return null;
  }

  function editDistance(left, right) {
    const a = Array.from(left);
    const b = Array.from(right);
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i += 1) {
      const current = [i];
      for (let j = 1; j <= b.length; j += 1) {
        current[j] = Math.min(
          current[j - 1] + 1,
          previous[j] + 1,
          previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
        );
      }
      previous = current;
    }
    return previous[b.length];
  }

  function nearTermCandidate(input) {
    const source = input && input.source;
    const fragment = currentFragment(input && input.fragment);
    if (!fragment) return null;
    const chars = Array.from(fragment);
    const hits = Array.isArray(input && input.hits) ? input.hits : [];
    for (const hit of hits) {
      if (!hit || hit.type !== "TB") continue;
      const sourceTerm = clean(hit.src).trim();
      const target = clean(hit.tgt);
      if (!sourceTerm || !target || !sourceHasTerm(source, sourceTerm)) continue;
      const targetLength = Array.from(target).length;
      const limit = targetLength >= 7 ? 2 : (targetLength >= 4 ? 1 : 0);
      if (!limit) continue;
      if (target.startsWith(fragment)) continue;
      if (Math.abs(targetLength - chars.length) > limit) continue;
      const distance = editDistance(target, fragment);
      if (distance <= 0 || distance > limit) continue;
      return {
        kind: "term-correct",
        label: "近形纠错",
        targetText: target,
        fragment,
        suffix: target,
        displayText: target,
      };
    }
    return null;
  }

  const SENTENCE_END = new Set(["。", "！", "？", ".", "!", "?"]);
  const PUNCT_NORMALIZE = Object.freeze({
    "。": ".", "、": ",", "“": "\"", "”": "\"", "‘": "'", "’": "'",
    "「": "\"", "」": "\"", "『": "\"", "』": "\"",
    "《": "<", "》": ">", "〈": "<", "〉": ">",
    "—": "-", "–": "-", "…": "...",
  });
  const VARIABLE_PATTERN = /\$\{[^{}\r\n]+\}|\{\{[^{}\r\n]+\}\}|\{[^{}\r\n]+\}|%\([^)\r\n]{1,64}\)[sdif]|%\d+\$[sdif]|%[sdif]|\$\d+/g;

  function splitSentences(value) {
    const chars = Array.from(clean(value));
    const out = [];
    let buffer = "";
    function flush() {
      const sentence = buffer.trim();
      if (sentence) out.push(sentence);
      buffer = "";
    }
    for (let i = 0; i < chars.length; i += 1) {
      const ch = chars[i];
      if (ch === "\r" || ch === "\n") {
        flush();
        continue;
      }
      buffer += ch;
      if (!SENTENCE_END.has(ch)) continue;
      while (i + 1 < chars.length && SENTENCE_END.has(chars[i + 1])) {
        i += 1;
        buffer += chars[i];
      }
      flush();
    }
    flush();
    return out;
  }

  function normalizeSentence(value) {
    const variables = [];
    let protectedText = clean(value).replace(VARIABLE_PATTERN, (match) => {
      const token = "\uE000" + variables.length + "\uE001";
      variables.push(match);
      return token;
    });
    protectedText = protectedText.normalize("NFKC");
    let out = "";
    for (const ch of Array.from(protectedText)) out += PUNCT_NORMALIZE[ch] || ch;
    out = out.replace(/\s+/g, "");
    return out.replace(/\uE000(\d+)\uE001/g, (_match, index) => variables[Number(index)] || "");
  }

  function pairSentenceUnits(sourceText, targetText) {
    const source = splitSentences(sourceText);
    const target = splitSentences(targetText);
    if (!source.length || source.length !== target.length) return null;
    return { source, target };
  }

  // Rows are passed in by the integration layer; this pure check still
  // enforces the v1 scope (earlier row number, non-empty paired target).
  function sentenceReuseCandidate(input) {
    const currentNo = Number(input && input.currentNo);
    if (!Number.isFinite(currentNo)) return null;
    const currentSource = splitSentences(input && input.currentSource);
    if (!currentSource.length) return null;
    const rows = Array.isArray(input && input.rows) ? input.rows : [];
    let best = null;
    for (const row of rows) {
      if (!row) continue;
      const rowNo = Number(row.no);
      if (!Number.isFinite(rowNo) || rowNo >= currentNo) continue;
      if (!String(row.tgt || "").trim()) continue;
      const paired = pairSentenceUnits(row.src, row.tgt);
      if (!paired) continue;
      for (let i = 0; i < currentSource.length; i += 1) {
        const currentKey = normalizeSentence(currentSource[i]);
        if (!currentKey) continue;
        for (let j = 0; j < paired.source.length; j += 1) {
          if (normalizeSentence(paired.source[j]) !== currentKey) continue;
          const candidate = {
            kind: "sentence-reuse",
            label: "句级复用",
            sourceText: currentSource[i],
            targetText: paired.target[j],
            sourceIndex: i,
            targetIndex: j,
            rowNo,
            row,
            suffix: paired.target[j],
            displayText: paired.target[j],
          };
          if (!best || rowNo > best.rowNo
              || (rowNo === best.rowNo && (j < best.targetIndex
                || (j === best.targetIndex && i < best.sourceIndex)))) best = candidate;
        }
      }
    }
    return best;
  }

  function lineRunsToTokens(lines) {
    const tokens = [];
    const list = Array.isArray(lines) ? lines : [];
    list.forEach((line, index) => {
      if (index) tokens.push({ t: "newline" });
      for (const run of Array.isArray(line) ? line : []) {
        if (!run) continue;
        if (run.t === "text") tokens.push({ t: "text", v: String(run.v || "") });
        else if (run.t === "tag") {
          if (run.token) tokens.push(run.token);
          else tokens.push({ t: "tag", name: String(run.name || ""), display: run.label || "" });
        } else if (run.t === "newline") tokens.push({ t: "newline" });
      }
    });
    return tokens;
  }

  function trimSentenceTokens(tokens) {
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

  // Split a canonical token stream into sentence-sized token groups. Tags are
  // zero-width and stay with the sentence in which they occur. Tags after a
  // terminal punctuation run stay with that sentence so closing tags do not
  // drift into the following sentence. Newlines are hard boundaries.
  function sentenceUnitsFromTokens(tokens) {
    const atoms = [];
    for (const token of Array.isArray(tokens) ? tokens : []) {
      if (!token) continue;
      if (token.t === "newline") atoms.push({ kind: "newline" });
      else if (token.t === "tag") atoms.push({ kind: "tag", token });
      else if (token.t === "text") {
        for (const ch of Array.from(String(token.v || ""))) atoms.push({ kind: "char", ch });
      }
    }
    const units = [];
    let unitTokens = [];
    let pendingText = "";
    function materializePending() {
      if (pendingText) {
        unitTokens.push({ t: "text", v: pendingText });
        pendingText = "";
      }
    }
    function addTag(token) {
      materializePending();
      unitTokens.push(token);
    }
    function flush() {
      materializePending();
      if (!unitTokens.length) return;
      const raw = unitTokens.filter((token) => token.t === "text")
        .map((token) => token.v || "").join("");
      if (!raw.trim()) { unitTokens = []; return; }
      const trimmed = trimSentenceTokens(unitTokens);
      const text = trimmed.filter((token) => token.t === "text")
        .map((token) => token.v || "").join("");
      if (text.trim()) units.push({ text: text.trim(), tokens: trimmed });
      unitTokens = [];
    }
    for (let i = 0; i < atoms.length;) {
      const atom = atoms[i];
      if (atom.kind === "newline") { flush(); i += 1; continue; }
      if (atom.kind === "tag") { addTag(atom.token); i += 1; continue; }
      pendingText += atom.ch;
      i += 1;
      if (!SENTENCE_END.has(atom.ch)) continue;
      while (i < atoms.length) {
        const next = atoms[i];
        if (next.kind === "tag") { addTag(next.token); i += 1; continue; }
        if (next.kind === "char" && SENTENCE_END.has(next.ch)) {
          pendingText += next.ch;
          i += 1;
          continue;
        }
        break;
      }
      flush();
    }
    flush();
    return units;
  }

  window.SerapiInlineAssistCore = {
    currentFragment,
    fragmentBeforeCaret,
    fragmentSelectionStart,
    termPrefixCandidate,
    nearTermCandidate,
    editDistance,
    splitSentences,
    normalizeSentence,
    pairSentenceUnits,
    sentenceReuseCandidate,
    lineRunsToTokens,
    sentenceUnitsFromTokens,
    sourceHasTerm,
  };
})();
