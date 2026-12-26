# PR 协作、范围与最小验证规范

> 目的：main 是受保护分支；所有改动走 PR，由仓库主合并。
> A/B/C 只回答“边界风险有多大”，本文件补两个正交约束：**Scope lock（只改哪里）** 和 **Verification（拿什么证据）**；模块维度见 `docs/MODULE_GOVERNANCE.md`。
> 相关文件：`AGENTS.md`、`CONTRIBUTING.md`、`docs/AGENT_CHECKLIST.md`、`docs/MODULE_GOVERNANCE.md`、`.github/pull_request_template.md`。

## 1. PR-only 与 main 纪律

- 任何人、任何 agent **禁止直接 commit/push 到 `main`**。
- 所有改动必须开 PR；`main` 只由仓库主合并。
- PR 必须关联 issue：`Closes #N` 或 `Refs #N`；纯 docs/chore 且仓库主同意的例外，写 `No issue: <理由>`。
- 合入前必须通过 CI 和仓库要求的 review/checks。当前 `main` 的 required approving review 数为 0、`require_last_push_approval=false`，仓库主可直接合并 PR，不需要第二个 collaborator approval；作者仍需按本文件完成 Scope lock、验证与文档同步。
- 分支落后超过 10 个提交，先 rebase 再请求合并；review 后不要 force-push 重写历史（仓库主按发布流程移动 tag 除外）。
- 当前仓库保护：required PR、required checks（`offline / Windows`）、strict up-to-date branch、required conversation resolution、`enforce_admins=false`；保留 PR-only、禁止直接 push/force-push 的政策约定。规则以 GitHub 实际 branch protection 为准。

## 2. A/B/C、Module、Scope、Verification、操作影响是五个维度

| 维度 | 回答的问题 | 是否可省略 |
|---|---|---|
| A/B/C | 变更边界风险、ADR/仓库内部评审级别 | 否 |
| Module | owner module、公开面、状态所有权、跨模块依赖 | 否 |
| Scope lock | 本次允许改哪些文件/模块 | 否 |
| Verification | 最小验证证据 + 全量门禁 | 否 |
| 操作影响 | 会触达真实数据/外部状态/不可逆资源到什么程度；决定批准与隔离/恢复要求，与 A/B/C 分开 | 否 |

不要把 A/B/C 改成“按行数分级”，也不要用“改动很小”跳过 C 类 ADR。模块定义和 owner 规则见 `docs/MODULE_GOVERNANCE.md`。
操作影响按 [AGENT_PROTOCOL.md](AGENT_PROTOCOL.md) §4；任务含多个动作时取最高；A/B/C 小不能降低操作影响。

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

