/* Target contenteditable DOM boundary. The Tag token registry is injected. */
(function () {
  if (window.SerapiEditorDom) return;

  function lines(root) {
    return Array.from((root || document).querySelectorAll("#codePane .b-target-editor .target-text"));
  }

  // Document-level editor shortcuts must never swallow Backspace/Arrow/F9
  // while focus is in a real form control (jump input, term editor, settings).
  function isTextEntry(node) {
    if (!node) return false;
    const el = node.nodeType === 3 ? node.parentElement : node;
    return !!(el && typeof el.closest === "function"
      && el.closest("input, textarea, select"));
  }

  function normalizeLines(root) {
    for (const line of lines(root)) {
      for (const child of Array.from(line.childNodes)) {
        if (child.nodeType !== 1) continue;
        if (child.tagName === "BR" || child.classList.contains("tag-pill")) continue;
        if (child.tagName !== "DIV" && child.tagName !== "P") continue;
        while (child.firstChild) line.insertBefore(child.firstChild, child);
        line.removeChild(child);
      }
    }
  }

  function normalizeRoot(root) {
    const editor = (root || document).querySelector("#codePane .b-target-editor");
    if (!editor) return;
    for (const child of Array.from(editor.childNodes)) {
      if (child.nodeType === 1 && child.classList.contains("b-target-line")) continue;
      if (child.nodeType === 1 && child.tagName === "BR") {
        editor.removeChild(child);
        continue;
      }
      if (child.nodeType === 3 && !String(child.nodeValue || "").trim()) {
        editor.removeChild(child);
        continue;
      }
      const all = lines(root);
      const host = all[all.length - 1];
      if (host) {
        if (child.nodeType === 3) host.appendChild(document.createTextNode(child.nodeValue || ""));
        else while (child.firstChild) host.appendChild(child.firstChild);
      }
      editor.removeChild(child);
    }
  }

  function normalize(root) {
    normalizeRoot(root);
    normalizeLines(root);
  }

  function lineTokens(lineEl, resolveTag) {
    const tokens = [];
    const pushText = (value) => {
      if (!value) return;
      const last = tokens[tokens.length - 1];
      if (last && last.t === "text") last.v += value;
      else tokens.push({ t: "text", v: value });
    };
    const walk = (node) => {
      if (node.nodeType === 3) {
        pushText(String(node.nodeValue || "").replace(/\u200b/g, ""));
        return;
      }
      if (node.nodeType !== 1) return;
      if (node.tagName === "BR") { tokens.push({ t: "newline" }); return; }
      if (node.classList && node.classList.contains("tag-pill")) {
        const token = resolveTag ? resolveTag(node.getAttribute("data-tag-id")) : null;
        if (token && token.t === "tag") tokens.push(token);
        return;
      }
      for (const child of node.childNodes) walk(child);
    };
    if (!lineEl) return tokens;
    const meaningful = Array.from(lineEl.childNodes).filter((node) => (
      node.nodeType === 1 || (node.nodeType === 3 && String(node.nodeValue || "").trim())
    ));
    // Chrome appends an empty trailing <br> to a contenteditable line. It is a
    // caret helper, not a translatable newline.
    const trailingCaretBr = meaningful.length
      && meaningful[meaningful.length - 1].tagName === "BR"
      ? meaningful[meaningful.length - 1] : null;
    for (const child of lineEl.childNodes) {
      if (child === trailingCaretBr) continue;
      walk(child);
    }
    return tokens;
  }

  function buildTokens(resolveTag, root) {
    const tokens = [];
    lines(root).forEach((line, index) => {
      if (index) tokens.push({ t: "newline" });
      tokens.push(...lineTokens(line, resolveTag));
    });
    return tokens;
  }

  // Pill-aware plain text per line: tag pills contribute NOTHING to the text
  // (their badge/label is decoration, not content). Model tgt/tgtLines store
  // text runs only, so clean text is the only comparable serialization.
  // E293: raw textContent includes badge text and falsely dirties clean rows.
  function cleanLines(root) {
    return lines(root).map((lineEl) => {
      let out = "";
      const walk = (node) => {
        if (node.nodeType === 3) { out += String(node.nodeValue || "").replace(/\u200b/g, ""); return; }
        if (node.nodeType !== 1) return;
        if (node.tagName === "BR") return;
        if (node.classList && node.classList.contains("tag-pill")) return;
        for (const child of node.childNodes) walk(child);
      };
      if (!lineEl) return out;
      for (const child of lineEl.childNodes) walk(child);
      return out;
    });
  }

  window.SerapiEditorDom = { lines, isTextEntry, normalize, normalizeRoot, normalizeLines, lineTokens, buildTokens, cleanLines };
})();
