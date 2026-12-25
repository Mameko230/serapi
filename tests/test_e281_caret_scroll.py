# -*- coding: utf-8 -*-
"""E281: 编辑器滚动/光标视口稳定（离线；行为已迁移，本文件只留真接线）。

现象（真机复现）：
1. 编辑多行段时滚动条不跟随当前编辑行（Enter 建行后新行在视口外也不滚）。
2. 单纯删字视图向上蹿；长段靠后行退格，滚动条逐按上爬直到编辑行顶在视口顶。
3. 程序聚焦导致滚动条乱切。

根因：目标行在 .b-target-editor 覆盖层里，不在 .code-row 内，
closest('.code-row') 恒为 null，revealCodeRow 是死代码；editor-insert
三处 focus() 无 preventScroll；#codePane 未禁用原生 scroll anchoring；
同段重渲染替换 innerHTML 会把 scrollTop 归零。

行为守卫（真实模块，离线）：
- tests/test_editor_insert.js：insertText / insertHtml / insertLineBreak 都以
  `{preventScroll: true}` 聚焦编辑宿主（IME 阻断的插入不聚焦、不滚动）。
- tests/test_editor_render_guard.js：同段重渲染替换 innerHTML（原生 scrollTop 归零）
  后恢复原 scrollTop；切到别的段不继承旧偏移；app 的 revealCodeRow /
  stabilizeCaretViewport：行仍在视口内时恢复编辑前 scrollTop，离开视口才最小
  reveal，已脱离 DOM 的行不排队、不滚动。
- tests/test_editor_input.js：每次真实编辑恰好调用一次 stabilizeCaretViewport(lineEl)；
  锁定/IME 输入不调用。
- tests/test_target_caret.js：target-caret place() 在无 .code-row 祖先时回退 reveal
  .b-target-line；app.focusTargetLine() 同样回退 reveal 行元素，且聚焦带 preventScroll。
- tests/test_f9_insert.js：F9 插入后的 reveal —— 兜底行为尚未有断言（见下）。

保留的静态事实（GUARD_STANDARD §4.1）：
1. 接线：app.js 定义 stabilizeCaretViewport 并注入 editor-input 模块（行为见上）。
2. 结构性样式：.code-scroll 禁用原生 scroll anchoring，滚动语义只归
   stabilizeCaretViewport / revealCodeRow。
3. 待补行为（deferred）：F9 插入 reveal 兜底
   `revealCodeRow(target.closest(".code-row") || target)` 还没有行为断言
   （test_f9_insert.js 不在本批写范围；其 harness 目前只断言 reveal 被调度）。
   补上「无 .code-row 时 reveal 收到目标行」断言后即可删掉这条 pin。
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WS = ROOT / "electron" / "workspace"

app = (WS / "app.js").read_text(encoding="utf-8")
css = (WS / "styles.css").read_text(encoding="utf-8")
f9_insert = (WS / "f9-insert.js").read_text(encoding="utf-8")

# 接线（B）：app 定义 stabilizeCaretViewport 并把它注入 editor-input；输入路径
# 是否真的每编辑调用一次由 tests/test_editor_input.js 行为断言。
assert re.search(r"function stabilizeCaretViewport\(lineEl\)\s*\{", app), \
    "stabilizeCaretViewport 未定义"
assert re.search(
    r"const editorInput = window\.SerapiEditorInput\.create\(\{[\s\S]*?\bstabilizeCaretViewport\b",
    app,
), "stabilizeCaretViewport 未注入输入处理"

# 结构性样式事实（B，§4.1.6）：原生 scroll anchoring 关闭，滚动由 viewport 路径独占。
assert "overflow-anchor: none" in css, "#codePane(.code-scroll) 未禁用 scroll anchoring"

# 待补行为（deferred，见 docstring）：F9 插入 reveal 兜底仍只有最小 pin。
assert 'revealCodeRow(target.closest(".code-row") || target)' in f9_insert, \
    "F9 插入 reveal 兜底缺失（待 test_f9_insert.js 行为断言替换）"

print("E281_CARET_SCROLL_TEST: PASS")
