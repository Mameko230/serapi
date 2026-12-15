/* Local-edit state preservation across wholesale segment replacement.
 * E288（P0-03 不丢译文）：applySnapshot 整快照替换只保留 status，非活动行的
 * 未保存编辑（model 文本 + _dirty/_userEdited/_serverTgt/_localWrittenTgt）会
 * 随段对象一起被静默抹掉；草稿是唯一兜底，而基线未知时草稿拒落盘。这里在替换
 * 前按 key 捕获本地编辑态并尽力落盘草稿，替换后按 key 恢复到新对象上。 */
(function () {
  if (window.SerapiLocalEditState) return;

  function capture(segments, saveDraft) {
    const states = new Map();
    for (const seg of segments || []) {
      if (!seg || seg._virtual) continue;
      if (!seg._dirty && !seg._userEdited && seg._localWrittenTgt === undefined) continue;
      states.set(String(seg.key), {
        tgt: seg.tgt,
        tgtLines: Array.isArray(seg.tgtLines) ? seg.tgtLines.slice() : undefined,
        tgtRuns: seg.tgtRuns,
        _dirty: !!seg._dirty,
        _userEdited: !!seg._userEdited,
        _localEditSeq: seg._localEditSeq,
        _serverTgt: seg._serverTgt,
        _localWrittenTgt: seg._localWrittenTgt,
        _hasTags: seg._hasTags,
      });
      // 尽力落盘草稿（崩溃安全）：基线未知时 saveDraft→serializeDraft 按 E280
      // 规则静默拒存，不制造假冲突草稿；跨文档时旧文档行即将消失，这是最后的
      // 本地副本。
      if (Array.isArray(seg.tgtLines) && typeof saveDraft === "function") {
        saveDraft(seg, seg.tgtLines, null);
      }
    }
    return states;
  }

  function restore(segments, states) {
    if (!states || !states.size) return 0;
    let restored = 0;
    for (const [key, st] of states) {
      const seg = (segments || []).find((s) => s && String(s.key) === key);
      if (!seg) continue;
      Object.assign(seg, st);
      restored += 1;
    }
    return restored;
  }

  window.SerapiLocalEditState = { capture, restore };
})();
