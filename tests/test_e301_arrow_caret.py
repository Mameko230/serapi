# -*- coding: utf-8 -*-
"""E301: target editor ArrowUp/ArrowDown keeps native movement inside a wrapped
visual line, but crossing target rows uses DOM hit-testing instead of the old
pill-polluted text offset. Chromium skips a row whose only content is a
non-editable pill, so row crossing must stay explicit (Q5 approved fallback).
Programmatic focus on pill-only lines must honor atStart.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WS = ROOT / "electron" / "workspace"

panels = (WS / "workspace-panels.js").read_text(encoding="utf-8")
target_caret = (WS / "target-caret.js").read_text(encoding="utf-8")
app = (WS / "app.js").read_text(encoding="utf-8")

# Wrapped visual lines stay native; only row crossing/segment edges are
# explicitly placed.
assert "if (delta > 0 && visual.line < visual.total - 1) return;" in panels, (
    "ArrowDown inside a wrapped visual line must stay native"
)
assert "if (delta < 0 && visual.line > 0) return;" in panels, (
    "ArrowUp inside a wrapped visual line must stay native"
)
assert "focusTargetLineAtX(Number(lines[lineNo + 1].dataset.line)" in panels, (
    "cross-row ArrowDown must use the hit-test placement"
)
assert "focusTargetLineAtX(Number(lines[lineNo - 1].dataset.line)" in panels, (
    "cross-row ArrowUp must use the hit-test placement"
)
assert "native navigation skips a row whose only content is a non-editable pill" in panels, (
    "row crossing must document the Chromium pill-line skip"
)
assert "arrowBoundary" not in panels and "arrowBoundary" not in target_caret, (
    "native-only boundary shortcut was retired after the Chromium skip finding"
)

# x/y placement uses DOM hit-testing and normalizes a hit inside a tag pill.
assert "function placeCaretAtPoint(target, x, y)" in target_caret
assert "document.caretRangeFromPoint" in target_caret
assert "caretOffsetAtViewportPoint" not in target_caret
assert "caretOffsetAtViewportPoint" not in panels
assert "caretOffsetAtViewportPoint" not in app

# A pill-only line has no text nodes: atStart must collapse at line start.
assert "range.collapse(!atStart);" in app, (
    "focusTargetLine must honor atStart when the line has no text nodes"
)

print("E301_ARROW_CARET_TEST: PASS")
