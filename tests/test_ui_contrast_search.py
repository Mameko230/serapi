# -*- coding: utf-8 -*-
"""E374: light-mode soft contrast lifts source text only; Ctrl+K bar is window-centered."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKSPACE = ROOT / "electron" / "workspace"
HTML = (WORKSPACE / "index.html").read_text(encoding="utf-8")
CSS = (WORKSPACE / "styles.css").read_text(encoding="utf-8")


def block(selector):
    match = re.search(re.escape(selector) + r"\s*\{([^}]*)\}", CSS, re.S)
    assert match, f"missing CSS block: {selector}"
    return match.group(1)


def main():
    # E374 contrast/centering is a visual contract. Behavior evidence lives in
    # SMOKE E374 / SMOKE_RESULTS E374 (browser computed colors + real topbar
    # geometry at 1100-1602px, user-confirmed) and tests/test_ui_config.js
    # (text-tone class application). Static pins keep only stable structure:
    # preset config values, the --source-ink token link, light-only soft tone,
    # the high-contrast ceiling and the 3-track grid. Exact labels/copy, colors
    # and the 420px design widths are visual and deliberately not pinned.
    for tone in ("standard", "strong", "high"):
        assert f'data-texttone="{tone}"' in HTML, f"missing text-tone preset: {tone}"
    assert re.search(r"\.line-text\.source-text\s*\{[^}]*color:\s*var\(--source-ink", CSS, re.S), (
        "source text must read the contrast-liftable --source-ink token"
    )

    # Soft tone is light-only and lifts source-ink to the standard ink without
    # rewriting body/ink; computed colors are recorded in SMOKE_RESULTS E374.
    soft = block("body.text-tone-strong:not(.dark)")
    assert "--source-ink: var(--ink);" in soft, "柔和档只把原文提升到标准译文的 ink"
    assert "--body" not in soft and "--ink:" not in soft, "柔和档不得整体改写 body/ink"
    assert not re.search(r"body\.text-tone-strong\s*\{", CSS), "柔和档必须限定浅色主题"

    # High contrast is the accessibility ceiling: it raises ink/body and leaves
    # source-ink untouched; dark soft keeps its own muted/faint values. The
    # exact ceiling colors are recorded in SMOKE E374 / SMOKE_RESULTS E374.
    high = block("body.text-tone-high")
    assert re.search(r"--ink:\s*[^;]+;", high) and re.search(r"--body:\s*[^;]+;", high), (
        "high contrast raises the ink/body tokens"
    )
    assert "source-ink" not in high, "high contrast must not override source-ink"
    assert re.search(r"body\.dark\.text-tone-strong\s*\{[^}]*--muted:[^}]*--faint:", CSS, re.S), (
        "dark soft tone keeps its own muted/faint adjustment"
    )

    # Strict window centering: three tracks with equal 1fr sides around a
    # bounded middle track; command centered in track 2. Real geometry at
    # 1100-1602px (centre delta 0) is in SMOKE_RESULTS E374; the fixed 420px
    # middle track/command width is visual, so only the grid structure is pinned.
    topbar = block(".topbar")
    assert re.search(r"display:\s*grid;", topbar)
    assert re.search(
        r"grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*[^;]+\)\s+minmax\(0,\s*1fr\)",
        topbar,
    ), "topbar must use equal flexible side tracks around a bounded centre track"
    command_wrap = block(".command-wrap")
    assert "grid-column: 2" in command_wrap and "justify-content: center" in command_wrap
    assert "flex: 1" not in command_wrap, "the old flex leftover-space centering is gone"
    crumb = block(".crumb")
    assert "grid-column: 1" in crumb and "min-width: 0" in crumb and "overflow: hidden" in crumb
    actions = block(".actions")
    assert "grid-column: 3" in actions and "justify-self: end" in actions
    # Command bar stays width-capped; exact width is visual (SMOKE E374).
    assert re.search(r"\.command\s*\{[^}]*width:\s*min\(", CSS, re.S)
    # On narrow windows the crumb hides so the command track stays centred
    # (the 1360px boundary was measured at 1361/1360 in SMOKE_RESULTS E374).
    assert re.search(
        r"@media\s*\(max-width:\s*1360px\)\s*\{.*?\.crumb\s*\{[^}]*display:\s*none\s*;",
        CSS,
        re.S,
    ), "the narrow-window rule must hide the crumb so the centre track holds"

    # The topbar markup still exposes the three layers used by the grid.
    assert 'class="crumb"' in HTML and 'class="command-wrap"' in HTML and 'class="actions"' in HTML
    assert 'id="commandBtn"' in HTML

    print("UI_CONTRAST_SEARCH_TEST: PASS")


if __name__ == "__main__":
    main()