守卫层级、行为/静态选层、红验证与存量迁移统一按 [GUARD_STANDARD.md](GUARD_STANDARD.md)：能行为测试的必须行为测试；静态只守接线/边界/策略/构建且保持最小、可辨红；删除静态 pin 前必须有等价行为覆盖；PR 必须说明守的层级与保留静态的理由。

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
操作影响：无持久副作用 / 本地可逆 / 真实外部写入 / 不可逆（真实/不可逆含批准、不可逆性与必要性、隔离或备份/恢复证据）
最小验证命令 + 结果
全量门禁结果
真机：需要/不需要；已跑/待跑
分支 base + 落后提交数
回滚方式
```

不得擅自扩大验收标准；达到验收即停；C 类未批准前不得改 P0/canonical/IPC/存储。

## 5.1 提交信息与 AI 参与披露

### 提交标题

提交标题使用 `type(scope): summary`：

- `type` 必填，使用 `feat` / `fix` / `perf` / `refactor` / `test` / `docs` / `chore` / `release` 等小写类型；
- `scope` 在改动有明确范围时填写（如 `workspace`、`bridge`、`host`、`release`）；全仓库性改动可省略；
- `summary` 用一句短句说明结果，不用“update files”这类无信息摘要；
- 一个提交一个主题；类型只描述改动性质，不替代 A/B/C 分类和 Scope lock。

示例：`fix(workspace): keep live editor when status-only refresh`、`docs: define code signing policy`。

### AI 参与披露

- 如果 AI 实质生成或修改了代码、文档、测试、分析或提交内容，在 commit body 加 `AI-Assisted: yes` trailer；PR 描述也写一行“AI 参与：已使用（范围：…）”。没有 AI 参与时不必写。
- 披露只需说明是否参与及范围，不要求写模型厂商、账号、提示词或私有上下文；禁止把密钥、真实客户数据或未经授权的截图带进披露。
- 披露不转移责任：人类提交者仍要核对范围、运行最小验证和全量门禁，并对合入负责；不得伪造人类 co-author、签名或 approval。
- 本规则当前是人工填写规范，不新增 commit hook、CI 强制或作者身份推断。

## 5.2 PR 元数据机器校验

PR 描述中的以下字段由既有 PR CI 的 `tests/test_governance.py` 读取 GitHub 事件里的 PR 正文并校验；不新增工作流或必需检查。GitHub Actions 的 `pull_request` 事件提供 `GITHUB_EVENT_PATH`，本地普通运行没有该事件时只跑结构校验器自身的用例。

- `## 变更分级`：恰好勾选一个 `- [x] A/B/C 类`。
- 操作影响：从 `## 操作影响（独立于 A/B/C）` 中的 `- 操作影响：…` 和 `## 任务卡` 中的 `- 数据与操作影响：…` 两处读取声明（至少一处）；合计必须只命中 `无持久副作用 / 本地可逆 / 真实外部写入 / 不可逆` 之一，多处声明必须一致。模板未改的多选值会被拒绝。
- `Docs impact`：只在 `## Docs impact` 节读取，必须恰有一个 `- Docs impact：…`；值必须是 `已更新 <受影响文档>` 或 `Docs: no-impact — 原因：<实际原因>`，模板占位值、无原因或多条声明会被拒绝。
- `## 最小验证`：必须恰有一条 `- 产物形态：<CODE>`（`OFFLINE / DEV / PACKAGED / INSTALLED`）和一条 `- 外部环境：<CODE>`（`SYNTHETIC / REAL_EXTERNAL`）。两轴独立声明、不是取最高；词表与声明用语见 `docs/GUARD_STANDARD.md` 第 11 节，校验器只查格式、不证明真实性。

本检查只解析结构，不判断分类/影响是否选得对，也不证明 Docs impact 真实充分；这些仍由作者和 reviewer 负责。它只防遗漏，不是防篡改边界（同一 PR 可以修改校验器），最终仍靠 reviewer/CODEOWNERS 和受保护分支。本地可运行 `python scripts/check_pr_metadata.py --body-file <PR 正文文件>`。CI 入口是现有 `check_arch`/`test_governance`，没有额外检查名。

只修改 PR 正文不会触发新一次 Actions 运行；改完正文后需 push 一个提交或关闭重开 PR（或等下一次触发），新事件里的正文才会重新校验。不会因为编辑正文自动重跑完整 CI。

## 6. Issue 可执行性

issue 至少要补：

```text
Area：workspace / bridge / host / sidecar / packaging / docs / governance
P0：P0-xx / 无
Acceptance：离线测试文件或 SMOKE 编号
Real-machine：需要 / 不需要 / 已跑
Dependencies：阻塞 issue/PR
```

维护者用以下标签完成 triage；issue form 只能静态预设标签，不能把 Area/P0 下拉值自动映射，因此由维护者根据表单内容人工添加、移除：

