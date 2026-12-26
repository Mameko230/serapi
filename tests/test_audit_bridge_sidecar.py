# -*- coding: utf-8 -*-
"""Audit (bridge/memoQ adapter): sidecar row normalization.

Offline, synthetic rows only. Covers:
- raw memoQ status spellings map to the same canonical status as
  bridge/row_status.js + app.normalizeStatus (proofread -> reviewer2, etc.);
- an unknown future status is preserved explicitly instead of being guessed as
  "draft"/edited;
- missing rowId is never fabricated (`row-<no>`), duplicate rowId fails closed
  (ADR-0022 opaque identity).
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "electron"))

import sidecar  # noqa: E402


def norm(rows):
    return sidecar._workspace_normalize({"rows": rows})


def row(row_no, row_id, status, tgt="synthetic target"):
    return {
        "rowNo": row_no,
        "rowId": row_id,
        "src": "synthetic source",
        "tgt": tgt,
        "status": status,
    }


# 1) Raw memoQ status vocabulary is normalized with the same canonical meaning
# as bridge/row_status.js and app.normalizeStatus.
cases = [
    ("proofread", "reviewer2"),
    ("reviewer2Confirmed", "reviewer2"),
    ("r2Confirmed", "reviewer2"),
    ("reviewed", "reviewer1"),
    ("reviewer1Confirmed", "reviewer1"),
    ("r1Confirmed", "reviewer1"),
    ("translated", "confirmed"),
    ("trConfirmed", "confirmed"),
    ("translatedConfirmed", "confirmed"),
    ("manuallyConfirmed", "confirmed"),
    ("notStarted", "untranslated"),
    ("partiallyEdited", "edited"),
    ("rejected", "rejected"),
    ("reviewer1", "reviewer1"),
    ("reviewer2", "reviewer2"),
    ("confirmed", "confirmed"),
]
result = norm([row(i + 1, "synthetic-%d" % (i + 1), raw) for i, (raw, _) in enumerate(cases)])
assert result.get("ok") is not False, result
by_no = {seg["no"]: seg for seg in result["segments"]}
for i, (raw, expected) in enumerate(cases):
    got = by_no[i + 1]["status"]
    assert got == expected, "raw status %r normalized to %r, expected %r" % (raw, got, expected)

# The legacy new-api "translated" special case still means draft for the old
# snapshot source marker; canonical/raw rows use confirmed.
legacy = norm([{**row(1, "synthetic-legacy", "translated"), "source": "new-api"}])
assert legacy["segments"][0]["status"] == "draft", legacy["segments"][0]

# 2) Unknown future status stays explicit instead of being guessed as edited.
future = norm([row(1, "synthetic-future", "someFutureState")])
assert future.get("ok") is not False, future
assert future["segments"][0]["status"] == "someFutureState", future["segments"][0]

# Missing status keeps the legacy "draft" fallback (the workspace normalizes
# draft -> edited); only an explicit non-empty unknown status stays verbatim.
missing = norm([row(1, "synthetic-missing", "")])
assert missing["segments"][0]["status"] == "draft", missing["segments"][0]

# 3) Missing rowId: never fabricate "row-<no>"; skip the invalid row, keep the
# valid one (bridge rows_store.entry also drops rows without a server id).
mixed = norm([
    row(1, "", "edited"),
    row(2, "synthetic-valid-2", "edited"),
    {k: v for k, v in row(3, "synthetic-drop", "edited").items() if k != "rowId"},
])
assert mixed.get("ok") is not False, mixed
assert [seg["no"] for seg in mixed["segments"]] == [2], mixed["segments"]
assert mixed["segments"][0]["key"] == "synthetic-valid-2", mixed["segments"][0]

# 4) Duplicate rowId is a protocol error: fail closed, never last-row-wins.
dup = norm([
    row(1, "synthetic-dup", "edited"),
    row(2, "synthetic-dup", "confirmed"),
])
assert dup.get("ok") is False, dup
assert "duplicate" in str(dup.get("error") or "").lower(), dup

print("AUDIT_BRIDGE_SIDECAR_TEST: PASS")
