/* Inline assist pure core: term prefix candidate and DOM caret fragment.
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

  window.SerapiInlineAssistCore = {
    currentFragment,
    fragmentBeforeCaret,
    termPrefixCandidate,
    sourceHasTerm,
  };
})();
