# -*- coding: utf-8 -*-
"""E282: the TM/TB hits pane must never render a fake empty state (offline).

Dev-field report (2026-12-15): after confirm + auto-advance, segment-detail
cleared the pane, so the ambient renderHits painted "no memory or term hits"
until the next refresh; same-document periodic applySnapshot also cleared hits
unconditionally; a failed background refresh wrote a global error bar and
rebuilt the whole pane; AR rows kept `tgt` in their DOM key, rebuilding the
row on every keystroke.

The old source pins were migrated to behavior guards on real modules / the
full workspace VM (all offline):
- detail arrival must not clear/replace ctx.hits (normal merge, locally edited
  late detail, unavailable detail, cached-detail refresh; zero ctx.hits
  assignments): tests/test_segment_detail.js -> detailLoadNeverClearsHits.
- applySnapshot only overrides the hits pane when the snapshot explicitly
  carries a hits array; a snapshot without hits preserves the visible rows and
  paints no empty state, while explicit hits still render:
  tests/test_filter_runtime.js -> applySnapshot block.
- a real document change clears visible hits, the workspace hits cache and
  in-flight request tokens, sets the honest loading state and clears the old
  error before the replacement snapshot is installed; a same-document refresh
  leaves hits/cache/tokens alone:
  tests/test_engine_generation_guards.js -> documentChangeClearsHitsAndCache;
  tests/test_filter_runtime.js -> document-change block (app wiring).
- window slides (applySegmentWindow / loadMoreSegments) clear hits from the
  old current row, show loading and reload hits exactly once for the new
  current row, in order snapshot -> clear -> reload -> render/detail:
  tests/test_filter_runtime.js -> windowSlideResetsHitsAndReloads (real
  segment-list.js module with boundary stubs).
- background error behavior: an ordinary background failure keeps old hits in
  place with no global error and no pane rebuild; a background reload that owns
  a visible loading state must surface the error; a background reload that
  gave up on its retry must still settle loading and repaint to hide the hint:
  tests/test_filter_runtime.js -> E316 block, quiet-background block,
  retry-exhausted block.
- AR identity/DOM key ignore target-only differences while still separating
  different src/res, and non-AR identities still include tgt:
  tests/test_hits_core.js -> AR identity block.

Only one static fact remains: the cross-module shared-object wiring that lets
engine-sync invalidate the workspace hits cache and in-flight request tokens on
a real document change. A module behavior harness supplies its own Map/token
manager, so it cannot prove app.js passes the *same* hitsCache/hitsManager.
Everything else is covered by the behavior tests listed above.

E389 (fixed): the real electron/sidecar.py `_workspace_normalize` snapshot used
to return an explicit `hits: []`, which made `Array.isArray(snapshot.hits)`
true and cleared the visible hits on every same-document full-snapshot
refresh. The normalize snapshot now omits `hits`; this file drives the real
sidecar function with a synthetic row and asserts the field is absent, while
tests/test_filter_runtime.js proves a snapshot without hits preserves the
pane. This is the cross-boundary guard: sidecar shape + app behavior.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "electron"))
import sidecar  # noqa: E402

app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")

# 跨模块共享接线：docChanged 的命中作废（hitsCache.clear / hitsManager.invalidate）
# 必须落在 app 的同一个缓存与请求令牌管理器上，行为见文档串上列出的两个测试。
engineBlock = re.search(
    r"const engineSync = window\.SerapiEngineSync\.create\(\{([\s\S]*?)\n\}\);", app
)
assert engineBlock, "app.js 缺少 engineSync 创建接线"
engineDeps = engineBlock.group(1)
assert re.search(r"\bhitsCache\b", engineDeps), \
    "engine-sync 必须注入 app 的 hitsCache，docChanged 才能清掉工作区命中缓存"
assert re.search(r"\bhitsManager\b", engineDeps), \
    "engine-sync 必须注入 app 的 hitsManager，docChanged 才能作废在途命中请求令牌"

# E389: the real normalize snapshot must not fabricate an empty hits array;
# applySnapshot only preserves the pane when the field is absent.
snapshot = sidecar._workspace_normalize({"rows": [{
    "rowNo": 1, "rowId": "synthetic-row",
    "src": "synthetic source", "tgt": "synthetic target", "status": "edited",
}]})
assert snapshot.get("ok") is not False and len(snapshot.get("segments") or []) == 1, snapshot
assert "hits" not in snapshot, \
    "normalize snapshot must omit hits so applySnapshot preserves visible hits"

# A1-5: the snapshot must not invent project.progress from the loaded row window.
# The workspace trusts explicit project metadata / the native /rows/meta response;
# a row-derived percentage here would display a fabricated progress while loading.
rows_with_progress = [{
    "rowNo": 1, "rowId": "synthetic-row-1",
    "src": "synthetic source 1", "tgt": "synthetic target 1", "status": "confirmed",
    "progress": 0.9, "tmRate": 90,
}, {
    "rowNo": 2, "rowId": "synthetic-row-2",
    "src": "synthetic source 2", "tgt": "synthetic target 2", "status": "edited",
    "progress": 0.1, "tmRate": 10,
}]
without_progress = sidecar._workspace_normalize({"rows": rows_with_progress})
assert without_progress.get("ok") is not False, without_progress
assert len(without_progress.get("segments") or []) == 2, without_progress
assert without_progress["project"]["progress"] is None, \
    "rows carrying progress must not synthesize project.progress: %r" % (
        without_progress["project"]["progress"],)

explicit_progress = sidecar._workspace_normalize({
    "rows": rows_with_progress,
    "project": {"name": "Synthetic", "progress": 62},
})
assert explicit_progress["project"]["progress"] == 62, \
    "an explicit project.progress passes through untouched: %r" % (
        explicit_progress["project"]["progress"],)
assert explicit_progress["project"]["name"] == "Synthetic"

zero_progress = sidecar._workspace_normalize({
    "rows": rows_with_progress,
    "project": {"name": "Synthetic", "progress": 0},
})
assert zero_progress["project"]["progress"] == 0, \
    "an explicit zero progress is preserved and never replaced by row-derived data: %r" % (
        zero_progress["project"]["progress"],)

print("E282_HITS_PANE_TEST: PASS")
