# -*- coding: utf-8 -*-
"""E290（P0-03 不丢译文）：IME preedit 只存在于 DOM，切走/focusout 必须收编。

原 14 条静态 pin 已迁移：
- selectSegment 在 dirty 冲刷前先 reconcile：`tests/test_hits_select_start.js`
  （dirty-row switch reconciles ... before saving its draft）。
- reconcile 语义（锁定拒绝、一致性短路、置脏、导出）：`tests/test_editor_input.js`
  （reconcile/locked/commit 段）。
- focusout 捕获收编与根节点判定的实际行为（根失焦/编辑器外/渲染中跳过/恢复）：
  同文件（E290/E291/E292 focusout 段）；renderEditor 渲染色值由该行为测试的
  `isEditorRendering` 状态机驱动。
保留 4 条接线/触发契约：capture 阶段、app 注入 getCurrentSegment / isEditorRendering、
renderEditor 在 innerHTML 前后置位/复位 editorRendering。fake DOM 无法证明真实
app 的依赖注入和浏览器捕获时序。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")
module = (ROOT / "electron" / "workspace" / "editor-input.js").read_text(encoding="utf-8")
editor_render = (ROOT / "electron" / "workspace" / "editor-render.js").read_text(encoding="utf-8")

_fo = module.index('document.addEventListener("focusout"')
_assert_captures = module.index("}, true);", _fo)
assert _fo < _assert_captures, "focusout 监听必须是捕获阶段"

_seg_create = app.index("SerapiEditorInput.create({")
_dep = app.index("getCurrentSegment: () => segments[state.current],", _seg_create)
assert _dep > _seg_create, "app.js 未给 editorInput 注入 getCurrentSegment dep"
assert "isEditorRendering: () => editorRender.isEditorRendering()," in app, \
    "app.js 未给 editorInput 注入 isEditorRendering dep"

_pane = editor_render.index('pane.innerHTML = codeRows(seg, qaLine);')
assert "editorRendering = true;" in editor_render[:_pane] and \
    "editorRendering = false;" in editor_render[_pane:_pane + 400], \
    "renderEditor 必须在 innerHTML 前后置位/复位 editorRendering（含 finally 复位）"

print("E290_RECONCILE_TEST: PASS")
