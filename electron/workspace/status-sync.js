/* Segment status polling, verification and visible-row reconciliation. */
(function () {
  if (window.SerapiStatusSync) return;

  function create(deps) {
    const window = deps.window;
    const ctx = deps.ctx;
const STATUS_CLASS = { confirmed: "confirmed", edited: "edited", reviewer1: "r1", reviewer2: "r2", rejected: "rejected", untranslated: "untranslated", draft: "edited" };
function patchStatusRow(seg) {
  if (ctx.filterIsActive) { deps.renderSegmentList(); return; }
  const row = window.document.querySelector(`#segList .seg[data-no="${Number(seg.no)}"]`);
  if (!row) return;
  row.dataset.status = String(seg.status || "");
  const badge = row.querySelector(".seg-meta .badge");
  if (badge) { badge.textContent = deps.statusLabel(seg.status); badge.className = "badge " + (STATUS_CLASS[seg.status] || ""); }
}
function applyVerifiedStatus(seg, status) {
  if (!seg || !status || seg.status === status) return false;
  if (!deps.applyRemoteStatus(seg, status)) return false;
  deps.noteFilterStatusChange(seg.no, status);
  patchStatusRow(seg);
  const current = ctx.segments[ctx.state.current];
  if (current && String(current.key) === String(seg.key)) {
    deps.$("#targetState").textContent = deps.targetStateText(current);
    deps.$("#statusNote").textContent = `第 ${current.no} 段 · ${deps.statusLabel(current.status)}`;
  }
  return true;
}

// A stale metaOnly/listRows read must not downgrade a just-confirmed row. If
// two independent native reads agree on a lower status, the local optimistic
// value is wrong and must be corrected (e.g. a confirm that never reached the
// server). If they disagree, keep the higher local status.
async function verifyStatusWithTwoSources(key, expectedStatus) {
  if (ctx.statusVerifyInFlight.has(key)) return;
  ctx.statusVerifyInFlight.add(key);
  try {
    const seg = ctx.segments.find((item) => String(item.key) === String(key));
    if (!seg || seg.status !== expectedStatus) return;
    const pending = ctx.pendingRowStatus.get(key);
    if (pending && Date.now() < pending.until) return;
    const id = deps.segmentRowId(seg);
    if (id === null) return;
    const host = window.serapiHost;
    if (!host || !host.invokeEngineApi) return;
    let current = ctx.segments.find((item) => String(item.key) === String(key));
    if (!current || current.status !== expectedStatus) return;
    const readSources = async () => {
      const [metaReply, listReply] = await Promise.all([
        host.invokeEngineApi("rowStatuses", [[id]]),
        host.invokeEngineApi("listRows", []),
      ]);
      const metaRows = metaReply && metaReply.ok && metaReply.value && metaReply.value.rows;
      const metaStatus = Array.isArray(metaRows) && metaRows[0] ? metaRows[0].status : "";
      const listed = listReply && listReply.ok && listReply.value && listReply.value.rows;
      const listRow = Array.isArray(listed)
        ? listed.find((row) => Number(row.rowNo) === Number(current.no)) : null;
      const listStatus = listRow && listRow.status ? listRow.status : "";
      return { metaStatus, listStatus };
    };
    let { metaStatus, listStatus } = await readSources();
    current = ctx.segments.find((item) => String(item.key) === String(key));
    if (!current || current.status !== expectedStatus) return;
    const lower = (status) => !!status && deps.statusRank(status) < deps.statusRank(current.status);
    const accepted = () => {
      const metaLower = lower(metaStatus);
      const listLower = lower(listStatus);
      return (metaLower && listLower)
        || (!metaStatus && listLower)
        || (metaLower && !listStatus);
    };
    // A conflict or a missing metaOnly row is not enough to decide. Refresh the
    // single Engine row cache (read-only) and ask again; this is also the path
    // that catches an edit made directly in memoQ before the next bulk poll.
    let forcedRefresh = false;
    if (!accepted() && (lower(metaStatus) || lower(listStatus) || !metaStatus || !listStatus)) {
      await host.invokeEngineApi("refreshRowCacheByRow", [current.no]).catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 320));
      const reread = await readSources();
      metaStatus = reread.metaStatus;
      listStatus = reread.listStatus;
      current = ctx.segments.find((item) => String(item.key) === String(key));
      if (!current || current.status !== expectedStatus) return;
      forcedRefresh = true;
    }
    if (forcedRefresh) {
      // After a forced single-row read, the Engine row cache is the tie-breaker:
      // it is what memoQ's own grid shows. metaOnly may still be stale.
      if (listStatus && deps.statusRank(listStatus) < deps.statusRank(current.status)) {
        applyVerifiedStatus(current, listStatus);
      } else if (!listStatus && metaStatus && deps.statusRank(metaStatus) < deps.statusRank(current.status)) {
        applyVerifiedStatus(current, metaStatus);
      }
    } else if (accepted()) {
      applyVerifiedStatus(current, metaStatus || listStatus);
    }
  } catch (_) {
  } finally {
    ctx.statusVerifyInFlight.delete(key);
  }
}

function scheduleStatusVerification(seg) {
  if (!seg || !seg.key) return;
  const key = String(seg.key);
  if (ctx.statusVerifyTimers.has(key)) return;
  const expectedStatus = seg.status;
  const timer = setTimeout(() => {
    ctx.statusVerifyTimers.delete(key);
    verifyStatusWithTwoSources(key, expectedStatus).catch(() => {});
  }, 2400);
  ctx.statusVerifyTimers.set(key, timer);
}

const pendingStatusEventIds = new Set();
let statusEventTimer = null;
let statusEventInFlight = false;

function applyEventStatus(seg, status) {
  if (!seg || !status || seg.status === status) return false;
  const key = String(seg.key);
  const pending = ctx.pendingRowStatus.get(key);
  if (pendingStatusProtects(pending, status)) return false;
  if (pending) ctx.pendingRowStatus.delete(key);
  if (!deps.applyRemoteStatus(seg, status)) return false;
  deps.noteFilterStatusChange(seg.no, status);
  patchStatusRow(seg);
  return true;
}

// Engine 的状态单元格变化会带 rowIds；只刷新这几行，不重新拉全文档。
// 这是“实时同步”的主路径；metaOnly 批量刷新只做兜底。
function scheduleStatusForRowIds(rowIds) {
  const list = Array.isArray(rowIds) ? rowIds : [];
  for (const id of list) {
    if (id !== null && id !== undefined && String(id) !== "") pendingStatusEventIds.add(String(id));
  }
  if (!pendingStatusEventIds.size) return;
  clearTimeout(statusEventTimer);
  statusEventTimer = setTimeout(() => {
    const ids = Array.from(pendingStatusEventIds);
    pendingStatusEventIds.clear();
    refreshStatusesForRowIds(ids).catch(() => {});
  }, 120);
}

async function refreshStatusesForRowIds(rowIds) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !ctx.segments.length) return false;
  if (statusEventInFlight) return false;
  const wanted = new Set((rowIds || []).map((id) => String(id)));
  const targets = ctx.segments.filter((seg) => wanted.has(String(deps.segmentRowId(seg))));
  if (!targets.length) return false;
  statusEventInFlight = true;
  try {
    const [metaReply, listReply] = await Promise.all([
      host.invokeEngineApi("rowStatuses", Array.from(wanted)),
      host.invokeEngineApi("listRows", []),
    ]);
    const value = metaReply && metaReply.ok ? metaReply.value : null;
    const fresh = new Map();
    if (value && value.ok && Array.isArray(value.rows)) {
      for (const row of value.rows) fresh.set(String(row.rowId), row.status);
    }
    const listed = listReply && listReply.ok && listReply.value && listReply.value.rows;
    const byNo = new Map(Array.isArray(listed)
      ? listed.map((row) => [Number(row.rowNo), row.status]) : []);
    let changed = false;
    const unresolved = [];
    for (const seg of targets) {
      const metaStatus = fresh.get(String(deps.segmentRowId(seg))) || "";
      const listStatus = byNo.get(Number(seg.no)) || "";
      if (metaStatus && listStatus && metaStatus !== listStatus) {
        // An Engine status-cell event is the strongest signal; when the two
        // native reads disagree, refresh this single row and decide below.
        unresolved.push(seg);
        continue;
      }
      const status = listStatus || metaStatus;
      if (status) {
        if (applyEventStatus(seg, status)) changed = true;
      } else {
        unresolved.push(seg);
      }
    }
    // metaOnly 偶尔省略行或与 Engine 快照冲突；强制刷新这几行的完整缓存再读。
    if (unresolved.length) {
      for (const seg of unresolved) {
        await host.invokeEngineApi("refreshRowCacheByRow", [seg.no]).catch(() => {});
      }
      await new Promise((resolve) => setTimeout(resolve, 280));
      const after = await host.invokeEngineApi("listRows", []);
      const rows = after && after.ok && after.value && after.value.rows;
      if (Array.isArray(rows)) {
        const resolved = new Map(rows.map((row) => [Number(row.rowNo), row.status]));
        for (const seg of unresolved) {
          const status = resolved.get(Number(seg.no));
          if (status && applyEventStatus(seg, status)) changed = true;
        }
      }
    }
    if (changed) {
      const current = ctx.segments[ctx.state.current];
      if (current) {
        deps.$("#targetState").textContent = deps.targetStateText(current);
        deps.$("#statusNote").textContent = `第 ${current.no} 段 · ${deps.statusLabel(current.status)}`;
      }
    }
    return changed;
  } catch (_) {
    return false;
  } finally {
    statusEventInFlight = false;
  }
}

