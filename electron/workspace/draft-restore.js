// draft-restore.js —— 草稿恢复对话框（E298：草稿 = 崩溃日志，只显式恢复，绝不自动覆盖）
// 行为约定：detail 到达后发现可恢复草稿时，由 segment-detail 经 app.js 调 open()；
// 用户在三态（恢复/丢弃/取消）中选择，Promise 决议 'restore' | 'discard' | 'cancel'。
(function () {
  if (window.SerapiDraftRestore) return;
  'use strict';
  function create(deps) {
    const { document, esc } = deps;
    let overlay = null;
    let resolver = null;

    function ensureOverlay() {
      if (overlay) return overlay;
      overlay = document.createElement("div");
      overlay.className = "confirm";
      overlay.id = "draftRestoreOverlay";
      overlay.hidden = true;
      overlay.innerHTML = `
        <div class="confirm-card draft-restore-card" role="dialog" aria-modal="true">
          <div class="confirm-title" data-role="title">发现本地草稿</div>
          <div class="confirm-body">
            <div class="draft-restore-hint" data-role="hint"></div>
            <div class="draft-restore-cols">
              <div class="draft-restore-col">
                <div class="draft-restore-col-title">服务器当前</div>
                <pre data-role="server"></pre>
              </div>
              <div class="draft-restore-col draft-restore-col-local">
                <div class="draft-restore-col-title">本地草稿</div>
                <pre data-role="draft"></pre>
              </div>
            </div>
          </div>
          <div class="confirm-actions">
            <button class="ghost-btn" data-role="cancel">稍后决定</button>
            <button class="ghost-btn" data-role="discard">丢弃草稿</button>
            <button class="danger-btn" data-role="restore">恢复草稿</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      overlay.querySelector('[data-role="cancel"]').addEventListener("click", () => finish("cancel"));
      overlay.querySelector('[data-role="discard"]').addEventListener("click", () => finish("discard"));
      overlay.querySelector('[data-role="restore"]').addEventListener("click", () => finish("restore"));
      return overlay;
    }

    function linesHtml(lines, other, markLocal) {
      const list = Array.isArray(lines) && lines.length ? lines : [""];
      const otherList = Array.isArray(other) && other.length ? other : [""];
      return list.map((text, i) => {
        const differs = String(text) !== String(otherList[i] !== undefined ? otherList[i] : "");
        const cls = differs ? (markLocal ? "draft-restore-line diff local" : "draft-restore-line diff") : "draft-restore-line";
        return `<span class="${cls}"><span class="draft-restore-no">${String(i + 1).padStart(2, "0")}</span>${esc(String(text)) || "&nbsp;"}</span>`;
      }).join("");
    }

    function open(options) {
      const opts = options || {};
      const el = ensureOverlay();
      el.querySelector('[data-role="title"]').textContent = String(opts.title || "发现本地草稿");
      el.querySelector('[data-role="hint"]').textContent = String(opts.hint
        || "该段存在未写回的本地草稿。请逐行比对后选择：恢复草稿、丢弃草稿，或稍后决定（下次进入该段会再次询问）。");
      const server = Array.isArray(opts.serverLines) ? opts.serverLines : [];
      const draft = Array.isArray(opts.draftLines) ? opts.draftLines : [];
      el.querySelector('[data-role="server"]').innerHTML = linesHtml(server, draft, false);
      el.querySelector('[data-role="draft"]').innerHTML = linesHtml(draft, server, true);
      el.hidden = false;
      return new Promise((resolve) => {
        if (resolver) resolver("cancel");
        resolver = resolve;
      });
    }

    function finish(value) {
      if (overlay) overlay.hidden = true;
      const resolve = resolver;
      resolver = null;
      if (resolve) resolve(value);
    }

    function hasPending() { return !!resolver; }

    return { open, finish, hasPending };
  }

  window.SerapiDraftRestore = { create };
})();
