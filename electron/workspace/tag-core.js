/* Canonical Tag model shared by the workspace editor, QA, F9 and writeback.
   Pure functions only: no DOM, no engine API, no i18n. */
(function () {
  if (window.SerapiTagCore) return;

  function isNewline(token) {
    if (!token) return false;
    if (token.t === "newline") return true;
    const attrs = token.attrs && typeof token.attrs === "object" ? token.attrs : {};
    const name = String(token.name || attrs.name || "");
    const raw = attrs.displayText || token.displayText || token.display || token.label || "";
    const display = String(typeof raw === "object" ? (raw.text || "") : raw).trim();
    return name === "mq:ch" || display === "br" || display === "\n";
  }

  function canonicalAttributes(token) {
    const attrs = token && token.attrs && typeof token.attrs === "object" ? token.attrs : {};
    const raw = token && token.raw && typeof token.raw === "object" ? token.raw : {};
    const source = attrs.attributes !== undefined ? attrs.attributes
      : (token && token.attributes !== undefined ? token.attributes : raw.attributes);
    const out = [];
    if (Array.isArray(source)) {
      for (const item of source) {
        if (!item || typeof item !== "object") continue;
        let value = item.value;
        if (value && typeof value === "object") value = value.value;
        out.push({
          name: String(item.name || ""),
          type: item.type === undefined ? 1 : item.type,
          value: value === undefined || value === null ? "" : String(value),
        });
      }
    } else if (source && typeof source === "object") {
      for (const key of Object.keys(source)) {
        const item = source[key];
        let value = item && typeof item === "object" ? item.value : item;
        if (value && typeof value === "object") value = value.value;
        out.push({
          name: String(key),
          type: item && typeof item === "object" && item.type !== undefined ? item.type : 1,
          value: value === undefined || value === null ? "" : String(value),
        });
      }
    }
    out.sort((a, b) => (a.name + "\u0000" + a.value).localeCompare(b.name + "\u0000" + b.value));
    return out;
  }

  function displayValue(token) {
    if (!token) return "";
    const attrs = token.attrs && typeof token.attrs === "object" ? token.attrs : {};
    const raw = attrs.displayText || token.displayText || token.display || token.label
      || (token.raw && token.raw.display) || "";
    let display = String(typeof raw === "object" ? (raw.text || "") : raw).trim();
    return display.replace(/^#\S+\s+/, "").trim();
  }

  // Source tokens from the bridge may carry attributes at top level or under
  // attrs/raw. The write path must reuse the same raw attributes instead of
  // sending a bare .rxt.
  function sourceAttributes(token) {
    if (!token) return [];
    if (Array.isArray(token.attributes)) return token.attributes;
    if (token.attrs && Array.isArray(token.attrs.attributes)) return token.attrs.attributes;
    if (token.raw && Array.isArray(token.raw.attributes)) return token.raw.attributes;
    return [];
  }

  function sourceType(token) {
    if (!token) return "";
    const attrs = token.attrs && typeof token.attrs === "object" ? token.attrs : {};
    return String(token.type || token.tagType || attrs.type || attrs.tagType || "").trim();
  }

  function canonicalToken(token) {
    if (!token || token.t !== "tag") return token;
    const attrs = token.attrs && typeof token.attrs === "object" ? token.attrs : {};
    const raw = token.raw && typeof token.raw === "object" ? token.raw : {};
    const name = String(attrs.name || token.name || raw.name || "");
    const display = displayValue(token);
    const rawType = attrs.type || attrs.tagType || token.tagType || token.type
      || raw.type || raw.tagType || "";
    const rawInline = attrs.inlineTagType !== undefined ? attrs.inlineTagType
      : token.inlineTagType !== undefined ? token.inlineTagType : raw.inlineTagType;
    let semanticType = /self|empty|standalone/i.test(String(rawType))
      ? "inline-self-closed" : "inline-closed";
    if (Number(rawInline) === 2 || Number(rawType) === 2) semanticType = "inline-self-closed";
    const inline = semanticType === "inline-self-closed" ? 2 : 1;
    const attributes = canonicalAttributes(token);
    const output = attrs.output !== undefined ? attrs.output
      : (raw.output !== undefined ? raw.output : token.output);
    const next = Object.assign({}, token, {
      name,
      display,
      displayText: display,
      tagType: semanticType,
      attrs: Object.assign({}, attrs, {
        name, type: semanticType, tagType: semanticType,
        inlineTagType: inline, displayText: display, attributes,
        output: output === undefined ? attrs.output : output,
      }),
      raw: Object.assign({}, raw, {
        name, inlineTagType: inline,
        display: typeof raw.display === "object" && raw.display
          ? Object.assign({}, raw.display, { text: display }) : { text: display },
        attributes,
        output: output === undefined ? raw.output : output,
      }),
    });
    next.canonicalKey = "tag:" + JSON.stringify([
      name, semanticType, display, attributes.map((item) => [item.name, item.value]),
    ]);
    return next;
  }

  function canonicalize(tokens) {
    return (Array.isArray(tokens) ? tokens : []).map((token) => (
      token && token.t === "tag" ? canonicalToken(token) : token
    ));
  }

  function keys(tokens) {
    return canonicalize(tokens)
      .filter((token) => token && token.t === "tag")
      .filter((token) => !isNewline(token))
      .map((token) => token.canonicalKey)
      .sort();
  }

  function symbolKeys(symbols) {
    const tokens = [];
    for (const symbol of (Array.isArray(symbols) ? symbols : [])) {
      if (!symbol || Number(symbol.type) !== 2) continue;
      const name = String(symbol.name || "");
      const rawDisplay = symbol.display && typeof symbol.display === "object"
        ? symbol.display.text : symbol.display;
      const display = String(rawDisplay == null ? "" : rawDisplay);
      if (name === "mq:ch" || display === "br") continue;
      // memoQ returns an unnamed, attribute-less Tag symbol for a line break
      // created by Enter. It is not a business Tag and must not enter writeback
      // identity comparison (name/display empty, attributes absent).
      if (!name && !display) continue;
      const selfClosed = Number(symbol.inlineTagType) === 2;
      tokens.push(canonicalToken({
        t: "tag", name, display,
        tagType: selfClosed ? "inline-self-closed" : "inline-closed",
        attrs: {
          name, displayText: display,
          type: selfClosed ? "inline-self-closed" : "inline-closed",
          inlineTagType: selfClosed ? 2 : 1,
          attributes: Array.isArray(symbol.attributes) ? symbol.attributes : [],
          output: symbol.output,
        },
        raw: symbol,
      }));
    }
    return tokens.map((token) => token.canonicalKey).sort();
  }

  function signature(token) {
    return isNewline(token) ? "newline:mq:ch" : canonicalToken(token).canonicalKey;
  }

  function visualKey(token) {
    const canonical = canonicalToken(token);
    return String(canonical.name || "") + "\u0000" + String(canonical.display || "");
  }

  window.SerapiTagCore = {
    isNewline,
    canonicalAttributes,
    displayValue,
    canonicalToken,
    canonicalize,
    sourceAttributes,
    sourceType,
    keys,
    symbolKeys,
    signature,
    visualKey,
  };
})();
