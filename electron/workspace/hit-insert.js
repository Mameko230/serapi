/* Hit insertion: maps TM/TB hit tokens into the target editor. */
(function () {
  if (window.SerapiHitInsert) return;

  function create(deps) {
    const document = deps.document;
    const selectHits = deps.selectHits;
    const getSegments = deps.getSegments;
    const state = deps.state;
    const toast = deps.toast;
    const selectedTokensFromRoot = deps.selectedTokensFromRoot;
    const mapFragmentTokensToSource = deps.mapFragmentTokensToSource;
    const insertTokenFragmentAtTarget = deps.insertTokenFragmentAtTarget;
    const hitTagStats = deps.hitTagStats;
    const wholeInsertMode = deps.wholeInsertMode;
    const insertWholeTokensAtTarget = deps.insertWholeTokensAtTarget;
    const insertTokensAtTarget = deps.insertTokensAtTarget;
    const insertWholeTextAtTarget = deps.insertWholeTextAtTarget;
    const insertTextAtTarget = deps.insertTextAtTarget;
    const stripHitTagMarkers = deps.stripHitTagMarkers;
    const onHitInserted = typeof deps.onHitInserted === "function" ? deps.onHitInserted : () => {};

function afterTargetInserted(seg, h) {
  if (!seg || !h || h.type !== "TM") return;
  try { onHitInserted(seg, h); } catch (_) {}
}

function insertHit(index) {
  // Hit rows store the global hits index. Keyboard shortcuts use the visible
  // order and resolve it back to the global index before calling this.
  const h = selectHits()[Number(index)];
  if (!h) { toast("没有可插入的命中"); return; }
  const seg = getSegments()[state.current];
  if (h.type === "TM" && seg && Array.isArray(h.tgtTokens) && h.tgtTokens.length) {
    const selected = selectedTokensFromRoot(
      document.querySelector('#hitDetail [data-hit-side="tgt"]'),
      h.tgtTokens,
    );
    if (selected && selected.length) {
      const mappedFragment = mapFragmentTokensToSource(seg, selected);
      // Every selected token can be unmappable (for example a Tag the current
      // source does not have, or an extra line break). Report the mapping
      // failure instead of sending an empty fragment to the insert path, which
      // returns false and used to be misreported as "click into the target".
      if (!mappedFragment.tokens.length) {
        toast(mappedFragment.dropped
          ? "所选 TM 片段的 Tag/换行与当前原文不对应，没有可插入内容"
          : "所选 TM 片段没有可插入内容");
        return;
      }
      if (!insertTokenFragmentAtTarget(mappedFragment.tokens)) {
        toast("请先点进译文行");
        return;
      }
      afterTargetInserted(seg, h);
      toast(mappedFragment.dropped
        ? `已插入 TM 片段（跳过 ${mappedFragment.dropped} 个原文没有的 Tag）`
        : "已插入 TM 片段");
      return;
    }
    const stats = hitTagStats(h);
    if (stats.tags || stats.newlines) {
      const mapped = mapFragmentTokensToSource(seg, h.tgtTokens);
      if (!mapped.tokens.length) {
        toast("该 TM 的 Tag 与当前原文不对应，没有可插入内容");
        return;
      }
      const insertWhole = wholeInsertMode() === "replace";
      const inserted = insertWhole
        ? insertWholeTokensAtTarget(mapped.tokens)
        : insertTokensAtTarget(mapped.tokens);
      if (!inserted) { toast("请先点进译文行"); return; }
      afterTargetInserted(seg, h);
      toast(mapped.dropped
        ? `已插入 TM（跳过 ${mapped.dropped} 个原文没有的 Tag）`
        : `已插入 TM（${stats.tags} 个 Tag${stats.newlines ? `，含 ${stats.newlines} 个换行` : ""}）`);
      return;
    }
  }
  // Plain TM/TB: keep the old text insertion path (no tags to map).
  const text = h.type === "TM"
    ? String(h.tgtPlain || stripHitTagMarkers(h.tgt || "")).trim()
    : String(h.tgt || "");
  if (!text) { toast("该命中没有译文"); return; }
  // TM has a caret/replace preference. TB always inserts at the caret or over
  // the user's current selection; it must not inherit the TM whole-sentence
  // setting.
  const insertWhole = h.type === "TM" && wholeInsertMode() === "replace";
  const inserted = insertWhole
    ? insertWholeTextAtTarget(text)
    : insertTextAtTarget(text);
  if (!inserted) { toast("请先点进译文行"); return; }
  afterTargetInserted(seg, h);
  toast(`已插入 ${h.type === "TB" ? "术语" : "TM"} 命中`);
}


    return { insertHit };
  }

  window.SerapiHitInsert = { create };
})();
