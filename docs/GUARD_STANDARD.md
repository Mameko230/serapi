# 守卫准则（Guard Standard）

> 状态：**生效（2026-12-25，仓库主已确认）**
> 适用：所有功能、bug 修复、行为保持重构、接线/契约/构建变更，以及守卫的新增、修改、迁移、删除。
> 上位规则：`AGENTS.md`、`docs/MUST_DO.md`、`docs/P0_GUARD_INDEX.md`、`docs/PR_COLLABORATION.md`、`docs/MODULE_GOVERNANCE.md`。本文件与上位规则冲突时以上位规则为准；本文件专门定义“怎样写守卫、用什么守卫、何时可以保留静态守卫、何时可以删”。
> 一句话：**能行为测试的必须行为测试；静态只守接线、边界、策略、构建且保持最小；每个守卫都必须能在回归时变红。**

## 1. 目标与原则

1. **让失败发生在最便宜的位置**：离线行为测试 < 静态接线契约 < 打包自检 < 真机冒烟 < 用户手上。能用行为测试证明的事，不得用源码字符串断言代替。
2. **行为优先**：守卫要能证明“程序真的按要求做了”。执行真实生产代码，断言可观察结果：状态、文本/DOM、事件、调用次数、顺序、错误文本、缓存/草稿保留、是否发出请求。
3. **可证伪（敏感性）**：守卫必须真的守得住。新增或迁移行为守卫时，必须能回答并验证：“把对应实现改坏/移除，它会红吗？”P0 与 bug 回归守卫必须做一次红验证（可本地临时改动，不提交），PR 写明修复前/后证据。
4. **全面覆盖风险，而非堆断言**：按变更面的真实失败模式设计用例，优先覆盖：正常路径、拒绝/失败路径、**不应该发生的事**（零 PUT、零 render、零重试、零泄露）、顺序/竞态、重复/幂等、空值/边界、跨文档/代次、回退/恢复、持久化内容保留。
5. **不制造假安全**：不得把生产算法复制进测试当“替身”，不得把已知 bug 写成“期望行为”，不得靠 `includes` 源码看着对就宣称行为正确，不得用真机结果替代可离线覆盖的行为。
6. **单一权威**：守卫定义只在本文件；功能/缺陷登记分别在 `FEATURE_GUARD_INDEX.md` / `P0_GUARD_INDEX.md` / `BUGS.md` / `SMOKE.md`；模块测试归 owner module；跨模块集成只补一条必要路径。

## 2. 守卫分层与选层

| 层 | 载体 | 能证明什么 | 不能证明什么 | 典型位置 |
|---|---|---|---|---|
| **L0 行为测试**（首选） | 执行真实生产代码的离线测试：Node VM harness、fake DOM/sidecar/fetch/timers、真实模块组合、合成 Electron fixture | 状态/输出/DOM/事件/调用次数与顺序/错误/保留/竞态是否符合预期 | 真实 memoQ/真实服务器/物理 IME/显卡/安装包环境；除非另有真机证据 | `tests/test_<module>.js`、`tests/test_*_guards.js`、`electron/tests/*-contract.js` 中的行为段 |
| **L0 静态接线契约**（仅限允许清单） | 读取源码/配置/清单/allowlist/AST 或结构解析的快速扫描 | 文件已登记/已装载/依赖注入存在/allowlist 完整/禁止的回退不存在/架构预算/打包资源完整/语法可解析 | 运行时行为本身；不得作为行为逻辑的唯一守卫 | `electron/tests/*-contract.js`、`tests/test_*_guards.py`、`tests/test_*_contract.py` |
| **L1 构建/打包自检** | bridge bundle 构建、ESM 解析、packaging/installer/资源/更新流程契约 | 产物可构建、可解析、清单齐全、打包流程顺序正确 | 真实安装/真实更新服务器的所有 GUI 路径 | `tests/test_bridge_build.js`、`test_packaging.py`、`electron/tests/packaging-contract.js` 等 |
| **L2 真机/真实环境冒烟** | `docs/SMOKE.md` 步骤 + `SMOKE_RESULTS.md` 记录 | 真实 memoQ/真实服务器/真实安装版/物理 IME/GPU/OS/权限/环境交互 | 不能替代可离线验证的逻辑测试；未跑不得写“已修复” | `docs/SMOKE.md`（E 编号）、`docs/SMOKE_RESULTS.md` |

