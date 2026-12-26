# AGENTS.md

所有 agent 必须遵守本文件、`ARCHITECTURE.md`、`CONTEXT_STATE.md`，以及 [docs/README.md](docs/README.md) 按任务路由到的规则；触发后必须遵守对应权威文档，未触发的文档不必开工时预加载。

## 任务开始（触发路由）

始终先读本文件、`ARCHITECTURE.md`、`CONTEXT_STATE.md` 和 [docs/README.md](docs/README.md)（文档路由）；随后按任务读取：

| 触发 | 再读 |
|---|---|
| 修改代码、提交 PR | [docs/PR_COLLABORATION.md](docs/PR_COLLABORATION.md)（Scope lock / 最小验证 / 交接）；新建或修改模块、公开面或跨模块时读 [docs/MODULE_GOVERNANCE.md](docs/MODULE_GOVERNANCE.md) |
| 新增、修改或迁移守卫 | [docs/GUARD_STANDARD.md](docs/GUARD_STANDARD.md)、[docs/P0_GUARD_INDEX.md](docs/P0_GUARD_INDEX.md)、[docs/FEATURE_GUARD_INDEX.md](docs/FEATURE_GUARD_INDEX.md)、[docs/BUGS.md](docs/BUGS.md) |
| 触碰 P0 写回/确认/状态/换行 Tag/权限/隐私 | [docs/MUST_DO.md](docs/MUST_DO.md)、[docs/P0_GUARD_INDEX.md](docs/P0_GUARD_INDEX.md)、[docs/adr/README.md](docs/adr/README.md) 与相关 ADR |
| 写或改 ADR / C 类方案 | [docs/adr/README.md](docs/adr/README.md)、[docs/adr/template.md](docs/adr/template.md) |
| 多 agent、并行写入、任务卡、预算/停止、操作影响 | [docs/AGENT_PROTOCOL.md](docs/AGENT_PROTOCOL.md) |
| 需要固定执行核对清单 | [docs/AGENT_CHECKLIST.md](docs/AGENT_CHECKLIST.md)（执行辅助，不替代对应权威文档） |
| 发版、更新、签名 | [README.md](README.md#开发环境)、[electron/README.md](electron/README.md)、[docs/RELEASE_WINDOWS_PRERELEASE.md](docs/RELEASE_WINDOWS_PRERELEASE.md)、[docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) 及当前版本说明 |
| 待发版变化或当前缺陷/限制 | [docs/UNRELEASED.md](docs/UNRELEASED.md)、[docs/BUGS.md](docs/BUGS.md)、[docs/LIMITATIONS.md](docs/LIMITATIONS.md)；历史证据只作追溯，不当现状 |

不要整篇加载 `HANDOFF.md`，不要全仓重读。

## Agent 任务协议（默认单写者）

- 非平凡改动先写清任务卡（见 [docs/AGENT_PROTOCOL.md](docs/AGENT_PROTOCOL.md)）；可由 agent 起草，放进 issue/PR 或任务说明，不要在多处复制。
- **默认单写者**：主 agent 负责计划、集成和最终验证。仅当互不依赖的只读调查、独立复核、或接口已冻结且写集互不重叠的实现切片成立时才派子 agent；子 agent 不自合入、不扩范围、不改验收。详见 `docs/AGENT_PROTOCOL.md`。
- 同一失败门禁最多修 2 次，仍红就停；独立复核最多 3 轮；需要改验收、缺环境权限或范围升档时停手交回。达到验收即停，停手是合法交付。
- A/B/C 只描述变更边界，不代表操作安全；涉及真实数据、凭据、不可逆操作或外部写入时，先按 `docs/AGENT_PROTOCOL.md` 判断操作影响并取得所需批准、隔离/恢复证据。

## 先分级，再动手

- **A 类**：只改一个 owner module，不改模块公开面，不新增跨模块依赖，不碰公共模型/IPC/存储/写回语义，不在 `app.js` 加业务逻辑。
  直接做；结尾短 note：owner module、改动文件、触碰边界、P0、风险、测试。
- **B 类**：跨两个及以上模块，或新增/兼容扩展模块公开 API、event、跨模块依赖，或新增模块接线，但不违反红线。
  先给 2 个方案，默认推荐改动最小者；说明依赖方向、Source-of-truth module、失败归属和回滚方式。
- **C 类**：触碰 P0、canonical 模型、IPC、存储迁移、自动更新/外发数据、移除兼容层，破坏性修改既有公开 API/event 契约，或新增/删除模块边界、移动状态所有权。
  禁止直接改；先写 `docs/adr/NNNN-*.md`（proposed），等批准后再实现。

每次回答必须明确：**本次属于 A/B/C 哪一类**。

A/B/C 只定边界风险；所有 PR 还必须执行 **Scope lock** 与 **最小验证**，见 [docs/PR_COLLABORATION.md](docs/PR_COLLABORATION.md)。

## 不可违反的规则

1. 提交前跑 `python scripts/check_arch.py`、`python tests/run_all.py --full`、`cd electron && npm test`。
2. 行为保持重构与功能/API 接线分开提交；不要用重构掩盖行为变化。
3. 接 memoQ 接口先查 `tests/fixtures/api/`；没有夹具时在代码/PR 标注“待真机验证”并补 `docs/SMOKE.md`；合成夹具标 `synthetic: true`。
4. 每个新功能/真机 bug 必须留守卫：离线回归测试或 `docs/SMOKE.md` 编号，并登记 `docs/BUGS.md` 与 `docs/FEATURE_GUARD_INDEX.md`。
5. Windows Release：`v*` 只触发 Windows workflow；Windows 包必须构建；Release channel（prerelease/latest）由 `docs/release-evidence.json` 决定，P0 未真机复测不得 latest；本轮不打 macOS 包、不跑 macOS runner。细则见 `docs/RELEASE_WINDOWS_PRERELEASE.md`。
6. 真实 URL、项目/文档 GUID、项目名、账号、正文、注释一律脱敏；不得进入提交、日志、截图或 fixture。
7. 交付说明写：改了什么、守卫在哪、待真机验证清单。
8. 字体默认不写死：UI 用 `--font-ui`/`--font-brand`/`--font-mono` 与字号 token；编辑器用 `--font-src`/`--font-tgt`。只有尺寸强绑定时才允许局部显式值并注明原因。
9. TM/TB 修改后必须同时失效前端 hits cache 和 Engine raw hits cache（`invalidateHits`），切段或插入前强制重读。
10. 未发版必须留痕：合入 `main` 的功能/修复/行为变更必须在同一个 PR 更新 `docs/UNRELEASED.md`；`CHANGELOG.md` 和 Release notes 只在发版时整理。
11. PR-only：禁止直接 commit/push `main`；所有改动开 PR，由仓库主合并。
12. Scope lock：一个 PR 一个主题；声明 Scope / Out of scope，禁止超范围改动；大 PR 必须说明为什么不能拆。PR 模板的 `变更分级`、`操作影响`、`Docs impact` 由既有 PR CI 中的 `tests/test_governance.py` 读取事件正文校验；保留字段名并如实填写，结构通过不等于分类正确。
13. 最小验证：bug 修复必须有“修复前失败 / 修复后通过”的最小证据；全量门禁仍必须全跑。PR 的 `最小验证` 必须按 `docs/GUARD_STANDARD.md` 第 11 节分别写 `产物形态` 与 `外部环境`，不得跨轴推断。

14. **文档同步闭环（Documentation Closure）**：每个 commit/PR 必须主动检查并更新受影响的权威文档。行为/修复/P0 更新账本与守卫索引；API/架构/模块/数据流更新对应规范；测试/协作/发布策略更新权威流程；移动/重命名/删除文档必须同步全部引用、索引、taxonomy/allowlist 与归档映射，禁止留下只指向别处的皮套文件；**现役规则/流程/状态文档**中的日期、计数、版本、ADR 数、测试数等必须刷新或改为链接/命令来源；历史账本（如 `CHANGELOG`、`SMOKE_RESULTS`、归档发布档案）记录的是当时结果，不随现状回写，只同步归档路径/索引。历史材料必须标注归档/暂停/仅追溯和现役替代入口。同一规则只保留一份权威正文，其它文档只摘要+链接。有对应文档就必须实质更新；确实无文档受影响时，commit/PR 必须明确写 `Docs: no-impact — 原因`，不得静默跳过。PR 必须填写 `Docs impact` 并说明验证方式。

15. **守卫准则**：所有守卫的新增、修改、迁移按 [docs/GUARD_STANDARD.md](docs/GUARD_STANDARD.md)：能行为测试的必须行为测试；静态守卫只守接线/边界/策略/构建且保持最小、可辨红；bug 修复先红后绿；迁移不得净损失覆盖，不得把源码 pin 当模块行为测试。

## P0

涉及写回、确认、状态、换行 Tag、权限或隐私时，必须先对照：

```text
docs/MUST_DO.md
docs/P0_GUARD_INDEX.md
```

没有真机结果时只能写“已实现，待真机验证”，不得写“已修复”。P0 语义见 `ARCHITECTURE.md` 第 3 节。

## 数据流向

每个新功能/修复必须在 PR 中声明数据流向：

- 是否读取项目正文、注释、账号、URL、GUID；
- 数据是否离开本机受控环境；
- 是否有新的网络目的地；
- 是否写入本地文件 / localStorage / profile；
- 日志是否可能包含正文或敏感字段；
- 默认禁止新增遥测、第三方 API、自动上传。

如果数据离开本机，按 **C 类**处理，先写 ADR。PR 模板中的“数据流向”必须填写，不能留空。

## 修改边界

- 新功能按 `docs/MODULE_GOVERNANCE.md` 选择 owner module；`app.js` 只做组合根/wiring，不承载新业务逻辑。
- 新文件原则上 ≤ 600 行；现有超限文件只降不升，硬上限的唯一预算源是 `tests/architecture_budget.py`，守卫见 `tests/test_architecture_limits.py`。
- 不新增第二套 Tag、Segment、store 或状态模型。
- 不绕过 `window.serapiHost` / `engine-api-allowlist.json`。
- 不引入未在 ADR 中说明的跨层依赖；新增/删除模块边界、移动状态所有权按 C 类写 ADR。
- 连续两次同类补丁必须评估模式化/ADR，不继续堆分支。

## 模块化硬规则（新功能 / 新模块必读）

- **落 owner module**：新功能的逻辑必须落在按 `docs/MODULE_GOVERNANCE.md` 选定的 owner module；`app.js` 只许 deps 接线 + 一行壳函数，禁止在 `app.js` 写业务逻辑、禁止反向依赖（owner module 不许 import app.js 状态，一切经 deps 显式传入）。
- **禁止隐式全局依赖**：模块只许消费 `create(deps)` 形参显式传入的依赖；不许直接读其他模块的内部变量、不许依赖未传入的全局。app.js 任何 `Serapi*.create({...})` 实参改动必须过 `electron/tests/module-wiring-contract.js`（重复键 / 漏传非可选 deps 静态拦截）。
- **新模块三登记**：`electron/workspace/module-graph.json`（所在 group + requires）、`electron/workspace/index.html`（script 标签，按 group 顺序）、`docs/FEATURE_GUARD_INDEX.md`（守卫入口）。漏登记 = 打包契约不过。
- **不变式优先于调用点补丁**：破坏性操作（销毁 DOM、写回、状态迁移）前必须维持模块声明的不变式（如「销毁 DOM 前 model 必须是 DOM 的完整投影」，E297）；在守卫处一次闭环，禁止逐个调用点打创可贴。连续两个调用点踩同一坑 = 该抽不变式或写 ADR。
- **单一语义路径（ADR-0032）**：同一语义只能有一个 owner、一个入口、一个提交点；不得为挂载/未挂载、虚拟/非虚拟、完整/增量、本地/镜像、安装/静默更新各写一套业务规则。缓存 key 必须覆盖全部输入版本，异步入口必须携带完整代次/身份；删除第二条路径优先于再加调用点判断。详见 `ARCHITECTURE.md` §2.1 与 ADR-0032。
- **UI 新面板的 owner**：对话框/面板类新 UI 由调用域 owner 模块自持（DOM 注入或 index.html 片段 + 模块内样式段），样式用现有 token（`--font-ui` / `--ink` / `--muted` / `--jade` 等），禁止写死字体字号颜色。

## 交付格式

```text
分类：A/B/C
Module(s) / Source-of-truth module：...
Scope / Out of scope：...
改动：...
公开 API / event / 跨模块依赖变化：...
app.js 行数变化：...
边界：触及/未触及 ...
P0：...
守卫：模块测试 / 集成测试 / SMOKE ...
最小验证：命令 + 修复前/后结果
全量门禁：...
Base / 落后：...
待真机：...
回滚：...
```

token 纪律：A 类不展开架构；B 类最多两个方案；C 类才写 ADR。
不要为了“优化架构”而重构；先证明没有违反红线。
