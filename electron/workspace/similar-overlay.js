/* Floating similar-pattern panel: geometry, drag, resize and persistence. */
(function () {
  if (window.SerapiSimilarOverlay) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const storage = deps.storage;
const SIMILAR_FLOAT_KEY = "serapi:similarFloat";

function readSimilarFloatState() {
  try {
    const raw = JSON.parse(storage.getItem(SIMILAR_FLOAT_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch (_) { return {}; }
}

function saveSimilarFloatState(patch) {
  try {
    storage.setItem(SIMILAR_FLOAT_KEY, JSON.stringify({
      ...readSimilarFloatState(), ...patch,
    }));
  } catch (_) {}
}

function clampSimilarFloat(rect) {
  const margin = 8;
  const maxW = Math.max(340, window.innerWidth - margin * 2);
  const maxH = Math.max(240, window.innerHeight - margin * 2);
  const w = Math.min(Math.max(380, Number(rect.width) || 600), maxW);
  const h = Math.min(Math.max(240, Number(rect.height) || 330), maxH);
  const x = Math.min(Math.max(margin, Number(rect.left) || 0), Math.max(margin, window.innerWidth - w - margin));
  const y = Math.min(Math.max(margin, Number(rect.top) || 0), Math.max(margin, window.innerHeight - h - margin));
  return { left: x, top: y, width: w, height: h };
}

function initSimilarOverlay() {
  const button = document.querySelector("#similarToggle");
  const drawer = document.querySelector("#similarOverlay");
  if (!button || !drawer) return;
  const close = document.querySelector("#similarClose");
  const collapse = document.querySelector("#similarCollapse");
  const reset = document.querySelector("#similarReset");
  const drag = document.querySelector("#similarDrag");
  const resize = document.querySelector("#similarResize");
  let dragState = null;
  let resizeState = null;

  const applyGeometry = () => {
    const saved = readSimilarFloatState();
    if (saved.left !== undefined && saved.top !== undefined) {
      const rect = clampSimilarFloat({
        left: saved.left, top: saved.top,
        width: Number(saved.width) <= 480 ? 600 : saved.width,
        height: Number(saved.height) <= 360 ? 400 : saved.height,
      });
      drawer.style.left = rect.left + "px";
      drawer.style.top = rect.top + "px";
      drawer.style.right = "auto";
      drawer.style.bottom = "auto";
      drawer.style.width = rect.width + "px";
      drawer.style.height = saved.collapsed ? "" : rect.height + "px";
    } else {
      drawer.style.left = "";
      drawer.style.top = "";
      drawer.style.right = "";
      drawer.style.bottom = "";
      drawer.style.width = "";
      drawer.style.height = "";
    }
    drawer.classList.toggle("collapsed", !!saved.collapsed);
    drawer.classList.toggle("wide", window.innerWidth >= 600
      || drawer.getBoundingClientRect().width >= 560);
    if (collapse) collapse.textContent = saved.collapsed ? "□" : "—";
  };

  const open = () => {
    drawer.hidden = false;
    applyGeometry();
    deps.renderSimilar();
    button.classList.add("active");
    button.setAttribute("aria-expanded", "true");
    // Deliberately no focus(): the editor caret must stay where it was.
  };
  const shut = () => {
    drawer.hidden = true;
    button.classList.remove("active");
    button.setAttribute("aria-expanded", "false");
  };
  button.setAttribute("aria-expanded", "false");
  button.addEventListener("click", () => {
    if (drawer.hidden) open(); else shut();
  });
  close?.addEventListener("click", shut);
  collapse?.addEventListener("click", () => {
    const collapsed = !drawer.classList.contains("collapsed");
    drawer.classList.toggle("collapsed", collapsed);
    saveSimilarFloatState({ collapsed });
    if (collapse) collapse.textContent = collapsed ? "□" : "—";
    if (!collapsed) applyGeometry();
  });
  reset?.addEventListener("click", () => {
    try { storage.removeItem(SIMILAR_FLOAT_KEY); } catch (_) {}
    drawer.style.cssText = "";
    drawer.classList.remove("collapsed", "wide");
    drawer.hidden = false;
    applyGeometry();
    deps.renderSimilar();
  });

  drag?.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || (event.target.closest && event.target.closest("button"))) return;
    const rect = drawer.getBoundingClientRect();
    dragState = { dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    drag.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  });
  drag?.addEventListener("pointermove", (event) => {
    if (!dragState) return;
    const rect = drawer.getBoundingClientRect();
    const next = clampSimilarFloat({
      left: event.clientX - dragState.dx, top: event.clientY - dragState.dy,
      width: rect.width, height: rect.height,
    });
    drawer.style.left = next.left + "px";
    drawer.style.top = next.top + "px";
    drawer.style.right = "auto";
    drawer.style.bottom = "auto";
  });
  const endDrag = () => {
    if (!dragState) return;
    dragState = null;
    const rect = drawer.getBoundingClientRect();
    saveSimilarFloatState({ left: Math.round(rect.left), top: Math.round(rect.top),
      width: Math.round(rect.width), height: Math.round(rect.height) });
  };
  drag?.addEventListener("pointerup", endDrag);
  drag?.addEventListener("pointercancel", endDrag);

  resize?.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const rect = drawer.getBoundingClientRect();
    resizeState = { x: event.clientX, y: event.clientY, width: rect.width, height: rect.height };
    resize.setPointerCapture?.(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });
  resize?.addEventListener("pointermove", (event) => {
    if (!resizeState) return;
    const next = clampSimilarFloat({
      left: drawer.getBoundingClientRect().left, top: drawer.getBoundingClientRect().top,
      width: resizeState.width + (event.clientX - resizeState.x),
      height: resizeState.height + (event.clientY - resizeState.y),
    });
    drawer.style.width = next.width + "px";
    drawer.style.height = next.height + "px";
    drawer.classList.toggle("wide", next.width >= 540);
  });
  const endResize = () => {
    if (!resizeState) return;
    resizeState = null;
    const rect = drawer.getBoundingClientRect();
    saveSimilarFloatState({ left: Math.round(rect.left), top: Math.round(rect.top),
      width: Math.round(rect.width), height: Math.round(rect.height) });
  };
  resize?.addEventListener("pointerup", endResize);
  resize?.addEventListener("pointercancel", endResize);

  window.addEventListener("resize", () => {
    if (!drawer.hidden) applyGeometry();
  });
  document.addEventListener("keydown", (event) => {
    // Escape only when the floating panel itself has focus; editing the
    // workspace must not close it accidentally.
    if (event.key === "Escape" && !drawer.hidden && drawer.contains(document.activeElement)) shut();
  });
}

    return { init: initSimilarOverlay };
  }

  window.SerapiSimilarOverlay = { create };
})();
