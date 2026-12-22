/* Inline assist V3-lite session snapshot, on-demand verification and candidate
 * mapping. Owns only temporary in-memory index/verification state. */
(function () {
  if (window.SerapiInlineAssistV3) return;

  function create(deps) {
    const core = window.SerapiInlineAssistCore;
    const v3 = window.SerapiInlineAssistV3Core;
    let snapshot = null;
    let loading = null;
    let loadingEpoch = 0;
    let failedGeneration = null;
    let verifySeq = 0;
    const SCAN_PAGE_SIZE = 256;
    const BUILD_CHUNK_SIZE = 96;

    function generation() {
      return Number(deps.getDocumentGeneration ? deps.getDocumentGeneration() : 0) || 0;
    }
    function copyRow(row) {
      return {
        no: Number(row.no !== undefined ? row.no : row.rowNo),
        key: String(row.key !== undefined && row.key !== null ? row.key : (row.rowId !== undefined ? row.rowId : row.no)),
        status: String(row.status || ""),
        srcRuns: row.srcRuns, tgtRuns: row.tgtRuns,
        srcUnits: row.srcUnits, tgtUnits: row.tgtUnits,
      };
    }
    function invalidate() {
      verifySeq += 1;
      snapshot = null;
      loading = null;
      loadingEpoch += 1;
      failedGeneration = null;
    }
    function prepare() {
      const gen = generation();
      if (!deps.scanDocumentPage) return false;
      // A document switch makes the old index useless immediately. Drop it
      // before any new scan; keeping it alive while scanning doubled peak RAM.
      if (snapshot && snapshot.gen !== gen) snapshot = null;
      if (loading && loading.gen !== gen) {
        loadingEpoch += 1;
        loading = null;
      }
      if (snapshot && snapshot.gen === gen) return true;
      if (loading && loading.gen === gen) return false;
      if (failedGeneration === gen) return false;
      const epoch = loadingEpoch;
      const task = { gen };
      loading = task;
      Promise.resolve()
        .then(async () => {
          const entries = [];
          const byRow = new Map();
          let start = 0;
          let sliceStart = Date.now();
          for (;;) {
            if (epoch !== loadingEpoch || gen !== generation()) return;
            // Fetch one bounded page at a time. The bridge no longer builds a
            // whole-document array and IPC never carries the full corpus at
            // once; the old page becomes collectible before the next fetch.
            const page = await deps.scanDocumentPage(start, SCAN_PAGE_SIZE);
            if (epoch !== loadingEpoch || gen !== generation()) return;
            const rows = Array.isArray(page) ? page : (page && Array.isArray(page.rows) ? page.rows : null);
            if (!rows) { failedGeneration = gen; return; }
            if (!rows.length) break;
            const pageLength = rows.length;
            for (let i = 0; i < pageLength; i += BUILD_CHUNK_SIZE) {
              if (epoch !== loadingEpoch || gen !== generation()) return;
              if (Date.now() - sliceStart > 12) {
                await new Promise((resolve) => setTimeout(resolve, 0));
                if (epoch !== loadingEpoch || gen !== generation()) return;
                sliceStart = Date.now();
              }
              const end = Math.min(pageLength, i + BUILD_CHUNK_SIZE);
              const slice = rows.slice(i, end);
              // Let the raw row objects be collected chunk by chunk. Only the
              // compact derived entries survive the build; no full corpus copy
              // and no filter-corpus normalization cache is retained here.
              for (let k = i; k < end; k += 1) rows[k] = null;
              const chunkEntries = v3.buildIndex(slice);
              for (const entry of chunkEntries) {
                entries.push(entry);
                let list = byRow.get(entry.rowNo);
                if (!list) { list = []; byRow.set(entry.rowNo, list); }
                list.push(entry);
              }
            }
            start += pageLength;
            const done = !Array.isArray(page) && page && page.done;
            if (done || pageLength < SCAN_PAGE_SIZE) break;
            await new Promise((resolve) => setTimeout(resolve, 0));
            sliceStart = Date.now();
          }
          if (epoch !== loadingEpoch || gen !== generation()) return;
          if (!entries.length) { failedGeneration = gen; return; }
          snapshot = { gen, entries, byRow, at: Date.now() };
        })
        .catch(() => { if (epoch === loadingEpoch) failedGeneration = gen; })
        .finally(() => { if (loading === task) loading = null; });
      return false;
    }
    function refreshRow(seg) {
      if (!snapshot || snapshot.gen !== generation() || !seg) return false;
      if (seg._dirty || seg._userEdited || seg._writeDiverged) return false;
      const no = Number(seg.no);
      const old = snapshot.byRow.get(no);
      const nextEntries = v3.buildIndex([{
        no, key: String(seg.key !== undefined && seg.key !== null ? seg.key : no),
        status: seg.status,
        srcRuns: deps.getRuns ? deps.getRuns(seg, "src") : seg.srcRuns,
        tgtRuns: deps.getRuns ? deps.getRuns(seg, "tgt") : seg.tgtRuns,
      }]);
      if (JSON.stringify(old || []) === JSON.stringify(nextEntries)) return false;
      if (nextEntries.length) snapshot.byRow.set(no, nextEntries);
      else snapshot.byRow.delete(no);
      snapshot.entries = Array.from(snapshot.byRow.values()).flat();
      return true;
    }
    function candidateFor(seg, targetBefore, allowFull) {
      if (!snapshot || snapshot.gen !== generation()) return null;
      if (!seg || !deps.getRuns) return null;
      const srcUnits = v3.unitsFromRuns(deps.getRuns(seg, "src"));
      if (!srcUnits.length) return null;
      const sourceTexts = srcUnits.map((unit) => unit.text);
      const picked = v3.pickCandidate({
        entries: snapshot.entries,
        currentNo: Number(seg.no),
        currentKey: String(seg.key !== undefined && seg.key !== null ? seg.key : seg.no),
        sourceUnits: sourceTexts,
        targetBefore: String(targetBefore || ""),
        allowFull: allowFull !== false,
        hits: deps.getHits ? deps.getHits() : [],
      });
      if (!picked) return null;
      if (picked.kind && picked.kind.indexOf("sentence-v3") === 0) {
        const raw = Array.isArray(picked.targetTokens) ? picked.targetTokens
          : (Array.isArray(picked.rawTokens) ? picked.rawTokens : []);
        let mapped = null;
        try { mapped = deps.mapTokensToSource ? deps.mapTokensToSource(seg, raw) : null; } catch (_) { mapped = null; }
        if (!mapped || !Array.isArray(mapped.tokens) || !mapped.tokens.length) return null;
        const dropped = Number(mapped.dropped) || 0;
        if (picked.fuzzy && dropped > 0) return null;
        picked.tokens = mapped.tokens;
        picked.droppedTags = dropped;
        picked.requiresVerify = true;
      } else if (picked.kind === "tm-reuse" || picked.kind === "tm-continuation") {
        const hit = picked.hit || {};
        const raw = Array.isArray(hit.tgtTokens) && hit.tgtTokens.length
          ? hit.tgtTokens
          : (Array.isArray(hit.tgtDetailTokens) && hit.tgtDetailTokens.length
            ? hit.tgtDetailTokens : [{ t: "text", v: String(hit.tgt || "") }]);
        const hasTagsOrNewlines = raw.some((token) => token && (token.t === "tag" || token.t === "newline"));
        if (picked.kind === "tm-continuation" && hasTagsOrNewlines) return null;
        let mapped = null;
        try { mapped = deps.mapTokensToSource ? deps.mapTokensToSource(seg, raw) : null; } catch (_) { mapped = null; }
        if (!mapped || !Array.isArray(mapped.tokens) || !mapped.tokens.length) return null;
        picked.tokens = mapped.tokens;
        picked.droppedTags = Number(mapped.dropped) || 0;
        picked.requiresVerify = false;
      }
      return picked;
    }
    function unitTextsFromRow(row) {
      return {
        src: v3.rowUnits(row, "src"),
        tgt: v3.rowUnits(row, "tgt"),
      };
    }
    async function verifyCandidate(candidate) {
      if (!candidate || !candidate.requiresVerify) return { ok: true };
      if (!snapshot || snapshot.gen !== generation()) return { ok: false, stale: true };
      if (typeof deps.verifyRow !== "function") return { ok: false, unavailable: true };
      const seq = verifySeq;
      const rowNo = Number(candidate.rowNo);
      const rowKey = String(candidate.rowKey);
      const entry = candidate.entry || null;
      let reply = null;
      try { reply = await deps.verifyRow(rowNo, rowKey, candidate); } catch (_) { reply = null; }
      if (seq !== verifySeq || !snapshot || snapshot.gen !== generation()) return { ok: false, stale: true };
      const row = reply && reply.ok ? reply.row : null;
      if (!row) { invalidate(); return { ok: false, changed: true }; }
      const fresh = copyRow(row);
      if (fresh.key !== rowKey || Number(fresh.no) !== rowNo) { invalidate(); return { ok: false, changed: true }; }
      const units = unitTextsFromRow(fresh);
      if (candidate.kind === "tm-reuse" || candidate.kind === "tm-continuation") return { ok: true };
      if (!entry) return { ok: false, unavailable: true };
      const ss = Number(entry.sourceStart);
      const ts = Number(entry.targetStart);
      const sc = Number(entry.sourceCount);
      const tc = Number(entry.targetCount);
      if (!Number.isFinite(ss) || !Number.isFinite(ts) || sc < 1 || tc < 1
          || ss + sc > units.src.length || ts + tc > units.tgt.length) {
        invalidate(); return { ok: false, changed: true };
      }
      const tgtText = units.tgt.slice(ts, ts + tc).map((unit) => unit.text).join("");
      const freshSource = units.src.slice(ss, ss + sc);
      const freshTarget = units.tgt.slice(ts, ts + tc);
      const same = v3.sourceKeyOf(freshSource) === entry.sourceKey;
      // Visible text alone misses tag-only remote edits (removed/moved/renamed
      // pills). Compare the token structure too so mapped native references
      // from the cached candidate cannot be inserted into a changed row.
      const sameSourceTokens = v3.tokenSignatureOf(freshSource) === entry.sourceSignature;
      const sameTargetTokens = v3.tokenSignatureOf(freshTarget) === entry.targetSignature;
      if (!same || !sameSourceTokens || !sameTargetTokens
          || tgtText.trim() !== String(entry.targetText || "").trim()) {
        invalidate(); return { ok: false, changed: true };
      }
      return { ok: true };
    }
    return {
      prepare, invalidate, refreshRow, candidateFor, verifyCandidate,
      getSnapshot: () => snapshot,
    };
  }
  window.SerapiInlineAssistV3 = { create };
})();
