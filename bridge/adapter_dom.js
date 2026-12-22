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
  let budget = 4000;
  let f = host[fk], depth = 0;
  while (f && depth < 60 && budget-- > 0) {
    let h = f.memoizedState, hi = 0;
    while (h && hi < 80 && budget-- > 0) {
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

export function anyView(pmElements) {
  let fallback = null;
  for (const pm of pmElements || []) {
    const v = findView(pm);
    if (v && v.state.doc.attrs.segmentType === "target") {
      if (!v.state.doc.attrs.locked) return v;
      if (!fallback) fallback = v;
    }
  }
  return fallback;
}

export function viewAttrs(view) {
  try {
    const a = view.state.doc.attrs || {};
    return { rowId: a.rowId, locked: !!a.locked, segmentType: String(a.segmentType || "") };
  } catch (_) { return { rowId: undefined, locked: false, segmentType: "" }; }
}

export function viewTokens(view) {
  const doc = view.state.doc, tokens = [];
  doc.forEach((node) => {
    if (node.isText) {
      tokens.push({ t: "text", v: node.text, marks: node.marks.map((m) => m.type.name) });
    } else if (node.type.name === "tag") {
      tokens.push({ t: "tag", name: node.attrs.name || "", display: node.attrs.displayText || "",
        tagType: node.attrs.type || "", attrs: node.attrs });
    }
  });
  return tokens;
}

function viewAttrsMap(attrs) {
  const out = JSON.parse(JSON.stringify(attrs || {}));
  if (Array.isArray(out.attributes)) {
    const keyed = {};
    for (const attr of out.attributes) {
      const name = String(attr && attr.name || "");
      if (name) keyed[name] = attr;
    }
    out.attributes = keyed;
  }
  return out;
}

// Normalized write command: only adapter knows ProseMirror schema/tr/dispatch.
export function writeView(view, tokens, sourceNewlineAttrs) {
  const schema = view.state.schema;
  let brAttrs = null;
  view.state.doc.forEach((node) => {
    if (!brAttrs && node.type.name === "tag" && node.attrs.name === "mq:ch") brAttrs = JSON.parse(JSON.stringify(node.attrs));
  });
  const sourceAttrs = Array.isArray(sourceNewlineAttrs) ? sourceNewlineAttrs : [];
  let newlineCursor = 0;
  const nodes = [];
  for (const tk of tokens || []) {
    if (tk.t === "text") {
      const mk = (tk.marks || []).map((n) => schema.marks[n]).filter(Boolean);
      nodes.push(schema.text(tk.v, mk.length ? mk : undefined));
    } else if (tk.t === "tag") {
      if (!tk.attrs) return { ok: false, err: "tag attrs missing" };
      const tagAttrs = viewAttrsMap(tk.attrs);
      // memoQ tag node toDOM renders [span, attrs.output]; null/undefined output
      // makes DOMSerializer.renderSpec dereference null during dispatch.
      if (tagAttrs.output === undefined || tagAttrs.output === null) tagAttrs.output = "";
      nodes.push(schema.nodes.tag.create(tagAttrs));
    } else if (tk.t === "newline") {
      let attrs = null;
      if (sourceAttrs.length) attrs = sourceAttrs[Math.min(newlineCursor, sourceAttrs.length - 1)];
      else if (brAttrs) attrs = brAttrs;
      newlineCursor += 1;
      if (attrs) { nodes.push(schema.nodes.tag.create(viewAttrsMap(attrs))); continue; }
      nodes.push(schema.nodes.tag.create({ type: "inline-self-closed", name: "mq:ch", output: "",
        isSpecial: true, displayText: "br", attributes: { val: { type: 1, value: "\r\n", name: "val" } } }));
    }
  }
  view.dispatch(view.state.tr.replaceWith(0, view.state.doc.content.size, nodes));
  return { ok: true };
}

export function openFindReplaceShortcut(doc, win) {
  let el = null;
  try {
    const active = doc && doc.activeElement;
    if (active && closestProseMirror(active)) el = active;
  } catch (_) {}
  if (!el) el = queryProseMirror(doc);
  if (!el) el = doc && doc.body;
  const init = { key: "f", code: "KeyF", keyCode: 70, which: 70,
    ctrlKey: true, bubbles: true, cancelable: true, composed: true };
  for (const type of ["keydown", "keypress", "keyup"]) {
    try { el.dispatchEvent(new win.KeyboardEvent(type, init)); } catch (_) {}
  }
  return !!el;
}

window.__mdAdapterDom = { reactFiberKey, isReactFiberKey, proseMirrorSelector, queryProseMirror, closestProseMirror, query, queryAll,
  findView, activeProseMirror, viewRow, anyView, viewAttrs, viewTokens, writeView, openFindReplaceShortcut };
