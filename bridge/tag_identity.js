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
    const available = (index) => (isCopy || !used[index]) && String((sources[index] || {}).type) === '2';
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
      return null;
    }
    // The workspace write plan is the only identity authority. Raw/name/display
    // are presentation evidence, never permission to allocate a source Tag here.
    return null;
  }

window.__mdTagIdentity = { sourceTagFor, displayOf, sameNativeSymbol };
