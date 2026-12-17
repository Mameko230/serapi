# -*- coding: utf-8 -*-
"""E288（P0-03 不丢译文）：整快照替换不得抹掉非活动行的未保存编辑。

用户反馈：段 2 第三行末尾打字后立刻切到段 3，切回段 2 发现刚打的字没了
（「啥意思！」丢失，model 回退成服务端旧文本）。复现：非活动脏段在
applySnapshot 整快照替换时被全新对象覆盖——旧实现只保留 status，
_dirty/_userEdited/tgt/_serverTgt/_localWrittenTgt 全部随对象消亡；
唯一兜底 localStorage 草稿在基线未知时静默拒存，等于裸奔。

修复：刷新路径 applySnapshot 前后用 local-edit-state 按 key 捕获/恢复
本地编辑态，并在捕获时尽力落盘草稿（崩溃安全）。窗口滑动路径
（applySegmentWindow/loadMoreSegments）同类风险已登记 BUGS.md，下轮处理。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")
module = (ROOT / "electron" / "workspace" / "local-edit-state.js").read_text(encoding="utf-8")
html = (ROOT / "electron" / "workspace" / "index.html").read_text(encoding="utf-8")
graph = (ROOT / "electron" / "workspace" / "module-graph.json").read_text(encoding="utf-8")
sync = (ROOT / "electron" / "workspace" / "engine-sync.js").read_text(encoding="utf-8")

# 1. 接线：刷新路径在 applySnapshot 前捕获、替换后恢复
assert "const localEditStates = window.SerapiLocalEditState.capture(getSegments(), saveDraft, textProjection);" in sync, \
    "applySnapshot 前未捕获本地编辑态"
assert "window.SerapiLocalEditState.restore(getSegments(), localEditStates);" in sync, \
    "applySnapshot 后未恢复本地编辑态"
_cap = sync.index("const localEditStates = window.SerapiLocalEditState.capture(getSegments(), saveDraft, textProjection);")
_apply = sync.index("applySnapshot(normalized.result, { documentChanged: docChanged });", _cap)
_restore = sync.index("window.SerapiLocalEditState.restore(getSegments(), localEditStates);", _apply)
assert _cap < _apply < _restore, "捕获/替换/恢复顺序错误"

# 2. 模块装载与模块图登记
assert '<script src="local-edit-state.js"></script>' in html, "index.html 未装载 local-edit-state.js"
assert '"local-edit-state.js"' in graph, "module-graph.json 未登记 local-edit-state.js"

# 3. 捕获语义：脏行/写回权威行捕获，干净行与虚拟行跳过；尽力落盘草稿
assert "if (!seg._dirty && !seg._userEdited && seg._localWrittenTgt === undefined) continue;" in module, \
    "捕获未过滤非编辑行"
assert "if (!seg || seg._virtual) continue;" in module, "捕获未跳过虚拟占位行"
assert "saveDraft(seg, tgtLines, tokens && tokens.length ? tokens : null);" in module, "捕获时未尽力落盘草稿（崩溃安全，E293 带 tokens 自愈）"
assert "seg.tgtLines.slice()" in module, "捕获未防御性拷贝 tgtLines"

# 4. 恢复语义：按 key 恢复到替换后的新对象，缺失行静默跳过
assert "Object.assign(seg, st);" in module, "恢复未写回本地编辑态"
assert 'const seg = (segments || []).find((s) => s && String(s.key) === key);' in module, \
    "恢复未按 key 查找新对象"
assert "if (!seg) continue;" in module, "恢复遇到缺失行未跳过"

print("E288_APPLY_SNAPSHOT_LOCAL_EDITS: PASS")