### 选层顺序（每个不变量只选“最便宜但真的能拦住”的一层）

1. **能抽出纯函数/状态机在本机 `node` 直跑？** → 抽到 owner module，写行为单测（所有平台可跑）。
2. **需要 DOM/事件/模块协作？** → 在 Node 里用最小 fake DOM + 真实生产模块组合，或隔离 Electron fixture/CDP 测真实 DOM/布局；断言可观察行为，不 mock 掉要验证的风险点。
3. **只有真实 memoQ/真实服务器/OS/IME/GPU/安装流程才能暴露？** → 补 `SMOKE.md` 编号，`SMOKE_RESULTS.md` 记证据；代码/PR 只能写“已实现，待真机验证”，未跑不得写“已修复”。
4. **只是登记、装载、依赖注入、allowlist、架构预算、打包清单、权限策略等接线事实，行为测试无法/不划算覆盖？** → 才写静态接线契约，并遵循第 4 节。
5. **跨模块** → owner module 行为测试 + 至少一条跨模块集成路径；全局 contract 只做接线补充，不代替 owner 模块行为测试（见 `MODULE_GOVERNANCE.md`）。

## 3. 行为守卫细则（默认选择）

### 3.1 必须做到

- **运行真实生产代码**：加载真实的 owner module / 真实 `app.js` 函数源码（可从源码抽取后在 VM 执行，但必须直接取真实源码、不能手抄一份）、真实 bridge/公开 API。不要为了测试单独复制业务逻辑或手写“和生产一样”的算法；若难以执行，先抽纯函数/依赖注入，再测试。
- **只在边界打桩**：fake `fetch`、`window.serapiHost`/engine API、sidecar、定时器、`Date`、DOM 查询、选区、随机数；边界桩的返回形状必须贴合真实契约（例如真实的 `{ok,value:{flags:...}}`、真实的 normalize 结果、真实的错误对象），不能把风险点本身桩掉。
- **断言可观察结果**：状态对象字段、DOM 文本/class/hidden、事件 type 与 payload、写入/读取/渲染次数、调用顺序、toast/status 文案、缓存与草稿是否保留、错误码/阶段、日志是否脱敏。
- **负向与“不发生”也要断言**：关键路径不能只断言成功；按风险加 `writes.length === 0`、`renderEditor === 0`、无二次重试、无泄露、无错误 trace、无自动确认等。例如写回策略拒绝必须零 PUT；只读/锁定不能写；确认 watchdog 读异常必须失败并清 pin、不能自动重确认。
- **顺序/竞态用可控门**：用 deferred Promise / 事件数组控制并断言先后（如 reconcile 必须先于 saveDraft、hits 必须先于 render、invalidate 必须先于 reload、旧响应不能覆盖新代次）；不要用 `sleep` 赌时序。必须测迟到/乱序/重复/取消两侧：没有新编辑时自动前进仍发生、有新编辑时取消；一致时收敛、分歧时保留；旧请求失败不能清掉新请求的 loading。
- **失败路径与内容保留**：对 P0/写回/确认/拒绝/草稿/加载失败，至少断言失败阶段、返回结果、`_dirty/_userEdited/_localEditSeq/_serverTgt` 等保护标记、草稿/内容保留，以及失败后不会错误推进状态。
- **幂等/重复/边界/空值**：重复 Ctrl+S/确认只发一次请求；空列表/空 baseline/空 body/缺失字段/超长/0/1 条/非 JSON body/未知状态等边界按契约处理；能确定“只告警一次/只删一次/只重试一次”的要断言次数。
- **安全与隐私**：测试只使用 synthetic 数据；涉及 URL/GUID/query/术语正文时断言被剥离/脱敏且日志不泄露；不连接真实账号/真实 memoQ 会话/真实用户项目（真机测试按 SMOKE 流程隔离并清理）。
- **可重复、可单独运行、互不污染**：`node tests/test_x.js` 可直接跑；固定时间/随机种子；fake timers 或真实短定时器 + 条件等待；测试结束恢复全局（`setTimeout`、`window`、`localStorage`、临时 host）；不依赖执行顺序；输出 `NAME: PASS`，失败非零退出。
- **用例要能定位失败**：一个断言组对应一个不变量，消息写清“应该发生什么/为什么”。不要用一个巨大 `assert.ok(a && b && c...)` 把多个独立风险捆在一起；失败时看不出哪条契约坏了。

