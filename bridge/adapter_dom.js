/* ADR-0025 DOM/private implementation adapter boundary.
   This is the only module allowed to know memoQ's React/ProseMirror DOM. */
export function reactFiberKey(host) {
  try {
    return Object.keys(host || {}).filter(function (k) { return k.indexOf("__reactFiber$") === 0; })[0] || null;
  } catch (_) { return null; }
}

export function isReactFiberKey(key) {
  return String(key || "").indexOf("__reactFiber$") === 0;
}

export function proseMirrorSelector(page) {
  return (page && page.proseMirror) || "div.ProseMirror";
}

export function queryProseMirror(root) {
  try { return root && root.querySelector ? root.querySelector("div.ProseMirror") : null; } catch (_) { return null; }
}

export function closestProseMirror(el) {
  try { return !!(el && typeof el.closest === "function" && el.closest("div.ProseMirror")); } catch (_) { return false; }
}

window.__mdAdapterDom = { reactFiberKey, isReactFiberKey, proseMirrorSelector, queryProseMirror, closestProseMirror };
