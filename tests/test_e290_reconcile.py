# -*- coding: utf-8 -*-
"""E290（P0-03 不丢译文）：IME 转换中的 preedit 只存在于 DOM，切走必须收编。

用户复现：在已确认的基线（「啥意思！」）上新打五六个字（IME 转换中）立刻切走，
一个字都没留下——model dirty=false、草稿拒存、切回只剩基线。机制（CDP 模拟
已复现）：editor-input 对 isComposing 的 input 早退，preedit 不进 model，
_dirty 闸/草稿冲刷/E288 恢复全部不可见；renderEditor 切走即销毁 DOM。

修复：selectSegment 冲刷点之前先 editorInput.reconcile(previous)——DOM 与
model 不一致就说明有未同步文本，按 handle 同款规则收编进 model 并置脏。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")
module = (ROOT / "electron" / "workspace" / "editor-input.js").read_text(encoding="utf-8")

# 1. 接线：selectSegment 在脏行冲刷前先收编（reconcile 必须早于 saveDraftNow）
_seg_start = app.index("function selectSegment(no, source) {")
_reconcile = app.index("editorInput.reconcile(previous);", _seg_start)
_flush = app.index("if (previous && previous._dirty) saveDraftNow(previous);", _reconcile)
assert _reconcile < _flush, "reconcile 必须在 saveDraftNow 之前"

# 2. reconcile 语义：不一致才收编；收编即置脏；锁定段拒绝
assert "function reconcile(seg) {" in module, "editor-input 缺 reconcile"
assert "if (!seg || seg.locked) return false;" in module, "reconcile 未拒绝锁定段"
assert 'if (lines.join(" ") === String(seg.tgt || "")) return false;' in module, \
    "reconcile 未做 DOM/model 一致性短路"
assert "seg._dirty = true;" in module and "seg._userEdited = true;" in module, \
    "reconcile 收编后未置保护标记"
assert "return { handle, reconcile, isComposing: () => composing };" in module, \
    "reconcile 未导出"

print("E290_RECONCILE_TEST: PASS")
