/* Engine event routing from the host into the workspace. */
(function () {
  if (window.SerapiEngineEvents) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    function initEngineEvents() {

  const host = window.serapiHost;
  if (!host || !host.onEngineEvent) return;
  // ADR-0023: host injectIds are monotonic ("inj-<n>"; fixtures may use
  // "inject-<n>"). A late status/ready from an older generation must never
  // overwrite the health of the current one, otherwise a stale failure leaves
  // writes blocked after a successful re-inject (or a stale ready unblocks a
  // failed bridge). Events without a generation keep legacy behaviour.
  let bridgeInjectSeq = -1;
  function acceptBridgeGeneration(injectId) {
    const text = String(injectId || "");
    if (!text) return true;
    const match = /(\d+)$/.exec(text);
    if (!match) return true;
    const seq = Number(match[1]);
    if (!Number.isFinite(seq) || seq < bridgeInjectSeq) return false;
    bridgeInjectSeq = seq;
    return true;
  }
  host.onEngineEvent((event) => {
    if (!event) return;
    if (event.type === "bridge-status") {
      const d = Object.assign({}, event.data || {});
      if (!acceptBridgeGeneration(d.injectId)) return;
      if (String(d.state || "") === "ready" && Number(d.adapterSchema || 0) > 0 && Number(d.adapterSchema) !== 1) {
        d.state = "degraded"; d.errorCode = "adapter-schema-unsupported";
      }
      if (typeof deps.setBridgeStatus === "function") deps.setBridgeStatus(d);
      // Bridge health is internal state: non-ready handlers still block writes
      // and actual write attempts surface their own actionable error. Do not
      // toast every background handshake or inject a floating debug button.
      return;
    }
    if (event.type === "bridge-ready" && !acceptBridgeGeneration(event.data && event.data.injectId)) return;
    if (event.type === "row-content-updated") {
      deps.queueRemoteContentRows(event.data && event.data.rows);
      return;
    }
    if (event.type === "engine-route") {
      deps.handleEngineRoute(event.data || {});
      return;
    }
if (event.type === "row-action-result") {
      const d = event.data || {};
          }
    if (event.type === "segment-info") {
      const d = event.data || {};
          }
    if (event.type === "preview-context") {
      const d = event.data || {};
      const first = Array.isArray(d.rows) ? d.rows[0] : null;
          }
    if (event.type === "engine-nav-failed") {
      handleEngineNavFailed(event.data && event.data.message);
      return;
    }
    if (event.type === "engine-document-opened") {
      handleEngineDocumentOpened();
      return;
    }
    if (event.type === "bridge-ready" || event.type === "rows-updated" || event.type === "row-changed") {
      if (event.type === "bridge-ready" || event.type === "rows-updated") deps.settleEngineReadyWaiters();
      const evRows = event.data && Array.isArray(event.data.rowIds) ? event.data.rowIds : [];
            if (event.type === "bridge-ready") { if (!deps.isEngineAuthRequired()) deps.setConnectionState(true); deps.setFreshStatusAvailable(null); }
      if (event.type === "bridge-ready") {
        // 引擎页重载后 bridge 的过滤状态随页面重建；旧的原生过滤标志必须作废，
        // 否则刷新守卫会永远挡住整文档刷新。
        deps.setFilterNativeFilterAvailable(null);
        deps.setFilterNativeStatusActive(false);
        deps.setFilterNativeStatusBusy(0);
        deps.setFilterNativeStatusHits(null);
        deps.setFilterNativeFallbackNotified(false);
        deps.setFilterNativeLastError("");
      }
      if (event.type === "bridge-ready" || event.type === "rows-updated") { deps.refreshPageMeta(); deps.refreshTagProfile(false); }
      if (event.type === "rows-updated" && event.data && Array.isArray(event.data.rowIds)
          && event.data.rowIds.length) {
        deps.scheduleStatusForRowIds(event.data.rowIds);
      }
      deps.scheduleStatusSync(250);
      if (event.type === "rows-updated") deps.scheduleLoadedStatusRefresh(300);
      if (event.type === "rows-updated" || event.type === "row-changed") deps.noteRowsUpdatedForFilter();
      const eventSource = event.type === "rows-updated" && event.data ? String(event.data.source || "") : "";
      // These two sources are status-only notifications. Re-reading detail or
      // applying a full workspace snapshot for them rebuilds the editor and
      // TM/TB pane while the user is already typing in the auto-advanced row.
      // E386: a row-changed event only says the Engine's active view moved
      // (memoQ may advance after confirm). It is not a content change for the
      // workspace's current row, so it must not trigger a detail/snapshot
      // rebuild either.
      const statusOnly = event.type === "row-changed"
        || eventSource === "dom-status" || eventSource === "row-refresh";
      if (!statusOnly) deps.scheduleDetailSync(750);
      deps.setEngineRefreshTries(0);
      if (!statusOnly) deps.scheduleEngineRefresh(event.type === "bridge-ready" ? 1200 : 500);
      return;
    }
    if (event.type === "filter-error") {
      deps.toast("memoQ 过滤失败：" + String((event.data && event.data.err) || "unknown"));
      return;
    }
    if (event.type === "concordance-results") {
      if (String(event.data && event.data.req) !== String(deps.concordanceState.req)) return;
      deps.renderConcordanceResults(event.data || {});
      return;
    }
    if (event.type === "concordance-error") {
      if (String(event.data && event.data.req) !== String(deps.concordanceState.req)) return;
      clearTimeout(deps.concordanceState.timer);
      const status = document.querySelector("#concordanceStatus");
      if (status) status.textContent = "检索失败：" + String((event.data && event.data.err) || "未知错误").slice(0, 140);
      return;
    }
    if (event.type === "row-action-result") {
      const d = event.data || {};
      // The reject transaction owns its real ack: it must not be treated as an
      // optimistic immediate status flip before the save did succeed.
      if (typeof deps.handleRowActionResult === "function" && deps.handleRowActionResult(d)) return;
      const rowNo = Number(d.rowNo);
      const seg = deps.getSegments().find((s2) => Number(s2.no) === rowNo);
      if (!seg) return;
      if (d.rowId !== undefined && d.rowId !== null && String(d.rowId) !== String(seg.key)) return;
      if (d.requestId && String(d.requestId) !== String(seg._confirmRequestId || "")) return;
      if (String(d.action || "") === "confirm" && seg._confirmRequestId && !d.requestId) return;
      // A late success ack for an older saved snapshot must not clear a
      // draft/edit the user made after the confirm request was sent (or after
      // returning to this row). Status polling will reconcile the server row.
      if (String(d.action || "") === "confirm" && (seg._dirty || seg._userEdited)) {
        setTimeout(() => { deps.refreshVisibleStatuses().catch(() => {}); }, 500);
        return;
      }
      if (d.ok) {
        const raw = String(d.mappedStatus || d.status || "").toLowerCase();
        const mapped = d.mappedStatus
          || (/reviewer2|proofread|r2/.test(raw) ? "reviewer2"
            : /reviewer1|r1/.test(raw) ? "reviewer1"
            : /confirm/.test(raw) ? "confirmed" : "edited");
        seg._hasUnsaved = false;
        // E285：ack 只能收敛不能倒退——匹配未决 pin 的状态、或不低于当前等级
        // 才应用。迟到的 ack（服务端处理中的瞬时 edited 等）曾直接改写
        // seg.status 并截断确认保护窗，把已确认/已审校行打回已编辑（状态抖动）。
        const pin = deps.statusAuthority.get ? deps.statusAuthority.get(seg.key) : null;
        const rank = deps.statusRank || (() => 0);
        if (pin && mapped !== pin.status && rank(mapped) < rank(seg.status)) {
          deps.clearDraft(seg);
          setTimeout(() => { deps.refreshVisibleStatuses().catch(() => {}); }, 500);
          return;
        }
        seg.status = mapped;
        delete seg._confirmRequestId;
        noteFilterStatusChange(seg.no, mapped, true);
        // 只保护很短一段时间，让随后到达的只读状态刷新收敛；不再永久钉住，
        // 否则服务端真的回退时左栏会一直显示“已确认”。begin 不缩短既有保护窗。
        deps.statusAuthority.begin(seg.key, mapped, 5000, "row-action-ack");
        deps.clearDraft(seg);
        deps.renderSegmentList();
        if (deps.getSegments()[deps.getState().current] === seg && typeof deps.targetStateText === "function") {
          deps.$("#targetState").textContent = deps.targetStateText(seg);
        }
        deps.$("#statusNote").textContent = `第 ${seg.no} 段 · ${deps.statusLabel(mapped)}`;
        setTimeout(() => { deps.refreshVisibleStatuses().catch(() => {}); }, 500);
      } else if (d.action === "confirm" && d.pending) {
        // The action was accepted but the native batch job is still reporting
        // partiallyEdited. Keep the optimistic row and suppress the failure
        // toast/status downgrade; the watchdog/status refresh will settle it.
        const key = String(seg.key);
        deps.statusAuthority.begin(key, "confirmed", 30000, "confirm");
        deps.$("#statusNote").textContent = `第 ${seg.no} 段 · 确认处理中`;
        setTimeout(() => { deps.refreshVisibleStatuses().catch(() => {}); }, 3000);
      } else {
        delete seg._confirmRequestId;
        deps.statusAuthority.clear(seg.key);
        deps.renderSegmentList();
        if (deps.getSegments()[deps.getState().current] === seg && typeof deps.targetStateText === "function") {
          deps.$("#targetState").textContent = deps.targetStateText(seg);
        }
        deps.$("#statusNote").textContent = `第 ${seg.no} 段 · 确认未生效`;
        deps.toast("确认未生效：" + String(d.err || "服务端未返回确认状态").slice(0, 100));
        deps.refreshVisibleStatuses().catch(() => {});
      }
      return;
    }
    if (/^term-/.test(String(event.type || ""))) { deps.handleTermEvent(event); return; }
    if (event.type === "segment-info") { deps.applySegmentInfo(event.data || {}); return; }
    if (event.type === "preview-context") {
      const data = event.data || {};
      if (data.ok && Array.isArray(data.rows)) deps.applyPreviewContext(data.rows, data);
      return;
    }
  });
    }
    return { init: initEngineEvents };
  }

  window.SerapiEngineEvents = { create };
})();
