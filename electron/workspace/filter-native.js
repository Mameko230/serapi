/* Native Engine status filter with full-scan fallback. */
(function () {
  if (window.SerapiFilterNative) return;

  function create(deps) {
    const window = deps.window;
    const FILTER_NATIVE_STATUS_POLL_MS = 80;
    const FILTER_NATIVE_STATUS_TIMEOUT_MS = 6000;
    const FILTER_NATIVE_CLEAR_TIMEOUT_MS = 2500;
function nativeFilterBusyBegin() { deps.setNativeStatusBusy(deps.getNativeStatusBusy() + 1); }
function nativeFilterBusyEnd() { deps.setNativeStatusBusy(Math.max(0, deps.getNativeStatusBusy() - 1)); }

function filterSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)));
}

function filterEngineErrText(reply, value) {
  const source = value || (reply && reply.value) || null;
  const text = String((source && (source.err || source.error))
    || (reply && reply.error) || "");
  return text ? "：" + text.slice(0, 120) : "";
}

// 原生状态过滤能力：新版编辑器 + capabilities.features.filter（文档 API 就绪）。
async function canUseNativeStatusFilter(host) {
  if (deps.getNativeFilterAvailable() !== null) return deps.getNativeFilterAvailable();
  if (!host || !host.invokeEngineApi) { deps.setNativeFilterAvailable(false); return false; }
  try {
    const caps = await host.invokeEngineApi("capabilities", []);
    deps.setNativeFilterAvailable(!!(caps && caps.ok && caps.value && caps.value.ok
      && caps.value.editor === "new"
      && caps.value.features && caps.value.features.filter));
  } catch (_) { deps.setNativeFilterAvailable(false); }
  return deps.getNativeFilterAvailable();
}

// 发一次原生状态过滤并轮询结果。POST 返回 {pending:true, req}；只接受 req 匹配的
// 最新状态。返回 {mode:'native', nos:[1 基段号], rowIds:[0 基 rowId]}。
async function requestNativeStatusFilter(statuses) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) throw new Error("Engine 未就绪");
  const started = await host.invokeEngineApi("filterReq", ["source", "", "", false, statuses || []]);
  const value = started && started.value;
  if (!started || !started.ok) {
    throw new Error("原生状态过滤调用失败" + filterEngineErrText(started, value));
  }
  if (!value || !value.ok) {
    throw new Error("原生状态过滤未启动" + filterEngineErrText(null, value));
  }
  const req = Number(value.req);
  if (!Number.isFinite(req) || req < 1) throw new Error("原生状态过滤缺少请求序号");
  // 本轮过滤运行的序号：分类再切换后，旧轮询必须尽快退出，不能把旧分类结果应用回来。
  const seq = Number(deps.filterRunState.seq);
  const deadline = Date.now() + FILTER_NATIVE_STATUS_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (Number(deps.filterRunState.seq) !== seq) throw new Error("原生状态过滤已被新分类取消");
    await filterSleep(FILTER_NATIVE_STATUS_POLL_MS);
    const reply = await host.invokeEngineApi("filterState", []);
    const st = reply && reply.value;
    if (!reply || !reply.ok || !st || !st.ok) {
      throw new Error("原生状态过滤状态读取失败" + filterEngineErrText(reply, st));
    }
    if (Number(st.req) !== req) continue; // 旧请求的状态：继续等本轮
    if (st.status === "error") {
      throw new Error(String(st.error || "memoQ 过滤失败").slice(0, 160));
    }
    if (st.status !== "done") continue; // pending
    const nos = Array.isArray(st.rowNos)
      ? st.rowNos.map(Number).filter((no) => Number.isFinite(no) && no >= 1)
      : [];
    return { mode: "native", nos, rowIds: Array.isArray(st.rowIds) ? st.rowIds.slice() : [] };
  }
  throw new Error("原生状态过滤超时（" + FILTER_NATIVE_STATUS_TIMEOUT_MS + "ms）");
}

// 清除引擎原生过滤。成功才解除刷新守卫；失败时保留守卫（memoQ 视图可能仍在过
// 滤，listRows 的 total 不能当文档总段数），由下一次清除/切文档重试。
async function clearNativeStatusFilter() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) { deps.setNativeStatusActive(false); return true; }
  nativeFilterBusyBegin();
  try {
    const started = await host.invokeEngineApi("clearFilterReq", []);
    const value = started && started.value;
    if (!started || !started.ok || !value || !value.ok) {
      throw new Error("清除原生过滤失败" + filterEngineErrText(started, value));
    }
    const req = Number(value.req);
    const deadline = Date.now() + FILTER_NATIVE_CLEAR_TIMEOUT_MS;
    while (Date.now() < deadline) {
      await filterSleep(60);
      const reply = await host.invokeEngineApi("filterState", []);
      const st = reply && reply.value;
      if (!reply || !reply.ok || !st || !st.ok) throw new Error("清除原生过滤状态读取失败");
      // 清除请求已被更新的过滤请求取代：让位给新请求，不算失败。
      if (Number.isFinite(req) && Number(st.req) !== req) {
        deps.setNativeStatusActive(false);
        deps.setNativeStatusHits(null);
        return true;
      }
      if (!st.active && st.status !== "pending") {
        deps.setNativeStatusActive(false);
        deps.setNativeStatusHits(null);
        return true;
      }
    }
    throw new Error("清除原生过滤超时");
  } catch (err) {
    deps.setNativeLastError(String(err && err.message || err).slice(0, 160));
    return false;
  } finally {
    nativeFilterBusyEnd();
  }
}

// 状态分类取数：正常路径就是原生 filter；只有明确失败才回退全文状态扫描，
// 回退由 statusFallback 标记，过滤栏与 toast 都会写明。
async function loadStatusFilterHits(categoryKey) {
  const mod = window.SerapiFullFilter;
  const statuses = mod ? mod.categoryNativeStatuses(categoryKey) : null;
  const seq = Number(deps.filterRunState.seq);
  nativeFilterBusyBegin();
  try {
    const native = await requestNativeStatusFilter(statuses);
    deps.setNativeStatusActive(true);
    deps.setNativeLastError("");
    return native;
  } catch (err) {
    // 分类已被新点击取代：本轮直接作废，不能清掉新一轮刚发出的原生过滤。
    if (Number(deps.filterRunState.seq) !== seq) throw err;
    deps.setNativeLastError(String(err && err.message || err).slice(0, 160));
    // 引擎网格可能还停在上一次原生过滤上：先清除，避免把命中数当总段数。
    await clearNativeStatusFilter();
    const index = await deps.loadFullStatusIndex(); // 再失败会走 onFailed
    return { mode: "fallback-scan", statuses: index, reason: deps.getNativeLastError() };
  } finally {
    nativeFilterBusyEnd();
  }
}

    return {
      canUse: canUseNativeStatusFilter,
      clear: clearNativeStatusFilter,
      loadHits: loadStatusFilterHits,
      request: requestNativeStatusFilter,
    };
  }

  window.SerapiFilterNative = { create };
})();
