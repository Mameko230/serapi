/* Punctuation view: modes, highlight paint, space dots and punct tip. */
(function () {
  if (window.SerapiPunctuationView) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const storage = deps.storage;
let punctMode = "weak";
let showSpaces = true;
let punctTipEnabled = true;
let perfLite = false;
let punctRaf = 0;
let punctComposing = false;
let punctTipTarget = null;
let punctTipTimer = 0;
let quoteHighlightLine = -1;

function loadPunctuationPrefs() {
  try {
    const mode = storage.getItem("serapi:punctMode");
    if (["weak", "strong", "off"].includes(mode)) punctMode = mode;
    const spaces = storage.getItem("serapi:showSpaces");
    if (spaces === "0" || spaces === "false") showSpaces = false;
    punctTipEnabled = storage.getItem("serapi:punctTip") !== "0";
  } catch (_) {}
}

function savePunctuationPrefs() {
  try {
    storage.setItem("serapi:punctMode", punctMode);
    storage.setItem("serapi:showSpaces", showSpaces ? "1" : "0");
    storage.setItem("serapi:punctTip", punctTipEnabled ? "1" : "0");
  } catch (_) {}
}

function loadPerformanceMode() {
  try { perfLite = storage.getItem("serapi:perfLite") === "1"; } catch (_) {}
}

function savePerformanceMode() {
  try { storage.setItem("serapi:perfLite", perfLite ? "1" : "0"); } catch (_) {}
}

function applyPerformanceMode() {
  document.body.classList.toggle("perf-lite", perfLite);
  const toggle = document.querySelector("#perfLiteToggle");
  if (toggle) toggle.checked = perfLite;
}

function applyPunctuationMode() {
  document.body.classList.remove("punct-weak", "punct-strong", "punct-off");
  document.body.classList.add("punct-" + punctMode);
  document.querySelectorAll("#punctMode button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.punctMode === punctMode);
  });
  const check = document.querySelector("#showSpacesToggle");
  if (check) check.checked = showSpaces;
  const tipCheck = document.querySelector("#punctTipToggle");
  if (tipCheck) tipCheck.checked = punctTipEnabled;
}


function punctNodes() {
  const pane = document.querySelector("#codePane");
  if (!pane) return [];
  const out = [];
  const walker = document.createTreeWalker(pane, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest(".tag-pill, .punct-overlay")) return NodeFilter.FILTER_REJECT;
      if (!parent.closest(".line-text")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let node = walker.nextNode();
  while (node) { out.push(node); node = walker.nextNode(); }
  return out;
}

const highlightRangeCache = new Map();

function sameHighlightRanges(left, right) {
  if (left === right) return true;
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    const a = left[i];
    const b = right[i];
    if (!a || !b) return false;
    if (a.startContainer !== b.startContainer || a.startOffset !== b.startOffset
        || a.endContainer !== b.endContainer || a.endOffset !== b.endOffset) return false;
  }
  return true;
}

function updateCssHighlight(name, ranges) {
  if (typeof CSS === "undefined" || !CSS.highlights || typeof Highlight === "undefined") return;
  const cached = highlightRangeCache.get(name);
  if (!ranges.length) {
    if (CSS.highlights.get(name)) CSS.highlights.delete(name);
    highlightRangeCache.delete(name);
    return;
  }
  if (cached && sameHighlightRanges(cached, ranges) && CSS.highlights.get(name)) return;
  const highlight = new Highlight();
  for (const range of ranges) highlight.add(range);
  CSS.highlights.set(name, highlight);
  highlightRangeCache.set(name, ranges.slice());
}

function reconcilePunctuationOverlay(overlay, items) {
  const existing = Array.from(overlay.querySelectorAll(".space-dot, .quote-dot"));
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    let node = existing[i];
    if (!node) {
      node = document.createElement("span");
      overlay.appendChild(node);
    }
    if (node.className !== item.className) node.className = item.className;
    const left = `${item.left}px`;
    const top = `${item.top}px`;
    if (node.style.left !== left) node.style.left = left;
    if (node.style.top !== top) node.style.top = top;
  }
  for (let i = items.length; i < existing.length; i += 1) existing[i].remove();
}

