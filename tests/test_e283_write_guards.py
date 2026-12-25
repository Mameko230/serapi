# -*- coding: utf-8 -*-
"""E283（P0-03 不丢译文）：写回权威窗口 + IME 组合期不写回。

本文件原先用源码字符串钉住 18 条分支；现已迁移为行为守卫：
- 写回成功置 `_localWrittenTgt`：`tests/test_write_flow_guards.js`
  （successfulSaveClearsDirtyOnlyAfterServerOk）。
- applyRemoteSegment 分歧保留本地/只告警一次/收敛解除：
  `tests/test_engine_generation_guards.js`（writeAuthorityGuards）。
- 虚拟列表周期补丁同闸：同文件（virtualPeriodicPatchRespectsWriteAuthority）。
- 回看 detail 合并同闸：`tests/test_row_switch_orchestrator.js`
  （detailMergeRespectsWriteAuthority）。
- IME Ctrl+Enter/Ctrl+S 暂存、Escape 清除：`tests/test_editor_actions.js`
  （composition 段）；compositionend 收编/组合标志：`tests/test_editor_input.js`。

仅保留 app.js 必须提供一次性告警集合这一处接线事实（行为 harness 自带集合，
不验证真实 app 是否注入）。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")

assert "const writeDivergedNotified = new Set();" in app, "缺一次性告警集合"

print("E283_WRITE_GUARDS_TEST: PASS")
