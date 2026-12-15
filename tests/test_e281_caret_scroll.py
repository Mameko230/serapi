# -*- coding: utf-8 -*-
"""E281：编辑器滚动/光标体验修复的源码契约（离线，不访问服务器）。

现象（真机复现）：
1. 编辑多行段时滚动条不跟随当前编辑行（Enter 建行后新行在视口外也不滚）。
2. 单纯删字视图向上蹿；长段靠后行退格，滚动条逐按上爬直到编辑行顶在视口顶。
3. 程序聚焦导致滚动条乱切。

根因：目标行在 .b-target-editor 覆盖层里，不在 .code-row 内，
closest('.code-row') 恒为 null，revealCodeRow 是死代码；editor-insert
三处 focus() 无 preventScroll；#codePane 未禁用原生 scroll anchoring。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WS = ROOT / "electron" / "workspace"

app = (WS / "app.js").read_text(encoding="utf-8")
editor_input = (WS / "editor-input.js").read_text(encoding="utf-8")
editor_insert = (WS / "editor-insert.js").read_text(encoding="utf-8")
target_caret = (WS / "target-caret.js").read_text(encoding="utf-8")
f9_insert = (WS / "f9-insert.js").read_text(encoding="utf-8")
css = (WS / "styles.css").read_text(encoding="utf-8")

# 输入路径：布局同步后稳定光标视口（可见则恢复 scrollTop，出视口才最小 reveal）。
assert "function stabilizeCaretViewport" in app, "stabilizeCaretViewport 未定义"
assert "stabilizeCaretViewport," in app, "stabilizeCaretViewport 未注入输入处理"
assert "stabilizeCaretViewport(lineEl)" in editor_input, "输入处理未调用视口稳定"

# reveal 兜底：覆盖层布局下目标行永远匹配不到 .code-row，必须回退到行元素。
assert 'target.closest(".code-row") || target' in app, "focusTargetLine reveal 兜底缺失"
assert 'el.closest(".code-row") || el.closest(".b-target-line") || el' in target_caret, \
    "placeCaretInTarget reveal 兜底缺失"
assert 'revealCodeRow(target.closest(".code-row") || target)' in f9_insert, \
    "F9 插入 reveal 兜底缺失"

# 程序聚焦不得滚动（Chromium 原生 focus 滚动是“乱切”来源）。
assert editor_insert.count("focus({ preventScroll: true })") >= 3, \
    "insertText/insertHtml/insertLineBreak 的 focus 必须 preventScroll"

# 原生 scroll anchoring 关闭，滚动语义由 stabilizeCaretViewport/revealCodeRow 独占。
assert "overflow-anchor: none" in css, "#codePane(.code-scroll) 未禁用 scroll anchoring"

# 同段重渲染（合并/分行/轮询刷新）必须保留滚动位置：innerHTML 整体替换会把
# scrollTop 重置为 0，不恢复则视图被打回顶部、reveal 又把编辑行钉在视口头上。
editor_render = (WS / "editor-render.js").read_text(encoding="utf-8")
assert "keepScrollTop" in editor_render and "pane.scrollTop = scrollBefore" in editor_render, \
    "renderEditor 未在同段重渲染时恢复 scrollTop"

print("E281_CARET_SCROLL_TEST: PASS")