function renderPunctuationView() {
  const pane = document.querySelector("#codePane");
  if (!pane) return;
  // A segment switch paints a provisional editor before readSegment returns,
  // then replaces the DOM with the authoritative detail. Painting highlights
  // on the provisional nodes and again on the replacement looks like a flash;
  // wait for the detail render, which schedules the single real pass.
  const activeSeg = deps.getSegments()[deps.getState().current];
  if (activeSeg && activeSeg._detailLoading) return;
  const canHighlight = typeof CSS !== "undefined" && CSS.highlights && typeof Highlight !== "undefined";
  const nodes = punctNodes();
  const fullRanges = [];
  const halfRanges = [];
  let count = 0;
  if (canHighlight && punctMode !== "off") {
    for (const node of nodes) {
      const text = node.nodeValue || "";
      for (let i = 0; i < text.length && count < 4000; i++) {
        const ch = text[i];
        const kind = deps.punctKind(ch);
        if (!kind || kind === "space") continue;
        const range = document.createRange();
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        // A term that contains punctuation keeps the term's dotted underline;
        // never stack a second punctuation style on the same glyph.
        if (deps.rangeOverlapsTerm(range)) continue;
        if (kind === "full") fullRanges.push(range);
        else halfRanges.push(range);
        count += 1;
      }
    }
  }
  updateCssHighlight("punct-full", fullRanges);
  updateCssHighlight("punct-half", halfRanges);

  const quoteEvents = punctMode === "off"
    ? []
    : [...deps.quoteTextEvents("source"), ...deps.quoteTextEvents("target")];
  const quoteBoundaryRanges = [];
  const quoteErrorRanges = [];
  for (const event of quoteEvents) {
    if (event.status !== "boundary" && event.status !== "error") continue;
    const range = document.createRange();
    range.setStart(event.node, event.offset);
    range.setEnd(event.node, event.offset + 1);
    if (event.status === "error") quoteErrorRanges.push(range);
    else quoteBoundaryRanges.push(range);
  }
  // Paired quotes stay unstyled by default; only a pairing problem gets a
  // visible warning. Keep the registry cleared so old paint cannot survive.
  updateCssHighlight("quote-pair", []);
  updateCssHighlight("quote-boundary", quoteBoundaryRanges);
  updateCssHighlight("quote-error", quoteErrorRanges);

  let overlay = pane.querySelector(".punct-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.className = "punct-overlay";
    overlay.setAttribute("aria-hidden", "true");
    pane.appendChild(overlay);
  }
  const paneRect = pane.getBoundingClientRect();
  const overlayWidth = `${Math.max(pane.scrollWidth, pane.clientWidth)}px`;
  const overlayHeight = `${Math.max(pane.scrollHeight, pane.clientHeight)}px`;
  if (overlay.style.width !== overlayWidth) overlay.style.width = overlayWidth;
  if (overlay.style.height !== overlayHeight) overlay.style.height = overlayHeight;
  const items = [];
  let dots = 0;
  if (showSpaces) {
    for (const node of nodes) {
      const text = node.nodeValue || "";
      for (let i = 0; i < text.length && dots < 800; i++) {
        const ch = text[i];
        if (!deps.isSpaceChar(ch)) continue;
        const range = document.createRange();
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const rect = range.getBoundingClientRect();
        if (!rect || rect.width <= 0 || rect.height <= 0) continue;
        items.push({
          className: "space-dot " + (ch === "　" ? "full" : "half"),
          left: Math.round(rect.left - paneRect.left + pane.scrollLeft + rect.width / 2),
          top: Math.round(rect.top - paneRect.top + pane.scrollTop + rect.height * 0.52),
        });
        dots += 1;
      }
    }
  }
  if (punctMode !== "off") {
    for (const event of quoteEvents) {
      if (event.status !== "boundary" && event.status !== "error") continue;
      const range = document.createRange();
      range.setStart(event.node, event.offset);
      range.setEnd(event.node, event.offset + 1);
      const rect = range.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) continue;
      items.push({
        className: "quote-dot " + event.status,
        left: Math.round(rect.left - paneRect.left + pane.scrollLeft + rect.width - 1),
        top: Math.round(rect.top - paneRect.top + pane.scrollTop - 1),
      });
    }
  }
  reconcilePunctuationOverlay(overlay, items);
}

// One coalesced entry point for punctuation, quote, and term-adjacent repaint.
// Term highlighting still has its own debounce, but it must not start a second
// independent paint pass.
function scheduleHighlightView() {
  if (punctComposing) return;
  if (punctRaf) return;
  punctRaf = requestAnimationFrame(() => {
    punctRaf = 0;
    try { renderPunctuationView(); } catch (_) {}
  });
}

