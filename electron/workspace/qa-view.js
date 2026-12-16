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
    const ignoreQaRule = deps.ignoreQaRule || (() => {});

    function confidenceOf(q) {
      return q && ["high", "medium", "low"].includes(q.confidence) ? q.confidence : "high";
    }

    function itemHtml(q, index, allowIgnore) {
      return `<div class="qa-item ${q.severity}" data-index="${index}" tabindex="0">
        <div class="qa-icon">!</div><div class="qa-line">${q.line + 1}</div>
        <div><div class="qa-rule">${q.rule}</div><div class="qa-msg">${esc(q.msg)}</div>
        ${q.quoteFind ? `<button class="qa-quote-find" type="button" data-quote-find="${index}">找另一头</button>` : ""}
        ${allowIgnore ? `<button class="qa-ignore" type="button" data-qa-ignore="${index}" title="仅忽略本段当前正文的此类提示；文本一变即失效">忽略此规则</button>` : ""}</div></div>`;
    }

    function groupEntries(entries, qaCount) {
      const groups = [];
      const byKey = new Map();
      for (const entry of entries) {
        const q = entry.q;
        const key = [q.ruleKey || q.rule || "", q.line || 0, q.side || "",
          q.group || q.ruleKey || q.rule || ""].join("\u0000");
        let group = byKey.get(key);
        if (!group) {
          group = { q, items: [] };
          byKey.set(key, group);
          groups.push(group);
        }
        group.items.push(entry);
      }
      return groups.map((group) => {
        if (group.items.length === 1) {
          const only = group.items[0];
          return itemHtml(group.q, only.idx, only.idx < qaCount);
        }
        const children = group.items.map((entry) => itemHtml(entry.q, entry.idx, entry.idx < qaCount)).join("");
        return `<details class="qa-group"><summary class="qa-group-summary"><span class="qa-rule">${esc(group.q.rule)}</span><span class="qa-group-count">${group.items.length} 条同类</span></summary><div class="qa-group-items">${children}</div></details>`;
      }).join("");
    }

    function render() {
      const qaIssues = selectQaIssues();
      const seg = getSegments()[state.current];
      setQuoteIssues(seg ? quoteIssuesFromLines(seg.tgtLines || []) : []);
      const quoteIssues = getQuoteIssues();
      const allIssues = qaIssues.concat(quoteIssues);
      const allEntries = allIssues.map((q, idx) => ({ q, idx, confidence: confidenceOf(q) }));
      const mainEntries = allEntries.filter((entry) => entry.confidence === "high");
      const tipEntries = allEntries.filter((entry) => entry.confidence !== "high");
      const errors = mainEntries.filter((entry) => entry.q.severity === "error").length;
      const warnings = mainEntries.filter((entry) => entry.q.severity === "warn").length;
      $("#qaCount").textContent = mainEntries.length;
      const qualityBadge = document.querySelector("#railQualityCount");
      if (qualityBadge) qualityBadge.textContent = mainEntries.length ? String(mainEntries.length) : "";
      const severity = $("#qaSeverity");
      if (allIssues.length) {
        const bits = [];
        if (errors) bits.push('<i class="dot error"></i>' + errors + " 错误 ");
        if (warnings) bits.push('<i class="dot warn"></i>' + warnings + " 警告");
        if (tipEntries.length) bits.push(`${tipEntries.length} 待确认`);
        severity.innerHTML = bits.join(" · ");
      } else {
        severity.textContent = "无问题";
      }
      if (!allIssues.length && !activeRuleCount()) {
        $("#qaSeverity").textContent = "未启用规则";
        $("#qaList").innerHTML = `<div class="empty-state compact">
          <svg viewBox="0 0 24 24"><path d="m12 3 2.6 5.2 5.7.8-4.1 4 1 5.7-5.2-2.7-5.2 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>
          <b>还没有启用检查规则</b><span>打开规则面板，选择需要提醒的项目。</span>
          <div class="empty-actions"><button class="primary-btn" type="button" data-qa-empty="open">添加第一条检查规则</button></div></div>`;
        document.querySelector("[data-qa-empty='open']")?.addEventListener("click", () => openQaSettings());
      } else if (!allIssues.length) {
        $("#qaList").innerHTML = '<div class="rail-empty">当前段没有质量问题</div>';
      } else {
        const html = [];
        if (mainEntries.length) html.push(groupEntries(mainEntries, qaIssues.length));
        else html.push('<div class="rail-empty">当前段没有高置信问题</div>');
        if (tipEntries.length) {
          html.push(`<details class="qa-tips"><summary class="qa-tips-summary">提示 / 待确认 · ${tipEntries.length}</summary><div class="qa-tips-items">${groupEntries(tipEntries, qaIssues.length)}</div></details>`);
        }
        $("#qaList").innerHTML = html.join("");
      }
      $$("#qaList .qa-item").forEach((el) => {
        el.addEventListener("click", (event) => {
          if (event.target.closest && event.target.closest("[data-qa-ignore]")) return;
          focusQA(Number(el.dataset.index));
        });
        el.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            focusQA(Number(el.dataset.index));
          }
        });
      });
      $$("#qaList [data-qa-ignore]").forEach((btn) => {
        btn.addEventListener("click", (event) => {
          event.stopPropagation();
          ignoreQaRule(Number(btn.dataset.qaIgnore));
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