| 标签 | 何时加 | 何时移除 |
|---|---|---|
| `needs-triage` | 新 bug 默认带上，尚未分诊 | 已确定 area、priority、范围/验收状态后 |
| `area:*` | 根据实际修改面选一个或多个（`workspace` / `bridge` / `host` / `sidecar` / `packaging` / `docs` / `governance`） | 范围改到不再含该 area |
| `priority:p0` / `priority:p1` / `priority:p2` | 维护者按提案排期决定；只是排期，不是产品 `P0-01`–`P0-09` 红线等级 | 重新排期或关闭后 |
| `agent-ready` | 范围、非目标、验收/守卫、依赖和未决问题都已写清，可以直接开工 | 出现未决产品问题、缺验收或阻塞依赖时 |
| `needs-real-machine` | 任一验收必须靠真实 memoQ、Windows 安装版/打包版或真机冒烟才能证明 | 已补对应证据，或该验收不再需要真机时 |
| `size:small` / `size:large` | 粗略估计改动面：小改动用 small，不确定或跨切片用 large | 范围变化导致估计失实时；标签不代表工期承诺 |

`agent-ready` 只表示“可接手”，不表示已分配或已批准；缺任一项都先保留 `needs-triage`，不能为了凑齐标签而猜测。关闭/拒绝的 issue 清理不再适用的 triage 标签；需要自动映射时另立一个小 workflow，不把人工约定写成已经自动执行。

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
- [ ] 操作影响已声明；真实外部写入/不可逆已写用户批准及隔离或备份/恢复证据；不可逆写明不可逆性与必要性
- [ ] 公开 API/event/跨模块依赖变化已单列
- [ ] 模块测试存在，或 smoke 原因/编号已写
- [ ] `app.js` 未新增业务逻辑；行数变化已说明
- [ ] 修复前失败/修复后通过证据存在
- [ ] 最小验证命令 + 全量门禁通过
- [ ] 守卫、`UNRELEASED`、真机状态已更新
- [ ] 隐私和测试数据清理完成
- [ ] 回滚方式已写

## 10. 测试分层与改动→测试映射（由原 TESTING.md 合并）

> 验证分层详见 `AGENT_CHECKLIST` 的 L0 离线/L1 打包/L2 真机（执行辅助，冲突以权威规范为准）；本节是时间与成本分层（快速自检/提交前/发版前），不是同名门禁。

目标：兼顾稳定性和开发速度。**不要求每次保存都跑全部测试**；按改动风险分层。

### 三层

| 层级 | 何时 | 跑什么 | 目标时间 |
|---|---|---|---|
| 快速自检 | 每次改代码 | `tests/run_all.py --fast`，或只跑受影响测试 | 10–30 秒 |
| 提交前全量 | 一组改动完成 | `tests/run_all.py --full` | 约 1 分钟 |
| 发版前 | 准备 Release | 全量 + Electron contracts + sidecar/Windows 构建 + 一次真实 WebTrans 手工冒烟 | 约 10 分钟 |

真实 memoQ 页面探针只在**桥接/选择器/版本适配**改动时做，不进入 CI，不提交任何真实内容。

桥接选择器契约：`tests/test_bridge_contract.js` 对比 `bridge/bridge.js` 的 PAGE 表与 `tests/fixtures/bridge_selectors.json`。memoQ 改版导致选择器漂移时测试会失败；更新真实页面选择器后必须同步 fixture，禁止只改 JS 不留下契约记录。

### 命令

```bash
python tests/run_all.py --fast
python tests/run_all.py --full
python tests/run_all.py --only test_i18n.py --only test_workspace_lines.py
python tests/run_all.py --list
```

Node 不在 PATH 时：

```powershell
$env:SERAPI_NODE = "C:\path\to\node.exe"
```

### 改动 → 测试映射

| 改动区域 | 至少跑 |
|---|---|
| `bridge/bridge.js` 选择器/能力/指纹 | `test_bridge_contract.js`、`test_capabilities.js` |
| `bridge/bridge.js` 过滤 | `test_new_editor_filter.js`、`test_filter_runtime.js`、`test_filter_query.js` |
| `bridge/bridge.js` 术语/详情 | `test_new_term_edit.js`、`test_term_detail_new.js`、`test_new_editor_hits.js` |
| 写回/确认/状态 | `test_direct_write.js`、`test_row_actions.py`、`test_row_statuses_api.js` |
| 长文档行模型/滚动 | `test_rows_scan.js`、`test_hits_prefetch.js`、workspace-contract |
| 段信息 / 命中 | `test_preview_context.js`、`test_hits_prefetch.js` |
| i18n / 错误码 / 语法 | `test_i18n.py`、`error-codes-contract.js`、`i18n-contract.js`、`syntax-contract.js` |
| 打包 / 发布流程 | `test_packaging.py`、`test_release_ready.py`、`test_release_workflow.py`、`packaging-contract.js` |
| 文档/README | 不需要跑全量；做一次启动/编译检查 |

