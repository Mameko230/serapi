# PR 协作、范围与最小验证规范

> 目的：main 是受保护分支；所有改动走 PR，由仓库主合并。
> A/B/C 只回答“边界风险有多大”，本文件补两个正交约束：**Scope lock（只改哪里）** 和 **Verification（拿什么证据）**；模块维度见 `docs/MODULE_GOVERNANCE.md`。
> 相关文件：`AGENTS.md`、`CONTRIBUTING.md`、`docs/AGENT_CHECKLIST.md`、`docs/MODULE_GOVERNANCE.md`、`.github/pull_request_template.md`。

## 1. PR-only 与 main 纪律

- 任何人、任何 agent **禁止直接 commit/push 到 `main`**。
- 所有改动必须开 PR；`main` 只由仓库主合并。
- PR 必须关联 issue：`Closes #N` 或 `Refs #N`；纯 docs/chore 且仓库主同意的例外，写 `No issue: <理由>`。
- 合入前必须通过 CI、CODEOWNERS 和仓库要求的 review。
- 分支落后超过 10 个提交，先 rebase 再请求 review；review 后不要 force-push 重写历史。
- 建议仓库设置：required PR、至少 1 个 approval、required checks、up-to-date branch、dismiss stale approvals、禁止 direct push/force push。

## 2. A/B/C、Module、Scope、Verification 是四个维度

| 维度 | 回答的问题 | 是否可省略 |
|---|---|---|
| A/B/C | 边界风险、审批级别 | 否 |
| Module | owner module、公开面、状态所有权、跨模块依赖 | 否 |
| Scope lock | 本次允许改哪些文件/模块 | 否 |
| Verification | 最小验证证据 + 全量门禁 | 否 |

不要把 A/B/C 改成“按行数分级”，也不要用“改动很小”跳过 C 类 ADR。模块定义和 owner 规则见 `docs/MODULE_GOVERNANCE.md`。

## 3. Scope lock

每个 PR 必须写清：

```text
Module(s)：涉及的 owner 模块
Source-of-truth module：状态/行为由谁负责
Writable modules：允许修改的模块
Read-only modules：只读、不改的模块
Scope：允许修改的文件或目录
Out of scope：明确不碰的内容
Boundary/P0：workspace / bridge / sidecar / host / IPC / P0
```

规则：

- 一个 PR 只做一件事：一个 bug、一个行为变更，或一次纯重构。
- 功能必须落在 owner module；`app.js` 只做组合根/wiring，不新增业务逻辑。
- 公开 API/event/跨模块依赖变化必须在 PR 中单列；不能在功能 PR 里夹带。
- 禁止顺手改格式、改名、升级依赖、调整无关 UI 或测试。
- 发现相邻 bug：另开 issue/PR；除非它是当前验收的硬阻塞。
- 行为保持重构与功能/API 接线继续分开。
- 多个 agent 不得同时修改同一组文件/同一 owner module；先声明 write scope，冲突时由仓库主协调。
- 软性拆分线：超过 10 个文件或 400 行净改动，PR 必须说明为什么不能拆，并由仓库主确认。

## 4. 最小验证（按 A/B/C 比例）

| 分类 | 最小验证 | 全量门禁 | 真机 |
|---|---|---|---|
| A | 一个模块内针对性测试或 contract | 必须 | 非 P0 可不跑 |
| B | 模块测试 + 跨模块集成测试/相关 contract | 必须 | 跨层/UI 行为按需补 SMOKE |
| C | ADR + 针对性测试 + 相关 contract | 必须 | 必须真机，或明确“待真机”并留 follow-up |

模块测试按 `docs/MODULE_GOVERNANCE.md` 写在 owner 模块的测试文件；没有直接测试时必须在 PR 写原因和 SMOKE 编号。仅靠全局 contract 的源码字符串断言不算模块行为测试。

所有 bug 修复：

```text
修复前：最小测试失败 / SMOKE 可复现
修复后：最小测试通过
```

最小验证不能替代全量门禁：

```text
python scripts/check_arch.py
python tests/run_all.py --full
cd electron && npm test
```

PR 必须写出可复制的具体命令与结果，例如：

```text
node tests/test_x.js
python tests/test_y.py
cd electron && npm test
```

能离线测的必须离线测；只能真实服务器验证的，补 `docs/SMOKE.md` 编号，不得写成“已修复”。

## 5. Agent 交接字段

其他协作者的 agent 在 PR 或任务交付中必须写：

```text
分类：A/B/C
Module(s) / Source-of-truth module
Writable modules / Read-only modules
公开 API / event / 跨模块依赖变化
app.js 行数变化
Scope / Out of scope
触及边界 / P0
最小验证命令 + 结果
全量门禁结果
真机：需要/不需要；已跑/待跑
分支 base + 落后提交数
回滚方式
```

不得擅自扩大验收标准；达到验收即停；C 类未批准前不得改 P0/canonical/IPC/存储。

## 6. Issue 可执行性

issue 至少要补：

```text
Area：workspace / bridge / host / sidecar / packaging / docs
P0：P0-xx / 无
Acceptance：离线测试文件或 SMOKE 编号
Real-machine：需要 / 不需要 / 已跑
Dependencies：阻塞 issue/PR
```

建议标签：`p0`/`p1`/`p2`、`area:*`、`needs-real-machine`、`agent-ready`、`size:small`/`size:large`。

## 7. 真机与测试数据

- 真实写回冒烟必须记录测试段范围（不写真实文档名/GUID/URL），并记录是否恢复内容/状态。
- 未恢复项写“需从 memoQ 历史恢复”，不能静默留下。
- 日志、截图、PR 描述不得出现真实正文、项目名、账号或 GUID。
- 验证后清理临时 CDP 脚本、perf 日志和备份文件。

## 8. 合流顺序

- 小而独立的 PR 先合；大 P0 PR 先 rebase + 单独 review。
- 有依赖的 PR 按父 PR 合入后再合，不并发堆叠。
- 模块 owner 冲突时，先合公开 contract/接口 PR，再合使用方 PR；不得先合并使用方再补接口。
- 多个 PR 同时改 `app.js`/P0 文件/同一 owner module 时，仓库主先定顺序；其他 agent 暂停写入。
- 每次 rebase 后重新跑最小验证和全量门禁。

## 9. Definition of Done

- [ ] PR-only，已关联 issue
- [ ] Module(s)/Source-of-truth module 已声明
- [ ] Scope/Out of scope 已声明，未超范围
- [ ] A/B/C 与受影响 P0 已声明
- [ ] 公开 API/event/跨模块依赖变化已单列
- [ ] 模块测试存在，或 smoke 原因/编号已写
- [ ] `app.js` 未新增业务逻辑；行数变化已说明
- [ ] 修复前失败/修复后通过证据存在
- [ ] 最小验证命令 + 全量门禁通过
- [ ] 守卫、`UNRELEASED`、真机状态已更新
- [ ] 隐私和测试数据清理完成
- [ ] 回滚方式已写
