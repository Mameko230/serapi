/* Full-document filter run: evaluate, scan, apply and status patches. */
(function () {
  if (window.SerapiFilterRun) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const ctx = deps.ctx;
    const statusAuthority = deps.statusAuthority;
    let filterBackfillToken = 0;
    let filterBackfillActive = false;

    function cancelFilterBackfill() {
      filterBackfillToken += 1;
      filterBackfillActive = false;
    }
function keepFilterOnStatusChange() {
  const config = typeof deps.getUiConfig === "function" ? deps.getUiConfig() : null;
  return !config || config.filter_keep_on_status_change !== false;
}
function draftFilterInfo() {
  const all = new Set();
  const persisted = new Set();
  const list = Array.isArray(ctx.segments) ? ctx.segments : [];
  for (const seg of list) {
    if (!seg || seg._confirmSettling) continue;
    if (seg._dirty || seg._userEdited) {
      const no = Number(seg.no);
      if (Number.isFinite(no) && no >= 1) all.add(no);
    }
  }
  const core = window.SerapiPersistenceCore;
  if (core && typeof core.draftRowNumbers === "function") {
    try {
      const nos = core.draftRowNumbers(list, ctx.currentDocumentUrl, window.localStorage);
      for (const value of nos || []) {
        const no = Number(value);
        if (!Number.isFinite(no) || no < 1) continue;
        const seg = list[no - 1];
        if (seg && seg._confirmSettling) continue;
        persisted.add(no);
        all.add(no);
      }
    } catch (_) {}
  }
  return { all, persisted };
}
function filterPageConcurrency() {
  const value = Number(deps.FILTER_PAGE_CONCURRENCY);
  return Math.max(1, Math.min(4, Number.isFinite(value) && value > 0 ? value : 3));
}
function evaluateDocumentFilter(options) {
  const mod = window.SerapiFullFilter;
  const opts = options || {};
  const native = opts.nativeStatus || null;
  const nativeNos = native && native.mode === "native" ? native.nos : null;
  const scan = native && native.mode === "fallback-scan" ? native.statuses : (opts.statuses || null);
    const result = mod.computeHits({
    total: opts.total,
    category: opts.category,
    query: opts.query,
    conditions: opts.conditions,
    statusNos: nativeNos,
    statusAt: (no) => String((scan && scan.byNo ? scan.byNo.get(no) : "") || ""),
    rowAt: (no) => (opts.corpus && opts.corpus.byNo ? opts.corpus.byNo.get(no) : null),
    draftAt: opts.draftAt,
    matcher: window.SerapiFilter ? window.SerapiFilter.matches : null,
  });
  if (native && native.mode === "fallback-scan") {
    result.statusFallback = true;
    result.statusFallbackReason = String(native.reason || "").slice(0, 120);
    if (!ctx.filterNativeFallbackNotified) {
      ctx.filterNativeFallbackNotified = true;
      deps.toast(deps.i18nText("workspace.toast.filter_native_unavailable", {},
        "memoQ 原生状态过滤不可用，已回退全文状态扫描"));
    }
  }
  return result;
}

// 该分类对应的归一化状态（本地确认/拒绝后补原生命中用）。
function normalizedStatusForCategory(key) {
  const mod = window.SerapiFullFilter;
  const statuses = mod ? mod.categoryStatuses(key) : null;
  return statuses && statuses.length ? statuses[0] : "";
}

function filterDocumentKey() {
  const fromUrl = String(ctx.currentDocumentUrl || virtualDocumentUrl || "");
  if (fromUrl) return fromUrl;
  return ctx.workspaceSource === "engine-listRows" ? "rows:" + (Number(ctx.documentRowTotal) || 0) : "";
}

function resetDocumentFilterCaches() {
  cancelFilterBackfill();
  const statusCache = ctx.filterStatusIndex;
  statusCache.gen += 1;
  statusCache.doc = ""; statusCache.at = 0; statusCache.total = 0;
  statusCache.byNo = new Map(); statusCache.inFlight = null; statusCache.inFlightKey = "";
  const corpus = ctx.filterTextCorpus;
  corpus.gen += 1;
  corpus.doc = ""; corpus.at = 0; corpus.total = 0; corpus.patchedAt = 0;
  corpus.rows = []; corpus.byNo = new Map(); corpus.inFlight = null; corpus.inFlightKey = "";
}

function setFilterInfo(text, busy) {
  const el = document.querySelector("#filterInfo");
  if (!el) return;
  el.textContent = text || "";
  el.hidden = !text;
  el.classList.toggle("busy", !!busy);
}

function setFilterBusy(busy, text) {
  ctx.filterBusy = !!busy;
  const list = document.querySelector("#segList");
  if (list) list.setAttribute("aria-busy", busy ? "true" : "false");
  if (busy) {
    setFilterInfo(text || "筛选中…", true);
    const count = document.querySelector("#segCount");
    if (count) count.textContent = "…";
  } else {
    setFilterInfo("", false);
  }
}

function filterStatusIndexFresh() {
  const cache = ctx.filterStatusIndex;
  const doc = filterDocumentKey();
  const total = Number(ctx.documentRowTotal) || 0;
  return !!doc && cache.doc === doc && cache.total === total && cache.byNo.size > 0
    && (Date.now() - cache.at) < deps.FILTER_STATUS_TTL_MS;
}

function filterTextCorpusFresh() {
  const cache = ctx.filterTextCorpus;
  const doc = filterDocumentKey();
  const total = Number(ctx.documentRowTotal) || 0;
  return !!doc && cache.doc === doc && cache.total === total && cache.byNo.size > 0
    && cache.rows.length >= total && (Date.now() - cache.at) < deps.FILTER_CORPUS_TTL_MS;
}

// 全文状态扫描：整份文档的归一化状态（rowStatuses metaOnly，不读正文）。
// 缺失行重试一次；仍缺失则按“状态未知”计数，绝不猜状态、也不把局部结果当全文。
async function loadFullStatusIndex() {
  const host = window.serapiHost;
  const doc = filterDocumentKey();
  const total = Number(ctx.documentRowTotal) || 0;
  if (!host || !host.invokeEngineApi) throw new Error("Engine 未就绪");
  if (!doc) throw new Error("文档尚未就绪");
  if (!total) throw new Error("文档总段数未知");
  if (!(await canUseFreshStatuses(host))) throw new Error("当前编辑器不支持全文状态读取");
  const cache = ctx.filterStatusIndex;
  if (filterStatusIndexFresh()) return { doc, total, byNo: cache.byNo };
  const key = doc + "|" + total;
  if (cache.inFlight && cache.inFlightKey === key) return cache.inFlight;
  const gen = cache.gen;
  const collect = (rows) => {
    const byNo = new Map();
    for (const row of rows || []) {
      const status = String((row && row.status) || "");
      let no = Number(row && row.rowNo);
      if (!Number.isFinite(no) || no < 1) no = Number(row && row.rowId) + 1;
      if (Number.isFinite(no) && no >= 1 && status) byNo.set(no, status);
    }
    return byNo;
  };
  let promise;
  promise = (async () => {
    const ids = [];
    for (let i = 0; i < total; i += 1) ids.push(i);
    const byNo = new Map();
    for (let start = 0; start < ids.length; start += deps.FILTER_STATUS_CHUNK) {
      const chunk = ids.slice(start, start + deps.FILTER_STATUS_CHUNK);
      const reply = await host.invokeEngineApi("rowStatuses", [chunk]);
      if (cache.gen !== gen) throw new Error("全文状态扫描已被文档切换取消");
      if (!reply || !reply.ok || !reply.value || !reply.value.ok || !Array.isArray(reply.value.rows)) {
        throw new Error("全文状态读取失败" + (reply && reply.error ? "：" + String(reply.error) : ""));
      }
      const part = collect(reply.value.rows);
      for (const [no, status] of part) byNo.set(no, status);
    }
    const missing = [];
    for (let no = 1; no <= total; no += 1) if (!byNo.has(no)) missing.push(no - 1);
    if (missing.length && missing.length <= deps.FILTER_STATUS_CHUNK) {
      const reply = await host.invokeEngineApi("rowStatuses", [missing]);
      if (cache.gen !== gen) throw new Error("全文状态扫描已被文档切换取消");
      if (reply && reply.ok && reply.value && reply.value.ok && Array.isArray(reply.value.rows)) {
        const part = collect(reply.value.rows);
        for (const [no, status] of part) byNo.set(no, status);
      }
    }
    const result = { doc, total, byNo };
    if (cache.gen === gen) {
      cache.doc = doc; cache.total = total; cache.byNo = byNo; cache.at = Date.now();
    }
    return result;
  })();
  cache.inFlight = promise;
  cache.inFlightKey = key;
  promise.then(() => {
    if (cache.inFlight === promise) { cache.inFlight = null; cache.inFlightKey = ""; }
  }, () => {
    if (cache.inFlight === promise) { cache.inFlight = null; cache.inFlightKey = ""; }
  });
  return promise;
}

// 全文语料扫描：scanRows（entireRow）按页读取整份文档并逐页归一化，缓存复用；
// 不替换可见窗口，不改变 ctx.virtualRowsEnabled 骨架。分页 await 让首次全文筛选
// 不会因为一次性整篇读取/归一化阻塞主线程。条数不足时明确失败，不允许把
// “只读了一部分”的结果当成全文过滤结果。
async function loadFullTextCorpus(totalOverride) {
  const host = window.serapiHost;
  const doc = filterDocumentKey();
  const total = Number(totalOverride) > 0 ? Number(totalOverride) : (Number(ctx.documentRowTotal) || 0);
  if (!host || !host.invokeEngineApi || !host.sidecar) throw new Error("Engine 未就绪");
  if (!doc) throw new Error("文档尚未就绪");
  if (!total) throw new Error("文档总段数未知");
  const cache = ctx.filterTextCorpus;
  if (filterTextCorpusFresh()) return { doc, total, rows: cache.rows, byNo: cache.byNo };
  const key = doc + "|" + total;
  if (cache.inFlight && cache.inFlightKey === key) return cache.inFlight;
  const gen = cache.gen;
  let promise;
  promise = (async () => {
    const chunk = Math.max(1, Number(deps.FILTER_SCAN_CHUNK) || 300);
    const byNo = new Map();
    const pageCount = Math.max(1, Math.ceil(total / chunk));
    const concurrency = Math.min(filterPageConcurrency(), pageCount);
    let nextPage = 0;
    let failure = null;
    const runPage = async (pageIndex) => {
      const startNo = pageIndex * chunk;
      const reply = await host.invokeEngineApi("scanRows", [chunk, startNo, total]);
      if (cache.gen !== gen) throw new Error("全文读取已被文档切换取消");
      if (!reply || !reply.ok || !reply.value || !reply.value.ok || !Array.isArray(reply.value.rows)) {
        throw new Error("全文读取失败" + (reply && reply.error ? "：" + String(reply.error) : ""));
      }
      const page = reply.value.rows;
      if (!page.length) {
        throw new Error(`全文读取不完整（${byNo.size}/${total}），已保留上次筛选`);
      }
      const normalized = await host.sidecar.call("workspace.normalize", {
        rows: page,
        project: { name: "memoQ", file: "", languages: "", progress: null },
      });
      if (cache.gen !== gen) throw new Error("全文读取已被文档切换取消");
      if (!normalized || !normalized.ok || !normalized.result || !Array.isArray(normalized.result.segments)) {
        throw new Error("全文归一化失败，已保留上次筛选");
      }
      for (const seg of normalized.result.segments) {
        const no = Number(seg && seg.no);
        if (Number.isFinite(no) && no >= 1) byNo.set(no, seg);
      }
    };
    const worker = async () => {
      while (!failure) {
        const pageIndex = nextPage;
        nextPage += 1;
        if (pageIndex >= pageCount) return;
        try {
          await runPage(pageIndex);
        } catch (err) {
          failure = err;
          throw err;
        }
      }
    };
    const workers = [];
    for (let i = 0; i < concurrency; i += 1) workers.push(worker());
    const outcomes = await Promise.allSettled(workers);
    if (failure) throw failure;
    const rejected = outcomes.find((item) => item.status === "rejected");
    if (rejected) throw rejected.reason;
    if (byNo.size < total) {
      throw new Error(`全文段号不完整（${byNo.size}/${total}），已保留上次筛选`);
    }
    const segs = Array.from(byNo.values()).sort((a, b) => Number(a.no) - Number(b.no));
    const result = { doc, total, rows: segs, byNo };
    if (cache.gen === gen) {
      cache.doc = doc; cache.total = total; cache.rows = segs; cache.byNo = byNo; cache.at = Date.now();
    }
    return result;
  })();
  cache.inFlight = promise;
  cache.inFlightKey = key;
  promise.then(() => {
    if (cache.inFlight === promise) { cache.inFlight = null; cache.inFlightKey = ""; }
  }, () => {
    if (cache.inFlight === promise) { cache.inFlight = null; cache.inFlightKey = ""; }
  });
  return promise;
}

// 本地已确认的状态变化（写回/确认/拒绝/只读刷新）先补进原生命中集合与全文状态
// 索引/语料，再在缓存上重算命中，避免每次确认都重新请求原生过滤或扫全文。
function noteFilterStatusChange(no, status, authoritative) {
  const rowNo = Number(no);
  const value = String(status || "");
  if (!Number.isFinite(rowNo) || rowNo < 1 || !value) return;
  const mod = window.SerapiFullFilter;
  const keepOnStatusChange = keepFilterOnStatusChange();
  // 原生状态过滤激活时：只有本机明确的确认/拒绝动作才能改原生命中集合，避免
  // metaOnly/listRows 的批量状态刷新把完整原生结果逐行剪掉（E104 真机：
  // TR 2105 被状态刷新剪到 123）。普通刷新只更新状态索引/语料，不猜原生结果。
  // 分类正在切换时（ctx.state 已变、新的原生结果未到）先不补，等新一轮结果落定。
  // 默认开启“状态变化后保留筛选结果”时，不按新状态增删命中集合，直到用户
  // 清除/修改筛选条件；关闭后保持原来的增删语义。
  if (!keepOnStatusChange && authoritative === true && ctx.filterIsActive && ctx.filterMeta
      && ctx.filterMeta.statusSource === "native" && mod
      && String(ctx.state.statusFilter || "all") === String(ctx.filterMeta.category || "all")) {
    const accepted = mod.statusMatches(ctx.filterMeta.category, value);
    const current = Array.isArray(ctx.filterNativeStatusHits) ? ctx.filterNativeStatusHits : [];
    const index = current.indexOf(rowNo);
    if (accepted && index < 0) {
      ctx.filterNativeStatusHits = current.concat([rowNo]).sort((a, b) => a - b);
    } else if (!accepted && index >= 0) {
      ctx.filterNativeStatusHits = current.slice();
      ctx.filterNativeStatusHits.splice(index, 1);
    }
  }
  const doc = filterDocumentKey();
  const statusCache = ctx.filterStatusIndex;
  if (statusCache.doc === doc && statusCache.byNo && statusCache.byNo.size) {
    statusCache.byNo.set(rowNo, value);
    statusCache.at = Date.now();
  }
  const corpus = ctx.filterTextCorpus;
  if (corpus.doc === doc && corpus.byNo && corpus.byNo.size) {
    const row = corpus.byNo.get(rowNo);
    if (row) { row.status = value; corpus.patchedAt = Date.now(); }
  }
  if (ctx.filterIsActive && !keepOnStatusChange) scheduleFilterRecompute(120);
  if (ctx.filterIsActive && ctx.filterMeta && ctx.filterMeta.category === "drafts"
      && typeof deps.scheduleDocumentFilterRun === "function") {
    deps.scheduleDocumentFilterRun(30, "draft-change");
  }
}

// 写回成功后把该行正文补进全文语料；文本过滤命中结果无需整份重扫。
function patchFilterCorpusRow(seg) {
  const corpus = ctx.filterTextCorpus;
  if (!seg || !corpus.byNo || !corpus.byNo.size) return;
  const no = Number(seg.no);
  const row = Number.isFinite(no) ? corpus.byNo.get(no) : null;
  if (!row) return;
  for (const key of ["src", "tgt", "srcLines", "tgtLines", "srcRuns", "tgtRuns",
    "srcTags", "tgtTags", "speaker", "status", "key"]) {
    if (seg[key] !== undefined) row[key] = seg[key];
  }
  corpus.patchedAt = Date.now();
}

// 引擎自己产生的外部更新（非本机写回）会让全文语料过期；本机刚补过的行不清。
function noteRowsUpdatedForFilter() {
  const corpus = ctx.filterTextCorpus;
  if (!corpus.byNo || !corpus.byNo.size) return;
  if (Date.now() - (Number(corpus.patchedAt) || 0) < 4000) return;
  corpus.at = 0;
  if (ctx.filterIsActive && (String(ctx.state.filterText || "").trim()
      || (ctx.state.filterConditions || []).length)) {
    deps.scheduleDocumentFilterRun(1200, "external-update");
  }
}

function mergeFilterCorpusRowsForHits() {
  const corpus = ctx.filterTextCorpus;
  if (!corpus.byNo || !corpus.byNo.size) return;
  for (const no of ctx.filterHits) {
    const seg = ctx.segments[no - 1];
    if (!seg) continue;
    // 正在编辑/已保存的行保持本地对象，不能被旧语料覆盖。
    if (seg._dirty || seg._userEdited) continue;
    if (!seg._virtual && !seg._loading) continue;
    const row = corpus.byNo.get(no);
    if (!row) continue;
    // Never alias a mutable corpus cache row into the live workspace: user
    // edits/status patches must not rewrite the saved memoQ corpus used for
    // subsequent filtering within its TTL.
    ctx.segments[no - 1] = Object.assign({}, row);
  }
}

function markFilterHitStatuses() {
  const statusMap = ctx.filterStatusIndex.byNo;
  const corpusMap = ctx.filterTextCorpus.byNo;
  // 原生状态过滤命中行的状态就是该分类的归一化状态（未加载块也能显示徽标）。
  const nativeStatus = ctx.filterMeta && ctx.filterMeta.statusSource === "native"
    ? normalizedStatusForCategory(ctx.filterMeta.category) : "";
  for (const no of ctx.filterHits) {
    const seg = ctx.segments[no - 1];
    if (!seg || (!seg._virtual && !seg._loading)) continue;
    let status = statusMap && statusMap.get(no);
    if (!status && corpusMap && corpusMap.size) {
      const row = corpusMap.get(no);
      if (row && row.status) status = row.status;
    }
    if (!status && nativeStatus) status = nativeStatus;
    if (!status) continue;
    if (seg.status !== status && !statusAuthority.canProject({ key: seg.key, status, source: "filter-status" })) continue;
    seg.status = status;
    seg._filterStatusKnown = true;
  }
}

function backfillFilterBlocks(hits, blockSize) {
  const blocks = new Set();
  const current = ctx.segments[ctx.state.current];
  const currentNo = current ? Number(current.no) : 0;
  let currentBlock = -1;
  for (const raw of hits) {
    const no = Number(raw);
    const seg = ctx.segments[no - 1];
    if (!seg || (!seg._virtual && !seg._loading)) continue;
    const start = Math.max(0, Math.floor((no - 1) / blockSize) * blockSize);
    blocks.add(start);
    if (no === currentNo) currentBlock = start;
  }
  const list = Array.from(blocks).sort((a, b) => a - b);
  if (currentBlock >= 0) {
    const index = list.indexOf(currentBlock);
    if (index > 0) {
      list.splice(index, 1);
      list.unshift(currentBlock);
    }
  }
  return list;
}

// 状态筛选的原生命中先完整列出；未加载的命中行正文按块顺序补齐，不随滚动触发。
async function backfillFilterRows() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return false;
  const hits = ctx.filterHits.slice();
  if (!hits.length) return false;
  const blockSize = Math.max(1, Number(deps.VIRTUAL_BLOCK_SIZE) || 100);
  const doc = filterDocumentKey();
  const token = (filterBackfillToken += 1);
  const blocks = backfillFilterBlocks(hits, blockSize);
  if (!blocks.length) {
    filterBackfillActive = false;
    return true;
  }
  filterBackfillActive = true;
  const hitSet = new Set(hits.map(Number));
  for (const start of blocks) {
    if (token !== filterBackfillToken || !ctx.filterIsActive || filterDocumentKey() !== doc) return false;
    let normalized = null;
    try {
      const reply = await host.invokeEngineApi("windowRows", [start, blockSize]);
      if (token !== filterBackfillToken || !ctx.filterIsActive || filterDocumentKey() !== doc) return false;
      if (reply && reply.ok && reply.value && reply.value.ok
          && Array.isArray(reply.value.rows) && reply.value.rows.length) {
        const params = {
          rows: reply.value.rows,
          project: { name: "memoQ", file: "", languages: "", progress: null },
        };
        normalized = await host.sidecar.call("workspace.normalize", params);
        if (token !== filterBackfillToken || !ctx.filterIsActive || filterDocumentKey() !== doc) return false;
        if (!normalized || !normalized.ok || !normalized.result) {
          await new Promise((resolve) => setTimeout(resolve, 120));
          if (token !== filterBackfillToken || !ctx.filterIsActive || filterDocumentKey() !== doc) return false;
          normalized = await host.sidecar.call("workspace.normalize", params).catch(() => null);
        }
      }
    } catch (_) {
      normalized = null;
    }
    if (token !== filterBackfillToken || !ctx.filterIsActive || filterDocumentKey() !== doc) return false;
    if (normalized && normalized.ok && normalized.result) {
      const changed = [];
      for (const row of normalized.result.segments || []) {
        const no = Number(row && row.no);
        if (!Number.isFinite(no) || no < 1) continue;
        const current = ctx.segments[no - 1];
        if (!current || current._dirty || current._userEdited) continue;
        if (!current._virtual && !current._loading) continue;
        if (current._filterStatusKnown) row._filterStatusKnown = true;
        if (current._localDraftPending) row._localDraftPending = true;
        ctx.segments[no - 1] = row;
        if (hitSet.has(no)) changed.push(no);
      }
      for (const no of changed) {
        const seg = ctx.segments[no - 1];
        if (seg && typeof deps.patchSegmentListRow === "function") deps.patchSegmentListRow(seg);
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  if (token === filterBackfillToken && ctx.filterIsActive) {
    filterBackfillActive = false;
  }
  return true;
}

function applyFilterFocus(options) {
  const opts = options || {};
  const list = document.querySelector("#segList");
  const current = ctx.segments[ctx.state.current];
  const currentNo = current ? Number(current.no) : 0;
  const inHits = currentNo > 0 && ctx.filterHits.indexOf(currentNo) >= 0;
  if (opts.recompute) {
    if (current) deps.renderEditor(current);
    return;
  }
  // 当前段被过滤掉时，像 memoQ 过滤一样落到第一个命中段；否则保持焦点。
  if (!inHits && ctx.filterHits.length) {
    deps.selectSegment(ctx.filterHits[0], "filter");
    return;
  }
  if (list) list.scrollTop = 0;
  scrollSegmentListTo(currentNo, "nearest");
}

// 自动跳段/快捷键导航只走当前可见列表：过滤状态下不会跳到被过滤掉的段。
function adjacentVisibleSegment(delta) {
  const current = ctx.segments[ctx.state.current];
  if (!current) return null;
  if (ctx.filterIsActive) {
    const pos = ctx.filterHits.indexOf(Number(current.no));
    if (pos < 0) return null;
    const nextNo = ctx.filterHits[pos + delta];
    return nextNo ? (ctx.segments.find((item) => Number(item.no) === Number(nextNo) && !item.locked) || null) : null; // unfiltered locked rule
  }
  const next = ctx.segments[ctx.state.current + delta];
  return next && !next.locked ? next : null;
}

function nextVisibleSegmentFrom(startIndex) {
  if (ctx.filterIsActive) {
    const currentNo = ctx.segments[startIndex] ? Number(ctx.segments[startIndex].no) : 0;
    for (const no of ctx.filterHits) {
      const seg = Number(no) > currentNo ? ctx.segments[no - 1] : null;
      if (seg && !seg.locked) return seg; // mirror unfiltered: skip locked rows
    }
    return null;
  }
  const start = Number(startIndex);
  if (!Number.isFinite(start) || start < 0) return null;
  return ctx.segments.slice(start + 1).find((item) => !item.locked) || null;
}

function applyDocumentFilterResult(result, meta, options) {
  cancelFilterBackfill();
  const mod = window.SerapiFullFilter;
  const hits = Array.isArray(result && result.hits) ? result.hits.slice() : [];
  const opts = options || {};
  const total = Number(meta && meta.total) || Number(ctx.documentRowTotal) || ctx.segments.length;
  // E468: a virtual scaffold may have been created from a provisional total
  // (for example the remembered row number) and must still grow when the
  // authoritative total arrives. Do not gate expansion on virtualRowsEnabled.
  if (total > ctx.segments.length) deps.enableVirtualRows(total, ctx.segments);
  if (!ctx.filterIsActive && !opts.keepScroll) {
    const list = document.querySelector("#segList");
    ctx.filterSavedScrollTop = list ? list.scrollTop : 0;
  }
  const statusSource = String((result && result.statusSource) || "");
  const category = String((meta && meta.category) || ctx.state.statusFilter || "all");
  ctx.filterIsActive = true;
  ctx.filterHits = hits;
  ctx.filterMeta = {
    total,
    category,
    query: String((meta && meta.query) || ""),
    conditions: (meta && meta.conditions) || [],
    unknownStatus: Number(result && result.unknownStatus) || 0,
    missingRows: Number(result && result.missingRows) || 0,
    statusSource,
    statusFallback: !!(result && result.statusFallback),
    statusFallbackReason: String((result && result.statusFallbackReason) || ""),
    draftOnly: category === "drafts",
  };
  // 原生命中集合单独保存：过滤中的本地确认/拒绝只补这里，不重发原生过滤。
  ctx.filterNativeStatusHits = statusSource === "native" && Array.isArray(result && result.statusNos)
    ? result.statusNos.slice() : null;
  if (statusSource === "native") ctx.filterNativeFallbackNotified = false;
  mergeFilterCorpusRowsForHits();
  markFilterHitStatuses();
  if (category === "drafts") {
    const persisted = draftFilterInfo().persisted;
    for (const seg of ctx.segments) if (seg) delete seg._localDraftPending;
    for (const no of hits) {
      const seg = ctx.segments[Number(no) - 1];
      if (!seg || seg._confirmSettling || seg._dirty || seg._userEdited) continue;
      if (persisted.has(Number(no))) seg._localDraftPending = true;
    }
  }
  setFilterBusy(false);
  deps.renderSegmentList({ force: true });
  deps.renderFilterSummary();
  applyFilterFocus(opts);
  backfillFilterRows().catch(() => {});
}

function clearAppliedFilter(options) {
  const opts = options || {};
  const wasActive = ctx.filterIsActive;
  const wasDraftFilter = !!(ctx.filterMeta && ctx.filterMeta.category === "drafts");
  cancelFilterBackfill();
  // 清除后迟到的全文扫描结果不能再恢复筛选。
  if (window.SerapiFullFilter) window.SerapiFullFilter.cancel(deps.filterRunState);
  // 原生状态过滤只改 memoQ 视图：清除列表的同时把引擎过滤也清掉；清除失败时
  // clearNativeStatusFilter 会保留刷新守卫，下次清除/切文档重试。
  if (ctx.filterNativeStatusActive || filterNativeStatusBusy) {
    deps.clearNativeStatusFilter().then((ok) => {
      if (!ok) {
        deps.toast(deps.i18nText("workspace.toast.filter_failed",
          { reason: "清除 memoQ 原生状态过滤失败" }, "清除 memoQ 原生状态过滤失败"));
      }
    }).catch(() => {});
  }
  ctx.filterNativeStatusHits = null;
  ctx.filterNativeFallbackNotified = false;
  clearTimeout(ctx.filterDebounceTimer);
  // Leaving a filter renders the full document list again. Make sure the
  // virtual scaffold already covers the authoritative total first; otherwise
  // the clear path can fall back to a full synchronous list rebuild on long
  // documents (the 7s freeze after switching back to 全部).
  const expectedTotal = Math.max(
    Number(ctx.segments.length) || 0,
    Number(ctx.documentRowTotal) || 0,
    Number(ctx.filterMeta && ctx.filterMeta.total) || 0,
  );
  if (expectedTotal > ctx.segments.length) deps.enableVirtualRows(expectedTotal, ctx.segments);
  ctx.filterIsActive = false;
  ctx.filterHits = [];
  ctx.filterMeta = null;
  if (wasDraftFilter) {
    for (const seg of ctx.segments) if (seg) delete seg._localDraftPending;
  }
  clearTimeout(ctx.filterRecomputeTimer);
  setFilterBusy(false);
  deps.renderSegmentList();
  deps.renderFilterSummary();
  const list = document.querySelector("#segList");
  const current = ctx.segments[ctx.state.current];
  // 清除筛选必须保留用户取消筛选时选中的段（包括筛选后重新选中的命中段），
  // 不能锁死回打开筛选前的段。列表恢复后把当前段滚到可见位置即可。
  if (wasActive && current && !opts.keepScroll) {
    deps.revealSegmentInList(current.no, "center");
  } else if (wasActive && list && ctx.filterSavedScrollTop !== null && !opts.keepScroll) {
    list.scrollTop = ctx.filterSavedScrollTop;
  }
  if (!opts.keepScroll) ctx.filterSavedScrollTop = null;
  if (current) deps.renderEditor(current);
  if (!opts.silent) setFilterInfo("");
}

function scheduleFilterRecompute(delay) {
  clearTimeout(ctx.filterRecomputeTimer);
  ctx.filterRecomputeTimer = setTimeout(() => { recomputeDocumentFilter(); }, Math.max(0, Number(delay) || 0));
}

// 只用现有命中/全文缓存重算命中（状态被本地确认、语料被补丁等场景），
// 不重新请求原生过滤、也不重扫全文。
function recomputeDocumentFilter() {
  if (!ctx.filterIsActive) return false;
  const mod = window.SerapiFullFilter;
  if (!mod) return false;
  // 分类正在切换（ctx.state 已变、新结果未到）时不按旧分类的原生命中重算，
  // 否则会拿旧分类的段号套到新分类上短暂显示错误结果。
  if (ctx.filterMeta && String(ctx.state.statusFilter || "all") !== String(ctx.filterMeta.category || "all")) {
    return false;
  }
  const category = String(ctx.state.statusFilter || "all");
  if (keepFilterOnStatusChange() && category !== "drafts") return false;
  const query = String(ctx.state.filterText || "").trim();
  const conditions = mod.normalizeConditions(ctx.state.filterConditions);
  const needsStatus = mod.categoryStatuses(category) !== null;
  const needsDrafts = category === "drafts";
  const needsText = !!query || conditions.length > 0;
  if (!needsStatus && !needsText && !needsDrafts) { clearAppliedFilter(); return true; }
  const nativeHits = needsStatus && ctx.filterMeta && ctx.filterMeta.statusSource === "native"
    && Array.isArray(ctx.filterNativeStatusHits) ? ctx.filterNativeStatusHits : null;
  if (needsStatus && !nativeHits
      && (!ctx.filterStatusIndex.byNo || !ctx.filterStatusIndex.byNo.size)) return false;
  if (needsText && (!ctx.filterTextCorpus.byNo || !ctx.filterTextCorpus.byNo.size)) return false;
  const total = Number(ctx.documentRowTotal) || ctx.segments.length;
  const draftSet = needsDrafts ? draftFilterInfo().all : null;
  const result = evaluateDocumentFilter({
    total, category, query, conditions,
    nativeStatus: nativeHits ? { mode: "native", nos: nativeHits } : null,
    statuses: nativeHits ? null : { byNo: ctx.filterStatusIndex.byNo },
    corpus: needsText ? { byNo: ctx.filterTextCorpus.byNo } : null,
    draftAt: draftSet ? (no) => draftSet.has(Number(no)) : null,
  });
  applyDocumentFilterResult(result, { total, category, query, conditions },
    { keepScroll: true, recompute: true });
  return true;
}

async function runDocumentFilter(reason) {
  const mod = window.SerapiFullFilter;
  if (!mod) return;
  // Reserve a ticket before any preflight await. A later input/clear/document
  // reset increments/cancels the same seq; this older invocation must not call
  // mod.run afterwards (which would mint a fresh seq and revive stale state).
  const runState = deps.filterRunState;
  const preflightSeq = Number(runState.seq || 0) + 1;
  runState.seq = preflightSeq;
  const preflightCurrent = () => Number(runState.seq) === preflightSeq;
  const category = String(ctx.state.statusFilter || "all");
  const query = String(ctx.state.filterText || "").trim();
  const conditions = mod.normalizeConditions(ctx.state.filterConditions);
  const needsStatus = mod.categoryStatuses(category) !== null;
  const needsDrafts = category === "drafts";
  const needsText = !!query || conditions.length > 0;
  if (!needsStatus && !needsText && !needsDrafts) { clearAppliedFilter(); return; }
  if (ctx.workspaceSource !== "engine-listRows") {
    setFilterBusy(false);
    setFilterInfo("当前是合成数据，不能执行全文过滤");
    deps.toast("当前是合成数据，不能执行全文过滤");
    return;
  }
  const knownTotal = typeof deps.getAuthoritativeDocumentTotal === "function"
    ? Number(deps.getAuthoritativeDocumentTotal()) || 0 : 0;
  let total = knownTotal > 0 ? knownTotal : (Number(ctx.documentRowTotal) || ctx.segments.length);
  if (knownTotal <= 0 && typeof deps.ensureDocumentTotal === "function") {
    setFilterBusy(true, "正在确认文档总段数…");
    const ensured = Number(await deps.ensureDocumentTotal()) || 0;
    if (!preflightCurrent()) return false;
    setFilterBusy(false);
    if (ensured > 0) total = ensured;
    else {
      const text = deps.i18nText("workspace.toast.filter_total_unknown", {},
        "文档总段数尚未确认，请稍后重试");
      setFilterInfo(text);
      deps.toast(text);
      return false;
    }
  }
  if (total && Number(ctx.documentRowTotal) !== total) ctx.documentRowTotal = total;
  if (!total) {
    setFilterBusy(false);
    setFilterInfo("文档尚未就绪，稍后再试");
    return;
  }
  // 分类切回“全部”（或只留文本条件）、或原生能力不可用时，先清掉引擎里的
  // 原生状态过滤（否则 memoQ 视图仍过滤，listRows 的 total 不是文档总段数）。
  const nativeStatus = needsStatus && await deps.canUseNativeStatusFilter(window.serapiHost);
  if (!preflightCurrent()) return false;
  if (!nativeStatus && (ctx.filterNativeStatusActive || filterNativeStatusBusy)) {
    await deps.clearNativeStatusFilter();
    if (!preflightCurrent()) return false;
  }
  const needsScan = (!nativeStatus && needsStatus && !filterStatusIndexFresh())
    || (needsText && !filterTextCorpusFresh());
  const showBusy = nativeStatus || needsScan;
  await mod.run(runState, {
    requirements: () => ({
      nativeStatus,
      status: needsStatus && !nativeStatus,
      text: needsText,
    }),
    onStart: () => {
      if (!showBusy) return;
      // 明确区分“原生状态过滤请求中”和“全文读取中”，用户能看出数据来源。
      setFilterBusy(true, nativeStatus
        ? (needsText ? "正在请求 memoQ 状态过滤并读取全文…" : "正在请求 memoQ 状态过滤…")
        : (needsText ? "正在读取全文…" : "正在读取全文状态…"));
    },
    loadNativeStatus: () => deps.loadStatusFilterHits(category),
    loadStatuses: () => loadFullStatusIndex(),
    loadCorpus: () => loadFullTextCorpus(total),
    evaluate: ({ nativeStatus: loadedNative, statuses, corpus }) => {
      const draftSet = needsDrafts ? draftFilterInfo().all : null;
      return evaluateDocumentFilter({
        total, category, query, conditions,
        nativeStatus: loadedNative, statuses, corpus,
        draftAt: draftSet ? (no) => draftSet.has(Number(no)) : null,
      });
    },
    onApplied: (result) => applyDocumentFilterResult(result, { total, category, query, conditions }),
    onFailed: (err) => {
      setFilterBusy(false);
      const message = String(err && err.message || err).slice(0, 120);
      const text = deps.i18nText("workspace.toast.filter_failed", { reason: message }, message);
      setFilterInfo(text);
      deps.toast(text);
    },
  });
}

function reapplyFilterAfterRetentionDisabled() {
  if (!ctx.filterIsActive) return false;
  clearTimeout(ctx.filterRecomputeTimer);
  ctx.filterRecomputeTimer = 0;
  runDocumentFilter("retention-disabled").catch(() => {});
  return true;
}

    return {
      evaluateDocumentFilter,
      resetDocumentFilterCaches,
      setFilterInfo,
      setFilterBusy,
      loadFullStatusIndex,
      loadFullTextCorpus,
      noteFilterStatusChange,
      patchFilterCorpusRow,
      noteRowsUpdatedForFilter,
      clearAppliedFilter,
      runDocumentFilter,
      reapplyFilterAfterRetentionDisabled,
      adjacentVisibleSegment,
      nextVisibleSegmentFrom,
    };
  }

  window.SerapiFilterRun = { create };
})();
