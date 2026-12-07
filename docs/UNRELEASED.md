# 未发版变更

> 基线：`v2.2.3` / `0e1727e`
> 最后更新：2026-12-07
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 切换文档：任务/行窗口缓存、bridge-ready 事件、preloaded 透传、两阶段渲染。
- 设置文案：TM 插入方式（TB 始终光标/选区插入）。
- 晚到的保存回执不覆盖下一版译文；草稿按服务器和文档隔离；确认受理不再显示为已确认。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | perf | 切换文档缓存/事件驱动/两阶段渲染 | 待提交 | lead | E197 待验 |
| 待发版 | fix | 设置改为“TM 插入方式”，明确 TB 始终光标插入 | 待提交 | lead | E198 待验 |
| 待发版 | fix | 保存回执按编辑版本结算 | #22 | Serapi | E199 待验 |
| 待发版 | fix | 本机草稿按文档隔离 | #22 | Serapi | E200 待验 |
| 待发版 | fix | 收到可信确认结果才报成功 | #22 | Serapi | E201 待验 |

## 详细记录

### perf: 切换文档缓存/事件驱动/两阶段渲染（待提交）

- 改了什么：任务列表 stale-while-revalidate；文档打开等待 `bridge-ready` 事件而非 350ms 轮询；就绪时只取一次 `listRows` 并透传给工作区；按文档 URL 缓存行窗口 10 分钟；切换后先渲染段列表/编辑区，TM/TB/context/QA/状态刷新转 idle；状态刷新延后 320ms。
- 影响：减少重复 `listRows/info`、缩短文档就绪后的空白时间，切回已打开文档先显示缓存再后台 revalidate。
- 守卫：workspace-contract（taskPickerCache/waitForEngineReady/readEngineRowsForSwitch/preloaded）；SMOKE E197。

### fix: 设置改为“TM 插入方式”（待提交）

- 改了什么：设置标题从“TM / TB 插入方式”改为“TM 插入方式”；说明明确 TB 始终在光标处插入、有选区覆盖选区；TM 才读取整句/覆盖整段模式。
- 守卫：workspace-contract；SMOKE E198。

### fix: 写回回执、草稿身份与异步确认（#22）

- 保存只结算已写回的版本；同段后来输入的译文仍可恢复、仍需明确保存。写回和确认都绑定发起时的 Engine 页面及 rowId。
- 草稿按服务器、项目、文档和段隔离。切文档时只复用仍对应当前 Engine 页面的行窗口，替换工作区前保留旧页最后一次编辑。无归属的旧草稿保留，不自动恢复、迁移或删除。
- 确认区分受理、核实成功、失败和结果未知；晚到的回执不覆盖后续编辑。只有回读相同纯文本且权限仍允许时才保留补确认。
- 守卫：`tests/test_workspace_write_receipts.js`、`tests/test_new_editor_actions.js`、workspace-contract；真机仍待 E199–E201。

## 贡献者填写模板

```markdown
| 待发版 | feat/fix/perf/docs | 一句话标题 | `PR #` / `commit` | 作者 | E编号/日期 |
```

并在“详细记录”补：改了什么、用户可见影响、P0 影响、守卫、待真机、需要同步的文档。

## Release manager 收尾

发版时：

1. 从本文件整理 `## 待发版摘要` 到 `docs/RELEASE_$ver.md`；
2. 把用户可见条目移入 `CHANGELOG.md` 的对应版本；
3. 清空本文件的待发版条目，保留模板；
4. 更新 `HANDOFF.md` 的当前版本、Release 和待真机。
