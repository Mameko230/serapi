/* Concordance search view and insertion from TM results. */
(function () {
  if (window.SerapiConcordanceView) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const concordanceState = deps.state;
function setConcordanceDirection(direction) {
  concordanceState.direction = direction === "target" ? "target" : "source";
  document.querySelectorAll("#concordanceDirection button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.direction === concordanceState.direction);
  });
}

function openConcordance(prefill) {
  const overlay = document.querySelector("#concordanceOverlay");
  const input = document.querySelector("#concordanceQuery");
  if (!overlay || !input) return;
  overlay.hidden = false;
  const sel = window.getSelection && window.getSelection();
  const node = sel && sel.anchorNode;
  const anchor = node && (node.nodeType === 3 ? node.parentElement : node);
  if (!prefill && anchor && anchor.closest && anchor.closest(".target-text")) setConcordanceDirection("target");
  else if (!prefill) setConcordanceDirection("source");
  const word = String(prefill || deps.currentLookupWord() || "").trim();
  if (word) input.value = word;
  input.focus();
  input.select();
  if (word) runConcordance();
}

function closeConcordance() {
  const overlay = document.querySelector("#concordanceOverlay");
  if (overlay) overlay.hidden = true;
}

async function runConcordance() {
  const host = window.serapiHost;
  const input = document.querySelector("#concordanceQuery");
  const status = document.querySelector("#concordanceStatus");
  const text = String(input && input.value || "").trim();
  if (!text) { if (input) input.focus(); return; }
  concordanceState.query = text;
  const queryLabel = document.querySelector("#concordanceQueryLabel");
  if (queryLabel) queryLabel.textContent = text;
  if (!host || !host.invokeEngineApi) { if (status) status.textContent = "Engine 未就绪"; return; }
  const req = ++concordanceState.req;
  concordanceState.items = [];
  concordanceState.selected = 0;
  const list = document.querySelector("#concordanceList");
  if (list) list.innerHTML = "";
  if (status) status.textContent = "检索中…";
  clearTimeout(concordanceState.timer);
  concordanceState.timer = setTimeout(() => {
    if (status && concordanceState.req === req) status.textContent = "检索超时，请重试";
  }, 12000);
  try {
    const reply = await host.invokeEngineApi("concordanceReq", [
      req, text, concordanceState.direction,
    ]);
    if (!reply || !reply.ok) {
      if (status) status.textContent = "检索失败：" + String((reply && reply.error) || "Engine API 不可用");
    }
  } catch (err) {
    if (status) status.textContent = "检索失败：" + String(err && err.message || err).slice(0, 100);
  }
}

function concordanceHighlightHtml(text, query) {
  const raw = String(text == null ? "" : text);
  const needle = String(query || "");
  if (!needle) return deps.esc(raw);
  const lower = raw.toLowerCase();
  const target = needle.toLowerCase();
  let out = "";
  let from = 0;
  let at = lower.indexOf(target, from);
  while (at >= 0) {
    out += deps.esc(raw.slice(from, at));
    out += `<mark class="ci-hit">${deps.esc(raw.slice(at, at + needle.length))}</mark>`;
    from = at + needle.length;
    at = lower.indexOf(target, from);
  }
  return out + deps.esc(raw.slice(from));
}

function concordanceTokenHtml(tokens, query) {
  if (!Array.isArray(tokens) || !tokens.length) return "";
  const pairInfo = deps.f3PairInfo(tokens, "conc");
  let out = "";
  tokens.forEach((tk, index) => {
    if (!tk) return;
    let content = "";
    if (tk.t === "newline") content = "<br>";
    else if (tk.t === "text") content = concordanceHighlightHtml(tk.v || "", query);
    else if (tk.t === "tag") {
      const run = {
        t: "tag",
        name: String(tk.name || (tk.attrs && tk.attrs.name) || ""),
        label: String((tk.display && tk.display.text) || tk.display || tk.name || ""),
        token: Object.assign({ t: "tag" }, tk, { t: "tag" }),
      };
      content = deps.renderTagPill(run, deps.tagRuleFor(run.token), pairInfo.get(tk), true);
    }
    if (content) out += `<span class="f3-token" data-token-index="${index}">${content}</span>`;
  });
  return out;
}

function selectConcordance(index) {
  const items = concordanceState.items;
  if (!items.length) return;
  concordanceState.selected = Math.max(0, Math.min(items.length - 1, index));
  document.querySelectorAll("#concordanceList .concordance-result").forEach((el, i) => {
    el.classList.toggle("active", i === concordanceState.selected);
  });
  renderConcordanceDetail();
}

function renderConcordanceDetail() {
  const detail = document.querySelector("#concordanceDetail");
  const item = concordanceState.items[concordanceState.selected];
  if (!detail) return;
  if (!item) {
    detail.innerHTML = '<div class="rail-empty">选择左侧结果查看完整上下文</div>';
    return;
  }
  const query = concordanceState.query || "";
  const src = concordanceTokenHtml(item.srcTokens, query) || concordanceHighlightHtml(item.src || "", query);
  const tgt = concordanceTokenHtml(item.tgtTokens, query) || concordanceHighlightHtml(item.tgt || "", query);
  const author = String(item.user || "").trim() || "未知作者";
  const when = String(item.time || "").trim() || "—";
  const project = String(item.project || "").trim() || "—";
  const tmFile = String(item.doc || item.res || "").trim() || "—";
  detail.innerHTML = `<div class="cd-top"><span class="cd-kind">翻译记忆</span><span class="cd-file">${deps.esc(tmFile)}</span></div>
    <div class="cd-block"><div class="cd-block-head"><b>原文</b><span>${deps.esc(item.langSrc || "源语言")}</span></div><div class="cd-copy" data-conc-side="src" data-token-root="conc-src">${src || '<span class="rail-empty">（空）</span>'}</div></div>
    <div class="cd-block"><div class="cd-block-head"><b>译文</b><span>${deps.esc(item.langTgt || "目标语言")}</span></div><div class="cd-copy" data-conc-side="tgt" data-token-root="conc-tgt">${tgt || '<span class="rail-empty">（空）</span>'}</div></div>
    <div class="cd-meta-grid">
      <div><span>编辑者</span><b>${deps.esc(author)}</b></div>
      <div><span>编辑时间</span><b>${deps.esc(when)}</b></div>
      <div><span>项目</span><b>${deps.esc(project)}</b></div>
      <div><span>TM 来源</span><b>${deps.esc(tmFile)}</b></div>
    </div>
    <div class="cd-actions"><button class="ghost-btn" data-conc-action="fragment">插入选中片段</button><button class="primary-btn" data-conc-action="all">插入整条译文</button></div>`;
  detail.querySelectorAll("[data-conc-action]").forEach((btn) => {
    btn.addEventListener("click", () => insertConcordance(btn.dataset.concAction === "fragment"));
  });
}

function renderConcordanceResults(data) {
  clearTimeout(concordanceState.timer);
  const list = document.querySelector("#concordanceList");
  const status = document.querySelector("#concordanceStatus");
  const count = document.querySelector("#concordanceCount");
  const items = Array.isArray(data && data.items) ? data.items : [];
  if (typeof data.text === "string" && data.text.trim()) concordanceState.query = data.text.trim();
  const total = Number(data && data.total || items.length);
  concordanceState.items = items;
  concordanceState.selected = 0;
  if (status) status.textContent = items.length ? `共 ${total} 条语词检索结果` : "没有匹配的翻译记忆片段";
  if (count) count.textContent = String(total);
  const queryLabel = document.querySelector("#concordanceQueryLabel");
  if (queryLabel && concordanceState.query) queryLabel.textContent = concordanceState.query;
  if (!list) return;
  if (!items.length) {
    list.innerHTML = `<div class="empty-state compact concordance-empty">
      <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <b>没有匹配的翻译记忆片段</b>
      <span>可以从缩短关键词、切换方向或清空检索开始。</span>
      <div class="empty-actions">
        <button class="ghost-btn" type="button" data-concordance-empty="shorten">缩短关键词</button>
        <button class="ghost-btn" type="button" data-concordance-empty="direction">切换方向</button>
        <button class="text-btn" type="button" data-concordance-empty="clear">清空检索</button>
      </div></div>`;
    list.querySelectorAll("[data-concordance-empty]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.concordanceEmpty;
        const input = document.querySelector("#concordanceQuery");
        if (action === "shorten") {
          const current = String((input && input.value) || concordanceState.query || "").trim();
          if (current.length > 1) {
            if (input) input.value = current.slice(0, -1);
            runConcordance();
          } else if (input) {
            input.focus();
          }
        } else if (action === "direction") {
          setConcordanceDirection(concordanceState.direction === "source" ? "target" : "source");
          runConcordance();
        } else if (action === "clear") {
          concordanceState.query = "";
          if (input) { input.value = ""; input.focus(); }
          const label = document.querySelector("#concordanceQueryLabel");
          if (label) label.textContent = "—";
          const status = document.querySelector("#concordanceStatus");
          if (status) status.textContent = "输入关键词后按 Enter 检索。";
          const count = document.querySelector("#concordanceCount");
          if (count) count.textContent = "0";
          list.innerHTML = '<div class="rail-empty">选择左侧结果查看完整上下文</div>';
          renderConcordanceDetail();
        }
      });
    });
    renderConcordanceDetail();
    return;
  }
  const query = concordanceState.query || "";
  list.innerHTML = items.map((item, i) => {
    const src = concordanceHighlightHtml(item.src || "", query);
    const tgt = concordanceHighlightHtml(item.tgt || "", query);
    const author = String(item.user || "").trim() || "未知作者";
    return `<div class="concordance-result${i === 0 ? " active" : ""}" data-index="${i}" role="option" tabindex="0">
      <div class="cr-src">${src || "—"}</div>
      <div class="cr-tgt">${tgt || "—"}</div>
      <div class="cr-meta"><span>${deps.esc(author)}</span><span>${deps.esc(String(item.time || "").slice(0, 10))}</span></div>
    </div>`;
  }).join("");
  list.querySelectorAll(".concordance-result").forEach((el) => {
    el.addEventListener("click", () => selectConcordance(Number(el.dataset.index)));
    el.addEventListener("dblclick", () => { selectConcordance(Number(el.dataset.index)); insertConcordance(false); });
  });
  renderConcordanceDetail();
}
function concordanceFragment() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed) return "";
  const node = sel.anchorNode;
  const el = node && (node.nodeType === 3 ? node.parentElement : node);
  if (!el || !el.closest || !el.closest("#concordanceList, #concordanceDetail")) return "";
  return String(sel.toString() || "").trim();
}

