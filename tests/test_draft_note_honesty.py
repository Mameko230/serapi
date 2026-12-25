# -*- coding: utf-8 -*-
"""E289（P0-02 不假保存）：草稿指示诚实——切行冲刷/防抖落盘都更新指示，
基线未知拒存（E280）时不得显示「草稿已保存」。

行为守卫（`tests/test_autosave_manager.js` E289 段）已覆盖 saveNow 冲刷、
防抖落盘、拒存时指示文案「草稿未落盘（等待段详情）」以及成功时「草稿已保存」，
因此删除 manager 内部源码字符串 pin。仅保留 app.js `saveDraft` 真实返回落盘
结果这一处依赖注入/返回值接线事实。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")

# saveDraft 报告真实落盘结果（供指示诚实显示）
assert "function saveDraft(seg, lines, tokens) {" in app
assert "if (!seg || !Array.isArray(lines)) return false;" in app, "saveDraft 未报告失败"
assert "let stored = false;" in app and "return stored;" in app, "saveDraft 未报告落盘结果"

print("DRAFT_NOTE_HONESTY_TEST: PASS")
