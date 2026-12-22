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

export function query(root, selector) {
  try { return root && root.querySelector ? root.querySelector(selector) : null; } catch (_) { return null; }
}

export function queryAll(root, selector) {
  try { return root && root.querySelectorAll ? root.querySelectorAll(selector) : []; } catch (_) { return []; }
}

export function findView(pmEl) {
  const host = pmEl && pmEl.parentElement;
  if (!host) return null;
  const fk = reactFiberKey(host);
  if (!fk) return null;
  const looks = (v) => v && typeof v === "object" && typeof v.dispatch === "function"
    && v.state && v.state.doc && typeof v.state.doc.textBetween === "function";
  let budget = 400;
  let f = host[fk], depth = 0;
  while (f && depth < 50 && budget-- > 0) {
    let h = f.memoizedState, hi = 0;
    while (h && hi < 40 && budget-- > 0) {
      try { if (looks(h.memoizedState) && h.memoizedState.dom === pmEl) return h.memoizedState; } catch (_) {}
      h = h.next; hi++;
    }
    const sn = f.stateNode;
    if (sn && typeof sn === "object") {
      for (const k in sn) {
        if (budget-- <= 0) break;
        try { if (looks(sn[k]) && sn[k].dom === pmEl) return sn[k]; } catch (_) {}
      }
    }
    const props = f.memoizedProps || {};
    for (const k in props) {
      if (budget-- <= 0) break;
      try { if (looks(props[k]) && props[k].dom === pmEl) return props[k]; } catch (_) {}
    }
    f = f.return; depth++;
  }
  return null;
}

export function activeProseMirror(selector, selection, activeElement) {
  let pm = null;
  try {
    const node = selection && selection.anchorNode && selection.anchorNode.parentElement;
    pm = node && typeof node.closest === "function" ? node.closest(selector) : null;
    if (!pm && activeElement && typeof activeElement.closest === "function") pm = activeElement.closest(selector);
  } catch (_) { pm = null; }
  return pm || null;
}

export function viewRow(dom) {
  try { return dom && dom.closest ? dom.closest(".translation-row") : null; } catch (_) { return null; }
}

window.__mdAdapterDom = { reactFiberKey, isReactFiberKey, proseMirrorSelector, queryProseMirror, closestProseMirror, query, queryAll, findView, activeProseMirror, viewRow };