### 3.2 不得这样做（反例）

- 把生产算法复制进测试（例如测试自己重写 `rowsSignature` / normalize / 状态映射），导致生产实现变了测试仍绿。优先加载真实函数/抽取到模块，而不是 shadow 实现。
- 只测“不抛异常/返回 truthy”；只测 happy path；只测正向 `ok` 不断言零副作用。
- 用真实页面/真实会话/真实项目数据当 fixture；用无界 `setTimeout` 等时序；测试之间共享可变全局状态。
- 用源码 `includes('const shouldWrite = ...')`、`includes('function foo')`、注释或空分支的文本匹配冒充行为测试。
- 把当前 bug 的现状写成期望（“现在返回泛化标签，所以断言泛化标签”）。发现不可达分支/错误行为先登记 bug 并单开修复 PR/证据；测试应守正确契约。
- 过宽的 snapshot/整段 HTML/整段中文文案逐字比较，除非它本身就是稳定协议/对外契约；UI 文案优先断言语义关键片段或稳定状态映射，避免排版/空白导致假失败。
- 为让重构过测而弱化/删除行为断言；若行为确实变了，按变更流程更新文档、PR 与证据。

## 4. 静态守卫细则（仅允许以下用途）

### 4.1 允许清单

1. **装载/登记/清单**：`index.html` 的脚本与顺序、`module-graph.json` / `module-owners.json` / bridge scripts / package files / electron-builder 资源清单 / `npm test` 是否列全 contracts / 打包入口与生成步骤。
2. **接线与依赖**：owner module 的必需 deps 是否传入、公开 API/event/allowlist 是否登记、关键 registry 是否注册、事件监听器是否按约定捕获、禁止的回退/旁路是否不存在（如禁止 `writeView` 作为第二写者、禁止绕过 `WritePolicy`、禁止新增 raw `fetch`/未知网络目的地）。
3. **架构/边界/预算**：`app.js` 行数与组合根预算、模块依赖方向、禁止重复模型/store、文件大小/行数硬上限、纯函数平台判定、生成产物不得手改。
4. **构建/打包/平台策略**：bundle 可解析、ESM→classic 转换、模块数量、构建顺序、安装器/更新器条件、签名/口令/权限/路径策略、资源存在性。
5. **安全/隐私/策略**：敏感字段/URL/GUID 不得进入日志/fixture、allowlist、写回权限/策略 intent、拒绝路径、外部请求白名单、更新源/信任边界。
6. **无法用廉价行为测试表达的稳定视觉/样式事实**：字体 token/禁止写死字体、关键可读性/可见性所需的稳定选择器（如 `z-index`/覆盖层）、reduced-motion、主题 token 成对存在。**只保留最小、结构性的断言**；颜色/像素/换行/注释/长中文文案不作为静态 pin 的常态，优先用真实 DOM/几何/fixture 行为测试或真机视觉检查。

### 4.2 静态守卫写法规则

- **只钉事实，不钉形状**：最小必要 token；不含注释、空白、换行、局部变量名、无关顺序、长代码片段。能解析 AST/结构时不要用纯字符串拼接；用 `includes` 时只用于稳定标识符、配置键、allowlist、明确协议/错误码等。
- **必须真的敏感**：删掉/改坏接线时一定红；同时检查“禁止的回退不存在”（正向存在 + 负向缺席），避免只匹配到注释/死代码/同名变量。不要用宽泛的 `includes('foo')` 证明调用点；至少匹配关键调用形状（调用表达式/参数/目标模块），并优先用解析。
- **一个断言组只表达一个不变量**：把不相关的条件拆开；消息说明所守边界。不要用一条巨型 `assert.ok(a && b && c && d)` 造成一个 token 失败无法定位。
- **不与行为守卫重复**：行为测试已经覆盖的运算/分支/顺序，不再在静态 contract 里 pin 同一段实现；若旧 pin 同时混有接线和行为两部分，保留接线部分并链接行为测试文件。
- **对行为保持重构友好**：如果行为没变而重构导致静态 pin 失败，第一反应是把该 pin 迁为行为测试/结构化判定，而不是机械改字符串；不要为了“过测试”保留已无意义的实现细节 pin。
- **写清理由**：每条静态守卫（或一组）用注释/PR 说明为什么不能行为测试、对应守卫/行为测试在哪；不满足 4.1 的静态 pin 不得新增。
- **不属于模块行为测试**：仅靠全局 `workspace-contract` / 源码字符串断言不能算模块行为测试（MODULE_GOVERNANCE）；owner module 的行为必须有可执行行为测试（或真机 SMOKE + 明确理由）。
- **例外**：确实无法行为化（平台边界/构建产物/真实环境）时，PR 必须写明原因、风险、现有验证与后续补行为测试的计划；不得默默把静态当行为守护。

