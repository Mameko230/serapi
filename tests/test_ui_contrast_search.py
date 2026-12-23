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
    # The stored value stays "strong" so existing configs keep working; the UI
    # label is now 柔和, and the old whole-palette darkening is gone.
    assert '<button data-texttone="standard">标准</button>' in HTML
    assert '<button data-texttone="strong">柔和</button>' in HTML
    assert '<button data-texttone="high">高对比</button>' in HTML
    assert 'data-texttone="strong">加深<' not in HTML
    assert "只加深原文，不改译文与标题" in HTML

    assert ".line-text.source-text { color: var(--source-ink, var(--body)); }" in CSS
    soft = block("body.text-tone-strong:not(.dark)")
    assert "--source-ink: var(--ink);" in soft, "柔和档只把原文提升到标准译文的 ink"
    assert "--body" not in soft and "--ink:" not in soft, "柔和档不得整体改写 body/ink"
    assert "--body: #332e28" not in CSS, "旧的浅色加深配色必须移除，避免与柔和档语义混淆"
    assert "body.text-tone-strong {" not in CSS, "柔和档必须限定浅色主题"
    # High contrast is the accessibility ceiling; dark mode stays as before.
    high = block("body.text-tone-high")
    assert "--ink: #141210;" in high and "--body: #24201c;" in high
    assert "source-ink" not in high
    assert "body.dark.text-tone-strong { --muted: #b8afa2; --faint: #9a9184; }" in CSS

    # Strict window centering: three grid tracks with equal 1fr sides. The
    # command layer sits in the fixed 420px middle track; the old flex-centered
    # leftover-space model (which shifted with crumb/actions width) is gone.
    topbar = block(".topbar")
    assert re.search(r"display:\s*grid;", topbar)
    assert re.search(r"grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*420px\)\s+minmax\(0,\s*1fr\)", topbar)
    command_wrap = block(".command-wrap")
    assert "grid-column: 2" in command_wrap and "justify-content: center" in command_wrap
    assert "flex: 1" not in command_wrap
    crumb = block(".crumb")
    assert "grid-column: 1" in crumb and "min-width: 0" in crumb and "overflow: hidden" in crumb
    actions = block(".actions")
    assert "grid-column: 3" in actions and "justify-self: end" in actions
    assert ".command-wrap { flex: 1; display: flex; justify-content: center; }" not in CSS
    assert re.search(r"\.command\s*\{[^}]*width:\s*min\(420px,\s*100%\)", CSS, re.S)
    assert "@media (max-width: 1360px)" in CSS and ".crumb { display: none; }" in CSS

    # The topbar markup still exposes the three layers used by the grid.
    assert 'class="crumb"' in HTML and 'class="command-wrap"' in HTML and 'class="actions"' in HTML
    assert 'id="commandBtn"' in HTML

    print("UI_CONTRAST_SEARCH_TEST: PASS")


if __name__ == "__main__":
    main()
