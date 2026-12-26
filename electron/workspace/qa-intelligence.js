/* QA configuration, live lint scheduling, confidence/ignore state and QA settings UI. */
(function () {
  if (window.SerapiQaIntelligence) return;

  function create(deps) {
    const window = deps.window;
    const document = deps.document;
    const state = deps.state;
    const localStorage = window.localStorage;
    const TagCore = deps.TagCore;
    const qaGate = window.SerapiAsyncCore.createGate();
    const getSegments = deps.getSegments;
    const selectQaIssues = deps.selectQaIssues;
    const setQaIssues = deps.setQaIssues;
    const getHits = deps.getHits;
    const isHitsPending = typeof deps.isHitsPending === "function" ? deps.isHitsPending : () => false;
    const getTagProfileUi = deps.getTagProfileUi;
    const getWorkspaceSource = deps.getWorkspaceSource;
    const getCurrentDocumentUrl = deps.getCurrentDocumentUrl;
    const sourceTokensFromRuns = deps.sourceTokensFromRuns;
    const buildTargetTokensFromDom = deps.buildTargetTokensFromDom;
    const isProjectNewlineToken = deps.isProjectNewlineToken;
    const renderQA = deps.renderQA;
    const toast = deps.toast;
    const loadSegmentDetail = deps.loadSegmentDetail;
    let qaConfig = null;
    let qaLintTimer = 0;

    function activeQaRuleCount() {
      const defaults = { digits: true, tags: true, width: true, terms: true, lineLength: true };
      const merged = Object.assign({}, defaults,
        (qaConfig && qaConfig.rules) || {}, localQaRules());
      return Object.keys(merged).filter((key) => merged[key] !== false).length;
    }

    function localQaRules() {
      try {
        const data = JSON.parse(localStorage.getItem("serapi:qaRules") || "{}");
        return data && typeof data === "object" ? data : {};
      } catch (_) { return {}; }
    }
    
    function localQaOptionOverrides() {
      try {
        const data = JSON.parse(localStorage.getItem("serapi:qaOptions") || "{}");
        return data && typeof data === "object" ? data : {};
      } catch (_) { return {}; }
    }
    
    function effectiveQaConfig() {
      const base = qaConfig || { rules: {}, options: {} };
      const localOptions = localQaOptionOverrides();
      const options = {};
      for (const rule of new Set([...Object.keys(base.options || {}), ...Object.keys(localOptions)])) {
        options[rule] = {
          ...(base.options && base.options[rule] || {}),
          ...(localOptions[rule] && typeof localOptions[rule] === "object" ? localOptions[rule] : {}),
        };
      }
      return { ...base, rules: { ...(base.rules || {}), ...localQaRules() }, options };
    }
    
    async function ensureQaConfig() {
      if (qaConfig) {
        return effectiveQaConfig();
      }
      try {
        const reply = await window.serapiHost.sidecar.call("qa.config", {});
        qaConfig = reply && reply.ok && reply.result
          ? { rules: reply.result.rules || {}, options: reply.result.options || {} }
          : { rules: {}, options: {} };
      } catch (_) {
        qaConfig = { rules: {}, options: {} };
      }
      return effectiveQaConfig();
    }
    
    function qaIssuesFromLint(result) {
      return (result && result.warnings || []).map((w) => ({
        severity: ["digits", "tags"].includes(w.rule) ? "error" : "warn",
        rule: w.label || w.rule || "",
        ruleKey: w.rule || "",
        msg: w.message || "",
        line: Math.max(0, Number(w.line) || 0),
        match: String(w.match || ""),
        side: String(w.side || ""),
        number: String(w.number || ""),
        sourceTerm: String(w.sourceTerm || ""),
        targetTerm: String(w.targetTerm || ""),
        lineText: String(w.lineText || ""),
        tagLabel: w.tagLabel || w.tagValue || "",
        tagNo: w.tagNo || "",
        tagMissing: !!w.tagMissing,
        tagForeign: w.tagForeign === true,
        tagCanonical: String(w.tagCanonical || ""),
        confidence: ["high", "medium", "low"].includes(w.confidence) ? w.confidence : "high",
        group: String(w.group || w.rule || ""),
      }));
    }
    
    function qaTermsFromHits() {
      return (Array.isArray(getHits()) ? getHits() : [])
        .filter((hit) => hit && hit.type === "TB" && hit.src && hit.tgt)
        .map((hit) => ({ source: String(hit.src), target: String(hit.tgt) }));
    }
    
    function qaHash(value) {
      let hash = 2166136261;
      const text = String(value || "");
      for (let i = 0; i < text.length; i += 1) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      return (hash >>> 0).toString(36);
    }
    
    function qaTextFingerprint(sourceTokens, targetTokens) {
      return qaHash(JSON.stringify([sourceTokens || [], targetTokens || []]));
    }
    
    function qaIgnoreScope(live) {
      const doc = String(getCurrentDocumentUrl() || "");
      return "qa:" + qaHash(doc + "|" + String(live && live.key || ""));
    }
    
    function qaIgnoreStore() {
      try {
        const data = JSON.parse(localStorage.getItem("serapi:qaIgnores") || "{}");
        return data && typeof data === "object" ? data : {};
      } catch (_) { return {}; }
    }
    
    function qaActiveIgnoreRules(live, fingerprint) {
      if (!live) return new Set();
      const store = qaIgnoreStore();
      const scope = qaIgnoreScope(live);
      const entry = store[scope];
      if (!entry || entry.fingerprint !== fingerprint) {
        if (entry) {
          delete store[scope];
          try { localStorage.setItem("serapi:qaIgnores", JSON.stringify(store)); } catch (_) {}
        }
        return new Set();
      }
      return new Set(Array.isArray(entry.rules) ? entry.rules.map(String) : []);
    }
    
    function qaIssueCount(issues) {
      return Array.isArray(issues) ? issues.length : 0;
    }
    
    function ignoreQaRuleAt(index) {
      const live = getSegments()[state.current];
      const issue = selectQaIssues()[Number(index)];
      if (!live || !issue || !issue.ruleKey) return;
      const source = TagCore.canonicalizeForQa(sourceTokensFromRuns(live), isProjectNewlineToken);
      const target = TagCore.canonicalizeForQa(buildTargetTokensFromDom(), isProjectNewlineToken);
      const fingerprint = qaTextFingerprint(source, target);
      const store = qaIgnoreStore();
      const scope = qaIgnoreScope(live);
      const old = store[scope] && store[scope].fingerprint === fingerprint && Array.isArray(store[scope].rules)
        ? store[scope].rules : [];
      store[scope] = { fingerprint, rules: Array.from(new Set(old.map(String).concat(String(issue.ruleKey)))) };
      try { localStorage.setItem("serapi:qaIgnores", JSON.stringify(store)); } catch (_) {}
      const remainingIssues = selectQaIssues().filter((item) => String(item.ruleKey) !== String(issue.ruleKey));
      setQaIssues(remainingIssues);
      live.qa = qaIssueCount(remainingIssues);
      renderQA();
      toast(`已忽略本段「${issue.rule || issue.ruleKey}」；正文变化后恢复检查`);
    }
    
    function scheduleLiveQaLint(seg, delay) {
      if (!seg || !seg.key || getWorkspaceSource() !== "engine-listRows") return;
      // E392: delay 0 means "next macrotask", but immediate requests are
      // coalesced with an in-flight hits refresh (its completion reschedules)
      // and an unfinished detail load (detail-ready reschedules). This keeps
      // QA from painting a transient result from stale hits/source.
      if (delay === 0) {
        if (isHitsPending(seg)) return;
        const segs = getSegments();
        const index = segs.indexOf(seg);
        const current = index >= 0 && state.current === index && segs[state.current] === seg;
        if (current && !seg._detailLoaded && !seg._detailUnavailable) return;
      }
      clearTimeout(qaLintTimer);
      const key = String(seg.key);
      const generation = qaGate.begin("qa");
      // 0 means "next macrotask" (the caller already coalesced in-flight
      // hits/detail work); missing/invalid delay keeps the 320ms debounce used
      // by typing and segment switches.
      const numericDelay = delay === undefined || delay === null || delay === '' ? NaN : Number(delay);
      const effectiveDelay = Number.isFinite(numericDelay) ? Math.max(0, numericDelay) : 320;
      qaLintTimer = setTimeout(async () => {
        if (!qaGate.isCurrent("qa", generation)) return;
        const live = getSegments()[state.current];
        if (!live || String(live.key) !== key) return;
        const host = window.serapiHost;
        if (!host || !host.lintEngine) return;
        try {
          const config = await ensureQaConfig();
          const projectQa = getTagProfileUi().getTagProfileSettings() || {};
          const source = TagCore.canonicalizeForQa(sourceTokensFromRuns(live), isProjectNewlineToken);
          const target = TagCore.canonicalizeForQa(buildTargetTokensFromDom(), isProjectNewlineToken);
          const lint = await host.lintEngine({
            rules: config.rules,
            options: config.options,
            source,
            target,
            terms: qaTermsFromHits(),
            lineLimit: Number(projectQa.lineLimit) || 0,
            rowLimit: Number(projectQa.rowLimit) || 0,
            maxLines: Number(projectQa.maxLines) || 0,
            compareSourceLines: !!projectQa.compareSourceLines,
            compareSourceMaxLine: !!projectQa.compareSourceMaxLine,
            weighted: projectQa.weighted !== false,
          });
          if (!qaGate.isCurrent("qa", generation)) return;
          if (lint && lint.ok && lint.result && lint.result.ok) {
            const ignored = qaActiveIgnoreRules(live, qaTextFingerprint(source, target));
            const remainingIssues = qaIssuesFromLint(lint.result).filter((issue) => !ignored.has(String(issue.ruleKey)));
            setQaIssues(remainingIssues);
            live.qa = qaIssueCount(remainingIssues);
            renderQA();
          }
        } catch (_) {}
      }, effectiveDelay);
    }
    
    const QA_RULE_LABELS = { digits: "数字", tags: "Tag", width: "全半角", terms: "术语", lineLength: "行长度" };
    
    function renderQaSettings() {
      const box = document.querySelector("#qaRules");
      if (!box) return;
      const config = effectiveQaConfig();
      const rules = config.rules || {};
      box.innerHTML = Object.keys(QA_RULE_LABELS).map((key) => {
        const on = rules[key] !== false;
        return `<button class="qa-toggle${on ? " active" : ""}" data-qa="${key}" aria-pressed="${on}">${QA_RULE_LABELS[key]}</button>`;
      }).join("");
      const summary = document.querySelector("#qaRulesSummary");
      if (summary) {
        const active = Object.keys(QA_RULE_LABELS).filter((key) => rules[key] !== false).map((key) => QA_RULE_LABELS[key]);
        summary.textContent = active.length ? active.join(" / ") : "未启用任何规则";
      }
      box.querySelectorAll(".qa-toggle").forEach((btn) => {
        btn.addEventListener("click", () => {
          const key = btn.dataset.qa;
          const next = !btn.classList.contains("active");
          const local = localQaRules();
          local[key] = next;
          try { localStorage.setItem("serapi:qaRules", JSON.stringify(local)); } catch (_) {}
          if (qaConfig) qaConfig.rules[key] = next;
          btn.classList.toggle("active", next);
          btn.setAttribute("aria-pressed", String(next));
          const seg = getSegments()[state.current];
          if (seg) { seg._detailLoaded = false; loadSegmentDetail(state.current); }
        });
      });
      const optionsBox = document.querySelector("#qaOptions");
      if (optionsBox) {
        const fields = [
          ["digits.ignoreYears", "数字：忽略年份"],
          ["digits.ignoreUrls", "数字：忽略 URL 内数字"],
          ["digits.ignoreListNumbers", "数字：忽略列表编号"],
          ["terms.caseSensitive", "术语：区分大小写"],
          ["width.checkPunctuation", "全半角：检查日中文本后半角标点"],
        ];
        const optionValue = (path) => {
          const [ruleName, optionName] = path.split(".");
          return !!((config.options || {})[ruleName] || {})[optionName];
        };
        optionsBox.innerHTML = fields.map(([path, label]) => (
          `<label class="settings-check"><input type="checkbox" data-qa-option="${path}"${optionValue(path) ? " checked" : ""}>${label}</label>`
        )).join("");
        optionsBox.querySelectorAll("[data-qa-option]").forEach((input) => {
          input.addEventListener("change", () => {
            const [ruleName, optionName] = String(input.dataset.qaOption || "").split(".");
            const local = localQaOptionOverrides();
            local[ruleName] = { ...(local[ruleName] || {}), [optionName]: !!input.checked };
            try { localStorage.setItem("serapi:qaOptions", JSON.stringify(local)); } catch (_) {}
            const seg = getSegments()[state.current];
            if (seg) scheduleLiveQaLint(seg, 0);
          });
        });
      }
    }
    
    async function initQaSettings() {
      await ensureQaConfig();
      renderQaSettings();
    }
    
    function openQaSettings() {
      const overlay = document.querySelector("#qaSettings");
      if (!overlay) return;
      overlay.hidden = false;
      initQaSettings();
    }
    
    function closeQaSettings() {
      const overlay = document.querySelector("#qaSettings");
      if (overlay) overlay.hidden = true;
    }

    return { activeQaRuleCount, scheduleLiveQaLint, initQaSettings, openQaSettings, closeQaSettings, ignoreQaRuleAt };
  }

  window.SerapiQaIntelligence = { create };
})();
