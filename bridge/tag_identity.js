/* Canonical source-Tag lookup for target token writeback. ESM source module. */
export function displayOf(token) {
    const attrs = token && token.attrs && typeof token.attrs === 'object' ? token.attrs : {};
    const raw = attrs.displayText || token.displayText || token.display || token.label || '';
    return typeof raw === 'object' ? String(raw.text == null ? '' : raw.text) : String(raw == null ? '' : raw);
  }

function sameNativeSymbol(left, right) {
    const a = left && typeof left === 'object' ? left : {};
    const b = right && typeof right === 'object' ? right : {};
    const displayA = a.display && typeof a.display === 'object' ? a.display.text : a.display;
    const displayB = b.display && typeof b.display === 'object' ? b.display.text : b.display;
    if (String(a.name || '') !== String(b.name || '') || String(displayA || '') !== String(displayB || '')) return false;
    if (Number(a.type) !== Number(b.type) || Number(a.inlineTagType || a.tagType || 0) !== Number(b.inlineTagType || b.tagType || 0)) return false;
    if (a.output !== undefined && a.output !== null && String(a.output) !== ''
        && b.output !== undefined && b.output !== null && String(b.output) !== ''
        && String(a.output) !== String(b.output)) return false;
    if (a.NumID !== undefined && b.NumID !== undefined && String(a.NumID) !== String(b.NumID)) return false;
    const canonicalAttrs = (symbol) => {
      const source = Array.isArray(symbol.attributes) ? symbol.attributes : [];
      return source.map((attr) => {
        const value = attr && attr.value;
        return [
          String(attr && attr.name || ''), attr && attr.type === undefined ? 1 : attr.type,
          String(value === undefined || value === null ? '' : value),
        ];
      }).sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
    };
    return JSON.stringify(canonicalAttrs(a)) === JSON.stringify(canonicalAttrs(b));
  }

export function sourceTagFor(token, sourceTags, sourceUsed) {
    const used = sourceUsed || {};
    const ref = token && token.nativeRef;
    const isCopy = !!(ref && ref.copyOfSource === true);
    const sources = Array.isArray(sourceTags) ? sourceTags : [];
    // 2026-12-14 consensus (memoQ semantics): numbers only mark "same content";
    // repeating one occurrence is legal, so consumption never blocks resolution.
    const available = (index) => String((sources[index] || {}).type) === '2';
    const finish = (index) => {
      if (index < 0 || !available(index)) return null;
      const source = sources[index];
      const refSymbol = ref && ref.symbol;
      const out = JSON.parse(JSON.stringify(source));
      if (refSymbol && (out.output === undefined || out.output === null || String(out.output) === '')
          && refSymbol.output !== undefined) out.output = refSymbol.output;
      if (!isCopy) used[index] = true;
      return out;
    };
    if (ref && ref.symbol) {
      // New write plans use one zero-based coordinate across every native Tag,
      // including project newlines. Never reinterpret that index by display.
      const hinted = Number(ref.sourceIndex);
      if (Number.isInteger(hinted) && hinted >= 0 && hinted < sources.length
          && available(hinted) && sameNativeSymbol(ref.symbol, sources[hinted])) return finish(hinted);
      if (!isCopy) {
        // Compatibility for pre-ADR runtime refs whose sourceIndex counted only
        // ordinary Tags. Full native identity must still match at that index.
        const ordinaryIndexes = [];
        for (let i = 0; i < sources.length; i += 1) {
          if (String((sources[i] || {}).type) === '2' && String((sources[i] || {}).name || '') !== 'mq:ch') {
            ordinaryIndexes.push(i);
          }
        }
        const legacyIndex = ordinaryIndexes[hinted];
        if (legacyIndex !== undefined && available(legacyIndex)
            && sameNativeSymbol(ref.symbol, sources[legacyIndex])) return finish(legacyIndex);
      }
      const matches = [];
      for (let i = 0; i < sources.length; i += 1) {
        if (available(i) && sameNativeSymbol(ref.symbol, sources[i])) matches.push(i);
      }
      if (matches.length === 1) return finish(matches[0]);
      if (matches.length > 1) {
        // E287（业务文档 705 段事故）：弱编号同名同号时（memoQ 编号只标
        // 「相同内容」）occurrence 层面不可区分，而 ref.symbol 已证明内容
        // 一致——任一匹配写回等价，硬拒绝会让 Enter 产生的副本永远写不回
        // （2026-12-14 共识：重复 occurrence 合法、一律不阻塞）。优先未消费
        // 的自然顺序；全部已消费时重复最后一处（与写计划 extraTemplate
        // 取末位模板的约定一致）。
        const fresh = matches.find((i) => !used[i]);
        return finish(fresh !== undefined ? fresh : matches[matches.length - 1]);
      }
      return null;
    }
    // The workspace write plan is the only identity authority. Raw/name/display
    // are presentation evidence, never permission to allocate a source Tag here.
    return null;
  }

  // 2026-12-14 consensus: a target Tag whose kind the source does not contain
  // is written as its own identity (memoQ accepts it; QA flags it). It never
  // consumes a source Tag. Returns null when the token cannot form a native
  // structure (no name/attrs) or carries provenance (nativeRef), which the
  // workspace must have resolved already.
  export function foreignSymbolFor(token) {
    if (!token || token.t !== 'tag' || token.nativeRef || token.nativeError) return null;
    const attrs = token.attrs && typeof token.attrs === 'object' ? token.attrs : {};
    const name = String(token.name || attrs.name || '');
    if (!name) return null;
    const attributes = Array.isArray(attrs.attributes) ? attrs.attributes
      : (Array.isArray(token.attributes) ? token.attributes
        : (token.raw && Array.isArray(token.raw.attributes) ? token.raw.attributes : []));
    const rawDisplay = attrs.displayText !== undefined ? attrs.displayText
      : (token.display !== undefined ? token.display
        : (token.raw && token.raw.display !== undefined ? token.raw.display : ''));
    const displayText = typeof rawDisplay === 'object' ? String(rawDisplay.text == null ? '' : rawDisplay.text) : String(rawDisplay == null ? '' : rawDisplay);
    if (!attributes.length && !displayText.trim()) return null;
    const inline = Number(attrs.inlineTagType !== undefined ? attrs.inlineTagType
      : (token.raw && token.raw.inlineTagType !== undefined ? token.raw.inlineTagType : 2));
    const symbol = {
      type: 2,
      tagType: inline,
      inlineTagType: inline,
      name,
      display: { isSpecial: true, text: displayText },
      attributes: JSON.parse(JSON.stringify(attributes)),
    };
    const output = attrs.output !== undefined ? attrs.output
      : (token.raw && token.raw.output !== undefined ? token.raw.output : undefined);
    if (output !== undefined && output !== null && String(output) !== '') symbol.output = output;
    return symbol;
  }

window.__mdTagIdentity = { sourceTagFor, displayOf, sameNativeSymbol, foreignSymbolFor };
