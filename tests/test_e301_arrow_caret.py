# -*- coding: utf-8 -*-
"""E301: target editor ArrowUp/ArrowDown visual-line navigation（离线）。

现象：Chromium 会跳过只含非可编辑 tag pill 的 visual line，甚至从那里直接跳到
下方更远的可编辑行，因此即使在同一 target 行内换行，所有相邻 visual line 也必须
显式通过 DOM hit-testing 移动（Q5 批准的兜底）；跨 target 行与 pill-only 行的
程序化聚焦另有守卫。

行为守卫（真实模块，离线；tests/test_target_caret.js）：
- moveVisualLine：相邻 visual line 的 DOM hit-test（y 取目标行中线、x 保留），
  命中 tag pill 内部时按 x 归一到 pill 前后边界；记住 visual line/x 供下一次移动；
  首/末 visual line 返回 false 交给跨行处理，且不做多余 hit-test。
- focusLineAtX：跨行落到目标行首/末 visual line（down→首行、up→末行）并保留 x；
  目标行无 .code-row 祖先时 reveal 行元素自身；目标行未渲染时回退 focusTargetLine。
- 真实 pointerdown/pointerup 与 Home keydown 监听：鼠标行起始点击/Home 会写入
  visual-line hint；即使 Chromium 给出「同起始节点/偏移但 visual line 与 x 都不对」
  的软换行 caret rect，hint 仍优先。
- move()：source-only 脚手架行不是方向键停靠点，会被跳过；真实首/末边界返回 false。
- workspace-panels 真实 document keydown 处理器（fake target caret controller）：
  target-editor 内换行一律先走 moveVisualLine（不读原生 visual-line 捷径）；
  行边界用 focusTargetLineAtX 携带 x 落到相邻行；最后/最初 target 行才切到相邻段并
  预置 focus 标记；Shift+方向键不吞键。
- tests/test_target_caret.js 还执行 app.focusTargetLine()：pill-only 行 atStart 时
  在第一个 pill 之前折叠、focus preventScroll、无 .code-row 时 reveal 回退（E281/E301）。

唯一保留的静态事实是接线（B）：app.js 的 SerapiWorkspacePanels.create 必须注入
目标光标控制器所需的 deps（targetElementOf / targetEditorLines / focusTargetLine /
revealCodeRow / savedTargetRange）；否则 workspace-panels 里的方向键处理器无法驱动
真实 target caret。行为本身全部由上面的真实模块测试验证。
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WS = ROOT / "electron" / "workspace"

app = (WS / "app.js").read_text(encoding="utf-8")

panels_create = re.search(
    r"const panels = window\.SerapiWorkspacePanels\.create\(\{[\s\S]*?\n\}\);", app)
assert panels_create, "app.js 未组合 workspace-panels"
panels_deps = panels_create.group(0)
for dep in ("targetElementOf", "targetEditorLines", "focusTargetLine", "revealCodeRow", "savedTargetRange"):
    assert re.search(rf"\b{dep}\b", panels_deps), \
        f"workspace-panels 缺少 target caret 接线依赖: {dep}"

print("E301_ARROW_CARET_TEST: PASS")
