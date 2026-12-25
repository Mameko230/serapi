# -*- coding: utf-8 -*-
"""动效规范守卫：token、降级、禁止布局动画、关键入场动画和文档一致性。

进度条动画的行为守卫（真实 updateProgressUi 源码在 node VM 中执行）：
下载/安装进度只写 `transform: scaleX(percent/100)`，绝不写布局宽度；进度
百分比与阶段文案同步更新，超界百分比被夹到 0..100。见下方 NODE_SCRIPT。
"""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WS = ROOT / "electron" / "workspace"

NODE_SCRIPT = r"""
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const source = fs.readFileSync(process.argv[2], 'utf8');
const start = source.indexOf('function updateProgressUi(data) {');
const end = source.indexOf('function hideUpdateProgress() {', start);
assert.ok(start >= 0 && end > start, 'update-center.js exposes the real updateProgressUi function');

const text = { textContent: '' };
const pct = { textContent: '' };
const writes = [];
const bar = {
  style: {
    _transform: undefined,
    _width: undefined,
    get transform() { return this._transform; },
    set transform(value) { writes.push(['transform', String(value)]); this._transform = String(value); },
    get width() { return this._width; },
    set width(value) { writes.push(['width', String(value)]); this._width = String(value); },
  },
};
const document = {
  querySelector(selector) {
    if (selector === '#updateProgressText') return text;
    if (selector === '#updateProgressPct') return pct;
    if (selector === '#updateProgressBar') return bar;
    return null;
  },
};
const context = { document, console, String, Number, Math };
vm.createContext(context);
vm.runInContext(source.slice(start, end) + '\ncontextUpdateProgressUi = updateProgressUi;', context);
const updateProgressUi = context.contextUpdateProgressUi;

updateProgressUi({ phase: 'download', percent: 40 });
assert.strictEqual(bar.style.transform, 'scaleX(0.4)',
  'download progress drives the bar with transform: scaleX(percent/100)');
assert.strictEqual(bar.style.width, undefined,
  'progress never writes a layout width (no per-tick reflow)');
assert.strictEqual(pct.textContent, '40%', 'the percentage label follows the reported percent');
assert.strictEqual(text.textContent, '正在下载安装包…', 'download phase shows the download label');
assert.ok(writes.some((entry) => entry[0] === 'transform' && entry[1] === 'scaleX(0.4)'),
  'the real function writes the transform style');
assert.ok(!writes.some((entry) => entry[0] === 'width'), 'no width style write happens in the real function');

updateProgressUi({ phase: 'verified', percent: 75 });
assert.strictEqual(text.textContent, '校验通过，准备安装…', 'verified phase shows the verification label');
assert.strictEqual(bar.style.transform, 'scaleX(0.75)', 'verified progress keeps using transform');
assert.strictEqual(bar.style.width, undefined);

updateProgressUi({ phase: 'installing', percent: 100 });
assert.strictEqual(text.textContent, '正在启动安装程序…', 'installing phase shows the installer label');
assert.strictEqual(bar.style.transform, 'scaleX(1)');
assert.strictEqual(pct.textContent, '100%');
assert.strictEqual(bar.style.width, undefined);

updateProgressUi({ phase: 'source', percent: 0 });
assert.strictEqual(text.textContent, '正在连接下载源…', 'source phase shows the source label');
assert.strictEqual(bar.style.transform, 'scaleX(0)');

// Out-of-range/missing percents are clamped, never producing a negative or >100 bar.
updateProgressUi({ phase: 'download', percent: 150 });
assert.strictEqual(bar.style.transform, 'scaleX(1)', 'percent above 100 is clamped to full');
assert.strictEqual(pct.textContent, '100%');
updateProgressUi({ phase: 'download', percent: -20 });
assert.strictEqual(bar.style.transform, 'scaleX(0)', 'negative percent is clamped to empty');
assert.strictEqual(pct.textContent, '0%');
updateProgressUi({ phase: 'download' });
assert.strictEqual(bar.style.transform, 'scaleX(0)', 'a missing percent defaults to empty');
assert.strictEqual(pct.textContent, '0%');
assert.ok(!writes.some((entry) => entry[0] === 'width'),
  'across every phase the progress bar is never resized via layout width');

console.log('PROGRESS_TRANSFORM_TEST: PASS');
"""


def node_exe():
    for key in ("SERAPI_NODE", "MEMODESK_NODE"):
        value = os.environ.get(key)
        if value and Path(value).exists():
            return value
    return shutil.which("node")


def run_progress_behavior():
    node = node_exe()
    if not node:
        sys.stderr.write("MOTION_SPEC_TEST: node not found; cannot run the progress transform harness\n")
        return 2
    with tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / "progress_transform_behavior.js"
        script.write_text(NODE_SCRIPT, encoding="utf-8")
        proc = subprocess.run(
            [node, str(script), str(WS / "update-center.js")],
            capture_output=True, text=True, encoding="utf-8", errors="replace",
            cwd=str(ROOT),
        )
    sys.stdout.write(proc.stdout)
    sys.stderr.write(proc.stderr)
    if proc.returncode != 0:
        return proc.returncode
    return 0 if "PROGRESS_TRANSFORM_TEST: PASS" in proc.stdout else 1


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
    # Behavior: the real updateProgressUi function only writes transform; the
    # CSS below is the matching structural visual contract (scaleX origin/transition).
    css = read("electron/workspace/styles.css")
    assert "transform: scaleX(0)" in css
    assert "transition: transform var(--motion-fast)" in css
    code = run_progress_behavior()
    assert code == 0, f"progress transform behavior harness failed (exit {code})"


def test_motion_doc_matches_implementation():
    doc = read("docs/design/MOTION.md")
    for token in ("--motion-fast", "--motion-surface", "--motion-overlay", "--motion-tour"):
        assert token in doc, f"MOTION.md missing {token}"
    for phrase in ("长段列表滚动中", "过滤/搜索输入中", "虚拟行挂载", "prefers-reduced-motion", "E146"):
        assert phrase in doc, f"MOTION.md missing {phrase}"
    smoke = read("docs/SMOKE.md")
    assert "E146" in smoke, "SMOKE.md must include the motion test"


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    test_tokens_and_easing()
    test_no_layout_animations()
    test_reduced_motion_and_perf_mode_are_hard_gates()
    test_keyframes_and_entrances()
    test_progress_uses_transform_not_width()
    test_motion_doc_matches_implementation()
    print("MOTION_SPEC_TEST: PASS")
