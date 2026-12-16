/* Canonical Tag model shared by the workspace editor, QA, F9 and writeback.
   Pure functions only: no DOM, no engine API, no i18n. */
(function () {
  if (window.SerapiTagCore) return;

  function isNewline(token, projectRule) {
    if (!token) return false;
    if (token.t === "newline") return true;
    const attrs = token.attrs && typeof token.attrs === "object" ? token.attrs : {};
    const name = String(token.name || attrs.name || "");
    const raw = attrs.displayText || token.displayText || token.display || token.label || "";
    const display = String(typeof raw === "object" ? (raw.text || "") : raw).trim();
    // display=br is not global newline evidence: projects may assign that
    // presentation to a different native Tag. Only mq:ch is built in.
    return name === "mq:ch" || (!name && display === "\n")
      || (typeof projectRule === "function" && !!projectRule(token));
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

  // Rule-dialog default label: a human-readable name for the Tag. The locating
  // key is the rule pattern (internal name, ADR-0010); the label only needs to
  // read well, so memoQ displayText decorations are stripped ("<br>" -> "br").
  function suggestRuleLabel(token, value) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return String(value).trim();
    }
    const display = displayValue(token);
    const inner = display.replace(/^[\s</]+/, "").replace(/>\s*$/, "").trim();
    return inner || display;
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
    const priorRef = token.nativeRef && typeof token.nativeRef === "object" ? token.nativeRef : null;
    // Row-cache symbols carry raw.type=2, while the ProseMirror detail carries
    // the same native identity under attrs (including output/NumID). Both are
    // source evidence; a nativeRef is never synthesized without one of them.
    const symbol = priorRef && priorRef.symbol && typeof priorRef.symbol === "object"
      ? priorRef.symbol : (Number(raw.type) === 2 ? raw
        : (output !== undefined || attrs.NumID !== undefined ? {
          type: 2, name, tagType: inline, inlineTagType: inline,
          display: { text: display, isSpecial: !!attrs.isSpecial },
          attributes: attrs.attributes, output, NumID: attrs.NumID,
        } : null));
    if (symbol) {
      const nativeSymbol = Object.assign({}, symbol, {
        output: output === undefined ? symbol.output : output,
        attributes: sourceAttributes({ raw: symbol }).length
          ? sourceAttributes({ raw: symbol }) : attributes,
      });
      next.nativeRef = Object.assign({}, priorRef, {
        symbol: nativeSymbol,
        output: nativeSymbol.output,
      });
    }
    return next;
  }

  function canonicalize(tokens) {
    return (Array.isArray(tokens) ? tokens : []).map((token) => (
      token && token.t === "tag" ? canonicalToken(token) : token
    ));
  }

  // QA consumes one token stream across source and target. Project rules may
  // classify native Tags (including mq:ch and custom <br>) as visual newlines;
  // replace those semantic newlines with the same neutral token emitted by the
  // editor DOM before lint counts Tags or visual lines.
  function canonicalizeForQa(tokens, projectRule) {
    return canonicalize(tokens).map((token) => (
      isNewline(token, projectRule) ? { t: "newline" } : token
    ));
  }

  function nativeKey(symbol) {
    const item = symbol && typeof symbol === "object" ? symbol : {};
    const rawDisplay = item.display && typeof item.display === "object" ? item.display.text : item.display;
    return JSON.stringify([
      String(item.name || ""), item.output === undefined || item.output === null ? "" : String(item.output),
      item.NumID === undefined || item.NumID === null ? "" : String(item.NumID),
      String(rawDisplay == null ? "" : rawDisplay), Number(item.inlineTagType || item.tagType || 0),
      canonicalAttributes({ raw: item }).map((attr) => [attr.name, attr.type, attr.value]),
    ]);
  }

  function hasWritableNativeRef(token) {
    const symbol = token && token.nativeRef && token.nativeRef.symbol;
    if (!symbol || typeof symbol !== "object") return false;
    return ["output", "NumID"].some((key) => (
      symbol[key] !== undefined && symbol[key] !== null && String(symbol[key]) !== ""
    ));
  }

  function sourceOccurrences(tokens, projectRule) {
    const counts = Object.create(null);
    let ordinal = 0;
    let sourceIndex = 0;
    return canonicalize(tokens).map((token) => {
      if (!token || token.t !== "tag" || !token.nativeRef) return token;
      const ref = { sourceIndex: sourceIndex++ };
      if (!isNewline(token, projectRule)) {
        const occurrence = counts[token.canonicalKey] || 0;
        counts[token.canonicalKey] = occurrence + 1;
        ref.occurrence = occurrence;
        ref.ordinal = ordinal++;
      }
      token.nativeRef = Object.assign({}, token.nativeRef, ref);
      return token;
    });
  }

  function copyToken(token) {
    const canonical = canonicalToken(token);
    if (!canonical || canonical.t !== "tag" || !canonical.nativeRef) return canonical;
    canonical.nativeRef = Object.assign({}, canonical.nativeRef, { copyOfSource: true });
    return canonical;
  }

  function legacyAttributeValues(token) {
    const attributes = canonicalAttributes(token);
    if (!attributes.length || !attributes.every((item) => /^\d+$/.test(item.name))) return null;
    return JSON.stringify(attributes.map((item) => [item.type, item.value]).sort());
  }

  function sourceAttributeValues(source) {
    return JSON.stringify(canonicalAttributes(source).map((item) => [item.type, item.value]).sort());
  }

  function sameNativeLocator(source, ref) {
    const left = source && source.nativeRef && source.nativeRef.symbol;
    const right = ref && ref.symbol;
    if (!left || !right || String(source.name || "") !== String(right.name || "")) return false;
    const ids = ["output", "NumID"];
    let compared = false;
    for (const key of ids) {
      const a = left[key];
      const b = right[key];
      if (a === undefined || a === null || String(a) === ""
          || b === undefined || b === null || String(b) === "") continue;
      if (String(a) !== String(b)) return false;
      compared = true;
    }
    return compared;
  }

  // Bind once at the workspace boundary. Explicit clipboard copies share a
  // source template without consuming it; every other Tag consumes at most one.
  function bindSourceTags(tokens, sourceTokens, projectRule) {
    const sources = sourceOccurrences(sourceTokens, projectRule).filter((token) => (
      token && token.t === "tag" && !isNewline(token, projectRule) && token.nativeRef
    ));
    const targets = canonicalize(tokens);
    const targetCounts = Object.create(null);
    const sourceCounts = Object.create(null);
    const targetSeen = Object.create(null);
    for (const token of targets) {
      if (token && token.t === "tag" && !isNewline(token, projectRule)) {
        targetCounts[token.canonicalKey] = (targetCounts[token.canonicalKey] || 0) + 1;
      }
    }
    for (const token of sources) sourceCounts[token.canonicalKey] = (sourceCounts[token.canonicalKey] || 0) + 1;
    // 2026-12-14 consensus (memoQ semantics): numbers only mark "same content",
    // never a consumable occurrence. Resolution is purely by explicit evidence
    // (nativeRef / ordinal groups); nothing blocks on prior consumption.
    return targets.map((original) => {
      const token = original;
      if (!token || token.t !== "tag" || isNewline(token, projectRule)) return token;
      const semanticOccurrence = targetSeen[token.canonicalKey] || 0;
      targetSeen[token.canonicalKey] = semanticOccurrence + 1;
      const ref = token.nativeRef;
      let source = null;
      let isCopy = false;
      if (ref && ref.copyOfSource === true && ref.symbol) {
        const matches = sources.filter((candidate) => (
          (ref.sourceIndex === undefined || candidate.nativeRef.sourceIndex === ref.sourceIndex)
          && nativeKey(candidate.nativeRef.symbol) === nativeKey(ref.symbol)
        ));
        if (matches.length === 1) { source = matches[0]; isCopy = true; }
      }
      const candidates = sources.filter((candidate) => (
        candidate.canonicalKey === token.canonicalKey
        || (candidate.name === token.name && candidate.display === token.display)
      ));
      if (!source && ref) {
        const key = nativeKey(ref.symbol);
        const indexed = Number.isInteger(ref.sourceIndex) ? candidates.filter((candidate) => (
          candidate.nativeRef.sourceIndex === ref.sourceIndex
          && (ref.occurrence === undefined || candidate.nativeRef.occurrence === ref.occurrence)
          && nativeKey(candidate.nativeRef.symbol) === key
        )) : [];
        if (indexed.length === 1) source = indexed[0];
        const occurrenceMatches = Number.isInteger(ref.occurrence) ? candidates.filter((candidate) => (
          candidate.nativeRef.occurrence === ref.occurrence
          && nativeKey(candidate.nativeRef.symbol) === key
        )) : [];
        if (!source && occurrenceMatches.length === 1) source = occurrenceMatches[0];
        const exact = candidates.filter((candidate) => nativeKey(candidate.nativeRef.symbol) === key);
        if (!source && exact.length === 1) source = exact[0];
        if (!source) {
          const nativeMatches = sources.filter((candidate) => sameNativeLocator(candidate, ref));
          if (nativeMatches.length === 1) source = nativeMatches[0];
        }
      }
      if (!source && !isCopy) {
        const legacyValues = legacyAttributeValues(token);
        if (legacyValues !== null) {
          const legacyMatches = sources.filter((candidate) => (
            String(candidate.name || "") === String(token.name || "")
            && sourceAttributeValues(candidate) === legacyValues
          ));
          if (legacyMatches.length === 1) source = legacyMatches[0];
        }
      }
      if (!source && !isCopy && targetCounts[token.canonicalKey] > 0
          && targetCounts[token.canonicalKey] === sourceCounts[token.canonicalKey]) {
        const group = sources.filter((candidate) => candidate.canonicalKey === token.canonicalKey);
        source = group[semanticOccurrence] || null;
      }
      if (!source && !isCopy && candidates.length === 1) source = candidates[0];
      if (!source) {
        const uniformKind = candidates.length > 0
          && candidates.every((candidate) => candidate.canonicalKey === candidates[0].canonicalKey);
        if (token.name && uniformKind) {
          // Kind-level binding (2026-12-14 consensus): the Tag belongs to one
          // unambiguous kind the source contains. Numbers only mark "same
          // content", so any Tag of that kind — with or without occurrence
          // evidence, even a stale ref — writes with the canonical kind
          // identity and claims no occurrence; repeats and shortfalls are
          // legal and never block writeback.
          const kind = candidates[0];
          const bound = canonicalToken(Object.assign({}, token, {
            name: kind.name, display: kind.display, displayText: kind.display,
            tagType: kind.tagType, attrs: kind.attrs, raw: kind.raw,
            nativeRef: Object.assign({}, kind.nativeRef, { copyOfSource: true }),
          }));
          delete bound.nativeError;
          return bound;
        }
        if (token.attrs) {
          // Foreign Tag: the source does not contain an unambiguous kind for
          // it. memoQ writes it as its own identity; QA flags it. Stale ref
          // evidence is dropped — it must not block a writable Tag.
          const foreign = Object.assign({}, token);
          delete foreign.nativeError;
          delete foreign.nativeRef;
          return foreign;
        }
        token.nativeError = ref
          ? (candidates.length
            ? "Tag 与原文 occurrence 存在歧义，已拒绝写回"
            : "原文中找不到对应的 Tag occurrence，已拒绝写回")
          : "Tag 缺少可写回的元数据，已拒绝写回";
        delete token.nativeRef;
        return token;
      }
      const bound = canonicalToken(Object.assign({}, token, {
        name: source.name, display: source.display, displayText: source.display,
        tagType: source.tagType, attrs: source.attrs, raw: source.raw,
        nativeRef: Object.assign({}, source.nativeRef, isCopy ? { copyOfSource: true } : {}),
      }));
      delete bound.nativeError;
      return bound;
    });
  }

  function symbolTokens(symbols) {
    const tokens = [];
    for (const symbol of (Array.isArray(symbols) ? symbols : [])) {
      if (!symbol || Number(symbol.type) !== 2) continue;
      const name = String(symbol.name || "");
      const rawDisplay = symbol.display && typeof symbol.display === "object"
        ? symbol.display.text : symbol.display;
      const display = String(rawDisplay == null ? "" : rawDisplay);
      // Every native Tag participates in strict readback once the workspace has
      // bound it, including mq:ch and project-defined newline Tags.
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
    return tokens;
  }

  function verifySymbols(tokens, symbols, options) {
    const projectRule = options && options.isProjectNewline;
    const expected = canonicalize(tokens).filter((token) => (
      token && token.t === "tag" && (!isNewline(token, projectRule) || token.nativeRef || token.nativeError)
    ));
    let actual = symbolTokens(symbols);
    // Legacy callers still pass unbound t:newline separators. Keep their old
    // comparison shape; bound write plans verify every native newline as a Tag.
    if (!expected.some((token) => isNewline(token, projectRule))) {
      actual = actual.filter((token) => !isNewline(token, projectRule));
    }
    if (expected.length !== actual.length) return { ok: false, err: "Tag 数量或顺序不一致" };
    for (let i = 0; i < expected.length; i += 1) {
      const want = expected[i];
      const got = actual[i];
      if (want.nativeError) return { ok: false, err: want.nativeError };
      if (!want.nativeRef) {
        // Foreign Tag (2026-12-14 consensus): the server stores it under its own
        // identity; numbers remain server-authority, kind/attrs must round-trip.
        if (want.canonicalKey !== got.canonicalKey) {
          return { ok: false, err: "Tag 编号、属性或 occurrence 与服务端不一致" };
        }
        continue;
      }
      let nativeEqual = nativeKey(want.nativeRef.symbol) === nativeKey(got.nativeRef.symbol);
      if (!nativeEqual && options && options.allowMissingNativeIds) {
        // Direct row API responses omit output/NumID on the real memoQ route.
        // Ignore only fields absent from that response; order, canonical
        // identity, every supplied ID and complete native attrs remain strict.
        const wantKey = JSON.parse(nativeKey(want.nativeRef.symbol));
        const gotKey = JSON.parse(nativeKey(got.nativeRef.symbol));
        for (const index of [1, 2]) if (gotKey[index] === "") wantKey[index] = "";
        nativeEqual = JSON.stringify(wantKey) === JSON.stringify(gotKey);
      }
      if (!nativeEqual && !(options && options.allowMissingNativeIds)) {
        // Weak snapshot writeback: the Tag is bound to its unique source
        // occurrence but output/NumID have not loaded yet. The server response
        // is authoritative when it returns the same semantic identity with
        // IDs filled in; a response that omits expected IDs is still rejected.
        const wantKey = JSON.parse(nativeKey(want.nativeRef.symbol));
        const gotKey = JSON.parse(nativeKey(got.nativeRef.symbol));
        if (wantKey[1] === "" && wantKey[2] === ""
            && (gotKey[1] !== "" || gotKey[2] !== "")) {
          for (const index of [1, 2]) wantKey[index] = gotKey[index];
          nativeEqual = JSON.stringify(wantKey) === JSON.stringify(gotKey);
        }
      }
      if (want.canonicalKey !== got.canonicalKey || !nativeEqual) {
        return { ok: false, err: "Tag 编号、属性或 occurrence 与服务端不一致" };
      }
      // 2026-12-14 consensus: repeating the same occurrence is legal (numbers
      // only mark "same content"), so no duplicate-consumption check remains.
    }
    return { ok: true };
  }

  function keys(tokens) {
    return canonicalize(tokens)
      .filter((token) => token && token.t === "tag")
      .filter((token) => !isNewline(token))
      .map((token) => token.canonicalKey)
      .sort();
  }

  function symbolKeys(symbols) {
    return symbolTokens(symbols).filter((token) => !isNewline(token))
      .map((token) => token.canonicalKey).sort();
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
    suggestRuleLabel,
    canonicalToken,
    canonicalize,
    canonicalizeForQa,
    sourceAttributes,
    sourceType,
    nativeKey,
    hasWritableNativeRef,
    sourceOccurrences,
    copyToken,
    bindSourceTags,
    symbolTokens,
    verifySymbols,
    keys,
    symbolKeys,
    signature,
    visualKey,
  };
})();
