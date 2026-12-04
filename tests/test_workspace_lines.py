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
print("WORKSPACE_LINE_PROJECTION_TEST: PASS")
