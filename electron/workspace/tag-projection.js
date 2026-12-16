/* Local visual projection for existing canonical Tag pills. No identity or
   writeback mutation: data-tag-id/nativeRef stay owned by the DOM registry. */
(function () {
  if (window.SerapiTagProjection) return;

  function create(deps) {
    function refresh() {
      const pills = deps.document.querySelectorAll("#codePane .tag-pill[data-tag-id]");
      let updated = 0;
      pills.forEach((pill) => {
        const id = pill.getAttribute("data-tag-id");
        const token = deps.resolveToken(id);
        if (!token) return;
        const rule = deps.ruleFor(token) || { kind: "normal" };
        const run = { t: "tag", token, name: token.name || "", label: token.display || "" };
        const close = pill.classList.contains("f3-close");
        const fullLabel = close && run.label
          ? String(run.label)
          : deps.displayLabel(run, rule, { full: true });
        const label = close ? fullLabel : deps.displayLabel(run, rule);
        const classes = ["tag-pill", "f3-tag", deps.pillClass(run, rule)];
        if (close) classes.push("f3-close");
        if (["color", "bold", "italic", "underline"].includes(rule.kind)) classes.push("f3-mapped");
        if (pill.classList.contains("is-pair-active")) classes.push("is-pair-active");
        pill.className = classes.join(" ");
        // setAttribute 取原值：初始 HTML 模板里的 esc() 会被解析器还原为同一字符串；
        // 此处再 esc 会双重转义，反而让 live DOM 的 data-label 与初始渲染不一致。
        pill.setAttribute("title", String(fullLabel || ""));
        pill.setAttribute("data-label", String(fullLabel || ""));
        if (rule.kind === "color" && rule.color) pill.style.setProperty("--tag-accent", rule.color);
        else pill.style.removeProperty("--tag-accent");
        const depth = pill.querySelector(".f3-depth");
        const icon = deps.iconSrc(rule);
        const content = icon
          ? `<img class="tag-icon" src="${deps.esc(icon)}" alt="" draggable="false"><span>${deps.esc(label)}</span>`
          : deps.esc(label);
        // Mutate only the pill's children. The contenteditable host, its tag id,
        // adjacent text nodes and the current selection anchor stay in place.
        pill.innerHTML = '<span class="f3-dot" aria-hidden="true"></span>'
          + (depth ? depth.outerHTML : "") + content;
        updated += 1;
      });
      return updated;
    }
    return { refresh };
  }

  window.SerapiTagProjection = { create };
})();
