import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "electron"))

import sidecar  # noqa: E402

raw_runs = [
    {"t": "text", "v": "AA"},
    {"t": "newline"},
    {"t": "text", "v": "BB"},
]
rows = [{
    "rowNo": 1,
    "rowId": "0",
    "src": "AABB",
    "tgt": "CC",
    "srcRuns": raw_runs,
    "tgtRuns": [{"t": "text", "v": "CC"}],
    "srcTags": [{"name": "mq:ch", "display": {"text": "br"}}],
    "tgtTags": [],
    "status": "manuallyConfirmed",
}]
snapshot = sidecar._workspace_normalize({"rows": rows})
seg = snapshot["segments"][0]
assert any(run.get("t") == "newline" for run in seg["srcRuns"]), seg["srcRuns"]
assert all(tag.get("name") != "mq:ch" for tag in seg["srcTags"]), seg["srcTags"]
assert seg["tgtRuns"] and seg["tgtRuns"][0].get("v") == "CC"

native_ch = {"t": "tag", "name": "mq:ch", "display": "br",
             "attrs": {"name": "mq:ch", "output": "1"}}
custom_br = {"t": "tag", "name": "mq:rxt", "display": "<br>",
             "attrs": {"name": "mq:rxt", "output": "2"}}
rows[0]["srcRuns"] = [
    {"t": "newline", "token": native_ch},
    {"t": "tag", "name": "mq:rxt", "label": "<br>", "token": custom_br},
]
native_seg = sidecar._workspace_normalize({"rows": rows})["segments"][0]
assert native_seg["srcRuns"][0]["token"] == native_ch, native_seg["srcRuns"]
assert native_seg["srcRuns"][1]["token"] == custom_br, native_seg["srcRuns"]
assert native_seg["srcRuns"][1]["t"] == "tag", native_seg["srcRuns"]
print("NEWLINE_TAGS_TEST: PASS")
