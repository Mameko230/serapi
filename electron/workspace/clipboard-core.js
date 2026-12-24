/* E378 clipboard core: self-contained fragment payload (v2), column-aware copy
   extraction and destination-source Tag binding for paste. Pure token/serialization/
   binding helpers are DOM-free; copy extraction reads only the selected column's
   line elements, never the row grid / other column. */
(function () {
  if (window.SerapiClipboardCore) return;

  const FRAGMENT_MIME = "application/x-serapi-fragment";
  const FRAGMENT_VERSION = 2;
  const HTML_META_ATTR = "data-serapi-fragment";
  const HTML_META_COMMENT = "serapi-fragment:v2:";
  const SOURCE_LINE_SELECTOR = "#codePane .code-row .source-text";
  const TARGET_LINE_SELECTOR = "#codePane .b-target-editor .target-text";

  function create(deps) {
    const doc = deps.document;
    const TagCore = deps.TagCore || null;
    const isProjectNewline = typeof deps.isProjectNewline === "function"
      ? deps.isProjectNewline : () => false;
    const escapeHtml = typeof deps.escape === "function"
      ? deps.escape
      : (value) => String(value == null ? "" : value)
        .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    function isNewlineTag(token) {
      if (!token || token.t !== "tag") return false;
      if (TagCore && typeof TagCore.isNewline === "function") return !!TagCore.isNewline(token, isProjectNewline);
      return token.name === "mq:ch";
    }
    function canonicalTag(token) {
      if (!token || token.t !== "tag") return token;
      return TagCore && typeof TagCore.canonicalToken === "function" ? TagCore.canonicalToken(token) : token;
    }
    function copyTagToken(token) {
      if (!token || token.t !== "tag") return token;
      return TagCore && typeof TagCore.copyToken === "function" ? TagCore.copyToken(token) : canonicalTag(token);
    }

    function pushText(tokens, value) {
      if (!value) return;
      const last = tokens[tokens.length - 1];
      if (last && last.t === "text") last.v += value;
      else tokens.push({ t: "text", v: value });
    }

    // Plain JSON clone that drops functions/cycles instead of failing the copy.
    function safeJsonValue(value, stack) {
      if (value === null) return null;
      const type = typeof value;
      if (type === "string" || type === "number" || type === "boolean") return value;
      if (type !== "object") return undefined;
      if (stack.indexOf(value) >= 0) return undefined;
      stack.push(value);
      let out;
      if (Array.isArray(value)) {
        out = value.map((item) => {
          const cloned = safeJsonValue(item, stack);
          return cloned === undefined ? null : cloned;
        });
      } else {
        out = {};
        for (const key of Object.keys(value)) {
          const cloned = safeJsonValue(value[key], stack);
          if (cloned !== undefined) out[key] = cloned;
        }
      }
      stack.pop();
      return out;
    }

    // Canonical flat token stream for clipboard payloads:
    //   {t:"text", v} | {t:"tag", ...} | {t:"newline"}
    // A newline Tag is a {t:"tag"} token classified as newline; plain line
    // breaks are {t:"newline"}. Legacy {t:"newline", token} is accepted and
    // normalized to the Tag token so its native identity survives paste.
    function normalizeTokens(input) {
      const out = [];
      for (const raw of Array.isArray(input) ? input : []) {
        if (!raw || typeof raw !== "object") continue;
        if (raw.t === "text") pushText(out, String(raw.v == null ? "" : raw.v));
        else if (raw.t === "newline") {
          if (raw.token && raw.token.t === "tag") out.push(canonicalTag(raw.token));
          else out.push({ t: "newline" });
        } else if (raw.t === "tag") {
          const token = canonicalTag(raw);
          if (token && token.t === "tag") out.push(token);
        }
      }
      return out;
    }

    function plainLabel(token) {
      const display = token && token.display;
      const raw = token && (token.displayText != null ? token.displayText
        : (display && typeof display === "object" ? display.text : display));
      return String(raw != null && raw !== "" ? raw : (token && (token.label || token.name)) || "tag");
    }
    function tokensToPlainText(tokens) {
      let text = "";
      for (const token of normalizeTokens(tokens)) {
        if (token.t === "text") text += token.v;
        else if (token.t === "newline" || isNewlineTag(token)) text += "\n";
        else if (token.t === "tag") text += plainLabel(token);
      }
      return trimTrailingNewlines(text);
    }
    function trimTrailingNewlines(text) {
      return String(text == null ? "" : text).replace(/\n+$/, "");
    }
    function htmlBodyForTokens(tokens) {
      const renderTag = typeof deps.renderTag === "function" ? deps.renderTag : null;
      return tokens.map((token) => {
        if (token.t === "text") return escapeHtml(token.v).replace(/\r?\n/g, "<br>");
        if (token.t === "newline" || isNewlineTag(token)) return "<br>";
        if (token.t === "tag") {
          return renderTag ? String(renderTag(token) || "") : escapeHtml(plainLabel(token));
        }
        return "";
      }).join("");
    }

    function buildPayload(tokens, text) {
      const stream = normalizeTokens(tokens);
      const plain = typeof text === "string" ? text : tokensToPlainText(stream);
      const payloadTokens = stream.map((token) => safeJsonValue(token, []));
      const json = JSON.stringify({ v: FRAGMENT_VERSION, kind: "serapi-fragment",
        mime: FRAGMENT_MIME, text: plain, tokens: payloadTokens });
      const encodedAttr = encodeURIComponent(json);
      const encodedComment = encodedAttr.replace(/-/g, "%2D");
      const html = `<div ${HTML_META_ATTR}="${encodedAttr}">${htmlBodyForTokens(stream)}</div>`
        + `<!--${HTML_META_COMMENT}${encodedComment}-->`;
      return { text: plain, html, fragment: json };
    }

    function parseFragmentPayload(raw) {
      if (!raw || typeof raw !== "string" || !raw.trim()) return null;
      let parsed;
      try { parsed = JSON.parse(raw); } catch (_) { return null; }
      if (!parsed || typeof parsed !== "object") return null;
      if (parsed.v !== 1 && parsed.v !== FRAGMENT_VERSION) return null;
      if (!Array.isArray(parsed.tokens)) return null;
      const tokens = normalizeTokens(parsed.tokens);
      if (!tokens.length) return null;
      return { v: parsed.v, tokens, text: typeof parsed.text === "string" ? parsed.text : "" };
    }

    // Self-contained HTML metadata: a URL-encoded fragment JSON in the wrapper
    // attribute plus a comment mirror. Both are read from the raw string; no
    // DOM pill ({data-tag-id}) is ever trusted as Tag identity.
    function parseHtmlPayload(html) {
      if (!html || typeof html !== "string") return null;
      let encoded = "";
      const attr = /data-serapi-fragment\s*=\s*"([^"]*)"/i.exec(html)
        || /data-serapi-fragment\s*=\s*'([^']*)'/i.exec(html);
      if (attr) encoded = attr[1];
      if (!encoded) {
        const comment = /<!--\s*serapi-fragment:v2:([^\s]+)\s*-->/i.exec(html);
        if (comment) encoded = comment[1];
      }
      if (!encoded) return null;
      let json = encoded;
      try { json = decodeURIComponent(encoded); } catch (_) {}
      return parseFragmentPayload(json);
    }

    function decodeEntities(text) {
      return String(text || "")
        .replace(/&nbsp;/gi, " ")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&amp;/gi, "&");
    }

    // Plain text fallback for generic external HTML: tag chrome/attributes are
    // discarded and only readable text + line breaks remain.
    function htmlToPlainText(html) {
      if (!html || typeof html !== "string") return "";
      const DOMParserImpl = deps.DOMParser
        || (typeof DOMParser !== "undefined" ? DOMParser : null);
      if (DOMParserImpl) {
        try {
          const parsed = new DOMParserImpl().parseFromString(String(html), "text/html");
          const body = parsed && (parsed.body || parsed.documentElement);
          if (body) {
            let out = "";
            const blocks = { DIV: 1, P: 1, LI: 1, TR: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1 };
            const walk = (node) => {
              if (node.nodeType === 3) { out += String(node.nodeValue || "").replace(/\u200b/g, ""); return; }
              if (node.nodeType !== 1) return;
              const tag = String(node.tagName || "").toUpperCase();
              if (tag === "SCRIPT" || tag === "STYLE") return;
              if (tag === "BR") { out += "\n"; return; }
              for (const child of node.childNodes) walk(child);
              if (blocks[tag]) out += "\n";
            };
            walk(body);
            return trimTrailingNewlines(out.replace(/\r\n?/g, "\n"));
          }
        } catch (_) {}
      }
      let value = String(html)
        .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(div|p|li|tr|h[1-6])>/gi, "\n")
        .replace(/<[^>]+>/g, "");
      return trimTrailingNewlines(decodeEntities(value).replace(/\r\n?/g, "\n"));
    }

    function readClipboardData(input) {
      const data = input || {};
      const text = typeof data.text === "string" ? data.text : "";
      const fromMime = parseFragmentPayload(data.fragment);
      if (fromMime) {
        return { hasPayload: true, source: "mime", tokens: fromMime.tokens, text: text || fromMime.text };
      }
      const fromHtml = parseHtmlPayload(data.html);
      if (fromHtml) {
        return { hasPayload: true, source: "html", tokens: fromHtml.tokens, text: text || fromHtml.text };
      }
      const htmlText = text ? "" : htmlToPlainText(data.html);
      return { hasPayload: false, source: "plain", tokens: [], text: text || htmlText };
    }

    function tokensFromHtml(html) {
      const payload = parseHtmlPayload(html);
      return payload ? payload.tokens : [];
    }
    // Kept for callers that used the old sanitizer shell: never re-create Tag
    // pills from foreign HTML; only readable text survives.
    function sanitizeHtml(html) {
      const text = htmlToPlainText(html);
      if (!text) return "";
      return escapeHtml(text).replace(/\n/g, "<br>");
    }

    // ---------------------------------------------------------------------
    // Paste validation. Ordinary Tags use the same native binding as write-back
    // (TagCore.bindSourceTags), except that the foreign/unbound fallback result
    // is skipped instead of inserted. Newline Tags must resolve to a current
    // destination-source newline template; otherwise they degrade to a plain
    // newline and count as skipped.
    // ---------------------------------------------------------------------
    function locateSource(sourceTokens) {
      if (!TagCore || typeof TagCore.sourceOccurrences !== "function") {
        return normalizeTokens(sourceTokens || []);
      }
      return TagCore.sourceOccurrences(sourceTokens || [], isProjectNewline);
    }

    function sourceNewlineTemplates(sourceTokens) {
      return locateSource(sourceTokens).filter((token) => (
        token && token.t === "tag" && token.nativeRef && isNewlineTag(token)
      ));
    }

    function sourceBoundaryTokens(sourceTokens) {
      const boundaries = [];
      for (const token of locateSource(sourceTokens)) {
        if (!token) continue;
        if (token.t === "newline") boundaries.push({ t: "newline" });
        else if (token.t === "tag" && isNewlineTag(token)) boundaries.push(token);
      }
      return boundaries;
    }

    function matchNewlineTemplate(token, templates) {
      if (!templates.length || !token) return null;
      const ref = token.nativeRef;
      const symbol = ref && ref.symbol;
      if (symbol && TagCore && typeof TagCore.nativeKey === "function") {
        const key = TagCore.nativeKey(symbol);
        const exact = templates.filter((template) => (
          template.nativeRef && template.nativeRef.symbol
          && TagCore.nativeKey(template.nativeRef.symbol) === key
        ));
        if (exact.length === 1) return exact[0];
        if (exact.length > 1) {
          if (Number.isInteger(ref.sourceIndex)) {
            const indexed = exact.find((template) => (
              template.nativeRef.sourceIndex === ref.sourceIndex
            ));
            if (indexed) return indexed;
          }
          return exact[0];
        }
      }
      const sameKey = templates.filter((template) => (
        token.canonicalKey && template.canonicalKey === token.canonicalKey
      ));
      if (sameKey.length) return sameKey[0];
      if (token.name) {
        const sameKind = templates.filter((template) => (
          template.name === token.name
          && String(template.display || "") === String(token.display || "")
        ));
        if (sameKind.length) return sameKind[0];
      }
      return null;
    }

    function bindNewlineTag(token, templates) {
      const template = matchNewlineTemplate(token, templates);
      if (!template) return null;
      const bound = canonicalTag(Object.assign({}, token, {
        name: template.name, display: template.display, displayText: template.display,
        tagType: template.tagType, attrs: template.attrs, raw: template.raw,
        nativeRef: Object.assign({}, template.nativeRef, { copyOfSource: true }),
      }));
      if (bound) delete bound.nativeError;
      return bound;
    }

    function preparePasteTokens(inputTokens, sourceTokens) {
      const tokens = normalizeTokens(inputTokens);
      const ordinaryIndices = [];
      for (let i = 0; i < tokens.length; i += 1) {
        const token = tokens[i];
        if (token.t === "tag" && !isNewlineTag(token)) ordinaryIndices.push(i);
      }
      const ordinaryInput = ordinaryIndices.map((index) => tokens[index]);
      let ordinaryBound = [];
      if (ordinaryInput.length && TagCore && typeof TagCore.bindSourceTags === "function") {
        ordinaryBound = TagCore.bindSourceTags(ordinaryInput, sourceTokens || [], isProjectNewline);
      }
      const newlineTemplates = sourceNewlineTemplates(sourceTokens || []);
      const out = [];
      let skipped = 0;
      let ordinarySkipped = 0;
      let newlineSkipped = 0;
      let ordinaryCursor = 0;
      for (const token of tokens) {
        if (token.t === "text") { pushText(out, token.v); continue; }
        if (token.t === "newline") { out.push({ t: "newline" }); continue; }
        if (isNewlineTag(token)) {
          const bound = bindNewlineTag(token, newlineTemplates);
          if (bound) out.push(bound);
          else {
            out.push({ t: "newline" });
            skipped += 1;
            newlineSkipped += 1;
          }
          continue;
        }
        const bound = ordinaryBound[ordinaryCursor];
        ordinaryCursor += 1;
        if (bound && bound.t === "tag" && bound.nativeRef && !bound.nativeError) {
          out.push(bound);
        } else {
          skipped += 1;
          ordinarySkipped += 1;
        }
      }
      return { tokens: normalizeTokens(out), skipped, ordinarySkipped, newlineSkipped };
    }

    // ---------------------------------------------------------------------
    // Copy extraction. Only the column's own line elements are read; grid
    // chrome (line numbers, target counts, limits, dividers, the other column)
    // is never walked, so it cannot leak into text/plain or HTML.
    // ---------------------------------------------------------------------
    function rangeIntersects(range, node) {
      try {
        if (typeof range.intersectsNode === "function") return range.intersectsNode(node);
      } catch (_) {}
      if (!node) return false;
      const startIn = node === range.startContainer
        || (typeof node.contains === "function" && node.contains(range.startContainer));
      const endIn = node === range.endContainer
        || (typeof node.contains === "function" && node.contains(range.endContainer));
      return !!(startIn || endIn);
    }

    // Tag pills are atomic: a boundary inside a pill snaps outside it so a
    // partial pill selection copies the whole token (never half a Tag).
    function snapBoundary(node, offset, isStart) {
      if (!node) return { node, offset };
      const el = node.nodeType === 1 ? node : node.parentElement;
      const pill = el && typeof el.closest === "function" ? el.closest(".tag-pill") : null;
      if (!pill || !pill.parentNode) return { node, offset };
      const parent = pill.parentNode;
      const index = Array.prototype.indexOf.call(parent.childNodes, pill);
      if (isStart) {
        if (node === pill && offset <= 0) return { node, offset };
        return { node: parent, offset: index };
      }
      if (node === pill && offset <= 0) return { node: parent, offset: index };
      return { node: parent, offset: index + 1 };
    }

    function snapBounds(range) {
      return {
        start: snapBoundary(range.startContainer, range.startOffset, true),
        end: snapBoundary(range.endContainer, range.endOffset, false),
      };
    }

    function lastMeaningfulNode(parent) {
      if (!parent || !parent.childNodes) return null;
      for (let i = parent.childNodes.length - 1; i >= 0; i -= 1) {
        const child = parent.childNodes[i];
        if (child.nodeType === 3) {
          if (String(child.nodeValue || "").replace(/\u200b/g, "").trim()) return child;
          continue;
        }
        if (child.nodeType !== 1) continue;
        const tag = String(child.tagName || "").toUpperCase();
        if (tag === "BR") return child;
        if (child.classList && child.classList.contains("tag-pill")) return child;
        if (child.getAttribute && child.getAttribute("data-tag-id")) return child;
        const inner = lastMeaningfulNode(child);
        if (inner) return inner;
      }
      return null;
    }

    function tokensFromFragment(fragment) {
      const tokens = [];
      let text = "";
      const last = lastMeaningfulNode(fragment);
      // Chrome appends a trailing caret-helper <br> inside editable lines. It is
      // not content; other <br>s (rare, mid-line) still become a newline token.
      const trailingBr = last && last.nodeType === 1
        && String(last.tagName || "").toUpperCase() === "BR" ? last : null;
      const walk = (node) => {
        if (!node) return;
        if (node.nodeType === 3) {
          const value = String(node.nodeValue || "").replace(/\u200b/g, "");
          if (value) { pushText(tokens, value); text += value; }
          return;
        }
        if (node.nodeType !== 1 || node === trailingBr) return;
        const tag = String(node.tagName || "").toUpperCase();
        if (tag === "SCRIPT" || tag === "STYLE") return;
        const pill = (node.classList && node.classList.contains("tag-pill"))
          || (node.getAttribute && node.getAttribute("data-tag-id"));
        if (pill) {
          const id = node.getAttribute && node.getAttribute("data-tag-id");
          const token = id && typeof deps.resolveTag === "function" ? deps.resolveTag(id) : null;
          if (token && token.t === "tag") tokens.push(copyTagToken(token));
          const label = String(node.textContent || "");
          if (label) text += label;
          return;
        }
        if (tag === "BR") { tokens.push({ t: "newline" }); text += "\n"; return; }
        for (const child of node.childNodes) walk(child);
      };
      for (const child of fragment.childNodes) walk(child);
      return { tokens, text };
    }

    function extractLine(range, line, bounds) {
      if (!line || typeof doc.createRange !== "function") return null;
      let clipped;
      try {
        clipped = doc.createRange();
        const startInside = line === bounds.start.node
          || (typeof line.contains === "function" && line.contains(bounds.start.node));
        const endInside = line === bounds.end.node
          || (typeof line.contains === "function" && line.contains(bounds.end.node));
        if (startInside) clipped.setStart(bounds.start.node, bounds.start.offset);
        else clipped.setStart(line, 0);
        if (endInside) clipped.setEnd(bounds.end.node, bounds.end.offset);
        else clipped.setEnd(line, line.childNodes.length);
        const fragment = clipped.cloneContents();
        if (!fragment) return null;
        return tokensFromFragment(fragment);
      } catch (_) {
        return null;
      }
    }

    function selectedLines(range, side, bounds) {
      const selector = side === "source" ? SOURCE_LINE_SELECTOR : TARGET_LINE_SELECTOR;
      const lines = doc && typeof doc.querySelectorAll === "function"
        ? Array.from(doc.querySelectorAll(selector)) : [];
      const picked = [];
      for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index];
        if (!rangeIntersects(range, line)) continue;
        const part = extractLine(range, line, bounds);
        if (!part) continue;
        picked.push({ index, tokens: part.tokens, text: part.text });
      }
      return picked;
    }

    function buildColumnTokens(picked, boundaryAfter) {
      const tokens = [];
      let position = null;
      for (const part of picked) {
        if (position !== null) {
          for (let lineIndex = position; lineIndex < part.index; lineIndex += 1) {
            const boundary = boundaryAfter(lineIndex);
            if (boundary) tokens.push(boundary);
          }
        }
        for (const token of part.tokens) tokens.push(token);
        position = part.index;
      }
      return tokens;
    }

    function buildColumnText(picked) {
      let text = "";
      let position = null;
      for (const part of picked) {
        if (position !== null) {
          for (let lineIndex = position; lineIndex < part.index; lineIndex += 1) text += "\n";
        }
        text += part.text;
        position = part.index;
      }
      return trimTrailingNewlines(text);
    }

    function trimTrailingNewlineTokens(tokens) {
      while (tokens.length) {
        const last = tokens[tokens.length - 1];
        if (last.t === "newline") { tokens.pop(); continue; }
        if (last.t === "tag" && isNewlineTag(last)) { tokens.pop(); continue; }
        if (last.t === "text" && !last.v) { tokens.pop(); continue; }
        break;
      }
      return tokens;
    }

    function copySelection(range, sourceTokens) {
      const empty = { mode: "none", tokens: [], text: "" };
      if (!doc || !range || range.collapsed) return empty;
      const root = typeof doc.querySelector === "function" ? doc.querySelector("#codePane") : null;
      if (!root || typeof root.contains !== "function") return empty;
      if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return empty;
      const bounds = snapBounds(range);
      const sourceRaw = sourceTokens || [];
      const sourcePicked = selectedLines(range, "source", bounds);
      const targetPicked = selectedLines(range, "target", bounds);
      const sourceBoundaries = sourceBoundaryTokens(sourceRaw);
      const sourceTokensOut = trimTrailingNewlineTokens(buildColumnTokens(
        sourcePicked,
        (lineIndex) => {
          const boundary = sourceBoundaries[lineIndex];
          if (!boundary) return { t: "newline" };
          return boundary.t === "tag" ? copyTagToken(boundary) : { t: "newline" };
        },
      ));
      const sourceText = buildColumnText(sourcePicked);
      const newlineTemplates = sourceNewlineTemplates(sourceRaw);
      const extraTemplate = newlineTemplates.length
        ? newlineTemplates[newlineTemplates.length - 1] : null;
      const targetTokensOut = trimTrailingNewlineTokens(buildColumnTokens(
        targetPicked,
        (lineIndex) => {
          const template = newlineTemplates[lineIndex] || extraTemplate;
          return template ? copyTagToken(template) : { t: "newline" };
        },
      ));
      const targetText = buildColumnText(targetPicked);
      const sourceHas = sourceTokensOut.length > 0;
      const targetHas = targetTokensOut.length > 0;
      if (sourceHas && targetHas) {
        const parts = [sourceText, targetText].filter((value) => value !== "");
        return { mode: "mixed", tokens: [], text: trimTrailingNewlines(parts.join("\n")) };
      }
      if (sourceHas) return { mode: "source", tokens: sourceTokensOut, text: sourceText };
      if (targetHas) return { mode: "target", tokens: targetTokensOut, text: targetText };
      return empty;
    }

    // Legacy helper names kept for the composition-root shells. tokensFromRange
    // now uses the same column-aware extraction; HTML token recovery is
    // metadata-only (foreign data-tag-id pills are never turned into Tags).
    function tokensFromRange(range, sourceTokens) {
      return copySelection(range, sourceTokens).tokens;
    }

    return {
      FRAGMENT_MIME,
      FRAGMENT_VERSION,
      normalizeTokens,
      tokensToPlainText,
      buildPayload,
      parseFragmentPayload,
      parseHtmlPayload,
      readClipboardData,
      htmlToPlainText,
      tokensFromHtml,
      sanitizeHtml,
      preparePasteTokens,
      copySelection,
      tokensFromRange,
    };
  }

  window.SerapiClipboardCore = { create, FRAGMENT_MIME, FRAGMENT_VERSION };
})();