async function refreshVisibleStatuses() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return false;
  if (ctx.workspaceSource !== "engine-listRows" || !ctx.segments.length) return false;
  if (ctx.statusSyncInFlight || ctx.segLoadMoreInFlight || ctx.jumpBusy) return false;
  if (!(await deps.canUseFreshStatuses(host))) return deps.legacySyncRowStatuses(host);
  const ids = ctx.segments.map(deps.segmentRowId).filter((id) => id !== null);
  if (!ids.length) return false;
  const __perfT0 = deps.PERF_ON ? performance.now() : 0;
  ctx.statusSyncInFlight = true;
  const seq = ++ctx.statusRefreshSeq;
  try {
    const reply = await host.invokeEngineApi("rowStatuses", [ids]);
    if (seq !== ctx.statusRefreshSeq) return false;
    const value = reply && reply.ok ? reply.value : null;
    if (!value || !value.ok || !Array.isArray(value.rows)) return false;
    const fresh = new Map();
    for (const row of value.rows) fresh.set(String(row.rowId), row.status);
    let changed = false;
    let missingSettled = 0;
    for (const seg of ctx.segments) {
      const status = fresh.get(String(deps.segmentRowId(seg)));
      if (!status) {
        // metaOnly can omit a row entirely. For settled rows, verify through
        // the row cache instead of silently keeping a stale local status.
        if (missingSettled < 8 && deps.statusRank(seg.status) >= deps.statusRank("confirmed")) {
          scheduleStatusVerification(seg);
          missingSettled += 1;
        }
        continue;
      }
      const key = String(seg.key);
      const allowDowngrade = ctx.statusDowngradeAllowed.has(key);
      // metaOnly 也可能比服务端状态旧；没有本机写回时，不能把已确认/已审校
      // 行降级成已编辑（E71 长文档实测的直接症状）。
      if (!allowDowngrade && deps.statusRank(seg.status) >= deps.statusRank("confirmed")
          && deps.statusRank(status) < deps.statusRank(seg.status)) {
        scheduleStatusVerification(seg);
        continue;
      }
      const pending = ctx.pendingRowStatus.get(key);
      // 确认/拒绝的请求还在途时，允许短暂保留乐观状态；过期后以服务端为准。
      if (pendingStatusProtects(pending, status)) continue;
      if (pending) ctx.pendingRowStatus.delete(key);
      if (seg.status !== status) {
        if (!deps.applyRemoteStatus(seg, status)) continue;
        deps.noteFilterStatusChange(seg.no, status);
        patchStatusRow(seg);
        changed = true;
        if (allowDowngrade && deps.statusRank(status) < deps.statusRank("confirmed")) ctx.statusDowngradeAllowed.delete(key);
      }
    }
    if (changed) {
      const current = ctx.segments[ctx.state.current];
      if (current) {
        deps.$("#targetState").textContent = deps.targetStateText(current);
        deps.$("#statusNote").textContent = `第 ${current.no} 段 · ${deps.statusLabel(current.status)}`;
      }
    }
    return changed;
  } catch (_) {
    return false;
  } finally {
    ctx.statusSyncInFlight = false;
    if (deps.PERF_ON) deps.perfAdd("rowStatuses", performance.now() - __perfT0, { rows: ids.length });
  }
}

