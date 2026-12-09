/* Single writer for remote row content/status revisions (ADR-0008). */
(function () {
  if (window.SerapiRemoteSync) return;

  const CONTENT_FIELDS = [
    "src", "tgt", "srcLines", "tgtLines", "srcRuns", "tgtRuns",
    "srcTags", "tgtTags", "status", "rate", "locked",
  ];

  function create(deps) {
    const revisions = new Map();

    function rows() { return deps.getSegments() || []; }

    function keyOf(seg) {
      return String(seg && (seg.key || seg.no) || "");
    }

    function hash(value) {
      const text = String(value || "");
      let h = 2166136261;
      for (let i = 0; i < text.length; i += 1) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return (h >>> 0) || 1;
    }

    function revisionFor(remote, key) {
      if (Number.isFinite(Number(remote && remote.rev)) && Number(remote.rev) > 0) {
        return Number(remote.rev);
      }
      return hash([key, remote && remote.src, remote && remote.tgt,
        remote && remote.status, remote && remote.locked].join("\u0001"));
    }

    function apply(remote) {
      const no = Number(remote && remote.no);
      if (!Number.isFinite(no) || no < 1) return { kind: "missing" };
      const seg = rows()[no - 1];
      if (!seg) return { kind: "missing" };
      const key = keyOf(seg) || String(remote.rowId || no);
      const rev = revisionFor(remote, key);
      const previousRev = revisions.get(key) || 0;
      if (rev <= previousRev) return { kind: "stale", seg, rev };
      const oldStatus = String(seg.status || "");
      const nextStatus = String(remote.status || oldStatus);
      const sourceChanged = String(seg.src || "") !== String(remote.src || "");
      const targetChanged = String(seg.tgt || "") !== String(remote.tgt || "");
      const textChanged = sourceChanged || targetChanged;
      const statusChanged = oldStatus !== nextStatus;
      if (!textChanged && !statusChanged) {
        revisions.set(key, rev);
        return { kind: "noop", seg, rev };
      }
      if (textChanged && (seg._dirty || seg._userEdited)) {
        return { kind: "conflict", seg, rev, textChanged, statusChanged };
      }
      for (const field of CONTENT_FIELDS) {
        if (remote[field] !== undefined) seg[field] = remote[field];
      }
      if (remote.key) seg.key = remote.key;
      seg._remoteUpdatedAt = Date.now();
      revisions.set(key, rev);
      const becameConfirmed = /^(confirmed|reviewer1|reviewer2)$/.test(nextStatus)
        && !/^(confirmed|reviewer1|reviewer2)$/.test(oldStatus);
      return {
        kind: "applied", seg, rev, sourceChanged, targetChanged,
        textChanged, statusChanged, becameConfirmed,
      };
    }

    // Status-only writers (poll/events) still go through the same owner. The
    // revision is intentionally not advanced here: status sources do not carry
    // a content revision, and advancing would let a later content event look
    // stale. Callers that have a server revision should pass it.
    function applyStatus(seg, status, taskRev) {
      if (!seg || !status || seg.status === status) return false;
      const key = keyOf(seg);
      const currentRev = revisions.get(key) || 0;
      const rev = Number(taskRev);
      if (Number.isFinite(rev) && rev > 0 && rev < currentRev) return false;
      if (Number.isFinite(rev) && rev > currentRev) revisions.set(key, rev);
      seg.status = status;
      return true;
    }

    function reset() { revisions.clear(); }

    return { apply, applyStatus, reset, revisionFor, keyOf };
  }

  window.SerapiRemoteSync = { create };
})();
