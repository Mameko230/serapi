import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "electron"))

import sidecar  # noqa: E402

raw = {
    "status": "done",
    "tm": [{
        "srcDisp": "synthetic source",
        "tgtDecorated": "synthetic target",
        "srcPlain": "synthetic source",
        "tgtPlain": "synthetic target",
        "srcTokens": [{"t": "text", "v": "synthetic source"}],
        "tgtTokens": [
            {"t": "text", "v": "synthetic "},
            {"t": "tag", "name": "mq:ch", "display": "br",
             "attrs": {"name": "mq:ch", "displayText": "br"}},
            {"t": "text", "v": "target"},
        ],
        "tagDefs": [{"id": "1", "name": "mq:ch"}],
        "strictTags": True,
        "tagPlanOk": True,
    }],
    "tb": [{
        "s": "synthetic source term", "t": "synthetic target term",
        "res": "Synthetic TB", "tbName": "Synthetic TB",
        "tbGuid": "synthetic-guid", "entryId": "7",
        "modifiedBy": "synthetic-editor", "modifiedTime": "2026-12-03T09:00:00Z",
    }],
}
result = sidecar._workspace_normalize_hits({"raw": raw})
assert result.get("ok"), result
hit = result["hits"][0]
assert len(hit["tgtTokens"]) == 3, hit
assert hit["tgtTokens"][1]["name"] == "mq:ch"
assert hit["tagDefs"] == [{"id": "1", "name": "mq:ch"}]
assert hit["strictTags"] is True
assert hit["tagPlanOk"] is True
tb = result["hits"][1]
assert tb["tbName"] == "Synthetic TB", tb
assert tb["tbGuid"] == "synthetic-guid", tb
assert tb["modifiedBy"] == "synthetic-editor", tb
assert tb["modifiedTime"] == "2026-12-03T09:00:00Z", tb

rating_cases = {
    "synthetic": True,
    "rows": [
        {"rowNo": 1},
        {"rowNo": 2, "tmRate": 0},
        {"rowNo": 3, "tmRate": 101},
        {"rowNo": 4, "tmRate": ""},
        {"rowNo": 5, "tmRate": False},
    ],
    "raw": {"status": "done", "tm": [{}, {"rate": 0}, {"rate": 101}, {"rate": ""}, {"rate": False}]},
}
assert [row["rate"] for row in sidecar._workspace_normalize(rating_cases)["segments"]] == [
    None, 0, 101, None, None,
]
assert [hit["rate"] for hit in sidecar._workspace_normalize_hits(rating_cases)["hits"]] == [
    "—", "0%", "101%", "—", "—",
]
print("SIDECAR_HIT_TOKENS_TEST: PASS")