function schedulePunctuationView() {
  scheduleHighlightView();
}

function hidePunctTip() {
  clearTimeout(punctTipTimer);
  const tip = document.querySelector("#punctTip");
  if (tip) tip.hidden = true;
  punctTipTarget = null;
}

function scheduleHidePunctTip(delay) {
  clearTimeout(punctTipTimer);
  punctTipTimer = setTimeout(hidePunctTip, delay || 220);
}

function punctuationRect(node, offset) {
  try {
    const range = document.createRange();
    range.setStart(node, offset);
    range.setEnd(node, offset + 1);
    const rect = range.getBoundingClientRect();
    return rect && (rect.width > 0 || rect.height > 0) ? rect : null;
  } catch (_) {
    return null;
  }
}

function showPunctTip(node, offset, ch, anchorRect) {
  const tip = document.querySelector("#punctTip");
  if (!tip || !punctTipEnabled) return;
  const sameTarget = punctTipTarget && punctTipTarget.node === node
    && punctTipTarget.offset === offset && punctTipTarget.ch === ch;
  const kind = deps.punctKind(ch);
  const code = "U+" + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
  const name = (punctName(ch) || (kind === "space" ? "空白字符" : "标点"))
    + (kind === "space" ? (ch === "　" ? "（全角）" : ch === "\u00a0" ? "（不换行空格）" : "（半角）") : "");
  const target = node.parentElement && node.parentElement.closest('[contenteditable="true"]');
  const replacement = deps.punctReplacement(ch, kind);
  document.querySelector("#punctTipCode").textContent = code;
  document.querySelector("#punctTipName").textContent = name;
  const convert = document.querySelector("#punctConvert");
  if (convert) {
    convert.hidden = !(target && replacement);
    convert.textContent = replacement
      ? (kind === "space" ? (replacement === "　" ? "转全角空格" : "转半角空格") : (kind === "full" ? "转半角" : "转全角"))
      : "转换";
  }
  if (!sameTarget) {
    // Position relative to the punctuation glyph, never the pointer. A
    // line-end pointer therefore cannot summon a popover across the line.
    tip.hidden = false;
    const width = tip.offsetWidth || 240;
    const height = tip.offsetHeight || 100;
    let left = anchorRect.left + anchorRect.width / 2 - width / 2;
    let top = anchorRect.top - height - 8;
    if (top < 8) top = anchorRect.bottom + 8;
    left = Math.min(window.innerWidth - width - 8, Math.max(8, left));
    top = Math.min(window.innerHeight - height - 8, Math.max(8, top));
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  } else {
    tip.hidden = false;
  }
  punctTipTarget = { node, offset, ch, replacement, target };
}

function convertPunctTarget() {
  const hit = punctTipTarget;
  if (!hit || !hit.node || !hit.replacement) return;
  try {
    if (!hit.node.isConnected) return;
    const text = hit.node.nodeValue || "";
    if (text[hit.offset] !== hit.ch) return;
    hit.node.nodeValue = text.slice(0, hit.offset) + hit.replacement + text.slice(hit.offset + 1);
    if (hit.target) hit.target.dispatchEvent(new Event("input", { bubbles: true }));
    hidePunctTip();
    schedulePunctuationView();
  } catch (_) {}
}

