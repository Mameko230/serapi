/* Workspace chrome interactions: right-rail tabs and three-pane resizing.
   Kept independent from segment/edit state: only layout preferences live here. */
(function () {
  if (window.SerapiChromeLayout) return;

  const WIDTH_KEY = "serapi:paneWidths:v1";
  const LEFT = { min: 220, max: 420, fallback: 306 };
  const RIGHT = { min: 330, max: 700, fallback: 424 };
  const CENTER_MIN = 440;
  const RESIZER_TOTAL = 20;
  const KEY_STEP = 16;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function defaults() {
    const width = window.innerWidth || 1920;
    if (width <= 1140) return { left: 250, right: 340 };
    if (width <= 1360) return { left: 280, right: 390 };
    return { left: 306, right: 424 };
  }

  function readPrefs() {
    try {
      const raw = JSON.parse(localStorage.getItem(WIDTH_KEY) || "null");
      if (raw && Number.isFinite(Number(raw.left)) && Number.isFinite(Number(raw.right))) {
        return { left: Number(raw.left), right: Number(raw.right) };
      }
    } catch (_) {}
    return defaults();
  }

  function savePrefs(prefs) {
    try { localStorage.setItem(WIDTH_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function fit(prefs, available) {
    let left = clamp(prefs.left, LEFT.min, LEFT.max);
    let right = clamp(prefs.right, RIGHT.min, RIGHT.max);
    const maxSum = Math.max(LEFT.min + RIGHT.min, available - RESIZER_TOTAL - CENTER_MIN);
    if (left + right > maxSum) {
      const excess = left + right - maxSum;
      const leftRoom = Math.max(0, left - LEFT.min);
      const rightRoom = Math.max(0, right - RIGHT.min);
      const room = leftRoom + rightRoom;
      if (room > 0) {
        const cutLeft = Math.min(leftRoom, excess * (leftRoom / room));
        left -= cutLeft;
        right -= Math.min(rightRoom, excess - cutLeft);
      }
      left = Math.max(LEFT.min, Math.floor(left));
      right = Math.max(RIGHT.min, Math.floor(right));
    }
    return { left: Math.floor(left), right: Math.floor(right) };
  }

  function initRailTabs() {
    const rail = document.getElementById("rail");
    if (!rail) return null;
    const tabs = Array.from(rail.querySelectorAll("[data-rail-tab][role='tab']"));
    const refPane = document.getElementById("referencePane");
    const qaPane = document.getElementById("qaPane");
    const qaCount = document.getElementById("qaCount");
    if (!tabs.length || !refPane || !qaPane) return null;
    const indicator = document.getElementById("railTabIndicator");

    function syncIndicator(tab) {
      if (!indicator || !tab) return;
      if (typeof tab.offsetLeft !== "number" || typeof tab.offsetWidth !== "number") return;
      indicator.style.transform = "translateX(" + tab.offsetLeft + "px) scaleX(" + tab.offsetWidth + ")";
    }
    function activeTab() {
      return tabs.find((tab) => tab.dataset.railTab === (rail.dataset.railTab || "reference")) || tabs[0];
    }

    function syncQaState() {
      const n = Number(qaCount && qaCount.textContent) || 0;
      const hasError = !!(document.querySelector && document.querySelector("#qaSeverity .qa-summary-chip.error"));
      rail.dataset.qaState = n > 0 ? (hasError ? "error" : "warn") : "clean";
      const qaTab = tabs.find((tab) => tab.dataset.railTab === "qa");
      if (qaTab) qaTab.setAttribute("aria-label", n > 0 ? `QA，${n} 个问题` : "QA，无问题");
    }

    function select(name, focus) {
      const target = name === "qa" ? "qa" : "reference";
      rail.dataset.railTab = target;
      for (const tab of tabs) {
        const on = tab.dataset.railTab === target;
        tab.setAttribute("aria-selected", String(on));
        tab.tabIndex = on ? 0 : -1;
        if (on && focus) tab.focus();
      }
      qaPane.hidden = target !== "qa";
      refPane.hidden = target !== "reference";
      syncIndicator(tabs.find((tab) => tab.dataset.railTab === target));
    }

    for (const tab of tabs) {
      tab.addEventListener("click", () => select(tab.dataset.railTab, false));
      tab.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const i = tabs.indexOf(tab);
        let next = i;
        if (event.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
        else if (event.key === "ArrowRight") next = (i + 1) % tabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = tabs.length - 1;
        select(tabs[next].dataset.railTab, true);
      });
    }
    if (qaCount && typeof MutationObserver !== "undefined") {
      new MutationObserver(syncQaState).observe(qaCount, { childList: true, characterData: true, subtree: true });
    }
    window.addEventListener("resize", () => syncIndicator(activeTab()));
    if (typeof ResizeObserver === "function") {
      const tabsEl = tabs[0] && tabs[0].parentElement;
      if (tabsEl) new ResizeObserver(() => syncIndicator(activeTab())).observe(tabsEl);
    }
    select(rail.dataset.railTab || "reference", false);
    requestAnimationFrame(() => syncIndicator(activeTab()));
    syncQaState();
    return { select };
  }

  function initPaneResizers() {
    const workspace = document.querySelector(".workspace");
    if (!workspace) return null;
    const leftHandle = document.getElementById("leftResizer");
    const rightHandle = document.getElementById("rightResizer");
    if (!leftHandle || !rightHandle) return null;

    let prefs = readPrefs();
    let actual = fit(prefs, workspace.clientWidth || 0);
    let frame = 0;
    let dragging = null;

    function apply(next) {
      actual = next;
      workspace.style.setProperty("--pane-left", next.left + "px");
      workspace.style.setProperty("--pane-right", next.right + "px");
      leftHandle.setAttribute("aria-valuenow", String(next.left));
      rightHandle.setAttribute("aria-valuenow", String(next.right));
      leftHandle.setAttribute("aria-valuetext", `段列表 ${next.left} 像素`);
      rightHandle.setAttribute("aria-valuetext", `参考栏 ${next.right} 像素`);
    }

    function availableWidth() {
      return workspace.clientWidth || window.innerWidth || 1920;
    }

    function layoutFromPrefs() {
      apply(fit(prefs, availableWidth()));
    }

    function scheduleLayout() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!dragging) layoutFromPrefs();
      });
    }

    function commit(next) {
      prefs = fit(next, availableWidth());
      actual = { ...prefs };
      savePrefs(prefs);
      apply(actual);
    }

    function onMove(event) {
      if (!dragging || event.pointerId !== dragging.pointerId) return;
      const dx = event.clientX - dragging.startX;
      if (dragging.side === "left") {
        commit({ left: dragging.left + dx, right: dragging.right });
      } else {
        commit({ left: dragging.left, right: dragging.right - dx });
      }
    }

    function endDrag(event) {
      if (!dragging || (event && event.pointerId !== dragging.pointerId)) return;
      const handle = dragging.handle;
      dragging = null;
      document.body.classList.remove("resizing-cols");
      try { handle.releasePointerCapture(event.pointerId); } catch (_) {}
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", endDrag);
      handle.removeEventListener("pointercancel", endDrag);
      layoutFromPrefs();
    }

    function startDrag(handle, side, event) {
      if (event.button !== 0 && event.pointerType !== "touch") return;
      event.preventDefault();
      dragging = {
        handle,
        side,
        pointerId: event.pointerId,
        startX: event.clientX,
        left: actual.left,
        right: actual.right,
      };
      document.body.classList.add("resizing-cols");
      try { handle.setPointerCapture(event.pointerId); } catch (_) {}
      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", endDrag);
      handle.addEventListener("pointercancel", endDrag);
    }

    leftHandle.addEventListener("pointerdown", (event) => startDrag(leftHandle, "left", event));
    rightHandle.addEventListener("pointerdown", (event) => startDrag(rightHandle, "right", event));
    leftHandle.addEventListener("dblclick", () => {
      const base = defaults();
      commit({ left: base.left, right: actual.right });
    });
    rightHandle.addEventListener("dblclick", () => {
      const base = defaults();
      commit({ left: actual.left, right: base.right });
    });

    function onKey(handle, side, event) {
      let dx = 0;
      if (event.key === "ArrowLeft") dx = -KEY_STEP;
      else if (event.key === "ArrowRight") dx = KEY_STEP;
      else return;
      event.preventDefault();
      if (side === "left") commit({ left: actual.left + dx, right: actual.right });
      else commit({ left: actual.left, right: actual.right - dx });
    }
    leftHandle.addEventListener("keydown", (event) => onKey(leftHandle, "left", event));
    rightHandle.addEventListener("keydown", (event) => onKey(rightHandle, "right", event));

    leftHandle.setAttribute("aria-valuemin", String(LEFT.min));
    leftHandle.setAttribute("aria-valuemax", String(LEFT.max));
    rightHandle.setAttribute("aria-valuemin", String(RIGHT.min));
    rightHandle.setAttribute("aria-valuemax", String(RIGHT.max));
    window.addEventListener("resize", scheduleLayout);
    layoutFromPrefs();
    return {
      get: () => ({ ...actual }),
      reset: () => commit(defaults()),
    };
  }

  function init() {
    const tabs = initRailTabs();
    const resizers = initPaneResizers();
    window.SerapiChromeLayout = { tabs, resizers };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
