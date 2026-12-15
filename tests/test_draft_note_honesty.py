# -*- coding: utf-8 -*-
"""E289（P0-02 不假保存）：草稿指示必须诚实——切行冲刷与防抖落盘都要更新指示，
基线未知拒存（E280）时不得显示「草稿已保存」。

用户反馈：打完字右下角「草稿已保存」指示压根不变化。根因：280ms 防抖只在
计时器路径更新指示；打字后立刻切走时 saveNow 直接冲刷并取消计时器，而
saveNow 路径从不更新指示。且落盘被 E280 基线规则静默拒存时，旧代码同样
不吱声，指示与真实落盘状态可能相反。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")
manager = (ROOT / "electron" / "workspace" / "autosave-manager.js").read_text(encoding="utf-8")

# 1. saveDraft 报告真实落盘结果（供指示诚实显示）
assert "function saveDraft(seg, lines, tokens) {" in app
assert "if (!seg || !Array.isArray(lines)) return false;" in app, "saveDraft 未报告失败"
assert "let stored = false;" in app and "return stored;" in app, "saveDraft 未报告落盘结果"

# 2. saveNow（切行冲刷）路径更新指示
assert "noteStored(persist(capture(seg, lines, tokens)));" in manager, \
    "saveNow 冲刷后未更新指示"
# 防抖计时器路径同样走诚实指示
assert "noteStored(persist(snapshot));" in manager, "防抖落盘后未走诚实指示"

# 3. 拒存时指示文案不得声称已保存
assert '"草稿未落盘（等待段详情）"' in manager, "缺拒存诚实文案"
assert manager.index('note(stored === false') >= 0, "指示未区分落盘成败"

print("DRAFT_NOTE_HONESTY_TEST: PASS")
