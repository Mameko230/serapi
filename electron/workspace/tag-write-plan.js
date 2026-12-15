/* Single workspace write plan: ordinary occurrence binding plus ordered native
   newline recovery. Visual lines stay a projection; bridge consumes t:tag refs. */
(function () {
  if (window.SerapiTagWritePlan) return;

  function create(deps) {
    const T = deps.TagCore;
    const isProjectNewline = deps.isProjectNewline || (() => false);
    const isProjectCustomNewline = deps.isProjectCustomNewline || (() => false);
    const isNewline = (token) => T.isNewline(token, isProjectNewline);

    function locateSourceRuns(lines, sourceTokens) {
      const ordinary = T.sourceOccurrences(sourceTokens, isProjectNewline).filter((token) => (
        token && token.t === "tag" && token.nativeRef && !isNewline(token)
      ));
      let cursor = 0;
      for (const line of lines || []) {
        for (const run of line || []) {
          if (!run || run.t !== "tag" || !run.token) continue;
          const located = ordinary[cursor++];
          if (located) run.token = located;
        }
      }
      return lines;
    }

    function write(tokens, sourceTokens) {
      const located = T.sourceOccurrences(sourceTokens, isProjectNewline);
      const sourceNewlines = located.filter((token) => (
        token && token.t === "tag" && token.nativeRef && isNewline(token)
      ));
      const ordinaryBound = T.bindSourceTags(tokens, located, isProjectNewline);
      const customTemplates = sourceNewlines.filter((token) => (
        token.name !== "mq:ch" && isProjectCustomNewline(token)
      ));
      const chTemplates = sourceNewlines.filter((token) => token.name === "mq:ch");
      const extraTemplate = customTemplates[customTemplates.length - 1]
        || chTemplates[chTemplates.length - 1] || null;
      let newlineCursor = 0;
      return ordinaryBound.map((token) => {
        if (!token || (token.t !== "newline" && !(token.t === "tag" && isNewline(token)))) return token;
        const source = sourceNewlines[newlineCursor] || null;
        newlineCursor += 1;
        const template = source || extraTemplate;
        if (!template) {
          // E286（写回被拒事故）：引擎 listRows 把原文 mq:ch 折叠成裸
          // {t:"newline"} run，这里在源 token 里看不到任何换行模板，与
          // “原文真的没有换行 Tag”无法区分。一律拒绝会让所有含 mq:ch
          // 的段永远写不回。按既有共识放行：裸换行保持传输级形态，桥接
          // 按原文 symbol 有序恢复（兜底合成）；规则换行 Tag 无源 occurrence
          // 时保留自身身份由桥接按外来 Tag 写回。Enter 产生真实换行 Tag
          // 见 MUST_DO（用户操作即生成，不为对齐行生成）。
          return token;
        }
        const nativeRef = Object.assign({}, template.nativeRef,
          source ? {} : { copyOfSource: true });
        if (source) delete nativeRef.copyOfSource;
        const bound = T.canonicalToken(Object.assign({}, template, { nativeRef }));
        delete bound.nativeError;
        return bound;
      });
    }

    return { write, locateSourceRuns };
  }

  window.SerapiTagWritePlan = { create };
})();
