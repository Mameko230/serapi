# 未发版变更

> 基线：`v2.3.3`
> 最后更新：2026-12-14
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 修复 v2.3.3 发布后报告的两个 Tag Bug：F9 弱编号硬挡（P0 写回预检）与 `<br>` 显示文本规则误分类换行导致编辑器 Tag 全不可见。
- 更新弹窗启动安装后，迟到的下载进度不再覆盖安装状态。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待真机 | fix | F9 弱编号放行：已绑定源 occurrence 但缺 output/NumID 的 Tag 允许插入/写回；view readback 接受服务端补发的权威编号；写回预检不再以缺编号单独阻塞 | 待补 | agent | E275，direct 与全空编号文档待真机 |
| 待真机 | fix | Tag 规则换行分类只按内部名匹配，禁止按显示文本匹配；视觉分类保留显示文本匹配 | 待补 | agent | E275 dev 复测通过 |
| 待发版 | fix | 更新弹窗忽略成功回执前迟到的旧进度 | #111（关联 #110） | Cindy | `tests/test_update_overlay.js` / E246；Setup 更新链路待验 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### F9 弱编号放行（P0 写回预检）

- 现象：v2.3.3 后按 F9 永远提示「Tag 原生编号尚未载入，请等段详情加载后重试」；写回被「Tag 缺少可写回的原生引用」拒绝。
- 修复：`f9-insert.js` 的 `selectNext()` 只要 Tag 已绑定源 occurrence（有 `nativeRef.symbol` 且无 `nativeError`）即允许插入，不再要求 output/NumID；`app.js` `missingTagAttrs()` 不再以缺编号单独阻塞；`tag-core.js` `verifySymbols()` 在 view 路径下，期望编号为空而服务端补发同一语义身份编号时接受服务端权威，期望有编号而服务端缺编号仍拒绝（direct 例外不变）。
- 守卫：`tests/test_f9_occurrence.js`、`tests/test_tag_core.js`、`electron/tests/workspace-contract.js`；冒烟 E275。

### Tag 规则 `<br>` 误分类换行

- 现象：项目规则 pattern=`<br>`、分类换行保存后，编辑器内所有显示为 `<br>` 的行内 Tag 被渲染成换行，pill 全部消失、单行原文碎化。
- 根因：`classifyToken()` 的换行分类允许按显示文本匹配；display 只是投影不是语义身份（ADR-0010）。
- 修复：`tag-profile.js` 换行（newline）分类只按 Tag 内部名匹配，其他视觉分类保留显示文本匹配。
- 守卫：`tests/test_tag_profile.js`；冒烟 E275。
