/* Segment status polling, verification and visible-row reconciliation. */
(function () {
  if (window.SerapiStatusSync) return;

  function create(deps) {
    const window = deps.window;
    const ctx = deps.ctx;
    const statusAuthority = deps.statusAuthority;
    const normalizeStatus = typeof deps.normalizeStatus === "function"
      ? deps.normalizeStatus
      : (value) => String(value == null ? "" : value);
function statusRowId(seg, identityMode) {
  var id = deps.segmentRowId(seg);
  if (id !== null && id !== undefined) return String(id);
  // Only a legacy adapter that explicitly declares dense-positional may map
  // an unloaded placeholder's display rowNo to a rowId. Opaque adapters must
  // supply placeholder rowIds from their server catalog; otherwise skip it.
  if (identityMode !== "dense-positional") return null;
  var no = Number(seg && seg.no);
  return Number.isFinite(no) && no > 0 ? String(no - 1) : null;
}

function currentGeneration() { return Number(ctx.documentGeneration) || 0; }
    let statusRefreshTicket = null;
const STATUS_CLASS = { confirmed: "confirmed", edited: "edited", reviewer1: "r1", reviewer2: "r2", rejected: "rejected", untranslated: "untranslated", draft: "edited" };
function patchStatusRow(seg) {
  if (ctx.filterIsActive) { deps.renderSegmentList(); return; }
  const row = window.document.querySelector(`#segList .seg[data-no="${Number(seg.no)}"]`);
  if (!row) return;
  // E386: one canonical status governs both the dataset color hook and the
  // badge class. Raw adapter values (e.g. partiallyEdited) used to leave the
  // badge class empty and the row indicator uncolored after an in-place patch.
  const status = normalizeStatus(seg.status);
  row.dataset.status = String(status || "");
  const badge = row.querySelector(".seg-meta .badge");
  if (badge) { badge.textContent = deps.statusLabel(seg.status); badge.className = "badge " + (STATUS_CLASS[status] || ""); }
}
function applyVerifiedStatus(seg, status, source = "readback") {
  const nextStatus = status ? normalizeStatus(status) : "";
  if (!seg || !nextStatus || seg.status === nextStatus) return false;
  if (!statusAuthority.canProject({ key: seg.key, status: nextStatus, source })) return false;
  seg.status = nextStatus;
  deps.noteFilterStatusChange(seg.no, nextStatus);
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
  const generation = currentGeneration();
  const flightKey = generation + "|" + String(key);
  if (ctx.statusVerifyInFlight.has(flightKey)) return;
  ctx.statusVerifyInFlight.add(flightKey);
  try {
    const seg = ctx.segments.find((item) => String(item.key) === String(key));
    if (!seg || seg.status !== expectedStatus) return;
    if (statusAuthority.get(key)) return;
    const id = statusRowId(seg);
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
    if (generation !== currentGeneration()) return;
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
      if (generation !== currentGeneration()) return;
      const reread = await readSources();
      if (generation !== currentGeneration()) return;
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
        applyVerifiedStatus(current, listStatus, "refreshRowCacheByRow");
      } else if (!listStatus && metaStatus && deps.statusRank(metaStatus) < deps.statusRank(current.status)) {
        applyVerifiedStatus(current, metaStatus, "refreshRowCacheByRow");
      }
    } else if (accepted()) {
      applyVerifiedStatus(current, metaStatus || listStatus, "rowStatuses");
    }
  } catch (_) {
  } finally {
    ctx.statusVerifyInFlight.delete(flightKey);
  }
}

function scheduleStatusVerification(seg) {
  if (!seg || !seg.key) return;
  const key = String(seg.key);
  if (ctx.statusVerifyTimers.has(key)) return;
  const expectedStatus = seg.status;
  const generation = currentGeneration();
  const timer = setTimeout(() => {
    ctx.statusVerifyTimers.delete(key);
    if (generation !== currentGeneration()) return;
    verifyStatusWithTwoSources(key, expectedStatus).catch(() => {});
  }, 2400);
  ctx.statusVerifyTimers.set(key, timer);
}

const pendingStatusEventIds = new Set();
let statusEventTimer = null;
let statusEventInFlight = false;
let statusEventFlightGeneration = null;
let pendingStatusEventGeneration = null;

function applyEventStatus(seg, status, source = "status-event") {
  const nextStatus = status ? normalizeStatus(status) : "";
  if (!seg || !nextStatus) return false;
  if (!statusAuthority.canProject({ key: seg.key, status: nextStatus, source })) return false;
  const eventKey = String(seg.key);
  if (seg.status === nextStatus) {
    // E408: any authoritative observation consumes the one-shot local-write
    // downgrade allowance. Leaving it set kept the monotonic guard disabled
    // for every later stale observation of this row (E377/E344 class).
    if (ctx.statusDowngradeAllowed.has(eventKey)) ctx.statusDowngradeAllowed.delete(eventKey);
    return false;
  }
  if (deps.statusRank(nextStatus) < deps.statusRank(seg.status)
      && !ctx.statusDowngradeAllowed.has(eventKey)) {
    // Engine DOM status cells can be stale after a document switch. Route a
    // downgrade through the existing read-only verification instead of letting
    // targeted events flip the canonical server status back and forth.
    scheduleStatusVerification(seg);
    return false;
  }
  ctx.statusDowngradeAllowed.delete(eventKey);
  seg.status = nextStatus;
  deps.noteFilterStatusChange(seg.no, nextStatus);
  patchStatusRow(seg);
  return true;
}

// Engine 的状态单元格变化会带 rowIds；只刷新这几行，不重新拉全文档。
// 这是“实时同步”的主路径；metaOnly 批量刷新只做兜底。
function scheduleStatusForRowIds(rowIds) {
  const generation = currentGeneration();
  if (pendingStatusEventGeneration !== generation) {
    pendingStatusEventIds.clear();
    pendingStatusEventGeneration = generation;
  }
  const list = Array.isArray(rowIds) ? rowIds : [];
  for (const id of list) {
    if (id !== null && id !== undefined && String(id) !== "") pendingStatusEventIds.add(String(id));
  }
  if (!pendingStatusEventIds.size) return;
  clearTimeout(statusEventTimer);
  function drainStatusEvents() {
    if (pendingStatusEventGeneration !== generation) return;
    // A refresh already in flight owns the single-flight slot. Do not consume
    // newly arrived ids while it runs; keep them queued and retry shortly so
    // the old request finishing cannot drop the later event.
    if (statusEventInFlight && statusEventFlightGeneration === generation) {
      clearTimeout(statusEventTimer);
      statusEventTimer = setTimeout(drainStatusEvents, 120);
      return;
    }
    const ids = Array.from(pendingStatusEventIds);
    pendingStatusEventIds.clear();
    refreshStatusesForRowIds(ids, generation).catch(() => {});
  }
  statusEventTimer = setTimeout(drainStatusEvents, 120);
}

async function refreshStatusesForRowIds(rowIds, expectedGeneration) {
  const generation = expectedGeneration === undefined ? currentGeneration() : (Number(expectedGeneration) || 0);
  if (generation !== currentGeneration()) return false;
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !ctx.segments.length) return false;
  if (statusEventInFlight && statusEventFlightGeneration === generation) return false;
  const wanted = new Set((rowIds || []).map((id) => String(id)));
  const targets = ctx.segments.filter((seg) => wanted.has(String(statusRowId(seg))));
  if (!targets.length) return false;
  statusEventInFlight = true;
  statusEventFlightGeneration = generation;
  try {
    const [metaReply, listReply] = await Promise.all([
      host.invokeEngineApi("rowStatuses", Array.from(wanted)),
      host.invokeEngineApi("listRows", []),
    ]);
    if (generation !== currentGeneration()) return false;
    const value = metaReply && metaReply.ok ? metaReply.value : null;
    const fresh = new Map();
    if (value && value.ok && Array.isArray(value.rows)) {
      for (const row of value.rows) {
        const status = row.status ? normalizeStatus(row.status) : "";
        if (status) fresh.set(String(row.rowId), status);
      }
    }
    const listed = listReply && listReply.ok && listReply.value && listReply.value.rows;
    const byNo = new Map(Array.isArray(listed)
      ? listed.map((row) => [Number(row.rowNo), row.status ? normalizeStatus(row.status) : ""]) : []);
    let changed = false;
    const unresolved = [];
    for (const seg of targets) {
      const metaStatus = fresh.get(String(statusRowId(seg))) || "";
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
      if (generation !== currentGeneration()) return false;
      const after = await host.invokeEngineApi("listRows", []);
      if (generation !== currentGeneration()) return false;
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
    if (statusEventFlightGeneration === generation) {
      statusEventInFlight = false;
      statusEventFlightGeneration = null;
    }
  }
}

async function refreshVisibleStatuses(force) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return false;
  if (ctx.workspaceSource !== "engine-listRows" || !ctx.segments.length) return false;
  if (ctx.segLoadMoreInFlight || ctx.jumpBusy) return false;
  const generation = currentGeneration();
  if (statusRefreshTicket && statusRefreshTicket.generation === generation && !force) return false;
  const __perfT0 = deps.PERF_ON ? performance.now() : 0;
  const seq = ++ctx.statusRefreshSeq;
  const ticket = { generation, seq };
  statusRefreshTicket = ticket;
  ctx.statusSyncInFlight = true;
  let ids = [];
  const ticketIsCurrent = () => statusRefreshTicket === ticket
    && ticket.seq === ctx.statusRefreshSeq && generation === currentGeneration();
  try {
    if (!(await deps.canUseFreshStatuses(host))) {
      if (!ticketIsCurrent()) return false;
      return deps.legacySyncRowStatuses(host);
    }
    if (!ticketIsCurrent()) return false;
    let identityMode = "";
    try {
      const capsReply = await host.invokeEngineApi("capabilities", []);
      const ri = capsReply && capsReply.ok && capsReply.value && capsReply.value.adapter && capsReply.value.adapter.rowIdentity;
      if (ri && ri.schema === "opaque-rowid-v1") identityMode = String(ri.mode || "");
    } catch (_) {}
    if (!ticketIsCurrent()) return false;
    ids = ctx.segments.map((seg) => statusRowId(seg, identityMode)).filter((id) => id !== null);
    if (!ids.length) return false;
    const reply = await host.invokeEngineApi("rowStatuses", [ids]);
    if (!ticketIsCurrent()) return false;
    const value = reply && reply.ok ? reply.value : null;
    if (!value || !value.ok || !Array.isArray(value.rows)) return false;
    const fresh = new Map();
    for (const row of value.rows) {
      const status = row.status ? normalizeStatus(row.status) : "";
      if (status) fresh.set(String(row.rowId), status);
    }
    let changed = false;
    let missingSettled = 0;
    for (const seg of ctx.segments) {
      const status = fresh.get(String(statusRowId(seg, identityMode)));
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
      // Bulk observations cannot settle or overwrite an active save/confirm.
      if (!statusAuthority.canProject({ key, status, source: "rowStatuses" })) continue;
      if (seg.status !== status) {
        seg.status = status;
        deps.noteFilterStatusChange(seg.no, status);
        patchStatusRow(seg);
        changed = true;
      }
      // E408: the local-write downgrade allowance is one-shot and is consumed
      // by the first authoritative observation of the row, whether or not that
      // observation changed the projection (the PUT response already projects
      // the saved status in the common Ctrl+S flow, so the old "changed" branch
      // never ran and the allowance stayed set for the whole session).
      if (allowDowngrade) ctx.statusDowngradeAllowed.delete(key);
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
    if (statusRefreshTicket === ticket) {
      statusRefreshTicket = null;
      ctx.statusSyncInFlight = false;
    }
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
    // E409: this callback used to call an undeclared host() (every invocation
    // threw ReferenceError, so the loaded-row cache refresh never ran) and its
    // loop had no document-generation gate (a mid-loop document switch kept
    // refreshing old row numbers in the new document). Resolve the host from
    // the same explicit window dependency every other reader uses, snapshot
    // the row list and stop at the first generation change.
    const host = window.serapiHost;
    if (!host || !host.invokeEngineApi) return;
    const generation = currentGeneration();
    const rows = ctx.segments.slice();
    loadedStatusRefreshInFlight = true;
    try {
      for (const seg of rows) {
        if (generation !== currentGeneration()) return;
        await host.invokeEngineApi("refreshRowCacheByRow", [seg.no]).catch(() => {});
      }
    } finally {
      loadedStatusRefreshInFlight = false;
      if (generation === currentGeneration()) deps.scheduleStatusSync(120);
    }
  }, delay || 350);
}

    return {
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
