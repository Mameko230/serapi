# 未发版变更

> 基线：`v2.3.2`
> 最后更新：2026-12-09
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 暂无。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | refactor | ADR-0008 remote row revision/单一 sync writer | 待提交 | lead | E261/E262 |
| 待发版 | fix | R2 行文本差异允许写回，修复 Ctrl+S/确认静默跳过 | 待提交 | lead | E261 |
| 待发版 | fix | Engine 网页端 input/状态变化触发实时行刷新 | 待提交 | lead | E262 |
| 待发版 | fix | TM/TB 请求显式使用 rowId，修复长文档术语漏检 | 待提交 | lead | E263 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### refactor: remote-sync（待提交）

- bridge 新增 `watchRow`：workspace 只传当前 rowId，bridge 每 700ms 只读 refresh 该行；row rev 未变不推事件。
- 新增 `electron/workspace/remote-sync.js`：单调 rev、重复/旧事件丢弃、内容+状态原子应用、dirty conflict。
- bridge `rows_api.refresh` 生成 row rev，并只对 rev 变化推送 `row-content-updated`，避免重复 render。
- `applyRemoteSegment`、status-sync 状态写入改走 remote-sync；移除 #102 的 workspace 轮询。
- 守卫：`tests/test_remote_sync.js`、`tests/test_stable_redraw.js`、workspace contract；E261/E262。

### fix: R2 行写回/实时刷新/术语检测（待提交）

- R2 行：`shouldWrite = userEdited || changed`；已确认行文本确实变化时即使 `_userEdited` 丢失也允许 PUT，纯无修改 Ctrl+S 仍 no-op。
- 实时刷新：bridge `row_status.observe` 捕获 Engine input/组合输入，并可从选中行推断 rowId，触发 row-content refresh。
- 术语：TM/TB/prefetch/invalidate 传递显式 rowId，长文档虚拟行不再用 rowNo 推测 rowId。
- 守卫：`electron/tests/workspace-contract.js`、`tests/test_bridge_bundle.js`、`tests/test_hits_prefetch.js`；E261/E262/E263。
