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

  window.SerapiInlineAssistCore = {
    currentFragment,
    fragmentBeforeCaret,
    fragmentSelectionStart,
    termPrefixCandidate,
    nearTermCandidate,
    editDistance,
    sourceHasTerm,
  };
})();
