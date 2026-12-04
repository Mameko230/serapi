# AGENTS.md

本仓库的开发 agent 必须遵守 [docs/AGENT_CHECKLIST.md](docs/AGENT_CHECKLIST.md)。

## 不可违反的规则

1. 每次提交前跑全量离线测试；新增打包资源必须通过 `tests/test_packaging.py`。
2. 行为保持的重构与新功能/API 接线分开提交。
3. 接 memoQ 接口先查 `tests/fixtures/api/`；没有夹具时在代码/PR 标注 `待真机验证` 并补 `docs/SMOKE.md`。合成夹具必须标注 `synthetic: true`。
4. 每个新功能/真机 bug 必须留下守卫：离线回归测试或 `docs/SMOKE.md` 冒烟步骤，并登记 `docs/BUGS.md` 与 `docs/FEATURE_GUARD_INDEX.md`。
5. **Windows Release**：`v*` tag 只触发 Windows workflow，Release 直接发布为正式 release 并标记 latest；**Windows 包必须构建**。本轮 **macOS 包不打**，也不跑 macOS workflow/runner；macOS 贡献者暂停，恢复时另评审。全量 N1–N29 可在 release notes 明列未覆盖项后补跑；minor/major 仍要求完整冒烟。细则见 [docs/RELEASE_WINDOWS_PRERELEASE.md](docs/RELEASE_WINDOWS_PRERELEASE.md)。
6. 真实 URL、项目/文档 GUID、项目名、账号、正文、注释一律脱敏；禁止进入提交、日志、截图或 fixture。
7. 交付说明必须写明：改了什么、守卫在哪、待真机验证清单。
8. **字体默认不写死**：UI 字体族/字号/字重默认使用 token（`--font-ui`/`--font-brand`/`--font-mono` 与 UI 字号 token）；编辑器使用 `--font-src`/`--font-tgt`。只有字号与固定行高、控件高度或画布尺寸强绑定时，才允许在组件内显式写局部值，并注明原因。禁止写死字体族（品牌/等宽专用 token 除外）。
9. **TM/TB 修改后必须最新**：术语新增、编辑、删除或快捷添加后，必须同时失效前端 hits cache 与 Engine raw hits cache（`invalidateHits`），并在用户切换段或插入前强制重读；禁止显示或插入旧命中。
10. **未发版必须留痕**：每个合入 `main` 的功能/修复/行为变更，必须在同一个 PR 更新 [docs/UNRELEASED.md](docs/UNRELEASED.md)；`CHANGELOG.md` 与 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从该账本整理。未写条目的 PR 不算完成。

## Session 开场

只读：`HANDOFF.md` 的索引节 + `docs/UNRELEASED.md`、`docs/LIMITATIONS.md`、`docs/SMOKE.md`、`docs/BUGS.md`。
不要整篇加载 `HANDOFF.md`，不要全仓重读。


## P0 功能不变量（强制约束）

以下不是建议，是完成定义。任何改动涉及写回、确认、状态、换行 Tag、权限或隐私时，必须先对照 [docs/MUST_DO.md](docs/MUST_DO.md) 和 [docs/P0_GUARD_INDEX.md](docs/P0_GUARD_INDEX.md)。

- **P0-01 不写错行**：保存/确认只能落到当前选中段对应的 rowId；不能回退到旧活动 view 或相邻行。
- **P0-02 不假保存**：服务器未确认写入成功，不得显示“已保存/已确认”；写后必须能读回验证。
- **P0-03 不丢译文**：切段、滚动、刷新、重启后，已保存内容不得回退。
- **P0-04 确认不错行**：确认动作必须和写回使用同一 rowId。
- **P0-05 不无意改状态**：没有真实编辑操作，不得把已确认段变成“已编辑”。
- **P0-06 换行 Tag 不丢不多**：对齐原文的空目标行不得生成尾部换行 Tag。
- **P0-07 不绕过权限**：只读、锁定、跟踪修改、WritePolicy 必须拒绝写入。
- **P0-08 不泄露隐私**：真实 URL、项目/文档 GUID、项目名、账号、正文、注释不得进入提交、日志、截图或 fixture。
- **P0-09 失败不破坏内容**：写回/确认失败必须保留当前本地编辑。

### 实现要求

1. 改动前指出受影响的 P0 编号；改动后增加或更新对应守卫。
2. 能离线验证的写单元/契约/集成测试；不能离线验证的写进 `docs/SMOKE.md` 并登记 `docs/BUGS.md`。
3. 涉及真实行为的改动，没有真机结果时只能写“已实现，待真机验证”，不得写“已修复”。
4. 提交前必须跑 `tests/run_all.py --full` 和五个 Electron contracts。
5. 发布前必须通过 `docs/RELEASE_CHECKLIST.md` 的 P0 门禁，并更新 `docs/P0_GUARD_INDEX.md` 状态。
