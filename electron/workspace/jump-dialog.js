/* Jump-to-segment popover and Engine row jump orchestration. */
(function () {
  if (window.SerapiJumpDialog) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const getSegments = deps.getSegments;
    const getState = deps.getState;
    const getDocumentRowTotal = deps.getDocumentRowTotal;
    const setDocumentRowTotal = deps.setDocumentRowTotal;
    const setJumpBusy = deps.setJumpBusy;
    const setJumpLockTarget = deps.setJumpLockTarget;
    const setJumpLockUntil = deps.setJumpLockUntil;
    const bumpWorkspaceEpoch = deps.bumpWorkspaceEpoch;
    const setEngineRefreshQuietUntil = deps.setEngineRefreshQuietUntil;
    const getFilterIsActive = deps.getFilterIsActive;
    const getFilterHits = deps.getFilterHits;
    const getVirtualRowsEnabled = deps.getVirtualRowsEnabled;
function renderJumpPopover() {
  const seg = getSegments()[getState().current];
  const total = getDocumentRowTotal() || getSegments().length;
  const current = document.querySelector("#jumpCurrent");
  const totalEl = document.querySelector("#jumpTotal");
  const inline = document.querySelector("#jumpTotalInline");
  if (current) current.textContent = seg ? String(seg.no) : "—";
  if (totalEl) totalEl.textContent = String(total);
  if (inline) inline.textContent = String(total);
  const presets = document.querySelector("#jumpPresets");
  if (presets) {
    const picks = getSegments().slice(0, 8).map((item) => item.no);
    presets.innerHTML = picks.map((no) => `<button type="button" data-jump-preset="${no}">${no}</button>`).join("");
    presets.querySelectorAll("[data-jump-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.querySelector("#jumpInput");
        if (input) { input.value = btn.dataset.jumpPreset; input.focus(); }
      });
    });
  }
}

function closeJumpDialog() {
  const popover = document.querySelector("#jumpPopover");
  if (popover) popover.hidden = true;
}

