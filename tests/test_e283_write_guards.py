# -*- coding: utf-8 -*-
"""E283：写回后内容不得被滞后副本覆盖 + IME 组合期间不写回（P0-03 不丢译文）。

用户反馈：编辑并确认后回看之前的行，总会漏掉最后输入的一个标点/字/词——
最终版本疑似被旧副本顶掉，性质恶劣（P0）。

修复（不变式：写回成功且用户未再编辑时，本地即权威；任何与本地不一致的
远端 tgt 副本不得覆盖，直到服务端收敛确认（回读/推送与本地一致））：
1. saveCurrentSegment 写回成功后置 _localWrittenTgt 权威标记
2. applyRemoteSegment（远端行内容推送）分歧时保留本地、一次性告警，收敛后解除
3. 周期 listRows 虚拟补丁同一道闸
4. 回看 detail 合并（segment-detail）同闸：剥离 tgt 四件套保留本地
5. editor-actions：Ctrl+Enter/Ctrl+S 在 IME 组合期间不直接写回，
   记意图于 compositionend 后补执行（Escape 取消合成时清除意图）
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")
detail = (ROOT / "electron" / "workspace" / "segment-detail.js").read_text(encoding="utf-8")
actions = (ROOT / "electron" / "workspace" / "editor-actions.js").read_text(encoding="utf-8")
sync = (ROOT / "electron" / "workspace" / "engine-sync.js").read_text(encoding="utf-8")
write_back = (ROOT / "electron" / "workspace" / "write-back.js").read_text(encoding="utf-8")

# 1. 写回成功后建立本地权威标记
assert "seg._localWrittenTgt = joined;" in write_back, "写回成功未置 _localWrittenTgt 权威标记"

# 2. 远端推送路径的写回权威闸（分歧保留本地 + 收敛解除 + 一次性告警集合）
assert "if (target._localWrittenTgt !== undefined) {" in sync, "applyRemoteSegment 缺少写回权威闸"
assert "const writeDivergedNotified = new Set();" in app, "缺一次性告警集合"
assert app.count("workspace.toast.write_diverged") + sync.count("workspace.toast.write_diverged") >= 2, "远端推送/周期补丁至少两处分歧告警"
assert "delete target._localWrittenTgt;" in sync, "收敛后未解除权威标记（远端推送路径）"
assert "与本地一致的推送在 early return 之前先解除写回权威标记（收敛）" in sync, \
    "收敛解除必须位于 applyRemoteSegment early return 之前"

# 3. 周期 listRows 虚拟补丁同闸
assert "E283（P0-03）：写回权威窗口（同 applyRemoteSegment）" in sync, "周期补丁缺少写回权威闸"
assert "delete seg._localWrittenTgt;" in sync, "收敛后未解除权威标记（周期补丁路径）"

# 4. 回看 detail 合并同闸
assert detail.count("_localWrittenTgt") >= 2, "segment-detail 缺少回看同闸"
assert "delete safeDetail.tgt; delete safeDetail.tgtLines;" in detail, "分歧时未剥离 tgt 四件套保留本地"
assert "delete seg._localWrittenTgt;" in detail, "回看收敛后未解除权威标记"

# 5. IME 组合期间写回守卫
assert "pendingAfterComposition" in actions, "缺组合期写回意图暂存"
assert 'doc.addEventListener("compositionend"' in actions, "缺 compositionend 补执行监听"
assert 'if (event.key === "Escape") pendingAfterComposition = null;' in actions, "Escape 未清除残留意图"
assert "const composing = !!(event.isComposing" in actions, "Ctrl+S/Ctrl+Enter 需合并事件与编辑器组合状态"
assert "deps.isComposing" in actions, "缺少 editorInput 组合状态依赖"
assert 'else if (composing) pendingAfterComposition = "save";' in actions, "Ctrl+S 组合期需暂存意图"
assert 'if (composing) pendingAfterComposition = "confirm";' in actions, "Ctrl+Enter 组合期需暂存意图"

print("E283_WRITE_GUARDS_TEST: PASS")