## 5. 新增/修改守卫的工作流

### 5.1 新增功能 / 行为变更

1. 先列不变量与失败模式（正常/拒绝/顺序/竞态/重复/边界/失败保留/隐私），标 P0 与风险。
2. 按第 2 节选层：能行为化先行为化；跨模块补一条集成；只有真实环境项补 SMOKE；接线用最小静态契约。
3. 写守卫：先确认能红（对漏洞/错误断言或临时改坏实现验证）；再确认修复后绿。
4. 按类型登记：功能 → `FEATURE_GUARD_INDEX.md`；P0 → `P0_GUARD_INDEX.md`（并补真机项）；bug → `BUGS.md`（现象/根因/守卫）；真机 → `SMOKE.md` 编号 + `SMOKE_RESULTS.md`；未发版行为 → `UNRELEASED.md`。
5. PR 写清：分类、owner module、Scope、守卫层级与位置、最小验证命令/修复前后证据、全量门禁、Docs impact、待真机、回滚。

### 5.2 bug 修复

- **必须先红后绿**：最小离线复现（能行为化就行为化），修复前失败、修复后通过；若确实不可离线，按 SMOKE 记录复现与验证。PR 写修复前/后证据，不得只写“测试通过”。
- 同一类 bug 第二次出现：先回答“上一次的守卫为什么没拦住”，补缺失的层/不变量（而不是只再多一条同层 pin），再修。
- 守卫是回归契约：不得为了适配错误行为修改既有正确断言；发现邻近 bug 单开修复 PR/issue，不夹带进纯测试迁移 PR。

### 5.3 接线/模块新增

- 新模块/新文件/新资源：同步 `module-graph.json`、`index.html`、`module-owners.json`、打包清单、allowlist、`npm test` contract 列表；由静态契约守登记完整性。
- 重要行为逻辑不得只靠 `app.js` 接线存在性；owner module 要有直接行为测试；调用方/集成路径至少一条行为验证。

## 6. 迁移与退役存量守卫

1. **盘点分类**：对现有全局 contract / 静态 Python guard 中的每条 assert 标注：
   - **A 可行为化**（状态/顺序/数据/错误/竞态/业务分支）→ 必须迁移；
   - **B 真接线/架构/构建/安全策略** → 保留，满足第 4 节最小化与理由；
   - **C 脆弱实现/样式/文案 pin** → 行为化或改为稳定结构断言；无测试价值则删除并说明。
2. **优先级**：P0 / 写回 / 确认 / 状态 / 数据保留 > 顺序/竞态/缓存失效 > 错误分支/诊断 > UI 布局/文案/CSS。
3. **不得净损失覆盖**：删除静态 pin 前，等价行为覆盖必须已存在（或同时新增并做红验证）。不能因为“静态断言太多”直接删，也不能只保留空壳注释；每条删除对应行为测试的位置与断言。
4. **迁移批次默认 test-only（A 类）**：不夹带产品代码；若迁移中发现真实 bug/不可达分支/契约缺陷，单独开修复 PR 并按 bug 流程补文档与证据（如 E388）。迁移 PR 写明静态/行为计数、保留的接线项及理由、全量门禁。
5. **收口标准**：现役 contract 中不再存在“行为逻辑只靠源码 pin”的守卫；保留的静态项全部属于 4.1，且最小、可辨红、有理由/链接；每个 P0 行都有行为测试 + 真机/SMOKE 状态；索引/账本同步。
6. **文件纪律**：测试文件新增/删除要同步文档计数与运行入口；不要改文件名来绕过清单；迁移不改变测试数时 PR 写清。允许“行为测试吸收旧静态文件”时将旧文件缩成纯接线或删除并更新 `tests/run_all.py`/文档计数（仅在有意识决策时）。
7. **迁移完成定义**：全量门禁绿；静态 pin 均有保留理由；行为守卫覆盖旧断言等价风险；真机项如实标记“待真机”；无未登记的新守卫。

