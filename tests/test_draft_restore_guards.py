# -*- coding: utf-8 -*-
"""E280 草稿恢复：保护标记 + 未确认失败提示。

原 9 条 app 源码静态 pin 已迁移：
- `applyDraftPayload` 设置 `_draftRestored/_dirty/_userEdited/_localEditSeq`
  并清 status authority：`tests/test_local_edit_state.js`（真实 app 函数 + stub）。
- `onFailure` 在 not-confirmed 且本地草稿存在时提示「该段存在本地草稿」，
  其他失败原因不误报：`tests/test_confirm_coordinator.js`（真实 app 回调 + stub）。
仅保留 1 条 restoreDraft → planDraftRestore/applyDraftPayload 委托接线事实
（两个函数各自的真实行为分别在上述测试覆盖）。
"""
from pathlib import Path

APP = (Path(__file__).resolve().parent.parent / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")

assert "function restoreDraft(seg)" in APP \
    and "planDraftRestore(seg, data, tagRender.tokensToCleanText)" in APP \
    and "return applyDraftPayload(seg, plan);" in APP, \
    "restoreDraft must delegate to persistence-core planDraftRestore and applyDraftPayload"

print("DRAFT_RESTORE_GUARDS_TEST: PASS")
