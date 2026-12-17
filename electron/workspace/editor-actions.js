/* Editor toolbar and shortcut dispatch. Behavior-preserving extraction from app.js.
 * P0: save/confirm dispatch still calls the app's existing rowId write path.
 * The module owns only event classification and toolbar wiring; it never reads
 * or writes memoQ data directly.
 */
(function () {
  if (window.SerapiEditorActions) return;

  function create(deps) {
    const doc = deps.document;
    const win = deps.window;
    const esc = deps.esc;
    let tip = null;
    let tipTimer = 0;
    let tipButton = null;
    // E283（P0-03）：IME 组合输入期间的保存/确认意图。合成未提交时写回会
    // 读到未定型的预编辑文本，导致用户最后输入的字/标点丢失；先记下意图，
    // compositionend 后下一拍补执行。Escape 取消合成时清掉意图，避免残留。
    let pendingAfterComposition = null; // "confirm" | "save"

    function flushAfterComposition() {
      const action = pendingAfterComposition;
      pendingAfterComposition = null;
      if (action === "confirm") deps.saveCurrentSegment(true);
      else if (action === "save") deps.saveCurrentSegment(false);
    }

    if (doc && typeof doc.addEventListener === "function") {
      doc.addEventListener("compositionend", () => {
        setTimeout(flushAfterComposition, 0);
      });
      doc.addEventListener("keydown", (event) => {
        if (event.key === "Escape") pendingAfterComposition = null;
      }, true);
    }

    function hideTip() {
      clearTimeout(tipTimer);
      if (tip) tip.hidden = true;
      tipButton = null;
    }

    function placeTip(button) {
      if (!tip) return;
      const rect = button.getBoundingClientRect();
      tip.hidden = false;
      const box = tip.getBoundingClientRect();
      let left = rect.right - box.width;
      left = Math.max(8, Math.min(win.innerWidth - box.width - 8, left));
      let top = rect.bottom + 8;
      if (top + box.height > win.innerHeight - 8) top = rect.top - box.height - 8;
      tip.style.left = `${Math.round(left)}px`;
      tip.style.top = `${Math.round(Math.max(8, top))}px`;
    }

    function showTip(button) {
      if (!button || !button.dataset.label || !tip) return;
      const keys = String(button.dataset.keys || "").split("|").filter(Boolean);
      tip.innerHTML = `<b>${esc(button.dataset.label)}</b>`
        + (keys.length ? `<span class="tip-keys">按 ${keys.map((key) => `<kbd>${esc(key)}</kbd>`).join("")}</span>` : "");
      tipButton = button;
      placeTip(button);
    }

    function scheduleTip(button) {
      clearTimeout(tipTimer);
      if (tipButton === button && tip && !tip.hidden) return;
      tipTimer = setTimeout(() => showTip(button), 350);
    }

    function runAction(action) {
      if (action === "confirm") deps.saveCurrentSegment(true);
      else if (action === "save") deps.saveCurrentSegment(false);
      else if (action === "copy-source") deps.copySourceToTarget();
      else if (action === "term") deps.openTermEditor();
      else if (action === "quick-term") deps.quickAddTerm();
      else if (action === "next-tag") deps.insertNextTag();
      else return false;
      return true;
    }

    function initToolbar() {
      const group = doc.querySelector("#editorActions");
      if (!group || group.dataset.bound) return false;
      group.dataset.bound = "1";
      tip = doc.createElement("div");
      tip.className = "action-tooltip";
      tip.id = "editorActionTooltip";
      tip.hidden = true;
      doc.body.appendChild(tip);
      group.querySelectorAll(".editor-action").forEach((button) => {
        button.addEventListener("pointerenter", () => scheduleTip(button));
        button.addEventListener("pointerleave", hideTip);
        button.addEventListener("focus", () => scheduleTip(button));
        button.addEventListener("blur", hideTip);
      });
      group.addEventListener("mousedown", (event) => {
        // Keep the editor selection/caret in place while clicking a toolbar action.
        if (event.target.closest(".editor-action")) event.preventDefault();
      });
      group.addEventListener("click", (event) => {
        const button = event.target.closest(".editor-action");
        if (!button) return;
        hideTip();
        runAction(button.dataset.act);
      });
      doc.addEventListener("keydown", (event) => { if (event.key === "Escape") hideTip(); });
      win.addEventListener("scroll", hideTip, true);
      win.addEventListener("resize", hideTip);
      return true;
    }

    function handleKeydown(event) {
      const entry = event.target && event.target.nodeType === 3
        ? event.target.parentElement : event.target;
      if (entry && typeof entry.closest === "function"
          && entry.closest("input, textarea, select")) return;
      const composing = !!(event.isComposing
        || (typeof deps.isComposing === "function" && deps.isComposing()));
      if (deps.perfOn && composing) {
        deps.perfAdd("keydownComposing", 0, { enter: event.key === "Enter" });
      }
      if (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.metaKey
          && !composing) {
        // contenteditable lives on .b-target-editor, so a real keydown targets
        // the root rather than a .target-text line; resolve the line from the
        // selection like the Backspace handler does. Without this, Enter fell
        // through to the browser default and split lines with raw <br>s.
        let line = event.target && event.target.closest
          ? event.target.closest("#codePane .target-text") : null;
        if (!line && event.target && event.target.closest
            && event.target.closest("#codePane .b-target-editor")) {
          const sel = win.getSelection && win.getSelection();
          line = deps.targetElementOf(sel && sel.anchorNode);
        }
        if (!line) return;
        event.preventDefault();
        if (deps.selectionCoversAllTargets()) {
          deps.clearAllTargetText();
          return;
        }
        deps.insertTargetLineBreak(line);
        return;
      }
      if (event.key === "Backspace" && !event.ctrlKey && !event.metaKey
          && !composing
          && deps.targetElementOf(event.target) && deps.selectionCoversAllTargets()) {
        event.preventDefault();
        deps.clearAllTargetText();
        return;
      }
      const ctrlSelectAll = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a"
        && !composing
        && (deps.targetElementOf(event.target)
          // E279: a real Ctrl+A keydown targets the contenteditable root, not
          // a .target-text line — resolve from the selection anchor like the
          // sibling Enter/Backspace handlers do.
          || deps.targetElementOf(win.getSelection && win.getSelection().anchorNode));
      if (ctrlSelectAll) {
        event.preventDefault();
        deps.selectAllTargetText();
        return;
      }
      if (event.key === "Enter" && event.shiftKey && !event.ctrlKey && !event.metaKey && !composing) {
        if (!event.target || !event.target.closest || !event.target.closest("#codePane")) return;
        event.preventDefault();
        deps.rejectCurrentSegment();
        return;
      }
      if (event.key === "F9" && !composing) {
        event.preventDefault();
        deps.insertNextTag();
        return;
      }
      if (!(event.ctrlKey || event.metaKey)) return;
      const targetTag = String((event.target && event.target.tagName) || "").toLowerCase();
      if (targetTag === "input" || targetTag === "textarea" || targetTag === "select") return;
      const key = event.key.toLowerCase();
      if (key === "h") {
        event.preventDefault();
        deps.openFindReplace();
        return;
      }
      if (key === "e") {
        event.preventDefault();
        deps.openTermEditor();
        return;
      }
      if (key === "q") {
        event.preventDefault();
        deps.quickAddTerm();
        return;
      }
      if (key === "f" && event.shiftKey) {
        event.preventDefault();
        deps.toggleFilterBar();
        return;
      }
      if (key === "k" && !event.shiftKey) {
        event.preventDefault();
        deps.openConcordance("");
        return;
      }
      if (key === "d") {
        event.preventDefault();
        deps.openAssetCapture();
        return;
      }
      if (key === "g") {
        event.preventDefault();
        deps.openJumpDialog();
        return;
      }
      if (/^[1-9]$/.test(event.key) && !composing) {
        event.preventDefault();
        const visible = deps.visibleHits()[Number(event.key) - 1];
        deps.insertHit(visible ? deps.selectHits().indexOf(visible) : -1);
        return;
      }
      if (key === "r") {
        event.preventDefault();
        deps.refreshWorkspaceFromEngine();
      } else if (key === "s") {
        event.preventDefault();
        if (event.shiftKey) { if (!composing) deps.copySourceToTarget(); }
        else if (composing) pendingAfterComposition = "save";
        else deps.saveCurrentSegment(false);
      } else if (event.key === "Enter") {
        event.preventDefault();
        if (composing) pendingAfterComposition = "confirm";
        else deps.saveCurrentSegment(true);
      }
    }

    return { initToolbar, runAction, handleKeydown };
  }

  window.SerapiEditorActions = { create };
})();
