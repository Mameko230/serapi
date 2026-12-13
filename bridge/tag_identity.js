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
    const attrs = token && token.attrs ? token.attrs : {};
    const name = String(attrs.name || token.name || '');
    const display = displayOf(token);
    const raw = token && token.raw;
    const ref = token && token.nativeRef;
    const sources = Array.isArray(sourceTags) ? sourceTags : [];
    const available = (index) => !used[index] && String((sources[index] || {}).type) === '2';
    const finish = (index) => {
      if (index < 0 || !available(index)) return null;
      const source = sources[index];
      const refSymbol = ref && ref.symbol;
      const out = JSON.parse(JSON.stringify(source));
      // Some row-cache symbols omit output although the source PM node carries
      // it. The bound nativeRef is authoritative and is verified on readback.
      if (refSymbol && (out.output === undefined || out.output === null || String(out.output) === '')
          && refSymbol.output !== undefined) out.output = refSymbol.output;
      used[index] = true;
      return out;
    };
    if (ref && ref.symbol) {
      const hinted = Number(ref.sourceIndex);
      const ordinaryIndexes = [];
      for (let i = 0; i < sources.length; i += 1) {
        const source = sources[i] || {};
        const display = source.display && typeof source.display === 'object' ? source.display.text : source.display;
        if (String(source.type) === '2' && String(source.name || '') !== 'mq:ch' && String(display || '') !== 'br') {
          ordinaryIndexes.push(i);
        }
      }
      const hintedIndex = ordinaryIndexes[hinted];
      if (Number.isInteger(hinted) && hinted >= 0 && hintedIndex !== undefined
          && available(hintedIndex) && sameNativeSymbol(ref.symbol, sources[hintedIndex])) return finish(hintedIndex);
      const matches = [];
      for (let i = 0; i < sources.length; i += 1) {
        if (available(i) && sameNativeSymbol(ref.symbol, sources[i])) matches.push(i);
      }
      if (matches.length === 1) return finish(matches[0]);
      return null;
    }
    if (raw && typeof raw === 'object') {
      const exact = [];
      for (let i = 0; i < sources.length; i += 1) {
        if (available(i) && JSON.stringify(sources[i]) === JSON.stringify(raw)) exact.push(i);
      }
      if (exact.length === 1) return finish(exact[0]);
    }
    // Legacy data without nativeRef is recoverable only when the semantic
    // candidate is unique. Repeated lookalikes must not be guessed again here.
    const candidates = [];
    for (let i = 0; i < sources.length; i += 1) {
      if (!available(i)) continue;
      const source = sources[i] || {};
      if (String(source.name || '') !== name) continue;
      const sourceDisplay = source.display && typeof source.display === 'object'
        ? source.display.text : source.display;
      if (String(sourceDisplay || '') === display) candidates.push(i);
    }
    return candidates.length === 1 ? finish(candidates[0]) : null;
  }

window.__mdTagIdentity = { sourceTagFor, displayOf, sameNativeSymbol };
