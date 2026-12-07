/* Virtual row block loading and bounded cache. */
(function () {
  if (window.SerapiVirtualBlock) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const ctx = deps.ctx;
async function loadVirtualBlockNow(rowNo, background) {
  if (!ctx.virtualRowsEnabled) return false;
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return false;
  const blockStart = Math.max(0, Math.floor((Number(rowNo) - 1) / deps.VIRTUAL_BLOCK_SIZE) * deps.VIRTUAL_BLOCK_SIZE);
  const blockKey = blockStart + 1;
  if (ctx.virtualLoadedBlocks.has(blockKey) || ctx.virtualLoadingBlocks.has(blockKey)) return false;
  ctx.virtualLoadingBlocks.add(blockKey);
  try {
    const reply = await host.invokeEngineApi("windowRows", [blockStart, deps.VIRTUAL_BLOCK_SIZE]);
    if (!reply || !reply.ok || !reply.value || !reply.value.ok || !Array.isArray(reply.value.rows)
        || !reply.value.rows.length) return false;
    let normalized = await host.sidecar.call("workspace.normalize", {
      rows: reply.value.rows,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    });
    if (!normalized || !normalized.ok || !normalized.result) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      normalized = await host.sidecar.call("workspace.normalize", {
        rows: reply.value.rows,
        project: { name: "memoQ", file: "", languages: "", progress: null },
      }).catch(() => null);
    }
    if (!normalized || !normalized.ok || !normalized.result) return false;
    const list = document.querySelector("#segList");
    const top = list ? list.scrollTop : 0;
    const focusIndex = ctx.state.current;
    const focusWasVirtual = !!(ctx.segments[focusIndex] && ctx.segments[focusIndex]._virtual);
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
    // Hover prefetch often loads blocks outside the visible window. Rebuilding
    // the whole list then replaces current/hover rows and makes their highlight
    // flicker. Only repaint when the loaded block intersects rendered rows;
    // otherwise keep the DOM and let the next scroll/window change render it.
    let intersectsRendered = !list;
    if (list) {
      const blockFirst = blockStart + 1;
      const blockLast = blockStart + deps.VIRTUAL_BLOCK_SIZE;
      for (const node of list.querySelectorAll(".seg")) {
        const no = Number(node.dataset.no) || 0;
        if (no >= blockFirst && no <= blockLast) { intersectsRendered = true; break; }
      }
    }
    if (intersectsRendered) deps.renderSegmentList();
    if (list) list.scrollTop = top;
    // Do not re-render a normal editor during background block loads: it would
    // steal the caret. Resolve only an editor that is currently showing the
    // skeleton for the focus row.
    const editorLoading = !!document.querySelector("#codePane .editor-loading");
    const focusSeg = ctx.segments[focusIndex];
    if (focusSeg && !focusSeg._virtual && (focusWasVirtual || editorLoading)) {
      deps.renderEditor(focusSeg);
      deps.loadSegmentDetail(focusIndex);
    }
    // The first boot can finish the virtual-block load before the initial
    // detail request; hydrate the live current row so its segment info and
    // preview context do not require switching away and back.
    const activeIndex = ctx.state.current;
    const activeSeg = ctx.segments[activeIndex];
    if (activeSeg && !activeSeg._virtual && !activeSeg._detailLoaded) {
      deps.loadSegmentDetail(activeIndex);
    }
    return true;
  } catch (_) {
    return false;
  } finally {
    ctx.virtualLoadingBlocks.delete(blockKey);
  }
}

    return { loadNow: loadVirtualBlockNow };
  }

  window.SerapiVirtualBlock = { create };
})();