## 7. 评审清单（PR 作者 + 评审共用）

- [ ] 这次改动/修复的每个行为不变量，是否都有最便宜且真实有效的守卫？
- [ ] 行为守卫是否真的执行生产代码（而非复制算法/只断言 mock）？边界桩是否贴合真实响应形状？
- [ ] 是否覆盖了失败、拒绝、顺序/竞态、重复/幂等、边界/空值、保存/恢复和“不应该发生”的副作用？
- [ ] 对 P0/bug/关键迁移，是否做了红验证（去掉防线/修复前会红），PR 是否记录最小证据？
- [ ] 新增静态 pin 是否全部落在 4.1 允许清单，是否最小、可辨红、有理由/链接，且不与行为测试重复？
- [ ] 是否有“源码看起来对所以不用行为测试”的假安全？是否有未登记/未更新的索引？
- [ ] 测试是否独立、可重复、合成脱敏、不依赖真实会话/真实数据、清理全局与临时产物？
- [ ] 是否跑了 `python tests/run_all.py --full`、`npm --prefix electron test`、`python scripts/check_arch.py`？文档同步/`Docs: no-impact` 是否写明？
- [ ] 若为迁移：删除的静态 pin 是否每条都有等价行为守卫或归入明确保留的接线项？是否说明保留项为什么不是行为测试？

## 8. 完成定义（Definition of Done）

- 相关行为有可执行守卫，且去掉防线/回归时它会红；bug 有修复前失败、修复后通过证据（或明确 SMOKE 复现与待真机）。
- 新接线/新登记/新架构边界有最小静态契约；静态不替代行为测试。
- 真机、离线、构建三层边界如实标注：离线通过不写成安装版通过；真实环境未跑明确写“待真机”。
- `FEATURE_GUARD_INDEX.md` / `P0_GUARD_INDEX.md` / `BUGS.md` / `SMOKE.md` / `SMOKE_RESULTS.md` / `UNRELEASED.md` 按影响更新；PR/commit 说明 Docs impact 与回滚。
- 全量门禁通过，临时产物清理，真实数据/URL/GUID/正文不进入提交/日志/截图。

## 9. 本仓库示例（正/反）

- **应行为化**：`assert.ok(writeBackMod.includes('const shouldWrite = userEdited || changed'))` / 源码 pin `hitsView.includes('hitRateValue(hit) >= 100')` → 已由 `tests/test_write_flow_guards.js`（真实写回/确认路径）、`tests/test_hits_view.js`（真实渲染结果）覆盖。
- **应行为化（接线之外）**：`app.includes('previewRows[Number(seg.no)]')`、`statusSync.includes('verifyStatusWithTwoSources')` 之类若涉及运行结果/顺序，应驱动对应模块/VM 行为；源码声明只可作为剩余接线补充。
- **可保留静态**：`index.html` 脚本 + `module-graph.json` 注册、allowlist 中 `invalidateHits/rowStatuses` 准入、`app.js` 行数预算、bridge bundle 只暴露入口并可 `vm.Script` 解析、打包资源只含 `bundle.js`、无 raw body/telemetry 的策略扫描。
- **需谨慎的静态**：CSS `rgba(...)` 字面量、整段中文文案、`function foo` 存在性、长表达式/变量名逐字匹配。优先改为真实渲染/行为断言、token/结构断言或真机视觉检查。
- **好的行为守卫样例**：`tests/test_term_add_diagnostics.js`（真实 bridge + 假 500/409/400 响应）、`tests/test_write_flow_guards.js`（真实写回状态机 + 失败/单飞/确认结算）、`tests/test_segment_detail.js`（真实 detail 合并 + 迟到响应）、`tests/test_status_authority.js`（真实两源校验与定时器）。
- **好的静态接线样例**：`electron/tests/workspace-contract.js` 中脚本/模块图/allowlist/预算/打包资源类断言；`tests/test_bridge_ready_handshake.js` 中 handshake token/registry 检查（真正无法行为化或行为化成本过高的宿主接线）。

