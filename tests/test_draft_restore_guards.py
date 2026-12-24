"""E280 source guards: restored drafts must be visible to edit-protection gates,
and the not-confirmed failure hint must mention a surviving local draft."""
import re
from pathlib import Path

APP = (Path(__file__).resolve().parent.parent / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")


def _function_body(source: str, name: str) -> str:
    match = re.search(rf"function {name}\(.*?\) \{{", source)
    assert match, f"function {name} not found"
    start = match.end()
    depth = 1
    i = start
    while i < len(source) and depth:
        if source[i] == "{":
            depth += 1
        elif source[i] == "}":
            depth -= 1
        i += 1
    return source[start:i]


def test_restore_marks_row_as_user_edited():
    body = _function_body(APP, "restoreDraft")
    assert "planDraftRestore" in body, "restore decision must live in persistence-core"
    # E298：载荷应用（含编辑保护门标记）收归 applyDraftPayload，restoreDraft 委托之。
    payload = _function_body(APP, "applyDraftPayload")
    assert "_draftRestored = true" in payload
    # A restored draft is local user content: without these flags the 3s poll
    # snapshot swap renders the server text over it (E280).
    assert "_dirty = true" in payload
    assert "_userEdited = true" in payload
    assert "_localEditSeq" in payload


def test_not_confirmed_hint_mentions_local_draft():
    match = re.search(r"onFailure: \(\{ seg, reason(?:, localSeq)? \}\) => \{", APP)
    assert match, "confirmCoordinator onFailure wiring not found"
    start = match.end()
    depth = 1
    i = start
    while i < len(APP) and depth:
        if APP[i] == "{":
            depth += 1
        elif APP[i] == "}":
            depth -= 1
        i += 1
    body = APP[start:i]
    assert "draftKey(seg)" in body, "not-confirmed hint must check for a surviving draft"
    assert "本地草稿" in body


if __name__ == "__main__":
    test_restore_marks_row_as_user_edited()
    test_not_confirmed_hint_mentions_local_draft()
    print("DRAFT_RESTORE_GUARDS_TEST: PASS")
