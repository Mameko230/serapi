/* Target caret measurement and cross-visual-line navigation. */
(function () {
  if (window.SerapiTargetCaret) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    let visualCaretHint = null;
    let pendingPointerCaret = null;

    function clearVisualCaretHint() {
      visualCaretHint = null;
    }

    function hintedVisualCaret(selection) {
      if (!visualCaretHint || !selection || !selection.rangeCount || selection.isCollapsed === false) return null;
      const range = selection.getRangeAt(0);
      const hintRange = visualCaretHint.range;
      if (!hintRange || range.startContainer !== hintRange.startContainer
          || range.startOffset !== hintRange.startOffset) return null;
      return visualCaretHint;
    }

    function rememberVisualCaret(target, line, x) {
      const selection = window.getSelection && window.getSelection();
      if (!target || !selection || !selection.rangeCount) {
        clearVisualCaretHint();
        return;
      }
      visualCaretHint = {
        target,
        line,
        x: Number.isFinite(x) ? x : null,
        range: selection.getRangeAt(0).cloneRange(),
      };
    }

    function applyPointerCaret() {
      const payload = pendingPointerCaret;
      pendingPointerCaret = null;
      if (!payload) return;
      const selection = window.getSelection && window.getSelection();
      if (!selection || !selection.rangeCount || selection.isCollapsed === false) return;
      const range = selection.getRangeAt(0);
      if (!payload.target.contains(range.startContainer)) return;
      const { lineTops } = targetVisualLineLayout(payload.target);
      if (!lineTops.length) return;
      let line = 0;
      let best = Infinity;
      for (let i = 0; i < lineTops.length; i += 1) {
        const distance = Math.abs(lineTops[i] - payload.y);
        if (distance < best) { best = distance; line = i; }
      }
      rememberVisualCaret(payload.target, line, payload.x);
    }

    function applyHomeVisualCaret(target) {
      const selection = window.getSelection && window.getSelection();
      if (!target || !selection || !selection.rangeCount || selection.isCollapsed === false) return;
      const range = selection.getRangeAt(0);
      if (!target.contains(range.startContainer)) return;
      const { lineTops } = targetVisualLineLayout(target);
      if (!lineTops.length) return;
      let lineRect = range.getBoundingClientRect();
      let x = lineRect && Number.isFinite(lineRect.left) ? lineRect.left : null;
      const node = range.startContainer;
      if (node && node.nodeType === 3 && range.startOffset < node.nodeValue.length) {
        try {
          const probe = document.createRange();
          probe.setStart(node, range.startOffset);
          probe.setEnd(node, range.startOffset + 1);
          const rect = probe.getBoundingClientRect();
          if (rect && (rect.width || rect.height)) { lineRect = rect; x = rect.left; }
        } catch (_) {}
      }
      if (!lineRect) return;
      let line = 0;
      let best = Infinity;
      for (let i = 0; i < lineTops.length; i += 1) {
        const distance = Math.abs(lineTops[i] - lineRect.top);
        if (distance < best) { best = distance; line = i; }
      }
      rememberVisualCaret(target, line, x);
    }

    if (document && typeof document.addEventListener === "function") {
      document.addEventListener("pointerdown", (event) => {
        clearVisualCaretHint();
        const target = event.target && event.target.closest
          ? event.target.closest(".b-target-editor .b-target-line") : null;
        pendingPointerCaret = target
          ? { target, x: event.clientX, y: event.clientY } : null;
      }, true);
      document.addEventListener("pointerup", () => {
        if (pendingPointerCaret) setTimeout(applyPointerCaret, 0);
      }, true);
      document.addEventListener("pointercancel", () => { pendingPointerCaret = null; }, true);
      document.addEventListener("keydown", (event) => {
        const arrow = event.key === "ArrowUp" || event.key === "ArrowDown";
        if (arrow && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) return;
        clearVisualCaretHint();
        if (event.key === "Home" && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const selection = window.getSelection && window.getSelection();
          const target = deps.targetElementOf(event.target)
            || deps.targetElementOf(selection && selection.anchorNode);
          if (target) setTimeout(() => applyHomeVisualCaret(target), 0);
        }
      }, true);
      document.addEventListener("input", clearVisualCaretHint, true);
      document.addEventListener("beforeinput", clearVisualCaretHint, true);
    }
    if (window && typeof window.addEventListener === "function") {
      window.addEventListener("resize", clearVisualCaretHint, true);
    }

function caretTextNodes(el) {
  const nodes = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (parent && parent.closest(".tag-pill")) return NodeFilter.FILTER_REJECT;
      return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  while (walker.nextNode()) nodes.push(walker.currentNode);
  return nodes;
}

function caretTextOffset(el) {
  const selection = window.getSelection && window.getSelection();
  if (!selection || !selection.rangeCount) return 0;
  const range = selection.getRangeAt(0);
  if (!el.contains(range.startContainer)) return 0;
  const probe = document.createRange();
  try {
    probe.selectNodeContents(el);
    probe.setEnd(range.startContainer, range.startOffset);
    return probe.toString().length;
  } catch (_) { return 0; }
}

// Callers measure caret offsets with Range.toString().length (editor-render's
// preserveCaret via caretTextOffset, and app.js tmReturnCaretState) — that
// string includes the text of non-editable Tag pills. placeCaretInTarget used
// to walk only non-pill text nodes, so a line with an inline Tag pill before
// the caret restored the caret too far right (usually the line end) after any
// legitimate repaint. Walk the line's full text (pill labels included) so the
// measured offset maps back to the same visual position, snapping a point that
// falls inside a pill label onto the nearest pill boundary.
function locateFullTextOffset(el, offset) {
  if (!el || !el.childNodes) return null;
  let remaining = Math.max(0, Number(offset) || 0);
  let lastText = null;
  let boundary = null;
  let result = null;
  const walk = (parent) => {
    const children = Array.from(parent.childNodes || []);
    for (let i = 0; i < children.length && !result; i += 1) {
      const child = children[i];
      if (child.nodeType === 3) {
        const len = String(child.nodeValue || "").length;
        if (remaining <= len) { result = { node: child, offset: remaining }; return; }
        remaining -= len;
        lastText = { node: child, offset: len };
        boundary = null;
        continue;
      }
      if (child.nodeType !== 1) continue;
      if (child.classList && child.classList.contains("tag-pill")) {
        if (remaining <= 0) { result = boundary || lastText || { node: parent, offset: i }; return; }
        const pillLen = String(child.textContent || "").length;
        if (remaining < pillLen) {
          if (remaining < pillLen / 2) { result = boundary || lastText || { node: parent, offset: i }; return; }
          // Snap to the far side of the pill; the following node (or the
          // pending boundary when the pill is last) receives offset 0.
          remaining = 0;
          boundary = { node: parent, offset: i + 1 };
          lastText = null;
          continue;
        }
        remaining -= pillLen;
        // We are past this pill now: the text before it is no longer adjacent.
        lastText = null;
        if (remaining === 0) boundary = { node: parent, offset: i + 1 };
        continue;
      }
      walk(child);
    }
  };
  walk(el);
  if (result) return result;
  if (remaining === 0 && boundary) return boundary;
  return lastText;
}

function placeCaretInTarget(el, offset) {
  if (!el) return;
  const located = locateFullTextOffset(el, offset);
  if (located) {
    const range = document.createRange();
    try {
      range.setStart(located.node, located.offset);
      range.collapse(true);
      installTargetCaret(el, range);
      return;
    } catch (_) {}
  }
  const nodes = caretTextNodes(el);
  let left = Math.max(0, Number(offset) || 0);
  let node = nodes[nodes.length - 1] || null;
  let local = node ? node.nodeValue.length : 0;
  for (const candidate of nodes) {
    if (left <= candidate.nodeValue.length) { node = candidate; local = left; break; }
    left -= candidate.nodeValue.length;
  }
  const range = document.createRange();
  if (node) {
    range.setStart(node, Math.max(0, Math.min(local, node.nodeValue.length)));
    range.collapse(true);
  } else {
    range.selectNodeContents(el);
    // A pill-only line with no resolvable text nodes: offset 0 means before the
    // first child (visual line start), not after the pill (line end).
    range.collapse(left <= 0);
  }
  installTargetCaret(el, range);
}

function installTargetCaret(el, range) {
  clearVisualCaretHint();
  // Focus before installing the range. Focusing after addRange could reset the
  // selection in Chromium, which made the caret disappear when arrowing
  // between visual rows.
  const editor = el.closest && el.closest(".b-target-editor");
  if (editor && editor !== el && typeof editor.focus === "function") editor.focus({ preventScroll: true });
  el.focus({ preventScroll: true });
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  markTargetLine(el.closest(".b-target-line") || el);
  savedTargetRange = range.cloneRange();
  // E281: target lines live in the .b-target-editor overlay, so
  // closest('.code-row') is null and the reveal never ran. Fall back to the
  // line element itself; revealCodeRow only needs its rect.
  const row = el.closest(".code-row") || el.closest(".b-target-line") || el;
  requestAnimationFrame(() => deps.revealCodeRow(row));
}

function targetVisualLineLayout(target) {
  let lineHeight = 16 * 1.3;
  let padTop = 0;
  let padBottom = 0;
  try {
    const style = getComputedStyle(target);
    lineHeight = parseFloat(style.lineHeight) || (parseFloat(style.fontSize) || 16) * 1.3;
    padTop = parseFloat(style.paddingTop) || 0;
    padBottom = parseFloat(style.paddingBottom) || 0;
  } catch (_) {}
  let lineTops = [];
  try {
    // The target cell can be stretched to the source row's height by the grid.
    // clientHeight then reports many visual lines even when the target itself
    // has only one. Measure the actual text ranges instead.
    const content = document.createRange();
    content.selectNodeContents(target);
    const items = Array.from(content.getClientRects())
      .filter((item) => item && item.width > 0 && item.height > 0)
      .sort((a, b) => a.top - b.top);
    for (const item of items) {
      const top = item.top;
      // A tag pill and the surrounding text share one visual line but have
      // different rect tops (the pill is vertically offset). Group rects by
      // line-height, not by exact top, or a single line becomes 2–3 "visual
      // lines" and ArrowDown never reaches the next row.
      if (!lineTops.length || Math.abs(top - lineTops[lineTops.length - 1]) > lineHeight * 0.55) {
        lineTops.push(top);
      }
    }
  } catch (_) { lineTops = []; }
  return { lineTops, lineHeight, padTop, padBottom };
}

function caretVisualLineInfo(target) {
  const selection = window.getSelection && window.getSelection();
  if (!target || !selection || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0).cloneRange();
  range.collapse(true);
  let rect = range.getBoundingClientRect();
  if (!rect || (!rect.height && !rect.width)) {
    const rects = range.getClientRects();
    rect = rects && rects.length ? rects[0] : null;
  }
  if (!rect) {
    // A caret placed before the first text node can have an empty rect. Probe
    // the nearest character so the visual-line test still has geometry.
    try {
      const probe = range.cloneRange();
      const node = probe.startContainer;
      if (node && node.nodeType === 3) {
        const at = probe.startOffset;
        if (at < node.nodeValue.length) probe.setEnd(node, at + 1);
        else if (at > 0) probe.setStart(node, at - 1);
      } else if (node && node.nodeType === 1) {
        const child = node.childNodes[Math.min(probe.startOffset, node.childNodes.length - 1)];
        if (child) probe.selectNodeContents(child);
      }
      rect = probe.getBoundingClientRect();
      if (!rect || (!rect.height && !rect.width)) {
        const rects = probe.getClientRects();
        rect = rects && rects.length ? rects[0] : null;
      }
    } catch (_) {}
  }
  if (!rect) return null;
  const box = target.getBoundingClientRect();
  const { lineTops, lineHeight, padTop, padBottom } = targetVisualLineLayout(target);
  let line = Math.max(0, Math.round((rect.top - box.top - padTop) / lineHeight));
  let total = Math.max(1, Math.round((target.clientHeight - padTop - padBottom) / lineHeight));
  if (lineTops.length) {
    total = lineTops.length;
    const nearest = lineTops.findIndex((top) => Math.abs(top - rect.top) <= lineHeight * 0.55);
    line = nearest >= 0 ? nearest : line;
  }
  const hinted = hintedVisualCaret(selection);
  if (hinted && hinted.target === target && Number.isInteger(hinted.line)
      && hinted.line >= 0 && hinted.line < total) {
    line = hinted.line;
  }
  return { line: Math.min(line, total - 1), total };
}

function lineFallbackViewportX(range) {
  const node = range.startContainer;
  const el = node && node.nodeType === 1 ? node : node.parentElement;
  const line = el && el.closest ? el.closest(".b-target-line") : null;
  if (!line || !line.getBoundingClientRect) return null;
  const box = line.getBoundingClientRect();
  if (!box) return null;
  let left = box.left;
  try {
    const style = getComputedStyle(line);
    left += (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.borderLeftWidth) || 0);
  } catch (_) {}
  // Element-level carets (empty rows and pill-only rows) can report a 0x0
  // rect. At offset > 0 use the preceding child's right edge; otherwise use
  // the line's content-box left so vertical movement still has a visual x.
  if (node === line && range.startOffset > 0 && line.childNodes && line.childNodes.length) {
    const previous = line.childNodes[Math.min(range.startOffset, line.childNodes.length) - 1];
    if (previous) {
      try {
        const prefix = document.createRange();
        prefix.selectNodeContents(previous);
        const rect = prefix.getBoundingClientRect();
        if (rect && (rect.width || rect.height)) return rect.right;
      } catch (_) {}
    }
  }
  return left;
}

function caretViewportX() {
  const selection = window.getSelection && window.getSelection();
  if (!selection || !selection.rangeCount) return null;
  const hinted = hintedVisualCaret(selection);
  if (hinted && Number.isFinite(hinted.x)) return hinted.x;
  const range = selection.getRangeAt(0).cloneRange();
  range.collapse(true);
  const rect = range.getBoundingClientRect();
  if (rect && (rect.height || rect.width)) return rect.left;
  return lineFallbackViewportX(range);
}

function pillFromNode(node) {
  if (!node) return null;
  const el = node.nodeType === 1 ? node : node.parentElement;
  return el && el.closest ? el.closest(".tag-pill") : null;
}

function placeCaretAtPoint(target, x, y) {
  if (!target || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  let hit = null;
  try {
    if (document.caretRangeFromPoint) {
      hit = document.caretRangeFromPoint(x, y);
    } else if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(x, y);
      if (pos && pos.offsetNode) {
        hit = document.createRange();
        hit.setStart(pos.offsetNode, pos.offset);
        hit.collapse(true);
      }
    }
  } catch (_) { hit = null; }
  if (!hit || !target.contains(hit.startContainer)) return false;
  // caretRangeFromPoint can land inside the non-editable pill label. Normalize
  // to the pill boundary so the caret is never placed inside the tag.
  const pill = pillFromNode(hit.startContainer);
  let range = hit;
  if (pill && target.contains(pill)) {
    range = document.createRange();
    const box = pill.getBoundingClientRect ? pill.getBoundingClientRect() : null;
    const left = box && Number.isFinite(box.left) ? box.left : 0;
    const right = box && Number.isFinite(box.right) ? box.right : left;
    if (x < (left + right) / 2) range.setStartBefore(pill);
    else range.setStartAfter(pill);
  }
  range.collapse(true);
  installTargetCaret(target, range);
  return true;
}

function moveVisualLine(delta, x) {
  if (delta !== 1 && delta !== -1) return false;
  const selection = window.getSelection && window.getSelection();
  const anchor = selection && selection.rangeCount ? selection.getRangeAt(0).startContainer : null;
  const target = deps.targetElementOf(document.activeElement) || deps.targetElementOf(anchor);
  if (!target) return false;
  const info = caretVisualLineInfo(target);
  if (!info || info.total <= 1) return false;
  const next = info.line + delta;
  if (next < 0 || next >= info.total) return false;
  if (!Number.isFinite(x)) return false;
  const { lineTops, lineHeight } = targetVisualLineLayout(target);
  const top = lineTops[next];
  if (!Number.isFinite(top)) return false;
  const y = top + Math.min(lineHeight / 2, 9);
  if (!placeCaretAtPoint(target, x, y)) return false;
  rememberVisualCaret(target, next, x);
  return true;
}

function targetVisualLineRect(target, lastLine) {
  if (!target) return null;
  try {
    const content = document.createRange();
    content.selectNodeContents(target);
    const rects = Array.from(content.getClientRects())
      .filter((rect) => rect && rect.width > 0 && rect.height > 0);
    if (!rects.length) return null;
    const tops = [];
    for (const rect of rects) {
      const top = Math.round(rect.top);
      if (!tops.includes(top)) tops.push(top);
    }
    tops.sort((a, b) => a - b);
    const top = lastLine ? tops[tops.length - 1] : tops[0];
    const rect = rects.find((item) => Math.abs(Math.round(item.top) - top) <= 1) || rects[0];
    return { top: rect.top, height: rect.height };
  } catch (_) { return null; }
}

function focusTargetLineAtX(lineIndex, x, atLastLine) {
  clearVisualCaretHint();
  const target = document.querySelector(`#codePane .b-target-line[data-line="${lineIndex}"]`);
  if (!target) return deps.focusTargetLine(lineIndex, !atLastLine);
  const row = target.closest(".code-row") || target;
  deps.revealCodeRow(row);
  if (Number.isFinite(x)) {
    const lineRect = targetVisualLineRect(target, atLastLine);
    const y = lineRect ? lineRect.top + Math.min(lineRect.height / 2, 9) : null;
    if (y !== null && placeCaretAtPoint(target, x, y)) {
      const layout = targetVisualLineLayout(target);
      const line = atLastLine ? Math.max(0, layout.lineTops.length - 1) : 0;
      rememberVisualCaret(target, line, x);
      return true;
    }
  }
  return deps.focusTargetLine(lineIndex, !atLastLine);
}

function moveTargetCaret(delta, x) {
  const active = deps.targetElementOf(document.activeElement) || deps.targetElementOf((window.getSelection() && window.getSelection().anchorNode));
  if (!active) return false;
  const row = active.closest(".code-row");
  if (!row) return false;
  // Paired layout: one .target-text per .code-row. Arrow keys move between
  // adjacent visual lines/rows, not inside a single contenteditable cell.
  const rows = Array.from(document.querySelectorAll("#codePane .code-row"));
  const index = rows.indexOf(row);
  // Source-only scaffold rows can sit between two editable target rows. They
  // are not navigation stops; skip them instead of treating the key as a
  // segment boundary (which made ArrowDown/Up jump a whole segment).
  let next = null;
  let nextTarget = null;
  for (let i = index + delta; i >= 0 && i < rows.length; i += delta) {
    const candidate = rows[i];
    if (!candidate || candidate.classList.contains("source-only")) continue;
    const candidateTarget = candidate.querySelector(".target-text");
    if (!candidateTarget || candidateTarget.isContentEditable === false) continue;
    next = candidate;
    nextTarget = candidateTarget;
    break;
  }
  if (!next || !nextTarget) return false;
  const target = nextTarget;
  // Cross-row movement lands on the destination visual line but keeps the
  // caret's viewport x, so a caret in the middle of a line stays in the middle.
  // Up -> last visual line; down -> first visual line.
  if (Number.isFinite(x)) {
    const line = Number(next.dataset.line) || 0;
    if (focusTargetLineAtX(line, x, delta < 0)) return true;
  }
  const offset = delta < 0 ? String(target.textContent || "").length : 0;
  placeCaretInTarget(target, offset);
  return true;
}

    return {
      nodes: caretTextNodes,
      offset: caretTextOffset,
      place: placeCaretInTarget,
      placeAtPoint: placeCaretAtPoint,
      visualLine: caretVisualLineInfo,
      viewportX: caretViewportX,
      visualRect: targetVisualLineRect,
      moveVisualLine,
      focusLineAtX: focusTargetLineAtX,
      move: moveTargetCaret,
    };
  }

  window.SerapiTargetCaret = { create };
})();
