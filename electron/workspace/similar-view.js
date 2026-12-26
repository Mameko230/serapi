/* Similar-sentence drawer rendering. Corpus/selection state is injected. */
(function () {
  if (window.SerapiSimilarView) return;

  function create(deps) {
    const document = deps.document;
    const esc = deps.esc;
    const runsFor = deps.runsFor;
    const getSegments = deps.getSegments;
    const getCurrent = deps.getCurrent;
    const getSeen = deps.getSeen;
    const getFullCorpus = deps.getFullCorpus;
    const getCandidates = deps.getCandidates;
    const setCandidates = deps.setCandidates;
    const getSelected = deps.getSelected;
    const setSelected = deps.setSelected;
    const getDetailOpen = deps.getDetailOpen;
    const setDetailOpen = deps.setDetailOpen;
    let refreshTimer = null;
    let patternCache = null;

    function rememberSegments() {
      const seen = getSeen();
      for (const seg of getSegments()) {
        if (!seg || !String(seg.src || "").trim()) continue;
        seen.set(String(seg.no), seg);
      }
    }

    function diffHtml(currentSource, candidateSource) {
      const ops = window.SerapiSimilar
        ? window.SerapiSimilar.diffOps(currentSource, candidateSource) : [];
      return ops.map((op) => {
        if (op.t === "equal") return esc(op.v);
        const cls = op.t === "remove" ? "similar-diff-remove" : "similar-diff-add";
        return `<span class="${cls}">${esc(op.v)}</span>`;
      }).join("");
    }

    function templateFor(candidate, current) {
      if (!window.SerapiSimilar || !candidate || !current) return null;
      const candidateTags = runsFor(candidate.candidateSeg, "tgt")
        .some((line) => line.some((run) => run && run.t === "tag"));
      if (candidateTags) return null;
      return window.SerapiSimilar.clauseTemplate(
        current.src || "", current.tgt || "",
        candidate.candidateSeg.src || "", candidate.candidateSeg.tgt || "",
      );
    }

    function schedule(delay = 120) {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(render, delay);
    }

    function render() {
      const current = getCurrent();
      const listEl = document.querySelector("#similarList");
      const detailEl = document.querySelector("#similarDetail");
      const countEl = document.querySelector("#similarCount");
      const scopeEl = document.querySelector("#similarScope");
      if (!listEl || !detailEl) return;
      const drawer = document.querySelector("#similarOverlay");
      rememberSegments();
      if (!current || !window.SerapiSimilar) {
        setCandidates([]);
        setDetailOpen(false);
        if (countEl) countEl.textContent = "0";
        if (drawer && drawer.hidden) return;
        listEl.innerHTML = '<div class="similar-empty">没有当前段</div>';
        detailEl.innerHTML = "";
        detailEl.hidden = true;
        return;
      }
      const fullCorpus = getFullCorpus();
      const corpus = Array.isArray(fullCorpus) && fullCorpus.length
        ? fullCorpus : Array.from(getSeen().values());
      const candidates = window.SerapiPatterns
        ? window.SerapiPatterns.buildCandidates(corpus, current.no, {
          limit: 6, maxLength: 6, threshold: 0.68,
          cache: patternCache || (patternCache = {}),
        })
        : window.SerapiSimilar.buildCandidates(corpus, current.no, { limit: 6 });
      setCandidates(candidates);
      let selected = Math.max(0, Math.min(getSelected(), candidates.length - 1));
      setSelected(selected);
      if (countEl) countEl.textContent = String(candidates.length);
      const toggle = document.querySelector("#similarToggle");
      if (toggle) {
        toggle.classList.toggle("has-hits", candidates.length > 0);
        toggle.title = candidates.length
          ? `发现 ${candidates.length} 组高置信度句式，点击查看`
          : "查找同句式组";
      }
      if (scopeEl) scopeEl.textContent = `已看 ${corpus.length} 段`;
      // Keep the compact count/tooltip current while the drawer is closed. A
      // scheduled refresh after row changes must not require opening the
      // drawer before the user can trust the badge.
      if (drawer && drawer.hidden) return;
      if (!candidates.length) {
        setDetailOpen(false);
        listEl.innerHTML = '<div class="similar-empty">当前已加载/滚动过的段里没有相似句；继续加载后会自动更新。</div>';
        detailEl.innerHTML = "";
        detailEl.hidden = true;
        return;
      }
      listEl.innerHTML = candidates.map((candidate, index) => {
        const selectedClass = index === selected ? " selected" : "";
        const currentLine = candidate.group[candidate.offset] || candidate.group[0] || {};
        return `<div class="similar-card${selectedClass}" data-index="${index}" tabindex="0" title="组相似 ${Math.round(candidate.score * 100)}%">
          <div class="similar-card-top"><span class="similar-score">${Math.round(candidate.score * 100)}%</span><span>第 ${candidate.startNo}–${candidate.endNo} 段</span><span>· ${candidate.length} 句</span></div>
          <div class="similar-preview">${esc(currentLine.src || "")}</div>
          <div class="similar-preview target">${esc(currentLine.tgt || "（该段暂无译文）")}</div>
        </div>`;
      }).join("");
      const candidate = candidates[selected];
      if (!candidate) { detailEl.innerHTML = ""; detailEl.hidden = true; return; }
      if (!getDetailOpen()) {
        detailEl.innerHTML = "";
        detailEl.hidden = true;
        return;
      }
      detailEl.hidden = false;
      const template = templateFor(candidate, current);
      const groupHtml = candidate.group.map((row, index) => {
        const isCurrent = index === candidate.offset;
        const src = isCurrent ? diffHtml(current.src || "", row.src || "") : esc(row.src || "");
        return `<div class="similar-line${isCurrent ? " current" : ""}">
          <span class="similar-no">${row.no}</span>
          <div class="similar-src">${src}</div>
          <div class="similar-tgt">${esc(row.tgt || "—")}</div>
        </div>`;
      }).join("");
      detailEl.innerHTML = `<div class="similar-detail-head"><b>第 ${candidate.startNo}–${candidate.endNo} 段</b><span>组相似 ${Math.round(candidate.score * 100)}%</span><span>当前对应第 ${candidate.candidateNo} 段</span><span class="spacer"></span><button class="similar-close" data-similar-action="close">收起</button></div>
        <div class="similar-group">${groupHtml}</div>
        ${template ? `<div class="similar-template-preview">模板：${esc(template.text).replace(/〔([^〕]*)〕/g, '<span class="similar-placeholder">〔$1〕</span>')}</div>` : ""}
        <div class="similar-actions">
          <button class="similar-adopt" data-similar-action="adopt">采用当前句</button>
          ${template ? '<button class="similar-template" data-similar-action="template">采用模板</button>' : ""}
          <button class="similar-copy" data-similar-action="copy">复制译文</button>
        </div>`;
    }

    return { render, schedule, diffHtml, templateFor };
  }

  window.SerapiSimilarView = { create };
})();