function insertConcordance(fragmentOnly) {
  const item = concordanceState.items[concordanceState.selected];
  if (!item) { deps.toast("没有可插入的结果"); return; }
  const selected = deps.selectedTokensFromRoot(
    document.querySelector('#concordanceDetail [data-conc-side="tgt"]'),
    item.tgtTokens,
  );
  const tokens = fragmentOnly
    ? selected
    : (Array.isArray(item.tgtTokens) && item.tgtTokens.length ? item.tgtTokens : null);
  if (tokens && tokens.length) {
    const seg = deps.getSegments()[deps.getState().current];
    if (!seg) { deps.toast("没有当前段"); return; }
    const mapped = deps.mapFragmentTokensToSource(seg, tokens);
    closeConcordance();
    const inserted = (!fragmentOnly && deps.wholeInsertMode() === "replace")
      ? deps.insertWholeTokensAtTarget(mapped.tokens)
      : deps.insertTokenFragmentAtTarget(mapped.tokens);
    if (!inserted) { deps.toast("请先点进译文行"); return; }
    deps.toast(mapped.dropped
      ? `已插入${fragmentOnly ? "选中片段" : "整条"}（跳过 ${mapped.dropped} 个原文没有的 Tag）`
      : `已插入${fragmentOnly ? "选中片段" : "整条"}`);
    return;
  }
  const fragment = concordanceFragment();
  if (fragmentOnly && !fragment) { deps.toast("先在检索结果里选中一个片段"); return; }
  const text = fragment || String(item.tgt || "");
  if (!text) { deps.toast("该结果没有可插入译文"); return; }
  closeConcordance();
  const inserted = (!fragmentOnly && deps.wholeInsertMode() === "replace")
    ? deps.insertWholeTextAtTarget(text)
    : deps.insertTextAtTarget(text);
  if (!inserted) { deps.toast("请先点进译文行"); return; }
  deps.toast(fragment ? "已插入选中片段" : "已插入语词检索整条");
}

    return {
      open: openConcordance,
      close: closeConcordance,
      run: runConcordance,
      setDirection: setConcordanceDirection,
      select: selectConcordance,
      renderResults: renderConcordanceResults,
      insert: insertConcordance,
      highlightHtml: concordanceHighlightHtml,
      tokenHtml: concordanceTokenHtml,
    };
  }

  window.SerapiConcordanceView = { create };
})();
