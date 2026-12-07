/* Clipboard tokenization for target/source Tag pills. Pure DOM helpers with
   injected document/parser/render callbacks; no app state or host access. */
(function () {
  if (window.SerapiClipboardCore) return;

  function create(deps) {
    const doc = deps.document;
    const resolveTag = deps.resolveTag;
    const renderTag = deps.renderTag;
    const escape = deps.escape;

    function pushText(tokens, value) {
      if (!value) return;
      const last = tokens[tokens.length - 1];
      if (last && last.t === "text") last.v += value;
      else tokens.push({ t: "text", v: value });
    }

    function pushBreak(tokens) {
      if (tokens.length && tokens[tokens.length - 1].t !== "newline") {
        tokens.push({ t: "newline" });
      }
    }

    function walkTokens(node, tokens) {
      if (node.nodeType === 3) {
        pushText(tokens, String(node.nodeValue || "").replace(/\u200b/g, ""));
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = String(node.tagName || "").toUpperCase();
      if (tag === "SCRIPT" || tag === "STYLE") return;
      if (tag === "BR") { pushBreak(tokens); return; }
      if (node.getAttribute && node.getAttribute("data-tag-id")) {
        const token = resolveTag(node.getAttribute("data-tag-id"));
        if (token) tokens.push(token);
        return;
      }
      for (const child of node.childNodes) walkTokens(child, tokens);
      if ((tag === "DIV" || tag === "P") && tokens.length) pushBreak(tokens);
    }

    function trim(tokens) {
      while (tokens.length && tokens[tokens.length - 1].t === "newline") tokens.pop();
      return tokens;
    }

    function tokensFromRange(range) {
      const holder = doc.createElement("div");
      holder.appendChild(range.cloneContents());
      const tokens = [];
      for (const child of holder.childNodes) walkTokens(child, tokens);
      return trim(tokens);
    }

    function tokensFromHtml(html) {
      if (!html || !/data-tag-id=/i.test(String(html))) return [];
      let parsed;
      try {
        parsed = new deps.DOMParser().parseFromString(String(html), "text/html");
      } catch (_) { return []; }
      const tokens = [];
      for (const child of parsed.body.childNodes) walkTokens(child, tokens);
      return trim(tokens);
    }

    function sanitizeHtml(html) {
      if (!html || !/data-tag-id=/i.test(String(html))) return "";
      let parsed;
      try {
        parsed = new deps.DOMParser().parseFromString(String(html), "text/html");
      } catch (_) { return ""; }
      const out = [];
      const pushOutBreak = () => {
        if (out[out.length - 1] !== "<br>") out.push("<br>");
      };
      const walk = (node) => {
        if (node.nodeType === 3) {
          out.push(escape(String(node.nodeValue || "")).replace(/\r?\n/g, "<br>"));
          return;
        }
        if (node.nodeType !== 1) return;
        const tag = String(node.tagName || "").toUpperCase();
        if (tag === "SCRIPT" || tag === "STYLE") return;
        if (tag === "BR") { pushOutBreak(); return; }
        if (node.getAttribute && node.getAttribute("data-tag-id")) {
          const token = resolveTag(node.getAttribute("data-tag-id"));
          out.push(token ? renderTag(token) : escape(String(node.textContent || "")));
          return;
        }
        for (const child of node.childNodes) walk(child);
        if ((tag === "DIV" || tag === "P") && out.length) pushOutBreak();
      };
      for (const child of parsed.body.childNodes) walk(child);
      while (out[out.length - 1] === "<br>") out.pop();
      return out.join("");
    }

    return { tokensFromRange, tokensFromHtml, sanitizeHtml };
  }

  window.SerapiClipboardCore = { create };
})();
