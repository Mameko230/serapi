/* Column splitter geometry and persisted ratio. */
(function () {
  if (window.SerapiWorkspaceSplitter) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const storage = deps.storage;
/* column splitter: one handle, CSS variables, persisted ratio */
const split = { value: 40 };
try { const saved = Number(storage.getItem("serapi:split")); if (saved >= 28 && saved <= 65) split.value = saved; } catch (_) {}

function applySplit(value) {
  split.value = Math.max(28, Math.min(65, value));
  const body = document.querySelector(".editor-body");
  if (body) {
    body.style.setProperty("--src-fr", split.value + "fr");
    body.style.setProperty("--tgt-fr", (100 - split.value) + "fr");
  }
  requestAnimationFrame(() => {
    updateSplitHandle();
    // During a drag, geometry-only updates keep up with the pointer; the full
    // number/height rebuild waits for pointerup or a keyboard/double-click.
    if (!document.querySelector("#colResizer")?.classList.contains("dragging")) {
      deps.syncTargetEditorLayout();
    }
  });
}
function updateSplitHandle() {
  const handle = document.querySelector("#colResizer");
  const pane = document.querySelector("#codePane");
  const first = pane && pane.querySelector(".code-row");
  if (!handle) return;
  if (!first) { handle.hidden = true; return; }
  handle.hidden = false;
  const body = document.querySelector(".editor-body");
  const bodyRect = body.getBoundingClientRect();
  const source = first.querySelector(".source-text");
  if (!source) return;
  handle.style.left = (source.getBoundingClientRect().right - bodyRect.left + 8) + "px";
  // The target editor is an absolute overlay measured from .target-gap. A
  // splitter drag changes that gap immediately, so geometry must be re-measured
  // in the same frame or it stays at the previous column.
  deps.syncTargetEditorGeometry();
  deps.schedulePunctuationView();
}
function initSplitter() {
  const handle = document.querySelector("#colResizer");
  const body = document.querySelector(".editor-body");
  if (!handle || !body) return;
  if (handle.dataset.splitterBound) { applySplit(split.value); return; }
  handle.dataset.splitterBound = "1";
  applySplit(split.value);

  let dragging = false;
  const onMove = (e) => {
    if (!dragging) return;
    const pane = document.querySelector("#codePane");
    const first = pane && pane.querySelector(".code-row");
    if (!first) return;
    const bodyRect = body.getBoundingClientRect();
    const source = first.querySelector(".source-text");
    if (!source) return;
    const left = bodyRect.left + 30 + 7;
    const right = bodyRect.right - 16 - 30 - 7;
    const pct = ((e.clientX - left) / Math.max(1, right - left)) * 100;
    applySplit(pct);
  };
  const stop = () => {
    dragging = false;
    handle.classList.remove("dragging");
    try { storage.setItem("serapi:split", String(Math.round(split.value))); } catch (_) {}
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", stop);
    // Rebuild row heights/numbers once at the end, not on every pointer frame.
    deps.syncTargetEditorLayout();
  };
  handle.addEventListener("pointerdown", (e) => {
    dragging = true;
    handle.classList.add("dragging");
    handle.setPointerCapture?.(e.pointerId);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stop);
  });
  handle.addEventListener("dblclick", () => applySplit(40));
  handle.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    applySplit(split.value + (e.key === "ArrowLeft" ? -2 : 2));
    try { storage.setItem("serapi:split", String(Math.round(split.value))); } catch (_) {}
  });
  window.addEventListener("resize", updateSplitHandle);
  if (window.ResizeObserver) {
    try {
      window.__splitResizeObserver?.disconnect?.();
      window.__splitResizeObserver = new ResizeObserver(() => updateSplitHandle());
      window.__splitResizeObserver.observe(body);
    } catch (_) {}
  }
  updateSplitHandle();
}

    return { init: initSplitter, apply: applySplit, update: updateSplitHandle };
  }

  window.SerapiWorkspaceSplitter = { create };
})();
