# -*- coding: utf-8 -*-
"""TM/TB raw-hit invalidation policy (offline).

E295: a plain foreground selection must not clear the Engine 60s raw-hit cache
that the prefetcher has warmed; otherwise every switch degrades into a cold
server query. `force` / `invalidate` are the only per-row clearing paths (term
mutation, write-back refresh, remote content changes).

Behavior guards (real modules, offline):
- tests/test_filter_runtime.js (full workspace runtime):
  * plain foreground selection issues `tmHitsReq` with zero `invalidateHits`;
  * background-only reloads also stay warm (no invalidate);
  * `{force: true}` and `{invalidate: true}` loads clear the row raw cache
    before requesting hits;
  * remote invalidation opens a new hits epoch, drops cached workspace hits,
    clears the global + current-row Engine raw cache, and reopens the current
    row request before the self-heal fetch;
  * the remote gate (`hitsBridgeDirty`) clears the global raw cache once
    before the next row request, then is consumed.
- tests/test_hits_manager.js: `afterTermMutation` invalidates only the current
  row cache/timer/loading and reloads only that row; other rows survive.
- tests/test_write_flow_guards.js: a successful write refreshes the affected
  row hits through the same force/invalidate path.

The only static fact left here is the cross-module wiring that lets remote
confirmed rows trigger the global invalidation: engine-sync must receive the
app's `scheduleRemoteHitsInvalidation`; its behavior is covered above.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")

assert re.search(
    r"const engineSync = window\.SerapiEngineSync\.create\(\{[\s\S]*?\bscheduleRemoteHitsInvalidation\b",
    app,
), "engine-sync 必须注入 scheduleRemoteHitsInvalidation，远端确认行才能触发全局命中失效"

print("HITS_INVALIDATE_POLICY_TEST: PASS")
