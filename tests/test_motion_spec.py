# -*- coding: utf-8 -*-
"""动效规范守卫：token、降级、禁止布局动画、关键入场动画和文档一致性。"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def test_tokens_and_easing():
    css = read("electron/workspace/styles.css")
    for token in (
        "--motion-instant: 0ms",
        "--motion-fast: 120ms",
        "--motion-base: 160ms",
        "--motion-surface: 230ms",
        "--motion-overlay: 320ms",
        "--motion-tour: 380ms",
        "--ease-out:",
        "--ease-in:",
    ):
        assert token in css, f"missing motion token: {token}"


def test_no_layout_animations():
    css = read("electron/workspace/styles.css")
    for bad in (
        "transition: max-height",
        "transition: width",
        "transition: left",
        "transition: height",
        "transition: margin",
    ):
        assert bad not in css, f"layout-affecting transition is forbidden: {bad}"


def test_reduced_motion_and_perf_mode_are_hard_gates():
    css = read("electron/workspace/styles.css")
    assert "@media (prefers-reduced-motion: reduce)" in css
    assert "animation-iteration-count: 1 !important" in css
    assert "scroll-behavior: auto !important" in css
    assert "body.perf-lite *" in css
    assert "animation: none !important" in css


def test_keyframes_and_entrances():
    css = read("electron/workspace/styles.css")
    for name in ("motion-overlay-in", "motion-card-in", "motion-popover-in", "motion-tooltip-in"):
        assert f"@keyframes {name}" in css, f"missing keyframes: {name}"
    for selector in (
        ".overlay:not([hidden])",
        ".more-menu.open",
        ".filter-popover:not([hidden])",
        ".action-tooltip:not([hidden])",
        ".tour-layer:not([hidden]) .tour-card",
    ):
        assert selector in css, f"missing motion entrance: {selector}"
    assert ".seg {" in css and "transition: background-color var(--motion-fast)" in css
    assert ".settings:not([hidden])" not in css, "settings must not animate its heavy backdrop-filter"
    assert ".hit {" in css and "transition: background-color var(--motion-fast)" in css


def test_progress_uses_transform_not_width():
    css = read("electron/workspace/styles.css")
    js = read("electron/workspace/app.js") + "\n" + read("electron/workspace/update-center.js")
    assert "transform: scaleX(0)" in css
    assert "transition: transform var(--motion-fast)" in css
    assert "bar.style.transform = `scaleX(" in js
    start = js.find("function updateProgressUi")
    end = js.find("async function startUpdateDownload", start)
    assert start >= 0 and end > start
    update_body = js[start:end]
    assert "bar.style.transform" in update_body
    assert "bar.style.width" not in update_body


def test_motion_doc_matches_implementation():
    doc = read("docs/design/MOTION.md")
    for token in ("--motion-fast", "--motion-surface", "--motion-overlay", "--motion-tour"):
        assert token in doc, f"MOTION.md missing {token}"
    for phrase in ("长段列表滚动中", "过滤/搜索输入中", "虚拟行挂载", "prefers-reduced-motion", "E146"):
        assert phrase in doc, f"MOTION.md missing {phrase}"
    smoke = read("docs/SMOKE.md")
    assert "E146" in smoke, "SMOKE.md must include the motion test"


if __name__ == "__main__":
    test_tokens_and_easing()
    test_no_layout_animations()
    test_reduced_motion_and_perf_mode_are_hard_gates()
    test_keyframes_and_entrances()
    test_progress_uses_transform_not_width()
    test_motion_doc_matches_implementation()
    print("MOTION_SPEC_TEST: PASS")
