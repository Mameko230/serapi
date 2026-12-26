/* Local visual projection for existing canonical Tag pills. No identity or
   writeback mutation: data-tag-id/nativeRef stay owned by the DOM registry. */
(function () {
  if (window.SerapiTagProjection) return;

  function create(deps) {
    function foreignWarningTitle(fullLabel) {
      return `原文不存在的 tag：${fullLabel}。此 Tag 不符合原文，请检查译文。`;
    }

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
        const foreign = pill.getAttribute("data-tag-warning") === "foreign";
        const fullLabel = close && run.label
          ? String(run.label)
          : deps.displayLabel(run, rule, { full: true });
        const label = close ? fullLabel : deps.displayLabel(run, rule);
        const classes = ["tag-pill", "f3-tag", deps.pillClass(run, rule)];
        if (close) classes.push("f3-close");
        if (["color", "bold", "italic", "underline"].includes(rule.kind)) classes.push("f3-mapped");
        if (pill.classList.contains("is-pair-active")) classes.push("is-pair-active");
        if (foreign) classes.push("tag-foreign");
        pill.className = classes.join(" ");
        // setAttribute 取原值：初始 HTML 模板里的 esc() 会被解析器还原为同一字符串；
        // 此处再 esc 会双重转义，反而让 live DOM 的 data-label 与初始渲染不一致。
        pill.setAttribute("title", foreign ? foreignWarningTitle(fullLabel) : String(fullLabel || ""));
        pill.setAttribute("data-label", String(fullLabel || ""));
        if (foreign) pill.setAttribute("aria-label", foreignWarningTitle(fullLabel));
        else if (typeof pill.removeAttribute === "function") pill.removeAttribute("aria-label");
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

    // QA remains the single owner of "target Tag kind absent from source".
    // This only projects its canonical Tag identity onto the matching target
    // pills, using the same attribute/class/title path as tag-rule projection.
    function applyQaIssues(issues) {
      const keys = new Set();
      for (const issue of Array.isArray(issues) ? issues : []) {
        if (issue && issue.ruleKey === "tags" && issue.side === "target"
            && issue.tagForeign === true && issue.tagCanonical) {
          keys.add(String(issue.tagCanonical));
        }
      }
      const pills = deps.document.querySelectorAll("#codePane .b-target-line .tag-pill[data-tag-id]");
      let changed = 0;
      pills.forEach((pill) => {
        const token = deps.resolveToken(pill.getAttribute("data-tag-id"));
        const key = token && token.canonicalKey ? String(token.canonicalKey) : "";
        const warn = !!(key && keys.has(key));
        const had = pill.getAttribute("data-tag-warning") === "foreign";
        if (warn && !had) {
          pill.setAttribute("data-tag-warning", "foreign");
          changed += 1;
        } else if (!warn && had) {
          pill.removeAttribute("data-tag-warning");
          changed += 1;
        }
      });
      if (changed) refresh();
      return changed;
    }

    return { refresh, applyQaIssues };
  }

  window.SerapiTagProjection = { create };
})();
