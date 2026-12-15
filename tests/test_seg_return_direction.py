# -*- coding: utf-8 -*-
"""「回到当前段」浮动按钮箭头方向守卫（离线源码契约）。

真机反馈：无论目标段在视口上方还是下方，按钮恒显示 ↑，方向具有误导性。
修复：updateSegReturn 按当前段行与段列表视口的相对位置切换 ↑/↓；
虚拟窗口未渲染当前段行时，用列表里实际挂载的首末行 data-no 推断方向
（segWindowState.rows 是全量布局数组，曾导致兜底分支恒偏向 ↓）。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")
seg = (ROOT / "electron" / "workspace" / "segment-list.js").read_text(encoding="utf-8")

assert "function setSegReturnDirection(" in app, "方向切换辅助函数缺失"
assert '"↑ 回到当前段"' in seg and '"↓ 回到当前段"' in seg, "双向箭头文案缺失"
# 行内存在两种方向判定：渲染行用矩形位置，虚拟窗口用首末段号。
assert "rect.bottom <= box.top + 4" in seg, "渲染行的方向判定缺失"
assert "list.querySelectorAll(\".seg\")" in app, "兜底必须用实际挂载的 DOM 行"
assert "if (no < firstNo) setSegReturnDirection(true);" in seg, "上方方向判定缺失"
assert "else if (no > lastNo) setSegReturnDirection(false);" in seg, "下方方向判定缺失"
# 点击行为不变：仍然只是 revealSegmentInList 居中当前段。
assert 'revealSegmentInList(seg.no, "center")' in seg, "回到当前段点击行为被改动"

print("SEG_RETURN_DIRECTION_TEST: PASS")
