# -*- coding: utf-8 -*-
"""E376: startup veil + short home/workspace and rail-tab motion guards.

These are static contracts for behaviour that needs a live compositor to see.
Interactive behaviour of the home handoff, rail indicator and theme cache is
covered by test_home_view.js, test_chrome_layout.js and test_ui_config.js.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def test_startup_veil_is_real_markup_not_a_late_shell():
    html = read("electron/workspace/index.html")
    assert html.count('id="startupSplash"') == 1, "exactly one startup veil"
    assert html.index('id="startupSplash"') < html.index('<div class="app">'), (
        "veil must precede the app shell so first paint is branded, not an empty shell"
    )
    veil = html[html.index('id="startupSplash"') - 80: html.index('id="startupSplash"') + 900]
    assert 'data-tone="light"' in veil, "default first-paint tone is the paper veil"
    assert " hidden" not in veil.split(">")[0], "veil is visible before JS runs"
    assert 'role="status"' in veil and "aria-live" in veil
    assert 'class="startup-mark"' in veil and 'src="icon-a.svg"' in veil
    assert "正在准备你的工作区" in veil
    assert "SERAPI · 本机工作区" in veil
    assert "welcome" not in veil.split(">")[0].lower(), "the landing behind the veil is homeScreen, not the connection card"
    assert 'id="railTabIndicator"' in html, "rail tabs own one sliding indicator"


def test_startup_and_short_motion_css_contract():
    css = read("electron/workspace/styles.css")
    chrome_css = read("electron/workspace/chrome-layout.css")
    for needle in (
        "/* module: startup-veil",
        '.startup-veil[data-tone="dark"]',
        ".startup-veil.is-leaving",
        "mask-image: radial-gradient(circle at 50% 44%",
        ".startup-booting .home-screen",
        ".home-screen.is-leaving",
        "body.view-entering-workspace .workspace",
        "@keyframes workspace-settle",
        ".startup-veil.is-fading",
    ):
        assert needle in css, f"styles.css missing startup/motion contract: {needle}"
    assert ".home-screen.is-leaving" in css and "translateY(-8px)" in css, "home exit must actually move/fade"
    assert "filter: blur(7px)" not in css, "the old blur animation is gone; only opacity/transform settle"
    assert "prefers-reduced-motion: reduce" in css.split("/* module: startup-veil")[1], (
        "startup/motion section carries its reduced-motion fallback"
    )
    assert "transition: width" not in css and "transition: width" not in chrome_css, (
        "E376 motion must not animate layout width"
    )
    assert ".rail-tab-indicator" in chrome_css
    assert "transform 160ms var(--ease-out)" in chrome_css, "indicator slides via transform"
    assert "rail-pane-in 160ms var(--ease-out)" in chrome_css, "incoming pane fades 6px in 160ms"
    assert "translateY(6px)" in chrome_css
    assert ".rail-tab-indicator" not in css or "scaleX" in chrome_css


def test_startup_lifecycle_and_timings():
    boot = read("electron/workspace/boot-glue.js")
    assert 'const STARTUP_TONE_KEY = "serapi:startup-tone";' in boot
    assert 'const min = startupReduced() ? 120 : 650;' in boot, "shortest visible time is 650ms (reduced 120ms)"
    assert "? 500 : 2800" in boot, "hard cap is 2800ms so the veil never becomes a second boot gate"
    assert "const duration = 820;" in boot, "mask reveal runs 820ms"
    assert "setTimeout(endStartupVeil, 200)" in boot, "reduced motion only fades"
    assert "function beginStartupVeil()" in boot and "function finishStartupVeil(options)" in boot
    assert "function endStartupVeil()" in boot
    assert 'window.matchMedia("(prefers-reduced-motion: reduce)")' in boot
    assert 'document.body.classList.contains("perf-lite")' in boot, "perf-lite uses the reduced exit too"
    assert "localStorage.getItem(STARTUP_TONE_KEY)" in boot, "tone is read synchronously from the cached theme"
    assert "function bootWorkspace() {\n  beginStartupVeil();" in boot, "veil opens at the very start of boot"
    assert "    initHome(config);\n    finishStartupVeil();" in boot, "no-document branch opens the real home landing behind the veil"
    assert "  enterWorkspaceView();\n  document.body.classList.remove(\"workspace-booting\");\n  finishStartupVeil();" in boot, (
        "document branch finishes the veil only after the workspace is rendered"
    )
    assert "function enterWorkspaceView(options)" in boot, "boot wrapper forwards transition options"
    assert "controller.enterWorkspaceView(options)" in boot


def test_theme_tone_cache_and_live_veil():
    ui = read("electron/workspace/ui-config.js")
    assert 'const startupTone = next.outer_theme === "graphite" ? "dark" : "light";' in ui
    assert 'localStorage.setItem("serapi:startup-tone", startupTone)' in ui
    assert 'startupSplash.dataset.tone = startupTone' in ui
    assert "try {" in ui.split("serapi:startup-tone")[0][-260:], "the localStorage write is guarded"


def test_home_to_workspace_transition_contract():
    home = read("electron/workspace/home-view.js")
    app = read("electron/workspace/app.js")
    assert "const animate = !!(options && options.animate);" in home
    assert "if (animate && fromHome && !reduced && !document.body.classList.contains(\"startup-booting\"))" in home
    assert 'home.classList.add("is-leaving")' in home
    assert "}, 280);" in home, "home exits for 280ms before hiding"
    assert ", 420);" in home, "workspace settle class clears after 420ms"
    assert 'document.body.classList.add("view-entering-workspace")' in home
    assert "enterWorkspaceView({ animate: true });" in app, "only the real snapshot handoff animates"
    assert app.count("enterWorkspaceView({ animate: true })") == 1
    assert "function enterWorkspaceView(options) { return bootGlue.enterWorkspaceView(options); }" in app


def test_rail_indicator_uses_transform_only():
    js = read("electron/workspace/chrome-layout.js")
    assert 'indicator.style.transform = "translateX(" + tab.offsetLeft + "px) scaleX(" + tab.offsetWidth + ")"' in js
    assert "indicator.style.width" not in js, "indicator must not animate/set width"
    assert 'window.addEventListener("resize", () => syncIndicator(activeTab()))' in js
    assert "ResizeObserver" in js and "syncIndicator(activeTab())" in js, (
        "indicator must recover when the rail becomes visible after home-mode"
    )
    assert 'syncIndicator(tabs.find((tab) => tab.dataset.railTab === target));' in js
    assert "requestAnimationFrame(() => syncIndicator(activeTab()))" in js


def test_docs_cover_e376_and_motion_exception():
    motion = read("docs/design/MOTION.md")
    for phrase in ("启动幕布", "650ms", "2800ms", "820ms", "mask-image", "E376", "280ms", "360ms", "160ms", "scaleX"):
        assert phrase in motion, f"MOTION.md missing E376 contract: {phrase}"
    chrome_doc = read("docs/design/WORKSPACE_CHROME.md")
    assert "rail-tab-indicator" in chrome_doc and "E376" in chrome_doc
    smoke = read("docs/SMOKE.md")
    assert "E376" in smoke, "SMOKE.md must carry the startup/motion smoke item"
    bugs = read("docs/BUGS.md")
    assert "E376" in bugs
    guard = read("docs/FEATURE_GUARD_INDEX.md")
    assert "E376" in guard and "test_startup_motion.py" in guard
    unreleased = read("docs/UNRELEASED.md")
    assert "E376" in unreleased
    print("STARTUP_MOTION_TEST: PASS")


if __name__ == "__main__":
    test_startup_veil_is_real_markup_not_a_late_shell()
    test_startup_and_short_motion_css_contract()
    test_startup_lifecycle_and_timings()
    test_theme_tone_cache_and_live_veil()
    test_home_to_workspace_transition_contract()
    test_rail_indicator_uses_transform_only()
    test_docs_cover_e376_and_motion_exception()
    print("STARTUP_MOTION_TEST: PASS")
