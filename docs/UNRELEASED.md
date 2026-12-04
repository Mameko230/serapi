# 未发版变更

> 基线：`v2.2.1` / `43d4049`
> 最后更新：2026-12-04
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 修复从 memoQ QA 页面返回后按 Ctrl+K 语词检索出现 `Bad Request`；隐藏 Engine 时恢复同一文档路由。
- 修复 F9 插入后上下键换视觉行/换段异常；编辑器行数只按规范化 run 投影生成，避免幽灵行。
- 仓库清理（dictionaries、旧原型/截图归档、构建缓存）和 2.2.1 checksum 文档记录；这些不改变运行时行为，发版摘要可省略。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | fix | QA 页面返回后 Ctrl+K 恢复文档路由 | `20314cd` | lead | E170 待验 |
| 待发版 | fix | F9 后方向键幽灵行 | `20314cd` | lead | E171 待验 |
| 待发版 | fix | 切换文档后跳转超过 100 段被拒绝 | `18a61d5` | lead | E172 待验 |
| 待发版 | feat | TM/TB 整句插入可选“覆盖整段” | `c06f030` | lead | E173 待验 |
| 待发版 | fix | QA 范围提示改用 UI 字体 token | `8de3615` | lead | 无真机项 |
| 待发版 | feat | Ctrl+Shift+K 精确语词检索 | 8b85f8c | lead | E174 待验 |
| 已合入 | chore | 仓库清理与旧预览归档 | `019f0f9` | lead | 无运行时影响 |
| 已合入 | docs | 2.2.1 checksum / handoff 刷新 | `61f2eb1`、`fed7ee9` | lead | 无 |

## 详细记录

### fix: QA 页面返回后语词检索 Bad Request（`20314cd`）

- 改了什么：Engine 隐藏/Esc/Ctrl+Shift+W/显示工作区时恢复最后的文档 URL；Ctrl+K 的 `concordanceReq` 等待恢复完成。
- 行为影响：QA 页面不会再成为 bridge 的当前文档；返回编辑器后语词检索正常。
- 守卫：`electron/tests/workspace-contract.js`（恢复路由/等待断言）、SMOKE E170。
- 待真机：在真实 memoQ QA 路由上复测返回 + Ctrl+K。

### fix: F9 后方向键换视觉行/换段（`20314cd`）

- 改了什么：`codeRows` 只按规范化后的 `srcLineRuns` / `tgtLineRuns` 生成行；不再用过期 `srcLines` / `tgtLines` 取 max；F9 跳过所有换行 Tag。
- 行为影响：不再生成幽灵 `.code-row`，ArrowUp/Down 不会进入空行或错误切段。
- 守卫：`workspace-contract` 的 3 条 stale lines / 2 条 run lines 回归；SMOKE E171。
- 待真机：F9 后多视觉行、多段连续上下键。

### fix: 切换文档后跳转超过 100 段（18a61d5）

- 改了什么：切换文档后不再用初始 100 行窗口拒绝真实目标；bridge `jumpToRows`/`windowRows` 允许显式目标探测，工作区按目标扩展虚拟骨架。
- 行为影响：长文档切换后不先滚动也能直接跳转第 150/500 段；滚动后继续扩批。
- 守卫：`tests/test_new_editor_rows_api.js`（stale total jump）、`workspace-contract`；SMOKE E172。
- 待真机：切换文档 + 直接跳转 + 继续滚动。

### feat: TM/TB 整句插入可选“覆盖整段”（c06f030）

- 改了什么：设置 → 编辑 → “TM / TB 插入方式”新增“光标处插入 / 覆盖整段”；默认仍为光标处插入。
- 行为影响：只作用于整句插入（双击、Ctrl+数字、语词检索整条）；TM 详情/检索结果的选区片段插入仍按选区，不覆盖整段。
- 覆盖模式：普通文本先清空当前译文；单行 Tag 先清空再写；多行 Tag 继续使用整段结构替换。
- 守卫：`tests/test_hit_order_config.py`、`sidecar-contract`、`workspace-contract`；SMOKE E173。
- 待真机：普通 TM、带 Tag TM、TB、语词检索整条分别验证。

### fix: QA 范围提示改用 UI 字体 token（8de3615）

- 改了什么：`.qa-scope` 和其按钮不再使用 `8px/1.4 var(--font-mono)`，改用 `--font-ui` + 新增 `--ui-font-caption`。
- 行为影响：只改字体来源/尺寸，不改 QA 文案、范围或按钮行为。
- 守卫：`workspace-contract` 的 token/禁用硬编码断言。
- 待真机：无独立项，随 E167 一起看。

### feat: Ctrl+Shift+K 精确语词检索（8b85f8c）

- 改了什么：Ctrl+Shift+K 打开语词检索的“精确”模式；新增“精确”按钮；普通 Ctrl+K 仍是普通检索。
- 行为影响：精确模式向 memoQ 发送引号短语 + `useQuotes`，工作区再按字面内容过滤返回结果；只显示包含完整短语的条目。
- 守卫：`tests/test_concordance_new.js`、`tests/test_concordance_direction.js`、`workspace-contract`；SMOKE E174。
- 待真机：中英日文、含 Tag 的 TM、原文/译文两个方向。

### chore: 仓库清理与旧预览归档（`019f0f9`）

- 移除 `dictionaries/`（不再随仓库/安装包分发；许可证声明迁移到 `docs/THIRD_PARTY_DICTIONARIES.md`）；
- 移除 `design/web-prototype/`；
- 旧截图归档到 `docs/archive/legacy-previews/` 和 `docs/archive/legacy-design/`；
- 本地构建缓存已清理，下次开发需重新 `npm ci` / sidecar 构建。
- 对用户运行时无影响；不需要写进 Release notes。

### docs: 2.2.1 checksum 与交接刷新（`61f2eb1`、`fed7ee9`）

- 记录 2.2.1 Setup 大小/SHA256、Handoff/需求/QA 文档更新；
- 对用户运行时无影响；Release notes 不重复。

## 未开始 / 不计入未发版

- issue #17：XLSX / CSV / ZIP 双语资产导入，尚未提交代码。

## 贡献者填写模板

```markdown
| 待发版 | feat/fix/perf/docs | 一句话标题 | `PR #` / `commit` | 作者 | E编号/无 |
```

并在“详细记录”补：

- 改了什么；
- 用户可见影响 / P0 影响；
- 守卫（测试文件或 SMOKE 编号）；
- 待真机；
- 需要同步的文档。

## Release manager 收尾

发版时：

1. 从本文件整理 `## 待发版摘要` 到 `docs/RELEASE_$ver.md`；
2. 把用户可见条目移入 `CHANGELOG.md` 的对应版本；
3. 清空本文件的待发版条目，保留“未开始”；
4. 更新 `HANDOFF.md` 的当前版本、Release 和待真机；
5. 确认 `tests/test_release_ready.py` 通过。
