/* Hits view: row reconciliation and full render. DOM/state are injected. */
(function () {
  if (window.SerapiHitsView) return;

  function create(deps) {
    const document = deps.document;
    const $ = deps.$;
    const state = deps.state;
    const selectHits = deps.selectHits;
    const visibleHits = deps.visibleHits;
    const visibleHitRows = deps.visibleHitRows;
    const hitsRenderSignature = deps.hitsRenderSignature;
    const hitTagStats = deps.hitTagStats;
    const hitDomKey = deps.hitDomKey;
    const termBaseDisplayName = deps.termBaseDisplayName;
    const tmHitSameDocument = deps.tmHitSameDocument;
    const esc = deps.esc;
    const selectHit = deps.selectHit;
    const insertHit = deps.insertHit;
    const jumpToTmHit = deps.jumpToTmHit;
    const renderHitDetail = deps.renderHitDetail;
    const bindHitsEmptyActions = deps.bindHitsEmptyActions;
    const scheduleTermHighlights = deps.scheduleTermHighlights;
    const requestTermBaseNames = deps.requestTermBaseNames;
    const isLoading = deps.isLoading;
    const getError = deps.getError;
    const getCurrentNo = deps.getCurrentNo;

    let lastSignature = "";
    let pendingJump = null;

    function jumpButtonInnerHtml() {
      return '<span class="hit-jump-label">跳转</span><span class="hit-jump-busy"><span class="hit-jump-spinner" aria-hidden="true"></span>定位中…</span>';
    }

    function jumpButtonHtml(index) {
      return `<button class="hit-jump" type="button" data-hit-jump="${index}" title="跳到同一文档中的对应段">${jumpButtonInnerHtml()}</button>`;
    }

    function applyJumpButtonState() {
      const buttons = document.querySelectorAll("#hitList [data-hit-jump]") || [];
      Array.from(buttons).forEach((btn) => {
        const active = !!pendingJump && String(btn.dataset.hitJump) === String(pendingJump.index);
        btn.disabled = !!pendingJump;
        btn.classList.toggle("is-loading", active);
        if (active) btn.setAttribute("aria-busy", "true");
        else btn.removeAttribute("aria-busy");
      });
    }

    function cancelPendingJump() {
      if (!pendingJump) return;
      pendingJump = null;
      applyJumpButtonState();
    }

    function reset() { lastSignature = ""; }

    function rowHtml(hit, index, position) {
      const typeClass = `hit-type-${String(hit.type || "").toLowerCase()}`;
      const rateText = hit.type === "TM" ? String(hit.rate || "TM") : hit.type;
      const tbLabel = hit.type === "TB" ? termBaseDisplayName(hit) : "";
      const stats = hitTagStats(hit);
      const inlineTag = stats.tags
        ? `<span class="hit-tag-inline" title="该命中带 Tag">Tag ×${stats.tags}</span>` : "";
      const jump = tmHitSameDocument(hit)
        ? jumpButtonHtml(index) : "";
      const key = hitDomKey(hit);
      return `<div class="hit ${typeClass} ${index === state.selectedHit ? "selected" : ""}" data-index="${index}" data-hit-key="${key}" tabindex="0" title="Ctrl+${position + 1} 插入">
        <div class="hit-no">${position + 1}</div>
        <div class="hit-rate ${hit.type === "TB" ? "tb" : (hit.type === "AR" ? "ar" : "")}">${rateText}</div>
        <div class="hit-text">
          <div class="hit-line"><div class="hit-src">${esc(hit.src)}</div>${tbLabel ? `<span class="hit-tb-inline">· ${esc(tbLabel)}</span>` : ""}</div>
          <div class="hit-line"><div class="hit-tgt">${esc(hit.tgt)}</div>${inlineTag}${jump}</div>
        </div></div>`;
    }

    function bindHitRow(el) {
      if (!el || el.dataset.bound === "1") return;
      el.dataset.bound = "1";
      const choose = () => { if (isLoading()) return; selectHit(Number(el.dataset.index)); };
      el.addEventListener("click", choose);
      el.addEventListener("dblclick", (event) => {
        event.preventDefault();
        if (isLoading()) return;
        insertHit(Number(el.dataset.index));
      });
      el.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (isLoading()) return;
          choose();
        }
      });
    }

    function bindJump(btn) {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        if (isLoading() || pendingJump) return;
        const index = Number(btn.dataset.hitJump);
        const next = selectHits()[index];
        if (!next) return;
        pendingJump = { index, hitKey: hitDomKey(next) };
        applyJumpButtonState();
        Promise.resolve(jumpToTmHit(next)).catch(() => {}).finally(() => {
          if (pendingJump && pendingJump.index === index && pendingJump.hitKey === hitDomKey(next)) {
            pendingJump = null;
            applyJumpButtonState();
          }
        });
      });
    }

    function updateRows(rows) {
      const hitList = $("#hitList");
      if (!hitList) return;
      const existing = new Map();
      for (const el of Array.from(hitList.querySelectorAll(".hit"))) {
        const key = el.dataset.hitKey || "";
        if (!key || existing.has(key)) el.remove();
        else existing.set(key, el);
      }
      let previous = null;
      const seen = new Set();
      rows.forEach(({ hit, index }, position) => {
        const typeClass = `hit-type-${String(hit.type || "").toLowerCase()}`;
        const rateText = hit.type === "TM" ? String(hit.rate || "TM") : hit.type;
        const stats = hitTagStats(hit);
        const jump = tmHitSameDocument(hit);
        const key = hitDomKey(hit);
        let el = existing.get(key);
        if (!seen.has(key) && el) {
          seen.add(key);
          el.className = `hit ${typeClass} ${index === state.selectedHit ? "selected" : ""}`;
          el.dataset.index = String(index);
          el.dataset.hitKey = key;
          el.title = `Ctrl+${position + 1} 插入`;
          const no = el.querySelector(".hit-no");
          const rate = el.querySelector(".hit-rate");
          const src = el.querySelector(".hit-src");
          const tgt = el.querySelector(".hit-tgt");
          if (no) no.textContent = String(position + 1);
          if (rate) {
            rate.textContent = rateText;
            rate.className = `hit-rate ${hit.type === "TB" ? "tb" : (hit.type === "AR" ? "ar" : "")}`;
          }
          if (src) src.textContent = String(hit.src || "");
          if (tgt) tgt.textContent = String(hit.tgt || "");
          const oldTag = el.querySelector(".hit-tag-inline");
          if (stats.tags && !oldTag) {
            const badge = document.createElement("span");
            badge.className = "hit-tag-inline";
            badge.title = "该命中带 Tag";
            badge.textContent = `Tag ×${stats.tags}`;
            tgt?.after(badge);
          } else if (!stats.tags && oldTag) oldTag.remove();
          const oldJump = el.querySelector("[data-hit-jump]");
          if (jump && !oldJump) {
            const btn = document.createElement("button");
            btn.innerHTML = jumpButtonInnerHtml();
            btn.className = "hit-jump"; btn.type = "button"; btn.dataset.hitJump = String(index);
            btn.title = "跳到同一文档中的对应段";
            bindJump(btn);
            tgt?.after(btn);
          } else if (!jump && oldJump) oldJump.remove();
        } else {
          const holder = document.createElement("div");
          holder.innerHTML = rowHtml(hit, index, position);
          el = holder.firstElementChild;
          seen.add(key);
        }
        bindHitRow(el);
        el.querySelectorAll("[data-hit-jump]").forEach(bindJump);
        if (previous) {
          if (previous.nextElementSibling !== el) previous.after(el);
        } else if (hitList.firstElementChild !== el) {
          hitList.prepend(el);
        }
        previous = el;
      });
      while (previous && previous.nextElementSibling) previous.nextElementSibling.remove();
      if (!rows.length) hitList.innerHTML = "";
    }

    function renderHits() {
      const hits = selectHits();
      const list = visibleHits();
      const loading = !!isLoading();
      const hitList = $("#hitList");
      const section = hitList && hitList.closest ? hitList.closest(".hits-section") : null;
      if (section && section.classList) section.classList.toggle("is-loading", loading);
      if (hitList && hitList.classList) hitList.classList.toggle("hits-stale", loading);
      if (hitList && typeof hitList.setAttribute === "function") {
        hitList.setAttribute("aria-busy", loading ? "true" : "false");
      }
      const loadingHint = $("#hitsLoadingHint");
      if (loadingHint) {
        loadingHint.hidden = !loading;
        if (loading) {
          const no = Number(getCurrentNo && getCurrentNo()) || 0;
          loadingHint.textContent = no ? `正在读取第 ${no} 段记忆与术语…` : "正在读取记忆与术语…";
        }
      }
      // A new row's read may reuse the previous list as dimmed context until
      // data arrives. Never replace it with a skeleton or rebuild the pane.
      if (loading && !list.length) return;
      const hitCountEl = $("#hitCount");
      if (hitCountEl && hitCountEl.textContent !== String(list.length)) hitCountEl.textContent = String(list.length);
      const counts = {
        all: hits.length,
        TM: hits.filter((hit) => hit.type === "TM").length,
        TB: hits.filter((hit) => hit.type === "TB").length,
        AR: hits.filter((hit) => hit.type === "AR").length,
      };
      document.querySelectorAll("#hitFilters .mini-filter").forEach((btn) => {
        const type = btn.dataset.type;
        const label = type === "all" ? "全部" : type;
        const value = String(counts[type] || 0);
        if (btn.dataset.count === value) return;
        btn.dataset.count = value;
        btn.innerHTML = `${label}<span class="hit-filter-count">${value}</span>`;
      });
      const rows = visibleHitRows();
      const error = getError();
      if (!list.length && error) {
        $("#hitList").innerHTML = `<div class="empty-state compact">
          <svg viewBox="0 0 24 24"><path d="M12 3 3 20h18z"/><path d="M12 9v5M12 17h.01"/></svg>
          <b>记忆与术语读取失败</b><span>${esc(error)}</span>
          <div class="empty-actions"><button class="primary-btn" type="button" data-hits-retry>重试</button><button class="text-btn" type="button" data-hits-open>打开 memoQ</button></div></div>`;
        bindHitsEmptyActions();
        renderHitDetail();
        return;
      }
      const inlineError = error && hits.length
        ? `<div class="hits-error-inline">刷新失败：${esc(error)} <button class="text-btn" type="button" data-hits-retry>重试</button></div>`
        : "";
      const empty = hits.length
        ? `<div class="empty-state compact"><b>当前筛选没有命中</b><span>当前段有 ${hits.length} 条命中，但都不属于这个类型。</span><div class="empty-actions"><button class="ghost-btn" type="button" data-hits-clear-filter>查看全部</button></div></div>`
        : `<div class="empty-state compact"><svg viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/></svg><b>当前段没有记忆或术语命中</b><span>可以继续翻译，或打开 memoQ 选择其他段。</span><div class="empty-actions"><button class="ghost-btn" type="button" data-hits-open>打开 memoQ</button></div></div>`;
      const signature = hitsRenderSignature(rows);
      if (!inlineError && rows.length && signature === lastSignature
          && hitList.querySelector(".hit")) return;
      lastSignature = signature;
      if (!inlineError && rows.length) {
        updateRows(rows);
      } else {
        hitList.innerHTML = inlineError + (rows.length
          ? rows.map(({ hit, index }, position) => rowHtml(hit, index, position)).join("")
          : empty);
        hitList.querySelectorAll(".hit").forEach(bindHitRow);
        hitList.querySelectorAll("[data-hit-jump]").forEach(bindJump);
      }
      bindHitsEmptyActions();
      applyJumpButtonState();
      renderHitDetail();
      scheduleTermHighlights();
      requestTermBaseNames();
    }

    const DIFF_ONLY_CONTEXT = 14;
    const DIFF_MAX_CELLS = 400000;
    let diffOnly = false;
    let diffOnlyKey = null;

    // “只看差异” is a transient reading aid. Reset it whenever the segment or
    // the selected hit changes so an active state never leaks to another hit.
    function diffContextKey(hit) {
      const current = state && state.current != null ? state.current : "";
      const filter = state && state.hitFilter != null ? state.hitFilter : "";
      let hitKey = "";
      try { hitKey = hitDomKey(hit); } catch (_) { hitKey = ""; }
      return String(current) + "\u0001" + String(filter) + "\u0001" + hitKey;
    }

    function diffOnlyFor(hit) {
      const key = diffContextKey(hit);
      if (key !== diffOnlyKey) {
        diffOnlyKey = key;
        diffOnly = false;
      }
      return diffOnly;
    }

    function setDiffOnly(value) {
      diffOnly = !!value;
      return diffOnly;
    }

    function diffTokens(text) {
      const value = String(text || "");
      if (!value) return [];
      try {
        if (typeof Intl !== "undefined" && Intl.Segmenter) {
          const parts = Array.from(new Intl.Segmenter("ja", { granularity: "word" }).segment(value), (item) => item.segment);
          if (parts.length <= 220) return parts;
        }
      } catch (_) {}
      return Array.from(value);
    }

    function lcsDiff(a, b) {
      const n = a.length;
      const m = b.length;
      const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
      for (let i = n - 1; i >= 0; i -= 1) {
        for (let j = m - 1; j >= 0; j -= 1) {
          dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
      const ops = [];
      let i = 0;
      let j = 0;
      while (i < n && j < m) {
        if (a[i] === b[j]) { ops.push({ t: "equal", v: a[i] }); i += 1; j += 1; }
        else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ t: "del", v: a[i] }); i += 1; }
        else { ops.push({ t: "add", v: b[j] }); j += 1; }
      }
      while (i < n) ops.push({ t: "del", v: a[i++] });
      while (j < m) ops.push({ t: "add", v: b[j++] });
      return ops;
    }

    function diffPlainText(text) {
      return String(text || "")
        .replace(/\[[^\]]*\]/g, " ")
        .replace(/\b(?:mq:[A-Za-z0-9:_-]+|mqrxt|mqch)\b/gi, " ")
        .replace(/\s+/g, " ").trim();
    }

    function hitRateValue(hit) {
      const value = parseFloat(String((hit && hit.rate) ?? "").replace(/[^0-9.]/g, ""));
      return Number.isFinite(value) ? value : 0;
    }

    function structureStats(seg, hit) {
      const count = (runs) => {
        let tags = 0;
        let newlines = 0;
        for (const line of Array.isArray(runs) ? runs : []) {
          for (const run of Array.isArray(line) ? line : []) {
            if (!run) continue;
            if (run.t === "newline") { newlines += 1; continue; }
            if (run.t !== "tag") continue;
            if (deps.isNewlineTag(run.name, run.display || run.label)) newlines += 1;
            else tags += 1;
          }
        }
        return { tags, newlines };
      };
      const current = count(deps.runsFor(seg, "src"));
      const tokens = Array.isArray(hit && hit.srcTokens) ? hit.srcTokens : [];
      let tags = 0;
      let newlines = 0;
      for (const token of tokens) {
        if (!token) continue;
        if (token.t === "newline") { newlines += 1; continue; }
        if (token.t !== "tag") continue;
        if (deps.isNewlineTag(token.name, token.display || token.label)) newlines += 1;
        else tags += 1;
      }
      return { current, candidate: { tags, newlines } };
    }

    function pushDiffOp(ops, t, v) {
      const value = String(v == null ? "" : v);
      if (!value) return;
      const last = ops[ops.length - 1];
      if (last && last.t === t) last.v += value;
      else ops.push({ t, v: value });
    }

    function diffOps(current, candidate) {
      const a = diffTokens(current);
      const b = diffTokens(candidate);
      let start = 0;
      while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
      let endA = a.length;
      let endB = b.length;
      while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA -= 1; endB -= 1; }
      const midA = a.slice(start, endA);
      const midB = b.slice(start, endB);
      const ops = [];
      for (let i = 0; i < start; i += 1) pushDiffOp(ops, "equal", a[i]);
      // Common prefix/suffix is removed above. For a very long unrelated
      // middle, skip the O(n*m) table and report one delete run + one add run.
      if (midA.length && midB.length && midA.length * midB.length <= DIFF_MAX_CELLS) {
        for (const op of lcsDiff(midA, midB)) pushDiffOp(ops, op.t, op.v);
      } else {
        for (const token of midA) pushDiffOp(ops, "del", token);
        for (const token of midB) pushDiffOp(ops, "add", token);
      }
      for (let i = endA; i < a.length; i += 1) pushDiffOp(ops, "equal", a[i]);
      return ops;
    }

    function collapseEqualRuns(ops) {
      if (!ops.some((op) => op.t !== "equal")) return ops;
      return ops.map((op, index) => {
        if (op.t !== "equal") return op;
        const chars = Array.from(op.v);
        if (chars.length <= DIFF_ONLY_CONTEXT * 2 + 1) return op;
        const prevChange = index > 0 && ops[index - 1].t !== "equal";
        const nextChange = index < ops.length - 1 && ops[index + 1].t !== "equal";
        const head = prevChange ? chars.slice(0, DIFF_ONLY_CONTEXT).join("") : "";
        const tail = nextChange ? chars.slice(-DIFF_ONLY_CONTEXT).join("") : "";
        let value = "…";
        if (head && tail) value = `${head}…${tail}`;
        else if (head) value = `${head}…`;
        else if (tail) value = `…${tail}`;
        return { t: "equal", v: value };
      });
    }

    // Current-only text is a red "−" mark on the 当前原文 row; TM-only text is
    // a jade "＋" mark on the TM 原文文本 row. Both texts stay real/readable.
    function diffMarkHtml(kind, text) {
      const add = kind === "add";
      const cls = add ? "tm-inline-add" : "tm-inline-del";
      const label = add ? "TM 多出" : "TM 缺少";
      const sign = add ? "＋" : "−";
      return `<span class="${cls}" title="${label}" aria-label="${label}：${esc(text)}"><span class="tm-inline-badge" aria-hidden="true">${sign}</span>${esc(text)}</span>`;
    }

    function diffRowsHtml(ops) {
      let currentHtml = "";
      let candidateHtml = "";
      for (const op of ops) {
        if (op.t === "equal") {
          const equal = `<span class="diff-equal">${esc(op.v)}</span>`;
          currentHtml += equal;
          candidateHtml += equal;
        } else if (op.t === "del") {
          currentHtml += diffMarkHtml("del", op.v);
        } else {
          candidateHtml += diffMarkHtml("add", op.v);
        }
      }
      return { currentHtml, candidateHtml };
    }

    function tmDiff(hit, seg) {
      const current = diffPlainText(seg && seg.src || "");
      const candidate = diffPlainText(hit && hit.src || "");
      if (hitRateValue(hit) >= 100 || current === candidate) {
        return {
          identical: true, missing: 0, extra: 0,
          currentHtml: esc(current || "—"), candidateHtml: esc(candidate || "—"),
        };
      }
      const ops = diffOps(current, candidate);
      const missing = ops.filter((op) => op.t === "del").length;
      const extra = ops.filter((op) => op.t === "add").length;
      const rows = diffRowsHtml(diffOnlyFor(hit) ? collapseEqualRuns(ops) : ops);
      return {
        identical: false, missing, extra,
        currentHtml: rows.currentHtml || "—", candidateHtml: rows.candidateHtml || "—",
      };
    }

    function diffOnlyButtonHtml(active) {
      return `<button class="tm-inline-only${active ? " active" : ""}" id="tmDiffOnly" type="button" aria-pressed="${active ? "true" : "false"}" title="只显示差异附近的文字">只看差异</button>`;
    }

    function tmDetailHtml(hit, seg, sourceHtml, targetHtml) {
      if (!hit || !seg) return "";
      const stats = structureStats(seg, hit);
      const note = stats.current.tags !== stats.candidate.tags || stats.current.newlines !== stats.candidate.newlines
        ? `<div class="tm-struct-note">结构差异 · Tag ${stats.current.tags} → ${stats.candidate.tags} · 换行 ${stats.current.newlines} → ${stats.candidate.newlines}</div>`
        : "";
      const diff = tmDiff(hit, seg);
      const onlyDiff = diffOnlyFor(hit);
      const summary = diff.identical
        ? '<span class="tm-inline-chip tm-inline-chip-same">完全一致</span>'
        : `<span class="tm-inline-chip tm-inline-chip-del"><b aria-hidden="true">−</b> TM 缺少 ${diff.missing} 处</span><span class="tm-inline-chip tm-inline-chip-add"><b aria-hidden="true">＋</b> TM 多出 ${diff.extra} 处</span>`;
      return `<div class="tm-detail">
        <div class="tm-detail-block"><span class="tm-detail-label">当前原文</span><p class="tm-detail-text tm-inline-current" data-diff-side="current"><span class="tm-inline-diff">${diff.currentHtml}</span></p></div>
        <div class="tm-detail-block"><span class="tm-detail-label">TM 原文文本</span><div class="tm-inline-bar"><div class="tm-inline-summary">${summary}</div>${diffOnlyButtonHtml(onlyDiff)}</div><p class="tm-detail-text tm-inline-candidate" data-diff-side="candidate"><span class="tm-inline-diff">${diff.candidateHtml}</span></p>${note}</div>
        <div class="tm-detail-block"><span class="tm-detail-label">TM 译文文本</span><p class="tm-detail-text" data-hit-side="tgt" data-token-root="hit-tgt">${targetHtml || "—"}</p></div>
      </div>`;
    }

    return {
      rowHtml, bindHitRow, updateRows, renderHits, reset, tmDetailHtml,
      cancelPendingJump, getDiffOnly: diffOnlyFor, setDiffOnly,
    };
  }

  window.SerapiHitsView = { create };
})();
