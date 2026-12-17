/* Virtual row block loading and bounded cache. */
(function () {
  if (window.SerapiVirtualBlock) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const ctx = deps.ctx;
    const getDocumentGeneration = typeof deps.getDocumentGeneration === "function"
      ? deps.getDocumentGeneration
      : () => 0;
    const enableVirtualRows = typeof deps.enableVirtualRows === "function"
      ? deps.enableVirtualRows
      : () => false;
    const getDocumentRowTotal = typeof deps.getDocumentRowTotal === "function"
      ? deps.getDocumentRowTotal
      : () => 0;
async function loadVirtualBlockNow(rowNo, background) {
  if (!ctx.virtualRowsEnabled) return false;
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return false;
  const generation = getDocumentGeneration();
  const blockStart = Math.max(0, Math.floor((Number(rowNo) - 1) / deps.VIRTUAL_BLOCK_SIZE) * deps.VIRTUAL_BLOCK_SIZE);
  const blockKey = blockStart + 1;
  if (ctx.virtualLoadedBlocks.has(blockKey) || ctx.virtualLoadingBlocks.has(blockKey)) return false;
  ctx.virtualLoadingBlocks.add(blockKey);
  try {
    const reply = await host.invokeEngineApi("windowRows", [blockStart, deps.VIRTUAL_BLOCK_SIZE]);
    if (generation !== getDocumentGeneration()) return false;
    if (!reply || !reply.ok || !reply.value || !reply.value.ok || !Array.isArray(reply.value.rows)
        || !reply.value.rows.length) return false;
    let normalized = await host.sidecar.call("workspace.normalize", {
      rows: reply.value.rows,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    });
    if (generation !== getDocumentGeneration()) return false;
    if (!normalized || !normalized.ok || !normalized.result) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      if (generation !== getDocumentGeneration()) return false;
      normalized = await host.sidecar.call("workspace.normalize", {
        rows: reply.value.rows,
        project: { name: "memoQ", file: "", languages: "", progress: null },
      }).catch(() => null);
    }
    if (generation !== getDocumentGeneration()) return false;
    if (!normalized || !normalized.ok || !normalized.result) return false;
    const list = document.querySelector("#segList");
    const top = list ? list.scrollTop : 0;
    const focusIndex = ctx.state.current;
    const focusWasVirtual = !!(ctx.segments[focusIndex] && ctx.segments[focusIndex]._virtual);
    const pendingPatch = [];
    if (list) {
      const blockFirst = blockStart + 1;
      const blockLast = blockStart + deps.VIRTUAL_BLOCK_SIZE;
      for (const node of list.querySelectorAll(".seg")) {
        const no = Number(node.dataset.no) || 0;
        if (no >= blockFirst && no <= blockLast && ctx.segments[no - 1] && ctx.segments[no - 1]._virtual) pendingPatch.push(no);
      }
    }
    deps.mergeVirtualRows(normalized.result.segments || []);
    ctx.virtualLoadedBlocks.add(blockKey);
    ctx.virtualBlockLoadedAt.set(blockKey, Date.now());
    ctx.virtualBlockStale.delete(blockKey);
    // Bound the row cache: keep the current block and its immediate neighbors.
    if (ctx.virtualLoadedBlocks.size > 8) {
      const keepMin = blockKey - deps.VIRTUAL_BLOCK_SIZE * 2;
      const keepMax = blockKey + deps.VIRTUAL_BLOCK_SIZE * 2;
      for (const key of Array.from(ctx.virtualLoadedBlocks)) {
        if (key >= keepMin && key <= keepMax) continue;
        for (let no = key; no < key + deps.VIRTUAL_BLOCK_SIZE; no += 1) {
          if (!ctx.segments[no - 1] || ctx.segments[no - 1]._virtual) continue;
          if (ctx.state.current === no - 1) continue;
          if (ctx.segments[no - 1]._dirty || ctx.segments[no - 1]._userEdited) continue;
          ctx.segments[no - 1] = deps.makeVirtualPlaceholder(no);
        }
        ctx.virtualLoadedBlocks.delete(key);
        ctx.virtualBlockLoadedAt.delete(key);
        ctx.virtualBlockStale.delete(key);
      }
    }
    if (pendingPatch.length && !background) {
      for (const no of pendingPatch) {
        const seg = ctx.segments[no - 1];
        if (seg && !seg._virtual) deps.patchSegmentListRow(seg);
      }
    }
    if (list) list.scrollTop = top;
    // Do not re-render a normal editor during background block loads: it would
    // steal the caret. Resolve only an editor that is currently showing the
    // skeleton for the focus row.
    const editorLoading = !!document.querySelector("#codePane .editor-loading");
    const focusSeg = ctx.segments[focusIndex];
    if (!background && focusSeg && !focusSeg._virtual && (focusWasVirtual || editorLoading)) {
      deps.renderEditor(focusSeg);
      deps.loadSegmentDetail(focusIndex);
    }
    // The first boot can finish the virtual-block load before the initial
    // detail request; hydrate the live current row so its segment info and
    // preview context do not require switching away and back.
    const activeIndex = ctx.state.current;
    const activeSeg = ctx.segments[activeIndex];
    if (!background && activeSeg && !activeSeg._virtual && !activeSeg._detailLoaded) {
      deps.loadSegmentDetail(activeIndex);
    }
    return true;
  } catch (_) {
    return false;
  } finally {
    ctx.virtualLoadingBlocks.delete(blockKey);
  }
}

// E307: boot-time prefetch of the remembered row's block. Unlike loadNow this
// runs before the virtual scaffold exists and does not wait for listRows to
// publish an authoritative total. It expands the scaffold provisionally only
// after the fetched block proves the saved row identity; failures fall back to
// the existing pending-restore path.
async function preload(rowNo, expectedKey) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return false;
  const no = Number(rowNo);
  const key = String(expectedKey || "").trim();
  if (!Number.isFinite(no) || no < 1 || !key) return false;
  const generation = getDocumentGeneration();
  const blockStart = Math.max(0, Math.floor((no - 1) / deps.VIRTUAL_BLOCK_SIZE) * deps.VIRTUAL_BLOCK_SIZE);
  const blockKey = blockStart + 1;
  if (ctx.virtualLoadedBlocks.has(blockKey)) return true;
  if (ctx.virtualLoadingBlocks.has(blockKey)) return false;
  try {
    const reply = await host.invokeEngineApi("windowRows", [blockStart, deps.VIRTUAL_BLOCK_SIZE]);
    if (generation !== getDocumentGeneration()) return false;
    if (!reply || !reply.ok || !reply.value || !reply.value.ok || !Array.isArray(reply.value.rows)
        || !reply.value.rows.length) return false;
    let normalized = await host.sidecar.call("workspace.normalize", {
      rows: reply.value.rows,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    });
    if (generation !== getDocumentGeneration()) return false;
    if (!normalized || !normalized.ok || !normalized.result) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      if (generation !== getDocumentGeneration()) return false;
      normalized = await host.sidecar.call("workspace.normalize", {
        rows: reply.value.rows,
        project: { name: "memoQ", file: "", languages: "", progress: null },
      }).catch(() => null);
    }
    if (generation !== getDocumentGeneration()) return false;
    if (!normalized || !normalized.ok || !normalized.result) return false;
    const rows = Array.isArray(normalized.result.segments) ? normalized.result.segments : [];
    const target = rows.find((row) => row && Number(row.no) === no && String(row.key || "").trim() === key);
    if (!target) return false;
    let total = Math.max(Number(getDocumentRowTotal()) || 0, Number(reply.value.total) || 0, no);
    for (const row of rows) total = Math.max(total, Number(row && row.no) || 0);
    if (total > ctx.segments.length && !enableVirtualRows(total, ctx.segments)) return false;
    deps.mergeVirtualRows(rows);
    ctx.virtualLoadedBlocks.add(blockKey);
    ctx.virtualBlockLoadedAt.set(blockKey, Date.now());
    ctx.virtualBlockStale.delete(blockKey);
    return true;
  } catch (_) {
    return false;
  }
}

    return { loadNow: loadVirtualBlockNow, preload };
  }

  window.SerapiVirtualBlock = { create };
})();