async function syncRowStatuses() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) { deps.scheduleStatusSync(2500); return; }
  if (ctx.workspaceSource !== "engine-listRows") { deps.scheduleStatusSync(2500); return; }
  if (ctx.segLoadMoreInFlight || ctx.jumpBusy) { deps.scheduleStatusSync(2500); return; }
  await refreshVisibleStatuses();
  // Bulk reconciliation only. Real edits arrive through rows-updated rowIds and
  // refresh 1–2 rows immediately; polling all 628 rows every 3s was unnecessary.
  const delay = ctx.segments.length > 1200 ? 18000 : ctx.segments.length > 400 ? 12000 : 8000;
  deps.scheduleStatusSync(delay);
}

let loadedStatusRefreshTimer = null;
let loadedStatusRefreshInFlight = false;

function scheduleLoadedStatusRefresh(delay) {
  clearTimeout(loadedStatusRefreshTimer);
  loadedStatusRefreshTimer = setTimeout(async () => {
    if (loadedStatusRefreshInFlight || ctx.workspaceSource !== "engine-listRows") return;
    if (!ctx.segments.length || ctx.segments.length > 30) return;
    loadedStatusRefreshInFlight = true;
    try {
      for (const seg of ctx.segments) {
        await host().invokeEngineApi("refreshRowCacheByRow", [seg.no]).catch(() => {});
      }
    } finally {
      loadedStatusRefreshInFlight = false;
      deps.scheduleStatusSync(120);
    }
  }, delay || 350);
}

    function watchdogDecision(input) {
      const data = input || {};
      if (data.userEdited) return "edited";
      if (data.status && deps.statusRank(data.status) >= deps.statusRank("reviewer2")) return "reviewer2";
      const expected = String(data.expectedText == null ? "" : data.expectedText)
        .replace(/\s+/g, " ").trim();
      const current = String(data.currentText == null ? "" : data.currentText)
        .replace(/\s+/g, " ").trim();
      if (expected && current && expected !== current) return "text-changed";
      return "continue";
    }

    return {
      watchdogDecision,
      applyVerifiedStatus,
      verifyStatusWithTwoSources,
      scheduleStatusVerification,
      applyEventStatus,
      scheduleStatusForRowIds,
      refreshStatusesForRowIds,
      refreshVisibleStatuses,
      syncRowStatuses,
      scheduleLoadedStatusRefresh,
    };
  }

  window.SerapiStatusSync = { create };
})();
