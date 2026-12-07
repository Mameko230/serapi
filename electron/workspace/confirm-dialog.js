/* App confirm overlay: one pending resolver, no P0 semantics. */
(function () {
  if (window.SerapiConfirmDialog) return;

  function create(deps) {
    const document = deps.document;
    let resolver = null;

    function ask(options) {
      const overlay = document.querySelector("#confirmOverlay");
      if (!overlay) return Promise.resolve(false);
      const opts = options || {};
      document.querySelector("#confirmTitle").textContent = String(opts.title || "确认操作");
      document.querySelector("#confirmBody").textContent = String(opts.body || "");
      document.querySelector("#confirmOk").textContent = String(opts.okText || "确定");
      overlay.hidden = false;
      return new Promise((resolve) => {
        if (resolver) resolver(false);
        resolver = resolve;
      });
    }

    function finish(value) {
      const overlay = document.querySelector("#confirmOverlay");
      if (overlay) overlay.hidden = true;
      const resolve = resolver;
      resolver = null;
      if (resolve) resolve(!!value);
    }

    function hasPending() { return !!resolver; }

    return { ask, finish, hasPending };
  }

  window.SerapiConfirmDialog = { create };
})();
