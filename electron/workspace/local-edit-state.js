/* Local-edit state preservation across wholesale segment replacement.
 * E288（P0-03 不丢译文）：applySnapshot 整快照替换只保留 status，非活动行的
 * 未保存编辑（model 文本 + _dirty/_userEdited/_serverTgt/_localWrittenTgt）会
 * 随段对象一起被静默抹掉；草稿是唯一兜底，而基线未知时草稿拒落盘。这里在替换
 * 前按 key 捕获本地编辑态并尽力落盘草稿，替换后按 key 恢复到新对象上。 */
(function () {
  if (window.SerapiLocalEditState) return;

  // E293：旧版草稿恢复可能把 Tag 徽章文本留在 tgtLines/tgt 里（runs 始终
  // 干净）。以 runs 重建纯文本行，让捕获的编辑态与落盘草稿随下一次替换自愈。
  function tokensFromRuns(runs) {
    const tokens = [];
    const append = (run) => {
      if (!run) return;
      if (run.t === "text") tokens.push({ t: "text", v: String(run.v || "") });
      else if (run.t === "tag" && run.token) tokens.push(run.token);
      else if (run.t === "newline") tokens.push(run.token || { t: "newline" });
    };
    if (Array.isArray(runs) && Array.isArray(runs[0])) {
      runs.forEach((line, index) => {
        if (index) tokens.push({ t: "newline" });
        (line || []).forEach(append);
      });
    } else (runs || []).forEach(append);
    return tokens;
  }

  function lineTextsFromTokens(tokens) {
    const lines = [""];
    for (const token of tokens || []) {
      if (!token) continue;
      if (token.t === "newline") lines.push("");
      else if (token.t === "text") lines[lines.length - 1] += String(token.v == null ? "" : token.v);
    }
    return lines;
  }

  function capture(segments, saveDraft, textProjection) {
    const states = new Map();
    for (const seg of segments || []) {
      if (!seg || seg._virtual) continue;
      if (!seg._dirty && !seg._userEdited && seg._localWrittenTgt === undefined) continue;
      const hasRuns = Array.isArray(seg.tgtRuns) && seg.tgtRuns.length > 0;
      const tokens = hasRuns ? tokensFromRuns(seg.tgtRuns) : null;
      let tgtLines = Array.isArray(seg.tgtLines) ? seg.tgtLines.slice() : undefined;
      let tgt = seg.tgt;
      if (hasRuns) {
        const fallbackLines = lineTextsFromTokens(tokens);
        const projected = textProjection && typeof textProjection.cleanText === "function"
          ? textProjection.cleanText(seg, "tgt")
          : { lines: fallbackLines, joined: fallbackLines.join(" ") };
        tgtLines = projected.lines.slice();
        tgt = projected.joined;
      }
      // 文本与已加载服务端基线一致时本地没有真实编辑（E293 自愈：旧污染草稿
      // 只剩脏标记）。写回权威（_localWrittenTgt）期间不清，避免破坏 P0-03。
      const healed = hasRuns && seg._localWrittenTgt === undefined
        && seg._serverTgt !== undefined && String(tgt) === String(seg._serverTgt);
      states.set(String(seg.key), {
        tgt,
        tgtLines,
        tgtRuns: seg.tgtRuns,
        _dirty: healed ? false : !!seg._dirty,
        _userEdited: healed ? false : !!seg._userEdited,
        _localEditSeq: seg._localEditSeq,
        _serverTgt: seg._serverTgt,
        _localWrittenTgt: seg._localWrittenTgt,
        _hasTags: seg._hasTags,
        _legacySrcLen: seg._legacySrcLen,
      });
      // 尽力落盘草稿（崩溃安全）：基线未知时 saveDraft→serializeDraft 按 E280
      // 规则静默拒存，不制造假冲突草稿；跨文档时旧文档行即将消失，这是最后的
      // 本地副本。带 tokens 落盘，恢复时以 tokens 重建文本行（E293 自愈）。
      if (Array.isArray(tgtLines) && typeof saveDraft === "function") {
        saveDraft(seg, tgtLines, tokens && tokens.length ? tokens : null);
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

  window.SerapiLocalEditState = { capture, restore, tokensFromRuns };
})();