function initPunctuationUI() {
  loadPunctuationPrefs();
  loadPerformanceMode();
  applyPunctuationMode();
  applyPerformanceMode();
  document.addEventListener("selectionchange", () => {
    if (punctMode === "off") return;
    const line = Number(state.currentLine) || 0;
    if (line === quoteHighlightLine) return;
    quoteHighlightLine = line;
    schedulePunctuationView();
  });
  const perfToggle = document.querySelector("#perfLiteToggle");
  if (perfToggle) {
    perfToggle.addEventListener("click", (event) => event.stopPropagation());
    perfToggle.addEventListener("change", () => {
      perfLite = !!perfToggle.checked;
      savePerformanceMode();
      applyPerformanceMode();
    });
  }
  document.querySelectorAll("#punctMode button").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      punctMode = btn.dataset.punctMode || "weak";
      applyPunctuationMode();
      savePunctuationPrefs();
      renderPunctuationView();
    });
  });
  const spaces = document.querySelector("#showSpacesToggle");
  if (spaces) {
    spaces.addEventListener("click", (event) => event.stopPropagation());
    spaces.addEventListener("change", () => {
      showSpaces = !!spaces.checked;
      savePunctuationPrefs();
      renderPunctuationView();
    });
  }
  const tipToggle = document.querySelector("#punctTipToggle");
  if (tipToggle) {
    tipToggle.addEventListener("click", (event) => event.stopPropagation());
    tipToggle.addEventListener("change", () => {
      punctTipEnabled = !!tipToggle.checked;
      savePunctuationPrefs();
      if (!punctTipEnabled) hidePunctTip();
    });
  }
  const pane = document.querySelector("#codePane");
  if (pane) {
    pane.addEventListener("mousemove", (event) => {
      if (punctComposing || !punctTipEnabled) return;
      const doc = document;
      const pos = doc.caretPositionFromPoint
        ? doc.caretPositionFromPoint(event.clientX, event.clientY)
        : null;
      if (!pos || !pos.offsetNode || pos.offsetNode.nodeType !== 3) { scheduleHidePunctTip(260); return; }
      const node = pos.offsetNode;
      if (!node.parentElement || !node.parentElement.closest(".line-text")
          || node.parentElement.closest(".tag-pill, .punct-overlay")) { scheduleHidePunctTip(260); return; }
      const text = node.nodeValue || "";
      // caretPositionFromPoint returns the *nearest* caret, even when the
      // pointer is half a line away from any glyph. Only accept the character
      // whose actual glyph box contains the pointer.
      const candidates = [pos.offset, pos.offset - 1];
      let found = null;
      for (const offset of candidates) {
        if (offset < 0 || offset >= text.length) continue;
        const ch = text[offset];
        const kind = deps.punctKind(ch);
        if (!kind) continue;
        if (kind !== "space" && punctMode === "off") continue;
        const rect = punctuationRect(node, offset);
        if (!rect) continue;
        const pad = 2;
        if (event.clientX < rect.left - pad || event.clientX > rect.right + pad
            || event.clientY < rect.top - pad || event.clientY > rect.bottom + pad) continue;
        found = { offset, ch, rect };
        break;
      }
      if (!found) { scheduleHidePunctTip(140); return; }
      clearTimeout(punctTipTimer);
      showPunctTip(node, found.offset, found.ch, found.rect);
    });
    pane.addEventListener("mouseleave", () => {
      scheduleHidePunctTip(220);
    });
  }
  const tip = document.querySelector("#punctTip");
  if (tip) {
    tip.addEventListener("mouseenter", () => { clearTimeout(punctTipTimer); });
    tip.addEventListener("mouseleave", () => { hidePunctTip(); });
    document.querySelector("#punctConvert")?.addEventListener("click", (event) => {
      event.stopPropagation();
      convertPunctTarget();
    });
    document.querySelector("#punctIgnore")?.addEventListener("click", (event) => {
      event.stopPropagation();
      hidePunctTip();
    });
  }
  document.addEventListener("compositionstart", () => { punctComposing = true; hidePunctTip(); });
  document.addEventListener("compositionend", () => { punctComposing = false; schedulePunctuationView(); deps.scheduleTermHighlights({ targetOnly: true }); });
  window.addEventListener("resize", () => {
    schedulePunctuationView();
    // Fullscreen/maximize changes the source/target column widths. The target
    // editor is an absolutely positioned overlay, so it must be re-measured.
    requestAnimationFrame(deps.syncTargetEditorLayout);
  });
  if (window.ResizeObserver) {
    const layoutObserver = new ResizeObserver(() => requestAnimationFrame(deps.syncTargetEditorLayout));
    layoutObserver.observe(document.body);
    const pane = document.querySelector("#codePane");
    if (pane) layoutObserver.observe(pane);
  }
  document.querySelector("#codePane")?.addEventListener("scroll", hidePunctTip, { passive: true });
  schedulePunctuationView();
}

    return {
      init: initPunctuationUI,
      schedule: schedulePunctuationView,
      scheduleHighlight: scheduleHighlightView,
      render: renderPunctuationView,
      loadPrefs: loadPunctuationPrefs,
      applyMode: applyPunctuationMode,
    };
  }

  window.SerapiPunctuationView = { create };
})();