function openJumpDialog() {
  const popover = document.querySelector("#jumpPopover");
  const input = document.querySelector("#jumpInput");
  if (!popover || !input) return;
  renderJumpPopover();
  popover.hidden = false;
  input.value = "";
  input.focus();
  input.select();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

async function ensureSelected(no, line, stillWanted) {
  const targetNo = Number(no);
  if (!Number.isFinite(targetNo) || targetNo < 1) return false;
  if (typeof stillWanted === "function" && !stillWanted()) return false;
  let targetSeg = getSegments().find((seg) => Number(seg.no) === targetNo);
  if (!targetSeg || targetSeg._virtual || targetSeg._loading) {
    if (getVirtualRowsEnabled()) await deps.loadVirtualBlock(targetNo).catch(() => {});
    else if (!targetSeg) await deps.applySegmentWindow(targetNo - 1, targetNo).catch(() => {});
    targetSeg = getSegments().find((seg) => Number(seg.no) === targetNo);
  }
  if (typeof stillWanted === "function" && !stillWanted()) return false;
  if (!targetSeg || targetSeg._virtual || targetSeg._loading) {
    deps.toast(`TM 对应段 #${targetNo} 暂时无法定位`);
    return false;
  }
  if (typeof stillWanted === "function" && !stillWanted()) return false;
  const jumped = jumpSelectTarget(targetNo);
  if (jumped) {
    requestAnimationFrame(() => {
      if (Number(line) > 0) deps.focusTargetLine(Number(line), false);
      else deps.focusTargetLine(0, true);
    });
  }
  return jumped;
}

function jumpSelectTarget(target) {
  const idx = getSegments().findIndex((item) => Number(item.no) === Number(target));
  if (idx < 0) return false;
  setJumpLockTarget(Number(target));
  setJumpLockUntil(Infinity);
  if (deps.selectSegment(target) === false) {
    setJumpLockTarget(0);
    setJumpLockUntil(0);
    return false;
  }
  // selectSegment normally sets state.current, but keep an invariant for the
  // virtual-row path where detail loading can race the first render.
  if (!getSegments()[getState().current] || Number(getSegments()[getState().current].no) !== Number(target)) {
    getState().current = idx;
    deps.renderSegmentList();
    deps.renderEditor(getSegments()[idx]);
    deps.loadSegmentDetail(idx);
  }
  deps.revealSegmentInList(target, "center");
  return true;
}

async function performJumpToSegment() {
  const input = document.querySelector("#jumpInput");
  const target = Number(String(input ? input.value : "").trim());
  if (!Number.isFinite(target) || target < 1) { deps.toast("请输入有效段号"); return; }
  setJumpBusy(true);
  bumpWorkspaceEpoch();
  setEngineRefreshQuietUntil(Date.now() + 15000);
  try {
    closeJumpDialog();
    const loaded = getSegments().find((item) => Number(item.no) === target);
    const host = window.serapiHost;
    if (!host || !host.invokeEngineApi) { deps.toast("Engine 未就绪"); return; }
    // The first listRows can report only a partial total. If the input is
    // beyond the known total, probe the real document total before growing a
    // virtual scaffold; otherwise an out-of-range segment can be fabricated.
    let total = Number(getDocumentRowTotal()) || 0;
    if (total && target > total) {
      // Probe the requested position itself. Asking for [0,1] can only return
      // the stale 100-row initial total and never lets the bridge advance past
      // it; a request at target-1 either returns that real row or proves the
      // requested segment does not exist.
      const probe = await withTimeout(host.invokeEngineApi("windowRows", [target - 1, 1]), 8000)
        .catch(() => null);
      const probed = probe && probe.ok && probe.value && probe.value.ok
        ? Number(probe.value.total) || 0 : 0;
      const rows = probe && probe.ok && probe.value && probe.value.ok && Array.isArray(probe.value.rows)
        ? probe.value.rows : [];
      const found = rows.some((row) => Number(row && row.rowNo) === target);
      if (found) {
        total = Math.max(total, target, Math.min(probed, target));
        setDocumentRowTotal(total);
      } else {
        deps.toast(`文档中没有第 ${target} 段，不能跳转`);
        return;
      }
    }
    setDocumentRowTotal(Math.max(total, target));
    if (getFilterIsActive() && getFilterHits().indexOf(target) < 0) {
      deps.toast(`第 ${target} 段不在当前筛选结果中，先清除筛选再跳行`);
      return;
    }
    if (getVirtualRowsEnabled()) {
      if (target > getSegments().length) {
        // The initial total may be only the first bridge window. Grow the
        // scaffold to the requested row before loading its block; the real
        // document total can expand later when the grid settles.
        deps.enableVirtualRows(target, getSegments().filter((item) => item && !item._virtual));
        setDocumentRowTotal(Math.max(Number(getDocumentRowTotal()) || 0, target));
      }
      const targetSeg = getSegments().find((item) => Number(item.no) === target);
      let loaded;
      if (!targetSeg || targetSeg._virtual) {
        loaded = await deps.loadVirtualBlock(target).catch(() => false);
      }
      const loadedTarget = getSegments().find((item) => Number(item.no) === target);
      if (!loadedTarget || loadedTarget._virtual || loadedTarget._loading) {
        if (loaded === false) {
          setJumpLockTarget(0);
          setJumpLockUntil(0);
          deps.toast(`第 ${target} 段加载失败，请重试`);
          return;
        }
        setJumpLockTarget(target);
        setJumpLockUntil(Date.now() + 10000);
        deps.toast(`正在定位第 ${target} 段…`);
        return;
      }
      if (jumpSelectTarget(target)) {
        deps.toast(`已定位到第 ${target} 段`);
        return;
      }
      // The block request may still be settling. Keep the target stable and
      // let the next snapshot unblock it instead of leaving the old row active.
      setJumpLockTarget(target);
      setJumpLockUntil(Date.now() + 10000);
      deps.toast(`正在定位第 ${target} 段…`);
      return;
    }
    // Primary path: Engine loads the target window and returns the rows in the
    // same call. Applying that snapshot atomically avoids the stale-window race
    // where an old row (often row 1) replaced the target row.
    const jumped = await withTimeout(host.invokeEngineApi("jumpToRows", [target]), 12000).catch(() => null);
    const payload = jumped && jumped.ok ? jumped.value : null;
    if (payload && payload.ok && Array.isArray(payload.rows) && payload.rows.length) {
      setDocumentRowTotal(Math.max(Number(getDocumentRowTotal()) || 0,
        Number(payload.total) || 0, target));
      const normalized = await host.sidecar.call("workspace.normalize", {
        rows: payload.rows,
        project: { name: "memoQ", file: "", languages: "", progress: null },
      }).catch(() => null);
      if (normalized && normalized.ok && normalized.result) {
        deps.applySnapshot(normalized.result);
        deps.updateDataSource();
        if (jumpSelectTarget(target)) {
          deps.toast(`已定位到第 ${target} 段`);
          return;
        }
      }
    }
    // Older Engine bridge fallback: jump then force a fresh snapshot.
    const oldJump = await withTimeout(host.invokeEngineApi("jumpToRow", [target]), 8000).catch(() => null);
    if (!oldJump || !oldJump.ok) {
      deps.toast("跳转失败：" + String((payload && payload.err) || (oldJump && (oldJump.error || (oldJump.value && oldJump.value.err))) || "Engine 未响应").slice(0, 100));
      return;
    }
    await host.invokeEngineApi("activateRow", [target]).catch(() => {});
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await sleep(400);
      await deps.refreshWorkspaceFromEngine(true);
      if (jumpSelectTarget(target)) {
        deps.toast(`已定位到第 ${target} 段`);
        return;
      }
    }
    deps.toast(`已跳到第 ${target} 段，但段列表尚未返回该段`);
  } catch (err) {
    deps.toast("跳转失败：" + String((err && err.message) || err).slice(0, 100));
  } finally {
    setJumpBusy(false);
  }
}

    return {
      open: openJumpDialog,
      close: closeJumpDialog,
      perform: performJumpToSegment,
      selectTarget: jumpSelectTarget,
      ensureSelected,
      render: renderJumpPopover,
    };
  }

  window.SerapiJumpDialog = { create };
})();