**红线改动**（切行、写回、确认、过滤、草稿冲突）完成后跑一次 `--full`，不要只看快速子集。

### CI 与真实页面

- CI 跑全量离线测试，不访问 memoQ。
- 契约测试使用**合成 DOM/Angular shim**：假 GUID、假文本、假行数据；不提交真实页面快照。
- 真实页面冒烟由维护者本机执行；只记录“是否支持/选择器是否命中”，不记录内容。

### 发版前检查清单

1. 版本号：`serapi_shared/version.py` 的 `APP_VERSION` 改成目标版本，提交；tag 必须为同名 `vX.Y.Z`（CI 会校验两者一致）。
2. 离线全量 + 发版就绪：`python tests/run_all.py --full`、`python tests/test_release_ready.py`。
3. 本地打包自检（可选但推荐）：
   ```powershell
   cd electron
   npm run build:sidecar
   npm run dist:dir
   # 产物：electron/dist/win-unpacked；发布包由 tag 触发的 Windows workflow 构建
   ```
4. 真实 WebTrans 手工冒烟：按 `docs/SMOKE.md` 当前 Electron 条目执行；PyQt6/1.x 历史步骤只保留在归档。
5. 确认没有把真实 URL/GUID/文本/截图提交进仓库；推送 tag 后由 Windows CI 生成 Setup 并挂到 Release。

### 输出与 token

`tests/run_all.py` 只打印失败详情和一行汇总，屏蔽 Qt/组件库提示；调试单个测试时再直接运行对应文件。

## 11. 文档同步闭环（Documentation Closure）

> 本节落实 AGENTS.md 不可违反规则 14；文档同步是提交的一部分，不是收尾可选步骤。

- 有对应权威文档/账本/守卫索引时，必须在同一 commit/PR 实质更新；禁止只改代码或只写模板连接。
- 对应关系：行为/bug/P0 → `UNRELEASED` / `BUGS` / SMOKE / guard index；API/架构/模块/数据流 → `ARCHITECTURE` / `CONTEXT_STATE` / 模块规范；测试/协作/发布 → 本节 / `RELEASE_*` / `UPDATE_POLICY`；UI → 现役设计规范。
- 移动、重命名或删除文档/入口：同一 PR 内更新全部引用、索引、taxonomy/allowlist、归档映射；禁止留下只指向别处的皮套文件。
- 当前状态、日期、计数、版本、ADR 数、测试数必须刷新，或改为链接/可复现命令，禁止多处手抄漂移。
- 单一权威源：同一规则只留一份正文，其它摘要+链接；历史审计、旧流程、旧窗口必须标注归档/暂停/仅追溯及替代入口。
- 无对应文档时允许例外，但 commit message 与 PR 必须写 `Docs: no-impact — 理由`；不能省略。
- 提交前运行文档守卫（taxonomy/governance/release/link）；PR 填写 Docs impact 并说明验证方式（运行了哪些文档守卫或人工核对）。无法自动检查的语义同步由作者和 reviewer 负责。

## 12. 数据流向

每个新功能/修复必须在 PR 中声明：

- 是否读取项目正文、注释、账号、URL、GUID；
- 数据是否离开本机受控环境；
- 是否有新的网络目的地；
- 是否写入本地文件 / localStorage / profile；
- 日志是否可能包含正文或敏感字段；
- 默认禁止新增遥测、第三方 API、自动上传。

如果数据离开本机，按 **C 类**处理，先写 ADR。PR 模板中的“数据流向”必须填写，不能留空。
