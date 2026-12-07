/* Canonical source-Tag lookup for target token writeback. Pure module. */
(function () {
  if (window.__mdTagIdentity) return;

  function displayOf(token) {
    const attrs = token && token.attrs && typeof token.attrs === 'object' ? token.attrs : {};
    const raw = attrs.displayText || token.displayText || token.display || token.label || '';
    return typeof raw === 'object' ? String(raw.text == null ? '' : raw.text) : String(raw == null ? '' : raw);
  }

  function sourceTagFor(token, sourceTags, sourceUsed) {
    const used = sourceUsed || {};
    const attrs = token && token.attrs ? token.attrs : {};
    const name = String(attrs.name || token.name || '');
    const display = displayOf(token);
    const raw = token && token.raw;
    let fallbackIndex = -1;
    for (let i = 0; i < (sourceTags || []).length; i += 1) {
      if (used[i]) continue;
      const source = sourceTags[i] || {};
      if (String(source.name || '') !== name || String(source.type) !== '2') continue;
      const sourceDisplay = source.display && typeof source.display === 'object'
        ? source.display.text : source.display;
      if (raw && JSON.stringify(source) === JSON.stringify(raw)) {
        used[i] = true;
        return source;
      }
      // F9/TM can hydrate a Tag with a different raw shape (extra cache field,
      // NumID order). Reuse the canonical source symbol by visible value;
      // otherwise PUT writes a bare .rxt with no output/attributes.
      if (fallbackIndex < 0 && display && sourceDisplay
          && String(sourceDisplay) === String(display)) {
        fallbackIndex = i;
      } else if (fallbackIndex < 0 && !display) {
        fallbackIndex = i;
      }
    }
    if (fallbackIndex >= 0) {
      used[fallbackIndex] = true;
      return sourceTags[fallbackIndex];
    }
    return null;
  }

  window.__mdTagIdentity = { sourceTagFor, displayOf };
})();
