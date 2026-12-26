/* QA unified issue list: one severity axis, grouped by rule. */
(function () {
  if (window.SerapiQaView) return;

  function create(deps) {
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

    function severityOf(q) {
      return q && q.severity === "error" ? "error" : "warn";
    }

    function ruleKeyOf(q) {
      return String(q && (q.ruleKey || q.rule) || "其他");
    }

    // A row belongs to a rule card; the card already names the rule, so rows
    // only carry line + concrete reason (plus optional quote-jump action).
    function rowHtml(q, index) {
      const severity = severityOf(q);
      const lineNo = Math.max(0, Number(q.line) || 0) + 1;
      return `<div class="qa-item ${severity}" data-index="${index}" tabindex="0">
        <div class="qa-line">第 ${lineNo} 行</div>
        <div class="qa-msg">${esc(q.msg)}${q.quoteFind ? ` <button class="qa-quote-find" type="button" data-quote-find="${index}">找另一端</button>` : ""}</div>
      </div>`;
    }

    function groupEntries(allEntries, qaCount) {
      const groups = [];
      const byKey = new Map();
      for (const entry of allEntries) {
        const q = entry.q;
        const key = ruleKeyOf(q);
        let group = byKey.get(key);
        if (!group) {
          group = { key, label: String(q.rule || q.ruleKey || "其他"), entries: [], severity: severityOf(q) };
          byKey.set(key, group);
          groups.push(group);
        }
        group.entries.push(entry);
        if (severityOf(q) === "error") group.severity = "error";
      }
      const rank = { error: 0, warn: 1 };
      groups.sort((a, b) => rank[a.severity] - rank[b.severity]);
      for (const group of groups) group.entries.sort((a, b) => (Number(a.q.line) || 0) - (Number(b.q.line) || 0) || a.idx - b.idx);
      return groups.map((group) => {
        const ignoreIndex = group.entries.find((entry) => entry.idx < qaCount && entry.q.ruleKey);
        const ignore = ignoreIndex
          ? `<button class="qa-group-ignore" type="button" data-qa-group-ignore="${ignoreIndex.idx}" title="忽略本段当前正文的该规则；正文变化后恢复">忽略此规则</button>`
          : "";
        return `<section class="qa-group-card ${group.severity}" data-qa-group="${esc(group.key)}">
          <div class="qa-group-head">
            <span class="qa-group-icon" aria-hidden="true">!</span>
            <span class="qa-group-title">${esc(group.label)}</span>
            <span class="qa-group-count">${group.entries.length} 处</span>
            ${ignore}
          </div>
          <div class="qa-group-rows">${group.entries.map((entry) => rowHtml(entry.q, entry.idx)).join("")}</div>
        </section>`;
      }).join("");
    }

    function summaryHtml(errors, warnings) {
      const bits = [];
      if (errors) bits.push(`<span class="qa-summary-chip error"><i class="dot error"></i>${errors} 错误</span>`);
      if (warnings) bits.push(`<span class="qa-summary-chip warn"><i class="dot warn"></i>${warnings} 提醒</span>`);
      return bits.join("");
    }

    // The same lint result can be applied twice (e.g. cached hits followed by
    // an identical background refresh). Rebuilding the list for an identical
    // visible result makes the rail flicker for no reason; skip those writes.
    let lastRenderSignature = "";

    function render() {
      const qaIssues = selectQaIssues();
      if (typeof deps.applyQaTagWarnings === "function") deps.applyQaTagWarnings(qaIssues);
      const seg = getSegments()[state.current];
      setQuoteIssues(seg ? quoteIssuesFromLines(seg.tgtLines || []) : []);
      const quoteIssues = getQuoteIssues();
      // One flat array is the sole source for badge, header counts and list.
      const allIssues = qaIssues.concat(quoteIssues);
      const allEntries = allIssues.map((q, idx) => ({ q, idx }));
      const errors = allEntries.filter((entry) => severityOf(entry.q) === "error").length;
      const warnings = allEntries.length - errors;
      const renderSignature = JSON.stringify([
        state.current,
        seg && seg.key || "",
        activeRuleCount(),
        qaIssues.length,
        errors,
        warnings,
        allIssues.map((q, idx) => [
          idx,
          q && q.severity || "",
          q && (q.ruleKey || q.rule) || "",
          q && q.rule || "",
          q && q.msg || "",
          Math.max(0, Number(q && q.line) || 0),
          q && q.quoteFind ? 1 : 0,
        ]),
      ]);
      if (renderSignature === lastRenderSignature) return;
      lastRenderSignature = renderSignature;
      $("#qaCount").textContent = String(allIssues.length);
      const qualityBadge = document.querySelector("#railQualityCount");
      if (qualityBadge) qualityBadge.textContent = allIssues.length ? String(allIssues.length) : "";
      const severity = $("#qaSeverity");
      if (allIssues.length) {
        severity.innerHTML = summaryHtml(errors, warnings);
      } else if (!activeRuleCount()) {
        severity.textContent = "未启用规则";
      } else {
        severity.textContent = "无问题";
      }
      if (!allIssues.length && !activeRuleCount()) {
        $("#qaList").innerHTML = `<div class="empty-state compact">
          <svg viewBox="0 0 24 24"><path d="m12 3 2.6 5.2 5.7.8-4.1 4 1 5.7-5.2-2.7-5.2 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>
          <b>还没有启用检查规则</b><span>打开规则面板，选择需要提醒的项目。</span>
          <div class="empty-actions"><button class="primary-btn" type="button" data-qa-empty="open">添加第一条检查规则</button></div></div>`;
        document.querySelector("[data-qa-empty='open']")?.addEventListener("click", () => openQaSettings());
      } else if (!allIssues.length) {
        $("#qaList").innerHTML = '<div class="rail-empty">当前段没有质量问题</div>';
      } else {
        $("#qaList").innerHTML = groupEntries(allEntries, qaIssues.length);
      }
      $$("#qaList .qa-item").forEach((el) => {
        el.addEventListener("click", (event) => {
          if (event.target.closest && event.target.closest("[data-quote-find]")) return;
          focusQA(Number(el.dataset.index));
        });
        el.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            focusQA(Number(el.dataset.index));
          }
        });
      });
      $$("#qaList [data-qa-group-ignore]").forEach((btn) => {
        btn.addEventListener("click", (event) => {
          event.stopPropagation();
          ignoreQaRule(Number(btn.dataset.qaGroupIgnore));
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

    return { rowHtml, groupEntries, render };
  }

  window.SerapiQaView = { create };
})();
