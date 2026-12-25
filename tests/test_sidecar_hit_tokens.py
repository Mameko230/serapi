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

# A1-4: legacy history keys normalize into the structured metadata the detail
# pane renders. The bridge sends TM as user/time (+ explicit modified*), and TB
# with user/time/modifiedBy/modifiedTime; older TB payloads used modifier /
# lastModified as the update fields.
legacy = {
    "status": "done",
    "tm": [
        {
            "res": "Synthetic TM",
            "srcDisp": "synthetic source",
            "tgtDecorated": "synthetic target",
            "user": "tm-creator",
            "time": "2026-01-01T01:02:03Z",
            "modifiedBy": "tm-editor",
            "modifiedTime": "2026-01-02T04:05:06Z",
        },
        {"res": "TM without history", "srcDisp": "synthetic a", "tgtDecorated": "synthetic b"},
    ],
    "tb": [
        {
            "s": "synthetic source term", "t": "synthetic target term",
            "res": "Synthetic TB", "tbName": "Synthetic TB",
            "tbGuid": "synthetic-guid", "entryId": "7",
            "user": "tb-creator",
            "time": "2026-02-01T01:02:03Z",
            "modifier": "tb-legacy-modifier",
            "lastModified": "2026-02-02T04:05:06Z",
        },
    ],
}
normalized = sidecar._workspace_normalize_hits({"raw": legacy})
assert normalized.get("ok"), normalized
tm_legacy = normalized["hits"][0]
assert tm_legacy["creator"] == "tm-creator", tm_legacy
assert tm_legacy["created"] == "2026-01-01T01:02:03Z", tm_legacy
assert tm_legacy["modifiedBy"] == "tm-editor", tm_legacy
assert tm_legacy["modifiedTime"] == "2026-01-02T04:05:06Z", tm_legacy
assert tm_legacy["meta"] == "Synthetic TM · tm-creator · 2026-01-01T01:02:03Z", tm_legacy
tb_legacy = normalized["hits"][2]
assert tb_legacy["creator"] == "tb-creator", tb_legacy
assert tb_legacy["created"] == "2026-02-01T01:02:03Z", tb_legacy
assert tb_legacy["modifiedBy"] == "tb-legacy-modifier", tb_legacy
assert tb_legacy["modifiedTime"] == "2026-02-02T04:05:06Z", tb_legacy
assert tb_legacy["meta"] == "Synthetic TB · tb-creator · 2026-02-01T01:02:03Z", tb_legacy

# Missing history fields stay empty instead of being invented; an explicit
# modifiedBy/modifiedTime wins over the legacy modifier/lastModified aliases.
override = {
    "status": "done",
    "tm": [{"res": "TM without history", "srcDisp": "synthetic a", "tgtDecorated": "synthetic b"}],
    "tb": [{
        "s": "synthetic source term", "t": "synthetic target term",
        "res": "Synthetic TB", "tbName": "Synthetic TB",
        "tbGuid": "synthetic-guid", "entryId": "8",
        "modifier": "legacy-modifier",
        "lastModified": "2020-01-01T00:00:00Z",
        "modifiedBy": "explicit-editor",
        "modifiedTime": "2026-03-03T03:03:03Z",
    }],
}
overridden = sidecar._workspace_normalize_hits({"raw": override})
assert overridden.get("ok"), overridden
tm_no_history = overridden["hits"][0]
assert tm_no_history["creator"] == "", tm_no_history
assert tm_no_history["created"] == "", tm_no_history
assert tm_no_history["modifiedBy"] == "", tm_no_history
assert tm_no_history["modifiedTime"] == "", tm_no_history
assert tm_no_history["meta"] == "TM without history", tm_no_history
tb_explicit = overridden["hits"][1]
assert tb_explicit["creator"] == "", tb_explicit
assert tb_explicit["created"] == "", tb_explicit
assert tb_explicit["modifiedBy"] == "explicit-editor", tb_explicit
assert tb_explicit["modifiedTime"] == "2026-03-03T03:03:03Z", tb_explicit

# E391: TM payloads use the same legacy modifier/lastModified aliases as TB.
# The bridge now forwards them as modifiedBy/modifiedTime; sidecar also accepts
# raw legacy TM keys directly, with explicit modified* still taking precedence.
legacy_tm_result = sidecar._workspace_normalize_hits({"raw": {
    "status": "done",
    "tm": [{
        "res": "Legacy TM", "srcDisp": "synthetic a", "tgtDecorated": "synthetic b",
        "user": "tm-legacy-creator", "time": "2026-01-03T01:02:03Z",
        "modifier": "tm-legacy-editor", "lastModified": "2026-01-04T04:05:06Z",
    }],
    "tb": [],
}})
assert legacy_tm_result.get("ok"), legacy_tm_result
legacy_tm = legacy_tm_result["hits"][0]
assert legacy_tm["creator"] == "tm-legacy-creator", legacy_tm
assert legacy_tm["created"] == "2026-01-03T01:02:03Z", legacy_tm
assert legacy_tm["modifiedBy"] == "tm-legacy-editor", legacy_tm
assert legacy_tm["modifiedTime"] == "2026-01-04T04:05:06Z", legacy_tm
assert legacy_tm["meta"] == "Legacy TM · tm-legacy-creator · 2026-01-03T01:02:03Z", legacy_tm

tm_override_result = sidecar._workspace_normalize_hits({"raw": {
    "status": "done",
    "tm": [{
        "res": "TM override", "srcDisp": "synthetic a", "tgtDecorated": "synthetic b",
        "modifier": "legacy-tm-modifier", "lastModified": "2020-01-01T00:00:00Z",
        "modifiedBy": "explicit-tm-editor", "modifiedTime": "2026-04-04T04:04:04Z",
    }],
    "tb": [],
}})
assert tm_override_result.get("ok"), tm_override_result
tm_override = tm_override_result["hits"][0]
assert tm_override["modifiedBy"] == "explicit-tm-editor", tm_override
assert tm_override["modifiedTime"] == "2026-04-04T04:04:04Z", tm_override

print("SIDECAR_HIT_TOKENS_TEST: PASS")
