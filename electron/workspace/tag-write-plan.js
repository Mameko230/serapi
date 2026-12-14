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
          return {
            t: "tag", name: "mq:ch", display: "br",
            nativeError: "原文没有可复用的换行 Tag，已拒绝写回",
          };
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