## 10. 生效与执行

本准则于 2026-12-25 经仓库主确认生效。

1. 本文件是守卫设计与迁移的唯一权威；`docs/README.md`、`AGENTS.md`、`docs/PR_COLLABORATION.md`、`docs/AGENT_CHECKLIST.md`、`docs/MODULE_GOVERNANCE.md`、`.github/pull_request_template.md`、`docs/P0_GUARD_INDEX.md`、`docs/FEATURE_GUARD_INDEX.md` 只链接引用，不复制正文。
2. 按第 6 节盘点剩余静态守卫，优先迁移 P0/顺序/状态/数据保留/错误分支；保留的接线项逐条标注理由与行为测试对应。
3. 任何新增/修改守卫按第 7 节清单评审；迁移完成以第 6.5 节与第 8 节为准。
4. 2026-12-25 存量迁移的批次、计数、A→行为映射、保留 B/C 理由与迁移中发现的缺陷（E388–E390）记录在 [design/GUARD_MIGRATION_2026-12-25.md](design/GUARD_MIGRATION_2026-12-25.md)；本文件仍是唯一权威规则，后续新增守卫继续按本准则执行。

## 11. 证据两轴：产物形态与外部环境（2026-12-27）

第 2 节的 L0/L1/L2 是**测试层**；说“已通过”时还必须分别写清两个独立轴，**不是取一个最高等级**。

### 11.1 产物形态

| 代码 | 含义 |
|---|---|
| `OFFLINE` | 未启动产品应用；离线行为/静态/契约测试，或只写可丢弃本地临时数据 |
| `DEV` | 从源码启动应用（如 dev Electron）；未打包 |
| `PACKAGED` | 打包产物但未安装（如 win-unpacked） |
| `INSTALLED` | 已安装产物，含覆盖升级/迁移 |

### 11.2 外部环境

| 代码 | 含义 |
|---|---|
| `SYNTHETIC` | 只用 mock/合成/隔离测试数据，不连接真实外部服务/账号，也不写真实数据 |
| `REAL_EXTERNAL` | 触达真实外部服务/账号/真实数据（包括真实 memoQ + 合成测试文档）；须写明真实层与覆盖，真实写入/不可逆按 `docs/AGENT_PROTOCOL.md` 第 4 节授权、隔离/恢复要求 |

- PR 的 `## 最小验证` 必须恰有一条 `- 产物形态：<CODE>` 和一条 `- 外部环境：<CODE>`，分别取上表代码。例：win-unpacked + 真实 memoQ + 合成文档 = `PACKAGED` + `REAL_EXTERNAL`；源码 dev + 真实 memoQ = `DEV` + `REAL_EXTERNAL`；纯单元/静态 = `OFFLINE` + `SYNTHETIC`。
- “不取最高”只指不能用一个轴的代码代替另一个轴；**同一轴内**若实际跑了多种形态/环境，填本 PR 实际达到的更强一档（产物形态 `OFFLINE < DEV < PACKAGED < INSTALLED`；外部环境 `SYNTHETIC < REAL_EXTERNAL`），没有实际跑到的不填。
- 两轴不能互相推断：`REAL_EXTERNAL` 不代表已安装，也不代表发生了真实写入或真实用户数据验证；`INSTALLED` 也不代表真实环境。仍须写覆盖/未覆盖项、操作者/授权等。
- 不得跨格写结论：dev 不能写安装版通过，打包未安装不能写已安装；`SYNTHETIC` 不能写真实环境通过；`REAL_EXTERNAL` 不能代替安装/迁移证据。P0 的“已修复”门槛仍以真机/发布规则为准，没有对应证据只能写“已实现，待验证”。
- 历史记录（既有 `SMOKE_RESULTS`、Release 档案等）保持当时表述，不追改；**新声明**使用这两轴。`scripts/check_pr_metadata.py` 只校验字段名和代码在词表内，不证明真实性。
