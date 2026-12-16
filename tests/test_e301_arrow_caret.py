# -*- coding: utf-8 -*-
"""E301: target editor ArrowUp/ArrowDown must move through visual lines
explicitly. Chromium skips a visual line whose only content is a non-editable
pill and can jump far across the segment, so even moves inside a wrapped target
line use DOM hit-testing (Q5 approved fallback). Cross-target-row movement and
programmatic focus on pill-only lines have their own guards.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WS = ROOT / "electron" / "workspace"

panels = (WS / "workspace-panels.js").read_text(encoding="utf-8")
target_caret = (WS / "target-caret.js").read_text(encoding="utf-8")
app = (WS / "app.js").read_text(encoding="utf-8")

# The target-editor branch must not hand wrapped visual-line movement back to
# Chromium; it places the adjacent visual line explicitly instead.
target_branch_start = panels.index('const editor = target.closest(".b-target-editor");')
legacy_visual_start = panels.index("const visual = caretVisualLineInfo(target);", target_branch_start)
target_branch = panels[target_branch_start:legacy_visual_start]
assert "moveTargetVisualLine(delta, caretX)" in target_branch, (
    "target editor must move visual lines explicitly"
)
assert "visual.line < visual.total - 1" not in target_branch, (
    "wrapped target-editor ArrowDown must not rely on native visual-line movement"
)
assert "visual.line > 0" not in target_branch, (
    "wrapped target-editor ArrowUp must not rely on native visual-line movement"
)
assert "focusTargetLineAtX(Number(lines[lineNo + 1].dataset.line)" in panels, (
    "cross-row ArrowDown must use the hit-test placement"
)
assert "focusTargetLineAtX(Number(lines[lineNo - 1].dataset.line)" in panels, (
    "cross-row ArrowUp must use the hit-test placement"
)
assert "Chromium\n    // skips a visual line that only contains a non-editable pill" in panels, (
    "target editor must document the Chromium visual-line skip"
)
assert "arrowBoundary" not in panels and "arrowBoundary" not in target_caret, (
    "native-only boundary shortcut was retired after the Chromium skip finding"
)

# x/y placement uses DOM hit-testing and normalizes a hit inside a tag pill.
assert "function placeCaretAtPoint(target, x, y)" in target_caret
assert "function moveVisualLine(delta, x)" in target_caret
assert "moveVisualLine," in target_caret
assert "document.caretRangeFromPoint" in target_caret
assert "caretOffsetAtViewportPoint" not in target_caret
assert "caretOffsetAtViewportPoint" not in panels
assert "caretOffsetAtViewportPoint" not in app
assert "visualCaretHint" in target_caret and "hintedVisualCaret" in target_caret, (
    "visual-line placements must remember their intended line and x across "
    "ambiguous soft-wrap caret geometry"
)
assert "applyPointerCaret" in target_caret and "applyHomeVisualCaret" in target_caret, (
    "mouse line-start clicks and Home moves must seed the visual-line hint"
)

# A pill-only line has no text nodes: atStart must collapse at line start.
assert "range.collapse(atStart);" in app, (
    "focusTargetLine must honor atStart when the line has no text nodes"
)

print("E301_ARROW_CARET_TEST: PASS")
