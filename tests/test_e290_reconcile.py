# -*- coding: utf-8 -*-
"""E290（P0-03 不丢译文）：IME 转换中的 preedit 只存在于 DOM，切走必须收编。

用户复现：在已确认的基线（「啥意思！」）上新打五六个字（IME 转换中）立刻切走，
一个字都没留下——model dirty=false、草稿拒存、切回只剩基线。机制（CDP 模拟
已复现）：editor-input 对 isComposing 的 input 早退，preedit 不进 model，
_dirty 闸/草稿冲刷/E288 恢复全部不可见；renderEditor 切走即销毁 DOM。

修复：selectSegment 冲刷点之前先 editorInput.reconcile(previous)——DOM 与
model 不一致就说明有未同步文本，按 handle 同款规则收编进 model 并置脏。

第一版只挂在 selectSegment，dev 实测仍丢字：时间线显示浏览器在 focusout
之后、click 之前就丢弃组合文本，selectSegment 触发时 DOM 已被还原。
第二版（本测试覆盖）：editor-input 在 focusout 捕获阶段立刻收编——
失焦瞬间是组合被丢弃前的最后时机。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")
module = (ROOT / "electron" / "workspace" / "editor-input.js").read_text(encoding="utf-8")
sel = (ROOT / "electron" / "workspace" / "segment-select.js").read_text(encoding="utf-8")

# 1. 接线：selectSegment 在脏行冲刷前先收编（reconcile 必须早于 saveDraftNow）
_seg_start = sel.index("function selectSegment(no, source) {")
_reconcile = sel.index("editorInput.reconcile(previous);", _seg_start)
_flush = sel.index("if (previous && previous._dirty) saveDraftNow(previous);", _reconcile)
assert _reconcile < _flush, "reconcile 必须在 saveDraftNow 之前"

# 2. reconcile 语义：不一致才收编；收编即置脏；锁定段拒绝
assert "function reconcile(seg) {" in module, "editor-input 缺 reconcile"
assert "if (!seg || seg.locked) return false;" in module, "reconcile 未拒绝锁定段"
assert 'if (lines.join(" ") === String(seg.tgt || "")) return false;' in module, \
    "reconcile 未做 DOM/model 一致性短路"
assert "seg._dirty = true;" in module and "seg._userEdited = true;" in module, \
    "reconcile 收编后未置保护标记"
assert "return { handle, reconcile, commit, isComposing: () => composing };" in module, \
    "reconcile / commit 未导出"

# 3. focusout 捕获收编（第二版）：失焦瞬间是组合被浏览器丢弃前的最后时机
_fo = module.index('document.addEventListener("focusout"')
_assert_captures = module.index("}, true);", _fo)
assert _fo < _assert_captures, "focusout 监听必须是捕获阶段"
assert "deps.getCurrentSegment" in module, "focusout 收编缺少 getCurrentSegment dep"
_seg_create = app.index("SerapiEditorInput.create({")
_dep = app.index("getCurrentSegment: () => segments[state.current],", _seg_create)
assert _dep > _seg_create, "app.js 未给 editorInput 注入 getCurrentSegment dep"

# 4. focusout 门必须放行根失焦：行 div 不可聚焦（无 tabindex），真实打字焦点在
# contenteditable 根（.b-target-editor）上，event.target 即根；只认 .target-text
# 会把正常失焦全挡掉，点击切走路径的 preedit 依旧被丢弃（CDP 探针实测）。
_fo_body = module[_fo:_assert_captures]
assert '.closest(".b-target-editor")' in _fo_body, \
    "focusout 门必须按编辑器根判断，放行根失焦（行不可聚焦，真实焦点在根）"
assert "if (!targetElementOf(event.target)) return;" not in _fo_body, \
    "focusout 门不能只看 .target-text"

# 5. E291/E292：renderEditor 重建 DOM 移除聚焦行会同步触发 focusout；此刻
# reconcile 读半拆除的旧 DOM 会把 merge/deleteRange 刚写完的模型顶回旧行数
# （dev CDP setter 陷阱实测）。渲染期间必须置位跳过，且 finally 复位。
assert "deps.isEditorRendering" in _fo_body, \
    "focusout 门缺 isEditorRendering 渲染中跳过（防 teardown 收编顶回模型）"
assert "isEditorRendering: () => editorRender.isEditorRendering()," in app, \
    "app.js 未给 editorInput 注入 isEditorRendering dep"
editor_render = (ROOT / "electron" / "workspace" / "editor-render.js").read_text(encoding="utf-8")
_pane = editor_render.index('pane.innerHTML = codeRows(seg, qaLine);')
assert "editorRendering = true;" in editor_render[:_pane] and \
    "editorRendering = false;" in editor_render[_pane:_pane + 400], \
    "renderEditor 必须在 innerHTML 前后置位/复位 editorRendering（含 finally 复位）"

print("E290_RECONCILE_TEST: PASS")
