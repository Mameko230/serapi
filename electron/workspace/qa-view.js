/* QA list rendering. Issue collection/focus actions are injected. */
(function () {
  if (window.SerapiQaView) return;

  function create(deps) {
    const document = deps.document;
    const $ = deps.$;
    const $$ = deps.$$;
    const state = deps.state;
    const esc = deps.esc;
    const getSegments = deps.getSegments;
    const selectQaIssues = deps.selectQaIssues;
    const getQuoteIssues = deps.getQuoteIssues;
    const setQuoteIssues = deps.setQuoteIssues;
    const quoteIssuesFromLines = deps.quoteIssuesFromLines;
    const activeRuleCount = deps.activeRuleCount;
    const focusQA = deps.focusQA;
    const findQuoteOtherSide = deps.findQuoteOtherSide;
    const openQaSettings = deps.openQaSettings;

    function itemHtml(q, index) {
      return `<div class="qa-item ${q.severity}" data-index="${index}" tabindex="0">
        <div class="qa-icon">!</div><div class="qa-line">${q.line + 1}</div>
        <div><div class="qa-rule">${q.rule}</div><div class="qa-msg">${esc(q.msg)}</div>
        ${q.quoteFind ? `<button class="qa-quote-find" type="button" data-quote-find="${index}">找另一头</button>` : ""}</div></div>`;
    }

    function render() {
      const qaIssues = selectQaIssues();
      const seg = getSegments()[state.current];
      setQuoteIssues(seg ? quoteIssuesFromLines(seg.tgtLines || []) : []);
      const quoteIssues = getQuoteIssues();
      const allIssues = qaIssues.concat(quoteIssues);
      const errors = allIssues.filter((q) => q.severity === "error").length;
      const warnings = allIssues.filter((q) => q.severity === "warn").length;
      $("#qaCount").textContent = allIssues.length;
      const qualityBadge = document.querySelector("#railQualityCount");
      if (qualityBadge) qualityBadge.textContent = allIssues.length ? String(allIssues.length) : "";
      const severity = $("#qaSeverity");
      severity.innerHTML = allIssues.length
        ? `${errors ? '<i class="dot error"></i>' + errors + " 错误 " : ""}${warnings ? '<i class="dot warn"></i>' + warnings + " 警告" : ""}`
        : "无问题";
      if (!allIssues.length && !activeRuleCount()) {
        $("#qaSeverity").textContent = "未启用规则";
        $("#qaList").innerHTML = `<div class="empty-state compact">
          <svg viewBox="0 0 24 24"><path d="m12 3 2.6 5.2 5.7.8-4.1 4 1 5.7-5.2-2.7-5.2 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>
          <b>还没有启用检查规则</b><span>打开规则面板，选择需要提醒的项目。</span>
          <div class="empty-actions"><button class="primary-btn" type="button" data-qa-empty="open">添加第一条检查规则</button></div></div>`;
        document.querySelector("[data-qa-empty='open']")?.addEventListener("click", () => openQaSettings());
      } else {
        $("#qaList").innerHTML = allIssues.length
          ? allIssues.map((q, i) => itemHtml(q, i)).join("")
          : '<div class="rail-empty">当前段没有质量问题</div>';
      }
      $$("#qaList .qa-item").forEach((el) => {
        el.addEventListener("click", () => focusQA(Number(el.dataset.index)));
        el.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            focusQA(Number(el.dataset.index));
          }
        });
      });
      $$("#qaList [data-quote-find]").forEach((btn) => {
        btn.addEventListener("click", (event) => {
          event.stopPropagation();
          const index = Number(btn.dataset.quoteFind) - qaIssues.length;
          const issue = quoteIssues[index];
          if (issue) findQuoteOtherSide(issue);
        });
      });
    }

    return { itemHtml, render };
  }

  window.SerapiQaView = { create };
})();
