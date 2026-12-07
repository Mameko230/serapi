/* Hit right-click menu and terminology actions. */
(function () {
  if (window.SerapiHitMenu) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
function closeHitMenu() {
  const menu = document.querySelector("#hitMenu");
  if (menu) menu.hidden = true;
}

function openHitMenu(hit, x, y) {
  const menu = document.querySelector("#hitMenu");
  if (!menu || !hit) return;
  const canEdit = hit.type === "TB" && hit.tbGuid && hit.entryId;
  // memoQ's new editor exposes GET/POST for term entries but returns HTTP 405
  // for DELETE (probed 2026-11-29). Do not offer an action the server refuses;
  // term deletion has to happen in memoQ's own term-base UI until an API exists.
  const canDelete = false;
  menu.querySelectorAll('[data-hit-action="edit"]').forEach((el) => { el.hidden = !canEdit; });
  menu.querySelectorAll('[data-hit-action="delete"]').forEach((el) => { el.hidden = !canDelete; });
  menu.querySelectorAll('.hit-menu-sep').forEach((el) => { el.hidden = !(canEdit || canDelete); });
  menu.hidden = false;
  const rect = menu.getBoundingClientRect();
  menu.style.left = `${Math.min(x, window.innerWidth - rect.width - 8)}px`;
  menu.style.top = `${Math.min(y, window.innerHeight - rect.height - 8)}px`;
}

function initHitMenu() {
  if (window.__hitMenuBound) return;
  const list = document.querySelector("#hitList");
  const menu = document.querySelector("#hitMenu");
  if (!list || !menu) return;
  window.__hitMenuBound = true;
  list.addEventListener("contextmenu", (event) => {
    const row = event.target.closest ? event.target.closest(".hit") : null;
    if (!row) return;
    const index = Number(row.dataset.index);
    const hit = deps.selectHits()[index];
    if (!hit) return;
    event.preventDefault();
    deps.selectHit(index);
    openHitMenu(hit, event.clientX, event.clientY);
  });
  const detail = document.querySelector("#hitDetail");
  if (detail) {
    detail.addEventListener("contextmenu", (event) => {
      const hit = deps.selectHits()[deps.getState().selectedHit];
      if (!hit || hit.type !== "TB" || !hit.tbGuid || !hit.entryId) return;
      event.preventDefault();
      openHitMenu(hit, event.clientX, event.clientY);
    });
  }
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target)) closeHitMenu();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeHitMenu(); });
  window.addEventListener("blur", closeHitMenu);
  menu.addEventListener("click", async (event) => {
    const button = event.target.closest ? event.target.closest("[data-hit-action]") : null;
    if (!button) return;
    const action = button.dataset.hitAction;
    const hit = deps.selectHits()[deps.getState().selectedHit];
    closeHitMenu();
    if (!hit) return;
    if (action === "insert") { deps.insertHit(deps.getState().selectedHit); return; }
    if (action === "copy-src") {
      try { await navigator.clipboard.writeText(String(hit.src || "")); deps.toast("已复制原文"); } catch (_) { deps.toast("复制失败"); }
      return;
    }
    if (action === "copy-tgt") {
      try { await navigator.clipboard.writeText(String(hit.tgt || "")); deps.toast("已复制译文"); } catch (_) { deps.toast("复制失败"); }
      return;
    }
    if (action === "edit") { deps.openTermEdit(hit.tbGuid, hit.entryId, hit); return; }
    if (action === "delete") {
      const ok = await deps.appConfirm({
        title: "删除术语条目？",
        body: "这个条目会从当前术语库移除。\n此操作不可撤销。",
        okText: "删除",
      });
      if (!ok) return;
      const req = deps.nextTermReq();
      deps.setTermDeletePending({ req, hit });
      try {
        const reply = await window.serapiHost.invokeEngineApi("termDeleteReq", [req, { tbGuid: hit.tbGuid, entryId: hit.entryId }]);
        if (!reply || !reply.ok) {
          deps.setTermDeletePending(null);
          deps.toast("删除失败：" + String(reply && (reply.error || reply.value && reply.value.err) || "memoQ 拒绝"));
        }
      } catch (err) {
        deps.setTermDeletePending(null);
        deps.toast("删除失败：" + String(err && err.message || err));
      }
    }
  });
}

let targetCaretController = null;

    return { init: initHitMenu, open: openHitMenu, close: closeHitMenu };
  }

  window.SerapiHitMenu = { create };
})();
