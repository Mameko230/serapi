# -*- coding: utf-8 -*-
"""E288（P0-03 不丢译文）：整快照替换不得抹掉非活动行的未保存编辑。

原 12 条静态 pin 已迁移：
- 捕获/applySnapshot/恢复顺序与真实新对象恢复：
  `tests/test_engine_generation_guards.js`（applySnapshotPreservesInactiveLocalEdits）。
- 捕获语义（脏行/写回权威行/干净/虚拟、防御拷贝、落盘草稿）与恢复语义（按 key、
  缺失跳过、E293 runs 自愈）：`tests/test_local_edit_state.js`。
- 窗口滑动路径同类保护：同文件后续用例。
保留 2 条模块装载/模块图接线事实（不是行为测试可替代的加载契约）。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
html = (ROOT / "electron" / "workspace" / "index.html").read_text(encoding="utf-8")
graph = (ROOT / "electron" / "workspace" / "module-graph.json").read_text(encoding="utf-8")

# 模块装载与模块图登记
assert '<script src="local-edit-state.js"></script>' in html, "index.html 未装载 local-edit-state.js"
assert '"local-edit-state.js"' in graph, "module-graph.json 未登记 local-edit-state.js"

print("E288_APPLY_SNAPSHOT_LOCAL_EDITS: PASS")
