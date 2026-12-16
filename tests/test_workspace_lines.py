import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "electron"))

import sidecar  # noqa: E402

rows = [{
    "rowNo": 1,
    "rowId": "0",
    "src": "source",
    "tgt": "AB",
    "srcRuns": [{"t": "text", "v": "source"}],
    "tgtRuns": [
        {"t": "text", "v": "A"},
        {"t": "newline"},
        {"t": "text", "v": "B"},
    ],
    "status": "edited",
}]
token = {"t": "tag", "name": "mq:rxt", "display": "{coins}",
         "attrs": {"attributes": [{"name": "val", "value": "{coins}"}]},
         "raw": {"type": 2, "name": "mq:rxt", "display": {"text": "{coins}"}}}
rows[0]["srcRuns"].append({"t": "tag", "name": "mq:rxt", "label": "{coins}", "token": token})
result = sidecar._workspace_normalize({"rows": rows})
assert result.get("segments"), result
seg = result["segments"][0]
assert seg["tgtLines"] == ["A", "B"], seg["tgtLines"]
assert seg["srcLines"] == ["source"], seg["srcLines"]
assert any(run.get("t") == "newline" for run in seg["tgtRuns"]), seg["tgtRuns"]
assert seg["srcRuns"][1]["token"] == token, seg["srcRuns"]

# Detail normalization must preserve native newline identity for the workspace
# write plan. Only the workspace's project-aware projection may split lines.
ch = {"t": "tag", "name": "mq:ch", "display": "br",
      "attrs": {"name": "mq:ch", "output": "1", "displayText": "br"}}
custom_br = {"t": "tag", "name": "mq:rxt", "display": "<br>",
             "attrs": {"name": "mq:rxt", "output": "2", "displayText": "<br>"}}
detail = sidecar._workspace_normalize_segment({"segment": {
    "ok": True, "rowId": "4", "rowNo": 5,
    "srcTokens": [ch, custom_br], "tokens": [],
}})
assert detail["ok"], detail
detail_runs = detail["segment"]["srcRuns"][0]
assert [run["token"] for run in detail_runs] == [ch, custom_br], detail_runs
assert all(run["t"] == "tag" for run in detail_runs), detail_runs

# Sidecar display summary: tag tokens must NOT leak [label] into src/tgt lines.
# This is transport/display data only, not the workspace model baseline:
# ADR-0013 moves the canonical line projection (including newline Tag line
# breaks and full, non-240-truncated text) to workspace-tag and its guards
# (tests/test_clean_text_projection.js).
tagged = sidecar._workspace_normalize_segment({"segment": {
    "ok": True, "rowId": "4", "rowNo": 5,
    "srcTokens": [{"t": "text", "v": "S"}, {"t": "tag", "name": "mq:rxt", "display": {"text": "x"}}],
    "tokens": [{"t": "text", "v": "A"}, {"t": "tag", "name": "mq:ch", "display": {"text": "br"}},
               {"t": "newline"}, {"t": "text", "v": "B"}],
}})
assert tagged["ok"], tagged
tagged_seg = tagged["segment"]
assert tagged_seg["srcLines"] == ["S"], tagged_seg["srcLines"]
assert tagged_seg["tgtLines"] == ["A", "B"], tagged_seg["tgtLines"]
assert tagged_seg["tgt"] == "A B", tagged_seg["tgt"]
assert any(run["t"] == "tag" for run in tagged_seg["tgtRuns"][0]), tagged_seg["tgtRuns"]
print("WORKSPACE_LINE_PROJECTION_TEST: PASS")
