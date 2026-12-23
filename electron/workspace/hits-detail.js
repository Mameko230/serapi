/* Hit detail pane rendering: TM/TB previews, metadata/history, TB detail cards. */
(function () {
  if (window.SerapiHitsDetail) return;

  function create(deps) {
    const document = deps.document;
    const $ = deps.$;
    const esc = deps.esc;
    const getState = deps.getState;
    const selectHits = deps.selectHits;
    const getSegments = deps.getSegments;
    const hitIdentity = deps.hitIdentity;
    const hitTagStats = deps.hitTagStats;
    const hitTokenLabel = deps.hitTokenLabel;
    const termBaseDisplayName = deps.termBaseDisplayName;
    const getTbDetailPrefs = deps.getTbDetailPrefs;
    const getTbDetailPending = deps.getTbDetailPending;
    const nextTbDetailReq = deps.nextTbDetailReq;
    const getProjectInfo = deps.getProjectInfo;
    const invokeEngineApi = deps.invokeEngineApi;
    const hitsView = deps.hitsView;
    const sourceInlineHtml = deps.sourceInlineHtml;
    const renderTagPill = deps.renderTagPill;
    const tagRuleFor = deps.tagRuleFor;
    const f3PairInfo = deps.f3PairInfo;
    const tagSignature = deps.tagSignature;
    const tagDisplayValue = deps.tagDisplayValue;
    const isNewlineTag = deps.isNewlineTag;
    const sourceTokensFromRuns = deps.sourceTokensFromRuns;
    const isProjectNewlineToken = deps.isProjectNewlineToken;

    let hitDetailSignature = "";
    // Q10: the detail starts in compact list mode. Reading mode is entered only
    // through the explicit toggle and is intentionally not persisted.
    let hitDetailExpanded = false;
    let lastDetailCurrent = null;
    let lastDetailSelected = null;
    let lastDetailFilter = null;

function requestTbDetail(h) {
  if (!h || h.type !== "TB" || !h.tbGuid || !h.entryId) return;
  if (h._tbDetail || h._tbDetailLoading) return;
  // The hit payload already carries the TB language layers. Prefer it over a
  // second detail request; the old detail endpoint can 401 on the new editor.
  if (h.detail && typeof h.detail === "object") {
    h._tbDetail = h.detail;
    h._tbDetailLoading = false;
    if (selectHits()[getState().selectedHit] === h) renderHitDetail();
    return;
  }
  h._tbDetailLoading = true;
  const req = `tb-detail-${nextTbDetailReq()}`;
  getTbDetailPending().set(req, h);
  invokeEngineApi("termDetailReq", [req, {
    tbGuid: h.tbGuid, entryId: h.entryId,
    sourceLang: getProjectInfo().sourceLang, targetLang: getProjectInfo().targetLang,
    source: h.src, target: h.tgt,
  }])
    .catch((err) => {
      h._tbDetailLoading = false;
      h._tbDetailError = String(err && err.message || err);
      if (selectHits()[getState().selectedHit] === h) renderHitDetail();
    });
}

function tbLanguageCards(h) {
  const d = h._tbDetail || {};
  const details = Array.isArray(d.languageDetails) ? d.languageDetails
    : (Array.isArray(d.languages) ? d.languages : []);
  let cards = details.filter((item) => item && (item.code || (item.terms && item.terms.length)));
  if (!getTbDetailPrefs().languages && cards.length) {
    const pair = [String(d.sourceLang || ""), String(d.targetLang || "")].filter(Boolean);
    const filtered = cards.filter((item) => pair.includes(String(item.code || "")));
    cards = filtered.length ? filtered : cards.slice(0, 2);
  }
  return cards;
}

function tbDetailHtml(h) {
  if (!h || h.type !== "TB") return "";
  if (h._tbDetailError) return `<div class="detail-meta">术语详情读取失败：${esc(h._tbDetailError)}</div>`;
  if (!h._tbDetail) return h._tbDetailLoading ? '<div class="tb-detail-loading">正在读取术语详情…</div>' : "";
  const d = h._tbDetail;
  const cards = tbLanguageCards(h);
  // The detail endpoint's language picker can be reversed for JA->CHS; identify
  // the source/target languages by which language actually contains the hit terms.
  const codeForTerm = (text) => {
    const needle = String(text || "").trim();
    if (!needle) return "";
    const found = cards.find((card) => (card.terms || []).some((term) => String(term).trim() === needle));
    return found ? String(found.code || "") : "";
  };
  const sourceCode = codeForTerm(h.src) || String(d.sourceLang || "");
  const targetCode = codeForTerm(h.tgt) || String(d.targetLang || "");
  const roleFor = (code) => {
    if (String(code) === sourceCode) return "原文";
    if (String(code) === targetCode) return "译文";
    return "";
  };
  cards.sort((a, b) => {
    const rank = (card) => String(card.code || "") === sourceCode ? 0 : (String(card.code || "") === targetCode ? 1 : 2);
    return rank(a) - rank(b);
  });
  let html = '<div class="tb-detail">';
  for (const card of cards) {
    const terms = Array.isArray(card.terms) ? card.terms.filter(Boolean) : [];
    const definition = String(card.definition || "").trim();
    const examples = Array.isArray(card.examples) ? card.examples.filter(Boolean) : [];
    if (!terms.length && !definition && !examples.length) continue;
    const role = roleFor(card.code);
    html += `<div class="tb-lang"><div class="tb-lang-head"><b>${esc(card.code || "?")}</b>${role ? `<span class="tb-lang-role">${role}</span>` : ""}</div>`;
    if (terms.length && getTbDetailPrefs().languages) {
      html += `<div class="tb-terms">${terms.map((term) => `<span class="tb-term">${esc(term)}</span>`).join("")}</div>`;
    }
    if (definition && getTbDetailPrefs().definitions) {
      html += `<div class="tb-def"><b>定义</b>${esc(definition)}</div>`;
    }
    if (examples.length && getTbDetailPrefs().examples) {
      html += `<div class="tb-example"><b>例句</b>${examples.map(esc).join(" / ")}</div>`;
    }
    html += "</div>";
  }
  if (cards.length && getTbDetailPrefs().examples) {
    const hasExamples = cards.some((card) => (card.examples || []).some(Boolean));
    if (!hasExamples) {
      for (const [label, value] of [["原文例句", d.sourceExamples], ["译文例句", d.targetExamples]]) {
        const text = Array.isArray(value) ? value.filter(Boolean).join(" / ") : String(value || "");
        if (String(text || "").trim()) html += `<div class="tb-example"><b>${label}</b>${esc(text)}</div>`;
      }
    }
  }
  // Fallback: flat fields from the term-entry payload.
  if (!cards.length) {
    if (getTbDetailPrefs().definitions) {
      for (const [label, value] of [["原文定义", d.sourceDefinition], ["译文定义", d.targetDefinition]]) {
        if (String(value || "").trim()) html += `<div class="tb-def"><b>${label}</b>${esc(value)}</div>`;
      }
    }
    if (getTbDetailPrefs().examples) {
      for (const [label, value] of [["原文例句", d.sourceExamples], ["译文例句", d.targetExamples]]) {
        const text = Array.isArray(value) ? value.filter(Boolean).join(" / ") : String(value || "");
        if (String(text || "").trim()) html += `<div class="tb-example"><b>${label}</b>${esc(text)}</div>`;
      }
    }
  }
  html += "</div>";
  return html;
}

function tmDiffHtml(hit) {
  const seg = getSegments()[getState().current];
  return hitsView.tmDetailHtml(hit, seg, seg ? sourceInlineHtml(seg, "seg-tag", false) : "", hitTargetPreview(hit));
}

function tmDetailHtml(hit) { return tmDiffHtml(hit); }

function detailBodyHtml(value) {
  return esc(String(value == null ? "" : value)).replace(/\r?\n/g, '<span class="tm-newline" title="换行">↵</span>');
}

function displayTimestamp(value) {
  return String(value || "").replace("T", " ").replace(/Z$/, "").slice(0, 19);
}

function detailMetaParts(h) {
  const result = {
    res: String((h && h.res) || "").trim(),
    creator: String((h && h.creator) || "").trim(),
    created: String((h && h.created) || "").trim(),
    modifiedBy: String((h && h.modifiedBy) || "").trim(),
    modifiedTime: String((h && h.modifiedTime) || "").trim(),
  };
  // Compatibility with hits normalized before structured metadata existed.
  if (!result.creator && !result.created && h && h.meta) {
    const parts = String(h.meta).split(" · ").map((s) => s.trim()).filter(Boolean);
    const timeIndex = parts.findIndex((part) => /^\d{4}-\d{2}-\d{2}(?:[T ]|$)/.test(part));
    if (timeIndex >= 0) {
      result.created = parts[timeIndex];
      if (timeIndex > 0) result.creator = parts[timeIndex - 1];
      if (timeIndex > 1) result.res = parts[0];
    }
  }
  return result;
}

function detailHistoryHtml(h) {
  const info = detailMetaParts(h);
  const created = displayTimestamp(info.created);
  const createdBy = info.creator;
  const updated = displayTimestamp(info.modifiedTime);
  const updatedBy = info.modifiedBy;
  const hasUpdated = !!(updated || updatedBy);
  const hasCreated = !!(created || createdBy);
  const createdDiffers = !hasUpdated || created !== updated || createdBy !== updatedBy;
  if (!hasUpdated && !hasCreated) return "";
  let html = '<div class="detail-history">';
  if (hasUpdated) {
    html += `<div class="detail-updated"><span>更新</span><b>${esc(updated || "—")}</b>${updatedBy ? `<span>· ${esc(updatedBy)}</span>` : ""}</div>`;
  }
  if (hasCreated && createdDiffers) {
    html += `<div class="detail-created"><span>创建</span><b>${esc(created || "—")}</b>${createdBy ? `<span>· ${esc(createdBy)}</span>` : ""}</div>`;
  }
  return html + "</div>";
}

function hitTagBadge(hit) {
  const stats = hitTagStats(hit);
  if (!stats.tags && !stats.newlines) return "";
  const bits = [];
  if (stats.tags) bits.push(`Tag ×${stats.tags}`);
  if (stats.newlines) bits.push(`换行 ×${stats.newlines}`);
  return `<span class="hit-tag-badge" title="该命中带 Tag；插入时按当前原文映射">${bits.join(" · ")}</span>`;
}

function hitTokenPreview(tokens, side, fallback) {
  if (!Array.isArray(tokens) || !tokens.length) return detailBodyHtml(fallback || "");
  const pairInfo = f3PairInfo(tokens, side || "hit");
  return tokens.map((token, index) => {
    if (!token) return "";
    let content = "";
    if (token.t === "text") content = esc(token.v || "");
    else if (token.t === "newline") content = '<span class="tm-newline f3-newline">&#8629;</span>';
    else if (token.t === "tag") {
      const label = hitTokenLabel(token);
      const name = String(token.name || (token.attrs && token.attrs.name) || "");
      // Match Ctrl+K: every tag, including mq:ch/newline, keeps its Tag pill
      // identity and label in the detail pane.
      content = renderTagPill(
        { t: "tag", label, name, token },
        tagRuleFor(token),
        pairInfo.get(token),
        true,
      );
    }
    return content ? `<span class="f3-token" data-token-index="${index}">${content}</span>` : "";
  }).join("");
}

function hitDetailFallback(hit, side) {
  const value = hit && (side === "src" ? hit.src : hit.tgt);
  return value == null ? "" : String(value);
}

function hitDetailTokensMatch(hit, side, tokens) {
  const expected = side === "src" ? (hit && hit.src) : (hit && hit.tgt);
  if (expected == null || !Array.isArray(tokens) || !tokens.length) return false;
  const actual = tokens
    .filter((token) => token && token.t === "text")
    .map((token) => String(token.v || ""))
    .join("");
  // hit.src/tgt is the TM list's display string and may include tag labels.
  // Strip those labels before comparing; text-only comparison keeps tag/newline
  // tokens available for rendering instead of falling back to plain text.
  let display = String(expected);
  for (const token of tokens) {
    if (token && token.t === "tag") {
      const label = String(hitTokenLabel(token));
      if (label) display = display.split(label).join("");
    }
  }
  return actual.replace(/\s+/g, " ").trim() === display.replace(/\s+/g, " ").trim();
}

function hitSourcePreview(hit) {
  const tokens = hit && hit.srcTokens;
  if (hitDetailTokensMatch(hit, "src", tokens)) {
    return hitTokenPreview(tokens, "src-hit", hit && hit.src || "");
  }
  const detailTokens = hit && hit.srcDetailTokens;
  if (hitDetailTokensMatch(hit, "src", detailTokens)) {
    return hitTokenPreview(detailTokens, "src-hit", hit && hit.src || "");
  }
  return detailBodyHtml(hitDetailFallback(hit, "src"));
}

function hitTargetPreview(hit) {
  const tokens = hit && hit.tgtTokens;
  if (hitDetailTokensMatch(hit, "tgt", tokens)) {
    return hitTokenPreview(tokens, "tgt-hit", hit && hit.tgt || "");
  }
  const detailTokens = hit && hit.tgtDetailTokens;
  if (hitDetailTokensMatch(hit, "tgt", detailTokens)) {
    return hitTokenPreview(detailTokens, "tgt-hit", hit && hit.tgt || "");
  }
  return detailBodyHtml(hitDetailFallback(hit, "tgt"));
}

function renderHitDetail() {
  const h = selectHits()[getState().selectedHit];
  const hostEl = $("#hitDetail");
  const sectionEl = hostEl && typeof hostEl.closest === "function" ? hostEl.closest(".hits-section") : null;
  const current = getState().current;
  if (!h) {
    hitDetailSignature = "";
    hostEl.innerHTML = "";
    hostEl.classList.remove("expanded", "reading");
    if (sectionEl && sectionEl.classList) sectionEl.classList.remove("detail-reading");
    lastDetailCurrent = null;
    lastDetailSelected = null;
    lastDetailFilter = null;
    if (hitsView && typeof hitsView.setDiffOnly === "function") hitsView.setDiffOnly(false);
    return;
  }
  // Re-entering a segment, selecting another hit, or changing the hit filter
  // returns to list mode so an old reading-mode class never leaks onto a
  // different hit (the filter chips stay available in the section head).
  const selected = getState().selectedHit;
  const filter = getState().hitFilter;
  if (lastDetailCurrent !== current || lastDetailSelected !== selected || lastDetailFilter !== filter) {
    hitDetailExpanded = false;
  }
  lastDetailCurrent = current;
  lastDetailSelected = selected;
  lastDetailFilter = filter;
  const diffOnly = hitsView && typeof hitsView.getDiffOnly === "function" ? (hitsView.getDiffOnly(h) ? 1 : 0) : 0;
  const signature = [
    getState().current, hitIdentity(h), h.type, h.rate, h.src, h.tgt, h.meta, h.res,
    h.created, h.modifiedTime, h._tbDetailLoading ? 1 : 0, h._tbDetailError || "",
    h._tbDetail ? 1 : 0, hitDetailExpanded ? 1 : 0, diffOnly, termBaseDisplayName(h),
  ].join("");
  if (signature === hitDetailSignature && hostEl.firstChild) return;
  hitDetailSignature = signature;
  hostEl.classList.toggle("expanded", hitDetailExpanded);
  hostEl.classList.toggle("reading", hitDetailExpanded);
  if (sectionEl && sectionEl.classList) sectionEl.classList.toggle("detail-reading", hitDetailExpanded);
  const typeLabel = h.type === "TB" ? "术语" : (h.type === "AR" ? "AR 增强替换" : "TM 记忆");
  const detail = h.type === "TB" ? tbDetailHtml(h) : "";
  hostEl.innerHTML = `<div class="detail-head"><div class="detail-title"><span class="detail-rate">${h.type === "TB" ? "TB" : (h.type === "AR" ? "AR" : h.rate)}</span><span>${typeLabel}</span>${hitTagBadge(h)}</div><button class="detail-toggle" id="hitDetailToggle" type="button" aria-expanded="${hitDetailExpanded ? "true" : "false"}" aria-controls="hitDetail" title="${hitDetailExpanded ? "收起详情，返回命中列表" : "展开详情，进入阅读模式"}">${hitDetailExpanded ? "收起详情" : "展开详情"}</button></div>
    ${h.type === "TB" && termBaseDisplayName(h) ? `<div class="detail-tb"><span>术语库</span><b>${esc(termBaseDisplayName(h))}</b></div>` : ""}
    ${(() => {
      const info = detailMetaParts(h);
      const primary = info.res || (!info.creator && !info.created && !info.modifiedBy && !info.modifiedTime ? h.meta : "");
      return primary && primary !== termBaseDisplayName(h) ? `<div class="detail-meta">${esc(primary)}</div>` : "";
    })()}
    ${detailHistoryHtml(h)}
    ${h.type === "TM" ? tmDetailHtml(h) : `<div class="detail-segments"><div><span>原文</span><p data-hit-side="src" data-token-root="hit-src">${hitSourcePreview(h)}</p></div><div><span>译文</span><p data-hit-side="tgt" data-token-root="hit-tgt">${hitTargetPreview(h)}</p></div></div>`}
    ${detail}
    <div class="detail-actions"><b>双击插入</b><span>·</span><span>Ctrl+数字快捷插入</span>${h.type === "TB" && h.tbGuid && h.entryId ? `<span class="spacer"></span><span>右键编辑/删除</span>` : ""}</div>`;
  const toggle = document.querySelector("#hitDetailToggle");
  if (toggle) toggle.addEventListener("click", (event) => {
    event.stopPropagation();
    hitDetailExpanded = !hitDetailExpanded;
    renderHitDetail();
  });
  const diffToggle = document.querySelector("#tmDiffOnly");
  if (diffToggle && hitsView && typeof hitsView.setDiffOnly === "function") {
    diffToggle.addEventListener("click", (event) => {
      event.stopPropagation();
      const active = typeof hitsView.getDiffOnly === "function" ? hitsView.getDiffOnly(h) : false;
      hitsView.setDiffOnly(!active);
      renderHitDetail();
    });
  }
  if (h.type === "TB" && h.tbGuid && h.entryId) requestTbDetail(h);
}

function mapHitTokensToSource(seg, tokens) {
  // Whole and fragment hits share the same canonical source occurrences as F9
  // and writeback. Raw run tokens omit nativeRef and make partial repeated
  // groups impossible to hydrate without guessing.
  const pool = window.SerapiTagCore.sourceOccurrences(sourceTokensFromRuns(seg), isProjectNewlineToken)
    .filter((token) => token && token.t === "tag");
  const bySig = new Map();
  for (const tag of pool) {
    const sig = tagSignature(tag);
    if (!bySig.has(sig)) bySig.set(sig, []);
    bySig.get(sig).push(tag);
  }
  const used = new Map();
  const usedSource = new Set();
  const displayOf = (token) => tagDisplayValue(token);
  const out = [];
  let dropped = 0;
  for (const token of tokens || []) {
    if (!token) continue;
    if (token.t === "text") {
      if (token.v) out.push({ t: "text", v: String(token.v) });
      continue;
    }
    if (token.t === "newline") { out.push({ t: "newline" }); continue; }
    if (token.t !== "tag") continue;
    const name = String(token.name || (token.attrs && token.attrs.name) || "");
    const display = displayOf(token);
    if (isNewlineTag(name, display)) { out.push({ t: "newline" }); continue; }
    const sig = tagSignature(token);
    const candidates = bySig.get(sig) || [];
    const index = used.get(sig) || 0;
    let sourceTag = candidates[index];
    if (sourceTag) {
      used.set(sig, index + 1);
      usedSource.add(sourceTag);
    } else {
      // TM target symbols may omit the source attributes array. In that case
      // the exact signature is intentionally different, but name+display still
      // identifies the source tag unambiguously.
      const label = hitTokenLabel(token);
      sourceTag = pool.find((candidate) => (
        !usedSource.has(candidate)
        && String(candidate.name || "") === name
        && displayOf(candidate) === label
      ));
      if (sourceTag) usedSource.add(sourceTag);
    }
    if (!sourceTag) { dropped += 1; continue; }
    // This function returns canonical tokens, not editor runs. tokensToRuns()
    // owns the single token→run projection; wrapping here hides nativeRef one
    // level deeper and makes repeated source occurrences unbindable.
    out.push(sourceTag);
  }
  return { tokens: out, dropped };
}

    return {
      render: renderHitDetail,
      requestTbDetail,
      mapHitTokensToSource,
      hitTokenPreview,
      hitSourcePreview,
      hitTargetPreview,
      hitTagBadge,
      detailBodyHtml,
    };
  }

  window.SerapiHitsDetail = { create };
})();
