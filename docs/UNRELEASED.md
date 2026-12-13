# 未发版变更

> 基线：`v2.3.2`
> 最后更新：2026-12-13
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 已合入 R2 行编辑/确认写回、Engine 网页端实时行刷新、长文档 TM/TB 显式 rowId 三项修复；E261–E263 仍待 2.3.2 Setup 复测。
- autosave-manager 草稿快照与逐行 timer 生命周期已实现，E264 待真机验证。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | fix | R2 行文本差异允许写回，修复 Ctrl+S/确认静默跳过 | #100 / 8cbcec5 | lead | E261 |
| 待发版 | fix | Engine 网页端 input/状态变化触发实时行刷新 | #100 / 8cbcec5 | lead | E262 |
| 待发版 | fix | TM/TB 请求显式使用 rowId，修复长文档术语漏检 | #100 / 8cbcec5 | lead | E263 |
| 待发版 | fix | 切行草稿使用输入时快照，旧 timer 不读取新行 DOM | #118 / 45d0c46 | lead | E264 待真机 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### fix: R2 行写回/实时刷新/术语检测（#100，已合入）

- R2 行：`shouldWrite = userEdited || changed`；已确认行文本确实变化时即使 `_userEdited` 丢失也允许 PUT，纯无修改 Ctrl+S 仍 no-op。
- 实时刷新：bridge `row_status.observe` 捕获 Engine input/组合输入，并可从选中行推断 rowId，触发 row-content refresh。
- 术语：TM/TB/prefetch/invalidate 传递显式 rowId，长文档虚拟行不再用 rowNo 推测 rowId。
- 守卫：`electron/tests/workspace-contract.js`、`tests/test_bridge_bundle.js`、`tests/test_hits_prefetch.js`；E261/E262/E263。

### fix: 切行草稿快照（#118，已实现，待真机验证）

- 新增 `autosave-manager`，统一拥有输入时 draft snapshot、逐行防抖 timer、立即保存与取消。
- 普通切行和切文档通过 `saveNow` 取消旧回调并保存明确快照；同 row 采用 latest snapshot wins。
- 仅改变本地草稿保存时序，不新增服务端写回、自动确认、队列、retry 或远端状态语义。
- 守卫：`tests/test_autosave_manager.js`、`tests/test_document_switch.js`、`electron/tests/workspace-contract.js`；E264 待真机。
